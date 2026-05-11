const { prisma } = require('../config/database');

function toCSV(headers, rows) {
  const escape = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v).replace(/"/g, '""');
    return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s}"` : s;
  };
  const lines = [headers.join(',')];
  for (const row of rows) lines.push(row.map(escape).join(','));
  return lines.join('\n');
}

const exportOrders = async (req, res, next) => {
  try {
    const { status, from, to } = req.query;
    const where = { businessId: req.businessId };
    if (status) where.status = status;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) where.createdAt.lte = new Date(to + 'T23:59:59');
    }

    const orders = await prisma.order.findMany({
      where,
      include: { customer: true, items: true },
      orderBy: { createdAt: 'desc' },
    });

    const headers = ['Order Number', 'Date', 'Customer Name', 'Customer Phone', 'Items', 'Subtotal', 'Delivery Charge', 'Discount', 'Total', 'Payment Method', 'Payment Status', 'Order Status', 'Delivery Name', 'Delivery Phone', 'Delivery Address', 'Tracking ID'];
    const rows = orders.map(o => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleDateString('en-IN'),
      o.customer?.name || '',
      o.customer?.phone || '',
      o.items.map(i => `${i.name}${i.size ? ` (${i.size})` : ''} x${i.quantity}`).join('; '),
      o.subtotal,
      o.deliveryCharge,
      o.discount,
      o.total,
      o.paymentMethod,
      o.paymentStatus,
      o.status,
      o.deliveryName || '',
      o.deliveryPhone || '',
      o.deliveryAddress || '',
      o.trackingId || '',
    ]);

    const csv = toCSV(headers, rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="orders-${Date.now()}.csv"`);
    res.send(csv);
  } catch (e) { next(e); }
};

const exportCustomers = async (req, res, next) => {
  try {
    const customers = await prisma.customer.findMany({
      where: { businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
    });

    const headers = ['Name', 'Phone', 'Email', 'City', 'Total Orders', 'Total Spent (₹)', 'Last Order Date', 'Tags', 'Notes', 'Joined Date'];
    const rows = customers.map(c => [
      c.name || '',
      c.phone,
      c.email || '',
      c.city || '',
      c.totalOrders,
      c.totalSpent,
      c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('en-IN') : '',
      (c.tags || []).join('; '),
      c.notes || '',
      new Date(c.createdAt).toLocaleDateString('en-IN'),
    ]);

    const csv = toCSV(headers, rows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="customers-${Date.now()}.csv"`);
    res.send(csv);
  } catch (e) { next(e); }
};

module.exports = { exportOrders, exportCustomers };
