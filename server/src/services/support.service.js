/**
 * Support Service — Real-time WebSocket Live Chat
 * Architecture:
 * - Customer texts "support" on WhatsApp -> SupportSession created (waiting)
 * - Staff dashboard shows queue; staff accepts -> session becomes active
 * - Staff types in dashboard -> sent via WhatsApp to customer
 * - Customer replies WhatsApp -> pushed via WebSocket to staff dashboard
 * - One session per customer at a time; only one staff per session
 * - Transfer between staff supported
 */
const { prisma } = require('../config/database');
const WhatsAppService = require('./whatsapp.service');
const logger = require('../config/logger');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

// WebSocket registry: Map<businessId, Map<staffId, ws>>
const wsClients = new Map();

function registerClient(businessId, staffId, ws) {
  if (!wsClients.has(businessId)) wsClients.set(businessId, new Map());
  wsClients.get(businessId).set(staffId, ws);
  logger.info(`WS connected: staff ${staffId} for business ${businessId}`);
}

function removeClient(businessId, staffId) {
  wsClients.get(businessId)?.delete(staffId);
}

function broadcastToBusiness(businessId, data) {
  const clients = wsClients.get(businessId);
  if (!clients) return;
  const payload = JSON.stringify(data);
  for (const [, ws] of clients) {
    try { if (ws.readyState === 1) ws.send(payload); } catch {}
  }
}

function sendToStaff(businessId, staffId, data) {
  const ws = wsClients.get(businessId)?.get(staffId);
  try { if (ws?.readyState === 1) ws.send(JSON.stringify(data)); } catch {}
}

async function getOrCreateSession(businessId, customerId, channel = 'whatsapp') {
  let session = await prisma.supportSession.findFirst({
    where: { businessId, customerId, status: { in: ['waiting', 'active'] } },
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 20 } },
  });
  if (session) return session;

  session = await prisma.supportSession.create({
    data: { businessId, customerId, status: 'waiting', channel },
    include: { messages: true },
  });

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  broadcastToBusiness(businessId, { type: 'new_session', session: { ...session, customer } });
  return session;
}

async function customerSendMessage(businessId, customerId, content, msgType = 'text') {
  const session = await prisma.supportSession.findFirst({
    where: { businessId, customerId, status: { in: ['waiting', 'active'] } },
  });
  if (!session) return null;

  const msg = await prisma.supportMessage.create({
    data: { sessionId: session.id, senderType: 'customer', senderId: customerId, content, msgType },
  });

  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  broadcastToBusiness(businessId, {
    type: 'new_message',
    sessionId: session.id,
    message: { ...msg, customer },
  });
  return msg;
}

async function acceptSession(sessionId, staffId) {
  const existing = await prisma.supportSession.findUnique({ where: { id: sessionId } });
  if (existing?.staffId && existing.staffId !== staffId) {
    throw new Error('Session already accepted by another agent');
  }
  const session = await prisma.supportSession.update({
    where: { id: sessionId },
    data: { status: 'active', staffId },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  // Add a bot message in session
  await prisma.supportMessage.create({
    data: { sessionId, senderType: 'bot', content: 'Agent joined the session', msgType: 'text' },
  });

  broadcastToBusiness(session.businessId, { type: 'session_accepted', sessionId, staffId });
  return session;
}

async function staffSendMessage(sessionId, staffId, content) {
  const session = await prisma.supportSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new Error('Session not found');
  if (session.status === 'closed') throw new Error('Session is closed');

  const staff = await prisma.user.findUnique({ where: { id: staffId } });
  const msg = await prisma.supportMessage.create({
    data: { sessionId, senderType: 'staff', senderId: staffId, content, msgType: 'text' },
  });

  // Send WhatsApp message to customer
  try {
    const business = await prisma.business.findUnique({ where: { id: session.businessId } });
    const customer = await prisma.customer.findUnique({ where: { id: session.customerId } });
    if (business && customer) {
      const wa = new WhatsAppService(business);
      await wa.sendText(
        WhatsAppService.formatPhone(customer.phone),
        `*Support — ${business.name}*\n\n${content}\n\n_Reply to continue chatting or type *menu* to browse._`
      );
      await prisma.conversation.create({
        data: { businessId: session.businessId, customerId: session.customerId, direction: 'outbound', type: 'text', content: content.substring(0, 200) },
      }).catch(() => {});
    }
  } catch (err) {
    logger.error('Support WA send error:', err.message);
  }

  broadcastToBusiness(session.businessId, {
    type: 'new_message',
    sessionId,
    message: { ...msg, staffName: staff?.name },
  });
  return msg;
}

async function staffSendMedia(sessionId, staffId, file, type = 'image') {
  const session = await prisma.supportSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new Error('Session not found');
  if (session.status === 'closed') throw new Error('Session is closed');

  const business = await prisma.business.findUnique({ where: { id: session.businessId } });
  const customer = await prisma.customer.findUnique({ where: { id: session.customerId } });
  if (!business || !customer) throw new Error('Business or customer not found');

  // Save file to disk (images compressed via sharp)
  const uploadsRoot = path.join(__dirname, '../uploads/support');
  if (!fs.existsSync(uploadsRoot)) fs.mkdirSync(uploadsRoot, { recursive: true });

  const extFromMime = (mime) => {
    if (!mime) return 'bin';
    const parts = mime.split('/');
    return parts[1] || 'bin';
  };

  let relativePath;
  try {
    if (type === 'image') {
      const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
      const fullPath = path.join(uploadsRoot, filename);
      await sharp(file.buffer)
        .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 72 })
        .toFile(fullPath);
      relativePath = `/uploads/support/${filename}`;
    } else {
      const ext = extFromMime(file.mimetype);
      const safeExt = ext.length > 6 ? 'bin' : ext;
      const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
      const fullPath = path.join(uploadsRoot, filename);
      fs.writeFileSync(fullPath, file.buffer);
      relativePath = `/uploads/support/${filename}`;
    }
  } catch (err) {
    logger.error('Support media save error:', err.message);
    throw new Error('Failed to process media');
  }

  const msgType = type === 'image' ? 'image' : 'file';

  // Send via WhatsApp
  try {
    const wa = new WhatsAppService(business);
    const to = WhatsAppService.formatPhone(customer.phone);
    const baseUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
    const mediaUrl = relativePath.startsWith('http') ? relativePath : `${baseUrl}${relativePath}`;

    if (msgType === 'image') {
      await wa.sendImage(to, mediaUrl, 'Support');
    } else {
      await wa.sendDocument(to, mediaUrl, file.originalname || 'attachment', 'Support attachment');
    }

    await prisma.conversation.create({
      data: {
        businessId: session.businessId,
        customerId: session.customerId,
        direction: 'outbound',
        type: msgType,
        content: relativePath.substring(0, 200),
      },
    }).catch(() => {});
  } catch (err) {
    logger.error('Support WA media send error:', err.message);
  }

  // Persist support message for dashboard
  const msg = await prisma.supportMessage.create({
    data: { sessionId, senderType: 'staff', senderId: staffId, content: relativePath, msgType },
  });

  const staff = await prisma.user.findUnique({ where: { id: staffId } });

  broadcastToBusiness(session.businessId, {
    type: 'new_message',
    sessionId,
    message: { ...msg, staffName: staff?.name },
  });

  return msg;
}

