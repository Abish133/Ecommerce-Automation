/**
 * E-Commerce Conversation Service v5
 * Pure e-commerce WhatsApp bot — no appointment logic.
 * Features: shop, cart, variants (size/color/style), coupons, wishlist,
 *           bulk enquiry, review request, order tracking, return/exchange,
 *           loyalty points, catalog share.
 */
const { prisma } = require('../config/database');
const WhatsAppService = require('./whatsapp.service');
const { notifyCustomer, notifyOwner } = require('./notification.service');
const logger = require('../config/logger');

const STEPS = {
  IDLE: 'idle',
  COLLECT_NAME: 'collect_name',
  MAIN_MENU: 'main_menu',
  BROWSE_CATEGORIES: 'browse_categories',
  BROWSE_PRODUCTS: 'browse_products',
  PRODUCT_DETAIL: 'product_detail',
  SELECT_SIZE: 'select_size',
  SELECT_COLOR: 'select_color',
  SELECT_STYLE: 'select_style',
  SELECT_QUANTITY: 'select_quantity',
  CART_CONFIRM: 'cart_confirm',
  EDIT_CART: 'edit_cart',
  EDIT_CART_ITEM: 'edit_cart_item',
  ENTER_QUANTITY: 'enter_quantity',
  APPLY_COUPON: 'apply_coupon',
  COLLECT_DELIVERY_NAME: 'collect_delivery_name',
  COLLECT_DELIVERY_PHONE: 'collect_delivery_phone',
  COLLECT_DELIVERY_ADDRESS: 'collect_delivery_address',
  COLLECT_DELIVERY_PINCODE: 'collect_delivery_pincode',
  PAYMENT_METHOD: 'payment_method',
  ORDER_CONFIRM: 'order_confirm',
  MY_ORDERS: 'my_orders',
  ORDER_ACTIONS: 'order_actions',
  RETURN_REASON: 'return_reason',
  RETURN_CUSTOM_REASON: 'return_custom_reason',
  RETURN_IMAGES: 'return_images',
  EXCHANGE_REASON: 'exchange_reason',
  EXCHANGE_CUSTOM_REASON: 'exchange_custom_reason',
  EXCHANGE_IMAGES: 'exchange_images',
  REVIEW_RATING: 'review_rating',
  REVIEW_COMMENT: 'review_comment',
  BULK_ENQUIRY_ITEMS: 'bulk_enquiry_items',
  BULK_ENQUIRY_DETAILS: 'bulk_enquiry_details',
  SUPPORT: 'support',
};

async function getState(customer) { return customer.conversationState || {}; }
async function setState(cid, state) { await prisma.customer.update({ where: { id: cid }, data: { conversationState: state } }); }
async function clearState(cid) { await prisma.customer.update({ where: { id: cid }, data: { conversationState: {} } }); }

// ── Menu builders ─────────────────────────────────────────────────────────────

async function sendMainMenu(wa, to, business, customerName, cart = null) {
  const greeting = customerName ? `Hi ${customerName}! 👋` : `Welcome to *${business.name}*! 👋`;
  const rows = [];
  if (Array.isArray(cart) && cart.length) {
    const count = cart.reduce((n, i) => n + i.quantity, 0);
    const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    rows.push({ id: 'menu_resume_cart', title: `🛒 Resume Cart (${count})`, description: `₹${total.toLocaleString()} pending checkout` });
  }
  rows.push(
    { id: 'menu_shop',      title: '🛍️ Shop Now',          description: 'Browse & order products' },
    { id: 'menu_catalog',   title: '📖 Product Catalog',    description: 'View our full catalog' },
    { id: 'menu_orders',    title: '📦 My Orders',          description: 'Track & manage orders' },
    { id: 'menu_wishlist',  title: '❤️ My Wishlist',        description: 'View saved products' },
    { id: 'menu_return',    title: '🔄 Return / Exchange',  description: 'Initiate a return or exchange' },
    { id: 'menu_enquiry',   title: '📋 Bulk Enquiry',       description: 'Enquire for bulk orders' },
    { id: 'menu_support',   title: '💬 Support',            description: 'Get help from our team' },
  );
  return wa.sendList(to, greeting, `How can we help you today?`, `Type *menu* anytime to return here`, 'View Options', [{ title: 'Main Menu', rows }]);
}

async function sendCategoryMenu(wa, to, business) {
  const types = await prisma.productType.findMany({
    where: { businessId: business.id, isActive: true },
    include: { _count: { select: { products: { where: { isActive: true, stock: { gt: 0 } } } } } },
    orderBy: { sortOrder: 'asc' },
  });
  const rows = types.filter(t => t._count.products > 0).slice(0, 10).map(t => ({
    id: `cat_${t.id}`,
    title: `${t.icon} ${t.name}`,
    description: `${t._count.products} item${t._count.products !== 1 ? 's' : ''} available`,
  }));
  if (!rows.length) return wa.sendText(to, `Sorry, no products available right now. Type *menu* to go back.`);
  return wa.sendList(to, '🛍️ Shop by Category', 'Select a category to browse:', `Type *menu* to return`, 'Browse', [{ title: 'Categories', rows }]);
}

async function sendProductList(wa, to, business, productTypeId) {
  const products = await prisma.product.findMany({
    where: { businessId: business.id, productTypeId, isActive: true, stock: { gt: 0 } },
    orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }], take: 10,
  });
  if (!products.length) return wa.sendText(to, `No products available in this category. Type *menu* to go back.`);
  const rows = products.map(p => ({
    id: `prod_${p.id}`,
    title: (p.name.substring(0, 24) + (p.isFeatured ? ' ⭐' : '')).substring(0, 24),
    description: `₹${p.price.toLocaleString()}${p.comparePrice && p.comparePrice > p.price ? ` (was ₹${p.comparePrice.toLocaleString()})` : ''} • ${p.avgRating > 0 ? `⭐${p.avgRating.toFixed(1)}` : `Stock: ${p.stock}`}`,
  }));
  return wa.sendList(to, '📦 Products', 'Select a product to view details:', 'Type *back* to go back', 'Select', [{ title: 'Available Products', rows }]);
}

async function sendProductDetail(wa, to, product, state, business) {
  const attrs = product.attributes || {};

  // Build image gallery (hero + extras, max 4 images) — public URL required
  const baseUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
  const toAbs = (u) => (u && !u.startsWith('http')) ? `${baseUrl}${u}` : u;
  const gallery = [];
  if (product.image) gallery.push(toAbs(product.image));
  if (Array.isArray(product.images)) {
    for (const img of product.images) {
      const url = toAbs(typeof img === 'string' ? img : (img?.url || img?.src));
      if (url && !gallery.includes(url)) gallery.push(url);
      if (gallery.length >= 4) break;
    }
  }

  // Short caption only — prevents WhatsApp's 1024-char caption truncation
  let shortCap = `*${product.name}*\n💰 ₹${product.price.toLocaleString()}`;
  if (product.comparePrice && product.comparePrice > product.price) {
    const pct = Math.round((1 - product.price / product.comparePrice) * 100);
    shortCap += ` ~~₹${product.comparePrice.toLocaleString()}~~ (${pct}% OFF)`;
  }
  if (product.avgRating > 0) shortCap += `\n⭐ ${product.avgRating.toFixed(1)}/5 (${product.totalReviews})`;

  // Send all gallery images — short caption on first only
  let anyImageSent = false;
  for (let i = 0; i < gallery.length; i++) {
    const caption = i === 0 ? shortCap : `📸 ${i + 1}/${gallery.length}`;
    logger.info(`Sending product image ${i + 1}/${gallery.length}: ${gallery[i]}`);
    const r = await wa.sendImage(to, gallery[i], caption);
    if (r.success) anyImageSent = true;
    else logger.warn(`Product image ${i + 1} failed: ${r.error} | URL: ${gallery[i]} | Ensure APP_URL is set to a PUBLIC https URL (ngrok/domain) — WhatsApp cannot fetch localhost.`);
  }

  // Build full detail text (always sent separately, so it never truncates)
  let desc = `*${product.name}*\n`;
  if (product.description) desc += `\n${product.description}\n`;
  desc += `\n💰 *Price:* ₹${product.price.toLocaleString()}`;
  if (product.comparePrice && product.comparePrice > product.price) {
    const pct = Math.round((1 - product.price / product.comparePrice) * 100);
    desc += ` ~~₹${product.comparePrice.toLocaleString()}~~ _(${pct}% OFF)_`;
  }
  desc += `\n📦 *Stock:* ${product.stock} units`;
  if (product.avgRating > 0) desc += `\n⭐ *Rating:* ${product.avgRating.toFixed(1)}/5 (${product.totalReviews} reviews)`;
  if (Object.keys(attrs).length > 0) {
    desc += `\n\n*Product Details:*`;
    for (const [key, value] of Object.entries(attrs)) {
      if (value) {
        const label = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
        desc += `\n• ${label}: ${value}`;
      }
    }
  }
  if (!anyImageSent && gallery.length > 0) {
    desc += `\n\n_(Image unavailable — please contact support to view photos)_`;
  }
  // WhatsApp text limit is ~4096; truncate defensively
  if (desc.length > 3800) desc = desc.slice(0, 3800) + '…';
  await wa.sendText(to, desc);

  const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;
  const addTitle = hasVariants ? '🛒 Select Options' : '🛒 Add to Cart';
  const btns = [
    { id: `add_${product.id}`, title: addTitle },
    { id: `wish_${product.id}`, title: '❤️ Wishlist' },
    { id: 'btn_back_products', title: '← Back' },
  ];
  return wa.sendButtons(to, 'Choose an action:', btns, 'Product Actions');
}

