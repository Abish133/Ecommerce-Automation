const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('🧹 Cleaning all seeded data...');
  // Order: delete dependents first
  await prisma.loyaltyTransaction.deleteMany({});
  await prisma.couponUsage.deleteMany({});
  await prisma.abandonedCart.deleteMany({});
  await prisma.wishlist.deleteMany({});
  await prisma.bulkEnquiry.deleteMany({});
  await prisma.review.deleteMany({});
  await prisma.orderStatusLog.deleteMany({});
  await prisma.orderItem.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.stockLog.deleteMany({});
  await prisma.productBundleItem.deleteMany({});
  await prisma.productBundle.deleteMany({});
  await prisma.product.deleteMany({});
  await prisma.productType.deleteMany({});
  await prisma.catalog.deleteMany({});
  await prisma.coupon.deleteMany({});
  await prisma.conversation.deleteMany({});
  await prisma.flowExecution.deleteMany({});
  await prisma.flow.deleteMany({});
  await prisma.supportMessage.deleteMany({});
  await prisma.supportSession.deleteMany({});
  await prisma.broadcast.deleteMany({});
  await prisma.keyword.deleteMany({});
  await prisma.template.deleteMany({});
  await prisma.customer.deleteMany({});
  await prisma.aiUsage.deleteMany({});
  await prisma.subscription.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.business.deleteMany({});
  await prisma.processedMessage.deleteMany({});
  console.log('✅ All data cleared.');
}

main().catch(console.error).finally(() => prisma.$disconnect());
