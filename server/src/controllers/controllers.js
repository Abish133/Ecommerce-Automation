const { prisma } = require('../config/database');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const XLSX = require('xlsx');
const { analyzeExcel } = require('../services/ai.service');

const { triggerEvent } = require('../services/flow.service');
const { notifyCustomer, notifyOwner } = require('../services/notification.service');
const { generateInvoicePDF } = require('../services/invoice.service');
const { checkAiQuota, incrementAiUsage } = require('../services/aiUsage.service');

// ─── PRODUCT TYPES ────────────────────────────────────────────────────────────
const getProductTypes = async (req, res, next) => {
  try {
    const types = await prisma.productType.findMany({ where: { businessId: req.businessId }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
    res.json(types);
  } catch (e) { next(e); }
};

const createProductType = async (req, res, next) => {
  try {
    const { name, icon, attributes } = req.body;
    const type = await prisma.productType.create({ data: { businessId: req.businessId, name, icon: icon || '📦', attributes: attributes || [] } });
    res.status(201).json(type);
  } catch (e) { next(e); }
};

const updateProductType = async (req, res, next) => {
  try {
    const type = await prisma.productType.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(type);
  } catch (e) { next(e); }
};

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
const processImage = async (file) => {
  if (!file) return null;
  const filename = `${uuidv4()}.webp`;
  const outputPath = path.join(__dirname, '../uploads', filename);
  await sharp(file.buffer).resize(800, 800, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 75 }).toFile(outputPath);
  return `/uploads/${filename}`;
};

const getProducts = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, productTypeId, isActive, lowStock } = req.query;
    const where = { businessId: req.businessId };
    if (search) where.name = { contains: search, mode: 'insensitive' };
    if (productTypeId) where.productTypeId = productTypeId;
    if (isActive !== undefined) where.isActive = isActive === 'true';
    if (lowStock === 'true') {
      const biz = await prisma.business.findUnique({ where: { id: req.businessId }, select: { lowStockThreshold: true } });
      where.stock = { lte: biz?.lowStockThreshold || 5 };
      where.isActive = true;
    }
    const [products, total] = await Promise.all([
      prisma.product.findMany({ where, include: { productType: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }], skip: (page - 1) * limit, take: Number(limit) }),
      prisma.product.count({ where }),
    ]);
    res.json({ products, total, pages: Math.ceil(total / limit), page: Number(page) });
  } catch (e) { next(e); }
};

const createProduct = async (req, res, next) => {
  try {
    const { name, description, price, comparePrice, sku, stock, lowStockAlert, productTypeId, attributes } = req.body;
    const plan = req.user.business.plan;
    const count = await prisma.product.count({ where: { businessId: req.businessId } });
    if (count >= plan.maxProducts) return res.status(403).json({ error: `Plan allows max ${plan.maxProducts} products` });
    const image = await processImage(req.file);
    const stockNum = Number(stock || 0);
    const product = await prisma.product.create({
      data: { businessId: req.businessId, productTypeId, name, description, price: Number(price), comparePrice: comparePrice ? Number(comparePrice) : null, sku, stock: stockNum, lowStockAlert: Number(lowStockAlert || 5), image, attributes: attributes ? JSON.parse(attributes) : {}, isActive: stockNum > 0 },
      include: { productType: true }
    });
    // Log initial stock
    if (stockNum > 0) {
      await prisma.stockLog.create({ data: { businessId: req.businessId, productId: product.id, type: 'manual_adjust', quantity: stockNum, reference: 'Initial stock on product creation', notes: req.body.notes || null } });
    }
    res.status(201).json(product);
  } catch (e) { next(e); }
};

const updateProduct = async (req, res, next) => {
  try {
    const { name, description, price, comparePrice, sku, stock, lowStockAlert, isActive, attributes, sortOrder } = req.body;
    const image = req.file ? await processImage(req.file) : undefined;
    const existing = await prisma.product.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const stockNum = stock !== undefined ? Number(stock) : undefined;
    const data = { name, description, sku, lowStockAlert: lowStockAlert ? Number(lowStockAlert) : undefined };
    if (price !== undefined) data.price = Number(price);
    if (comparePrice !== undefined) data.comparePrice = Number(comparePrice);
    if (stockNum !== undefined) { data.stock = stockNum; if (isActive === undefined) data.isActive = stockNum > 0; }
    if (isActive !== undefined) data.isActive = isActive === 'true' || isActive === true;
    if (sortOrder !== undefined) data.sortOrder = Number(sortOrder);
    if (image) data.image = image;
    if (attributes) data.attributes = JSON.parse(attributes);
    const product = await prisma.product.update({ where: { id: req.params.id, businessId: req.businessId }, data, include: { productType: true } });

    // Log stock change if it changed
    if (stockNum !== undefined && stockNum !== existing.stock) {
      const diff = stockNum - existing.stock;
      await prisma.stockLog.create({ data: { businessId: req.businessId, productId: product.id, type: 'manual_adjust', quantity: diff, reference: `Manual stock update: ${existing.stock} → ${stockNum}`, notes: req.body.notes || null } });
    }
    res.json(product);
  } catch (e) { next(e); }
};

const deleteProduct = async (req, res, next) => {
  try {
    // Soft-delete if product has any order items to prevent broken references
    const orderItemCount = await prisma.orderItem.count({ where: { productId: req.params.id } });
    if (orderItemCount > 0) {
      await prisma.product.update({ where: { id: req.params.id, businessId: req.businessId }, data: { isActive: false, stock: 0 } });
      return res.json({ message: 'Product deactivated (has existing orders)' });
    }
    await prisma.stockLog.deleteMany({ where: { productId: req.params.id } });
    await prisma.product.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Product deleted' });
  } catch (e) { next(e); }
};