async function closeSession(sessionId, staffId) {
  const session = await prisma.supportSession.update({
    where: { id: sessionId },
    data: { status: 'closed', closedAt: new Date() },
  });

  try {
    const business = await prisma.business.findUnique({ where: { id: session.businessId } });
    const customer = await prisma.customer.findUnique({ where: { id: session.customerId } });
    if (business && customer) {
      const wa = new WhatsAppService(business);
      await wa.sendText(
        WhatsAppService.formatPhone(customer.phone),
        `*Support Session Closed*\n\nYour request has been resolved. Thank you for contacting *${business.name}*!\n\nFor further help, type *menu* and select Support. Have a great day!`
      );
    }
  } catch (err) {
    logger.error('Support close notify error:', err.message);
  }

  broadcastToBusiness(session.businessId, { type: 'session_closed', sessionId });
  return session;
}

async function transferSession(sessionId, toStaffId) {
  const toStaff = await prisma.user.findUnique({ where: { id: toStaffId } });
  const session = await prisma.supportSession.update({
    where: { id: sessionId },
    data: { staffId: toStaffId, status: 'active' },
  });

  await prisma.supportMessage.create({
    data: { sessionId, senderType: 'bot', content: `Session transferred to ${toStaff?.name || 'another agent'}`, msgType: 'text' },
  });

  broadcastToBusiness(session.businessId, {
    type: 'session_transferred',
    sessionId,
    toStaffId,
    toStaffName: toStaff?.name,
  });

  sendToStaff(session.businessId, toStaffId, {
    type: 'assigned_session',
    sessionId,
    message: 'You have been assigned a support session.',
  });

  return session;
}

async function getSessions(businessId, status) {
  const where = { businessId };
  if (status) where.status = status;
  else where.status = { in: ['waiting', 'active'] };

  const sessions = await prisma.supportSession.findMany({
    where,
    include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } },
    orderBy: { createdAt: 'asc' },
  });

  return Promise.all(sessions.map(async s => {
    const customer = await prisma.customer.findUnique({
      where: { id: s.customerId },
      select: { id: true, name: true, phone: true, tags: true },
    });
    const staff = s.staffId
      ? await prisma.user.findUnique({ where: { id: s.staffId }, select: { id: true, name: true } })
      : null;
    return { ...s, customer, staff };
  }));
}

async function getSessionMessages(sessionId) {
  return prisma.supportMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'asc' },
  });
}

module.exports = {
  registerClient, removeClient, broadcastToBusiness, sendToStaff,
  getOrCreateSession, customerSendMessage, staffSendMessage,
  staffSendMedia, acceptSession, closeSession, transferSession,
  getSessions, getSessionMessages,
};
