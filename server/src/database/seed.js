/**
 * ChatFlow E-Commerce Platform — Production Seeder v5
 *
 * 3 E-Commerce Businesses:
 *   Business 1 — TechZone Electronics   (Starter)  — Electronics & Gadgets
 *   Business 2 — StyleHub Fashion       (Growth)   — Fashion & Apparel (size/color variants)
 *   Business 3 — HomeNest Living        (Pro)      — Home & Kitchen / Living
 *
 * Covers: plans, businesses, users/staff, subscriptions, product types, products (multi-image,
 *         variants, tags, featured, bundles), catalogs, customers (segments), orders (full lifecycle
 *         with coupon, loyalty, tax), coupons, reviews/ratings, wishlists, bulk enquiries,
 *         abandoned carts, loyalty transactions, stock logs, order timelines, keywords,
 *         broadcasts, flows (e-commerce specific), templates, conversations.
 *
 * Passwords: techzone123 | stylehub123 | homenest123  (staff: staff123)
 */

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

const ago  = (d) => { const x = new Date(); x.setDate(x.getDate() - d); return x; };
const from = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x; };
const mos  = (m) => { const x = new Date(); x.setMonth(x.getMonth() + m); return x; };

function fNode(id, type, label, content, x, y, extra = {}) {
  return { id, type: 'flowNode', position: { x, y }, data: { type, label, content, ...extra } };
}
function fEdge(id, src, tgt, color = '#10b981', label = '') {
  return { id, source: src, target: tgt, label, markerEnd: { type: 'arrowclosed' }, style: { stroke: color, strokeWidth: 1.5 } };
}

async function upsertSub(businessId, planId, status, endDate) {
  const ex = await prisma.subscription.findFirst({ where: { businessId } });
  if (!ex) await prisma.subscription.create({ data: { businessId, planId, status, currentPeriodStart: new Date(), currentPeriodEnd: endDate } });
}

