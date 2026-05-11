const { prisma } = require('../config/database');

const getKeywords = async (req, res, next) => {
  try {
    const keywords = await prisma.keyword.findMany({ where: { businessId: req.businessId }, orderBy: { triggerCount: 'desc' } });
    res.json(keywords);
  } catch (e) { next(e); }
};

const createKeyword = async (req, res, next) => {
  try {
    const kw = await prisma.keyword.create({ data: { businessId: req.businessId, ...req.body } });
    res.status(201).json(kw);
  } catch (e) { next(e); }
};

const updateKeyword = async (req, res, next) => {
  try {
    const kw = await prisma.keyword.update({ where: { id: req.params.id, businessId: req.businessId }, data: req.body });
    res.json(kw);
  } catch (e) { next(e); }
};

const deleteKeyword = async (req, res, next) => {
  try {
    await prisma.keyword.delete({ where: { id: req.params.id, businessId: req.businessId } });
    res.json({ message: 'Keyword deleted' });
  } catch (e) { next(e); }
};

module.exports = { getKeywords, createKeyword, updateKeyword, deleteKeyword };
