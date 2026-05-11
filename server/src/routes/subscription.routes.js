const express = require('express');
const router = express.Router();
const { getPlans, getCurrentSubscription, createUpgradeOrder, verifyAndUpgrade } = require('../controllers/subscription.controller');
const { auth } = require('../middleware/auth.middleware');

router.get('/plans', getPlans);
router.get('/current', auth, getCurrentSubscription);
router.post('/create-order', auth, createUpgradeOrder);
router.post('/verify', auth, verifyAndUpgrade);

module.exports = router;
