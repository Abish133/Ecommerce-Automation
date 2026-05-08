# ChatFlow — Complete Workflow Guide

> A step-by-step guide to every feature in the sidebar. Read the sections in the order they appear — that's the order a real business would use them.

---

## 0. First-time setup (do this ONCE)

1. **Start Postgres** and make sure `backend/.env` points at it (`DATABASE_URL`).
2. **Install + sync schema**
   ```bash
   cd backend
   npm install
   npx prisma db push
   node src/database/seed.js
   ```
3. **Start backend + frontend**
   ```bash
   # terminal 1
   cd backend && npm run dev
   # terminal 2
   cd frontend && npm install && npm run dev
   ```
4. **Open** `http://localhost:5173` → log in with one of the seeded accounts:

   | Business | Email | Password | Plan |
   |---|---|---|---|
   | TechZone Electronics | `techzone@chatflow.demo` | `techzone123` | Starter |
   | StyleHub Fashion | `stylehub@chatflow.demo` | `stylehub123` | Growth |
   | HomeNest Living | `homenest@chatflow.demo` | `homenest123` | Pro |
   | Super Admin | `admin@chatflow.demo` | `admin123` | — |

5. **WhatsApp connection (production only)** — Go to **Settings → WhatsApp** and paste your Meta *Phone Number ID*, *Access Token*, *Webhook Verify Token*. Until this is done, outbound messages will be logged but not actually sent.

---

## 1. Dashboard — your daily cockpit

**What it is** — The landing page summary. Revenue this month vs total, orders (with growth % vs last month), customer count, low-stock alerts, pending orders, recent orders, top products.

**When to use it** — First thing every morning. If anything is red (low stock, pending orders), drill in from here.

**How to use**
1. Scan the top row — revenue + orders.
2. Check *Low Stock Products* — click any product to restock.
3. Check *Pending Orders* — click to open Orders filtered to pending.
4. Use *Recent Orders* to jump into any order that needs attention.

---

## 2. Orders — the heart of the business

**What it is** — Every order that comes in (via WhatsApp or dashboard), through its full lifecycle: `pending → confirmed → processing → shipped → delivered` (or `cancelled` / `returned` / `exchanged`).

**Typical daily flow**
1. New order comes in (customer typed `menu` on WhatsApp, chose products, paid or selected COD).
2. Open the order → click **Confirm** (auto-sends WhatsApp confirmation + invoice PDF).
3. Once packed, click **Mark Shipped** → enter courier + tracking ID → customer gets tracking update.
4. Click **Mark Delivered** when courier confirms.
5. If the customer wants to return/exchange, the order shows a Return/Exchange tab — approve/reject, upload pickup date.

**Key buttons**
- **Generate Invoice** — creates a PDF, saves it, and the link is shared on WhatsApp.
- **Status timeline** — every step is logged (visible on the order detail page).

---

## 3. Products — your catalog source of truth

**What it is** — Every SKU you sell. Supports images, multiple variants (size/color/style), tags, featured flag, compare price (for “was ₹x”), stock levels, low-stock alerts, HSN, weight.