const updateProductOrder = async (req, res, next) => {
  try {
    const { products } = req.body;
    if (!products?.length) return res.status(400).json({ error: 'products array required' });
    await Promise.all(products.map((p, idx) => 
      prisma.product.update({ where: { id: p.id, businessId: req.businessId }, data: { sortOrder: idx } })
    ));
    res.json({ message: 'Product order updated' });
  } catch (e) { next(e); }
};

const bulkUploadProducts = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Excel file required' });
    const { productTypeId } = req.body;
    const quota = await checkAiQuota(req.businessId, 'bulk_upload');
    if (!quota.allowed) {
      return res.status(403).json({ error: `Monthly AI bulk upload limit reached (${quota.used}/${quota.limit}). Resets 1st of next month.`, quota });
    }
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawData = XLSX.utils.sheet_to_json(sheet);
    if (!rawData.length) return res.status(400).json({ error: 'Empty spreadsheet' });
    const productType = await prisma.productType.findUnique({ where: { id: productTypeId } });
    const aiMapping = await analyzeExcel(rawData, productType?.name || 'Product');
    const mappings = aiMapping?.mappings || {};
    const get = (row, field) => { const col = mappings[field]; return col ? row[col] : row[field] || row[field?.toLowerCase()] || row[field?.toUpperCase()]; };
    const products = rawData.map(row => {
      const attrs = {};
      (aiMapping?.extraAttributes || []).forEach(col => { if (row[col]) attrs[col] = row[col]; });
      return { businessId: req.businessId, productTypeId, name: String(get(row, 'name') || row[Object.keys(row)[0]] || 'Unnamed'), description: String(get(row, 'description') || ''), price: Number(get(row, 'price') || 0), stock: Number(get(row, 'stock') || 0), sku: String(get(row, 'sku') || ''), attributes: attrs, isActive: Number(get(row, 'stock') || 0) > 0 };
    }).filter(p => p.name && p.price > 0);
    await prisma.product.createMany({ data: products, skipDuplicates: true });
    await incrementAiUsage(req.businessId, 'bulk_upload');
    res.json({ message: `Uploaded ${products.length} products`, total: products.length, skipped: rawData.length - products.length });
  } catch (e) { next(e); }
};

