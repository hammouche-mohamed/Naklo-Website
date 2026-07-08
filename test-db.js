const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("Testing Prisma MenuItem update...");
  try {
    const item = await prisma.menuItem.findFirst();
    if (!item) {
      console.log("No menu items found to test.");
      return;
    }
    console.log(`Found item: ${item.name} (ID: ${item.id})`);
    
    const updated = await prisma.menuItem.update({
      where: { id: item.id },
      data: {
        name: item.name,
        price: item.price,
      }
    });
    console.log("✅ Basic update succeeded!", updated.id);
  } catch (error) {
    console.error("❌ Update failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