**Flow**
1. Click **New Product**.
2. Pick a *Product Type* (e.g., Smartphones, Women's Wear) — types drive which attribute fields appear.
3. Fill name, description, short description, price, compare price, SKU, stock.
4. Upload **up to 4 images**. The first image is the thumbnail.
5. Add **variants** if the product has options — each variant can have its own stock, price, SKU.
6. Set **tags** (`flagship`, `summer`, etc.) — used for filtering and keyword auto-reply.
7. Mark **Featured** for products you want promoted in WhatsApp lists.
8. Save — product is immediately available in the WhatsApp bot flow.

**Stock management** — Decrement happens automatically when an order is placed. You can manually adjust under the product detail (stock log records the change).

---

## 4. Bundles — sell multiple products as one SKU

**What it is** — Group 2+ products into a single purchase (e.g., "Bedroom Essentials Bundle = Sheets + Pillows + Towels"). Customer pays the bundle price; you track it as one line.

**Flow**
1. **New Bundle** → name, description, bundle price, bundle stock.
2. Add items — pick existing products, set quantity each.
3. Save. Bundle shows up in the WhatsApp menu alongside products.

Use bundles for festive combos, gift packs, or to move slow inventory attached to fast-movers.

---

## 5. Catalogs — shareable public product gallery

**What it is** — A public link like `/catalog/<token>` you can share anywhere (Insta bio, SMS, Google ads). Customers browse without WhatsApp.

**Flow**
1. **New Catalog** → name, description, cover image.
2. Products you create can optionally be assigned to a catalog.
3. Toggle **Public** — now the share link works.
4. Copy the link → share. View count is tracked.

---

## 6. Customers — your CRM

**What it is** — Every person who has ever messaged the bot. Auto-captures phone, name, total orders, total spent, tags, segment (new / active / vip / at_risk), loyalty points, address.

**How to use**
- **Filter** by segment to find VIPs or at-risk customers.
- **Click any customer** to see their order history, wishlist, reviews, chat history, loyalty balance.
- **Add tags** like `wholesale`, `corporate`, `early-access` — then target those tags in broadcasts or enquiry campaigns.
- **Notes** field for private notes ("prefers size M", "allergic to wool").

---

## 7. Reviews — social proof + quality feedback

**What it is** — Product reviews with star rating, title, comment, images. Auto-requested 24–48h after delivery via an automation flow.

**Flow**
1. Review comes in (from WhatsApp bot after delivery, or scraped from your Flows).
2. Open the review → choose **Publish** (shows on product page) or **Hide** (hides from public).
3. Click **Reply** to write an owner response — customer gets it on WhatsApp.
4. `isVerified` is auto-true if the customer actually bought the product.

---

## 8. Coupons — promo codes

**What it is** — Discount codes customers can apply at checkout (via WhatsApp) or dashboard checkout.

**Types**
- **Percentage** — e.g., `STYLE10` = 10% off, capped at ₹300 max discount.
- **Fixed** — e.g., `FLAT200` = ₹200 flat off.
- **Free shipping** — removes delivery charge.

**Flow**
1. **New Coupon** → code, type, value, min order amount, max discount cap, usage limit (total + per customer), validity.
2. Toggle **Applicable To** if coupon should only work on specific products/categories.
3. Share the code via broadcast, flow, or keyword auto-reply.

---

## 9. Bulk Enquiries — corporate/wholesale leads

**What it is** — When a customer wants 20+ units (corporate gift, reseller, wedding), they submit details via WhatsApp. Lands here as a lead.

**Status pipeline** — `pending → quoted → converted` (or `rejected`).

**Flow**
1. Lead arrives (customer name, company, items, message).
2. Open → send a quote (enter *quotedAmount* + *notes*).
3. Either status changes to `converted` (becomes a real order) or `rejected`.

---

## 10. Enquiry Forms — dynamic WhatsApp surveys *(new)*

**What it is** — Build your own multi-question form (text, number, radio, dropdown, yes/no, rating) and blast it to any customer segment. Responses are saved per-answer and can be exported as CSV.

**Use cases**
- Stock demand poll ("Which phone should we stock next?")
- NPS / rating survey
- Post-delivery fit feedback
- Pre-launch interest check

**Flow**
1. **Templates tab → New Template**.
2. Add fields: pick a type, write the question, for radio/dropdown add one option per line, mark required/optional.
3. Write an *Intro message* (first message on WhatsApp) and *Thank-you message* (sent on completion).
4. **Campaigns tab → New Campaign** → pick the template → choose target:
   - **All customers**
   - **Segment** (new / returning / VIP / inactive)
   - **Tag** (any custom tag you've set)
   - **Pick customers** (individual selection)
5. Click **Preview recipients** to see exact count.
6. Save as Draft → **Send** when ready. Bot starts asking questions on WhatsApp.
7. **Responses tab** → filter by campaign, click any row to see the full answer set, click the download icon to export CSV.

---

## 11. Wishlists — demand signal

**What it is** — Products customers saved for later. Shows aggregated view of which products are most-wished.

**How to use it**
- Look at the top-wished products and prioritize restocking them.
- Send a broadcast to everyone with a specific wishlisted product: "Your wishlist item is back in stock!"

---

## 12. Broadcasts — one-to-many messaging

**What it is** — Send a single WhatsApp message to a segment of customers (all / new / returning). Like mailchimp but for WhatsApp.

**Flow**
1. **New Broadcast** → name (internal), audience segment.
2. Choose **Custom Text** (only works within the 24-hour customer window) OR **Template** (approved Meta template, works anytime).
3. Write the message (up to 1000 chars). Use *AI Generate* if on Growth+ plan.
4. Schedule for later OR send immediately.
5. After send: check *totalSent* vs *totalFailed* on the list view.

**Important** — For marketing messages outside the 24hr window, you MUST use an approved WhatsApp template (see next section).

---

## 13. Templates — approved WhatsApp message templates

**What it is** — Pre-approved message layouts stored with Meta. Required for any message to a customer who hasn't messaged you in the last 24 hours. Supports variables like `{{1}}`, `{{2}}`.

**Flow**
1. **New Template** → name (no spaces, snake_case), language, category (`UTILITY` / `MARKETING` / `AUTHENTICATION`).
2. Write the body using `{{1}}`, `{{2}}` as placeholders.
3. Submit to Meta for approval (can take minutes to hours).
4. Once `APPROVED`, you can reference it from Broadcasts and Flows.

**Tip** — For order confirmations, shipping updates, delivery notifications → use `UTILITY`. For offers/sales → use `MARKETING`.

---

## 14. Keywords — instant auto-reply on specific words

**What it is** — If a customer says a word, the bot replies instantly with a canned answer. No flow logic, just exact/contains match.

**When to use**
- Common FAQs (`price`, `warranty`, `return`, `delivery`, `catalog`, `emi`)
- Support deflection — solve 80% of queries without human intervention.

**Flow**
1. **New Keyword** → word (e.g., `warranty`), match type (*contains* / *exact* / *starts with*), response text.
2. Save — now when any customer types that word, they get the reply instantly.
3. Check *Trigger Count* to see which keywords are most-used (add more to popular ones).

---

## 15. Flow Builder — visual automation

**What it is** — A drag-and-drop node editor for conversation trees. Trigger (event) → message / button / list / condition / delay / action → end. Example flows: welcome new customer, order confirmation, review request, abandoned cart recovery, win-back inactive customers.

**Node types**
- **Trigger** — `new_customer`, `order_placed`, `order_delivered`, `inactivity_7days`, `inactivity_30days`, etc.
- **Message** — plain text (supports `{customer_name}`, `{order_number}`, `{order_total}`, `{catalog_link}`).
- **Button** — up to 3 button replies.
- **List** — up to 10 rows with sections.
- **Condition** — if/else based on order total, customer segment, tags.
- **Delay** — wait X minutes / hours / days.
- **Action** — tag customer, award loyalty, etc.
- **End** — terminate flow.

**Flow**
1. **New Flow** → name, pick a trigger, toggle *Active*.
2. Drag nodes onto the canvas, connect them with edges.
3. Click a node to edit its content (use template variables).
4. Save. Flow fires automatically when the trigger event happens.

**Starter flows to copy**: each seeded business has 3–4 example flows you can clone and adapt.

---

## 16. Support Inbox — human takeover

**What it is** — When a customer types `support`, `help`, `agent`, or when bot logic fails, the conversation opens a support session. Staff can reply here like a real chat app.

**Session states** — `waiting` (new, unassigned) → `active` (staff replying) → `closed`.

**Flow**
1. Check *waiting* sessions first — assign yourself.
2. Read the conversation in context, reply from the chat panel.
3. Mark **Closed** when resolved.

Customer messages during an active support session bypass the bot — you are in direct control.

---

## 17. Analytics — trends

**What it is** — Deeper than Dashboard: revenue over time, top products, customer acquisition curve, order status distribution, coupon usage.

**Filter** by period (7d / 30d / 90d / 12m). Use this weekly to spot trends.

---

## 18. Settings — business, WhatsApp, staff, billing

**Tabs**
- **Business** — Name, logo, address, GST, tax rate, currency, delivery charge, free-delivery threshold, return/exchange policy days.
- **WhatsApp** — Meta Phone Number ID, Access Token, Webhook Verify Token, App Secret. *Critical — without these, the bot can't send/receive.*
- **Payments** — Razorpay Key ID + Secret (for online payment links).
- **Staff** — Invite team members with roles (`owner`, `staff`) and granular permissions (`orders`, `products`, `customers`, etc.).
- **Billing** — Plan info, upgrade/downgrade.
- **Notifications** — Toggle owner alerts (new order, low stock, support request).

---

## Typical first-week checklist

```
Day 1 — Settings
  ☐ Fill business info + GST + currency + delivery rules
  ☐ Connect WhatsApp (Meta credentials)
  ☐ Add Razorpay keys (for online payments)

Day 2 — Catalog
  ☐ Create 2-3 Product Types (Phones, Laptops, Accessories)
  ☐ Add 10-20 products with images + variants
  ☐ Create 1 public Catalog

Day 3 — Conversations & Automations
  ☐ Add 6-8 Keywords (price, warranty, return, delivery, offer, catalog)
  ☐ Submit 2-3 Templates to Meta (order_confirmation, review_request, festive_offer)
  ☐ Enable/clone 3 Flows (welcome, order-placed, review-request)

Day 4 — Promotions
  ☐ Create 3 Coupons (WELCOME10, FLAT200, FREESHIP)
  ☐ Run your first Broadcast to "new" segment announcing the store

Day 5 — Intelligence
  ☐ Build 1 Enquiry Template (what products should we stock?)
  ☐ Send Enquiry Campaign to all customers
  ☐ Check Analytics for first week
```

---

## Troubleshooting

- **WhatsApp messages not sending** — Check Settings → WhatsApp credentials. Phone Number ID wrong? Token expired? Also make sure `APP_URL` in `.env` is a **public HTTPS URL** (ngrok/tunnelmole) — Meta cannot fetch `localhost` image URLs.
- **Webhook not receiving** — Verify token must match in Settings AND Meta developer console. URL pattern: `https://<your-url>/api/webhook/<waWebhookToken>`.
- **Orders not confirming** — Check logs in backend terminal. Inventory shortage will block confirmation.
- **"WhatsApp not configured"** on screen — Means `waPhoneNumberId` or `waAccessToken` is blank for that business.

---

**Login credentials quick reference**

```
TechZone     — techzone@chatflow.demo / techzone123    (Starter plan)
StyleHub     — stylehub@chatflow.demo / stylehub123    (Growth plan)
HomeNest     — homenest@chatflow.demo / homenest123    (Pro plan)
Staff        — staff@stylehub.demo    / staff123       (StyleHub staff)
Super Admin  — admin@chatflow.demo    / admin123       (platform admin)
```
