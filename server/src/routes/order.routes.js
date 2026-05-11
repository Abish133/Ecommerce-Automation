const express = require('express');
const router = express.Router();
const { getOrders, createOrder, updateOrderStatus, getOrderTimeline, generateInvoice, bulkUpdateOrderStatus } = require('../controllers/controllers');
const { exportOrders } = require('../controllers/export.controller');
const { auth } = require('../middleware/auth.middleware');

router.get('/', auth, getOrders);
router.get('/export', auth, exportOrders);
router.post('/', auth, createOrder);
router.put('/bulk-status', auth, bulkUpdateOrderStatus);
router.put('/:id/status', auth, updateOrderStatus);
router.get('/:id/timeline', auth, getOrderTimeline);
router.post('/:id/invoice', auth, generateInvoice);

module.exports = router;
