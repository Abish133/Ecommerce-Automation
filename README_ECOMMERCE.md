# ChatFlow E-Commerce v5 — Complete WhatsApp Commerce Platform

## What's New in v5 (E-Commerce Overhaul)

All business-type logic has been replaced with a **pure e-commerce system** supporting any product-based business. Appointments removed throughout.

---

## 3 Demo Businesses

| Business | Plan | Login | Password | Type |
|---|---|---|---|---|
| TechZone Electronics | Starter | techzone@chatflow.demo | techzone123 | Electronics & Gadgets |
| StyleHub Fashion | Growth | stylehub@chatflow.demo | stylehub123 | Fashion & Apparel |
| HomeNest Living | Pro | homenest@chatflow.demo | homenest123 | Home & Kitchen |
| Staff (StyleHub/HomeNest) | — | staff@stylehub.demo | staff123 | Staff role |
| Super Admin | — | admin@chatflow.demo | admin123 | Super Admin |

---

## New Features

### 📦 Products
- **Multi-image upload** — primary image + gallery images
- **Variants** — size, color, style with individual stock/price/SKU
- **Featured products** — shown first in catalog and WhatsApp browsing
- **Tags** — searchable product tags
- **Cost price** — for margin calculations
- **Barcode & HSN code** — for GST/inventory
- **Short description** — for catalog/WhatsApp display
- **Catalog assignment** — assign products to shareable catalogs

### 📖 Catalogs
- Create shareable product catalogs
- Unique public URL per catalog (`/catalog/{token}`)
- View count tracking
- Share via WhatsApp, social media, email
- WhatsApp bot can share catalog link when customer asks

### 🎁 Product Bundles
- Group multiple products into a single bundle SKU
- Set bundle price (usually discounted vs. individual)
- Compare price to show savings
- Bundle stock management
- Bundle items appear in orders

### ⭐ Reviews & Ratings
- Customers can rate and review products via WhatsApp bot
- 5-star rating with title + comment
- Verified purchase badge for reviews tied to delivered orders
- Owner reply to reviews
- Publish/hide individual reviews
- Rating distribution chart on dashboard
- Auto-update product avg rating

### 🏷️ Coupons
- **Types**: Percentage off, Fixed amount, Free shipping
- Per-customer usage limits
- Min order amount requirement
- Max discount cap for % coupons
- Total usage limit
- Valid date range
- Applied in WhatsApp bot checkout (customer types code)
- Coupon discount shown in order breakdown

### ❤️ Wishlists
- Customers can save products to wishlist via WhatsApp (`❤️ Wishlist` button on product)
- View all wishlists in dashboard, grouped by product
- Identify most-saved products for promotions

### 📋 Bulk Enquiries
- Customers can submit bulk orders/enquiries via WhatsApp (dedicated menu item)
- Also submitted via web or manual entry
- Admin can update status: pending → quoted → converted → rejected
- Track quoted amount and internal notes
- Notify business owner on new enquiry

### 🛒 Abandoned Carts
- Tracked automatically when customer adds to cart but doesn't complete order
- Background job sends reminder after 2 hours
- Dashboard shows lost revenue and recovery rate
- Mark as recovered when order is placed

### 💎 Loyalty Points (Pro plan)
- Earn points per ₹ spent (configurable rate)
- Redeem points as discount at checkout
- Full transaction history
- Manual point adjustment by admin
- Bot shows points balance and earning opportunity

### 📊 Enhanced Analytics
- Revenue, orders, AOV, conversion rate
- Cart abandonment & recovery rate
- Review count & avg rating
- Bulk enquiry count
- Coupon usage stats
- Customer segment distribution (new/active/loyal/VIP/at_risk/churned)
- Payment method breakdown
- Top products by revenue & units
- Revenue by day chart
- Low stock alert list

---

## WhatsApp Bot Flow (E-Commerce)

