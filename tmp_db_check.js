const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const restaurants = await prisma.restaurant.findMany({ select: { id: true, name: true, slug: true, active: true }, take: 20 });
    const users = await prisma.user.findMany({ select: { id: true, email: true, role: true, restaurantId: true }, take: 40 });
    const notifications = await prisma.notification.findMany({ select: { id: true, restaurantId: true, type: true }, take: 20 });
    console.log(JSON.stringify({ restaurants, users, notifications }, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();