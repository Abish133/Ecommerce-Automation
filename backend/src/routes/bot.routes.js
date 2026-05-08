const express = require('express');
const router = express.Router();
const { prisma } = require('../config/database');
const { auth } = require('../middleware/auth.middleware');

router.get('/', auth, async (req, res, next) => {
  try {
    const items = await prisma.flow.findMany({ where: { businessId: req.businessId } });
    res.json(items);
  } catch(e) { next(e); }
});
router.post('/', auth, async (req, res, next) => {
  try {
    const item = await prisma.flow.create({ data: { businessId: req.businessId, ...req.body } });
    res.status(201).json(item);
  } catch(e) { next(e); }
});
router.put('/:id', auth, async (req, res, next) => {
  try {
    const item = await prisma.flow.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(item);
  } catch(e) { next(e); }
});
router.delete('/:id', auth, async (req, res, next) => {
  try {
    await prisma.flow.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Deleted' });
  } catch(e) { next(e); }
});

module.exports = router;
