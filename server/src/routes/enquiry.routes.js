const express = require('express');
const router = express.Router();
const { auth, requireRole } = require('../middleware/auth.middleware');
const c = require('../controllers/enquiry.controller');

const owner = requireRole('owner', 'super_admin', 'admin');

// Templates
router.get('/templates',          auth, c.listTemplates);
router.get('/templates/:id',      auth, c.getTemplate);
router.post('/templates',         auth, owner, c.createTemplate);
router.put('/templates/:id',      auth, owner, c.updateTemplate);
router.delete('/templates/:id',   auth, owner, c.deleteTemplate);

// Campaigns
router.get('/campaigns',              auth, c.listCampaigns);
router.get('/campaigns/:id',          auth, c.getCampaign);
router.post('/campaigns',             auth, owner, c.createCampaign);
router.post('/campaigns/:id/send',    auth, owner, c.sendCampaign);
router.delete('/campaigns/:id',       auth, owner, c.deleteCampaign);
router.post('/preview-recipients',    auth, c.previewRecipients);

// Responses
router.get('/responses',                         auth, c.listResponses);
router.get('/campaigns/:campaignId/export.csv',  auth, c.exportResponsesCsv);

module.exports = router;
