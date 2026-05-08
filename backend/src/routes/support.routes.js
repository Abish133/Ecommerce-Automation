const express = require('express');
const router = express.Router();
const multer = require('multer');
const { auth } = require('../middleware/auth.middleware');
const supportSvc = require('../services/support.service');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// Get all active/waiting sessions for the business
router.get('/sessions', auth, async (req, res, next) => {
  try {
    const { status } = req.query;
    const sessions = await supportSvc.getSessions(req.businessId, status);
    res.json(sessions);
  } catch (e) { next(e); }
});

// Get messages for a session
router.get('/sessions/:id/messages', auth, async (req, res, next) => {
  try {
    const msgs = await supportSvc.getSessionMessages(req.params.id);
    res.json(msgs);
  } catch (e) { next(e); }
});

// Staff accepts a waiting session
router.post('/sessions/:id/accept', auth, async (req, res, next) => {
  try {
    const session = await supportSvc.acceptSession(req.params.id, req.user.id);
    res.json(session);
  } catch (e) {
    if (e.message === 'Session already accepted by another agent') {
      return res.status(409).json({ error: e.message });
    }
    next(e);
  }
});

// Staff sends a message
router.post('/sessions/:id/message', auth, async (req, res, next) => {
  try {
    const { content } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'Message content required' });
    const msg = await supportSvc.staffSendMessage(req.params.id, req.user.id, content.trim());
    res.json(msg);
  } catch (e) { next(e); }
});

// Staff sends media (image / file / video)
router.post('/sessions/:id/media', auth, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File required' });
    const type = req.body.type || 'image';
    const msg = await supportSvc.staffSendMedia(req.params.id, req.user.id, req.file, type);
    res.json(msg);
  } catch (e) { next(e); }
});

// Close a session
router.post('/sessions/:id/close', auth, async (req, res, next) => {
  try {
    const session = await supportSvc.closeSession(req.params.id, req.user.id);
    res.json(session);
  } catch (e) { next(e); }
});

// Transfer session to another staff
router.post('/sessions/:id/transfer', auth, async (req, res, next) => {
  try {
    const { toStaffId } = req.body;
    if (!toStaffId) return res.status(400).json({ error: 'toStaffId required' });
    const session = await supportSvc.transferSession(req.params.id, toStaffId);
    res.json(session);
  } catch (e) { next(e); }
});

// Get available staff for transfer
router.get('/staff', auth, async (req, res, next) => {
  try {
    const { prisma } = require('../config/database');
    const staff = await prisma.user.findMany({
      where: { businessId: req.businessId, isActive: true, role: { in: ['owner', 'staff'] } },
      select: { id: true, name: true, email: true, role: true },
    });
    res.json(staff);
  } catch (e) { next(e); }
});

module.exports = router;
