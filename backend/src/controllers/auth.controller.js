const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/database');

const generateToken = (user) => jwt.sign(
  { userId: user.id, businessId: user.businessId, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

// Register new business + owner
const register = async (req, res, next) => {
  try {
    const { businessName, name, email, password, planId } = req.body;
    if (!businessName || !name || !email || !password) {
      return res.status(400).json({ error: 'All fields required' });
    }

    const existing = await prisma.user.findFirst({ where: { email } });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const plan = await prisma.plan.findFirst({ where: { isActive: true, ...(planId ? { id: planId } : { name: 'Starter' }) } });
    if (!plan) return res.status(400).json({ error: 'Invalid plan' });

    const hashed = await bcrypt.hash(password, 12);
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    const business = await prisma.business.create({
      data: {
        name: businessName,
        email,
        planId: plan.id,
        trialEndsAt,
        users: {
          create: { name, email, password: hashed, role: 'owner' }
        },
        subscriptions: {
          create: {
            planId: plan.id,
            status: 'trial',
            currentPeriodStart: new Date(),
            currentPeriodEnd: trialEndsAt,
          }
        }
      },
      include: { users: true, plan: true }
    });

    const user = business.users[0];
    const token = generateToken(user);
    await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });

    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role }, business: { id: business.id, name: business.name }, plan: plan.name });
  } catch (error) { next(error); }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const user = await prisma.user.findFirst({
      where: { email, isActive: true },
      include: { business: { include: { plan: true } } }
    });

    if (!user || !await bcrypt.compare(password, user.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);
    await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, permissions: user.permissions },
      business: { id: user.business.id, name: user.business.name, logo: user.business.logo },
      plan: { name: user.business.plan.name, features: user.business.plan.features }
    });
  } catch (error) { next(error); }
};

const me = async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { business: { include: { plan: true } } }
  });
  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role, permissions: user.permissions },
    business: { id: user.business.id, name: user.business.name, logo: user.business.logo, waPhoneNumberId: user.business.waPhoneNumberId },
    plan: { name: user.business.plan.name, features: user.business.plan.features, maxProducts: user.business.plan.maxProducts, maxStaff: user.business.plan.maxStaff }
  });
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!await bcrypt.compare(currentPassword, user.password)) {
      return res.status(400).json({ error: 'Current password incorrect' });
    }
    const hashed = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: req.user.id }, data: { password: hashed } });
    res.json({ message: 'Password changed successfully' });
  } catch (error) { next(error); }
};

// Staff management
const createStaff = async (req, res, next) => {
  try {
    const { name, email, password, role, permissions } = req.body;
    const plan = req.user.business.plan;
    const staffCount = await prisma.user.count({ where: { businessId: req.businessId, role: { not: 'owner' } } });
    if (staffCount >= plan.maxStaff) {
      return res.status(403).json({ error: `Your plan allows max ${plan.maxStaff} staff members` });
    }
    const hashed = await bcrypt.hash(password || 'changeme123', 12);
    const staff = await prisma.user.create({
      data: { businessId: req.businessId, name, email, password: hashed, role: role || 'staff', permissions: permissions || [] }
    });
    res.status(201).json(staff);
  } catch (error) { next(error); }
};

const getStaff = async (req, res, next) => {
  try {
    const staff = await prisma.user.findMany({ where: { businessId: req.businessId }, select: { id: true, name: true, email: true, role: true, permissions: true, isActive: true, lastLogin: true, createdAt: true } });
    res.json(staff);
  } catch (error) { next(error); }
};

const updateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, email, role, permissions, isActive, password } = req.body;
    const data = {};
    if (name !== undefined) data.name = name;
    if (email !== undefined) data.email = email;
    if (role !== undefined) data.role = role;
    if (permissions !== undefined) data.permissions = permissions;
    if (isActive !== undefined) data.isActive = isActive;
    if (password && password.length >= 6) {
      const bcrypt = require('bcryptjs');
      data.password = await bcrypt.hash(password, 12);
    }
    const staff = await prisma.user.update({ where: { id, businessId: req.businessId }, data });
    res.json(staff);
  } catch (error) { next(error); }
};

module.exports = { register, login, me, changePassword, createStaff, getStaff, updateStaff };
