require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./config/logger');

const app = express();

app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rate limiting
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }));
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: 500 }));

// Core routes
app.use('/api/auth',         require('./routes/auth.routes'));
app.use('/api/products',     require('./routes/product.routes'));
app.use('/api/orders',       require('./routes/order.routes'));
app.use('/api/customers',    require('./routes/customer.routes'));
app.use('/api/broadcasts',   require('./routes/broadcast.routes'));
app.use('/api/keywords',     require('./routes/keyword.routes'));
app.use('/api/flows',        require('./routes/flow.routes'));
app.use('/api/templates',    require('./routes/template.routes'));
app.use('/api/bot',          require('./routes/bot.routes'));
app.use('/api/analytics',    require('./routes/analytics.routes'));
app.use('/api/business',     require('./routes/business.routes'));
app.use('/api/subscription', require('./routes/subscription.routes'));
app.use('/api/webhook',      require('./routes/webhook.routes'));
app.use('/api/support',      require('./routes/support.routes'));
app.use('/api/admin',        require('./routes/superadmin.routes'));

// E-Commerce routes (reviews, coupons, catalogs, bundles, wishlists, enquiries, loyalty)
app.use('/api/ecommerce',    require('./routes/ecommerce.routes'));
app.use('/api/enquiry',      require('./routes/enquiry.routes'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));
app.get('/api/razorpay-key', (req, res) => res.json({ keyId: process.env.RAZORPAY_KEY_ID || '' }));

app.use(errorHandler);
module.exports = app;
