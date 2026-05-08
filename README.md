# ChatFlow — E-Commerce WhatsApp Automation Platform

A full-stack multi-tenant WhatsApp e-commerce automation platform with **selection-based interactive conversations**. Perfect for electronics stores, fashion brands, home goods retailers, and any online store.

---

## 🆕 What's New in This Version

### Selection-Based WhatsApp Conversations
Customers no longer need to type anything. When they message your business:
- They get a **tap-to-select Main Menu** (List Message)
- They browse **product categories** by tapping
- They **add to cart**, confirm orders, choose payment method — all by tapping buttons
- They **book appointments** by tapping a service then a date
- They **check order status** from the menu

### New Flow Builder Nodes
- **🔘 Button Message** — Send a message with up to 3 quick-reply buttons
- **📋 List Menu** — Send a tappable list with up to 10 options grouped in sections

### Bug Fixes
- **Low stock alert** now correctly uses `business.phone` (was using `owner.email`)
- **Webhook deduplication** — duplicate Meta webhook events are now ignored
- **Webhook signature verification** — add your App Secret for security
- **maxBroadcasts** now actually enforced (was only a display number before)
- **Subscription expiry cron** — expired plans now auto-downgrade to Starter at 2am daily

### Billing Fixes
- Renamed `Conversations/mo` → `Recipients/mo` (accurate label)
- Both `Broadcasts/mo` and `Recipients/mo` are now enforced
- Meta cost disclaimer added to Billing tab
- Explanation text added for both limits

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis (optional — app works without it)
- A free Groq API key (for AI responses, Pro plan only)

### Step 1: Database Setup
```sql
CREATE DATABASE automation_chatflow;
```

### Step 2: Backend Setup
```bash
cd chatflow_final/backend
npm install
cp .env.example .env
# Edit .env with your database URL, JWT secret, etc.
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```
Backend runs on: http://localhost:5000

### Step 3: Frontend Setup
```bash
cd chatflow_final/frontend
npm install
npm run dev
```
Frontend runs on: http://localhost:5173

---

## 🔐 Demo Login Credentials

| Plan | Business | Email | Password |
|------|----------|-------|----------|
| Starter | TechZone Electronics | techzone@chatflow.demo | techzone123 |
| Growth | StyleHub Fashion | stylehub@chatflow.demo | stylehub123 |
| Pro | HomeNest Living | homenest@chatflow.demo | homenest123 |
| Staff (Growth) | StyleHub Staff | staff@stylehub.demo | staff123 |

---

## 📱 How Selection-Based Conversations Work

When a customer texts your WhatsApp number, they immediately receive an interactive menu:

```
Welcome to TechZone Electronics! 👋
┌─────────────────────────┐
│ Main Menu               │
│ ─────────────────────── │
│ 🛍️ Shop Now             │
│ 📦 My Orders            │
│ 💬 Talk to Support      │
└─────────────────────────┘
    [View Options]
```

Customer taps **Shop Now** → sees product categories → taps category → sees products → taps product → sees detail with **Add to Cart** button → confirms cart → types delivery address → taps payment method → taps **Place Order** → order created in DB.

**Zero typing required** except for the delivery address.

---

## 🔒 Webhook Security Setup

To enable webhook signature verification (recommended for production):
1. Get your **App Secret** from Meta Developer Portal → Your App → Settings → Basic
2. In ChatFlow Settings → WhatsApp tab → enter it in the **App Secret** field
3. Save — all future webhook requests will be verified against this secret

---

## 🌱 Environment Variables

### Backend (.env)
```env
# App
NODE_ENV=development
PORT=5000
APP_URL=https://yourdomain.com
FRONTEND_URL=http://localhost:3000

# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/automation_chatflow"

# JWT
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRES_IN=7d

# Redis (optional)
REDIS_URL="redis://localhost:6379"

# Meta WhatsApp Cloud API
META_ACCESS_TOKEN=EAAxxxx...
META_WEBHOOK_VERIFY_TOKEN=your-webhook-verify-token

# Groq AI (free at groq.com)
GROQ_API_KEY=gsk_xxxx

# Razorpay
RAZORPAY_KEY_ID=rzp_test_xxx
RAZORPAY_KEY_SECRET=xxx
RAZORPAY_WEBHOOK_SECRET=your-webhook-secret

# WhatsApp API
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
```

---

## 🏗️ Architecture

```
chatflow_final/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma       # 15 models (+ ProcessedMessage for dedup)
│   └── src/
│       ├── controllers/
│       │   ├── webhook.controller.js    # Interactive msg handling + dedup + sig verify
│       │   ├── broadcast.controller.js  # maxBroadcasts now enforced
│       │   └── ...
│       ├── services/
│       │   ├── conversation.service.js  # NEW: selection-based conversation engine
│       │   ├── whatsapp.service.js      # sendList(), sendButtons() added
│       │   ├── flow.service.js          # button_message, list_message nodes added
│       │   └── ...
│       └── jobs/
│           └── index.js  # + subscription expiry cron, fixed low stock alert
└── frontend/
    └── src/
        └── pages/
            ├── flows/FlowBuilder.jsx   # + Button Message, List Menu node types
            └── settings/Settings.jsx  # Fixed billing labels, Meta disclaimer
```

---

## 📊 Plan Limits (Enforced)

| | Starter | Growth | Pro |
|---|---|---|---|
| Price | ₹999/mo | ₹2,499/mo | ₹4,999/mo |
| Products | 50 | 500 | Unlimited |
| Staff | 1 | 5 | 20 |
| Broadcasts/mo | 5 | 50 | Unlimited |
| Recipients/mo | 500 | 5,000 | Unlimited |

**Broadcasts/mo** = number of broadcast campaigns you can create per month (enforced on create).  
**Recipients/mo** = total customers reached across all broadcasts (enforced on send).  
Meta API messaging costs are billed separately by Meta on your own Meta account.

---

## 🔧 Production Deployment Checklist

1. Set `NODE_ENV=production`
2. Generate a strong `JWT_SECRET` (64+ chars random)
3. Use live Razorpay keys (`rzp_live_...`)
4. Complete Meta Business Verification
5. Add your WhatsApp App Secret in Settings for webhook security
6. Use Supabase/Neon for PostgreSQL (automatic backups)
7. Use Upstash for Redis
8. Set up PM2 for process management
9. Enable HTTPS (Nginx/Cloudflare)
10. Move uploads to Cloudinary/S3 (local uploads reset on redeploy)