```
Customer messages → 
  Name collection (if new) →
  Main Menu:
    🛍️ Shop Now → Category → Product → Size/Color → Cart → Coupon → Delivery → Payment → Order
    📖 Product Catalog → Shareable catalog link
    📦 My Orders → Track orders, return/exchange
    ❤️ My Wishlist → View saved products
    🔄 Return/Exchange → Select order → Reason → Photo → Submit
    📋 Bulk Enquiry → Type enquiry → Contact details → Submit
    💬 Support → Live agent handover
```

### WhatsApp Keywords
Each business has e-commerce keywords pre-seeded:
- `price` → Price list
- `offer` / `discount` → Active coupons & promotions
- `catalog` → Catalog link
- `delivery` → Delivery charges & estimated time
- `return` → Return policy
- `warranty` → Warranty information (electronics)
- `size` → Size guide (fashion)
- `loyalty` → Loyalty points info
- `bundle` → Bundle deals info

---

## Migration from v4

Run the migration to add new tables:
```bash
cd backend
npx prisma migrate deploy
# OR for fresh setup:
npx prisma migrate dev --name ecommerce_full
```

Then seed:
```bash
node src/database/seed.js
```

Or fresh start:
```bash
node src/database/unseed.js && node src/database/seed.js
```

---

## New API Endpoints

All new endpoints are under `/api/ecommerce/`:

```
GET    /api/ecommerce/reviews              # list reviews
POST   /api/ecommerce/reviews              # create review
PUT    /api/ecommerce/reviews/:id          # update/reply to review
DELETE /api/ecommerce/reviews/:id          # delete review

GET    /api/ecommerce/coupons              # list coupons
POST   /api/ecommerce/coupons              # create coupon
PUT    /api/ecommerce/coupons/:id          # update coupon
DELETE /api/ecommerce/coupons/:id          # deactivate coupon
POST   /api/ecommerce/coupons/validate     # validate coupon code

GET    /api/ecommerce/catalogs             # list catalogs
POST   /api/ecommerce/catalogs             # create catalog
PUT    /api/ecommerce/catalogs/:id         # update catalog
DELETE /api/ecommerce/catalogs/:id         # delete catalog
GET    /api/ecommerce/catalogs/public/:token  # public catalog (no auth)

GET    /api/ecommerce/bulk-enquiries       # list enquiries
POST   /api/ecommerce/bulk-enquiries       # create enquiry
PUT    /api/ecommerce/bulk-enquiries/:id   # update enquiry

GET    /api/ecommerce/wishlists            # list wishlists
GET    /api/ecommerce/abandoned-carts      # list abandoned carts

GET    /api/ecommerce/bundles              # list bundles
POST   /api/ecommerce/bundles              # create bundle
PUT    /api/ecommerce/bundles/:id          # update bundle

GET    /api/ecommerce/loyalty/transactions # loyalty transaction log
POST   /api/ecommerce/loyalty/adjust       # manual point adjustment

POST   /api/ecommerce/products/:id/images  # add product images (multi)
DELETE /api/ecommerce/products/:id/images  # remove a product image
```

---

## New Frontend Pages

| Route | Page | Description |
|---|---|---|
| `/reviews` | Reviews & Ratings | View/reply/hide/delete reviews |
| `/coupons` | Coupons | Create and manage discount codes |
| `/catalogs` | Catalogs | Create shareable product catalogs |
| `/enquiries` | Bulk Enquiries | Manage B2B bulk enquiries |
| `/wishlists` | Wishlists | View customer wishlist data |
| `/bundles` | Product Bundles | Create & manage product bundles |

---

## Background Jobs

| Job | Schedule | Description |
|---|---|---|
| Abandoned Cart Recovery | Every 30 min | Sends WhatsApp reminder for carts idle 2+ hours |
| Low Stock Alerts | Daily 9 AM | Notifies owner of low/out-of-stock products |
| Customer Segment Update | Daily midnight | Auto-updates customer segments (VIP, at_risk, etc.) |
| Inactivity Flows | Daily 10 AM | Triggers automation for inactive customers |