async function sendSizeSelection(wa, to, product) {
  let sizes = [];
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    sizes = [...new Set(product.variants.filter(v => v.size && v.stock > 0).map(v => v.size))];
  }
  if (!sizes.length) return null;

  if (sizes.length <= 3) {
    return wa.sendButtons(to,
      `📏 *Select Size for ${product.name}*\n\nAvailable: ${sizes.join(', ')}`,
      sizes.map(s => ({ id: `size_${s}`, title: s })), 'Select Your Size'
    );
  }
  const rows = sizes.map(s => {
    const v = product.variants?.find(vv => vv.size === s && vv.stock > 0);
    return { id: `size_${s}`, title: s, description: v?.price && v.price !== product.price ? `₹${v.price}` : `In stock` };
  });
  return wa.sendList(to, `📏 Select Size`, `Choose your size for *${product.name}*:`, '', 'Select Size', [{ title: 'Available Sizes', rows }]);
}

async function sendColorSelection(wa, to, product, selectedSize) {
  let colors = [];
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const filtered = selectedSize
      ? product.variants.filter(v => v.size === selectedSize && v.stock > 0)
      : product.variants.filter(v => v.stock > 0);
    colors = [...new Set(filtered.map(v => v.color).filter(Boolean))];
  }
  if (!colors.length) return null;

  if (colors.length <= 3) {
    return wa.sendButtons(to,
      `🎨 *Select Color for ${product.name}*`,
      colors.slice(0, 3).map(c => ({ id: `color_${c}`, title: c })), 'Select Color'
    );
  }
  return wa.sendList(to, `🎨 Select Color`, `Choose color for *${product.name}*:`, '', 'Select Color', [{ title: 'Colors', rows: colors.slice(0, 10).map(c => ({ id: `color_${c}`, title: c, description: '' })) }]);
}

async function sendStyleSelection(wa, to, product, selectedSize, selectedColor) {
  let styles = [];
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const filtered = product.variants.filter(v => v.stock > 0
      && (!selectedSize || v.size === selectedSize)
      && (!selectedColor || v.color === selectedColor));
    styles = [...new Set(filtered.map(v => v.style).filter(Boolean))];
  }
  if (!styles.length) return null;

  if (styles.length <= 3) {
    return wa.sendButtons(to,
      `✨ *Select Style for ${product.name}*`,
      styles.slice(0, 3).map(s => ({ id: `style_${s}`, title: s.substring(0, 20) })), 'Select Style'
    );
  }
  return wa.sendList(to, `✨ Select Style`, `Choose style for *${product.name}*:`, '', 'Select Style', [{
    title: 'Styles',
    rows: styles.slice(0, 10).map(s => ({ id: `style_${s}`, title: s.substring(0, 24), description: '' }))
  }]);
}

// Quantity picker — 1/2/3 buttons + list for 4+ (max 10 rows per WhatsApp limit).
// If stock > 9, offer 9 quick picks + 1 "Type amount" row (10 total).
async function sendQuantityPicker(wa, to, product, maxStock) {
  const cap = Math.min(maxStock || product.stock || 99, 99);
  const body = `*${product.name}*\n${product.price.toLocaleString('en-IN')}\nIn stock: ${cap}\n\nHow many would you like?`;
  if (cap <= 3) {
    const btns = [];
    for (let i = 1; i <= cap; i++) btns.push({ id: `qty_${i}`, title: `${i}` });
    return wa.sendButtons(to, body, btns, 'Select Quantity');
  }
  const rows = [];
  const quickPicks = cap > 9 ? 9 : cap;
  for (let i = 1; i <= quickPicks; i++) {
    rows.push({
      id: `qty_${i}`,
      title: `${i} unit${i > 1 ? 's' : ''}`,
      description: `₹${(product.price * i).toLocaleString('en-IN')}`,
    });
  }
  if (cap > 9) rows.push({ id: 'qty_custom', title: '✏️ Type amount', description: `Up to ${cap}` });
  return wa.sendList(to, '🔢 Select Quantity', body, `Max ${cap} per order`, 'Choose Qty', [{ title: 'Quantity', rows }]);
}

// Cart editor — list each item with index; selecting one opens item actions.
// WhatsApp caps list at 10 rows total, so show max 8 items + 2 action rows.
async function sendCartEditor(wa, to, cart, business) {
  if (!cart?.length) return wa.sendText(to, 'Your cart is empty. Type *menu* to shop.');
  const rows = cart.slice(0, 8).map((item, idx) => {
    const vi = [item.selectedSize, item.selectedColor, item.selectedStyle].filter(Boolean).join('/');
    return {
      id: `edit_item_${idx}`,
      title: `${item.name.substring(0, 20)}${vi ? ` (${vi.substring(0, 6)})` : ''}`.substring(0, 24),
      description: `×${item.quantity} • ₹${(item.price * item.quantity).toLocaleString('en-IN')}`.substring(0, 72),
    };
  });
  rows.push({ id: 'btn_clear_cart_confirm', title: '🗑️ Clear Entire Cart', description: 'Remove all items' });
  rows.push({ id: 'btn_back_to_cart', title: '← Back to Cart', description: 'Return to cart summary' });
  const note = cart.length > 8 ? ` (showing 8 of ${cart.length})` : '';
  return wa.sendList(to, '✏️ Edit Cart', `Tap an item to change qty or remove${note}.`, '', 'Select Item', [{ title: 'Cart Items', rows }]);
}

async function sendCartItemActions(wa, to, item, idx) {
  const vi = [item.selectedSize, item.selectedColor, item.selectedStyle].filter(Boolean).join(', ');
  const body = `*${item.name}*${vi ? `\n_(${vi})_` : ''}\n\nQuantity: *${item.quantity}* × ₹${item.price.toLocaleString()}\nSubtotal: *₹${(item.price * item.quantity).toLocaleString()}*`;
  return wa.sendButtons(to, body, [
    { id: `qty_dec_${idx}`, title: '➖ Decrease' },
    { id: `qty_inc_${idx}`, title: '➕ Increase' },
    { id: `rm_${idx}`,      title: '❌ Remove' },
  ], 'Edit Item');
}