// ─── PRODUCT STOCK LOG ────────────────────────────────────────────────────────
const getProductStockLog = async (req, res, next) => {
  try {
    const logs = await prisma.stockLog.findMany({
      where: { productId: req.params.id, businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(logs);
  } catch (e) { next(e); }
};

// ─── CUSTOMERS ────────────────────────────────────────────────────────────────
const getCustomers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const where = { businessId: req.businessId };
    if (search) where.OR = [{ name: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }];
    const [customers, total] = await Promise.all([
      prisma.customer.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.customer.count({ where }),
    ]);
    res.json({ customers, total, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
};

const getCustomerDetail = async (req, res, next) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id, businessId: req.businessId },
    });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const orders = await prisma.order.findMany({
      where: { customerId: req.params.id, businessId: req.businessId },
      include: { items: { include: { product: { select: { name: true, image: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({ ...customer, orders });
  } catch (e) { next(e); }
};

const updateCustomer = async (req, res, next) => {
  try {
    const { name, email, address, city, notes, tags, preferredSize } = req.body;
    const data = {};
    if (name !== undefined) data.name = name;
    if (email !== undefined) data.email = email;
    if (address !== undefined) data.address = address;
    if (city !== undefined) data.city = city;
    if (notes !== undefined) data.notes = notes;
    if (tags !== undefined) data.tags = tags;
    if (preferredSize !== undefined) data.preferredSize = preferredSize;

    const customer = await prisma.customer.update({ where: { id: req.params.id, businessId: req.businessId }, data });
    res.json(customer);
  } catch (e) { next(e); }
};

// ─── ORDERS ───────────────────────────────────────────────────────────────────
const getOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const where = { businessId: req.businessId };
    if (status) where.status = status;
    if (search) where.OR = [{ orderNumber: { contains: search } }, { customer: { name: { contains: search, mode: 'insensitive' } } }];
    const [orders, total] = await Promise.all([
      prisma.order.findMany({ where, include: { customer: true, items: { include: { product: { select: { name: true, image: true } } } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.order.count({ where }),
    ]);
    res.json({ orders, total, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
};

const createOrder = async (req, res, next) => {
  try {
    const { customerId, items, notes, deliveryAddress, deliveryName, deliveryPhone, deliveryCity, deliveryPincode, paymentMethod, discount, tax, deliveryCharge } = req.body;
    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
    let subtotal = 0;
    const orderItems = [];
    for (const item of items) {
      const product = await prisma.product.findUnique({ where: { id: item.productId } });
      if (!product || !product.isActive) return res.status(400).json({ error: `Product ${item.productId} unavailable` });
      if (product.stock < item.quantity) return res.status(400).json({ error: `Insufficient stock for ${product.name} (available: ${product.stock})` });
      subtotal += product.price * item.quantity;
      orderItems.push({ productId: product.id, name: product.name, price: product.price, quantity: item.quantity, attributes: item.attributes || {}, size: item.size, color: item.color, style: item.style });
    }
    const total = subtotal - (discount || 0) + (tax || 0) + (deliveryCharge || 0);
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: {
          businessId: req.businessId, customerId, orderNumber, subtotal, discount: discount || 0, tax: tax || 0, deliveryCharge: deliveryCharge || 0, total, notes,
          deliveryName, deliveryPhone, deliveryAddress, deliveryCity, deliveryPincode,
          paymentMethod: paymentMethod || 'cod', items: { create: orderItems }
        },
        include: { customer: true, items: true }
      });
      // Deduct stock + log for each item
      for (const item of items) {
        const updated = await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
        if (updated.stock <= 0) await tx.product.update({ where: { id: item.productId }, data: { isActive: false } });
      }
      // Log stock deductions
      for (const item of items) {
        await tx.stockLog.create({ data: { businessId: req.businessId, productId: item.productId, type: 'order_deduct', quantity: -item.quantity, reference: orderNumber } });
      }
      // Update customer stats
      await tx.customer.update({ where: { id: customerId }, data: { totalOrders: { increment: 1 }, totalSpent: { increment: total }, lastOrderAt: new Date(), isNew: false } });
      // Log initial status
      await tx.orderStatusLog.create({ data: { orderId: o.id, fromStatus: null, toStatus: 'pending', note: 'Order created', changedBy: req.user?.id } });
      return o;
    });
    res.status(201).json(order);
    // Send notifications async
    setImmediate(async () => {
      await notifyCustomer(order, 'order_placed');
      await triggerEvent(req.businessId, customerId, 'order_placed', { order_total: order.total, paymentMethod: order.paymentMethod });
      await notifyOwner(req.businessId, `🛒 *New Order!*\n\nOrder *${orderNumber}* from ${order.customer.name || order.customer.phone}\nTotal: ₹${order.total}\nPayment: ${order.paymentMethod === 'cod' ? 'COD' : 'Online'}`);
    });
  } catch (e) { next(e); }
};

const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, paymentStatus, cancelReason, returnReason, exchangeReason, trackingId, expectedDate, returnStatus, exchangeStatus, refundAmount, returnPickupDate, exchangeDispatchDate, notes } = req.body;
    const order = await prisma.order.findUnique({
      where: { id: req.params.id, businessId: req.businessId },
      include: { items: true, customer: true }
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const prevStatus = order.status;
    const prevPaymentStatus = order.paymentStatus;
    const data = {};
    if (status) data.status = status;
    if (paymentStatus) data.paymentStatus = paymentStatus;
    if (cancelReason) data.cancelReason = cancelReason;
    if (returnReason) data.returnReason = returnReason;
    if (exchangeReason) data.exchangeReason = exchangeReason;
    if (trackingId) data.trackingId = trackingId;
    if (expectedDate) data.expectedDelivery = expectedDate;
    if (returnStatus) data.returnStatus = returnStatus;
    if (exchangeStatus) data.exchangeStatus = exchangeStatus;
    if (refundAmount !== undefined) data.refundAmount = Number(refundAmount);
    if (returnPickupDate) data.returnPickupDate = new Date(returnPickupDate);
    if (exchangeDispatchDate) data.exchangeDispatchDate = new Date(exchangeDispatchDate);

    // ── CANCELLED — restock + adjust customer stats ──
    if (status === 'cancelled' && prevStatus !== 'cancelled') {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({ where: { id: order.id }, data });
        for (const item of order.items) {
          const updated = await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
          if (updated.stock > 0) await tx.product.update({ where: { id: item.productId }, data: { isActive: true } });
          // Log stock restock
          await tx.stockLog.create({ data: { businessId: req.businessId, productId: item.productId, type: 'order_cancel_restock', quantity: item.quantity, reference: `Cancel: ${order.orderNumber}`, notes: notes || null } });
        }
        await tx.customer.update({ where: { id: order.customerId }, data: { totalOrders: { decrement: 1 }, totalSpent: { decrement: order.total } } });
        // Log status change
        await tx.orderStatusLog.create({ data: { orderId: order.id, fromStatus: prevStatus, toStatus: 'cancelled', note: cancelReason || 'Order cancelled', changedBy: req.user?.id } });
      });
    }
    // ── RETURNED — restock (don't adjust totalOrders since it was delivered) ──
    else if (status === 'returned' && prevStatus !== 'returned') {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({ where: { id: order.id }, data });
        for (const item of order.items) {
          const updated = await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
          if (updated.stock > 0) await tx.product.update({ where: { id: item.productId }, data: { isActive: true } });
          // Log stock restock
          await tx.stockLog.create({ data: { businessId: req.businessId, productId: item.productId, type: 'return_restock', quantity: item.quantity, reference: `Return: ${order.orderNumber}`, notes: notes || null } });
        }
        // Auto-mark payment as refunded for online orders
        if (!data.paymentStatus && order.paymentMethod !== 'cod') {
          await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'refunded' } });
        }
        await tx.orderStatusLog.create({ data: { orderId: order.id, fromStatus: prevStatus, toStatus: 'returned', note: returnReason || 'Order returned', changedBy: req.user?.id } });
      });
    } else {
      await prisma.order.update({ where: { id: req.params.id }, data });
      // Log status change
      if (status && status !== prevStatus) {
        await prisma.orderStatusLog.create({ data: { orderId: order.id, fromStatus: prevStatus, toStatus: status, note: cancelReason || returnReason || exchangeReason || null, changedBy: req.user?.id } });
      }
      // Log return status change
      if (returnStatus && returnStatus !== order.returnStatus) {
        await prisma.orderStatusLog.create({ data: { orderId: order.id, fromStatus: order.returnStatus || 'none', toStatus: `return_${returnStatus}`, note: returnReason || `Return status: ${returnStatus}`, changedBy: req.user?.id } });
      }
      // Log exchange status change
      if (exchangeStatus && exchangeStatus !== order.exchangeStatus) {
        await prisma.orderStatusLog.create({ data: { orderId: order.id, fromStatus: order.exchangeStatus || 'none', toStatus: `exchange_${exchangeStatus}`, note: exchangeReason || `Exchange status: ${exchangeStatus}`, changedBy: req.user?.id } });
      }
    }

    const updated = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { customer: true, items: true }
    });
    res.json(updated);

    // Send WhatsApp notifications for every status/payment change
    setImmediate(async () => {
      const orderForNotif = { ...updated, businessId: req.businessId };

      // Status change notifications
      if (status && status !== prevStatus) {
        const eventMap = {
          confirmed:  'order_confirmed',
          processing: 'order_processing',
          shipped:    'order_shipped',
          delivered:  'order_delivered',
          cancelled:  'order_cancelled',
          returned:   'order_returned',
        };
        if (eventMap[status]) {
          await notifyCustomer(orderForNotif, eventMap[status], {
            reason: cancelReason || returnReason,
            trackingId,
            expectedDate,
          });
        }
      }

      // Return status change notifications
      if (returnStatus && returnStatus !== order.returnStatus) {
        await notifyCustomer(orderForNotif, `return_${returnStatus}`, {
          reason: returnReason,
          refNo: updated.orderNumber
        });
      }

      // Exchange status change notifications
      if (exchangeStatus && exchangeStatus !== order.exchangeStatus) {
        await notifyCustomer(orderForNotif, `exchange_${exchangeStatus}`, {
          reason: exchangeReason,
          refNo: updated.orderNumber
        });
      }
        // Trigger automation flow on delivered
        if (status === 'delivered' && prevStatus !== 'delivered') {
          await triggerEvent(req.businessId, updated.customerId, 'order_delivered', { order_total: updated.total });
          // Auto-generate and send invoice PDF via WhatsApp on delivery
          setImmediate(async () => {
            try {
              const pathModule = require('path');
              const filename = `invoice-${updated.orderNumber}.pdf`;
              const outputPath = pathModule.join(__dirname, '../uploads', filename);
              const fullOrder = await prisma.order.findUnique({ where: { id: updated.id }, include: { customer: true, items: true, business: true } });
              if (fullOrder) {
                await generateInvoicePDF(fullOrder, outputPath);
                await prisma.order.update({ where: { id: updated.id }, data: { invoicePath: `/uploads/${filename}` } });
                const business = await prisma.business.findUnique({ where: { id: req.businessId } });
                if (business?.waPhoneNumberId && business?.waAccessToken) {
                  const wa = new (require('../services/whatsapp.service'))(business);
                  const baseUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
                  await wa.sendText(
                    require('../services/whatsapp.service').formatPhone(updated.customer.phone),
                    `Your invoice for order *${updated.orderNumber}* is ready!\n\nDownload: ${baseUrl}/uploads/${filename}\n\nThank you for shopping with us!`
                  );
                }
              }
            } catch (invErr) {
              require('../config/logger').error('Auto-invoice error:', invErr.message);
            }
          });
      }

      // Payment status changed
      if (paymentStatus && paymentStatus !== prevPaymentStatus) {
        if (paymentStatus === 'paid') await notifyCustomer(orderForNotif, 'payment_received');
        if (paymentStatus === 'failed') await notifyCustomer(orderForNotif, 'payment_failed');
      }

      // Exchange case
      if (exchangeReason) {
        await notifyCustomer(orderForNotif, 'exchange_initiated', { reason: exchangeReason });
      }
    });
  } catch (e) { next(e); }
};

