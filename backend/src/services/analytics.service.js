const { prisma } = require('../config/database');

async function getAnalytics(businessId, period = '30d') {
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  const from = new Date(); from.setDate(from.getDate() - days);
  const prev = new Date(); prev.setDate(prev.getDate() - days * 2);

  const [
    totalOrders, prevOrders,
    totalRevenue, prevRevenue,
    totalCustomers, prevCustomers,
    newCustomers, prevNew,
    deliveredOrders,
    cancelledOrders,
    pendingOrders,
    returnsCount,
    reviewsCount,
    avgRatingResult,
    couponUsage,
    abandonedCarts,
    recoveredCarts,
    bulkEnquiries,
    wishlistCount,
    topProducts,
    ordersByStatus,
    revenueByDay,
    customerSegments,
    paymentMethods,
    lowStockProducts,
  ] = await Promise.all([
    prisma.order.count({ where: { businessId, createdAt: { gte: from } } }),
    prisma.order.count({ where: { businessId, createdAt: { gte: prev, lt: from } } }),
    prisma.order.aggregate({ where: { businessId, createdAt: { gte: from }, paymentStatus: 'paid' }, _sum: { total: true } }),
    prisma.order.aggregate({ where: { businessId, createdAt: { gte: prev, lt: from }, paymentStatus: 'paid' }, _sum: { total: true } }),
    prisma.customer.count({ where: { businessId, createdAt: { gte: from } } }),
    prisma.customer.count({ where: { businessId, createdAt: { gte: prev, lt: from } } }),
    prisma.customer.count({ where: { businessId, isNew: false, createdAt: { gte: from } } }),
    prisma.customer.count({ where: { businessId, isNew: false, createdAt: { gte: prev, lt: from } } }),
    prisma.order.count({ where: { businessId, createdAt: { gte: from }, status: 'delivered' } }),
    prisma.order.count({ where: { businessId, createdAt: { gte: from }, status: 'cancelled' } }),
    prisma.order.count({ where: { businessId, status: { in: ['pending', 'confirmed', 'processing'] } } }),
    prisma.order.count({ where: { businessId, createdAt: { gte: from }, returnStatus: { not: null } } }),
    prisma.review.count({ where: { businessId, createdAt: { gte: from } } }),
    prisma.review.aggregate({ where: { businessId, isPublished: true }, _avg: { rating: true } }),
    prisma.coupon.findMany({ where: { businessId }, include: { _count: { select: { usages: true } } }, orderBy: { usedCount: 'desc' }, take: 5 }),
    prisma.abandonedCart.count({ where: { businessId, createdAt: { gte: from } } }),
    prisma.abandonedCart.count({ where: { businessId, createdAt: { gte: from }, recovered: true } }),
    prisma.bulkEnquiry.count({ where: { businessId, createdAt: { gte: from } } }),
    prisma.wishlist.count({ where: { businessId, createdAt: { gte: from } } }),
    // Top products by revenue
    prisma.orderItem.groupBy({
      by: ['productId', 'name'],
      where: { order: { businessId, createdAt: { gte: from }, paymentStatus: 'paid' } },
      _sum: { price: true, quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 10,
    }),
    // Orders by status
    prisma.order.groupBy({ by: ['status'], where: { businessId, createdAt: { gte: from } }, _count: { status: true } }),
    // Revenue by day (last N days)
    prisma.$queryRaw`
      SELECT DATE(created_at) as date, SUM(total) as revenue, COUNT(*) as orders
      FROM "Order"
      WHERE business_id = ${businessId}
        AND created_at >= ${from}
        AND payment_status = 'paid'
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `.catch(() => []),
    // Customer segments
    prisma.customer.groupBy({ by: ['segment'], where: { businessId }, _count: { segment: true } }),
    // Payment methods
    prisma.order.groupBy({ by: ['paymentMethod'], where: { businessId, createdAt: { gte: from } }, _count: { paymentMethod: true } }),
    // Low stock products
    prisma.product.findMany({ where: { businessId, isActive: true, stock: { lte: 5 } }, select: { name: true, stock: true, sku: true }, orderBy: { stock: 'asc' }, take: 10 }),
  ]);

  const rev = totalRevenue._sum.total || 0;
  const prevRev = prevRevenue._sum.total || 0;
  const aov = totalOrders > 0 ? rev / totalOrders : 0;
  const conversionRate = totalCustomers > 0 ? ((totalOrders / totalCustomers) * 100).toFixed(1) : 0;
  const cartRecoveryRate = abandonedCarts > 0 ? ((recoveredCarts / abandonedCarts) * 100).toFixed(1) : 0;

  const pct = (cur, prev) => prev === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - prev) / prev) * 100);

  return {
    period: days,
    summary: {
      totalOrders, totalRevenue: rev, totalCustomers: newCustomers, aov,
      ordersGrowth: pct(totalOrders, prevOrders),
      revenueGrowth: pct(rev, prevRev),
      customersGrowth: pct(newCustomers, prevNew),
      deliveredOrders, cancelledOrders, pendingOrders,
      returnsCount, reviewsCount,
      avgRating: avgRatingResult._avg.rating ? Number(avgRatingResult._avg.rating.toFixed(1)) : 0,
      conversionRate, cartRecoveryRate, abandonedCarts, bulkEnquiries, wishlistCount,
    },
    topProducts: topProducts.map(p => ({
      productId: p.productId, name: p.name,
      revenue: (p._sum.price || 0) * (p._sum.quantity || 1),
      unitsSold: p._sum.quantity || 0,
    })),
    topCoupons: couponUsage.map(c => ({ code: c.code, type: c.type, value: c.value, usedCount: c.usedCount })),
    ordersByStatus: Object.fromEntries(ordersByStatus.map(o => [o.status, o._count.status])),
    revenueByDay,
    customerSegments: Object.fromEntries(customerSegments.map(s => [s.segment || 'unknown', s._count.segment])),
    paymentMethods: Object.fromEntries(paymentMethods.map(m => [m.paymentMethod, m._count.paymentMethod])),
    lowStockProducts,
  };
}

module.exports = { getAnalytics };
