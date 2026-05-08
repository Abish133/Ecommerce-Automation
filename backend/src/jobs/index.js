/**
 * E-Commerce Background Jobs
 * - Abandoned cart recovery reminders
 * - Low stock alerts to business owner
 * - Review request automation
 * - Customer segment auto-update
 * - Loyalty point expiry processing
 */
const cron = require('node-cron');
const { prisma } = require('../config/database');
const logger = require('../config/logger');
const WhatsAppService = require('../services/whatsapp.service');
const { notifyOwner } = require('../services/notification.service');

async function runAbandonedCartRecovery() {
  try {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const carts = await prisma.abandonedCart.findMany({
      where: { recovered: false, reminderSentAt: null, createdAt: { gte: oneDayAgo, lte: twoHoursAgo } },
      include: { customer: true, business: true },
      take: 50,
    });
    let sent = 0;
    for (const cart of carts) {
      if (!cart.business?.waPhoneNumberId || !cart.business?.waAccessToken) continue;
      try {
        const wa = new WhatsAppService(cart.business);
        const from = WhatsAppService.formatPhone(cart.customer.phone);
        const items = Array.isArray(cart.items) ? cart.items : [];
        const itemStr = items.slice(0, 3).map(i => `• ${i.name} ×${i.quantity || 1}`).join('\n');
        await wa.sendText(from, `🛒 *You left items in your cart!*\n\n${itemStr}${items.length > 3 ? `\n+${items.length - 3} more items` : ''}\n\n💰 Subtotal: ₹${cart.subtotal.toLocaleString()}\n\nType *menu* to complete your order! 🛍️`);
        await prisma.abandonedCart.update({ where: { id: cart.id }, data: { reminderSentAt: new Date() } });
        sent++;
      } catch (e) { logger.error(`Cart reminder failed ${cart.id}:`, e.message); }
    }
    if (sent > 0) logger.info(`Sent ${sent} abandoned cart reminders`);
  } catch (e) { logger.error('Abandoned cart job error:', e.message); }
}

async function runLowStockAlerts() {
  try {
    const businesses = await prisma.business.findMany({ where: { isActive: true }, select: { id: true, lowStockThreshold: true, notificationPrefs: true, waPhoneNumberId: true, waAccessToken: true, phone: true } });
    for (const biz of businesses) {
      const prefs = biz.notificationPrefs || {};
      if (prefs.lowStock === false) continue;
      const lowStockProducts = await prisma.product.findMany({
        where: { businessId: biz.id, isActive: true, stock: { lte: biz.lowStockThreshold, gt: 0 } },
        select: { name: true, stock: true, sku: true },
        orderBy: { stock: 'asc' }, take: 10,
      });
      const outOfStock = await prisma.product.count({ where: { businessId: biz.id, isActive: false, stock: 0 } });
      if (lowStockProducts.length > 0 || outOfStock > 0) {
        let msg = `⚠️ *Stock Alert*\n\n`;
        if (outOfStock > 0) msg += `❌ ${outOfStock} product(s) out of stock\n\n`;
        if (lowStockProducts.length > 0) {
          msg += `📦 *Low Stock:*\n`;
          msg += lowStockProducts.map(p => `• ${p.name} — ${p.stock} left`).join('\n');
          msg += `\n\nRestock soon to avoid lost sales!`;
        }
        await notifyOwner(biz.id, msg, 'low_stock');
      }
    }
  } catch (e) { logger.error('Low stock alert job error:', e.message); }
}

async function runCustomerSegmentUpdate() {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now - 90 * 24 * 60 * 60 * 1000);

    // VIP: totalSpent > 10000 or totalOrders > 5
    await prisma.customer.updateMany({ where: { totalSpent: { gte: 10000 } }, data: { segment: 'vip' } });
    // Loyal: 3-4 orders
    await prisma.customer.updateMany({ where: { totalOrders: { gte: 3, lt: 5 }, totalSpent: { lt: 10000 } }, data: { segment: 'loyal' } });
    // At risk: ordered before but not in 30 days
    await prisma.customer.updateMany({ where: { isNew: false, lastOrderAt: { lt: thirtyDaysAgo, gte: ninetyDaysAgo } }, data: { segment: 'at_risk' } });
    // Churned: no order in 90 days
    await prisma.customer.updateMany({ where: { isNew: false, lastOrderAt: { lt: ninetyDaysAgo } }, data: { segment: 'churned' } });
    // Active: ordered in last 30 days, not VIP/loyal
    await prisma.customer.updateMany({ where: { lastOrderAt: { gte: thirtyDaysAgo }, totalOrders: { gte: 1, lt: 3 }, totalSpent: { lt: 10000 } }, data: { segment: 'active' } });

    logger.info('Customer segments updated');
  } catch (e) { logger.error('Segment update job error:', e.message); }
}

async function runInactivityFlows() {
  try {
    const { triggerEvent } = require('../services/flow.service');
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

    const inactiveWeek = await prisma.customer.findMany({
      where: { isNew: false, lastOrderAt: { lte: sevenDaysAgo, gte: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) } },
      include: { business: true },
    });
    for (const c of inactiveWeek) {
      if (!c.isBlocked) await triggerEvent(c.businessId, c.id, 'inactivity_7days', {}).catch(() => {});
    }

    const inactiveMonth = await prisma.customer.findMany({
      where: { isNew: false, lastOrderAt: { lte: thirtyDaysAgo, gte: thirtyOneDaysAgo } },
      include: { business: true },
    });
    for (const c of inactiveMonth) {
      if (!c.isBlocked) await triggerEvent(c.businessId, c.id, 'inactivity_30days', {}).catch(() => {});
    }
  } catch (e) { logger.error('Inactivity flow job error:', e.message); }
}

function startJobs() {
  // Abandoned cart recovery — every 30 minutes
  cron.schedule('*/30 * * * *', runAbandonedCartRecovery);
  // Low stock alerts — every day at 9 AM
  cron.schedule('0 9 * * *', runLowStockAlerts);
  // Customer segment update — every day at midnight
  cron.schedule('0 0 * * *', runCustomerSegmentUpdate);
  // Inactivity flows — every day at 10 AM
  cron.schedule('0 10 * * *', runInactivityFlows);
  logger.info('✅ E-Commerce background jobs started');
}

module.exports = { startJobs, runAbandonedCartRecovery, runLowStockAlerts, runCustomerSegmentUpdate };