async function sendCartSummary(wa, to, cart, business, coupon = null) {
  if (!cart?.length) return wa.sendText(to, `Your cart is empty. Type *menu* to browse.`);
  let summary = `*🛒 Your Cart — ${business.name}*\n\n`;
  let subtotal = 0;
  for (const item of cart) {
    const vi = [item.selectedSize, item.selectedColor, item.selectedStyle].filter(Boolean).join(', ');
    summary += `• ${item.name}${vi ? ` (${vi})` : ''} ×${item.quantity} — ₹${(item.price * item.quantity).toLocaleString('en-IN')}\n`;
    subtotal += item.price * item.quantity;
  }
  const dc = business.freeDeliveryAbove > 0 && subtotal >= business.freeDeliveryAbove ? 0 : (business.deliveryCharge || 40);
  let couponDiscount = 0;
  if (coupon) {
    if (coupon.type === 'percentage') { couponDiscount = Math.round(subtotal * coupon.value / 100); if (coupon.maxDiscount) couponDiscount = Math.min(couponDiscount, coupon.maxDiscount); }
    else if (coupon.type === 'fixed') { couponDiscount = Math.min(coupon.value, subtotal); }
    else if (coupon.type === 'free_shipping') { couponDiscount = dc; }
  }
  const deliveryChargeFinal = coupon?.type === 'free_shipping' ? 0 : dc;
  summary += `\n🚚 Delivery: ${deliveryChargeFinal === 0 ? 'FREE' : `₹${deliveryChargeFinal}`}`;
  if (dc > 0 && business.freeDeliveryAbove > 0 && !coupon) summary += ` _(Free above ₹${business.freeDeliveryAbove})_`;
  if (couponDiscount > 0) summary += `\n🏷️ Coupon (${coupon.code}): -₹${couponDiscount.toLocaleString('en-IN')}`;
  const total = subtotal + deliveryChargeFinal - (coupon?.type !== 'free_shipping' ? couponDiscount : 0);
  summary += `\n*Total: ₹${total.toLocaleString('en-IN')}*`;

  // Send summary as plain text (no 1024-char body cap) then short action list
  await wa.sendText(to, summary);
  return wa.sendList(to, '🛒 Cart Actions', `Total payable: ₹${total.toLocaleString('en-IN')}`, '', 'Choose Action', [{
    title: 'What next?',
    rows: [
      { id: 'btn_confirm_order',     title: '✅ Proceed to Checkout', description: `Pay ₹${total.toLocaleString('en-IN')}`.substring(0, 72) },
      { id: 'btn_edit_cart',         title: '✏️ Edit Cart',           description: 'Change qty or remove items' },
      { id: 'btn_continue_shopping', title: '🛍️ Continue Shopping',   description: 'Add more products (keeps cart)' },
      { id: 'btn_coupon',            title: '🏷️ Apply Coupon',        description: (coupon ? `Applied: ${coupon.code}` : 'Enter coupon code').substring(0, 72) },
      { id: 'btn_clear_cart',        title: '🗑️ Clear Cart',          description: 'Remove all items' },
    ],
  }]);
}

async function sendMyOrders(wa, to, business, customer) {
  const orders = await prisma.order.findMany({
    where: { businessId: business.id, customerId: customer.id },
    orderBy: { createdAt: 'desc' }, take: 5,
  });
  if (!orders.length) return wa.sendText(to, `You have no orders yet. Type *menu* to start shopping! 🛍️`);
  const emoji = { pending:'⏳', confirmed:'✅', processing:'⚙️', shipped:'🚚', delivered:'🎉', cancelled:'❌', returned:'🔄' };
  let msg = `*📦 Your Recent Orders — ${business.name}*\n\n`;
  for (const o of orders) {
    msg += `${emoji[o.status] || '📦'} *${o.orderNumber}*\n`;
    msg += `   ₹${o.total.toLocaleString()} • ${o.status.toUpperCase()}\n`;
    msg += `   ${new Date(o.createdAt).toLocaleDateString('en-IN')}\n`;
    if (o.trackingId) msg += `   🔍 Tracking: ${o.trackingId}\n`;
    if (o.returnStatus) msg += `   🔄 Return: ${o.returnStatus.toUpperCase()}\n`;
    if (o.exchangeStatus) msg += `   🔁 Exchange: ${o.exchangeStatus.toUpperCase()}\n`;
    msg += '\n';
  }
  msg += `Type *menu* to return to main menu.`;
  return wa.sendText(to, msg);
}

async function sendReturnOrderPicker(wa, to, business, customer) {
  const orders = await prisma.order.findMany({
    where: { businessId: business.id, customerId: customer.id, status: 'delivered', returnStatus: null, exchangeStatus: null },
    orderBy: { createdAt: 'desc' }, take: 5,
    include: { items: true },
  });
  if (!orders.length) return wa.sendText(to, `No eligible orders found for return/exchange.\n\nOrders must be delivered and within ${business.returnPolicyDays} days.\n\nType *menu* to go back.`);
  const rows = orders.map(o => ({
    id: `ret_order_${o.id}`,
    title: o.orderNumber.substring(0, 24),
    description: `₹${o.total.toLocaleString()} • ${new Date(o.createdAt).toLocaleDateString('en-IN')}`,
  }));
  return wa.sendList(to, '🔄 Return / Exchange', 'Select the order:', `Type *menu* to cancel`, 'Select Order', [{ title: 'Eligible Orders', rows }]);
}

async function sendReturnTypeMenu(wa, to, orderNumber) {
  return wa.sendButtons(to,
    `Order: *${orderNumber}*\n\nWhat would you like to do?`,
    [{ id: 'action_return', title: '🔄 Return Item' }, { id: 'action_exchange', title: '🔁 Exchange Item' }, { id: 'btn_main_menu', title: '← Cancel' }],
    'Return or Exchange'
  );
}

async function sendWishlist(wa, to, business, customer) {
  const wishlists = await prisma.wishlist.findMany({
    where: { businessId: business.id, customerId: customer.id },
    include: { product: true }, orderBy: { createdAt: 'desc' }, take: 10,
  });
  if (!wishlists.length) return wa.sendText(to, `Your wishlist is empty! 😊\n\nType *menu* to browse and save products.`);
  let msg = `*❤️ Your Wishlist — ${business.name}*\n\n`;
  for (const w of wishlists) {
    const p = w.product;
    msg += `• *${p.name}*\n`;
    msg += `  ₹${p.price.toLocaleString()}${p.comparePrice ? ` (was ₹${p.comparePrice.toLocaleString()})` : ''}\n`;
    msg += `  ${p.stock > 0 ? '✅ In stock' : '❌ Out of stock'}\n\n`;
  }
  return wa.sendButtons(to, msg, [
    { id: 'menu_shop', title: '🛍️ Shop Now' },
    { id: 'btn_main_menu', title: '🏠 Menu' },
  ]);
}

// ── Main handler ──────────────────────────────────────────────────────────────

