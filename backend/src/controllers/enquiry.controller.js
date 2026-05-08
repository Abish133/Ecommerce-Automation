const { prisma } = require('../config/database');
const { sendEnquiryCampaign, normalizeFields } = require('../services/enquiry.service');
const { resolveTargetCustomers } = require('../services/targeting.service');
const logger = require('../config/logger');

// ── Templates ───────────────────────────────────────────────────────────────

async function listTemplates(req, res, next) {
  try {
    const items = await prisma.enquiryTemplate.findMany({
      where: { businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { campaigns: true } } },
    });
    res.json(items);
  } catch (e) { next(e); }
}

async function getTemplate(req, res, next) {
  try {
    const item = await prisma.enquiryTemplate.findFirst({
      where: { id: req.params.id, businessId: req.businessId },
    });
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  } catch (e) { next(e); }
}

async function createTemplate(req, res, next) {
  try {
    const { name, description, introMessage, endMessage, fields, isActive } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const clean = normalizeFields(fields);
    if (!clean.length) return res.status(400).json({ error: 'Template must have at least one field' });
    const item = await prisma.enquiryTemplate.create({
      data: {
        businessId: req.businessId,
        name, description, introMessage, endMessage,
        fields: clean,
        isActive: isActive !== false,
      },
    });
    res.status(201).json(item);
  } catch (e) { next(e); }
}

async function updateTemplate(req, res, next) {
  try {
    const existing = await prisma.enquiryTemplate.findFirst({
      where: { id: req.params.id, businessId: req.businessId },
    });
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const { name, description, introMessage, endMessage, fields, isActive } = req.body;
    const data = { name, description, introMessage, endMessage, isActive };
    if (fields !== undefined) data.fields = normalizeFields(fields);
    const item = await prisma.enquiryTemplate.update({
      where: { id: existing.id },
      data,
    });
    res.json(item);
  } catch (e) { next(e); }
}

async function deleteTemplate(req, res, next) {
  try {
    const existing = await prisma.enquiryTemplate.findFirst({
      where: { id: req.params.id, businessId: req.businessId },
    });
    if (!existing) return res.status(404).json({ error: 'Not found' });
    const hasCampaigns = await prisma.enquiryCampaign.count({ where: { templateId: existing.id } });
    if (hasCampaigns > 0) {
      await prisma.enquiryTemplate.update({ where: { id: existing.id }, data: { isActive: false } });
      return res.json({ archived: true });
    }
    await prisma.enquiryTemplate.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (e) { next(e); }
}

// ── Campaigns ───────────────────────────────────────────────────────────────

async function listCampaigns(req, res, next) {
  try {
    const items = await prisma.enquiryCampaign.findMany({
      where: { businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
      include: { template: { select: { id: true, name: true } } },
    });
    res.json(items);
  } catch (e) { next(e); }
}

async function getCampaign(req, res, next) {
  try {
    const item = await prisma.enquiryCampaign.findFirst({
      where: { id: req.params.id, businessId: req.businessId },
      include: { template: true },
    });
    if (!item) return res.status(404).json({ error: 'Not found' });
    res.json(item);
  } catch (e) { next(e); }
}

async function previewRecipients(req, res, next) {
  try {
    const { targetType, targetCustomerIds, targetTag, targetSegment } = req.body;
    let targetValue;
    if (targetType === 'individual') targetValue = targetCustomerIds || [];
    else if (targetType === 'tag')   targetValue = targetTag;
    else if (targetType === 'segment') targetValue = targetSegment;
    const targets = await resolveTargetCustomers(req.businessId, targetType || 'all', targetValue);
    res.json({ count: targets.length, sample: targets.slice(0, 20) });
  } catch (e) { next(e); }
}

async function createCampaign(req, res, next) {
  try {
    const { templateId, name, targetType, targetCustomerIds, targetTag, targetSegment } = req.body;
    if (!templateId) return res.status(400).json({ error: 'templateId is required' });
    const tpl = await prisma.enquiryTemplate.findFirst({
      where: { id: templateId, businessId: req.businessId },
    });
    if (!tpl) return res.status(404).json({ error: 'Template not found' });

    const campaign = await prisma.enquiryCampaign.create({
      data: {
        businessId: req.businessId,
        templateId,
        name: name || tpl.name,
        targetType: targetType || 'all',
        targetCustomerIds: Array.isArray(targetCustomerIds) ? targetCustomerIds : [],
        targetTag: targetTag || null,
        targetSegment: targetSegment || null,
        status: 'draft',
      },
    });
    res.status(201).json(campaign);
  } catch (e) { next(e); }
}

async function sendCampaign(req, res, next) {
  try {
    const campaign = await prisma.enquiryCampaign.findFirst({
      where: { id: req.params.id, businessId: req.businessId },
    });
    if (!campaign) return res.status(404).json({ error: 'Not found' });
    // Fire and forget — long-running
    sendEnquiryCampaign(campaign.id).catch(err => logger.error('sendEnquiryCampaign failed:', err.message));
    res.json({ status: 'sending' });
  } catch (e) { next(e); }
}

async function deleteCampaign(req, res, next) {
  try {
    const existing = await prisma.enquiryCampaign.findFirst({
      where: { id: req.params.id, businessId: req.businessId },
    });
    if (!existing) return res.status(404).json({ error: 'Not found' });
    await prisma.enquiryResponse.deleteMany({ where: { campaignId: existing.id } });
    await prisma.enquiryCampaign.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (e) { next(e); }
}

// ── Responses ───────────────────────────────────────────────────────────────

async function listResponses(req, res, next) {
  try {
    const { campaignId } = req.query;
    const where = { businessId: req.businessId };
    if (campaignId) where.campaignId = campaignId;
    const items = await prisma.enquiryResponse.findMany({
      where,
      orderBy: { startedAt: 'desc' },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        campaign: { select: { id: true, name: true, templateId: true } },
      },
      take: 500,
    });
    res.json(items);
  } catch (e) { next(e); }
}

async function exportResponsesCsv(req, res, next) {
  try {
    const campaign = await prisma.enquiryCampaign.findFirst({
      where: { id: req.params.campaignId, businessId: req.businessId },
      include: { template: true },
    });
    if (!campaign) return res.status(404).json({ error: 'Not found' });

    const responses = await prisma.enquiryResponse.findMany({
      where: { campaignId: campaign.id },
      include: { customer: { select: { name: true, phone: true } } },
      orderBy: { startedAt: 'desc' },
    });

    const fields = Array.isArray(campaign.template.fields) ? campaign.template.fields : [];
    const esc = (v) => {
      if (v == null) return '';
      const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = ['Customer', 'Phone', 'Status', 'Started', 'Completed', ...fields.map(f => f.label)];
    const rows = responses.map(r => [
      r.customer?.name || '',
      r.customer?.phone || '',
      r.status,
      r.startedAt?.toISOString() || '',
      r.completedAt?.toISOString() || '',
      ...fields.map(f => r.answers?.[f.id] ?? ''),
    ]);
    const csv = [header, ...rows].map(row => row.map(esc).join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="enquiry-${campaign.id}.csv"`);
    res.send(csv);
  } catch (e) { next(e); }
}

module.exports = {
  listTemplates, getTemplate, createTemplate, updateTemplate, deleteTemplate,
  listCampaigns, getCampaign, createCampaign, sendCampaign, deleteCampaign,
  previewRecipients,
  listResponses, exportResponsesCsv,
};
