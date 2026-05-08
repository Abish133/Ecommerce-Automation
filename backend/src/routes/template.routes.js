const express = require('express');
const { auth } = require('../middleware/auth.middleware');
const router = express.Router();
const controller = require('../controllers/template.controller');

router.use(auth);

router.get('/', controller.getTemplates);
router.post('/', controller.createTemplate);
router.delete('/:id', controller.deleteTemplate);

module.exports = router;