async function handleConversation(business, customer, msg) {
  const wa = new WhatsAppService(business);
  const from = WhatsAppService.formatPhone(customer.phone);
  const state = await getState(customer);
  const rawText = (msg.type === 'text' ? msg.text?.body : '') || '';
  const text = rawText.trim().toLowerCase();

  // Log conversation
  await prisma.conversation.create({
    data: { businessId: business.id, customerId: customer.id, direction: 'inbound', type: msg.type, content: rawText.substring(0, 1000) || `[${msg.type}]` }
  }).catch(() => {});

  // ── Enquiry flow intercept (runs before global commands) ──────────────────
  if (state.step === 'enquiry_field' && state.enquiry) {
    const { handleEnquiryResponse } = require('./enquiry.service');
    const handled = await handleEnquiryResponse(wa, business, customer, msg, state);
    if (handled) return true;
  }

  // ── Global commands ────────────────────────────────────────────────────────

  if (['menu','hi','hello','hii','hey','start','home','main'].includes(text)) {
    // Preserve cart + coupon if present so customers don't lose items on greeting
    const preserved = state.cart?.length ? { cart: state.cart, coupon: state.coupon || null } : {};
    await setState(customer.id, preserved);
    await sendMainMenu(wa, from, business, customer.name, preserved.cart || null);
    return true;
  }
  if (['cart','my cart','view cart'].includes(text)) {
    if (state.cart?.length) { await sendCartSummary(wa, from, state.cart, business, state.coupon); }
    else { await wa.sendText(from, `Your cart is empty. Type *menu* to start shopping!`); }
    return true;
  }
  if (['orders','my orders','track order'].includes(text)) {
    await sendMyOrders(wa, from, business, customer);
    return true;
  }
  if (['wishlist','my wishlist','saved'].includes(text)) {
    await sendWishlist(wa, from, business, customer);
    return true;
  }
  if (text === 'back') {
    if (state.step === STEPS.BROWSE_PRODUCTS) {
      await setState(customer.id, { ...state, step: STEPS.BROWSE_CATEGORIES });
      await sendCategoryMenu(wa, from, business);
    } else {
      await clearState(customer.id);
      await sendMainMenu(wa, from, business, customer.name);
    }
    return true;
  }
  if (['support','help','agent'].includes(text)) {
    await clearState(customer.id);
    const { handleSupportRequest } = require('./support.service');
    await handleSupportRequest(business.id, customer.id, 'whatsapp');
    await wa.sendText(from, `💬 *Support*\n\nConnecting you to our team...\n\nYou can also:\n📱 Call: ${business.phone || 'our helpline'}\n\nType *menu* to go back.`);
    return true;
  }

  // ── Collect name ───────────────────────────────────────────────────────────

  if (state.step === STEPS.COLLECT_NAME && msg.type === 'text' && rawText.length >= 2) {
    const cleanName = rawText.trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    await prisma.customer.update({ where: { id: customer.id }, data: { name: cleanName, isNew: false } });
    await setState(customer.id, {});
    await sendMainMenu(wa, from, business, cleanName);
    return true;
  }

  if (!customer.name && state.step !== STEPS.COLLECT_NAME) {
    await setState(customer.id, { step: STEPS.COLLECT_NAME });
    await wa.sendText(from, `👋 Welcome to *${business.name}*!\n\nBefore we begin, what's your name?`);
    return true;
  }

  // ── Interactive response handling ──────────────────────────────────────────

  let interactiveId = null;
  if (msg.type === 'interactive') {
    if (msg.interactive?.type === 'button_reply') interactiveId = msg.interactive.button_reply?.id;
    else if (msg.interactive?.type === 'list_reply') interactiveId = msg.interactive.list_reply?.id;
  }

  if (interactiveId) {

    // Main menu selections
    if (interactiveId === 'menu_shop') {
      await setState(customer.id, { ...state, step: STEPS.BROWSE_CATEGORIES });
      await sendCategoryMenu(wa, from, business);
      return true;
    }
    if (interactiveId === 'menu_resume_cart') {
      if (state.cart?.length) {
        await setState(customer.id, { ...state, step: STEPS.CART_CONFIRM });
        await sendCartSummary(wa, from, state.cart, business, state.coupon);
      } else {
        await sendMainMenu(wa, from, business, customer.name);
      }
      return true;
    }
    if (interactiveId === 'menu_catalog') {
      const catalog = await prisma.catalog.findFirst({ where: { businessId: business.id, isActive: true, isPublic: true } });
      if (catalog) {
        const baseUrl = process.env.APP_URL || `http://localhost:${process.env.PORT || 5000}`;
        await wa.sendText(from, `📖 *${business.name} — Product Catalog*\n\nBrowse our complete collection:\n\n🔗 ${baseUrl}/catalog/${catalog.shareToken}\n\nType *menu* to order anything!`);
        await prisma.catalog.update({ where: { id: catalog.id }, data: { viewCount: { increment: 1 } } }).catch(() => {});
      } else {
        await wa.sendText(from, `📖 Our catalog is coming soon!\n\nMeanwhile, type *menu* to browse and order.`);
      }
      return true;
    }
    if (interactiveId === 'menu_orders') {
      await sendMyOrders(wa, from, business, customer);
      return true;
    }
    if (interactiveId === 'menu_wishlist') {
      await sendWishlist(wa, from, business, customer);
      return true;
    }
    if (interactiveId === 'menu_return') {
      await setState(customer.id, { ...state, step: STEPS.ORDER_ACTIONS });
      await sendReturnOrderPicker(wa, from, business, customer);
      return true;
    }
    if (interactiveId === 'menu_enquiry') {
      await setState(customer.id, { ...state, step: STEPS.BULK_ENQUIRY_ITEMS });
      await wa.sendText(from, `📋 *Bulk Enquiry*\n\nPlease type your enquiry in this format:\n\n_Product name, quantity, any special requirements_\n\nExample:\n_Samsung Galaxy S24, 10 units, corporate purchase_\n_MacBook Air M3, 5 units, with invoice_\n\nType *menu* to cancel.`);
      return true;
    }
    if (interactiveId === 'menu_support') {
      await clearState(customer.id);
      const { handleSupportRequest } = require('./support.service');
      await handleSupportRequest(business.id, customer.id, 'whatsapp');
      await wa.sendText(from, `💬 *Live Support*\n\nOur team has been notified. Please wait...\n\nType *menu* to go back.`);
      return true;
    }

    // Category selection
    if (interactiveId.startsWith('cat_')) {
      const typeId = interactiveId.replace('cat_', '');
      await setState(customer.id, { ...state, step: STEPS.BROWSE_PRODUCTS, currentTypeId: typeId });
      await sendProductList(wa, from, business, typeId);
      return true;
    }

    // Product selection
    if (interactiveId.startsWith('prod_')) {
      const productId = interactiveId.replace('prod_', '');
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) { await wa.sendText(from, 'Product not found.'); return true; }
      await setState(customer.id, { ...state, step: STEPS.PRODUCT_DETAIL, currentProductId: productId });
      await sendProductDetail(wa, from, product, state, business);
      return true;
    }

    // Back navigation
    if (interactiveId === 'btn_back_products') {
      if (state.currentTypeId) {
        await setState(customer.id, { ...state, step: STEPS.BROWSE_PRODUCTS });
        await sendProductList(wa, from, business, state.currentTypeId);
      } else {
        await setState(customer.id, { ...state, step: STEPS.BROWSE_CATEGORIES });
        await sendCategoryMenu(wa, from, business);
      }
      return true;
    }

    // Add to wishlist
    if (interactiveId.startsWith('wish_')) {
      const productId = interactiveId.replace('wish_', '');
      try {
        await prisma.wishlist.upsert({
          where: { customerId_productId: { customerId: customer.id, productId } },
          create: { businessId: business.id, customerId: customer.id, productId },
          update: {},
        });
        await wa.sendText(from, `❤️ Added to your wishlist!\n\nType *wishlist* to view or *menu* to continue shopping.`);
      } catch {
        await wa.sendText(from, `Already in your wishlist! Type *wishlist* to view.`);
      }
      return true;
    }

    // Add to cart — route through variant picks → quantity
    if (interactiveId.startsWith('add_')) {
      const productId = interactiveId.replace('add_', '');
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product || !product.isActive || product.stock <= 0) {
        await wa.sendText(from, `Sorry! *${product?.name || 'This product'}* is currently out of stock. Type *menu* to browse other products.`);
        return true;
      }
      const hasSizes  = product.variants?.some(v => v.size && v.stock > 0);
      const hasColors = product.variants?.some(v => v.color && v.stock > 0);
      const hasStyles = product.variants?.some(v => v.style && v.stock > 0);

      if (hasSizes) {
        await setState(customer.id, { ...state, step: STEPS.SELECT_SIZE, pendingProductId: productId });
        const sent = await sendSizeSelection(wa, from, product);
        if (sent) return true;
      }
      if (hasColors) {
        await setState(customer.id, { ...state, step: STEPS.SELECT_COLOR, pendingProductId: productId });
        const sent = await sendColorSelection(wa, from, product, null);
        if (sent) return true;
      }
      if (hasStyles) {
        await setState(customer.id, { ...state, step: STEPS.SELECT_STYLE, pendingProductId: productId });
        const sent = await sendStyleSelection(wa, from, product, null, null);
        if (sent) return true;
      }
      // No variants — straight to quantity picker
      await setState(customer.id, { ...state, step: STEPS.SELECT_QUANTITY, pendingProductId: productId });
      await sendQuantityPicker(wa, from, product, product.stock);
      return true;
    }

    // Size selection → colors → styles → quantity
    if (interactiveId.startsWith('size_') && state.pendingProductId) {
      const selectedSize = interactiveId.replace('size_', '');
      const product = await prisma.product.findUnique({ where: { id: state.pendingProductId } });
      const pool = product.variants?.filter(v => v.size === selectedSize && v.stock > 0) || [];
      const hasColors = pool.some(v => v.color);
      const hasStyles = pool.some(v => v.style);
      if (hasColors) {
        await setState(customer.id, { ...state, step: STEPS.SELECT_COLOR, selectedSize });
        const sent = await sendColorSelection(wa, from, product, selectedSize);
        if (sent) return true;
      }
      if (hasStyles) {
        await setState(customer.id, { ...state, step: STEPS.SELECT_STYLE, selectedSize });
        const sent = await sendStyleSelection(wa, from, product, selectedSize, null);
        if (sent) return true;
      }
      const variant = pool[0];
      await setState(customer.id, { ...state, step: STEPS.SELECT_QUANTITY, selectedSize, selectedVariantPrice: variant?.price || null });
      await sendQuantityPicker(wa, from, product, variant?.stock ?? product.stock);
      return true;
    }

    // Color selection → styles → quantity
    if (interactiveId.startsWith('color_') && state.pendingProductId) {
      const selectedColor = interactiveId.replace('color_', '');
      const product = await prisma.product.findUnique({ where: { id: state.pendingProductId } });
      const pool = product.variants?.filter(v =>
        (state.selectedSize ? v.size === state.selectedSize : true)
        && v.color === selectedColor && v.stock > 0) || [];
      const hasStyles = pool.some(v => v.style);
      if (hasStyles) {
        await setState(customer.id, { ...state, step: STEPS.SELECT_STYLE, selectedColor });
        const sent = await sendStyleSelection(wa, from, product, state.selectedSize, selectedColor);
        if (sent) return true;
      }
      const variant = pool[0];
      await setState(customer.id, { ...state, step: STEPS.SELECT_QUANTITY, selectedColor, selectedVariantPrice: variant?.price || null });
      await sendQuantityPicker(wa, from, product, variant?.stock ?? product.stock);
      return true;
    }

    // Style selection → quantity
    if (interactiveId.startsWith('style_') && state.pendingProductId) {
      const selectedStyle = interactiveId.replace('style_', '');
      const product = await prisma.product.findUnique({ where: { id: state.pendingProductId } });
      const variant = product.variants?.find(v =>
        (state.selectedSize ? v.size === state.selectedSize : true)
        && (state.selectedColor ? v.color === state.selectedColor : true)
        && v.style === selectedStyle && v.stock > 0);
      await setState(customer.id, { ...state, step: STEPS.SELECT_QUANTITY, selectedStyle, selectedVariantPrice: variant?.price || null });
      await sendQuantityPicker(wa, from, product, variant?.stock ?? product.stock);
      return true;
    }

    // Quantity selection
    if (interactiveId === 'qty_custom' && state.pendingProductId) {
      await setState(customer.id, { ...state, step: STEPS.ENTER_QUANTITY });
      await wa.sendText(from, `✏️ Type the quantity you want (a number):`);
      return true;
    }
    if (interactiveId.startsWith('qty_') && state.pendingProductId && state.step === STEPS.SELECT_QUANTITY) {
      const qty = parseInt(interactiveId.replace('qty_', ''), 10);
      if (qty && qty > 0) {
        const product = await prisma.product.findUnique({ where: { id: state.pendingProductId } });
        if (product) {
          const selection = { size: state.selectedSize, color: state.selectedColor, style: state.selectedStyle };
          await addToCart(wa, from, customer.id, state, product, selection, business, state.selectedVariantPrice, qty);
        }
      }
      return true;
    }

    // Cart actions
    if (interactiveId === 'btn_confirm_order') {
      if (!state.cart?.length) { await wa.sendText(from, `Cart is empty. Type *menu* to shop.`); return true; }
      await setState(customer.id, { ...state, step: STEPS.COLLECT_DELIVERY_NAME });
      const savedName = customer.name;
      await wa.sendText(from, `📦 *Delivery Details*\n\nPlease enter the name for delivery:\n_(or type *same* to use ${savedName})_`);
      return true;
    }
    if (interactiveId === 'btn_coupon') {
      await setState(customer.id, { ...state, step: STEPS.APPLY_COUPON });
      await wa.sendText(from, `🏷️ *Apply Coupon*\n\nPlease type your coupon code:\n\nType *skip* to continue without a coupon.`);
      return true;
    }
    // "Continue Shopping" from cart summary — KEEP cart, go browse categories
    if (interactiveId === 'btn_continue_shopping') {
      await setState(customer.id, { ...state, step: STEPS.BROWSE_CATEGORIES, pendingProductId: null, selectedSize: null, selectedColor: null, selectedStyle: null, selectedVariantPrice: null });
      await sendCategoryMenu(wa, from, business);
      return true;
    }
    if (interactiveId === 'btn_main_menu') {
      // Preserve cart on return to main menu
      const preserved = state.cart?.length ? { cart: state.cart, coupon: state.coupon || null } : {};
      await setState(customer.id, preserved);
      await sendMainMenu(wa, from, business, customer.name, preserved.cart || null);
      return true;
    }
    if (interactiveId === 'btn_edit_cart') {
      await setState(customer.id, { ...state, step: STEPS.EDIT_CART });
      await sendCartEditor(wa, from, state.cart || [], business);
      return true;
    }
    if (interactiveId === 'btn_back_to_cart') {
      await setState(customer.id, { ...state, step: STEPS.CART_CONFIRM });
      await sendCartSummary(wa, from, state.cart || [], business, state.coupon);
      return true;
    }
    if (interactiveId === 'btn_clear_cart_confirm' || interactiveId === 'btn_clear_cart') {
      await setState(customer.id, {});
      await wa.sendText(from, `🗑️ Cart cleared.`);
      await sendMainMenu(wa, from, business, customer.name);
      return true;
    }
    if (interactiveId.startsWith('edit_item_') && state.cart?.length) {
      const idx = parseInt(interactiveId.replace('edit_item_', ''), 10);
      const item = state.cart[idx];
      if (!item) { await sendCartEditor(wa, from, state.cart, business); return true; }
      await setState(customer.id, { ...state, step: STEPS.EDIT_CART_ITEM, editItemIdx: idx });
      await sendCartItemActions(wa, from, item, idx);
      return true;
    }
    if (interactiveId.startsWith('qty_inc_') && state.cart?.length) {
      const idx = parseInt(interactiveId.replace('qty_inc_', ''), 10);
      const cart = [...state.cart];
      if (cart[idx]) {
        // Re-check stock
        const p = await prisma.product.findUnique({ where: { id: cart[idx].productId } });
        const maxStock = variantStock(p, cart[idx]) ?? (p?.stock || 0);
        if (cart[idx].quantity < maxStock) { cart[idx].quantity += 1; }
        else { await wa.sendText(from, `Only ${maxStock} in stock for *${cart[idx].name}*.`); }
        await setState(customer.id, { ...state, cart });
        await sendCartItemActions(wa, from, cart[idx], idx);
      }
      return true;
    }
    if (interactiveId.startsWith('qty_dec_') && state.cart?.length) {
      const idx = parseInt(interactiveId.replace('qty_dec_', ''), 10);
      const cart = [...state.cart];
      if (cart[idx]) {
        cart[idx].quantity = Math.max(1, cart[idx].quantity - 1);
        await setState(customer.id, { ...state, cart });
        await sendCartItemActions(wa, from, cart[idx], idx);
      }
      return true;
    }
    if (interactiveId.startsWith('rm_') && state.cart?.length) {
      const idx = parseInt(interactiveId.replace('rm_', ''), 10);
      const cart = [...state.cart];
      const removed = cart.splice(idx, 1)[0];
      await setState(customer.id, { ...state, cart, step: cart.length ? STEPS.EDIT_CART : STEPS.IDLE });
      await wa.sendText(from, `❌ Removed *${removed?.name || 'item'}*.`);
      if (cart.length) await sendCartEditor(wa, from, cart, business);
      else { await wa.sendText(from, `Cart is now empty.`); await sendMainMenu(wa, from, business, customer.name); }
      return true;
    }

    // Payment method
    if (interactiveId === 'pay_cod') {
      await setState(customer.id, { ...state, paymentMethod: 'cod' });
      await sendOrderConfirm(wa, from, business, customer, { ...state, paymentMethod: 'cod' });
      return true;
    }
    if (interactiveId === 'pay_online') {
      await setState(customer.id, { ...state, paymentMethod: 'online' });
      await sendOrderConfirm(wa, from, business, customer, { ...state, paymentMethod: 'online' });
      return true;
    }

    // Place order
    if (interactiveId === 'btn_place_order') {
      await placeOrder(wa, from, business, customer, state);
      return true;
    }

    // Return/Exchange order picker
    if (interactiveId.startsWith('ret_order_')) {
      const orderId = interactiveId.replace('ret_order_', '');
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) { await wa.sendText(from, 'Order not found.'); return true; }
      await setState(customer.id, { ...state, step: STEPS.ORDER_ACTIONS, returnOrderId: orderId, returnOrderNumber: order.orderNumber });
      await sendReturnTypeMenu(wa, from, order.orderNumber);
      return true;
    }
    if (interactiveId === 'action_return') {
      await setState(customer.id, { ...state, step: STEPS.RETURN_REASON });
      await wa.sendList(from, '🔄 Return Reason', `Why are you returning *${state.returnOrderNumber}*?`, '', 'Select Reason', [{ title: 'Return Reasons', rows: [
        { id: 'rr_defective', title: 'Defective / Damaged', description: 'Product arrived damaged' },
        { id: 'rr_wrong', title: 'Wrong Item Received', description: 'Got a different product' },
        { id: 'rr_quality', title: 'Quality Not as Expected', description: 'Quality issue' },
        { id: 'rr_size', title: 'Wrong Size / Fit Issue', description: 'Size does not fit' },
        { id: 'rr_notdesc', title: 'Not as Described', description: 'Differs from listing' },
        { id: 'rr_other', title: 'Other Reason', description: 'Provide your own reason' },
      ]}]);
      return true;
    }
    if (interactiveId === 'action_exchange') {
      await setState(customer.id, { ...state, step: STEPS.EXCHANGE_REASON });
      await wa.sendList(from, '🔁 Exchange Reason', `Why do you want to exchange *${state.returnOrderNumber}*?`, '', 'Select', [{ title: 'Exchange Reasons', rows: [
        { id: 'er_size', title: 'Wrong Size', description: 'Need a different size' },
        { id: 'er_color', title: 'Want Different Color', description: 'Want another colour' },
        { id: 'er_style', title: 'Want Different Style', description: 'Want another style' },
        { id: 'er_defect', title: 'Defective — Replace', description: 'Replace damaged item' },
        { id: 'er_other', title: 'Other Reason', description: 'Provide your own reason' },
      ]}]);
      return true;
    }
    if (interactiveId.startsWith('rr_')) {
      const reasonMap = { rr_defective:'Defective/Damaged product', rr_wrong:'Wrong item received', rr_quality:'Quality not as expected', rr_size:'Wrong size/fit issue', rr_notdesc:'Not as described' };
      if (interactiveId === 'rr_other') { await setState(customer.id, { ...state, step: STEPS.RETURN_CUSTOM_REASON }); await wa.sendText(from, `Please type your return reason:`); return true; }
      const reason = reasonMap[interactiveId] || 'Return requested';
      await setState(customer.id, { ...state, step: STEPS.RETURN_IMAGES, returnReason: reason });
      await wa.sendText(from, `📸 *Optional Photo*\n\nSend a photo of the item, or type *skip* to continue.`);
      return true;
    }
    if (interactiveId.startsWith('er_')) {
      const reasonMap = { er_size:'Wrong size — need different size', er_color:'Want different color', er_style:'Want different style', er_defect:'Defective item — need replacement' };
      if (interactiveId === 'er_other') { await setState(customer.id, { ...state, step: STEPS.EXCHANGE_CUSTOM_REASON }); await wa.sendText(from, `Please type your exchange reason:`); return true; }
      const reason = reasonMap[interactiveId] || 'Exchange requested';
      await setState(customer.id, { ...state, step: STEPS.EXCHANGE_IMAGES, exchangeReason: reason });
      await wa.sendText(from, `📸 *Optional Photo*\n\nSend a photo of the item, or type *skip* to continue.`);
      return true;
    }

    // Review rating buttons (rate_1 ... rate_5)
    if (interactiveId.startsWith('rate_') && state.step === STEPS.REVIEW_RATING) {
      const rating = parseInt(interactiveId.replace('rate_', ''));
      if (rating >= 1 && rating <= 5) {
        await setState(customer.id, { ...state, step: STEPS.REVIEW_COMMENT, reviewRating: rating });
        if (rating >= 4) {
          await wa.sendText(from, `😍 Great! Could you share what you loved? (or type *skip*)`);
        } else {
          await wa.sendText(from, `We're sorry to hear that. What could we improve? (or type *skip*)`);
        }
        return true;
      }
    }
  }

  // ── Text step handlers ─────────────────────────────────────────────────────

  // Custom quantity entry
  if (state.step === STEPS.ENTER_QUANTITY && msg.type === 'text') {
    const qty = parseInt(rawText.replace(/\D/g, ''), 10);
    if (!qty || qty <= 0) { await wa.sendText(from, `Please type a valid quantity (e.g. 5).`); return true; }
    const product = await prisma.product.findUnique({ where: { id: state.pendingProductId } });
    if (!product) { await clearState(customer.id); await sendMainMenu(wa, from, business, customer.name); return true; }
    const selection = { size: state.selectedSize, color: state.selectedColor, style: state.selectedStyle };
    const maxStock = variantStock(product, { selectedSize: selection.size, selectedColor: selection.color, selectedStyle: selection.style }) ?? product.stock;
    if (qty > maxStock) { await wa.sendText(from, `Only ${maxStock} in stock. Please type a smaller number.`); return true; }
    await addToCart(wa, from, customer.id, state, product, selection, business, state.selectedVariantPrice, qty);
    return true;
  }

  // Coupon code entry
  if (state.step === STEPS.APPLY_COUPON && msg.type === 'text') {
    if (text === 'skip') {
      await setState(customer.id, { ...state, step: STEPS.CART_CONFIRM, coupon: null });
      await sendCartSummary(wa, from, state.cart, business, null);
      return true;
    }
    const couponCode = rawText.toUpperCase().trim();
    const coupon = await prisma.coupon.findFirst({ where: { code: couponCode, businessId: business.id, isActive: true } });
    const now = new Date();
    if (!coupon || now < coupon.validFrom || now > coupon.validTill) {
      await wa.sendText(from, `❌ Coupon *${couponCode}* is invalid or expired.\n\nTry another code or type *skip* to continue.`);
      return true;
    }
    const subtotal = (state.cart || []).reduce((s, i) => s + i.price * i.quantity, 0);
    if (coupon.minOrderAmount > 0 && subtotal < coupon.minOrderAmount) {
      await wa.sendText(from, `❌ This coupon requires a minimum order of ₹${coupon.minOrderAmount}.\n\nType another code or *skip*.`);
      return true;
    }
    await setState(customer.id, { ...state, step: STEPS.CART_CONFIRM, coupon });
    await wa.sendText(from, `✅ Coupon *${couponCode}* applied!`);
    await sendCartSummary(wa, from, state.cart, business, coupon);
    return true;
  }

  // Delivery name
  if (state.step === STEPS.COLLECT_DELIVERY_NAME && msg.type === 'text') {
    const deliveryName = text === 'same' ? customer.name : rawText.trim();
    await setState(customer.id, { ...state, step: STEPS.COLLECT_DELIVERY_PHONE, deliveryName });
    await wa.sendText(from, `✅ Name: *${deliveryName}*\n\nPlease enter your delivery phone number:\n_(or type *same* to use ${customer.phone.replace('91','')})_`);
    return true;
  }

  // Delivery phone
  if (state.step === STEPS.COLLECT_DELIVERY_PHONE && msg.type === 'text') {
    const phone = text === 'same' ? customer.phone.replace('91','') : rawText.replace(/\D/g, '');
    if (phone.length < 10) { await wa.sendText(from, `Please enter a valid 10-digit number.`); return true; }
    await setState(customer.id, { ...state, step: STEPS.COLLECT_DELIVERY_ADDRESS, deliveryPhone: phone });
    if (customer.address) {
      await wa.sendText(from, `✅ Phone: *${phone}*\n\nEnter delivery address:\n_(or type *same* to use: ${customer.address})_`);
    } else {
      await wa.sendText(from, `✅ Phone: *${phone}*\n\nPlease type your complete delivery address:\n_(Include door no, street, area, city, pincode)_`);
    }
    return true;
  }

  // Delivery address
  if (state.step === STEPS.COLLECT_DELIVERY_ADDRESS && msg.type === 'text' && rawText.length > 5) {
    const deliveryAddress = text === 'same' ? customer.address : rawText.trim();
    await prisma.customer.update({ where: { id: customer.id }, data: { address: deliveryAddress } });
    await setState(customer.id, { ...state, step: STEPS.PAYMENT_METHOD, deliveryAddress });
    await wa.sendButtons(from, `💳 *Select Payment Method*\n\nHow would you like to pay?`,
      [{ id: 'pay_cod', title: '💵 Cash on Delivery' }, { id: 'pay_online', title: '💳 Pay Online' }],
      'Payment Method'
    );
    return true;
  }

  // Return custom reason
  if (state.step === STEPS.RETURN_CUSTOM_REASON && msg.type === 'text' && rawText.length > 2) {
    await setState(customer.id, { ...state, step: STEPS.RETURN_IMAGES, returnReason: rawText.trim() });
    await wa.sendText(from, `📸 Send a photo of the item, or type *skip*.`);
    return true;
  }
  if (state.step === STEPS.EXCHANGE_CUSTOM_REASON && msg.type === 'text' && rawText.length > 2) {
    await setState(customer.id, { ...state, step: STEPS.EXCHANGE_IMAGES, exchangeReason: rawText.trim() });
    await wa.sendText(from, `📸 Send a photo of the item, or type *skip*.`);
    return true;
  }

  // Return/Exchange image upload
  if (state.step === STEPS.RETURN_IMAGES || state.step === STEPS.EXCHANGE_IMAGES) {
    let imageUrl = null;
    if (msg.type === 'image') imageUrl = await wa.downloadMedia(msg.image.id, 'returns').catch(() => null);
    else if (text !== 'skip') { await wa.sendText(from, `Please send a photo or type *skip*.`); return true; }

    if (state.step === STEPS.RETURN_IMAGES) await processReturn(wa, from, business, customer, state, state.returnReason, imageUrl);
    else await processExchange(wa, from, business, customer, state, state.exchangeReason, imageUrl);
    return true;
  }

  // Review comment
  if (state.step === STEPS.REVIEW_COMMENT && msg.type === 'text') {
    const comment = text === 'skip' ? null : rawText.trim();
    try {
      const existingReview = await prisma.review.findFirst({ where: { productId: state.reviewProductId, customerId: customer.id } });
      if (!existingReview) {
        await prisma.review.create({ data: { businessId: business.id, productId: state.reviewProductId, customerId: customer.id, orderId: state.reviewOrderId || null, rating: state.reviewRating, comment, isVerified: !!state.reviewOrderId, isPublished: true } });
        // Update product rating
        const allRatings = await prisma.review.aggregate({ where: { productId: state.reviewProductId, isPublished: true }, _avg: { rating: true }, _count: { rating: true } });
        await prisma.product.update({ where: { id: state.reviewProductId }, data: { avgRating: allRatings._avg.rating || 0, totalReviews: allRatings._count.rating } });
      }
    } catch {}
    await clearState(customer.id);
    const thankMsg = state.reviewRating >= 4
      ? `🌟 Thank you for the wonderful review!\n\nYour feedback means a lot to us. Happy shopping! 🛍️`
      : `🙏 Thank you for your honest feedback!\n\nWe'll work on improving. Type *menu* to shop again.`;
    await wa.sendText(from, thankMsg);
    return true;
  }

  // Bulk enquiry text entry
  if (state.step === STEPS.BULK_ENQUIRY_ITEMS && msg.type === 'text') {
    if (rawText.length < 5) { await wa.sendText(from, `Please describe your enquiry in more detail.`); return true; }
    await setState(customer.id, { ...state, step: STEPS.BULK_ENQUIRY_DETAILS, enquiryText: rawText.trim() });
    await wa.sendText(from, `Got it! Please also share:\n\n1️⃣ Your company name (optional)\n2️⃣ Email address (optional)\n\nOr type *skip* to submit now.`);
    return true;
  }

  if (state.step === STEPS.BULK_ENQUIRY_DETAILS && msg.type === 'text') {
    let company = null, email = null;
    if (text !== 'skip') {
      const lines = rawText.split('\n').map(l => l.trim());
      company = lines[0] || null;
      email = lines[1] || null;
    }
    try {
      await prisma.bulkEnquiry.create({
        data: {
          businessId: business.id,
          customerId: customer.id,
          name: customer.name || 'Unknown',
          phone: customer.phone,
          email,
          company,
          items: [{ description: state.enquiryText }],
          message: state.enquiryText,
          source: 'whatsapp',
        }
      });
      await notifyOwner(business.id, `📋 *Bulk Enquiry!*\n${state.enquiryText.substring(0, 200)}\nFrom: ${customer.name || customer.phone}${company ? `\nCompany: ${company}` : ''}`, 'new_order');
    } catch {}
    await clearState(customer.id);
    await wa.sendText(from, `✅ *Bulk Enquiry Submitted!*\n\nThank you ${customer.name}!\n\nOur team will contact you within 24 hours with pricing and availability.\n\nType *menu* to continue shopping.`);
    return true;
  }

  // Fallback nudge
  if (state.step && state.step !== STEPS.IDLE) {
    const nudge = {
      [STEPS.COLLECT_NAME]: 'Please type your name.',
      [STEPS.COLLECT_DELIVERY_NAME]: 'Please type the delivery name.',
      [STEPS.COLLECT_DELIVERY_PHONE]: 'Please type your delivery phone number.',
      [STEPS.COLLECT_DELIVERY_ADDRESS]: 'Please type your complete delivery address.',
      [STEPS.APPLY_COUPON]: 'Type a coupon code or type *skip*.',
    }[state.step];
    if (nudge) { await wa.sendText(from, nudge); return true; }
    await wa.sendButtons(from, `Let me show you the main menu 😊`, [{ id: 'btn_main_menu', title: '🏠 Main Menu' }, ...(state.cart?.length ? [{ id: 'btn_confirm_order', title: '🛒 View Cart' }] : [])]);
    return true;
  }

  return false;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Returns stock for the specific variant matching a cart item (size/color/style),
