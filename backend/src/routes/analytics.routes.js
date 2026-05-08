const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth.middleware');
const { prisma } = require('../config/database');
const { getAnalytics } = require('../services/analytics.service');

router.get('/', auth, async (req, res, next) => {
  try {
    const data = await getAnalytics(req.businessId, req.query.period || '30d');
    res.json(data);
  } catch (e) { next(e); }
});

// Dashboard summary — shape matches frontend Dashboard.jsx consumption
router.get('/dashboard', auth, async (req, res, next) => {
  try {
    const businessId = req.businessId;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthEnd = monthStart;

    const [
      revenueMonth, revenueTotal,
      ordersMonth, ordersTotal, ordersPrevMonth,
      customersTotal, customersNewThisMonth,
      productsActive, productsTotal,
      lowStockProductsList,
      pendingOrders,
      recentOrders,
      topProducts,
    ] = await Promise.all([
      prisma.order.aggregate({ where: { businessId, createdAt: { gte: monthStart }, paymentStatus: 'paid' }, _sum: { total: true } }),
      prisma.order.aggregate({ where: { businessId, paymentStatus: 'paid' }, _sum: { total: true } }),
      prisma.order.count({ where: { businessId, createdAt: { gte: monthStart } } }),
      prisma.order.count({ where: { businessId } }),
      prisma.order.count({ where: { businessId, createdAt: { gte: prevMonthStart, lt: prevMonthEnd } } }),
      prisma.customer.count({ where: { businessId } }),
      prisma.customer.count({ where: { businessId, createdAt: { gte: monthStart } } }),
      prisma.product.count({ where: { businessId, isActive: true } }),
      prisma.product.count({ where: { businessId } }),
      prisma.$queryRaw`
        SELECT id, name, image, stock
        FROM "Product"
        WHERE "businessId" = ${businessId}
          AND "isActive" = true
          AND stock <= "lowStockAlert"
        ORDER BY stock ASC
        LIMIT 5
      `.catch(() => []),
      prisma.order.count({ where: { businessId, status: { in: ['pending', 'confirmed', 'processing'] } } }),
      prisma.order.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { customer: { select: { name: true, phone: true } } },
      }),
      prisma.orderItem.groupBy({
        by: ['productId', 'name'],
        where: { order: { businessId, createdAt: { gte: monthStart } } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }).catch(() => []),
    ]);

    const thisMonthRev = revenueMonth._sum.total || 0;
    const totalRev = revenueTotal._sum.total || 0;
    const growth = ordersPrevMonth > 0 ? Math.round(((ordersMonth - ordersPrevMonth) / ordersPrevMonth) * 100) : (ordersMonth > 0 ? 100 : 0);

    res.json({
      revenue: { thisMonth: thisMonthRev, total: totalRev },
      orders:  { thisMonth: ordersMonth, total: ordersTotal, growth },
      customers: { total: customersTotal, newThisMonth: customersNewThisMonth },
      products: { active: productsActive, total: productsTotal },
      lowStockProducts: Array.isArray(lowStockProductsList) ? lowStockProductsList.length : 0,
      lowStockProductsList: Array.isArray(lowStockProductsList) ? lowStockProductsList : [],
      pendingOrders,
      recentOrders: recentOrders.map(o => ({
        id: o.id,
        orderNumber: o.orderNumber,
        total: o.total,
        status: o.status,
        customer: o.customer,
      })),
      topProducts: topProducts.map(t => ({ name: t.name, _sum: { quantity: t._sum.quantity || 0 } })),
      todayAppointments: [],
    });
  } catch (e) { next(e); }
});

// Revenue sparkline — array of { date, revenue } for last N days
router.get('/revenue', auth, async (req, res, next) => {
  try {
    const businessId = req.businessId;
    const days = Math.max(1, Math.min(90, parseInt(req.query.days, 10) || 7));
    const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - days + 1);

    const orders = await prisma.order.findMany({
      where: { businessId, createdAt: { gte: from }, paymentStatus: 'paid' },
      select: { createdAt: true, total: true },
    });

    const buckets = {};
    for (let i = 0; i < days; i++) {
      const d = new Date(from); d.setDate(from.getDate() + i);
      buckets[d.toISOString().slice(0, 10)] = 0;
    }
    for (const o of orders) {
      const k = new Date(o.createdAt).toISOString().slice(0, 10);
      if (k in buckets) buckets[k] += o.total || 0;
    }

    res.json(Object.entries(buckets).map(([date, revenue]) => ({ date, revenue })));
  } catch (e) { next(e); }
});

module.exports = router;