// ─── ORDER TIMELINE ───────────────────────────────────────────────────────────
const getOrderTimeline = async (req, res, next) => {
  try {
    const logs = await prisma.orderStatusLog.findMany({
      where: { orderId: req.params.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json(logs);
  } catch (e) { next(e); }
};

const generateInvoice = async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id, businessId: req.businessId },
      include: { customer: true, items: true, business: true }
    });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const filename = `invoice-${order.orderNumber}.pdf`;
    const outputPath = path.join(__dirname, '../uploads', filename);
    await generateInvoicePDF(order, outputPath);
    await prisma.order.update({ where: { id: order.id }, data: { invoicePath: `/uploads/${filename}` } });
    res.json({ url: `/uploads/${filename}` });
  } catch (e) { next(e); }
};

// ─── BUSINESS ─────────────────────────────────────────────────────────────────
const getBusiness = async (req, res, next) => {
  try {
    const business = await prisma.business.findUnique({ where: { id: req.businessId }, include: { plan: true } });
    const safe = { ...business, waAccessToken: business.waAccessToken ? '***' : null, waAppSecret: business.waAppSecret ? '***' : null, razorpayKeySecret: business.razorpayKeySecret ? '***' : null };
    res.json(safe);
  } catch (e) { next(e); }
};

const updateBusiness = async (req, res, next) => {
  try {
    const { name, phone, address, waPhoneNumberId, waAccessToken, waWebhookToken, waBusinessId, waAppSecret, razorpayKeyId, razorpayKeySecret, lowStockThreshold, notificationPrefs, workingHours } = req.body;
    const image = req.file ? await processImage(req.file) : undefined;
    const data = { name, phone, address, waPhoneNumberId, waWebhookToken, waBusinessId, razorpayKeyId, lowStockThreshold: lowStockThreshold ? Number(lowStockThreshold) : undefined };
    if (waAccessToken && waAccessToken !== '***') data.waAccessToken = waAccessToken;
    if (waAppSecret && waAppSecret !== '***') data.waAppSecret = waAppSecret;
    if (razorpayKeySecret && razorpayKeySecret !== '***') data.razorpayKeySecret = razorpayKeySecret;
    if (image) data.logo = image;
    const safeParse = (val) => {
      if (typeof val !== 'string') return val;
      if (val === '[object Object]' || !val) return {};
      try { return JSON.parse(val); } catch { return {}; }
    };
    if (notificationPrefs !== undefined) data.notificationPrefs = safeParse(notificationPrefs);
    if (workingHours !== undefined) data.workingHours = safeParse(workingHours);
    Object.keys(data).forEach(k => data[k] === undefined && delete data[k]);
    const business = await prisma.business.update({ where: { id: req.businessId }, data });
    const safe = { ...business, waAccessToken: business.waAccessToken ? '***' : null, waAppSecret: business.waAppSecret ? '***' : null, razorpayKeySecret: business.razorpayKeySecret ? '***' : null };
    res.json(safe);
  } catch (e) { next(e); }
};