// or null if the product has no variants / no matching variant found.
function variantStock(product, item) {
  if (!product || !Array.isArray(product.variants) || product.variants.length === 0) return null;
  const v = product.variants.find(vv =>
    (item.selectedSize  ? vv.size  === item.selectedSize  : !vv.size)
    && (item.selectedColor ? vv.color === item.selectedColor : !vv.color)
    && (item.selectedStyle ? vv.style === item.selectedStyle : !vv.style));
  return v ? (v.stock ?? 0) : null;
}

async function addToCart(wa, from, customerId, state, product, selection, business, customPrice, quantity = 1) {
  const cart = state.cart || [];
  const price = customPrice || product.price;
  const qty = Math.max(1, parseInt(quantity, 10) || 1);
  const cartKey = `${product.id}_${selection.size || ''}_${selection.color || ''}_${selection.style || ''}`;
  const existing = cart.find(i => i.cartKey === cartKey);
  const maxStock = variantStock(product, { selectedSize: selection.size, selectedColor: selection.color, selectedStyle: selection.style }) ?? product.stock;
  const newTotalQty = (existing?.quantity || 0) + qty;
  if (newTotalQty > maxStock) {
    await wa.sendText(from, `Only ${maxStock} units of *${product.name}* in stock. Please reduce the quantity.`);
    return;
  }
  if (existing) { existing.quantity = newTotalQty; }
  else {
    cart.push({
      cartKey, productId: product.id, name: product.name, price, quantity: qty,
      selectedSize: selection.size || null,
      selectedColor: selection.color || null,
      selectedStyle: selection.style || null,
    });
  }
  await setState(customerId, {
    ...state, cart, step: STEPS.CART_CONFIRM,
    pendingProductId: null, selectedSize: null, selectedColor: null, selectedStyle: null, selectedVariantPrice: null,
  });
  const vi = [selection.size, selection.color, selection.style].filter(Boolean).join(', ');
  await wa.sendText(from, `✅ *${product.name}*${vi ? ` (${vi})` : ''} ×${qty} added to cart!`);
  await sendCartSummary(wa, from, cart, business, state.coupon);
}

