-- E-Commerce Full Migration
-- Adds: Catalog, ProductBundle, Review, Coupon, Wishlist, BulkEnquiry, AbandonedCart, LoyaltyTransaction
-- Updates: Business, Product, Customer, Order, OrderItem tables

-- ─── Business: new e-commerce fields ─────────────────────────────────────────
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "currencySymbol" TEXT NOT NULL DEFAULT '₹';
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "catalogEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "reviewsEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "loyaltyEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "loyaltyPointsRate" DOUBLE PRECISION NOT NULL DEFAULT 1;
ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "loyaltyRedeemRate" DOUBLE PRECISION NOT NULL DEFAULT 100;
ALTER TABLE "Business" ALTER COLUMN "businessType" SET DEFAULT 'ecommerce';

-- ─── Product: new fields ──────────────────────────────────────────────────────
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shortDesc" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "costPrice" DOUBLE PRECISION;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "barcode" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "images" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isFeatured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "weight" DOUBLE PRECISION;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "hsn" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "catalogId" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "avgRating" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "totalReviews" INTEGER NOT NULL DEFAULT 0;

-- ─── Customer: new fields ─────────────────────────────────────────────────────
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "pincode" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "loyaltyPoints" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "segment" TEXT NOT NULL DEFAULT 'new';
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "acquisitionSource" TEXT NOT NULL DEFAULT 'whatsapp';
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "birthDate" TIMESTAMP;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "gender" TEXT;

-- ─── Order: new fields ────────────────────────────────────────────────────────
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "couponDiscount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "couponId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "loyaltyDiscount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "loyaltyPointsEarned" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "loyaltyPointsRedeemed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "shippingProvider" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "reviewRequested" BOOLEAN NOT NULL DEFAULT false;

-- ─── OrderItem: new fields ────────────────────────────────────────────────────
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "bundleId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "sku" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "OrderItem" ALTER COLUMN "productId" DROP NOT NULL;

-- ─── Catalog ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Catalog" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "coverImage" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "isPublic" BOOLEAN NOT NULL DEFAULT true,
  "shareToken" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "viewCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "Catalog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Catalog_shareToken_key" ON "Catalog"("shareToken");
ALTER TABLE "Catalog" ADD CONSTRAINT IF NOT EXISTS "Catalog_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "Product" ADD CONSTRAINT IF NOT EXISTS "Product_catalogId_fkey" FOREIGN KEY ("catalogId") REFERENCES "Catalog"("id");

-- ─── ProductBundle ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "ProductBundle" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "image" TEXT,
  "price" DOUBLE PRECISION NOT NULL,
  "comparePrice" DOUBLE PRECISION,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "ProductBundle_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "ProductBundle" ADD CONSTRAINT IF NOT EXISTS "ProductBundle_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");

CREATE TABLE IF NOT EXISTS "ProductBundleItem" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "bundleId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "ProductBundleItem_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "ProductBundleItem" ADD CONSTRAINT IF NOT EXISTS "ProductBundleItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "ProductBundle"("id");
ALTER TABLE "ProductBundleItem" ADD CONSTRAINT IF NOT EXISTS "ProductBundleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id");
ALTER TABLE "OrderItem" ADD CONSTRAINT IF NOT EXISTS "OrderItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "ProductBundle"("id");

-- ─── Review ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Review" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "orderId" TEXT,
  "rating" INTEGER NOT NULL,
  "title" TEXT,
  "comment" TEXT,
  "images" JSONB NOT NULL DEFAULT '[]',
  "isVerified" BOOLEAN NOT NULL DEFAULT false,
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "ownerReply" TEXT,
  "helpfulCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Review" ADD CONSTRAINT IF NOT EXISTS "Review_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "Review" ADD CONSTRAINT IF NOT EXISTS "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id");
ALTER TABLE "Review" ADD CONSTRAINT IF NOT EXISTS "Review_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id");

-- ─── Coupon ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Coupon" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'percentage',
  "value" DOUBLE PRECISION NOT NULL,
  "minOrderAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "maxDiscount" DOUBLE PRECISION,
  "usageLimit" INTEGER,
  "usedCount" INTEGER NOT NULL DEFAULT 0,
  "perCustomerLimit" INTEGER NOT NULL DEFAULT 1,
  "validFrom" TIMESTAMP NOT NULL DEFAULT NOW(),
  "validTill" TIMESTAMP NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "applicableTo" TEXT NOT NULL DEFAULT 'all',
  "productIds" TEXT[] NOT NULL DEFAULT '{}',
  "categoryIds" TEXT[] NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Coupon_code_businessId_key" ON "Coupon"("code","businessId");
ALTER TABLE "Coupon" ADD CONSTRAINT IF NOT EXISTS "Coupon_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "Order" ADD CONSTRAINT IF NOT EXISTS "Order_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id");

CREATE TABLE IF NOT EXISTS "CouponUsage" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "couponId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "orderId" TEXT,
  "usedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "CouponUsage_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "CouponUsage" ADD CONSTRAINT IF NOT EXISTS "CouponUsage_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id");
ALTER TABLE "CouponUsage" ADD CONSTRAINT IF NOT EXISTS "CouponUsage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id");

-- ─── Wishlist ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "Wishlist" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "Wishlist_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Wishlist_customerId_productId_key" ON "Wishlist"("customerId","productId");
ALTER TABLE "Wishlist" ADD CONSTRAINT IF NOT EXISTS "Wishlist_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "Wishlist" ADD CONSTRAINT IF NOT EXISTS "Wishlist_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id");
ALTER TABLE "Wishlist" ADD CONSTRAINT IF NOT EXISTS "Wishlist_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id");

-- ─── BulkEnquiry ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "BulkEnquiry" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "customerId" TEXT,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "company" TEXT,
  "items" JSONB NOT NULL,
  "message" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "quotedAmount" DOUBLE PRECISION,
  "notes" TEXT,
  "source" TEXT NOT NULL DEFAULT 'whatsapp',
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "BulkEnquiry_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "BulkEnquiry" ADD CONSTRAINT IF NOT EXISTS "BulkEnquiry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "BulkEnquiry" ADD CONSTRAINT IF NOT EXISTS "BulkEnquiry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id");

-- ─── AbandonedCart ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "AbandonedCart" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "items" JSONB NOT NULL,
  "subtotal" DOUBLE PRECISION NOT NULL,
  "recovered" BOOLEAN NOT NULL DEFAULT false,
  "recoveredAt" TIMESTAMP,
  "reminderSentAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "AbandonedCart_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "AbandonedCart" ADD CONSTRAINT IF NOT EXISTS "AbandonedCart_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "AbandonedCart" ADD CONSTRAINT IF NOT EXISTS "AbandonedCart_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id");

-- ─── LoyaltyTransaction ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "LoyaltyTransaction" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "businessId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "points" INTEGER NOT NULL,
  "balance" INTEGER NOT NULL,
  "reference" TEXT,
  "note" TEXT,
  "expiresAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT "LoyaltyTransaction_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "LoyaltyTransaction" ADD CONSTRAINT IF NOT EXISTS "LoyaltyTransaction_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id");
ALTER TABLE "LoyaltyTransaction" ADD CONSTRAINT IF NOT EXISTS "LoyaltyTransaction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id");
