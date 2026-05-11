const { prisma } = require('../config/database');

const getTemplates = async (req, res, next) => {
  try {
    const templates = await prisma.template.findMany({
      where: { businessId: req.businessId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(templates);
  } catch (e) { next(e); }
};

const createTemplate = async (req, res, next) => {
  try {
    const { name, language, category, components, status } = req.body;
    
    // In production, this would call Meta API to create the template
    // For this MVP, we just store it locally assuming the user created it in Meta Business Manager
    const template = await prisma.template.create({
      data: {
        businessId: req.businessId,
        name,
        language: language || 'en',
        category: category || 'MARKETING',
        components: components || [],
        status: status || 'APPROVED',
      },
    });
    
    res.status(201).json(template);
  } catch (e) { 
    if (e.code === 'P2002') return res.status(400).json({ error: 'Template with this name and language already exists' });
    next(e); 
  }
};

const deleteTemplate = async (req, res, next) => {
  try {
    await prisma.template.delete({
      where: { id: req.params.id, businessId: req.businessId },
    });
    res.json({ success: true });
  } catch (e) { 
    if (e.code === 'P2025') return res.status(400).json({ error: 'Template not found' });
    next(e); 
  }
};

module.exports = {
  getTemplates,
  createTemplate,
  deleteTemplate
};
