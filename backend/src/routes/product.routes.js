const express = require('express');
const router = express.Router();
const multer = require('multer');
const { getProducts, createProduct, updateProduct, deleteProduct, updateProductOrder, bulkUploadProducts, getProductStockLog, getProductTypes, createProductType, updateProductType } = require('../controllers/controllers');
const { auth } = require('../middleware/auth.middleware');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.get('/types', auth, getProductTypes);
router.post('/types', auth, createProductType);
router.put('/types/:id', auth, updateProductType);

router.get('/', auth, getProducts);
router.post('/', auth, upload.single('image'), createProduct);
router.put('/:id', auth, upload.single('image'), updateProduct);
router.delete('/:id', auth, deleteProduct);
router.post('/reorder', auth, updateProductOrder);
router.get('/:id/stock-log', auth, getProductStockLog);
router.post('/bulk-upload', auth, upload.single('file'), bulkUploadProducts);

module.exports = router;
