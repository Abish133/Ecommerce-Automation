# ChatFlow — E-Commerce User Manual

## Table of Contents
1. [Getting Started](#1-getting-started)
2. [Dashboard](#2-dashboard)
3. [Products](#3-products)
4. [Orders](#4-orders)
5. [Customers](#5-customers)
6. [Broadcasts](#6-broadcasts)
7. [Keywords](#7-keywords)
8. [Flow Builder](#8-flow-builder)
9. [Analytics](#9-analytics)
10. [Settings](#10-settings)
11. [WhatsApp Automation](#11-whatsapp-automation)
12. [Plan Features](#12-plan-features)
13. [Common Scenarios](#13-common-scenarios)

---

## 1. Getting Started

### First Login
1. Open `http://localhost:5173` in your browser
2. Use one of the demo logins or register a new business
3. After login, you land on the **Dashboard**

### Demo Accounts
| Business Type | Email | Password | Plan |
|---|---|---|---|
| TechZone Electronics | techzone@chatflow.demo | techzone123 | Starter |
| StyleHub Fashion | stylehub@chatflow.demo | stylehub123 | Growth |
| HomeNest Living | homenest@chatflow.demo | homenest123 | Pro |
| Staff Account | staff@stylehub.demo | staff123 | — |

### Sidebar Navigation
- Click the **◀** button to collapse the sidebar for more screen space
- Click the **CF** logo when collapsed to expand it
- Locked features (🔒) require a higher plan — click to see upgrade options

---

## 2. Dashboard

The Dashboard gives you a real-time overview of your business.

### What you'll see:
- **Revenue cards** — This month's revenue vs last month (with % growth)
- **Order count** — Orders this month with growth indicator
- **Customer count** — Total and new customers this month
- **Product status** — Active products and low-stock count
- **Alert banners** — Low stock warnings and pending order reminders
- **Recent orders** — Last 5 orders with status
- **Top products** — Best-selling products with visual bar chart
- **Quick actions** — One-click to common tasks

### Tips:
- Red/amber alert banners at the top need immediate attention
- Click "View all →" links to go to the full page
- Quick actions at the bottom right give shortcut access

---

## 3. Products

### Creating a Product Category (Type)
Before adding products, create the right category with custom attributes:

1. Click **+ New Category** button
2. Enter category name (e.g. "Clothing", "Grocery", "Services")
3. Add an emoji icon (e.g. 👕, 🥦, 💇)
4. Add **Custom Attributes** — these become form fields when adding products:
   - **Text** field — free text input (e.g. "color", "origin")
   - **Dropdown** — select from options (e.g. size: S, M, L, XL)
   - **Number** — numeric value (e.g. weight in grams)
5. Mark which attributes are **Required**
6. Click **Create**

**Example for Clothing:**
- size (Dropdown: XS, S, M, L, XL, XXL)
- color (Text)
- material (Dropdown: Cotton, Polyester, Silk)
- gender (Dropdown: Men, Women, Kids, Unisex)

**Example for Electronics:**
- brand (Text)
- warranty (Dropdown: 6 months, 1 year, 2 years)
- color (Text)

### Adding a Product
1. Click **+ Add Product**
2. Select a **Category** — the form will show that category's custom attributes
3. Fill in: Name, Price, Compare Price (for strike-through), Stock, SKU
4. Upload an **image** — automatically compressed to WebP for fast loading
5. Fill in the **dynamic attributes** for the chosen category
6. Click **Save**

**Auto-hide:** When stock reaches 0, the product is automatically hidden from customers. When you restock, activate it manually by clicking the Active/Hidden badge.

### Bulk Upload via Excel
(Growth+ plan required)

1. Click **📤 Bulk Upload**
2. Select the product category
3. Upload any `.xlsx` or `.csv` file — **AI automatically maps your column names** to the right fields
4. Any column that doesn't match standard fields gets saved as a custom attribute
5. Products with price > 0 are imported; others are skipped

**Supported column names (AI will match these even with typos):**
`name`, `price`, `stock`, `description`, `sku`, `unit`, `weight`, `color`, `size`, etc.

### Stock Management
- **Green stock** — Plenty of stock
- **Amber "Low"** — Below the alert threshold (set per product, default: 5)
- **Red "Out"** — Zero stock, product is auto-hidden
- **Toggle Active/Hidden** — Click the badge to manually show/hide a product

---

## 4. Orders

### Creating a Manual Order
1. Click **+ New Order**
2. Select a **Customer** from the dropdown (or they appear automatically from WhatsApp)
3. Add **Items** — select product and quantity. Real-time price calculation shown
4. Set **Discount**, **Tax**, **Delivery charge**
5. Choose **Payment Method** — COD, Online, or WhatsApp Pay
6. Add delivery address and any notes
7. Click **Create Order**

**What happens automatically:**
- Stock is deducted from each product
- If any product reaches 0 stock, it's auto-hidden
- Customer's order count and total spend is updated
- Customer is marked as "returning" (no longer "new")

### Order Status Flow
```
Pending → Confirmed → Processing → Shipped/Ready → Delivered
                                          ↘ Cancelled
                                          ↘ Returned
```

### Cancelling or Returning an Order
1. Find the order and click **Update**
2. Change status to **Cancelled** or **Returned**
3. Add a reason (required — helps you track reasons)
4. Click **Update**

**What happens automatically:**
- Stock is restocked for all items in the order
- If stock goes above 0, products are re-activated
- Customer's order count and spend are adjusted

### Generating an Invoice
Click the 🧾 icon next to any order. A PDF invoice is generated and opens in a new tab. It includes:
- Business name and details
- Customer information
- All items with prices
- Subtotal, discount, tax, delivery, and total
- Order status and payment status

---

## 5. Customers

### How Customers Are Created
Customers are **automatically created** when they message your WhatsApp business number for the first time. You don't need to add them manually.

- **New customer** (blue badge) — First time messaging
- **Returning customer** (green badge) — Has placed at least one order

### Customer Profile
Click **View** on any customer to see:
- Contact details
- Total orders and total spent
- Last order date
- Notes (you can add private notes)

### Customer Notes
Use notes to track preferences, special requirements, or important information about a customer. Only visible to your team.

---

## 6. Broadcasts

(Growth+ plan required)

### Creating a Broadcast
1. Click **+ New Broadcast**
2. Enter a name (for your reference only)
3. Choose **Target Audience**:
   - **All Customers** — Everyone who has messaged you
   - **New Customers** — First-time customers only
   - **Returning Customers** — Customers who've ordered before
4. Write your message OR use AI to generate one
5. Optionally schedule for a future date/time
6. Click **Create Broadcast**

### AI Message Generator
(Requires Groq API key configured in .env)

1. In the broadcast form, find the **✨ AI Message Generator** section
2. Type a topic: "Diwali sale 40% off", "New product arrivals", "Weekend special offer"
3. Click **✨ Generate**
4. AI creates a WhatsApp-formatted message instantly
5. Edit as needed before sending

### Sending a Broadcast
After creating, click **▶ Send** next to the broadcast. The system will:
1. Find all customers matching your segment
2. Send messages one by one (with a small delay to avoid spam limits)
3. Show sent/failed counts when complete

**Important:** Only send broadcasts to customers who have opted in by messaging you first (WhatsApp policy).

### WhatsApp Formatting in Messages
- `*text*` → **bold**
- `_text_` → *italic*
- `~text~` → ~~strikethrough~~
- Use line breaks to structure your message

---

## 7. Keywords

Keywords are **trigger words** that customers can send to get automatic replies.

### Adding a Keyword
1. Click **+ Add Keyword**
2. Enter the keyword (e.g. "hi", "menu", "price", "hours")
3. Choose match type:
   - **Contains** — Reply when message *contains* this word
   - **Exact** — Reply only if the message is *exactly* this word
4. Write the auto-reply message
5. Toggle **Active** on
6. Click **Save**

### Example Keywords to Create
| Keyword | Match | Response |
|---|---|---|
| hi | Exact | Welcome message + menu |
| menu | Contains | List of products/services |
| price | Contains | Price list |
| timings | Contains | Opening hours |
| location | Contains | Address + Google Maps link |
| return | Contains | Return policy |
| track | Contains | How to track orders |

### Tips
- "hi", "hello", "hey" should all be separate keywords (or use "contains" for broader matching)
- Keep responses short and clear — WhatsApp messages should be scannable
- Use *bold* for important info like prices or names
- Always include a call-to-action (e.g. "Reply MENU for our full list")

---

## 8. Flow Builder

(Growth+ plan required)

The Flow Builder lets you visually design automated WhatsApp conversation journeys.

### Creating a Flow
1. Click **+ New** in the flows panel
2. Name your flow (e.g. "New Customer Onboarding")
3. Select a **Trigger Event**:
   - New Customer, Keyword Match, Order Placed, etc.
4. Click **Create Flow** — a canvas opens with default nodes

### Building Your Flow
The canvas has a **left panel** (flow list) and a **right canvas** (visual editor).

**Node Types:**
- ⚡ **Trigger** — The starting point (cannot be deleted)
- 💬 **Message** — Sends a WhatsApp message to the customer
- 🔀 **Condition** — Branch the flow based on a condition
- ⚙️ **Action** — Perform an operation (tag customer, notify owner)
- ⏱ **Delay** — Wait before the next step
- 🔴 **End** — Stop the flow

### Adding Nodes
Click any node type in the left palette to add it to the canvas. It appears below the last node.

### Editing a Node
**Double-click** any node to open the edit panel. You can:
- Change the node label (shown on canvas)
- Change the node content (message text, condition logic, etc.)
- Delete the node

### Connecting Nodes
Drag from a node's **bottom handle** to another node's **top handle** to create an arrow (connection).

### Saving
Click **💾 Save** in the toolbar. Flows are saved with all node positions, connections, and content.

### Activating/Pausing
Click the **ON/OFF** toggle next to any flow in the list. Active flows trigger automatically based on their trigger event.

---

## 9. Analytics

(Growth+ plan required)

### Dashboard Metrics
- **Total Revenue** — Sum of all paid orders
- **This Month's Revenue** — With % growth vs last month
- **Orders** — Total and monthly with growth
- **Customers** — Total and new this month
- **Pending Orders** — Orders needing action

### Revenue Chart
Shows daily revenue for the last 7, 30, or 90 days. Use the buttons at the top right to switch periods.

### Top Products
Bar chart showing your best-selling products by quantity sold.

### Stock Status
Visual breakdown of active, low-stock, and out-of-stock products.

---

## 10. Settings

### Business Tab
- Upload business logo (auto-compressed)
- Set business name, phone, and address
- Set **Low Stock Threshold** — when to trigger low stock alerts (default: 5 units)

### WhatsApp Tab
Configure your WhatsApp Business API:
1. Get credentials from Meta for Developers
2. Enter Phone Number ID, Access Token, Webhook Token
3. Set your webhook URL in Meta's portal
4. Save

### Billing Tab
View your current plan and upgrade to a higher plan:
1. Click **Upgrade to [Plan Name] →**
2. A payment modal opens (Razorpay)
3. In **test mode**, enter test card: `4111 1111 1111 1111`, any future date, any CVV
4. Payment is verified and your plan upgrades instantly
5. New features are available immediately — no restart needed

**Test Card Details (Razorpay Test Mode):**
- Card: `4111 1111 1111 1111`
- Expiry: Any future date (e.g. 12/26)
- CVV: Any 3 digits (e.g. 123)
- Name: Any name

### Staff Tab
Add team members with limited access:

**Roles:**
- **Owner** — Full access to everything
- **Staff** — Access only to selected screens
- **Analytics** — Read-only access to analytics only

**Permissions** (for Staff role):
Check which screens they can access: Products, Orders, Customers, Appointments, Broadcasts, Keywords, Analytics

### Security Tab
Change your account password. Minimum 6 characters required.

---

## 11. WhatsApp Automation

### How It Works
When a customer messages your WhatsApp Business number:

1. **New customer?** → Welcome message + add to customer list
2. **Keywords match?** → Send the keyword auto-reply
3. **AI enabled (Pro)?** → AI generates a contextual response
4. **Default** → Send a polite holding message

### Setting Up Webhooks
1. In Meta Developer portal, add webhook: `https://yourdomain.com/api/webhook`
2. Subscribe to `messages` events
3. Set verify token to match what's in your Settings → WhatsApp tab
4. Save

### Testing Locally
Use [ngrok](https://ngrok.com) (free) to expose your local server:
```bash
ngrok http 5000
# Copy the HTTPS URL, use as your webhook URL
```

---

## 12. Plan Features

| Feature | Starter | Growth | Pro |
|---|---|---|---|
| WhatsApp Chatbot | ✓ | ✓ | ✓ |
| Keyword Auto-Reply | ✓ | ✓ | ✓ |
| Order Management | ✓ | ✓ | ✓ |
| Customer CRM | ✓ | ✓ | ✓ |
| Product Catalog | ✓ | ✓ | ✓ |
| Broadcasts | — | ✓ | ✓ |
| Analytics Dashboard | — | ✓ | ✓ |
| Flow Builder | — | ✓ | ✓ |
| Bulk Product Upload | — | ✓ | ✓ |
| AI Auto-Replies | — | — | ✓ |
| Multi-Staff Accounts | 1 | 5 | 20 |
| Max Products | 50 | 500 | Unlimited |
| Price | ₹999/mo | ₹2,499/mo | ₹4,999/mo |

---

## 13. Common Scenarios

### Scenario: Electronics Store

**Setup:**
1. Create product type "Electronics" with attributes: brand, warranty, color
2. Add all products (phones, laptops, accessories)
3. Add keywords: "hi" → welcome, "menu" → product categories, "warranty" → warranty info, "price" → price list
4. Enable product catalog

**Daily flow:**
- Customer sends "hi" → Gets welcome + main menu
- Customer asks "do you have iPhone 15?" → AI responds (Pro) or keyword matches
- Staff creates order manually in the app
- Order dispatched → Update status to "Shipped"
- On delivery → Update to "Delivered"

### Scenario: Fashion Store

**Setup:**
1. Create "Clothing" type (size, color, material, gender, fit)
2. Create "Footwear" type (size, color, material)
3. Enable AI responses (Pro plan)
4. Set up broadcasts for sales announcements
5. Add keywords: "size guide", "return policy", "track order"

**Daily flow:**
- Customer sends "hi" → AI responds with brand intro
- Customer asks "do you have XL in white?" → AI confirms from catalog
- Customer orders → Order created with size/color attributes saved
- Customer wants to return → WhatsApp "return" → Gets return policy automatically

**Bulk upload:**
- Export products from another system to Excel
- Upload via Bulk Upload — AI maps columns automatically

### Scenario: New Customer Experience
When any customer messages for the first time:
1. They are auto-created in your Customers list
2. They're marked as "New" customer
3. If you have a "new_customer" Flow active → flow triggers
4. Otherwise, a default welcome message is sent
5. After their first order, they become "Returning" customer

