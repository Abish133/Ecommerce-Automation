const crypto = require('crypto');
const { prisma } = require('../config/database');
const WhatsAppService = require('../services/whatsapp.service');
const { generateAIResponse } = require('../services/ai.service');
const { triggerEvent } = require('../services/flow.service');
const { handleConversation, sendMainMenu } = require('../services/conversation.service');
const { getOrCreateSession, customerSendMessage, broadcastToBusiness } = require('../services/support.service');
const logger = require('../config/logger');

const verify = async (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  const business = await prisma.business.findFirst({ where: { waWebhookToken: token } });
  if (mode === 'subscribe' && business) res.status(200).send(challenge);
  else res.sendStatus(403);
};

function verifySignature(req, appSecret) {
  if (!appSecret) return true;
  const sig = req.headers['x-hub-signature-256'];
  if (!sig) return false;
  try {
    const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(JSON.stringify(req.body)).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch { return false; }
}

const handleMessage = async (req, res) => {
  res.sendStatus(200);
  try {
    const body = req.body;
    if (!body?.entry?.[0]?.changes?.[0]?.value?.messages) return;

    const change = body.entry[0].changes[0].value;
    const msg = change.messages[0];
    const phoneNumberId = change.metadata.phone_number_id;
    const from = msg.from;

    const business = await prisma.business.findFirst({
      where: { waPhoneNumberId: phoneNumberId },
      include: { plan: true },
    });
    if (!business) return;

    if (business.waAppSecret && !verifySignature(req, business.waAppSecret)) {
      logger.warn(`Invalid webhook signature for business ${business.id}`);
      return;
    }

    if (msg.id) {
      const already = await prisma.processedMessage.findUnique({ where: { waMessageId: msg.id } });
      if (already) return;
      await prisma.processedMessage.create({ data: { waMessageId: msg.id, businessId: business.id } });
    }

    const wa = new WhatsAppService(business);
    const formattedPhone = WhatsAppService.formatPhone(from);

    let customer = await prisma.customer.findUnique({
      where: { phone_businessId: { phone: from, businessId: business.id } },
    });
    const isNew = !customer;
    if (!customer) {
      const profile = change.contacts?.[0]?.profile;
      customer = await prisma.customer.create({
        data: { businessId: business.id, phone: from, name: profile?.name || null, isNew: true, conversationState: {} },
      });
      setImmediate(() => triggerEvent(business.id, customer.id, 'new_customer', { customer_name: customer.name }));
    }

    // Block check
    if (customer.isBlocked) return;

    let textBody = '';
    let logContent = '[media]';
    if (msg.type === 'text') { textBody = (msg.text?.body || '').trim(); logContent = textBody || '[text]'; }
    else if (msg.type === 'interactive') {
      const ir = msg.interactive;
      logContent = ir?.list_reply?.title || ir?.button_reply?.title || '[interactive]';
    } else if (msg.type === 'button') { logContent = msg.button?.text || '[button]'; }

    await prisma.conversation.create({
      data: { businessId: business.id, customerId: customer.id, waMessageId: msg.id, direction: 'inbound', content: logContent, type: msg.type },
    });
    if (msg.id) wa.markAsRead(msg.id).catch(() => {});

    // ── ACTIVE SUPPORT SESSION: route everything to live chat ─────────────────
    const activeSession = await prisma.supportSession.findFirst({
      where: { businessId: business.id, customerId: customer.id, status: { in: ['waiting', 'active'] } },
    });
    if (activeSession) {
      let content = textBody || `[${msg.type} message]`;
      let msgType = 'text';

      if (msg.type === 'image') {
        const imageUrl = await wa.downloadMedia(msg.image.id, 'support');
        content = imageUrl;
        msgType = 'image';
      } else if (msg.type === 'document') {
        const fileUrl = await wa.downloadMedia(msg.document.id, 'support');
        content = fileUrl;
        msgType = 'file';
      }

    // Update high-level conversation log with real media URL so CRM history shows it
    if (msg.id && (msgType === 'image' || msgType === 'file')) {
      await prisma.conversation.updateMany({
        where: { waMessageId: msg.id, businessId: business.id, customerId: customer.id },
        data: { content, type: msgType },
      }).catch(() => {});
    }

      await customerSendMessage(business.id, customer.id, content, msgType);
      const exitWords = ['menu', 'exit', 'bye', 'done', 'cancel'];
      if (exitWords.includes(textBody.toLowerCase())) {
        await customerSendMessage(business.id, customer.id, `${customer.name || 'Customer'} left the support chat.`);
        await prisma.supportSession.update({ where: { id: activeSession.id }, data: { status: 'closed', closedAt: new Date() } });
        broadcastToBusiness(business.id, { type: 'session_closed', sessionId: activeSession.id });
        await sendMainMenu(wa, formattedPhone, business, customer.name);
      }
      return;
    }

    // ── CONVERSATION STATE MACHINE ────────────────────────────────────────────
    const handled = await handleConversation(business, customer, msg, wa);
    if (handled) return;

    // ── KEYWORD MATCHING (plain string match, no AI) ──────────────────────────
    // Keywords are simple: exact = full match, contains = substring match
    // Business owners create these manually in the Keywords page
    if (textBody) {
      const keywords = await prisma.keyword.findMany({ where: { businessId: business.id, isActive: true } });
      let matched = false;
      for (const kw of keywords) {
        const lText = textBody.toLowerCase();
        const lKw = kw.keyword.toLowerCase();
        const isMatch = kw.matchType === 'exact' ? lText === lKw : lText.includes(lKw);
        if (isMatch) {
          await wa.sendText(formattedPhone, kw.response);
          await prisma.keyword.update({ where: { id: kw.id }, data: { triggerCount: { increment: 1 } } });
          matched = true;
          setImmediate(() => triggerEvent(business.id, customer.id, 'keyword_match', { keyword: kw.keyword }));
          break;
        }
      }

      if (!matched) {
        if (isNew) {
          await wa.sendText(formattedPhone, `Welcome to *${business.name}*!\n\nHi${customer.name ? ` ${customer.name}` : ''}!`);
          await sendMainMenu(wa, formattedPhone, business, customer.name);
          return;
        }

        // Product search — if text is 3+ chars and no active flow, search products
        if (textBody.length >= 3) {
          const searchResults = await prisma.product.findMany({
            where: {
              businessId: business.id,
              isActive: true,
              stock: { gt: 0 },
              OR: [
                { name: { contains: textBody, mode: 'insensitive' } },
                { description: { contains: textBody, mode: 'insensitive' } },
              ],
            },
            take: 8,
          });
          if (searchResults.length > 0) {
            const rows = searchResults.map(p => ({
              id: `search_${p.id}`,
              title: p.name.substring(0, 24),
              description: `₹${p.price.toLocaleString()} • Stock: ${p.stock}`,
            }));
            await wa.sendList(formattedPhone,
              `🔍 Found ${searchResults.length} result${searchResults.length > 1 ? 's' : ''} for "${textBody}"`,
              'Tap a product to view details:',
              'Type *menu* to browse all categories',
              'View Products',
              [{ title: 'Search Results', rows }]
            );
            return;
          }
        }

        const features = business.plan?.features || [];
        if (features.includes('ai_responses')) {
          const aiReply = await generateAIResponse(
            `Business: ${business.name} (${business.businessType || 'general'}). Help customers shop, book, or track orders. If unsure, suggest typing *menu* or contacting support.`,
            textBody,
            business.name
          );
          if (aiReply) {
            await wa.sendText(formattedPhone, aiReply);
            await prisma.conversation.create({
              data: { businessId: business.id, customerId: customer.id, direction: 'outbound', content: aiReply.substring(0, 200), type: 'text' },
            });
            return;
          }
        }

        // Auto-route complex queries to support
        const supportTriggers = ['help', 'problem', 'issue', 'complaint', 'wrong', 'broken', 'error', 'agent', 'human', 'staff', 'support', 'talk to', 'speak to', 'urgent', 'refund', 'not working', 'damaged', 'missing'];
        if (supportTriggers.some(t => textBody.toLowerCase().includes(t))) {
          await getOrCreateSession(business.id, customer.id, 'whatsapp');
          await wa.sendText(formattedPhone, `I've connected you with our support team.\n\nA team member will respond shortly.\n\nYour message: _"${textBody}"_\n\nType *menu* to return to the main menu anytime.`);
          return;
        }

        await sendMainMenu(wa, formattedPhone, business, customer.name);
      }
    } else if (!handled) {
      await wa.sendText(formattedPhone, `Thanks! Type *menu* to see what we can help you with.`);
    }
  } catch (err) {
    logger.error('Webhook error:', err);
  }
};

module.exports = { verify, handleMessage };
