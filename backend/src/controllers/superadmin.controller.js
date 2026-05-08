const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/database');

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || 'admin@chatflow.io';
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@2026';

const superAdminLogin = async (req, res) => {
  const { email, password } = req.body;
  if (email !== SUPER_ADMIN_EMAIL || password !== SUPER_ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid super admin credentials' });
  }
  const token = jwt.sign({ role: 'super_admin', email }, process.env.JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, role: 'super_admin', email });
};

const getAllBusinesses = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const where = {};
    if (search) where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
    const [businesses, total] = await Promise.all([
      prisma.business.findMany({
        where,
        include: {
          plan: true,
          subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
          _count: { select: { customers: true, orders: true, users: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: Number(limit),
      }),
      prisma.business.count({ where }),
    ]);
    res.json({ businesses, total, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
};

const getBusinessDetail = async (req, res, next) => {
  try {
    const business = await prisma.business.findUnique({
      where: { id: req.params.id },
      include: {
        plan: true,
        users: { select: { id: true, name: true, email: true, role: true, isActive: true, lastLogin: true } },
        subscriptions: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { customers: true, orders: true, products: true } },
      },
    });
    if (!business) return res.status(404).json({ error: 'Business not found' });
    res.json(business);
  } catch (e) { next(e); }
};

const createBusiness = async (req, res, next) => {
  try {
    const { businessName, ownerName, email, password, planName = 'Starter', businessType = 'general', phone } = req.body;
    if (!businessName || !ownerName || !email || !password) {
      return res.status(400).json({ error: 'businessName, ownerName, email, password required' });
    }
    const existing = await prisma.user.findFirst({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const plan = await prisma.plan.findFirst({ where: { name: planName, isActive: true } });
    if (!plan) return res.status(400).json({ error: 'Plan not found' });

    const hashed = await bcrypt.hash(password, 12);
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    const business = await prisma.business.create({
      data: {
        name: businessName, email, phone: phone || null, businessType, planId: plan.id, trialEndsAt,
        waWebhookToken: `WH_${Date.now()}`,
        users: { create: { name: ownerName, email, password: hashed, role: 'owner' } },
        subscriptions: { create: { planId: plan.id, status: 'trial', currentPeriodStart: new Date(), currentPeriodEnd: trialEndsAt } },
      },
      include: { plan: true, users: true },
    });
    res.status(201).json(business);
  } catch (e) { next(e); }
};

const toggleBusiness = async (req, res, next) => {
  try {
    const business = await prisma.business.findUnique({ where: { id: req.params.id } });
    if (!business) return res.status(404).json({ error: 'Not found' });
    const updated = await prisma.business.update({ where: { id: req.params.id }, data: { isActive: !business.isActive } });
    res.json(updated);
  } catch (e) { next(e); }
};

const changePlan = async (req, res, next) => {
  try {
    const { planName } = req.body;
    const plan = await prisma.plan.findFirst({ where: { name: planName } });
    if (!plan) return res.status(400).json({ error: 'Plan not found' });
    const endDate = new Date(); endDate.setMonth(endDate.getMonth() + 1);
    await prisma.$transaction(async (tx) => {
      await tx.business.update({ where: { id: req.params.id }, data: { planId: plan.id } });
      await tx.subscription.updateMany({ where: { businessId: req.params.id, status: { in: ['active', 'trial'] } }, data: { status: 'cancelled' } });
      await tx.subscription.create({ data: { businessId: req.params.id, planId: plan.id, status: 'active', currentPeriodStart: new Date(), currentPeriodEnd: endDate } });
    });
    res.json({ message: `Plan changed to ${planName}` });
  } catch (e) { next(e); }
};

const impersonateBusiness = async (req, res, next) => {
  try {
    const owner = await prisma.user.findFirst({
      where: { businessId: req.params.id, role: 'owner' },
      include: { business: { include: { plan: true } } },
    });
    if (!owner) return res.status(404).json({ error: 'Business owner not found' });
    const token = jwt.sign({ userId: owner.id, businessId: owner.businessId, role: owner.role }, process.env.JWT_SECRET, { expiresIn: '2h' });
    res.json({
      token,
      user: { id: owner.id, name: owner.name, email: owner.email, role: owner.role, permissions: owner.permissions },
      business: { id: owner.business.id, name: owner.business.name, logo: owner.business.logo },
      plan: { name: owner.business.plan.name, features: owner.business.plan.features },
    });
  } catch (e) { next(e); }
};

const getStats = async (req, res, next) => {
  try {
    const [totalBusinesses, activeBusinesses, totalOrders, totalRevenue, planCounts] = await Promise.all([
      prisma.business.count(),
      prisma.business.count({ where: { isActive: true } }),
      prisma.order.count(),
      prisma.order.aggregate({ where: { paymentStatus: 'paid' }, _sum: { total: true } }),
      prisma.business.groupBy({ by: ['planId'], _count: { id: true }, include: { plan: true } }),
    ]);
    const plans = await prisma.plan.findMany();
    const planBreakdown = plans.map(p => {
      const found = planCounts.find(pc => pc.planId === p.id);
      return { name: p.name, count: found?._count?.id || 0 };
    });
    res.json({ totalBusinesses, activeBusinesses, totalOrders, totalRevenue: totalRevenue._sum.total || 0, planBreakdown });
  } catch (e) { next(e); }
};

module.exports = { superAdminLogin, getAllBusinesses, getBusinessDetail, createBusiness, toggleBusiness, changePlan, impersonateBusiness, getStats };
