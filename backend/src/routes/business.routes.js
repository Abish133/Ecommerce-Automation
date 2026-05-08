const express = require('express');
const router = express.Router();
const multer = require('multer');
const { getBusiness, updateBusiness, testWhatsApp } = require('../controllers/controllers');
const { auth, requireRole } = require('../middleware/auth.middleware');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', auth, getBusiness);
router.put('/', auth, requireRole('owner', 'super_admin'), upload.single('logo'), updateBusiness);
router.post('/test-whatsapp', auth, requireRole('owner', 'super_admin'), testWhatsApp);

module.exports = router;