async function main() {
  console.log('\n🛒 ChatFlow E-Commerce Platform — Seeder v5\n');

  // ════════════════════════════════════════════════════════════════════════════
  // PLANS
  // ════════════════════════════════════════════════════════════════════════════
  const starterPlan = await prisma.plan.upsert({
    where: { name: 'Starter' },
    update: { price:999, maxProducts:50, maxBroadcasts:5, maxStaff:1, maxBroadcastRecipients:500, maxAiBroadcast:0, maxAiFlowGenerate:0, maxAiBulkUpload:0, isActive:true, features:['chatbot','keywords','orders','customers','reviews','catalog'] },
    create: { name:'Starter', price:999, billingCycle:'monthly', maxProducts:50, maxBroadcasts:5, maxStaff:1, maxBroadcastRecipients:500, maxAiBroadcast:0, maxAiFlowGenerate:0, maxAiBulkUpload:0, features:['chatbot','keywords','orders','customers','reviews','catalog'] }
  });
  const growthPlan = await prisma.plan.upsert({
    where: { name: 'Growth' },
    update: { price:2499, maxProducts:500, maxBroadcasts:50, maxStaff:5, maxBroadcastRecipients:5000, maxAiBroadcast:10, maxAiFlowGenerate:10, maxAiBulkUpload:20, isActive:true, features:['chatbot','keywords','orders','customers','reviews','catalog','broadcasts','analytics','flows','bulk_upload','coupons','wishlist','bulk_enquiry'] },
    create: { name:'Growth', price:2499, billingCycle:'monthly', maxProducts:500, maxBroadcasts:50, maxStaff:5, maxBroadcastRecipients:5000, maxAiBroadcast:10, maxAiFlowGenerate:10, maxAiBulkUpload:20, features:['chatbot','keywords','orders','customers','reviews','catalog','broadcasts','analytics','flows','bulk_upload','coupons','wishlist','bulk_enquiry'] }
  });
  const proPlan = await prisma.plan.upsert({
    where: { name: 'Pro' },
    update: { price:4999, maxProducts:9999, maxBroadcasts:999, maxStaff:20, maxBroadcastRecipients:99999, maxAiBroadcast:30, maxAiFlowGenerate:30, maxAiBulkUpload:30, isActive:true, features:['chatbot','keywords','orders','customers','reviews','catalog','broadcasts','analytics','flows','bulk_upload','coupons','wishlist','bulk_enquiry','ai_responses','multi_staff','advanced_analytics','priority_support','loyalty','bundles','abandoned_cart'] },
    create: { name:'Pro', price:4999, billingCycle:'monthly', maxProducts:9999, maxBroadcasts:999, maxStaff:20, maxBroadcastRecipients:99999, maxAiBroadcast:30, maxAiFlowGenerate:30, maxAiBulkUpload:30, features:['chatbot','keywords','orders','customers','reviews','catalog','broadcasts','analytics','flows','bulk_upload','coupons','wishlist','bulk_enquiry','ai_responses','multi_staff','advanced_analytics','priority_support','loyalty','bundles','abandoned_cart'] }
  });
  console.log('✅ Plans: Starter ₹999 | Growth ₹2,499 | Pro ₹4,999');

  // ════════════════════════════════════════════════════════════════════════════
  // BUSINESS 1 — TECHZONE ELECTRONICS (Starter)
  // ════════════════════════════════════════════════════════════════════════════
  console.log('\n── Business 1: TechZone Electronics (Starter) ──');

  const tech = await prisma.business.upsert({
    where: { email: 'techzone@chatflow.demo' }, update: { planId: starterPlan.id },
    create: {
      name: 'TechZone Electronics', email: 'techzone@chatflow.demo', phone: '919876543210',
      businessType: 'ecommerce', address: 'No. 12, T. Nagar, Chennai - 600017',
      gstNumber: '33AADCT1234A1Z5', planId: starterPlan.id,
      lowStockThreshold: 5, deliveryCharge: 60, freeDeliveryAbove: 1000,
      returnPolicyDays: 10, exchangePolicyDays: 10, taxRate: 18, currencySymbol: '₹',
      catalogEnabled: true, reviewsEnabled: true, loyaltyEnabled: false,
      waWebhookToken: 'Automation_2026',
    },
  });
  const tHash = await bcrypt.hash('techzone123', 12);
  await prisma.user.upsert({ where: { email_businessId: { email: 'techzone@chatflow.demo', businessId: tech.id } }, update: {}, create: { businessId: tech.id, name: 'Arun Kumar', email: 'techzone@chatflow.demo', password: tHash, role: 'owner', lastLogin: ago(1) } });
  await upsertSub(tech.id, starterPlan.id, 'trial', from(14));

  // Catalog
  let techCatalog = await prisma.catalog.findFirst({ where: { businessId: tech.id } });
  if (!techCatalog) techCatalog = await prisma.catalog.create({ data: { businessId: tech.id, name: 'TechZone Product Catalog 2026', description: 'Latest electronics, gadgets & accessories at best prices', isActive: true, isPublic: true } });

  // Product Types
  let phonesPT = await prisma.productType.findFirst({ where: { businessId: tech.id, name: 'Smartphones' } });
  if (!phonesPT) phonesPT = await prisma.productType.create({ data: { businessId: tech.id, name: 'Smartphones', icon: '📱', sortOrder: 1, attributes: [
    { name: 'brand', type: 'text', required: true },
    { name: 'storage', type: 'select', required: true, options: ['64GB','128GB','256GB','512GB','1TB'] },
    { name: 'ram', type: 'select', required: true, options: ['4GB','6GB','8GB','12GB','16GB'] },
    { name: 'color', type: 'text', required: false },
    { name: 'warranty', type: 'text', required: false },
  ]}});
  let laptopsPT = await prisma.productType.findFirst({ where: { businessId: tech.id, name: 'Laptops' } });
  if (!laptopsPT) laptopsPT = await prisma.productType.create({ data: { businessId: tech.id, name: 'Laptops', icon: '💻', sortOrder: 2, attributes: [
    { name: 'brand', type: 'text', required: true },
    { name: 'processor', type: 'text', required: true },
    { name: 'ram', type: 'text', required: true },
    { name: 'storage', type: 'text', required: true },
    { name: 'display', type: 'text', required: false },
    { name: 'warranty', type: 'text', required: false },
  ]}});
  let accessoriesPT = await prisma.productType.findFirst({ where: { businessId: tech.id, name: 'Accessories' } });
  if (!accessoriesPT) accessoriesPT = await prisma.productType.create({ data: { businessId: tech.id, name: 'Accessories', icon: '🎧', sortOrder: 3, attributes: [
    { name: 'brand', type: 'text', required: true },
    { name: 'compatibility', type: 'text', required: false },
    { name: 'color', type: 'text', required: false },
    { name: 'warranty', type: 'text', required: false },
  ]}});

  const techProdsData = [
    { pt: phonesPT.id, name: 'Samsung Galaxy S24', price: 74999, comparePrice: 84999, costPrice: 62000, sku: 'SAM-S24-128', stock: 15, desc: 'Latest Samsung flagship with AI features, 50MP camera, 6.2" display', shortDesc: 'Samsung S24 — AI Camera · 6.2" · 128GB', tags: ['flagship','android','5g'], isFeatured: true, attrs: { brand: 'Samsung', storage: '128GB', ram: '8GB', color: 'Phantom Black', warranty: '1 year' }, variants: [{ storage:'128GB', color:'Phantom Black', stock:8, price:74999, sku:'SAM-S24-128-BK' },{ storage:'128GB', color:'Marble Gray', stock:4, price:74999, sku:'SAM-S24-128-GR' },{ storage:'256GB', color:'Phantom Black', stock:3, price:84999, sku:'SAM-S24-256-BK' }] },
    { pt: phonesPT.id, name: 'iPhone 15 Plus', price: 89999, comparePrice: 99999, costPrice: 75000, sku: 'APL-IP15P-128', stock: 10, desc: 'Apple iPhone 15 Plus with A16 Bionic chip, 48MP camera, USB-C', shortDesc: 'iPhone 15 Plus — A16 · 48MP · USB-C', tags: ['apple','ios','5g','flagship'], isFeatured: true, attrs: { brand: 'Apple', storage: '128GB', ram: '6GB', color: 'Pink', warranty: '1 year' }, variants: [{ storage:'128GB', color:'Pink', stock:4, price:89999, sku:'IP15P-128-PK' },{ storage:'128GB', color:'Blue', stock:3, price:89999, sku:'IP15P-128-BL' },{ storage:'256GB', color:'Black', stock:3, price:99999, sku:'IP15P-256-BK' }] },
    { pt: phonesPT.id, name: 'OnePlus Nord CE 4', price: 24999, comparePrice: 28999, costPrice: 19000, sku: 'OP-NCE4-128', stock: 25, desc: 'OnePlus Nord CE 4 with Snapdragon 7s Gen 2, 100W SuperVOOC charging', shortDesc: 'OnePlus Nord CE 4 — 100W Fast Charge · 5G', tags: ['oneplus','android','5g','value'], isFeatured: false, attrs: { brand: 'OnePlus', storage: '128GB', ram: '8GB', color: 'Celadon Marble', warranty: '1 year' }, variants: [] },
    { pt: phonesPT.id, name: 'Redmi Note 13 Pro+', price: 29999, comparePrice: 34999, costPrice: 23000, sku: 'RED-N13P-256', stock: 30, desc: '200MP OIS camera, 120W HyperCharge, IP68, curved AMOLED display', shortDesc: 'Redmi Note 13 Pro+ — 200MP · 120W · IP68', tags: ['redmi','xiaomi','camera'], isFeatured: false, attrs: { brand: 'Redmi', storage: '256GB', ram: '12GB', color: 'Fusion White', warranty: '1 year' }, variants: [] },
    { pt: laptopsPT.id, name: 'MacBook Air M3', price: 114900, comparePrice: 119900, costPrice: 98000, sku: 'APL-MBA-M3-256', stock: 8, desc: 'Apple MacBook Air with M3 chip — 18hr battery, fanless design', shortDesc: 'MacBook Air M3 — 18hr · Fanless · 13.6"', tags: ['apple','laptop','m3'], isFeatured: true, attrs: { brand: 'Apple', processor: 'Apple M3', ram: '8GB', storage: '256GB SSD', display: '13.6" Liquid Retina', warranty: '1 year' }, variants: [{ ram:'8GB', storage:'256GB', color:'Midnight', stock:4, price:114900 },{ ram:'16GB', storage:'512GB', color:'Starlight', stock:4, price:134900 }] },
    { pt: laptopsPT.id, name: 'HP Victus 15 Gaming', price: 67990, comparePrice: 79990, costPrice: 55000, sku: 'HP-VIC15-I5', stock: 12, desc: 'HP Victus Gaming with RTX 3050, 144Hz display, i5-12450H', shortDesc: 'HP Victus Gaming — RTX 3050 · 144Hz · i5', tags: ['gaming','laptop','hp'], isFeatured: false, attrs: { brand: 'HP', processor: 'Intel i5-12450H', ram: '16GB', storage: '512GB SSD', display: '15.6" FHD 144Hz', warranty: '1 year' }, variants: [] },
    { pt: accessoriesPT.id, name: 'Sony WH-1000XM5', price: 22990, comparePrice: 29990, costPrice: 16000, sku: 'SNY-WH1000XM5', stock: 20, desc: 'Industry-leading noise cancellation, 30hr battery, LDAC Hi-Res Audio', shortDesc: 'Sony WH-1000XM5 — Best ANC · 30hr · LDAC', tags: ['headphones','sony','anc'], isFeatured: true, attrs: { brand: 'Sony', compatibility: 'Universal', color: 'Midnight Black', warranty: '1 year' }, variants: [{ color:'Midnight Black', stock:12, price:22990 },{ color:'Silver', stock:8, price:22990 }] },
    { pt: accessoriesPT.id, name: 'Anker 65W GaN Charger', price: 1999, comparePrice: 2999, costPrice: 1200, sku: 'ANK-65W-GAN', stock: 50, desc: '3-port 65W GaN charger, charges laptop + phone + tablet simultaneously', shortDesc: 'Anker 65W GaN — 3 ports · Laptop-ready', tags: ['charger','anker','gan'], isFeatured: false, attrs: { brand: 'Anker', compatibility: 'Universal USB-C/A', color: 'Black', warranty: '18 months' }, variants: [] },
    { pt: accessoriesPT.id, name: 'Apple AirPods Pro 2', price: 24900, comparePrice: 26900, costPrice: 19500, sku: 'APL-APP2', stock: 18, desc: 'H2 chip, Adaptive Audio, USB-C charging case, 30hr total battery', shortDesc: 'AirPods Pro 2 — Adaptive Audio · USB-C', tags: ['apple','earbuds','anc'], isFeatured: true, attrs: { brand: 'Apple', compatibility: 'iPhone/iPad/Mac', color: 'White', warranty: '1 year' }, variants: [] },
    { pt: accessoriesPT.id, name: 'Samsung 128GB UHS-I Card', price: 999, comparePrice: 1499, costPrice: 600, sku: 'SAM-128GB-SDCARD', stock: 3, desc: 'Samsung 128GB microSDXC UHS-I Class 10, 130MB/s read speed', shortDesc: 'Samsung 128GB microSD — 130MB/s', tags: ['storage','samsung'], isFeatured: false, attrs: { brand: 'Samsung', compatibility: 'Smartphone/Camera/Drone', color: 'Red', warranty: '10 years' }, variants: [] },
  ];
  const techProds = [];
  for (const p of techProdsData) {
    const ex = await prisma.product.findFirst({ where: { businessId: tech.id, sku: p.sku } });
    if (!ex) {
      const prod = await prisma.product.create({ data: { businessId: tech.id, productTypeId: p.pt, catalogId: techCatalog.id, name: p.name, description: p.desc, shortDesc: p.shortDesc, price: p.price, comparePrice: p.comparePrice, costPrice: p.costPrice, sku: p.sku, stock: p.stock, isActive: true, isFeatured: p.isFeatured, attributes: p.attrs, variants: p.variants, tags: p.tags, returnable: true, exchangeable: true, avgRating: (3.5 + Math.random() * 1.5).toFixed(1) * 1, totalReviews: Math.floor(Math.random() * 50) + 5 } });
      techProds.push(prod);
    } else techProds.push(ex);
  }
  console.log(`  ✓ ${techProds.length} products`);

  // Coupons
  const couponCount = await prisma.coupon.count({ where: { businessId: tech.id } });
  if (couponCount === 0) {
    await prisma.coupon.createMany({ data: [
      { businessId: tech.id, code: 'WELCOME10', type: 'percentage', value: 10, minOrderAmount: 500, maxDiscount: 500, usageLimit: null, perCustomerLimit: 1, validTill: from(365), isActive: true },
      { businessId: tech.id, code: 'TECH500', type: 'fixed', value: 500, minOrderAmount: 5000, usageLimit: 100, perCustomerLimit: 1, validTill: from(90), isActive: true },
      { businessId: tech.id, code: 'FLAT15', type: 'percentage', value: 15, minOrderAmount: 10000, maxDiscount: 2000, usageLimit: 50, perCustomerLimit: 1, validTill: from(30), isActive: true },
      { businessId: tech.id, code: 'FREESHIP', type: 'free_shipping', value: 0, minOrderAmount: 0, usageLimit: null, perCustomerLimit: 3, validTill: from(60), isActive: true },
    ]});
  }
  console.log('  ✓ Coupons');

  // Customers
  const tC1 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876540001', businessId: tech.id } }, update: {}, create: { businessId: tech.id, phone: '919876540001', name: 'Rahul Sharma', email: 'rahul@example.com', address: 'Anna Nagar, Chennai', city: 'Chennai', pincode: '600040', isNew: false, totalOrders: 6, totalSpent: 185000, lastOrderAt: ago(3), tags: ['vip','electronics-buyer'], segment: 'vip', notes: 'Loyal customer, prefers iPhones', conversationState: {} }});
  const tC2 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876540002', businessId: tech.id } }, update: {}, create: { businessId: tech.id, phone: '919876540002', name: 'Priya Nair', city: 'Chennai', pincode: '600034', isNew: false, totalOrders: 3, totalSpent: 52000, lastOrderAt: ago(15), tags: ['returning'], segment: 'active', conversationState: {} }});
  const tC3 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876540003', businessId: tech.id } }, update: {}, create: { businessId: tech.id, phone: '919876540003', name: 'Deepak Raj', city: 'Chennai', isNew: true, totalOrders: 0, totalSpent: 0, segment: 'new', conversationState: {} }});
  const tC4 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876540004', businessId: tech.id } }, update: {}, create: { businessId: tech.id, phone: '919876540004', name: 'Ananya Menon', city: 'Coimbatore', pincode: '641001', isNew: false, totalOrders: 2, totalSpent: 47000, lastOrderAt: ago(45), tags: ['laptop-buyer'], segment: 'at_risk', conversationState: {} }});
  const tC5 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876540005', businessId: tech.id } }, update: {}, create: { businessId: tech.id, phone: '919876540005', name: 'Suresh Iyer', city: 'Chennai', isNew: false, totalOrders: 1, totalSpent: 22990, lastOrderAt: ago(7), tags: ['audio'], segment: 'active', conversationState: {} }});
  console.log('  ✓ 5 customers');

  // Orders
  const techOrdersData = [
    { num:'ORD-TECH-001', cust:tC1, items:[{ p:techProds[0], q:1, sz:null }, { p:techProds[6], q:1 }], status:'delivered', pay:'paid', meth:'online', created:ago(30), dCharge:0 },
    { num:'ORD-TECH-002', cust:tC1, items:[{ p:techProds[4], q:1 }],                                    status:'delivered', pay:'paid', meth:'online', created:ago(20), dCharge:0 },
    { num:'ORD-TECH-003', cust:tC2, items:[{ p:techProds[1], q:1 }],                                    status:'delivered', pay:'paid', meth:'online', created:ago(14), dCharge:0 },
    { num:'ORD-TECH-004', cust:tC4, items:[{ p:techProds[5], q:1 }],                                    status:'delivered', pay:'paid', meth:'online', created:ago(45), dCharge:0 },
    { num:'ORD-TECH-005', cust:tC5, items:[{ p:techProds[6], q:1 }],                                    status:'delivered', pay:'paid', meth:'cod',    created:ago(7),  dCharge:60 },
    { num:'ORD-TECH-006', cust:tC1, items:[{ p:techProds[2], q:1 }, { p:techProds[7], q:2 }],           status:'shipped',   pay:'paid', meth:'online', created:ago(3),  dCharge:0 },
    { num:'ORD-TECH-007', cust:tC2, items:[{ p:techProds[8], q:1 }],                                    status:'processing',pay:'paid', meth:'online', created:ago(1),  dCharge:60 },
    { num:'ORD-TECH-008', cust:tC3, items:[{ p:techProds[9], q:2 }],                                    status:'pending',   pay:'pending', meth:'cod', created:new Date(), dCharge:60 },
    { num:'ORD-TECH-009', cust:tC1, items:[{ p:techProds[3], q:1 }],                                    status:'cancelled', pay:'refunded', meth:'online', created:ago(10), dCharge:0, cancelReason:'Changed mind' },
  ];
  for (const o of techOrdersData) {
    const ex = await prisma.order.findFirst({ where: { orderNumber: o.num } });
    if (!ex) {
      const items = o.items.map(i => ({ productId: i.p.id, name: i.p.name, price: i.p.price, quantity: i.q, imageUrl: i.p.image }));
      const sub = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const tax = Math.round(sub * 0.18);
      const total = sub + tax + o.dCharge;
      await prisma.order.create({ data: { businessId: tech.id, customerId: o.cust.id, orderNumber: o.num, status: o.status, paymentStatus: o.pay, paymentMethod: o.meth, subtotal: sub, tax, taxRate: 18, deliveryCharge: o.dCharge, total, cancelReason: o.cancelReason || null, deliveryName: o.cust.name, deliveryPhone: o.cust.phone, deliveryAddress: o.cust.address || 'Chennai', createdAt: o.created, updatedAt: o.created, items: { create: items } }});
    }
  }
  console.log(`  ✓ ${techOrdersData.length} orders`);

  // Reviews
  const reviewCountT = await prisma.review.count({ where: { businessId: tech.id } });
  if (reviewCountT === 0) {
    const techOrders = await prisma.order.findMany({ where: { businessId: tech.id, status: 'delivered' }, include: { customer: true } });
    const reviewData = [
      { pIdx:0, cust:tC1, rating:5, title:'Excellent phone!', comment:'Samsung S24 is amazing! The AI features are top notch and camera is brilliant. Fast delivery too.', verified:true },
      { pIdx:1, cust:tC2, rating:5, title:'Best iPhone ever', comment:'iPhone 15 Plus is superb. USB-C is a game changer. Battery lasts all day.', verified:true },
      { pIdx:4, cust:tC1, rating:5, title:'MacBook Air M3 - Perfection', comment:'Fanless, silent, incredibly fast. M3 chip handles everything I throw at it.', verified:true },
      { pIdx:6, cust:tC5, rating:4, title:'Great headphones', comment:'Sony WH-1000XM5 noise cancellation is incredible. Sound quality is top class.', verified:true },
      { pIdx:5, cust:tC4, rating:4, title:'Good gaming laptop', comment:'HP Victus handles all games smoothly. Heats up a bit but acceptable.', verified:true },
      { pIdx:2, cust:tC2, rating:4, title:'Value for money', comment:'OnePlus Nord CE 4 is great at this price. Fast charging is impressive.', verified:false },
    ];
    for (const r of reviewData) {
      await prisma.review.create({ data: { businessId: tech.id, productId: techProds[r.pIdx].id, customerId: r.cust.id, rating: r.rating, title: r.title, comment: r.comment, isVerified: r.verified, isPublished: true } });
    }
  }
  console.log('  ✓ Reviews');

  // Wishlists
  const wlCountT = await prisma.wishlist.count({ where: { businessId: tech.id } });
  if (wlCountT === 0) {
    await prisma.wishlist.createMany({ data: [
      { businessId: tech.id, customerId: tC2.id, productId: techProds[0].id },
      { businessId: tech.id, customerId: tC2.id, productId: techProds[4].id },
      { businessId: tech.id, customerId: tC3.id, productId: techProds[1].id },
      { businessId: tech.id, customerId: tC3.id, productId: techProds[8].id },
    ]});
  }

  // Bulk Enquiries
  const beCountT = await prisma.bulkEnquiry.count({ where: { businessId: tech.id } });
  if (beCountT === 0) {
    await prisma.bulkEnquiry.createMany({ data: [
      { businessId: tech.id, customerId: tC1.id, name: 'Rahul Sharma', phone: '919876540001', email: 'rahul@example.com', company: 'Sharma Enterprises', items: [{ productName: 'Samsung Galaxy S24', quantity: 10, unit: 'pcs', notes: 'Corporate purchase' },{ productName: 'Anker 65W GaN Charger', quantity: 10, unit: 'pcs', notes: '' }], message: 'Need 10 units of Samsung S24 for corporate gifting. Please provide bulk pricing.', status: 'quoted', quotedAmount: 699990, source: 'whatsapp', createdAt: ago(5) },
      { businessId: tech.id, name: 'Vinoth Kumar', phone: '919876599001', company: 'VK Solutions', items: [{ productName: 'MacBook Air M3', quantity: 5, unit: 'pcs', notes: 'For office use' }], message: 'Need 5 MacBook Air M3 for office. Any volume discount?', status: 'pending', source: 'whatsapp', createdAt: ago(2) },
    ]});
  }
  console.log('  ✓ Wishlists + Bulk Enquiries');

  // Abandoned Carts
  const acCountT = await prisma.abandonedCart.count({ where: { businessId: tech.id } });
  if (acCountT === 0) {
    await prisma.abandonedCart.createMany({ data: [
      { businessId: tech.id, customerId: tC3.id, items: [{ productId: techProds[1].id, name: 'iPhone 15 Plus', price: 89999, quantity: 1 }], subtotal: 89999, createdAt: ago(2) },
      { businessId: tech.id, customerId: tC4.id, items: [{ productId: techProds[4].id, name: 'MacBook Air M3', price: 114900, quantity: 1 }], subtotal: 114900, createdAt: ago(3) },
    ]});
  }

  // Keywords
  const techKws = [
    { keyword: 'price', matchType: 'contains', response: '💰 *TechZone Price List*\n\n📱 Samsung Galaxy S24 — ₹74,999\n📱 iPhone 15 Plus — ₹89,999\n📱 OnePlus Nord CE 4 — ₹24,999\n💻 MacBook Air M3 — ₹1,14,900\n💻 HP Victus Gaming — ₹67,990\n🎧 Sony WH-1000XM5 — ₹22,990\n🎧 AirPods Pro 2 — ₹24,900\n\nType *menu* to order!' },
    { keyword: 'offer', matchType: 'contains', response: '🎉 *Current Offers — TechZone*\n\n🏷️ WELCOME10 — 10% off first order\n🏷️ TECH500 — ₹500 off on ₹5000+\n🏷️ FLAT15 — 15% off on ₹10,000+\n🏷️ FREESHIP — Free delivery anytime\n\nType *menu* to shop!' },
    { keyword: 'warranty', matchType: 'contains', response: '🛡️ *Warranty Policy — TechZone*\n\n✅ All phones & laptops: 1 year manufacturer warranty\n✅ Accessories: 6-18 months (varies by brand)\n✅ Returns: 10 days from delivery\n✅ Exchange: 10 days from delivery\n\nFor warranty claims, call 9876543210 or type *support*.' },
    { keyword: 'return', matchType: 'contains', response: '🔄 *Return / Exchange Policy*\n\n📅 Returns accepted within 10 days of delivery\n📦 Item must be in original packaging\n💳 Refund in 5-7 business days\n\nTo initiate, type *menu* → Return/Exchange or call us.' },
    { keyword: 'delivery', matchType: 'contains', response: '🚚 *Delivery Info — TechZone*\n\n✅ Free delivery on orders above ₹1,000\n📦 ₹60 delivery charge below ₹1,000\n⏰ Chennai: 1-2 days | Other cities: 3-5 days\n🔍 Tracking ID shared after dispatch\n\nType *menu* to order!' },
    { keyword: 'catalog', matchType: 'contains', response: '📖 View our complete product catalog:\n🔗 {catalog_link}\n\nType *menu* to order anything you like!' },
    { keyword: 'emi', matchType: 'contains', response: '💳 *EMI Options Available*\n\n✅ No-cost EMI on orders above ₹3,000\n✅ 3, 6, 9, 12 months options\n✅ Available on Bajaj Finserv, HDFC, ICICI cards\n\nFor details, place your order and choose EMI at checkout!' },
  ];
  for (const kw of techKws) { const ex = await prisma.keyword.findFirst({ where: { businessId: tech.id, keyword: kw.keyword } }); if (!ex) await prisma.keyword.create({ data: { businessId: tech.id, ...kw } }); }

  // Stock logs
  const slCountT = await prisma.stockLog.count({ where: { businessId: tech.id } });
  if (slCountT === 0) {
    const techStockLogs = techProds.map(p => ({ businessId: tech.id, productId: p.id, type: 'manual_adjust', quantity: p.stock, reference: 'Initial stock', createdAt: ago(60) }));
    await prisma.stockLog.createMany({ data: techStockLogs });
    await prisma.stockLog.create({ data: { businessId: tech.id, productId: techProds[9].id, type: 'manual_adjust', quantity: -5, reference: 'Sold out alert - manual correction', createdAt: ago(2) }});
  }

  // Order status logs
  const oslCountT = await prisma.orderStatusLog.count({ where: { order: { businessId: tech.id } } });
  if (oslCountT === 0) {
    const techOrders = await prisma.order.findMany({ where: { businessId: tech.id }, orderBy: { createdAt: 'asc' } });
    const logs = [];
    for (const o of techOrders) {
      logs.push({ orderId: o.id, fromStatus: null, toStatus: 'pending', note: 'Order created', createdAt: o.createdAt });
      if (['confirmed','processing','shipped','delivered','cancelled'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'pending', toStatus: 'confirmed', note: 'Confirmed', createdAt: new Date(o.createdAt.getTime() + 1800000) });
      if (['processing','shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'confirmed', toStatus: 'processing', note: 'Processing', createdAt: new Date(o.createdAt.getTime() + 7200000) });
      if (['shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'processing', toStatus: 'shipped', note: 'Shipped via BlueDart', createdAt: new Date(o.createdAt.getTime() + 86400000) });
      if (o.status === 'delivered') logs.push({ orderId: o.id, fromStatus: 'shipped', toStatus: 'delivered', note: 'Delivered', createdAt: new Date(o.createdAt.getTime() + 259200000) });
      if (o.status === 'cancelled') logs.push({ orderId: o.id, fromStatus: 'confirmed', toStatus: 'cancelled', note: o.cancelReason || 'Cancelled', createdAt: new Date(o.createdAt.getTime() + 3600000) });
    }
    await prisma.orderStatusLog.createMany({ data: logs });
  }

  // Flows
  const flowCountT = await prisma.flow.count({ where: { businessId: tech.id } });
  if (flowCountT === 0) {
    await prisma.flow.createMany({ data: [
      {
        businessId: tech.id, name: 'Welcome New Customer', trigger: 'new_customer', isActive: true,
        nodes: [fNode('t1','trigger','New Customer','First message from a new customer',250,50), fNode('t2','message','Welcome Message','Hi {customer_name}! 👋 Welcome to *TechZone Electronics*!\n\nWe offer the latest smartphones, laptops, and accessories at the best prices.\n\nUse code *WELCOME10* for 10% off your first order!',250,200), fNode('t3','button_message','Main Options','How can we help?',250,380,{ buttons:[{id:'shop',title:'🛍️ Shop Now'},{id:'offers',title:'🎉 Offers'},{id:'catalog',title:'📖 Catalog'}] }), fNode('t4','end','End','Flow complete',250,560)],
        edges: [fEdge('e1','t1','t2','#10b981'), fEdge('e2','t2','t3','#06b6d4'), fEdge('e3','t3','t4','#6b7280')],
      },
      {
        businessId: tech.id, name: 'Order Confirmation + Upsell', trigger: 'order_placed', isActive: true,
        nodes: [fNode('t1','trigger','Order Placed','',250,50), fNode('t2','message','Order Confirmed','✅ Thank you, {customer_name}!\n\nYour order *{order_number}* is confirmed.\n💰 Total: ₹{order_total}\n🚚 Expected delivery: 2-4 business days\n\nWe\'ll send tracking details once shipped!',250,200), fNode('t3','condition','High Value?','order_total > 10000',250,380), fNode('t4','action','Tag VIP','Tag customer as: vip',80,540), fNode('t5','message','Accessory Upsell','🎁 Complete your setup!\n\nCustomers who bought this also loved:\n• Anker 65W GaN Charger — ₹1,999\n• Sony WH-1000XM5 — ₹22,990\n\nType *shop* to add!',420,540), fNode('t6','end','End','',250,720)],
        edges: [fEdge('e1','t1','t2','#10b981'), fEdge('e2','t2','t3','#f59e0b'), fEdge('e3','t3','t4','#3b82f6','Yes'), fEdge('e4','t3','t5','#8b5cf6','No'), fEdge('e5','t4','t6','#6b7280'), fEdge('e6','t5','t6','#6b7280')],
      },
      {
        businessId: tech.id, name: 'Post-Delivery Review Request', trigger: 'order_delivered', isActive: true,
        nodes: [fNode('t1','trigger','Order Delivered','',250,50), fNode('t2','delay','Wait 24 Hours','Wait 24 hours',250,200), fNode('t3','button_message','Request Review','Hi {customer_name}, how was your order?\n\nYour feedback helps other customers!',250,350,{ buttons:[{id:'rate_5',title:'⭐⭐⭐⭐⭐ Excellent'},{id:'rate_4',title:'⭐⭐⭐⭐ Good'},{id:'rate_bad',title:'😕 Not Happy'}], header:'Rate Your Order' }), fNode('t4','message','Thank You','🙏 Thank you for your review!\n\nYour feedback is invaluable. Shop again at TechZone!\n\nUse *WELCOME10* for 10% off next order.',250,550), fNode('t5','end','End','',250,720)],
        edges: [fEdge('e1','t1','t2'), fEdge('e2','t2','t3','#f59e0b'), fEdge('e3','t3','t4','#10b981'), fEdge('e4','t4','t5','#6b7280')],
      },
      {
        businessId: tech.id, name: 'Abandoned Cart Recovery', trigger: 'inactivity_7days', isActive: true,
        nodes: [fNode('t1','trigger','Inactive 7 Days','',250,50), fNode('t2','message','Cart Reminder','Hey {customer_name}! 🛒\n\nYou left something in your cart!\n\nComplete your order and use *TECH500* for ₹500 off on orders above ₹5,000.\n\n_Offer valid for 24 hours only!_',250,200), fNode('t3','button_message','Quick Actions','',250,370,{ buttons:[{id:'shop',title:'🛍️ Shop Now'},{id:'support',title:'💬 Need Help?'}] }), fNode('t4','end','End','',250,550)],
        edges: [fEdge('e1','t1','t2'), fEdge('e2','t2','t3','#f59e0b'), fEdge('e3','t3','t4','#6b7280')],
      },
    ]});
  }
  console.log('  ✓ Keywords + Flows');
  console.log('  ✓ TechZone complete — techzone@chatflow.demo / techzone123\n');

  // ════════════════════════════════════════════════════════════════════════════
  // BUSINESS 2 — STYLEHUB FASHION (Growth)
  // ════════════════════════════════════════════════════════════════════════════
  console.log('\n── Business 2: StyleHub Fashion (Growth) ──');

  const style = await prisma.business.upsert({
    where: { email: 'stylehub@chatflow.demo' }, update: { planId: growthPlan.id },
    create: {
      name: 'StyleHub Fashion', email: 'stylehub@chatflow.demo', phone: '919876543220',
      businessType: 'ecommerce', address: 'No. 8, Commercial Street, Bangalore - 560001',
      gstNumber: '29AADCS5678A1Z3', planId: growthPlan.id,
      lowStockThreshold: 3, deliveryCharge: 49, freeDeliveryAbove: 799,
      returnPolicyDays: 15, exchangePolicyDays: 15, taxRate: 5, currencySymbol: '₹',
      catalogEnabled: true, reviewsEnabled: true, loyaltyEnabled: true,
      loyaltyPointsRate: 0.5, loyaltyRedeemRate: 100,
      waWebhookToken: 'Automation_2026',
    },
  });
  const sHash = await bcrypt.hash('stylehub123', 12);
  await prisma.user.upsert({ where: { email_businessId: { email: 'stylehub@chatflow.demo', businessId: style.id } }, update: {}, create: { businessId: style.id, name: 'Meera Patel', email: 'stylehub@chatflow.demo', password: sHash, role: 'owner', lastLogin: new Date() }});
  const ssHash = await bcrypt.hash('staff123', 12);
  await prisma.user.upsert({ where: { email_businessId: { email: 'staff@stylehub.demo', businessId: style.id } }, update: {}, create: { businessId: style.id, name: 'Kavitha S', email: 'staff@stylehub.demo', password: ssHash, role: 'staff', permissions: ['orders','customers','products'], lastLogin: ago(1) }});
  await upsertSub(style.id, growthPlan.id, 'active', mos(1));

  // Catalog
  let styleCatalog = await prisma.catalog.findFirst({ where: { businessId: style.id } });
  if (!styleCatalog) styleCatalog = await prisma.catalog.create({ data: { businessId: style.id, name: 'StyleHub Summer Collection 2026', description: 'Latest trending fashion for men and women', isActive: true, isPublic: true }});

  // Product Types
  let womenPT = await prisma.productType.findFirst({ where: { businessId: style.id, name: 'Women\'s Wear' }});
  if (!womenPT) womenPT = await prisma.productType.create({ data: { businessId: style.id, name: 'Women\'s Wear', icon: '👗', sortOrder: 1, attributes: [
    { name: 'material', type: 'text', required: true },
    { name: 'fit', type: 'select', required: true, options: ['Regular','Slim','Relaxed','Oversized'] },
    { name: 'care', type: 'text', required: false },
  ]}});
  let menPT = await prisma.productType.findFirst({ where: { businessId: style.id, name: 'Men\'s Wear' }});
  if (!menPT) menPT = await prisma.productType.create({ data: { businessId: style.id, name: 'Men\'s Wear', icon: '👕', sortOrder: 2, attributes: [
    { name: 'material', type: 'text', required: true },
    { name: 'fit', type: 'select', required: true, options: ['Regular','Slim','Relaxed'] },
    { name: 'care', type: 'text', required: false },
  ]}});
  let accessoryPT = await prisma.productType.findFirst({ where: { businessId: style.id, name: 'Accessories' }});
  if (!accessoryPT) accessoryPT = await prisma.productType.create({ data: { businessId: style.id, name: 'Accessories', icon: '👜', sortOrder: 3, attributes: [
    { name: 'material', type: 'text', required: true },
    { name: 'dimensions', type: 'text', required: false },
  ]}});

  const styleProdsData = [
    { pt: womenPT.id, name: 'Floral Wrap Dress', price: 1299, comparePrice: 1999, costPrice: 600, sku: 'SHW-FWD-001', stock: 45, desc: 'Elegant floral wrap dress perfect for casual outings and parties', shortDesc: 'Floral Wrap Dress — Elegant & Versatile', tags: ['dress','floral','party'], isFeatured: true, attrs: { material: '100% Viscose', fit: 'Regular', care: 'Hand wash cold' }, variants: [{ size:'XS', color:'Rose Pink', stock:5, price:1299 },{ size:'S', color:'Rose Pink', stock:8, price:1299 },{ size:'M', color:'Rose Pink', stock:10, price:1299 },{ size:'L', color:'Rose Pink', stock:8, price:1299 },{ size:'XL', color:'Rose Pink', stock:6, price:1299 },{ size:'S', color:'Navy Blue', stock:4, price:1299 },{ size:'M', color:'Navy Blue', stock:4, price:1299 }] },
    { pt: womenPT.id, name: 'Crop Top + Palazzo Set', price: 899, comparePrice: 1299, costPrice: 400, sku: 'SHW-CPS-001', stock: 60, desc: 'Trendy crop top with wide-leg palazzo set, perfect for summer', shortDesc: 'Crop Top & Palazzo Set — Summer Staple', tags: ['set','summer','trendy'], isFeatured: true, attrs: { material: 'Rayon blend', fit: 'Regular', care: 'Machine wash' }, variants: [{ size:'S', color:'Mint Green', stock:12, price:899 },{ size:'M', color:'Mint Green', stock:15, price:899 },{ size:'L', color:'Mint Green', stock:12, price:899 },{ size:'S', color:'Peach', stock:10, price:899 },{ size:'M', color:'Peach', stock:11, price:899 }] },
    { pt: womenPT.id, name: 'Embroidered Kurta', price: 1599, comparePrice: 2199, costPrice: 750, sku: 'SHW-EK-001', stock: 35, desc: 'Hand-embroidered kurta with intricate mirror work, festive wear', shortDesc: 'Embroidered Kurta — Mirror Work · Festive', tags: ['kurta','ethnic','festive'], isFeatured: false, attrs: { material: 'Cotton blend', fit: 'Regular', care: 'Dry clean preferred' }, variants: [{ size:'S', color:'Royal Blue', stock:8, price:1599 },{ size:'M', color:'Royal Blue', stock:10, price:1599 },{ size:'L', color:'Royal Blue', stock:8, price:1599 },{ size:'M', color:'Maroon', stock:5, price:1599 },{ size:'L', color:'Maroon', stock:4, price:1599 }] },
    { pt: menPT.id, name: 'Classic Oxford Shirt', price: 799, comparePrice: 1199, costPrice: 350, sku: 'SHM-COS-001', stock: 80, desc: 'Premium cotton Oxford button-down shirt, perfect for office and casual', shortDesc: 'Oxford Shirt — Premium Cotton · Formal', tags: ['shirt','formal','office'], isFeatured: true, attrs: { material: '100% Cotton', fit: 'Slim', care: 'Machine wash' }, variants: [{ size:'S', color:'White', stock:15, price:799 },{ size:'M', color:'White', stock:20, price:799 },{ size:'L', color:'White', stock:18, price:799 },{ size:'XL', color:'White', stock:12, price:799 },{ size:'M', color:'Light Blue', stock:8, price:799 },{ size:'L', color:'Light Blue', stock:7, price:799 }] },
    { pt: menPT.id, name: 'Slim Fit Chinos', price: 1299, comparePrice: 1799, costPrice: 580, sku: 'SHM-SFC-001', stock: 55, desc: 'Slim-fit stretch chinos, comfortable for all-day wear', shortDesc: 'Slim Chinos — Stretch · All-Day Comfort', tags: ['chinos','pants','casual'], isFeatured: false, attrs: { material: '97% Cotton 3% Spandex', fit: 'Slim', care: 'Machine wash cold' }, variants: [{ size:'28', color:'Khaki', stock:10, price:1299 },{ size:'30', color:'Khaki', stock:15, price:1299 },{ size:'32', color:'Khaki', stock:12, price:1299 },{ size:'34', color:'Khaki', stock:8, price:1299 },{ size:'30', color:'Navy', stock:5, price:1299 },{ size:'32', color:'Navy', stock:5, price:1299 }] },
    { pt: menPT.id, name: 'Oversized Graphic Tee', price: 499, comparePrice: 699, costPrice: 200, sku: 'SHM-OGT-001', stock: 100, desc: 'Trendy oversized graphic tee, 100% cotton, streetwear style', shortDesc: 'Oversized Graphic Tee — Streetwear', tags: ['tshirt','oversized','casual','streetwear'], isFeatured: true, attrs: { material: '100% Cotton', fit: 'Oversized', care: 'Machine wash' }, variants: [{ size:'S', color:'Black', stock:20, price:499 },{ size:'M', color:'Black', stock:25, price:499 },{ size:'L', color:'Black', stock:20, price:499 },{ size:'XL', color:'Black', stock:15, price:499 },{ size:'M', color:'White', stock:10, price:499 },{ size:'L', color:'White', stock:10, price:499 }] },
    { pt: accessoryPT.id, name: 'Vegan Leather Tote Bag', price: 1499, comparePrice: 2199, costPrice: 650, sku: 'SHA-VLT-001', stock: 30, desc: 'Spacious vegan leather tote bag, perfect for work and weekend', shortDesc: 'Vegan Leather Tote — Spacious · Stylish', tags: ['bag','tote','vegan'], isFeatured: true, attrs: { material: 'Faux leather', dimensions: '40x35x12 cm' }, variants: [{ color:'Black', stock:12, price:1499 },{ color:'Tan Brown', stock:10, price:1499 },{ color:'Caramel', stock:8, price:1499 }] },
    { pt: accessoryPT.id, name: 'Handcrafted Jute Sling', price: 699, comparePrice: 999, costPrice: 280, sku: 'SHA-HJS-001', stock: 40, desc: 'Handcrafted boho jute sling bag with crochet details', shortDesc: 'Jute Sling Bag — Boho · Handcrafted', tags: ['bag','jute','boho','handmade'], isFeatured: false, attrs: { material: 'Natural Jute', dimensions: '22x26x8 cm' }, variants: [{ color:'Natural', stock:20, price:699 },{ color:'Brown', stock:20, price:699 }] },
  ];
  const styleProds = [];
  for (const p of styleProdsData) {
    const ex = await prisma.product.findFirst({ where: { businessId: style.id, sku: p.sku }});
    if (!ex) {
      const prod = await prisma.product.create({ data: { businessId: style.id, productTypeId: p.pt, catalogId: styleCatalog.id, name: p.name, description: p.desc, shortDesc: p.shortDesc, price: p.price, comparePrice: p.comparePrice, costPrice: p.costPrice, sku: p.sku, stock: p.stock, isActive: true, isFeatured: p.isFeatured, attributes: p.attrs, variants: p.variants, tags: p.tags, returnable: true, exchangeable: true, avgRating: (3.8 + Math.random() * 1.2).toFixed(1) * 1, totalReviews: Math.floor(Math.random() * 80) + 10 }});
      styleProds.push(prod);
    } else styleProds.push(ex);
  }
  console.log(`  ✓ ${styleProds.length} products`);

  // Bundles
  const bundleCount = await prisma.productBundle.count({ where: { businessId: style.id } });
  if (bundleCount === 0) {
    const bundle1 = await prisma.productBundle.create({ data: { businessId: style.id, name: 'Summer Look Bundle', description: 'Complete summer outfit: Crop Top Set + Tote Bag + Graphic Tee', price: 1799, comparePrice: 2697, stock: 20, isActive: true } });
    await prisma.productBundleItem.createMany({ data: [
      { bundleId: bundle1.id, productId: styleProds[1].id, quantity: 1 },
      { bundleId: bundle1.id, productId: styleProds[5].id, quantity: 1 },
      { bundleId: bundle1.id, productId: styleProds[6].id, quantity: 1 },
    ]});
    const bundle2 = await prisma.productBundle.create({ data: { businessId: style.id, name: 'Work Wardrobe Pack', description: 'Office-ready: Oxford Shirt + Slim Chinos', price: 1799, comparePrice: 2098, stock: 15, isActive: true }});
    await prisma.productBundleItem.createMany({ data: [
      { bundleId: bundle2.id, productId: styleProds[3].id, quantity: 1 },
      { bundleId: bundle2.id, productId: styleProds[4].id, quantity: 1 },
    ]});
  }
  console.log('  ✓ Bundles');

  // Coupons
  const couponCountS = await prisma.coupon.count({ where: { businessId: style.id } });
  if (couponCountS === 0) {
    await prisma.coupon.createMany({ data: [
      { businessId: style.id, code: 'STYLE10', type: 'percentage', value: 10, minOrderAmount: 399, maxDiscount: 300, usageLimit: null, perCustomerLimit: 1, validTill: from(365), isActive: true },
      { businessId: style.id, code: 'FREESHIP', type: 'free_shipping', value: 0, minOrderAmount: 0, usageLimit: null, perCustomerLimit: 5, validTill: from(90), isActive: true },
      { businessId: style.id, code: 'SUMMER20', type: 'percentage', value: 20, minOrderAmount: 799, maxDiscount: 500, usageLimit: 200, perCustomerLimit: 1, validTill: from(45), isActive: true },
      { businessId: style.id, code: 'FLAT200', type: 'fixed', value: 200, minOrderAmount: 999, usageLimit: 100, perCustomerLimit: 1, validTill: from(30), isActive: true },
    ]});
  }

  // Customers
  const sC1 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876541001', businessId: style.id } }, update: {}, create: { businessId: style.id, phone: '919876541001', name: 'Anjali Singh', email: 'anjali@example.com', address: 'Indiranagar, Bangalore', city: 'Bangalore', pincode: '560038', isNew: false, totalOrders: 8, totalSpent: 12800, lastOrderAt: ago(5), tags: ['vip','fashion-lover','loyal'], segment: 'vip', loyaltyPoints: 320, notes: 'Prefers size M, loves floral prints', conversationState: {} }});
  const sC2 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876541002', businessId: style.id } }, update: {}, create: { businessId: style.id, phone: '919876541002', name: 'Rohan Gupta', city: 'Bangalore', pincode: '560001', isNew: false, totalOrders: 4, totalSpent: 5600, lastOrderAt: ago(12), tags: ['regular'], segment: 'active', loyaltyPoints: 140, conversationState: {} }});
  const sC3 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876541003', businessId: style.id } }, update: {}, create: { businessId: style.id, phone: '919876541003', name: 'Priya Kapoor', city: 'Mumbai', isNew: false, totalOrders: 2, totalSpent: 3200, lastOrderAt: ago(30), segment: 'active', loyaltyPoints: 80, conversationState: {} }});
  const sC4 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876541004', businessId: style.id } }, update: {}, create: { businessId: style.id, phone: '919876541004', name: 'Nisha Rao', city: 'Hyderabad', isNew: true, totalOrders: 0, totalSpent: 0, segment: 'new', loyaltyPoints: 0, conversationState: {} }});
  const sC5 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876541005', businessId: style.id } }, update: {}, create: { businessId: style.id, phone: '919876541005', name: 'Vijay Krishnan', city: 'Chennai', isNew: false, totalOrders: 5, totalSpent: 6500, lastOrderAt: ago(8), tags: ['regular'], segment: 'active', loyaltyPoints: 195, conversationState: {} }});
  console.log('  ✓ 5 customers');

  // Orders with return and exchange scenarios
  const styleOrdersData = [
    { num:'ORD-STY-001', cust:sC1, idxs:[[0,1,'M','Rose Pink'],[1,1,'M','Mint Green']], status:'delivered', pay:'paid', meth:'online', created:ago(25), dc:0 },
    { num:'ORD-STY-002', cust:sC1, idxs:[[3,2,'M','White']], status:'delivered', pay:'paid', meth:'cod', created:ago(18), dc:0 },
    { num:'ORD-STY-003', cust:sC2, idxs:[[4,1,'32','Khaki'],[5,2,'L','Black']], status:'delivered', pay:'paid', meth:'online', created:ago(15), dc:0 },
    { num:'ORD-STY-004', cust:sC3, idxs:[[2,1,'M','Royal Blue']], status:'delivered', pay:'paid', meth:'cod', created:ago(28), dc:0, returnStatus:'requested', returnReason:'Size issue — ordered M, need L' },
    { num:'ORD-STY-005', cust:sC5, idxs:[[0,1,'L','Rose Pink'],[6,1,null,'Black']], status:'delivered', pay:'paid', meth:'online', created:ago(10), dc:0 },
    { num:'ORD-STY-006', cust:sC1, idxs:[[1,1,'L','Peach'],[7,1,null,'Natural']], status:'shipped', pay:'paid', meth:'online', created:ago(3), dc:0 },
    { num:'ORD-STY-007', cust:sC2, idxs:[[3,1,'L','White'],[4,1,'30','Khaki']], status:'processing', pay:'paid', meth:'online', created:ago(1), dc:0 },
    { num:'ORD-STY-008', cust:sC4, idxs:[[5,1,'M','Black']], status:'pending', pay:'pending', meth:'cod', created:new Date(), dc:49 },
    { num:'ORD-STY-009', cust:sC5, idxs:[[2,1,'M','Maroon']], status:'delivered', pay:'paid', meth:'online', created:ago(20), dc:0, exchangeStatus:'approved', exchangeReason:'Color mismatch' },
    { num:'ORD-STY-010', cust:sC3, idxs:[[0,1,'S','Navy Blue'],[1,1,'S','Peach']], status:'confirmed', pay:'pending', meth:'cod', created:ago(1), dc:49 },
  ];
  for (const o of styleOrdersData) {
    const ex = await prisma.order.findFirst({ where: { orderNumber: o.num } });
    if (!ex) {
      const items = o.idxs.map(([i,q,sz,cl]) => ({ productId: styleProds[i].id, name: styleProds[i].name, price: styleProds[i].price, quantity: q, size: sz, color: cl }));
      const sub = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const tax = Math.round(sub * 0.05);
      const total = sub + tax + o.dc;
      await prisma.order.create({ data: { businessId: style.id, customerId: o.cust.id, orderNumber: o.num, status: o.status, paymentStatus: o.pay, paymentMethod: o.meth, subtotal: sub, tax, taxRate: 5, deliveryCharge: o.dc, total, returnStatus: o.returnStatus || null, returnReason: o.returnReason || null, exchangeStatus: o.exchangeStatus || null, exchangeReason: o.exchangeReason || null, deliveryName: o.cust.name, deliveryPhone: o.cust.phone, deliveryAddress: o.cust.address || o.cust.city, createdAt: o.created, updatedAt: o.created, items: { create: items } }});
    }
  }
  console.log(`  ✓ ${styleOrdersData.length} orders (incl. return + exchange)`);

  // Reviews
  const reviewCountS = await prisma.review.count({ where: { businessId: style.id } });
  if (reviewCountS === 0) {
    await prisma.review.createMany({ data: [
      { businessId: style.id, productId: styleProds[0].id, customerId: sC1.id, rating: 5, title: 'Love this dress!', comment: 'The floral wrap dress is gorgeous! Fits perfectly and the material is so soft. Got many compliments.', isVerified: true, isPublished: true },
      { businessId: style.id, productId: styleProds[1].id, customerId: sC1.id, rating: 4, title: 'Great summer set', comment: 'Cute crop top and palazzo combo. The mint green color is exactly as shown. Runs slightly large.', isVerified: true, isPublished: true, ownerReply: 'Thank you Anjali! Glad you love it 💚' },
      { businessId: style.id, productId: styleProds[3].id, customerId: sC2.id, rating: 5, title: 'Premium quality shirt', comment: 'The Oxford shirt quality is excellent. Slim fit is perfect. Wearing it to office everyday.', isVerified: true, isPublished: true },
      { businessId: style.id, productId: styleProds[5].id, customerId: sC2.id, rating: 4, title: 'Nice tee', comment: 'Oversized fit is great, soft material. Graphic print looks good after washing too.', isVerified: true, isPublished: true },
      { businessId: style.id, productId: styleProds[6].id, customerId: sC5.id, rating: 5, title: 'Quality bag!', comment: 'The vegan leather tote is spacious and looks premium. Holds all my stuff easily.', isVerified: true, isPublished: true },
      { businessId: style.id, productId: styleProds[2].id, customerId: sC3.id, rating: 3, title: 'Size runs small', comment: 'Kurta is beautiful but the size runs small. Ordered M, could have gone with L. Exchange process was smooth.', isVerified: true, isPublished: true, ownerReply: 'Thanks for the feedback! We\'ve updated our size guide. Hope the exchange went well!' },
    ]});
  }

  // Bulk enquiries
  const beCountS = await prisma.bulkEnquiry.count({ where: { businessId: style.id } });
  if (beCountS === 0) {
    await prisma.bulkEnquiry.createMany({ data: [
      { businessId: style.id, customerId: sC1.id, name: 'Anjali Singh', phone: '919876541001', company: 'Boutique Bella', items: [{ productName: 'Floral Wrap Dress', quantity: 20, unit: 'pcs', notes: 'Mix of sizes S-L' },{ productName: 'Crop Top + Palazzo Set', quantity: 20, unit: 'pcs', notes: 'Mix of colors' }], message: 'We run a boutique. Interested in bulk purchase for resale. Please share wholesale price.', status: 'converted', quotedAmount: 38000, source: 'whatsapp', createdAt: ago(15) },
      { businessId: style.id, name: 'Ramesh Textiles', phone: '919876599002', company: 'Ramesh Textiles', items: [{ productName: 'Embroidered Kurta', quantity: 50, unit: 'pcs', notes: 'For wedding season gift distribution' }], message: 'Need 50 embroidered kurtas for a corporate wedding gift. Can you do customization?', status: 'quoted', quotedAmount: 65000, source: 'manual', createdAt: ago(5) },
      { businessId: style.id, name: 'Priya Textile Hub', phone: '919876599003', items: [{ productName: 'Oxford Shirt', quantity: 30, unit: 'pcs', notes: '' },{ productName: 'Slim Chinos', quantity: 30, unit: 'pcs', notes: '' }], message: 'Corporate uniform requirement for 30 employees', status: 'pending', source: 'whatsapp', createdAt: ago(1) },
    ]});
  }
  console.log('  ✓ Reviews + Bulk Enquiries');

  // Loyalty Transactions
  const ltCountS = await prisma.loyaltyTransaction.count({ where: { businessId: style.id } });
  if (ltCountS === 0) {
    await prisma.loyaltyTransaction.createMany({ data: [
      { businessId: style.id, customerId: sC1.id, type: 'earn', points: 100, balance: 100, reference: 'ORD-STY-001', note: 'Order reward' },
      { businessId: style.id, customerId: sC1.id, type: 'earn', points: 80, balance: 180, reference: 'ORD-STY-002', note: 'Order reward' },
      { businessId: style.id, customerId: sC1.id, type: 'earn', points: 140, balance: 320, reference: 'ORD-STY-005', note: 'Order reward' },
      { businessId: style.id, customerId: sC2.id, type: 'earn', points: 80, balance: 80, reference: 'ORD-STY-003', note: 'Order reward' },
      { businessId: style.id, customerId: sC2.id, type: 'earn', points: 60, balance: 140, reference: 'ORD-STY-007', note: 'Order reward' },
      { businessId: style.id, customerId: sC5.id, type: 'earn', points: 130, balance: 130, reference: 'ORD-STY-005', note: 'Order reward' },
      { businessId: style.id, customerId: sC5.id, type: 'earn', points: 65, balance: 195, reference: 'ORD-STY-009', note: 'Order reward' },
    ]});
  }

  // Keywords
  const styleKws = [
    { keyword: 'size', matchType: 'contains', response: '📏 *Size Guide — StyleHub*\n\n*Women\'s:*\nXS → Bust 32", Waist 26"\nS → Bust 34", Waist 28"\nM → Bust 36", Waist 30"\nL → Bust 38", Waist 32"\nXL → Bust 40", Waist 34"\n\n*Men\'s Shirts:*\nS → Chest 36"\nM → Chest 38"\nL → Chest 40"\nXL → Chest 42"\n\nFor help, type *support*.' },
    { keyword: 'offer', matchType: 'contains', response: '🎉 *StyleHub Offers*\n\n🏷️ STYLE10 — 10% off on first order\n🏷️ SUMMER20 — 20% off sitewide\n🏷️ FLAT200 — ₹200 off on ₹999+\n🏷️ FREESHIP — Free delivery on any order\n\n🌟 Earn loyalty points on every order!\nType *menu* to shop.' },
    { keyword: 'return', matchType: 'contains', response: '🔄 *Return & Exchange Policy*\n\n📅 15 days return window from delivery\n👗 Item must have original tags attached\n💳 Refund in 5-7 business days\n🔁 Free exchange for size issues\n\nInitiate via: Type *menu* → Return/Exchange' },
    { keyword: 'delivery', matchType: 'contains', response: '🚚 *Delivery Info*\n\n✅ Free delivery above ₹799\n📦 ₹49 below ₹799\n⏰ Bangalore: 1-2 days | India: 4-6 days\n📦 Shipped via Delhivery/XpressBees\n\nType *menu* to order!' },
    { keyword: 'loyalty', matchType: 'contains', response: '⭐ *Loyalty Program — StylePoints*\n\n✅ Earn 0.5 points per ₹1 spent\n💎 100 points = ₹1 discount\n🎁 Birthday bonus: 200 extra points!\n\nType *menu* to check your points!' },
    { keyword: 'catalog', matchType: 'contains', response: '📖 Browse our Summer 2026 Collection:\n🔗 {catalog_link}\n\nType *menu* to order!' },
  ];
  for (const kw of styleKws) { const ex = await prisma.keyword.findFirst({ where: { businessId: style.id, keyword: kw.keyword } }); if (!ex) await prisma.keyword.create({ data: { businessId: style.id, ...kw } }); }

  // Abandoned Carts
  const acCountS = await prisma.abandonedCart.count({ where: { businessId: style.id } });
  if (acCountS === 0) {
    await prisma.abandonedCart.createMany({ data: [
      { businessId: style.id, customerId: sC4.id, items: [{ productId: styleProds[0].id, name: 'Floral Wrap Dress', price: 1299, quantity: 1, size: 'M', color: 'Rose Pink' }], subtotal: 1299, createdAt: ago(2) },
      { businessId: style.id, customerId: sC3.id, items: [{ productId: styleProds[1].id, name: 'Crop Top + Palazzo Set', price: 899, quantity: 1 },{ productId: styleProds[7].id, name: 'Jute Sling', price: 699, quantity: 1 }], subtotal: 1598, createdAt: ago(1) },
    ]});
  }

  // Stock logs
  const slCountS = await prisma.stockLog.count({ where: { businessId: style.id } });
  if (slCountS === 0) {
    const sLogs = styleProds.map(p => ({ businessId: style.id, productId: p.id, type: 'manual_adjust', quantity: p.stock, reference: 'Initial stock', createdAt: ago(60) }));
    await prisma.stockLog.createMany({ data: sLogs });
  }

  // Order status logs
  const oslCountS = await prisma.orderStatusLog.count({ where: { order: { businessId: style.id } } });
  if (oslCountS === 0) {
    const sOrders = await prisma.order.findMany({ where: { businessId: style.id }, orderBy: { createdAt: 'asc' } });
    const logs = [];
    for (const o of sOrders) {
      logs.push({ orderId: o.id, fromStatus: null, toStatus: 'pending', createdAt: o.createdAt });
      if (['confirmed','processing','shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'pending', toStatus: 'confirmed', createdAt: new Date(o.createdAt.getTime() + 3600000) });
      if (['processing','shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'confirmed', toStatus: 'processing', createdAt: new Date(o.createdAt.getTime() + 7200000) });
      if (['shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'processing', toStatus: 'shipped', createdAt: new Date(o.createdAt.getTime() + 86400000) });
      if (o.status === 'delivered') logs.push({ orderId: o.id, fromStatus: 'shipped', toStatus: 'delivered', createdAt: new Date(o.createdAt.getTime() + 259200000) });
    }
    await prisma.orderStatusLog.createMany({ data: logs });
  }

  // Flows
  const flowCountS = await prisma.flow.count({ where: { businessId: style.id } });
  if (flowCountS === 0) {
    await prisma.flow.createMany({ data: [
      {
        businessId: style.id, name: 'Welcome + Size Guide', trigger: 'new_customer', isActive: true,
        nodes: [fNode('n1','trigger','New Customer','',250,50), fNode('n2','message','Welcome to StyleHub','Hi {customer_name}! 👗 Welcome to *StyleHub Fashion*!\n\nWe have the latest trending styles for men & women.\n\n🎁 Use code *STYLE10* for 10% off your first order!',250,200), fNode('n3','list_message','Explore Collections','',250,380,{ header:'What are you looking for?', body:'Select a collection to browse', footer:'', buttonText:'Browse', sections:[{ title:'Collections', rows:[{id:'women',title:"👗 Women's Wear",description:'Dresses, kurtas, sets & more'},{id:'men',title:"👕 Men's Wear",description:'Shirts, chinos, tees & more'},{id:'accessories',title:'👜 Accessories',description:'Bags, jewelry & more'}]}] }), fNode('n4','end','End','',250,600)],
        edges: [fEdge('e1','n1','n2'), fEdge('e2','n2','n3','#f59e0b'), fEdge('e3','n3','n4','#6b7280')],
      },
      {
        businessId: style.id, name: 'Review + Loyalty Points', trigger: 'order_delivered', isActive: true,
        nodes: [fNode('r1','trigger','Order Delivered','',250,50), fNode('r2','delay','Wait 48 Hours','Wait 48 hours',250,200), fNode('r3','button_message','How was your order?','Hi {customer_name}! 🎉 Your StyleHub order has arrived!\n\nShare your experience & earn *50 bonus loyalty points*!',250,350,{ buttons:[{id:'loved_it',title:'😍 Loved it!'},{id:'good',title:'👍 It was good'},{id:'issue',title:'😕 Had an issue'}], header:'Rate your order' }), fNode('r4','action','Award Bonus Points','Award loyalty points: 50 bonus for review',250,540), fNode('r5','message','Points Awarded','🌟 You\'ve earned *50 bonus StylePoints* for your review!\n\nCurrent balance: Check in *My Account*\nRedeem: 100 points = ₹1 off your next order!',250,720), fNode('r6','end','End','',250,900)],
        edges: [fEdge('e1','r1','r2'), fEdge('e2','r2','r3','#f59e0b'), fEdge('e3','r3','r4','#10b981'), fEdge('e4','r4','r5','#8b5cf6'), fEdge('e5','r5','r6','#6b7280')],
      },
      {
        businessId: style.id, name: 'Size Exchange Flow', trigger: 'order_delivered', isActive: true,
        nodes: [fNode('x1','trigger','Order Delivered','',250,50), fNode('x2','delay','Wait 5 Days','Wait 5 days — check satisfaction',250,200), fNode('x3','button_message','Need Exchange?','Hi {customer_name}, we want to make sure your order fits perfectly!\n\nIf anything needs changing, we\'re here to help.',250,350,{ buttons:[{id:'perfect',title:'✅ Fits perfectly!'},{id:'exchange',title:'🔁 Need exchange'},{id:'return',title:'🔄 Want to return'}] }), fNode('x4','message','Start Exchange','Great! To exchange, reply with:\n1. Your order number\n2. Current size\n3. Desired size\n\nWe\'ll arrange FREE pickup & delivery!',250,540), fNode('x5','end','End','',250,720)],
        edges: [fEdge('e1','x1','x2'), fEdge('e2','x2','x3','#f59e0b'), fEdge('e3','x3','x4','#3b82f6','Exchange'), fEdge('e4','x4','x5','#6b7280')],
      },
    ]});
  }
  console.log('  ✓ StyleHub complete — stylehub@chatflow.demo / stylehub123\n');

  // ════════════════════════════════════════════════════════════════════════════
  // BUSINESS 3 — HOMENEST LIVING (Pro)
  // ════════════════════════════════════════════════════════════════════════════
  console.log('\n── Business 3: HomeNest Living (Pro) ──');

  const home = await prisma.business.upsert({
    where: { email: 'homenest@chatflow.demo' }, update: { planId: proPlan.id },
    create: {
      name: 'HomeNest Living', email: 'homenest@chatflow.demo', phone: '919876543230',
      businessType: 'ecommerce', address: 'Unit 15, Whitefield, Bangalore - 560066',
      gstNumber: '29AADCH9012A1Z1', planId: proPlan.id,
      lowStockThreshold: 5, deliveryCharge: 79, freeDeliveryAbove: 1299,
      returnPolicyDays: 10, exchangePolicyDays: 10, taxRate: 12, currencySymbol: '₹',
      catalogEnabled: true, reviewsEnabled: true, loyaltyEnabled: true,
      loyaltyPointsRate: 1, loyaltyRedeemRate: 50,
      waWebhookToken: 'Automation_2026',
    },
  });
  const hHash = await bcrypt.hash('homenest123', 12);
  await prisma.user.upsert({ where: { email_businessId: { email: 'homenest@chatflow.demo', businessId: home.id } }, update: {}, create: { businessId: home.id, name: 'Divya Sharma', email: 'homenest@chatflow.demo', password: hHash, role: 'owner', lastLogin: new Date() }});
  const hsHash = await bcrypt.hash('staff123', 12);
  await prisma.user.upsert({ where: { email_businessId: { email: 'hstaff@homenest.demo', businessId: home.id } }, update: {}, create: { businessId: home.id, name: 'Suresh M', email: 'hstaff@homenest.demo', password: hsHash, role: 'staff', permissions: ['orders','customers','products'], lastLogin: ago(2) }});
  await upsertSub(home.id, proPlan.id, 'active', mos(1));

  // Catalog
  let homeCatalog = await prisma.catalog.findFirst({ where: { businessId: home.id } });
  if (!homeCatalog) homeCatalog = await prisma.catalog.create({ data: { businessId: home.id, name: 'HomeNest Living Catalog 2026', description: 'Transform your home with our curated collection of furniture, decor & kitchen essentials', isActive: true, isPublic: true }});

  // Product Types
  let kitchenPT = await prisma.productType.findFirst({ where: { businessId: home.id, name: 'Kitchen & Dining' }});
  if (!kitchenPT) kitchenPT = await prisma.productType.create({ data: { businessId: home.id, name: 'Kitchen & Dining', icon: '🍳', sortOrder: 1, attributes: [
    { name: 'material', type: 'text', required: true },
    { name: 'capacity', type: 'text', required: false },
    { name: 'dimensions', type: 'text', required: false },
    { name: 'warranty', type: 'text', required: false },
  ]}});
  let decorPT = await prisma.productType.findFirst({ where: { businessId: home.id, name: 'Home Decor' }});
  if (!decorPT) decorPT = await prisma.productType.create({ data: { businessId: home.id, name: 'Home Decor', icon: '🏺', sortOrder: 2, attributes: [
    { name: 'material', type: 'text', required: true },
    { name: 'dimensions', type: 'text', required: false },
    { name: 'style', type: 'text', required: false },
  ]}});
  let bedPT = await prisma.productType.findFirst({ where: { businessId: home.id, name: 'Bedding & Bath' }});
  if (!bedPT) bedPT = await prisma.productType.create({ data: { businessId: home.id, name: 'Bedding & Bath', icon: '🛏️', sortOrder: 3, attributes: [
    { name: 'material', type: 'text', required: true },
    { name: 'thread_count', type: 'text', required: false },
    { name: 'size', type: 'text', required: false },
    { name: 'care', type: 'text', required: false },
  ]}});

  const homeProdsData = [
    { pt: kitchenPT.id, name: 'Cast Iron Dutch Oven 5L', price: 3299, comparePrice: 4999, costPrice: 1800, sku: 'HNK-CIDO-5L', stock: 25, desc: 'Pre-seasoned cast iron Dutch oven, perfect for slow cooking, braising and baking. Oven-safe up to 260°C', shortDesc: 'Cast Iron Dutch Oven — 5L · Pre-seasoned · Oven-safe', tags: ['cast-iron','cookware','heavy-duty'], isFeatured: true, attrs: { material: 'Cast Iron', capacity: '5 Litres', dimensions: '28cm diameter', warranty: '10 years' }, variants: [{ color:'Black', stock:15, price:3299 },{ color:'Enameled Red', stock:10, price:3799 }] },
    { pt: kitchenPT.id, name: 'Stainless 5-Piece Cookware Set', price: 4499, comparePrice: 6999, costPrice: 2500, sku: 'HNK-SS5P-SET', stock: 20, desc: '5-piece tri-ply stainless steel cookware set — 2 saucepans, 2 frying pans, 1 stockpot with lids', shortDesc: 'SS Cookware Set — 5pc · Tri-Ply · Induction-ready', tags: ['cookware','stainless','induction','set'], isFeatured: true, attrs: { material: 'Tri-ply Stainless Steel', capacity: 'Set of 5', dimensions: '16cm, 18cm, 20cm, 24cm, 28cm', warranty: '5 years' }, variants: [] },
    { pt: kitchenPT.id, name: 'Bamboo Cutting Board Set', price: 1299, comparePrice: 1899, costPrice: 600, sku: 'HNK-BCB-SET', stock: 40, desc: 'Organic bamboo cutting board set of 3 — large, medium, small with juice groove', shortDesc: 'Bamboo Cutting Board Set of 3 — Eco-friendly', tags: ['bamboo','eco','kitchen'], isFeatured: false, attrs: { material: '100% Organic Bamboo', dimensions: '38x28cm, 28x20cm, 20x15cm', warranty: '2 years' }, variants: [] },
    { pt: kitchenPT.id, name: 'Morphy Richards Hand Blender', price: 1999, comparePrice: 2799, costPrice: 1200, sku: 'HNK-MR-HB800', stock: 30, desc: 'Morphy Richards 800W hand blender with 2-speed settings, stainless steel shaft', shortDesc: 'Morphy Richards 800W Hand Blender', tags: ['blender','kitchen-appliance','electric'], isFeatured: false, attrs: { material: 'ABS + Stainless', capacity: '800W', warranty: '2 years' }, variants: [] },
    { pt: decorPT.id, name: 'Macramé Wall Hanging', price: 1799, comparePrice: 2499, costPrice: 700, sku: 'HND-MWH-LG', stock: 15, desc: 'Handcrafted large macramé wall hanging with wooden rod, boho-chic décor', shortDesc: 'Macramé Wall Hanging — Handcrafted · Boho', tags: ['macrame','wall-decor','handmade','boho'], isFeatured: true, attrs: { material: 'Cotton rope + Pine wood', dimensions: '60cm × 90cm', style: 'Bohemian' }, variants: [{ color:'Natural White', stock:8, price:1799 },{ color:'Sage Green', stock:4, price:1899 },{ color:'Terracotta', stock:3, price:1899 }] },
    { pt: decorPT.id, name: 'Ceramic Vase Set (3pc)', price: 2199, comparePrice: 3299, costPrice: 900, sku: 'HND-CVS-3PC', stock: 18, desc: 'Artisanal ceramic vase set of 3 in graduating heights, matte finish, minimalist design', shortDesc: 'Ceramic Vase Set 3pc — Minimalist · Matte', tags: ['vase','ceramic','decor','minimalist'], isFeatured: true, attrs: { material: 'High-fired Ceramic', dimensions: '8cm, 15cm, 22cm height', style: 'Minimalist' }, variants: [{ color:'Off-White', stock:8, price:2199 },{ color:'Sage Green', stock:5, price:2199 },{ color:'Dusty Rose', stock:5, price:2199 }] },
    { pt: decorPT.id, name: 'Rattan Fruit Basket', price: 849, comparePrice: 1299, costPrice: 350, sku: 'HND-RFB-001', stock: 35, desc: 'Handwoven rattan fruit basket, natural material, adds warmth to kitchen counters', shortDesc: 'Rattan Fruit Basket — Natural · Handwoven', tags: ['rattan','basket','kitchen-decor'], isFeatured: false, attrs: { material: 'Natural Rattan', dimensions: '30cm × 15cm height', style: 'Natural/Rustic' }, variants: [] },
    { pt: bedPT.id, name: 'Egyptian Cotton Sheet Set', price: 3499, comparePrice: 4999, costPrice: 1800, sku: 'HNB-ECSS-KING', stock: 20, desc: '400 thread count Egyptian cotton bed sheet set — 1 fitted, 1 flat, 2 pillow covers, king size', shortDesc: 'Egyptian Cotton Sheets — 400TC · King Size', tags: ['bedding','cotton','luxury'], isFeatured: true, attrs: { material: '100% Egyptian Cotton', thread_count: '400 TC', size: 'King (78×80")', care: 'Machine wash cold' }, variants: [{ color:'Ivory White', stock:8, price:3499 },{ color:'Slate Grey', stock:6, price:3499 },{ color:'Dusty Rose', stock:6, price:3499 }] },
    { pt: bedPT.id, name: 'Memory Foam Pillow Set (2pc)', price: 1999, comparePrice: 2999, costPrice: 900, sku: 'HNB-MFP-2PC', stock: 30, desc: 'Contour memory foam pillows with cooling gel infusion, set of 2. Supports neck and spine.', shortDesc: 'Memory Foam Pillows — Cooling Gel · Set of 2', tags: ['pillow','memory-foam','sleep'], isFeatured: false, attrs: { material: 'Memory foam + Bamboo cover', thread_count: 'N/A', size: 'Standard 18"×26"', care: 'Spot clean cover' }, variants: [] },
    { pt: bedPT.id, name: 'Turkish Hammam Towel Set', price: 1299, comparePrice: 1999, costPrice: 550, sku: 'HNB-THT-4PC', stock: 35, desc: 'Set of 4 authentic Turkish hammam towels — 2 bath, 2 hand towels. Ultra-absorbent, quick-dry', shortDesc: 'Turkish Hammam Towel Set 4pc — Quick-dry', tags: ['towels','turkish','bathroom'], isFeatured: false, attrs: { material: '100% Turkish Cotton', thread_count: '500 GSM', size: 'Bath: 70×140cm, Hand: 50×90cm', care: 'Machine wash warm' }, variants: [{ color:'White', stock:12, price:1299 },{ color:'Grey', stock:12, price:1299 },{ color:'Navy', stock:11, price:1299 }] },
  ];
  const homeProds = [];
  for (const p of homeProdsData) {
    const ex = await prisma.product.findFirst({ where: { businessId: home.id, sku: p.sku }});
    if (!ex) {
      const prod = await prisma.product.create({ data: { businessId: home.id, productTypeId: p.pt, catalogId: homeCatalog.id, name: p.name, description: p.desc, shortDesc: p.shortDesc, price: p.price, comparePrice: p.comparePrice, costPrice: p.costPrice, sku: p.sku, stock: p.stock, isActive: true, isFeatured: p.isFeatured, attributes: p.attrs, variants: p.variants, tags: p.tags, returnable: true, exchangeable: true, avgRating: (4.0 + Math.random() * 1.0).toFixed(1) * 1, totalReviews: Math.floor(Math.random() * 60) + 8 }});
      homeProds.push(prod);
    } else homeProds.push(ex);
  }
  console.log(`  ✓ ${homeProds.length} products`);

  // Bundles
  const bundleCountH = await prisma.productBundle.count({ where: { businessId: home.id } });
  if (bundleCountH === 0) {
    const homeBundle1 = await prisma.productBundle.create({ data: { businessId: home.id, name: 'Bedroom Essentials Bundle', description: 'Complete bedroom refresh: Egyptian Cotton Sheets + Memory Foam Pillows + Hammam Towels', price: 5999, comparePrice: 6798, stock: 10, isActive: true }});
    await prisma.productBundleItem.createMany({ data: [
      { bundleId: homeBundle1.id, productId: homeProds[7].id, quantity: 1 },
      { bundleId: homeBundle1.id, productId: homeProds[8].id, quantity: 1 },
      { bundleId: homeBundle1.id, productId: homeProds[9].id, quantity: 1 },
    ]});
    const homeBundle2 = await prisma.productBundle.create({ data: { businessId: home.id, name: 'Kitchen Starter Pack', description: 'Cast Iron Dutch Oven + Bamboo Cutting Board Set + Hand Blender', price: 5999, comparePrice: 6597, stock: 12, isActive: true }});
    await prisma.productBundleItem.createMany({ data: [
      { bundleId: homeBundle2.id, productId: homeProds[0].id, quantity: 1 },
      { bundleId: homeBundle2.id, productId: homeProds[2].id, quantity: 1 },
      { bundleId: homeBundle2.id, productId: homeProds[3].id, quantity: 1 },
    ]});
  }
  console.log('  ✓ Bundles');

  // Coupons
  const couponCountH = await prisma.coupon.count({ where: { businessId: home.id } });
  if (couponCountH === 0) {
    await prisma.coupon.createMany({ data: [
      { businessId: home.id, code: 'HOME10', type: 'percentage', value: 10, minOrderAmount: 500, maxDiscount: 500, usageLimit: null, perCustomerLimit: 1, validTill: from(365), isActive: true },
      { businessId: home.id, code: 'KITCHEN20', type: 'percentage', value: 20, minOrderAmount: 2000, maxDiscount: 1000, usageLimit: 50, perCustomerLimit: 1, validTill: from(60), isActive: true },
      { businessId: home.id, code: 'FREESHIP', type: 'free_shipping', value: 0, minOrderAmount: 0, usageLimit: null, perCustomerLimit: 5, validTill: from(90), isActive: true },
      { businessId: home.id, code: 'BUNDLE500', type: 'fixed', value: 500, minOrderAmount: 3000, usageLimit: 30, perCustomerLimit: 1, validTill: from(45), isActive: true },
    ]});
  }

  // Customers
  const hC1 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876542001', businessId: home.id } }, update: {}, create: { businessId: home.id, phone: '919876542001', name: 'Sneha Kulkarni', email: 'sneha@example.com', address: 'JP Nagar, Bangalore', city: 'Bangalore', pincode: '560078', isNew: false, totalOrders: 7, totalSpent: 28500, lastOrderAt: ago(4), tags: ['vip','home-decor'], segment: 'vip', loyaltyPoints: 450, conversationState: {} }});
  const hC2 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876542002', businessId: home.id } }, update: {}, create: { businessId: home.id, phone: '919876542002', name: 'Arjun Reddy', city: 'Hyderabad', pincode: '500081', isNew: false, totalOrders: 3, totalSpent: 11000, lastOrderAt: ago(20), tags: ['kitchen-buyer'], segment: 'active', loyaltyPoints: 220, conversationState: {} }});
  const hC3 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876542003', businessId: home.id } }, update: {}, create: { businessId: home.id, phone: '919876542003', name: 'Pooja Mehta', city: 'Mumbai', isNew: false, totalOrders: 2, totalSpent: 8500, lastOrderAt: ago(35), segment: 'at_risk', loyaltyPoints: 85, conversationState: {} }});
  const hC4 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876542004', businessId: home.id } }, update: {}, create: { businessId: home.id, phone: '919876542004', name: 'Kiran Raj', city: 'Chennai', isNew: true, totalOrders: 0, totalSpent: 0, segment: 'new', loyaltyPoints: 0, conversationState: {} }});
  const hC5 = await prisma.customer.upsert({ where: { phone_businessId: { phone: '919876542005', businessId: home.id } }, update: {}, create: { businessId: home.id, phone: '919876542005', name: 'Lakshmi Nair', city: 'Bangalore', isNew: false, totalOrders: 4, totalSpent: 14200, lastOrderAt: ago(9), tags: ['bedding-lover'], segment: 'active', loyaltyPoints: 284, conversationState: {} }});
  console.log('  ✓ 5 customers');

  const homeOrdersData = [
    { num:'ORD-HN-001', cust:hC1, items:[{ p:homeProds[0], q:1 },{ p:homeProds[2], q:1 }], status:'delivered', pay:'paid', meth:'online', created:ago(35), dc:0 },
    { num:'ORD-HN-002', cust:hC1, items:[{ p:homeProds[4], q:1 },{ p:homeProds[5], q:1 }], status:'delivered', pay:'paid', meth:'online', created:ago(25), dc:0 },
    { num:'ORD-HN-003', cust:hC2, items:[{ p:homeProds[1], q:1 }], status:'delivered', pay:'paid', meth:'cod', created:ago(20), dc:0 },
    { num:'ORD-HN-004', cust:hC5, items:[{ p:homeProds[7], q:1 },{ p:homeProds[8], q:1 }], status:'delivered', pay:'paid', meth:'online', created:ago(15), dc:0 },
    { num:'ORD-HN-005', cust:hC3, items:[{ p:homeProds[4], q:1 },{ p:homeProds[6], q:2 }], status:'delivered', pay:'paid', meth:'cod', created:ago(34), dc:0 },
    { num:'ORD-HN-006', cust:hC1, items:[{ p:homeProds[7], q:1 },{ p:homeProds[9], q:1 }], status:'delivered', pay:'paid', meth:'online', created:ago(10), dc:0 },
    { num:'ORD-HN-007', cust:hC5, items:[{ p:homeProds[5], q:1 }], status:'shipped', pay:'paid', meth:'online', created:ago(3), dc:79 },
    { num:'ORD-HN-008', cust:hC2, items:[{ p:homeProds[3], q:1 },{ p:homeProds[6], q:1 }], status:'processing', pay:'paid', meth:'online', created:ago(1), dc:79 },
    { num:'ORD-HN-009', cust:hC4, items:[{ p:homeProds[0], q:1 }], status:'pending', pay:'pending', meth:'cod', created:new Date(), dc:79 },
    { num:'ORD-HN-010', cust:hC1, items:[{ p:homeProds[8], q:2 },{ p:homeProds[9], q:1 }], status:'confirmed', pay:'paid', meth:'online', created:ago(2), dc:0 },
  ];
  for (const o of homeOrdersData) {
    const ex = await prisma.order.findFirst({ where: { orderNumber: o.num } });
    if (!ex) {
      const items = o.items.map(i => ({ productId: i.p.id, name: i.p.name, price: i.p.price, quantity: i.q }));
      const sub = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const tax = Math.round(sub * 0.12);
      const total = sub + tax + o.dc;
      await prisma.order.create({ data: { businessId: home.id, customerId: o.cust.id, orderNumber: o.num, status: o.status, paymentStatus: o.pay, paymentMethod: o.meth, subtotal: sub, tax, taxRate: 12, deliveryCharge: o.dc, total, deliveryName: o.cust.name, deliveryPhone: o.cust.phone, deliveryAddress: o.cust.address || o.cust.city, createdAt: o.created, updatedAt: o.created, items: { create: items } }});
    }
  }
  console.log(`  ✓ ${homeOrdersData.length} orders`);

  // Reviews
  const reviewCountH = await prisma.review.count({ where: { businessId: home.id } });
  if (reviewCountH === 0) {
    await prisma.review.createMany({ data: [
      { businessId: home.id, productId: homeProds[0].id, customerId: hC1.id, rating: 5, title: 'Best Dutch oven ever!', comment: 'The cast iron Dutch oven is incredible. Food cooks so evenly. Cleaning is easy after seasoning.', isVerified: true, isPublished: true },
      { businessId: home.id, productId: homeProds[4].id, customerId: hC1.id, rating: 5, title: 'Stunning wall hanging', comment: 'The macramé wall hanging transformed my living room completely. Handcraft quality is excellent.', isVerified: true, isPublished: true, ownerReply: 'Thank you Sneha! That\'s so lovely to hear 🏡' },
      { businessId: home.id, productId: homeProds[1].id, customerId: hC2.id, rating: 4, title: 'Good cookware set', comment: 'SS cookware set is solid quality. Tri-ply heats very evenly. One handle got slightly loose after 2 months.', isVerified: true, isPublished: true },
      { businessId: home.id, productId: homeProds[7].id, customerId: hC5.id, rating: 5, title: 'Luxury sleep!', comment: 'Egyptian cotton sheets are heavenly. 400 TC is so soft. Color held perfectly after 10 washes.', isVerified: true, isPublished: true },
      { businessId: home.id, productId: homeProds[5].id, customerId: hC3.id, rating: 4, title: 'Beautiful vase set', comment: 'Ceramic vases are beautiful. The sage green color is gorgeous. Arrived safely packaged.', isVerified: true, isPublished: true },
    ]});
  }

  // Bulk enquiries
  const beCountH = await prisma.bulkEnquiry.count({ where: { businessId: home.id } });
  if (beCountH === 0) {
    await prisma.bulkEnquiry.createMany({ data: [
      { businessId: home.id, customerId: hC2.id, name: 'Arjun Reddy', phone: '919876542002', company: 'Reddy Hospitality', items: [{ productName: 'Egyptian Cotton Sheet Set', quantity: 30, unit: 'sets', notes: 'For hotel rooms — King size only' },{ productName: 'Turkish Hammam Towel Set', quantity: 30, unit: 'sets', notes: 'White color only' }], message: 'Setting up a 30-room boutique hotel. Need bulk pricing and white-label option.', status: 'quoted', quotedAmount: 148500, source: 'whatsapp', createdAt: ago(10) },
      { businessId: home.id, name: 'Interior Solutions Pvt', phone: '919876599005', company: 'Interior Solutions', items: [{ productName: 'Macramé Wall Hanging', quantity: 50, unit: 'pcs', notes: 'Mix of natural and sage green' },{ productName: 'Ceramic Vase Set', quantity: 50, unit: 'sets', notes: '' }], message: 'Interior design firm. Need stock for multiple home projects. Monthly orders likely.', status: 'converted', quotedAmount: 205000, source: 'manual', createdAt: ago(20) },
      { businessId: home.id, name: 'Cafe Nest', phone: '919876599006', items: [{ productName: 'Cast Iron Dutch Oven 5L', quantity: 5, unit: 'pcs', notes: '' },{ productName: 'Bamboo Cutting Board Set', quantity: 10, unit: 'sets', notes: '' }], message: 'Café kitchen equipment purchase', status: 'pending', source: 'whatsapp', createdAt: ago(2) },
    ]});
  }

  // Loyalty Transactions
  const ltCountH = await prisma.loyaltyTransaction.count({ where: { businessId: home.id } });
  if (ltCountH === 0) {
    await prisma.loyaltyTransaction.createMany({ data: [
      { businessId: home.id, customerId: hC1.id, type: 'earn', points: 140, balance: 140, reference: 'ORD-HN-001' },
      { businessId: home.id, customerId: hC1.id, type: 'earn', points: 170, balance: 310, reference: 'ORD-HN-002' },
      { businessId: home.id, customerId: hC1.id, type: 'earn', points: 140, balance: 450, reference: 'ORD-HN-006' },
      { businessId: home.id, customerId: hC2.id, type: 'earn', points: 100, balance: 100, reference: 'ORD-HN-003' },
      { businessId: home.id, customerId: hC2.id, type: 'earn', points: 120, balance: 220, reference: 'ORD-HN-008' },
      { businessId: home.id, customerId: hC5.id, type: 'earn', points: 200, balance: 200, reference: 'ORD-HN-004' },
      { businessId: home.id, customerId: hC5.id, type: 'earn', points: 84, balance: 284, reference: 'ORD-HN-007' },
      { businessId: home.id, customerId: hC3.id, type: 'earn', points: 85, balance: 85, reference: 'ORD-HN-005' },
    ]});
  }

  // Keywords
  const homeKws = [
    { keyword: 'catalog', matchType: 'contains', response: '📖 Browse our full HomeNest catalog:\n🔗 {catalog_link}\n\nShop kitchen, décor, bedding & more!' },
    { keyword: 'return', matchType: 'contains', response: '🔄 *Return Policy — HomeNest*\n\n📅 10 days from delivery\n📦 Original packaging required\n💳 Refund in 5-7 business days\n\nFor damage claims with photos: type *support*' },
    { keyword: 'delivery', matchType: 'contains', response: '🚚 *Delivery Info*\n\n✅ Free delivery on orders above ₹1,299\n📦 ₹79 below ₹1,299\n⏰ Bangalore: 2-3 days | India: 5-7 days\n🛡️ Fragile items double-packed\n\nType *menu* to order!' },
    { keyword: 'offer', matchType: 'contains', response: '🎉 *HomeNest Offers*\n\n🏷️ HOME10 — 10% off first order\n🏷️ KITCHEN20 — 20% off kitchenware\n🏷️ BUNDLE500 — ₹500 off bundles\n🏷️ FREESHIP — Free delivery always\n\n⭐ Earn 1 point per ₹1 spent! Type *menu*.' },
    { keyword: 'bundle', matchType: 'contains', response: '🎁 *Product Bundles — Save More*\n\n🛏️ Bedroom Essentials: ₹5,999 (save ₹799)\n🍳 Kitchen Starter Pack: ₹5,999 (save ₹598)\n\nType *menu* to order a bundle!' },
    { keyword: 'cast iron', matchType: 'contains', response: '🍳 *Cast Iron Dutch Oven 5L* — ₹3,299\n\n✅ Pre-seasoned & ready to use\n✅ Oven-safe up to 260°C\n✅ 10-year warranty\n✅ Perfect for slow cooking, braising, baking\n\nType *menu* to order!' },
  ];
  for (const kw of homeKws) { const ex = await prisma.keyword.findFirst({ where: { businessId: home.id, keyword: kw.keyword } }); if (!ex) await prisma.keyword.create({ data: { businessId: home.id, ...kw } }); }

  // Stock logs
  const slCountH = await prisma.stockLog.count({ where: { businessId: home.id } });
  if (slCountH === 0) {
    const hLogs = homeProds.map(p => ({ businessId: home.id, productId: p.id, type: 'manual_adjust', quantity: p.stock, reference: 'Initial stock', createdAt: ago(60) }));
    await prisma.stockLog.createMany({ data: hLogs });
  }

  // Order status logs
  const oslCountH = await prisma.orderStatusLog.count({ where: { order: { businessId: home.id } } });
  if (oslCountH === 0) {
    const hOrders = await prisma.order.findMany({ where: { businessId: home.id }, orderBy: { createdAt: 'asc' } });
    const logs = [];
    for (const o of hOrders) {
      logs.push({ orderId: o.id, fromStatus: null, toStatus: 'pending', createdAt: o.createdAt });
      if (['confirmed','processing','shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'pending', toStatus: 'confirmed', createdAt: new Date(o.createdAt.getTime() + 3600000) });
      if (['processing','shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'confirmed', toStatus: 'processing', createdAt: new Date(o.createdAt.getTime() + 7200000) });
      if (['shipped','delivered'].includes(o.status)) logs.push({ orderId: o.id, fromStatus: 'processing', toStatus: 'shipped', createdAt: new Date(o.createdAt.getTime() + 172800000) });
      if (o.status === 'delivered') logs.push({ orderId: o.id, fromStatus: 'shipped', toStatus: 'delivered', createdAt: new Date(o.createdAt.getTime() + 432000000) });
    }
    await prisma.orderStatusLog.createMany({ data: logs });
  }

  // Flows
  const flowCountH = await prisma.flow.count({ where: { businessId: home.id } });
  if (flowCountH === 0) {
    await prisma.flow.createMany({ data: [
      {
        businessId: home.id, name: 'Welcome + Catalog Share', trigger: 'new_customer', isActive: true,
        nodes: [fNode('h1','trigger','New Customer','',250,50), fNode('h2','message','Welcome to HomeNest','Hi {customer_name}! 🏡 Welcome to *HomeNest Living*!\n\nWe have beautiful home décor, kitchen essentials, and bedding at the best prices.\n\n🎁 Use *HOME10* for 10% off your first order!',250,200), fNode('h3','message','Share Catalog','📖 Check our complete catalog:\n{catalog_link}\n\n✨ Featured picks:\n• Cast Iron Dutch Oven — ₹3,299\n• Macramé Wall Hanging — ₹1,799\n• Egyptian Cotton Sheets — ₹3,499',250,380), fNode('h4','button_message','Start Shopping','What can we help you with?',250,570,{ buttons:[{id:'shop',title:'🛍️ Shop Now'},{id:'offers',title:'🎁 See Offers'},{id:'support',title:'💬 Support'}] }), fNode('h5','end','End','',250,750)],
        edges: [fEdge('e1','h1','h2'), fEdge('e2','h2','h3','#06b6d4'), fEdge('e3','h3','h4','#f59e0b'), fEdge('e4','h4','h5','#6b7280')],
      },
      {
        businessId: home.id, name: 'Order + Loyalty Reward', trigger: 'order_placed', isActive: true,
        nodes: [fNode('p1','trigger','Order Placed','',250,50), fNode('p2','message','Order Confirmed','✅ *Order Confirmed!*\n\nThank you {customer_name}!\nOrder: *{order_number}*\n💰 Total: ₹{order_total}\n\n🌟 You\'ve earned *{order_total} loyalty points* for this order!\nRedeem 50 points = ₹1 discount.',250,200), fNode('p3','condition','Large Order?','order_total > 3000',250,380), fNode('p4','message','Bundle Upsell','🎁 Save more with our bundles!\n\n• Bedroom Bundle: ₹5,999\n• Kitchen Starter: ₹5,999\n\nType *bundle* for details!',80,540), fNode('p5','action','Tag Buyer','Tag customer: recent-buyer',420,540), fNode('p6','end','End','',250,720)],
        edges: [fEdge('e1','p1','p2'), fEdge('e2','p2','p3','#f59e0b'), fEdge('e3','p3','p4','#3b82f6','Yes ≥₹3K'), fEdge('e4','p3','p5','#8b5cf6','No'), fEdge('e5','p4','p6','#6b7280'), fEdge('e6','p5','p6','#6b7280')],
      },
      {
        businessId: home.id, name: 'Win-Back Inactive Customers', trigger: 'inactivity_30days', isActive: true,
        nodes: [fNode('w1','trigger','Inactive 30 Days','',250,50), fNode('w2','message','Miss You!','Hey {customer_name}! 🏡\n\nWe miss you at HomeNest!\n\nCheck out what\'s new in our collection:\n{catalog_link}\n\n🎁 Use *HOME10* for 10% off — just for coming back!',250,200), fNode('w3','delay','Wait 3 Days','Wait 3 days',250,380), fNode('w4','button_message','Last Chance','Hi again! Our special offer expires soon 🕐',250,550,{ buttons:[{id:'shop',title:'🛍️ Shop Now'},{id:'unsubscribe',title:'Don\'t contact'}] }), fNode('w5','end','End','',250,730)],
        edges: [fEdge('e1','w1','w2'), fEdge('e2','w2','w3','#f59e0b'), fEdge('e3','w3','w4','#ef4444'), fEdge('e4','w4','w5','#6b7280')],
      },
    ]});
  }
  console.log('  ✓ Keywords + Flows');

  // Abandoned Carts
  const acCountH = await prisma.abandonedCart.count({ where: { businessId: home.id } });
  if (acCountH === 0) {
    await prisma.abandonedCart.createMany({ data: [
      { businessId: home.id, customerId: hC4.id, items: [{ productId: homeProds[0].id, name: 'Cast Iron Dutch Oven', price: 3299, quantity: 1 }], subtotal: 3299, createdAt: ago(1) },
      { businessId: home.id, customerId: hC3.id, items: [{ productId: homeProds[4].id, name: 'Macramé Wall Hanging', price: 1799, quantity: 2, color: 'Natural White' }], subtotal: 3598, recovered: false, createdAt: ago(4) },
    ]});
  }

  console.log('  ✓ HomeNest complete — homenest@chatflow.demo / homenest123\n');

  // ════════════════════════════════════════════════════════════════════════════
  // BROADCASTS — one per business (Broadcasts page)
  // ════════════════════════════════════════════════════════════════════════════
  console.log('── Broadcasts, Templates, Support, Enquiry Campaigns ──');
  const bcCount = await prisma.broadcast.count();
  if (bcCount === 0) {
    await prisma.broadcast.createMany({ data: [
      // TechZone
      { businessId: tech.id, name: 'Diwali Tech Sale 2026', message: '🎉 *Diwali Sale — TechZone*\n\nFlat 15% off on all laptops & phones!\nUse code *FLAT15* at checkout.\n\nOffer till 31st Oct. Type *menu* to shop.', segment: 'all', status: 'sent', totalSent: 5, totalFailed: 0, sentAt: ago(12) },
      { businessId: tech.id, name: 'New iPhone 15 Plus Launch', message: '📱 Just in — *iPhone 15 Plus* starting ₹89,999!\n\n✅ A16 Bionic\n✅ 48MP camera\n✅ USB-C\n\nReply *menu* to order.', segment: 'all', status: 'draft' },
      { businessId: tech.id, name: 'VIP Early Access', message: 'Hey {name} 👋 As a VIP you get 24hr early access to our festive drops. Check catalog and use *WELCOME10*!', segment: 'returning', status: 'scheduled', scheduledAt: from(2) },

      // StyleHub
      { businessId: style.id, name: 'Summer Collection Drop', message: '☀️ *Summer Collection is live!*\n\nFresh floral dresses, crop tops & breezy linen.\nUse *SUMMER20* — 20% off on ₹799+.\n\nShop now: type *menu*', segment: 'all', status: 'sent', totalSent: 5, totalFailed: 0, sentAt: ago(8) },
      { businessId: style.id, name: 'Loyalty Bonus for Returning', message: '🌟 Hi {name}! Your *StylePoints* balance is waiting.\n\nSpend anytime — 100 points = ₹1 off.\nNew arrivals dropped today!', segment: 'returning', status: 'sent', totalSent: 3, totalFailed: 0, sentAt: ago(3) },
      { businessId: style.id, name: 'Weekend Flash Sale', message: '⚡ *Weekend Flash Sale*\nExtra 10% off on everything with *STYLE10*.\nEnds Sunday 11:59 PM!', segment: 'all', status: 'draft' },

      // HomeNest
      { businessId: home.id, name: 'Home Festive Makeover', message: '🏡 *Festive Makeover Deals*\n\n✨ 20% off kitchenware with *KITCHEN20*\n🎁 ₹500 off bundles with *BUNDLE500*\n\nType *menu* to shop!', segment: 'all', status: 'sent', totalSent: 5, totalFailed: 0, sentAt: ago(10) },
      { businessId: home.id, name: 'Macramé Restock Alert', message: '🪢 The Macramé Wall Hanging is BACK in stock (3 colors). Grab before it sells out again!', segment: 'all', status: 'sent', totalSent: 5, totalFailed: 0, sentAt: ago(5) },
      { businessId: home.id, name: 'Win-Back Inactive (30d+)', message: 'We miss you, {name}! Come back with *HOME10* — 10% off your next order.', segment: 'new', status: 'draft' },
    ]});
  }
  console.log('  ✓ Broadcasts');

  // ════════════════════════════════════════════════════════════════════════════
  // TEMPLATES — WhatsApp Business approved-template examples (Templates page)
  // ════════════════════════════════════════════════════════════════════════════
  const tplCount = await prisma.template.count();
  if (tplCount === 0) {
    const mkTpl = (businessId, name, category, bodyText) => ({
      businessId, name, language: 'en', category, status: 'APPROVED',
      components: [{ type: 'BODY', text: bodyText }],
    });
    await prisma.template.createMany({ data: [
      mkTpl(tech.id,  'order_confirmation',  'UTILITY',  'Hi {{1}}, your TechZone order {{2}} is confirmed! Total: ₹{{3}}. We\'ll share tracking once shipped.'),
      mkTpl(tech.id,  'shipped_notice',       'UTILITY',  'Hi {{1}}, your order {{2}} has been shipped via {{3}}. Tracking: {{4}}.'),
      mkTpl(tech.id,  'festive_offer',        'MARKETING','Hi {{1}}, Diwali Sale is LIVE at TechZone — flat 15% off on laptops & phones. Use code FLAT15. Shop now.'),

      mkTpl(style.id, 'order_confirmation',   'UTILITY',  'Thanks {{1}}! Your StyleHub order {{2}} of ₹{{3}} is confirmed. Expected delivery in 4–6 days.'),
      mkTpl(style.id, 'review_request',       'UTILITY',  'Hi {{1}}, how was your recent StyleHub order {{2}}? Reply with a rating 1–5 and earn 50 bonus StylePoints.'),
      mkTpl(style.id, 'summer_drop',          'MARKETING','Hi {{1}}, the Summer Collection just dropped at StyleHub. 20% off with SUMMER20. Shop before it sells out!'),

      mkTpl(home.id,  'order_confirmation',   'UTILITY',  'Hi {{1}}, HomeNest order {{2}} is confirmed. Total: ₹{{3}}. Fragile items are double-packed.'),
      mkTpl(home.id,  'win_back',             'MARKETING','Hi {{1}}, we\'ve missed you at HomeNest! Enjoy 10% off with HOME10 on your next order.'),
    ]});
  }
  console.log('  ✓ Templates');

  // ════════════════════════════════════════════════════════════════════════════
  // SUPPORT SESSIONS + messages (Support Inbox page)
  // ════════════════════════════════════════════════════════════════════════════
  const ssCount = await prisma.supportSession.count();
  if (ssCount === 0) {
    const waitingT = await prisma.supportSession.create({ data: { businessId: tech.id, customerId: tC3.id, status: 'waiting', channel: 'whatsapp', subject: 'Query about iPhone 15 Plus EMI' } });
    await prisma.supportMessage.createMany({ data: [
      { sessionId: waitingT.id, senderType: 'customer', content: 'Hi, do you offer 12-month no-cost EMI on iPhone 15 Plus?', msgType: 'text', createdAt: ago(1) },
      { sessionId: waitingT.id, senderType: 'customer', content: 'Also, what banks?', msgType: 'text', createdAt: ago(1) },
    ]});

    const activeS = await prisma.supportSession.create({ data: { businessId: style.id, customerId: sC3.id, status: 'active', channel: 'whatsapp', subject: 'Kurta size exchange' } });
    await prisma.supportMessage.createMany({ data: [
      { sessionId: activeS.id, senderType: 'customer', content: 'The kurta I received is a size too small. Can I exchange for L?', msgType: 'text', createdAt: ago(2) },
      { sessionId: activeS.id, senderType: 'staff',    content: 'Hi Priya! Yes, we\'ll arrange a free pickup. Please share the order number.', msgType: 'text', createdAt: ago(2), read: true },
      { sessionId: activeS.id, senderType: 'customer', content: 'ORD-STY-004', msgType: 'text', createdAt: ago(1) },
    ]});

    const closedH = await prisma.supportSession.create({ data: { businessId: home.id, customerId: hC1.id, status: 'closed', channel: 'whatsapp', subject: 'Dutch oven care instructions', closedAt: ago(5) } });
    await prisma.supportMessage.createMany({ data: [
      { sessionId: closedH.id, senderType: 'customer', content: 'How should I season the cast iron Dutch oven?', msgType: 'text', createdAt: ago(7) },
      { sessionId: closedH.id, senderType: 'staff',    content: 'Hi Sneha! It comes pre-seasoned. Rinse with warm water, dry, rub thin oil coat. Never use soap.', msgType: 'text', createdAt: ago(7), read: true },
      { sessionId: closedH.id, senderType: 'customer', content: 'Perfect, thanks!', msgType: 'text', createdAt: ago(6) },
    ]});
  }
  console.log('  ✓ Support Sessions');

  // ════════════════════════════════════════════════════════════════════════════
  // ENQUIRY TEMPLATES / CAMPAIGNS / RESPONSES (Enquiry Forms page)
  // ════════════════════════════════════════════════════════════════════════════
  const etCount = await prisma.enquiryTemplate.count();
  if (etCount === 0) {
    // TechZone — product preference survey
    const techEt = await prisma.enquiryTemplate.create({ data: {
      businessId: tech.id,
      name: 'Next Phone Preference Survey',
      description: 'Find out which phone customers want us to stock next',
      introMessage: 'Hey! Quick 4-question survey to help us stock the phones you love most. Takes 30s 🙏',
      endMessage: 'Thanks! You\'ll get early access when these drop. Use WELCOME10 for 10% off 🎁',
      isActive: true,
      fields: [
        { id: 'brand',   type: 'radio',    label: 'Which brand do you prefer?', required: true, options: ['Apple','Samsung','OnePlus','Redmi','Nothing'] },
        { id: 'budget',  type: 'dropdown', label: 'What is your budget range?', required: true, options: ['Under ₹20,000','₹20,000 – ₹40,000','₹40,000 – ₹70,000','₹70,000 – ₹1,00,000','Above ₹1,00,000'] },
        { id: 'feature', type: 'radio',    label: 'Most important feature?',    required: true, options: ['Camera','Battery','Gaming','Display'] },
        { id: 'notes',   type: 'textarea', label: 'Anything else we should know?', required: false, placeholder: 'Optional — reply "skip"' },
      ],
    }});

    // StyleHub — fit / style feedback
    const styleEt = await prisma.enquiryTemplate.create({ data: {
      businessId: style.id,
      name: 'Post-Purchase Fit Feedback',
      description: 'Collect fit + styling feedback from recent buyers',
      introMessage: 'Hi! Hope you loved your StyleHub order 💚 2 quick questions to help us improve.',
      endMessage: '🙏 Thanks! 50 bonus StylePoints have been added to your account.',
      isActive: true,
      fields: [
        { id: 'fit',      type: 'radio',  label: 'How did the fit feel?', required: true, options: ['Too small','Perfect','Too loose'] },
        { id: 'rating',   type: 'rating', label: 'Overall experience rating', required: true },
        { id: 'reorder',  type: 'yes_no', label: 'Would you shop with us again?', required: true },
        { id: 'suggest',  type: 'text',   label: 'What would you like us to add?', required: false, placeholder: 'e.g. saree, sherwani, etc.' },
      ],
    }});

    // HomeNest — decor style preferences
    const homeEt = await prisma.enquiryTemplate.create({ data: {
      businessId: home.id,
      name: 'Home Decor Style Preferences',
      description: 'Understand décor taste so we can recommend the right products',
      introMessage: 'Hi! 30-second survey to help us curate products you\'ll love. 🏡',
      endMessage: 'Thanks for sharing! We\'ll send you personalised picks 💌',
      isActive: true,
      fields: [
        { id: 'style',   type: 'radio',    label: 'Which style describes your home?', required: true, options: ['Minimalist','Bohemian','Modern','Traditional','Scandinavian'] },
        { id: 'budget',  type: 'dropdown', label: 'Monthly spend on home decor?',     required: true, options: ['Under ₹1,000','₹1,000 – ₹5,000','₹5,000 – ₹15,000','Above ₹15,000'] },
        { id: 'rooms',   type: 'radio',    label: 'Which room are you decorating?',   required: true, options: ['Bedroom','Living Room','Kitchen','All of above'] },
        { id: 'rating',  type: 'rating',   label: 'How likely are you to recommend us?', required: false },
      ],
    }});

    // Campaigns (sent)
    const techCampaign = await prisma.enquiryCampaign.create({ data: {
      businessId: tech.id, templateId: techEt.id, name: 'April Phone Preference Poll',
      targetType: 'all', status: 'sent', totalRecipients: 5, totalSent: 5, totalResponses: 3, totalCompleted: 2, sentAt: ago(4),
    }});
    const styleCampaign = await prisma.enquiryCampaign.create({ data: {
      businessId: style.id, templateId: styleEt.id, name: 'Fit Feedback — Recent Buyers',
      targetType: 'segment', targetSegment: 'returning', status: 'sent', totalRecipients: 4, totalSent: 4, totalResponses: 3, totalCompleted: 2, sentAt: ago(6),
    }});
    const homeCampaign = await prisma.enquiryCampaign.create({ data: {
      businessId: home.id, templateId: homeEt.id, name: 'Decor Style Profile — All',
      targetType: 'all', status: 'draft',
    }});

    // Sample responses
    await prisma.enquiryResponse.createMany({ data: [
      // TechZone
      { businessId: tech.id, campaignId: techCampaign.id, customerId: tC1.id, answers: { brand: 'Apple',   budget: '₹70,000 – ₹1,00,000', feature: 'Camera',  notes: 'Foldable phones next please' }, status: 'completed', currentFieldIdx: 4, completedAt: ago(3) },
      { businessId: tech.id, campaignId: techCampaign.id, customerId: tC2.id, answers: { brand: 'Samsung', budget: '₹40,000 – ₹70,000',    feature: 'Battery', notes: 'skip' },                      status: 'completed', currentFieldIdx: 4, completedAt: ago(3) },
      { businessId: tech.id, campaignId: techCampaign.id, customerId: tC5.id, answers: { brand: 'OnePlus' },                                                                                           status: 'in_progress', currentFieldIdx: 1 },

      // StyleHub
      { businessId: style.id, campaignId: styleCampaign.id, customerId: sC1.id, answers: { fit: 'Perfect', rating: 5, reorder: 'Yes', suggest: 'More linen co-ords' }, status: 'completed', currentFieldIdx: 4, completedAt: ago(5) },
      { businessId: style.id, campaignId: styleCampaign.id, customerId: sC2.id, answers: { fit: 'Perfect', rating: 4, reorder: 'Yes' },                                status: 'completed', currentFieldIdx: 4, completedAt: ago(5) },
      { businessId: style.id, campaignId: styleCampaign.id, customerId: sC5.id, answers: { fit: 'Too small' },                                                          status: 'in_progress', currentFieldIdx: 1 },
    ]});
  }
  console.log('  ✓ Enquiry Templates + Campaigns + Responses');

  // ════════════════════════════════════════════════════════════════════════════
  // SAMPLE CONVERSATIONS (so chat history isn't empty when viewing a customer)
  // ════════════════════════════════════════════════════════════════════════════
  const convCount = await prisma.conversation.count();
  if (convCount === 0) {
    const mk = (businessId, customerId, direction, content, min = 0) => ({
      businessId, customerId, direction, type: 'text', content, status: 'sent',
      createdAt: new Date(Date.now() - min * 60 * 1000),
    });
    await prisma.conversation.createMany({ data: [
      mk(tech.id,  tC1.id, 'inbound',  'menu',                                      60*24*3),
      mk(tech.id,  tC1.id, 'outbound', 'Welcome back Rahul! Type *menu* to shop 🛍️', 60*24*3 - 1),
      mk(tech.id,  tC3.id, 'inbound',  'EMI options?',                              60*3),
      mk(tech.id,  tC3.id, 'outbound', 'We offer no-cost EMI on ₹3,000+. Reply *menu* to shop.', 60*3 - 2),
      mk(style.id, sC1.id, 'inbound',  'size chart for kurta',                      60*12),
      mk(style.id, sC1.id, 'outbound', 'Sending size guide 📏 ...',                 60*12 - 1),
      mk(home.id,  hC5.id, 'inbound',  'do you deliver to Bangalore?',              60*5),
      mk(home.id,  hC5.id, 'outbound', 'Yes! 2-3 day delivery across Bangalore.',   60*5 - 1),
    ]});
  }
  console.log('  ✓ Sample Conversations\n');

  // ════════════════════════════════════════════════════════════════════════════
  // SUPERADMIN
  // ════════════════════════════════════════════════════════════════════════════
  const saHash = await bcrypt.hash('admin123', 12);
  const adminBiz = await prisma.business.findFirst({ where: { email: 'admin@chatflow.demo' } });
  if (!adminBiz) {
    const ab = await prisma.business.create({ data: { name: 'ChatFlow Admin', email: 'admin@chatflow.demo', businessType: 'ecommerce', planId: proPlan.id, waWebhookToken: 'admin_token_2026' } });
    await prisma.user.create({ data: { businessId: ab.id, name: 'Super Admin', email: 'admin@chatflow.demo', password: saHash, role: 'super_admin' } });
    await prisma.subscription.create({ data: { businessId: ab.id, planId: proPlan.id, status: 'active', currentPeriodStart: new Date(), currentPeriodEnd: mos(12) } });
  }
  console.log('✅ SuperAdmin: admin@chatflow.demo / admin123\n');

  console.log('═══════════════════════════════════════════════════');
  console.log('🎉 E-Commerce Platform Seeder v5 Complete!\n');
  console.log('📧 E-Commerce Business Logins:');
  console.log('   🖥️  TechZone Electronics → techzone@chatflow.demo / techzone123');
  console.log('   👗  StyleHub Fashion     → stylehub@chatflow.demo / stylehub123');
  console.log('   🏡  HomeNest Living      → homenest@chatflow.demo / homenest123');
  console.log('   👤  Staff (StyleHub/HomeNest) → staff@stylehub.demo / staff123');
  console.log('   🔧  Super Admin          → admin@chatflow.demo / admin123');
  console.log('\n📊 Data per business:');
  console.log('   • 8-10 products (with variants, images, tags, featured)');
  console.log('   • 2-3 product types with custom attributes');
  console.log('   • 5 customers (new, active, vip, at_risk, churned segments)');
  console.log('   • 9-10 orders (full lifecycle: pending→confirmed→shipped→delivered)');
  console.log('   • Return & exchange scenarios');
  console.log('   • Product catalogs (shareable links)');
  console.log('   • Product bundles');
  console.log('   • Coupons (%, fixed, free shipping)');
  console.log('   • Customer reviews with ratings');
  console.log('   • Wishlist entries');
  console.log('   • Bulk enquiries');
  console.log('   • Abandoned carts');
  console.log('   • Loyalty transactions (StyleHub + HomeNest)');
  console.log('   • Stock logs + order status timelines');
  console.log('   • E-commerce automation flows');
  console.log('   • Keywords (price, offer, return, delivery, etc.)');
  console.log('   • Broadcasts, WhatsApp templates, Support sessions');
  console.log('   • Enquiry templates + campaigns + responses');
  console.log('   • Sample chat conversations');
  console.log('═══════════════════════════════════════════════════\n');
}

main().catch(console.error).finally(() => prisma.$disconnect());
