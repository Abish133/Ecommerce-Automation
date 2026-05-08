const { prisma } = require('../config/database');

/**
 * Resolve a list of customers for a given targeting spec.
 * targetType: 'all' | 'individual' | 'tag' | 'segment'
 * targetValue: customerIds[] (individual), tag name (tag), segment name (segment)
 */
async function resolveTargetCustomers(businessId, targetType, targetValue) {
  const baseWhere = { businessId, isBlocked: false, phone: { not: '' } };

  if (targetType === 'individual') {
    const ids = Array.isArray(targetValue) ? targetValue : [];
    if (!ids.length) return [];
    return prisma.customer.findMany({
      where: { ...baseWhere, id: { in: ids } },
      select: { id: true, phone: true, name: true },
    });
  }

  if (targetType === 'tag') {
    const tag = (targetValue || '').trim();
    if (!tag) return [];
    return prisma.customer.findMany({
      where: { ...baseWhere, tags: { has: tag } },
      select: { id: true, phone: true, name: true },
    });
  }

  if (targetType === 'segment') {
    const seg = (targetValue || '').trim();
    const segWhere = { ...baseWhere };
    if (seg === 'new') segWhere.segment = 'new';
    else if (seg === 'returning') segWhere.totalOrders = { gt: 0 };
    else if (seg === 'vip') segWhere.totalSpent = { gte: 10000 };
    else if (seg === 'inactive') segWhere.lastOrderAt = { lt: new Date(Date.now() - 30 * 24 * 3600 * 1000) };
    else if (seg) segWhere.segment = seg;
    return prisma.customer.findMany({
      where: segWhere,
      select: { id: true, phone: true, name: true },
    });
  }

  // 'all' or fallback
  return prisma.customer.findMany({
    where: baseWhere,
    select: { id: true, phone: true, name: true },
  });
}

module.exports = { resolveTargetCustomers };
