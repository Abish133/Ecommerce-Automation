const express = require('express');
const router = express.Router();
const { getKeywords, createKeyword, updateKeyword, deleteKeyword } = require('../controllers/keyword.controller');
const { auth } = require('../middleware/auth.middleware');

router.get('/', auth, getKeywords);
router.post('/', auth, createKeyword);
router.put('/:id', auth, updateKeyword);
router.delete('/:id', auth, deleteKeyword);

module.exports = router;
