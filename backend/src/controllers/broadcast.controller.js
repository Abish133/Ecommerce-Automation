const { prisma } = require('../config/database');
const WhatsAppService = require('../services/whatsapp.service');
const { checkAiQuota, incrementAiUsage } = require('../services/aiUsage.service');
const logger = require('../config/logger');

const getBroadcasts = async (req, res, next) => {
  try {
    const broadcasts = await prisma.broadcast.findMany({ where: { businessId: req.businessId }, orderBy: { createdAt: 'desc' } });
    res.json(broadcasts);
  } catch (e) { next(e); }
};

const createBroadcast = async (req, res, next) => {
  try {
    const { name, message, segment, scheduledAt, templateName, components } = req.body;
    if (!name || !message) return res.status(400).json({ error: 'Name and message are required' });

    const plan = req.user.business.plan;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const broadcastsThisMonth = await prisma.broadcast.count({
      where: { businessId: req.businessId, createdAt: { gte: monthStart, lt: monthEnd } },
    });
    if (broadcastsThisMonth >= (plan.maxBroadcasts || 5)) {
      return res.status(403).json({ error: `Your plan allows ${plan.maxBroadcasts} broadcasts per month. You've used ${broadcastsThisMonth}.` });
    }

    const b = await prisma.broadcast.create({
      data: { businessId: req.businessId, name, message, segment: segment || 'all', templateName: templateName || null, components: components || null, scheduledAt: scheduledAt ? new Date(scheduledAt) : null, status: scheduledAt ? 'scheduled' : 'draft' },
    });
    res.status(201).json(b);
  } catch (e) { next(e); }
};

const updateBroadcast = async (req, res, next) => {
  try {
    const b = await prisma.broadcast.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(b);
  } catch (e) { next(e); }
};

const sendBroadcast = async (req, res, next) => {
  try {
    const broadcast = await prisma.broadcast.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!broadcast) return res.status(404).json({ error: 'Broadcast not found' });
    if (broadcast.status === 'sent') return res.status(400).json({ error: 'Broadcast already sent' });

    await prisma.broadcast.update({ where: { id: broadcast.id }, data: { status: 'sending' } });

    let where = { businessId: req.businessId };
    if (broadcast.segment === 'new') where.isNew = true;
    if (broadcast.segment === 'returning') where.isNew = false;

    const plan = req.user?.business?.plan;
    const maxRecipientsThisMonth = Number(plan?.maxBroadcastRecipients || 500);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const usageRows = await prisma.broadcast.findMany({ where: { businessId: req.businessId, sentAt: { gte: monthStart, lt: monthEnd } }, select: { totalSent: true, totalFailed: true } });
    const alreadyUsed = usageRows.reduce((sum, r) => sum + (r.totalSent || 0) + (r.totalFailed || 0), 0);
    const remaining = maxRecipientsThisMonth - alreadyUsed;
    if (remaining <= 0) {
      await prisma.broadcast.update({ where: { id: broadcast.id }, data: { status: 'draft' } });
      return res.status(403).json({ error: 'Monthly broadcast recipient quota exceeded. Upgrade to send more.' });
    }

    let customers = await prisma.customer.findMany({ where, select: { phone: true } });
    const requestedCount = customers.length;
    if (customers.length > remaining) customers = customers.slice(0, remaining);

    const wa = new WhatsAppService(req.user.business);
    let sent = 0, failed = 0;
    for (const c of customers) {
      try {
        const r = broadcast.templateName
          ? await wa.sendTemplate(WhatsAppService.formatPhone(c.phone), broadcast.templateName, broadcast.components || [])
          : await wa.sendText(WhatsAppService.formatPhone(c.phone), broadcast.message);
        if (r.success) sent++; else failed++;
      } catch { failed++; }
      await new Promise(r => setTimeout(r, 200));
    }

    const updated = await prisma.broadcast.update({ where: { id: broadcast.id }, data: { status: 'sent', sentAt: new Date(), totalSent: sent, totalFailed: failed } });
    return res.json({ ...updated, quotaLimited: requestedCount !== customers.length, requestedRecipients: requestedCount, sentRecipients: customers.length });
  } catch (e) { next(e); }
};

const deleteBroadcast = async (req, res, next) => {
  try {
    await prisma.broadcast.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Broadcast deleted' });
  } catch (e) { next(e); }
};

const aiSuggestMessage = async (req, res, next) => {
  try {
    // Check monthly AI quota for broadcast_suggest
    const quota = await checkAiQuota(req.businessId, 'broadcast_suggest');
    if (!quota.allowed) {
      return res.status(403).json({
        error: `Monthly AI suggestion limit reached (${quota.used}/${quota.limit}). Resets on the 1st of next month.`,
        quota,
      });
    }

    const { topic, segment, businessName } = req.body;
    if (!topic) return res.status(400).json({ error: 'Topic required' });

    const Groq = require('groq-sdk');
    const groq = process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'your-groq-api-key-here'
      ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;

    let message = '';
    if (!groq) {
      const templates = {
        sale: `*Big Sale at ${businessName || 'Us'}!*\n\nAmazing deals — up to 50% off!\n\n Limited time. Reply *menu* to shop!`,
        festival: `*Festival Greetings from ${businessName}!*\n\nSpecial festive offers just for you!\n\nReply *offer* to know more`,
        restock: `*Back in Stock!*\n\nYour favourite items are restocked.\n\nReply *menu* to order now!`,
      };
      const key = Object.keys(templates).find(k => topic.toLowerCase().includes(k)) || 'sale';
      message = templates[key];
    } else {
      const completion = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: `Write a WhatsApp broadcast for ${businessName}. Topic: ${topic}. Audience: ${segment || 'all'}. Under 200 chars, use *bold* formatting, 1-2 emojis, clear CTA like "Reply MENU". Return ONLY the message text.` }],
        max_tokens: 250, temperature: 0.8,
      });
      message = completion.choices[0]?.message?.content?.trim() || '';
    }

    await incrementAiUsage(req.businessId, 'broadcast_suggest');
    res.json({ message, quota: { ...quota, used: quota.used + 1, remaining: quota.remaining - 1 } });
  } catch (e) { logger.error('AI suggest error:', e.message); next(e); }
};

module.exports = { getBroadcasts, createBroadcast, updateBroadcast, sendBroadcast, deleteBroadcast, aiSuggestMessage };
