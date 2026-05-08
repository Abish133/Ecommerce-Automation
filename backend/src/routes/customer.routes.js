const express = require('express');
const router = express.Router();
const { getCustomers, getCustomerDetail, updateCustomer } = require('../controllers/controllers');
const { exportCustomers } = require('../controllers/export.controller');
const { auth } = require('../middleware/auth.middleware');
const { prisma } = require('../config/database');

router.get('/', auth, getCustomers);
router.get('/export', auth, exportCustomers);
router.get('/:id', auth, getCustomerDetail);
router.put('/:id', auth, updateCustomer);
router.post('/:id/block', auth, async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: req.params.id, businessId: req.businessId } });
    if (!c) return res.status(404).json({ error: 'Not found' });
    const updated = await prisma.customer.update({ where: { id: req.params.id }, data: { isBlocked: !c.isBlocked } });
    res.json({ isBlocked: updated.isBlocked });
  } catch (e) { next(e); }
});
router.get('/:id/conversations', auth, async (req, res, next) => {
  try {
    const convs = await prisma.conversation.findMany({
      where: { customerId: req.params.id, businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(convs);
  } catch (e) { next(e); }
});

module.exports = router;