async function sendOrderConfirm(wa, from, business, customer, state) {
  const cart = state.cart || [];
  if (!cart.length) return;
  let summary = `*📋 Order Summary — ${business.name}*\n\n`;
  let subtotal = 0;
  for (const item of cart) {
    const vi = [item.selectedSize, item.selectedColor, item.selectedStyle].filter(Boolean).join(', ');
    summary += `• ${item.name}${vi ? ` (${vi})` : ''} ×${item.quantity} — ₹${(item.price * item.quantity).toLocaleString()}\n`;
    subtotal += item.price * item.quantity;
  }
  const dc = business.freeDeliveryAbove > 0 && subtotal >= business.freeDeliveryAbove ? 0 : (business.deliveryCharge || 40);
  const couponDiscount = state.coupon ? (state.coupon.type === 'percentage' ? Math.min(Math.round(subtotal * state.coupon.value / 100), state.coupon.maxDiscount || Infinity) : (state.coupon.type === 'fixed' ? Math.min(state.coupon.value, subtotal) : 0)) : 0;
  const deliveryCharge = state.coupon?.type === 'free_shipping' ? 0 : dc;
  const total = subtotal + deliveryCharge - couponDiscount;
  summary += `\n📍 Deliver to: ${state.deliveryName || customer.name}\n`;
  summary += `📞 ${state.deliveryPhone || customer.phone}\n`;
  summary += `🏠 ${state.deliveryAddress}\n`;
  summary += `\n🚚 Delivery: ${deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}`;
  if (couponDiscount > 0) summary += `\n🏷️ Coupon: -₹${couponDiscount}`;
  summary += `\n💳 Payment: ${state.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}`;
  summary += `\n*Total: ₹${total.toLocaleString()}*`;
  await wa.sendButtons(from, summary, [{ id: 'btn_place_order', title: '✅ Place Order' }, { id: 'btn_main_menu', title: '❌ Cancel' }], 'Confirm Your Order');
}

