const express = require('express');
const router = express.Router();
const { getBroadcasts, createBroadcast, updateBroadcast, sendBroadcast, deleteBroadcast, aiSuggestMessage } = require('../controllers/broadcast.controller');
const { auth, requireRole, requireFeature } = require('../middleware/auth.middleware');

router.get('/', auth, getBroadcasts);
// Mutations/sends must be gated by plan feature, otherwise costs can spike for lower plans.
router.post('/', auth, requireRole('owner', 'super_admin'), requireFeature('broadcasts'), createBroadcast);
router.put('/:id', auth, requireRole('owner', 'super_admin'), requireFeature('broadcasts'), updateBroadcast);
router.post('/:id/send', auth, requireRole('owner', 'super_admin'), requireFeature('broadcasts'), sendBroadcast);
router.delete('/:id', auth, requireRole('owner', 'super_admin'), requireFeature('broadcasts'), deleteBroadcast);
router.post('/ai-suggest', auth, aiSuggestMessage);

module.exports = router;
