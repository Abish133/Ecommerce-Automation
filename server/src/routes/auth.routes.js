const express = require('express');
const router = express.Router();
const { register, login, me, changePassword, createStaff, getStaff, updateStaff } = require('../controllers/auth.controller');
const { auth, requireRole } = require('../middleware/auth.middleware');

router.post('/register', register);
router.post('/login', login);
router.get('/me', auth, me);
router.put('/password', auth, changePassword);
router.get('/staff', auth, requireRole('owner', 'super_admin'), getStaff);
router.post('/staff', auth, requireRole('owner', 'super_admin'), createStaff);
router.put('/staff/:id', auth, requireRole('owner', 'super_admin'), updateStaff);

module.exports = router;
