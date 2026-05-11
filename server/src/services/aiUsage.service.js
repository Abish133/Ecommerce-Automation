/**
 * AI Usage Tracker
 * Tracks monthly AI feature usage per business against plan limits.
 * Features: broadcast_suggest, flow_generate, bulk_upload
 * 
 * Plan limits (maxAiBroadcast, maxAiFlowGenerate, maxAiBulkUpload):
 *   Starter: 0 / 0 / 0  (no AI)
 *   Growth:  10 / 10 / 20
 *   Pro:     30 / 30 / 30 (max, never unlimited)
 */
const { prisma } = require('../config/database');

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const FEATURE_LIMIT_MAP = {
  broadcast_suggest: 'maxAiBroadcast',
  flow_generate:     'maxAiFlowGenerate',
  bulk_upload:       'maxAiBulkUpload',
};

/**
 * Check if a business has remaining AI quota for a feature this month.
 * Returns { allowed: boolean, used: number, limit: number, remaining: number }
 */
async function checkAiQuota(businessId, feature) {
  const limitField = FEATURE_LIMIT_MAP[feature];
  if (!limitField) return { allowed: false, used: 0, limit: 0, remaining: 0 };

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { plan: true },
  });

  const limit = business?.plan?.[limitField] ?? 0;
  if (limit === 0) return { allowed: false, used: 0, limit: 0, remaining: 0 };

  const month = currentMonth();
  const record = await prisma.aiUsage.findUnique({
    where: { businessId_month_feature: { businessId, month, feature } },
  });

  const used = record?.usedCount ?? 0;
  const remaining = Math.max(0, limit - used);
  return { allowed: remaining > 0, used, limit, remaining };
}

/**
 * Increment AI usage for a feature. Call after successful AI call.
 */
async function incrementAiUsage(businessId, feature) {
  const month = currentMonth();
  await prisma.aiUsage.upsert({
    where: { businessId_month_feature: { businessId, month, feature } },
    update: { usedCount: { increment: 1 } },
    create: { businessId, month, feature, usedCount: 1 },
  });
}

/**
 * Get all AI usage for a business this month.
 */
async function getMonthlyUsage(businessId) {
  const month = currentMonth();
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { plan: true },
  });

  const usages = await prisma.aiUsage.findMany({
    where: { businessId, month },
  });

  const features = Object.keys(FEATURE_LIMIT_MAP);
  return features.map(feature => {
    const limitField = FEATURE_LIMIT_MAP[feature];
    const limit = business?.plan?.[limitField] ?? 0;
    const record = usages.find(u => u.feature === feature);
    const used = record?.usedCount ?? 0;
    return {
      feature,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      available: limit > 0 && used < limit,
    };
  });
}

module.exports = { checkAiQuota, incrementAiUsage, getMonthlyUsage };