const testWhatsApp = async (req, res, next) => {
  try {
    const business = await prisma.business.findUnique({ where: { id: req.businessId } });
    if (!business?.waPhoneNumberId || !business?.waAccessToken) {
      return res.status(400).json({ error: 'WhatsApp not configured. Add Phone Number ID and Access Token first.' });
    }
    const WhatsAppService = require('../services/whatsapp.service');
    const wa = new WhatsAppService(business);
    const testPhone = req.body.phone || business.phone;
    if (!testPhone) return res.status(400).json({ error: 'No phone number to send test to. Add a business phone number first.' });
    const result = await wa.sendText(WhatsAppService.formatPhone(testPhone), `✅ *WhatsApp Test Successful!*\n\nYour ChatFlow WhatsApp integration is working correctly.\n\n_Sent at ${new Date().toLocaleTimeString('en-IN')}_`);
    if (result.success) res.json({ success: true, message: `Test message sent to ${testPhone}` });
    else res.status(400).json({ error: 'Failed to send. Check your Phone Number ID and Access Token.', detail: result.error });
  } catch (e) { next(e); }
};

const bulkUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderIds, status, paymentStatus } = req.body;
    if (!orderIds?.length || !status) return res.status(400).json({ error: 'orderIds and status required' });
    const allowed = ['confirmed','processing','shipped','delivered','cancelled'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    let updated = 0;
    for (const id of orderIds) {
      try {
        const order = await prisma.order.findUnique({ where: { id, businessId: req.businessId }, include: { items: true } });
        if (!order) continue;
        const data = { status };
        if (paymentStatus) data.paymentStatus = paymentStatus;
        if (status === 'cancelled' && order.status !== 'cancelled') {
          await prisma.$transaction(async (tx) => {
            await tx.order.update({ where: { id }, data });
            for (const item of order.items) {
              await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
              await tx.stockLog.create({ data: { businessId: req.businessId, productId: item.productId, type: 'order_cancel_restock', quantity: item.quantity, reference: `Cancel: ${order.orderNumber}` } });
            }
            await tx.orderStatusLog.create({ data: { orderId: id, fromStatus: order.status, toStatus: 'cancelled', note: 'Bulk cancel', changedBy: req.user?.id } });
          });
        } else {
          await prisma.order.update({ where: { id }, data });
          await prisma.orderStatusLog.create({ data: { orderId: id, fromStatus: order.status, toStatus: status, note: 'Bulk update', changedBy: req.user?.id } });
        }
        updated++;
      } catch { /* skip failed */ }
    }
    res.json({ updated, total: orderIds.length });
  } catch (e) { next(e); }
};

module.exports = {
  getProductTypes, createProductType, updateProductType,
  getProducts, createProduct, updateProduct, deleteProduct, updateProductOrder, bulkUploadProducts, getProductStockLog,
  getCustomers, getCustomerDetail, updateCustomer,
  getOrders, createOrder, updateOrderStatus, getOrderTimeline, generateInvoice,
  getBusiness, updateBusiness, testWhatsApp,
  bulkUpdateOrderStatus,
};

// ─────────────────────────────────────────────────────────────────────────────
// E-COMMERCE ADDITIONAL CONTROLLERS
// ─────────────────────────────────────────────────────────────────────────────

