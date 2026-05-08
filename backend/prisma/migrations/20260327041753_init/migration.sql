-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "exchangeImage" TEXT,
ADD COLUMN     "returnImage" TEXT;

-- AlterTable
ALTER TABLE "StockLog" ADD COLUMN     "notes" TEXT;
