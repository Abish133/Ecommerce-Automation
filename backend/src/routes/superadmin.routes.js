const express = require('express');
const router = express.Router();
const { superAdminLogin, getAllBusinesses, getBusinessDetail, createBusiness, toggleBusiness, changePlan, impersonateBusiness, getStats } = require('../controllers/superadmin.controller');
const { superAdmin } = require('../middleware/auth.middleware');

router.post('/login', superAdminLogin);
router.get('/stats', superAdmin, getStats);
router.get('/businesses', superAdmin, getAllBusinesses);
router.get('/businesses/:id', superAdmin, getBusinessDetail);
router.post('/businesses', superAdmin, createBusiness);
router.put('/businesses/:id/toggle', superAdmin, toggleBusiness);
router.put('/businesses/:id/plan', superAdmin, changePlan);
router.post('/businesses/:id/impersonate', superAdmin, impersonateBusiness);

module.exports = router;