async function placeOrder(wa, from, business, customer, state) {
  const cart = state.cart || [];
  if (!cart.length) { await wa.sendText(from, 'Cart is empty. Type *menu* to shop.'); return; }
  try {
    // Re-check stock at both product and variant level
    for (const item of cart) {
      const p = await prisma.product.findUnique({ where: { id: item.productId } });
      if (!p || !p.isActive) {
        await wa.sendText(from, `Sorry! *${item.name}* is no longer available. Please start again.`);
        await clearState(customer.id); return;
      }
      const vStock = variantStock(p, item);
      const available = vStock ?? p.stock;
      if (available < item.quantity) {
        await wa.sendText(from, `Sorry! Only ${available} of *${item.name}* left. Edit your cart and try again.`);
        await setState(customer.id, { ...state, step: STEPS.CART_CONFIRM });
        await sendCartSummary(wa, from, cart, business, state.coupon);
        return;
      }
    }
    const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    const dc = business.freeDeliveryAbove > 0 && subtotal >= business.freeDeliveryAbove ? 0 : (business.deliveryCharge || 40);
    const coupon = state.coupon;
    let couponDiscount = 0;
    if (coupon) {
      if (coupon.type === 'percentage') { couponDiscount = Math.round(subtotal * coupon.value / 100); if (coupon.maxDiscount) couponDiscount = Math.min(couponDiscount, coupon.maxDiscount); }
      else if (coupon.type === 'fixed') couponDiscount = Math.min(coupon.value, subtotal);
    }
    const deliveryCharge = coupon?.type === 'free_shipping' ? 0 : dc;
    const total = subtotal + deliveryCharge - couponDiscount;
    const orderNumber = `ORD-WA-${Date.now()}`;

    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: {
          businessId: business.id, customerId: customer.id, orderNumber,
          subtotal, discount: 0, couponDiscount, couponId: coupon?.id || null,
          deliveryCharge, total,
          deliveryName: state.deliveryName || customer.name,
          deliveryPhone: state.deliveryPhone || customer.phone,
          deliveryAddress: state.deliveryAddress || customer.address || '',
          paymentMethod: state.paymentMethod || 'cod',
          items: { create: cart.map(i => ({ productId: i.productId, name: i.name, price: i.price, quantity: i.quantity, size: i.selectedSize || null, color: i.selectedColor || null, style: i.selectedStyle || null, attributes: {} })) },
        },
        include: { customer: true, items: true },
      });
      for (const item of cart) {
        const fresh = await tx.product.findUnique({ where: { id: item.productId } });
        // Variant-level decrement (if variants exist)
        if (Array.isArray(fresh?.variants) && fresh.variants.length > 0) {
          const updatedVariants = fresh.variants.map(v => {
            const match =
              (item.selectedSize  ? v.size  === item.selectedSize  : !v.size)
              && (item.selectedColor ? v.color === item.selectedColor : !v.color)
              && (item.selectedStyle ? v.style === item.selectedStyle : !v.style);
            return match ? { ...v, stock: Math.max(0, (v.stock ?? 0) - item.quantity) } : v;
          });
          await tx.product.update({ where: { id: item.productId }, data: { variants: updatedVariants } });
        }
        const up = await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
        if (up.stock <= 0) await tx.product.update({ where: { id: item.productId }, data: { isActive: false } });
        await tx.stockLog.create({ data: { businessId: business.id, productId: item.productId, type: 'order_deduct', quantity: -item.quantity, reference: orderNumber } });
      }
      if (coupon) await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
      await tx.customer.update({ where: { id: customer.id }, data: { totalOrders: { increment: 1 }, totalSpent: { increment: total }, lastOrderAt: new Date(), isNew: false } });
      await tx.orderStatusLog.create({ data: { orderId: o.id, fromStatus: null, toStatus: 'pending', note: 'Order placed via WhatsApp' } });
      return o;
    });

    await clearState(customer.id);
    const vi = cart.map(i => { const v = [i.selectedSize, i.selectedColor].filter(Boolean).join('/'); return `• ${i.name}${v ? ` (${v})` : ''} ×${i.quantity}`; }).join('\n');
    await wa.sendText(from, `🎉 *Order Placed Successfully!*\n\n📦 Order: *${orderNumber}*\n${vi}\n\n💰 Total: ₹${total.toLocaleString()}\n🚚 To: ${state.deliveryName || customer.name}\n📍 ${state.deliveryAddress}\n💳 ${state.paymentMethod === 'cod' ? `Pay ₹${total.toLocaleString()} on delivery` : 'Online payment — link coming shortly'}\n\nYou'll receive updates as your order progresses.\nType *orders* to track | *menu* to shop more!`);

    if (state.paymentMethod === 'online' && business.razorpayKeyId && business.razorpayKeySecret) {
      setImmediate(async () => {
        try {
          const Razorpay = require('razorpay');
          const rzp = new Razorpay({ key_id: business.razorpayKeyId, key_secret: business.razorpayKeySecret });
          const pl = await rzp.paymentLink.create({ amount: Math.round(total * 100), currency: 'INR', description: `${orderNumber} - ${business.name}`, customer: { name: state.deliveryName || customer.name, contact: state.deliveryPhone || customer.phone }, notify: { sms: false, email: false }, reminder_enable: false });
          await wa.sendText(from, `💳 *Complete Payment*\n\nOrder: *${orderNumber}* | ₹${total.toLocaleString()}\n\n👉 ${pl.short_url}\n\n_Secure · Razorpay · Valid 24hrs_`);
          await prisma.order.update({ where: { id: order.id }, data: { razorpayOrderId: pl.id } });
        } catch (e) { logger.error('Razorpay error:', e.message); }
      });
    }

    const { broadcastToBusiness } = require('./support.service');
    broadcastToBusiness(business.id, { type: 'new_order', order: { id: order.id, orderNumber, total, customerName: customer.name || customer.phone, paymentMethod: state.paymentMethod } });
    setImmediate(async () => {
      await notifyOwner(business.id, `🛒 *New Order!*\n*${orderNumber}*\n${vi}\nTotal: ₹${total.toLocaleString()}\nCustomer: ${customer.name || customer.phone}\nPayment: ${(state.paymentMethod || 'cod').toUpperCase()}`, 'new_order');
    });
  } catch (err) {
    logger.error('WA order error:', err);
    await wa.sendText(from, `Sorry, we couldn't place your order. Please try again or type *support*.`);
  }
}

