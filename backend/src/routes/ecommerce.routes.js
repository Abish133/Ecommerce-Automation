const express = require('express');
const router = express.Router();
const multer = require('multer');
const { auth } = require('../middleware/auth.middleware');
const {
  getReviews, createReview, updateReview, deleteReview,
  getCoupons, createCoupon, updateCoupon, deleteCoupon, validateCoupon,
  getCatalogs, createCatalog, updateCatalog, deleteCatalog, getCatalogPublic,
  getBulkEnquiries, createBulkEnquiry, updateBulkEnquiry,
  getWishlists,
  getAbandonedCarts,
  getProductBundles, createProductBundle, updateProductBundle,
  getLoyaltyTransactions, adjustLoyaltyPoints,
  addProductImages, removeProductImage,
} = require('../controllers/controllers');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Reviews
router.get('/reviews', auth, getReviews);
router.post('/reviews', auth, createReview);
router.put('/reviews/:id', auth, updateReview);
router.delete('/reviews/:id', auth, deleteReview);

// Coupons
router.get('/coupons', auth, getCoupons);
router.post('/coupons', auth, createCoupon);
router.put('/coupons/:id', auth, updateCoupon);
router.delete('/coupons/:id', auth, deleteCoupon);
router.post('/coupons/validate', auth, validateCoupon);

// Catalogs
router.get('/catalogs', auth, getCatalogs);
router.post('/catalogs', auth, createCatalog);
router.put('/catalogs/:id', auth, updateCatalog);
router.delete('/catalogs/:id', auth, deleteCatalog);
router.get('/catalogs/public/:token', getCatalogPublic); // no auth — public

// Bulk Enquiries
router.get('/bulk-enquiries', auth, getBulkEnquiries);
router.post('/bulk-enquiries', auth, createBulkEnquiry);
router.put('/bulk-enquiries/:id', auth, updateBulkEnquiry);

// Wishlists
router.get('/wishlists', auth, getWishlists);

// Abandoned Carts
router.get('/abandoned-carts', auth, getAbandonedCarts);

// Product Bundles
router.get('/bundles', auth, getProductBundles);
router.post('/bundles', auth, createProductBundle);
router.put('/bundles/:id', auth, updateProductBundle);

// Loyalty
router.get('/loyalty/transactions', auth, getLoyaltyTransactions);
router.post('/loyalty/adjust', auth, adjustLoyaltyPoints);

// Product multi-image
router.post('/products/:id/images', auth, upload.array('images', 10), addProductImages);
router.delete('/products/:id/images', auth, removeProductImage);

module.exports = router;