// ─── REVIEWS ──────────────────────────────────────────────────────────────────
const getReviews = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, productId, rating, isPublished, isVerified } = req.query;
    const where = { businessId: req.businessId };
    if (productId) where.productId = productId;
    if (rating) where.rating = Number(rating);
    if (isPublished !== undefined) where.isPublished = isPublished === 'true';
    if (isVerified !== undefined) where.isVerified = isVerified === 'true';
    const [reviews, total] = await Promise.all([
      prisma.review.findMany({ where, include: { customer: { select: { name: true, phone: true } }, product: { select: { name: true, image: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.review.count({ where }),
    ]);
    // Rating summary
    const ratingSummary = await prisma.review.groupBy({ by: ['rating'], where: { businessId: req.businessId, isPublished: true }, _count: { rating: true } });
    res.json({ reviews, total, pages: Math.ceil(total / limit), ratingSummary });
  } catch (e) { next(e); }
};

const createReview = async (req, res, next) => {
  try {
    const { productId, customerId, orderId, rating, title, comment, images } = req.body;
    if (!productId || !customerId || !rating) return res.status(400).json({ error: 'productId, customerId, rating required' });
    // Check if customer already reviewed this product
    const existing = await prisma.review.findFirst({ where: { productId, customerId, businessId: req.businessId } });
    if (existing) return res.status(409).json({ error: 'Customer already reviewed this product' });
    const review = await prisma.review.create({
      data: { businessId: req.businessId, productId, customerId, orderId: orderId || null, rating: Number(rating), title, comment, images: images || [], isVerified: !!orderId, isPublished: true },
      include: { customer: { select: { name: true } }, product: { select: { name: true } } }
    });
    // Update product avg rating
    const allRatings = await prisma.review.aggregate({ where: { productId, isPublished: true }, _avg: { rating: true }, _count: { rating: true } });
    await prisma.product.update({ where: { id: productId }, data: { avgRating: allRatings._avg.rating || 0, totalReviews: allRatings._count.rating } });
    res.status(201).json(review);
  } catch (e) { next(e); }
};

const updateReview = async (req, res, next) => {
  try {
    const { isPublished, ownerReply, rating, title, comment } = req.body;
    const review = await prisma.review.update({
      where: { id: req.params.id, businessId: req.businessId },
      data: { ...(isPublished !== undefined && { isPublished }), ...(ownerReply !== undefined && { ownerReply }), ...(rating && { rating: Number(rating) }), ...(title !== undefined && { title }), ...(comment !== undefined && { comment }) }
    });
    // Recalculate avg
    const allRatings = await prisma.review.aggregate({ where: { productId: review.productId, isPublished: true }, _avg: { rating: true }, _count: { rating: true } });
    await prisma.product.update({ where: { id: review.productId }, data: { avgRating: allRatings._avg.rating || 0, totalReviews: allRatings._count.rating } });
    res.json(review);
  } catch (e) { next(e); }
};

const deleteReview = async (req, res, next) => {
  try {
    const review = await prisma.review.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!review) return res.status(404).json({ error: 'Review not found' });
    await prisma.review.delete({ where: { id: req.params.id } });
    // Recalculate
    const allRatings = await prisma.review.aggregate({ where: { productId: review.productId, isPublished: true }, _avg: { rating: true }, _count: { rating: true } });
    await prisma.product.update({ where: { id: review.productId }, data: { avgRating: allRatings._avg.rating || 0, totalReviews: allRatings._count.rating } });
    res.json({ message: 'Review deleted' });
  } catch (e) { next(e); }
};

// ─── COUPONS ──────────────────────────────────────────────────────────────────
const getCoupons = async (req, res, next) => {
  try {
    const coupons = await prisma.coupon.findMany({
      where: { businessId: req.businessId },
      include: { _count: { select: { usages: true, orders: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json(coupons);
  } catch (e) { next(e); }
};

const createCoupon = async (req, res, next) => {
  try {
    const { code, type, value, minOrderAmount, maxDiscount, usageLimit, perCustomerLimit, validFrom, validTill, isActive, applicableTo, productIds, categoryIds } = req.body;
    if (!code || !type || !value || !validTill) return res.status(400).json({ error: 'code, type, value, validTill required' });
    const coupon = await prisma.coupon.create({
      data: { businessId: req.businessId, code: code.toUpperCase().trim(), type, value: Number(value), minOrderAmount: Number(minOrderAmount || 0), maxDiscount: maxDiscount ? Number(maxDiscount) : null, usageLimit: usageLimit ? Number(usageLimit) : null, perCustomerLimit: Number(perCustomerLimit || 1), validFrom: validFrom ? new Date(validFrom) : new Date(), validTill: new Date(validTill), isActive: isActive !== false, applicableTo: applicableTo || 'all', productIds: productIds || [], categoryIds: categoryIds || [] }
    });
    res.status(201).json(coupon);
  } catch (e) { if (e.code === 'P2002') return res.status(409).json({ error: 'Coupon code already exists' }); next(e); }
};

const updateCoupon = async (req, res, next) => {
  try {
    const data = {};
    ['type','value','minOrderAmount','maxDiscount','usageLimit','perCustomerLimit','validTill','isActive','applicableTo'].forEach(k => { if (req.body[k] !== undefined) data[k] = ['value','minOrderAmount','maxDiscount','usageLimit','perCustomerLimit'].includes(k) ? Number(req.body[k]) : req.body[k]; });
    if (req.body.validTill) data.validTill = new Date(req.body.validTill);
    const coupon = await prisma.coupon.update({ where: { id: req.params.id, businessId: req.businessId }, data });
    res.json(coupon);
  } catch (e) { next(e); }
};

const deleteCoupon = async (req, res, next) => {
  try {
    await prisma.coupon.update({ where: { id: req.params.id, businessId: req.businessId }, data: { isActive: false } });
    res.json({ message: 'Coupon deactivated' });
  } catch (e) { next(e); }
};

const validateCoupon = async (req, res, next) => {
  try {
    const { code, customerId, orderAmount } = req.body;
    const coupon = await prisma.coupon.findFirst({ where: { code: code.toUpperCase(), businessId: req.businessId, isActive: true } });
    if (!coupon) return res.status(404).json({ valid: false, error: 'Coupon not found' });
    const now = new Date();
    if (now < coupon.validFrom || now > coupon.validTill) return res.status(400).json({ valid: false, error: 'Coupon expired or not yet valid' });
    if (coupon.minOrderAmount > 0 && orderAmount < coupon.minOrderAmount) return res.status(400).json({ valid: false, error: `Minimum order amount ₹${coupon.minOrderAmount} required` });
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) return res.status(400).json({ valid: false, error: 'Coupon usage limit reached' });
    if (customerId) {
      const customerUsage = await prisma.couponUsage.count({ where: { couponId: coupon.id, customerId } });
      if (customerUsage >= coupon.perCustomerLimit) return res.status(400).json({ valid: false, error: 'You\'ve already used this coupon' });
    }
    // Calculate discount
    let discount = 0;
    if (coupon.type === 'percentage') { discount = Math.round(orderAmount * coupon.value / 100); if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount); }
    else if (coupon.type === 'fixed') { discount = Math.min(coupon.value, orderAmount); }
    else if (coupon.type === 'free_shipping') { discount = 0; }
    res.json({ valid: true, coupon, discount, message: coupon.type === 'free_shipping' ? 'Free shipping applied!' : `₹${discount} discount applied!` });
  } catch (e) { next(e); }
};

// ─── CATALOG ──────────────────────────────────────────────────────────────────
const getCatalogs = async (req, res, next) => {
  try {
    const catalogs = await prisma.catalog.findMany({ where: { businessId: req.businessId }, include: { _count: { select: { products: true } } }, orderBy: { createdAt: 'desc' } });
    res.json(catalogs);
  } catch (e) { next(e); }
};

const createCatalog = async (req, res, next) => {
  try {
    const { name, description, isPublic } = req.body;
    const catalog = await prisma.catalog.create({ data: { businessId: req.businessId, name, description, isPublic: isPublic !== false } });
    res.status(201).json(catalog);
  } catch (e) { next(e); }
};

const updateCatalog = async (req, res, next) => {
  try {
    const catalog = await prisma.catalog.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(catalog);
  } catch (e) { next(e); }
};

const deleteCatalog = async (req, res, next) => {
  try {
    // Remove catalog assignment from products
    await prisma.product.updateMany({ where: { catalogId: req.params.id, businessId: req.businessId }, data: { catalogId: null } });
    await prisma.catalog.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Catalog deleted' });
  } catch (e) { next(e); }
};

const getCatalogPublic = async (req, res, next) => {
  try {
    const catalog = await prisma.catalog.findFirst({ where: { shareToken: req.params.token, isActive: true, isPublic: true } });
    if (!catalog) return res.status(404).json({ error: 'Catalog not found' });
    await prisma.catalog.update({ where: { id: catalog.id }, data: { viewCount: { increment: 1 } } });
    const products = await prisma.product.findMany({ where: { catalogId: catalog.id, isActive: true }, include: { productType: { select: { name: true, icon: true } } }, orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }] });
    const business = await prisma.business.findUnique({ where: { id: catalog.businessId }, select: { name: true, phone: true, logo: true, currencySymbol: true } });
    res.json({ catalog, products, business });
  } catch (e) { next(e); }
};

// ─── BULK ENQUIRIES ───────────────────────────────────────────────────────────
const getBulkEnquiries = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const where = { businessId: req.businessId };
    if (status) where.status = status;
    const [enquiries, total] = await Promise.all([
      prisma.bulkEnquiry.findMany({ where, include: { customer: { select: { name: true, phone: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.bulkEnquiry.count({ where }),
    ]);
    res.json({ enquiries, total, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
};

const createBulkEnquiry = async (req, res, next) => {
  try {
    const { name, phone, email, company, items, message, customerId, source } = req.body;
    if (!name || !phone || !items?.length) return res.status(400).json({ error: 'name, phone, items required' });
    const enquiry = await prisma.bulkEnquiry.create({
      data: { businessId: req.businessId, name, phone, email, company, items, message, customerId: customerId || null, source: source || 'manual' }
    });
    res.status(201).json(enquiry);
  } catch (e) { next(e); }
};

const updateBulkEnquiry = async (req, res, next) => {
  try {
    const enquiry = await prisma.bulkEnquiry.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(enquiry);
  } catch (e) { next(e); }
};

// ─── WISHLISTS ────────────────────────────────────────────────────────────────
const getWishlists = async (req, res, next) => {
  try {
    const { customerId } = req.query;
    const where = { businessId: req.businessId };
    if (customerId) where.customerId = customerId;
    const wishlists = await prisma.wishlist.findMany({ where, include: { product: { select: { id: true, name: true, price: true, comparePrice: true, image: true, stock: true, isActive: true } }, customer: { select: { name: true, phone: true } } }, orderBy: { createdAt: 'desc' } });
    res.json(wishlists);
  } catch (e) { next(e); }
};

// ─── ABANDONED CARTS ──────────────────────────────────────────────────────────
const getAbandonedCarts = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, recovered } = req.query;
    const where = { businessId: req.businessId };
    if (recovered !== undefined) where.recovered = recovered === 'true';
    const [carts, total] = await Promise.all([
      prisma.abandonedCart.findMany({ where, include: { customer: { select: { name: true, phone: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.abandonedCart.count({ where }),
    ]);
    const recoveredRevenue = await prisma.abandonedCart.aggregate({ where: { businessId: req.businessId, recovered: true }, _sum: { subtotal: true } });
    const lostRevenue = await prisma.abandonedCart.aggregate({ where: { businessId: req.businessId, recovered: false }, _sum: { subtotal: true } });
    res.json({ carts, total, pages: Math.ceil(total / limit), recoveredRevenue: recoveredRevenue._sum.subtotal || 0, lostRevenue: lostRevenue._sum.subtotal || 0 });
  } catch (e) { next(e); }
};

// ─── PRODUCT BUNDLES ──────────────────────────────────────────────────────────
const getProductBundles = async (req, res, next) => {
  try {
    const bundles = await prisma.productBundle.findMany({ where: { businessId: req.businessId }, include: { items: { include: { product: { select: { name: true, price: true, image: true, stock: true } } } } }, orderBy: { createdAt: 'desc' } });
    res.json(bundles);
  } catch (e) { next(e); }
};

const createProductBundle = async (req, res, next) => {
  try {
    const { name, description, price, comparePrice, stock, isActive, items } = req.body;
    if (!name || !price || !items?.length) return res.status(400).json({ error: 'name, price, items required' });
    const bundle = await prisma.$transaction(async (tx) => {
      const b = await tx.productBundle.create({ data: { businessId: req.businessId, name, description, price: Number(price), comparePrice: comparePrice ? Number(comparePrice) : null, stock: Number(stock || 0), isActive: isActive !== false } });
      await tx.productBundleItem.createMany({ data: items.map(i => ({ bundleId: b.id, productId: i.productId, quantity: Number(i.quantity || 1) })) });
      return tx.productBundle.findUnique({ where: { id: b.id }, include: { items: { include: { product: true } } } });
    });
    res.status(201).json(bundle);
  } catch (e) { next(e); }
};

const updateProductBundle = async (req, res, next) => {
  try {
    const { items, ...data } = req.body;
    if (data.price) data.price = Number(data.price);
    if (data.comparePrice) data.comparePrice = Number(data.comparePrice);
    if (data.stock !== undefined) data.stock = Number(data.stock);
    const bundle = await prisma.productBundle.update({ where: { id: req.params.id, businessId: req.businessId }, data });
    if (items) {
      await prisma.productBundleItem.deleteMany({ where: { bundleId: req.params.id } });
      await prisma.productBundleItem.createMany({ data: items.map(i => ({ bundleId: req.params.id, productId: i.productId, quantity: Number(i.quantity || 1) })) });
    }
    res.json(bundle);
  } catch (e) { next(e); }
};

// ─── LOYALTY ──────────────────────────────────────────────────────────────────
const getLoyaltyTransactions = async (req, res, next) => {
  try {
    const { customerId, page = 1, limit = 20 } = req.query;
    const where = { businessId: req.businessId };
    if (customerId) where.customerId = customerId;
    const [transactions, total] = await Promise.all([
      prisma.loyaltyTransaction.findMany({ where, include: { customer: { select: { name: true, phone: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: Number(limit) }),
      prisma.loyaltyTransaction.count({ where }),
    ]);
    const totalPointsOutstanding = await prisma.customer.aggregate({ where: { businessId: req.businessId, loyaltyPoints: { gt: 0 } }, _sum: { loyaltyPoints: true } });
    res.json({ transactions, total, pages: Math.ceil(total / limit), totalPointsOutstanding: totalPointsOutstanding._sum.loyaltyPoints || 0 });
  } catch (e) { next(e); }
};

const adjustLoyaltyPoints = async (req, res, next) => {
  try {
    const { customerId, points, note } = req.body;
    const customer = await prisma.customer.findUnique({ where: { id: customerId, businessId: req.businessId } });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    const newBalance = Math.max(0, customer.loyaltyPoints + Number(points));
    await prisma.$transaction(async (tx) => {
      await tx.customer.update({ where: { id: customerId }, data: { loyaltyPoints: newBalance } });
      await tx.loyaltyTransaction.create({ data: { businessId: req.businessId, customerId, type: 'adjust', points: Number(points), balance: newBalance, note: note || 'Manual adjustment' } });
    });
    res.json({ customerId, newBalance, adjustment: Number(points) });
  } catch (e) { next(e); }
};

// ─── PRODUCT MULTI-IMAGE UPLOAD ───────────────────────────────────────────────
const addProductImages = async (req, res, next) => {
  try {
    if (!req.files?.length) return res.status(400).json({ error: 'No images provided' });
    const product = await prisma.product.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    const existingImages = Array.isArray(product.images) ? product.images : [];
    const newImages = [];
    for (const file of req.files) {
      const url = await processImage(file);
      if (url) newImages.push(url);
    }
    const updated = await prisma.product.update({ where: { id: req.params.id }, data: { images: [...existingImages, ...newImages] } });
    res.json({ images: updated.images });
  } catch (e) { next(e); }
};

const removeProductImage = async (req, res, next) => {
  try {
    const { imageUrl } = req.body;
    const product = await prisma.product.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    const images = (Array.isArray(product.images) ? product.images : []).filter(img => img !== imageUrl);
    await prisma.product.update({ where: { id: req.params.id }, data: { images } });
    res.json({ images });
  } catch (e) { next(e); }
};

module.exports = {
  ...module.exports,
  // Reviews
  getReviews, createReview, updateReview, deleteReview,
  // Coupons
  getCoupons, createCoupon, updateCoupon, deleteCoupon, validateCoupon,
  // Catalog
  getCatalogs, createCatalog, updateCatalog, deleteCatalog, getCatalogPublic,
  // Bulk Enquiries
  getBulkEnquiries, createBulkEnquiry, updateBulkEnquiry,
  // Wishlists
  getWishlists,
  // Abandoned Carts
  getAbandonedCarts,
  // Bundles
  getProductBundles, createProductBundle, updateProductBundle,
  // Loyalty
  getLoyaltyTransactions, adjustLoyaltyPoints,
  // Product Images
  addProductImages, removeProductImage,
};