async function processReturn(wa, from, business, customer, state, reason, imageUrl) {
  try {
    await prisma.order.update({ where: { id: state.returnOrderId }, data: { returnReason: reason, returnStatus: 'requested', returnImage: imageUrl || null } });
    await clearState(customer.id);
    await wa.sendText(from, `📩 *Return Request Submitted!*\n\nOrder: *${state.returnOrderNumber}*\nReason: ${reason}\n${imageUrl ? '📸 Photo attached\n' : ''}Status: *PENDING REVIEW*\n\nOur team will review and respond within 24 hours. Thank you!`);
    await notifyOwner(business.id, `🔄 *Return Request!*\nOrder: ${state.returnOrderNumber}\nCustomer: ${customer.name || customer.phone}\nReason: ${reason}`, 'return_request');
  } catch (err) { logger.error('Return error:', err); await wa.sendText(from, `Couldn't process return. Please contact support.`); }
}

async function processExchange(wa, from, business, customer, state, reason, imageUrl) {
  try {
    await prisma.order.update({ where: { id: state.returnOrderId }, data: { exchangeReason: reason, exchangeStatus: 'requested', exchangeImage: imageUrl || null } });
    await clearState(customer.id);
    await wa.sendText(from, `📩 *Exchange Request Submitted!*\n\nOrder: *${state.returnOrderNumber}*\nReason: ${reason}\n${imageUrl ? '📸 Photo attached\n' : ''}Status: *PENDING REVIEW*\n\nOur team will review and respond within 24 hours. Thank you!`);
    await notifyOwner(business.id, `🔁 *Exchange Request!*\nOrder: ${state.returnOrderNumber}\nCustomer: ${customer.name || customer.phone}\nReason: ${reason}`, 'return_request');
  } catch (err) { logger.error('Exchange error:', err); await wa.sendText(from, `Couldn't process exchange. Please contact support.`); }
}

module.exports = { handleConversation, sendMainMenu, STEPS };
