const { PrismaClient } = require('./node_modules/.prisma/client');
const p = new PrismaClient();

p.user.findMany({ select: { email: true, role: true, name: true, restaurantId: true } })
  .then(users => {
    console.log('USERS:', JSON.stringify(users, null, 2));
    return p.restaurant.findMany({ select: { id: true, name: true, active: true } });
  })
  .then(rests => {
    console.log('RESTAURANTS:', JSON.stringify(rests, null, 2));
  })
  .catch(e => console.error('DB ERROR:', e.message))
  .finally(() => { p.$disconnect(); });
