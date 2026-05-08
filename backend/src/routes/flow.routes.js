const express = require('express');
const router = express.Router();
const { prisma } = require('../config/database');
const { auth, requireFeature } = require('../middleware/auth.middleware');
const { generateFlowFromPrompt } = require('../services/ai.service');
const { checkAiQuota, incrementAiUsage } = require('../services/aiUsage.service');

router.get('/', auth, async (req, res, next) => {
  try {
    const flows = await prisma.flow.findMany({ where: { businessId: req.businessId }, orderBy: { createdAt: 'desc' } });
    res.json(flows);
  } catch (e) { next(e); }
});

router.get('/:id', auth, async (req, res, next) => {
  try {
    const flow = await prisma.flow.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!flow) return res.status(404).json({ error: 'Flow not found' });
    res.json(flow);
  } catch (e) { next(e); }
});

router.post('/', auth, requireFeature('flows'), async (req, res, next) => {
  try {
    const { name, trigger, nodes, edges, isActive } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const flow = await prisma.flow.create({ data: { businessId: req.businessId, name, trigger: trigger || 'new_customer', nodes: nodes || [], edges: edges || [], isActive: isActive !== false } });
    res.status(201).json(flow);
  } catch (e) { next(e); }
});

router.put('/:id', auth, requireFeature('flows'), async (req, res, next) => {
  try {
    const flow = await prisma.flow.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(flow);
  } catch (e) { next(e); }
});

router.delete('/:id', auth, requireFeature('flows'), async (req, res, next) => {
  try {
    await prisma.flow.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Deleted' });
  } catch (e) { next(e); }
});

// AI flow generation with monthly quota
router.post('/generate/ai', auth, requireFeature('flows'), async (req, res, next) => {
  try {
    const quota = await checkAiQuota(req.businessId, 'flow_generate');
    if (!quota.allowed) {
      return res.status(403).json({
        error: `Monthly AI flow generation limit reached (${quota.used}/${quota.limit}). Resets on the 1st of next month.`,
        quota,
      });
    }

    const { prompt, businessContext } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt required' });

    const business = await prisma.business.findUnique({ where: { id: req.businessId }, include: { plan: true } });
    const productTypes = await prisma.productType.findMany({ where: { businessId: req.businessId }, select: { name: true, icon: true } });

    const result = await generateFlowFromPrompt(prompt, {
      businessName: business.name,
      businessType: business.businessType || 'general',
      productTypes: productTypes.map(t => `${t.icon} ${t.name}`),
      planFeatures: business.plan?.features || [],
    });

    if (!result) return res.status(500).json({ error: 'AI could not generate a flow. Please try a more specific prompt.' });

    await incrementAiUsage(req.businessId, 'flow_generate');
    res.json({ ...result, quota: { ...quota, used: quota.used + 1, remaining: quota.remaining - 1 } });
  } catch (e) { next(e); }
});

// Get AI usage for current month
router.get('/ai/usage', auth, async (req, res, next) => {
  try {
    const { getMonthlyUsage } = require('../services/aiUsage.service');
    const usage = await getMonthlyUsage(req.businessId);
    res.json(usage);
  } catch (e) { next(e); }
});

module.exports = router;
