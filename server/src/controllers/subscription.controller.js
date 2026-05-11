const Razorpay = require('razorpay');
const { prisma } = require('../config/database');
const logger = require('../config/logger');

function getRazorpay() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || keyId === 'rzp_test_your_key_id') return null;
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

// Get all plans
const getPlans = async (req, res, next) => {
  try {
    const plans = await prisma.plan.findMany({ where: { isActive: true }, orderBy: { price: 'asc' } });
    res.json(plans);
  } catch (e) { next(e); }
};

// Get current subscription
const getCurrentSubscription = async (req, res, next) => {
  try {
    const sub = await prisma.subscription.findFirst({
      where: { businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    res.json(sub);
  } catch (e) { next(e); }
};

// Create Razorpay order for plan upgrade
const createUpgradeOrder = async (req, res, next) => {
  try {
    const { planId } = req.body;
    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    const razorpay = getRazorpay();

    // If Razorpay not configured, return test mode response
    if (!razorpay) {
      return res.json({
        testMode: true,
        planId: plan.id,
        planName: plan.name,
        amount: plan.price * 100,
        currency: 'INR',
        keyId: 'rzp_test_demo',
        orderId: `test_order_${Date.now()}`,
        message: 'Razorpay is in test mode. Configure real keys for live payments.',
      });
    }

    const order = await razorpay.orders.create({
      amount: plan.price * 100, // paise
      currency: 'INR',
      receipt: `sub_${req.businessId}_${Date.now()}`,
      notes: { businessId: req.businessId, planId: plan.id },
    });

    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      planId: plan.id,
      planName: plan.name,
    });
  } catch (e) { next(e); }
};

// Verify payment & upgrade plan
const verifyAndUpgrade = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, testMode } = req.body;

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    // In test mode, skip signature verification
    if (!testMode) {
      const crypto = require('crypto');
      const expectedSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (expectedSig !== razorpay_signature) {
        return res.status(400).json({ error: 'Payment verification failed' });
      }
    }

    // Update business plan and create subscription
    const periodEnd = new Date();
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    await prisma.$transaction(async (tx) => {
      await tx.business.update({ where: { id: req.businessId }, data: { planId: plan.id } });
      await tx.subscription.create({
        data: {
          businessId: req.businessId, planId: plan.id,
          razorpaySubId: razorpay_payment_id || `test_${Date.now()}`,
          status: 'active',
          currentPeriodStart: new Date(),
          currentPeriodEnd: periodEnd,
        },
      });
    });

    // Return fresh auth data
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { business: { include: { plan: true } } },
    });

    res.json({
      success: true,
      message: `Successfully upgraded to ${plan.name} plan!`,
      plan: { name: user.business.plan.name, features: user.business.plan.features, maxProducts: user.business.plan.maxProducts, maxStaff: user.business.plan.maxStaff },
    });
  } catch (e) { next(e); }
};

module.exports = { getPlans, getCurrentSubscription, createUpgradeOrder, verifyAndUpgrade };
