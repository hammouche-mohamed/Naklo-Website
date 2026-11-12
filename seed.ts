import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Ingredients: required (fixed), default (guest may untick), extras (guest may add, with a price). */
const ing = (required: string[], optional: string[], extras: [string, number][] = []) =>
  JSON.stringify([
    ...required.map((name) => ({ name, kind: "required", price: 0 })),
    ...optional.map((name) => ({ name, kind: "default", price: 0 })),
    ...extras.map(([name, price]) => ({ name, kind: "extra", price })),
  ]);

const INGREDIENTS: Record<string, string> = {
  "Chorba Frik": ing(["Frik", "Agneau"], ["Coriandre", "Pois chiches", "Oignon"], [["Citron", 0], ["Piment", 0], ["Pain maison", 50]]),
  "Couscous Royal": ing(["Semoule", "Agneau", "Merguez"], ["Carottes", "Courgettes", "Navets", "Pois chiches"], [["Harissa", 0], ["Bouillon supplémentaire", 100], ["Portion de viande", 400]]),
  "Tajine Zitoune": ing(["Poulet", "Olives vertes"], ["Citron confit", "Oignon", "Persil"], [["Pommes de terre", 100], ["Pain", 50]]),
  "Merguez": ing(["Merguez d'agneau"], ["Harissa", "Oignon grillé"], [["Frites", 150], ["Œuf", 80]]),
  "Mechoui": ing(["Agneau"], ["Cumin", "Beurre", "Coriandre"], [["Salade", 200], ["Pain", 50]]),
  "Bourak Plate": ing(["Feuilles de brick", "Viande hachée"], ["Persil", "Oignon", "Œuf"], [["Fromage", 100], ["Sauce piquante", 0]]),
};

async function main() {
  // The demo data uses WELL-KNOWN passwords (admin@naklo.dz / naklo2026 ...). Running it on a real server would hand the platform
  // to anyone who has read this file. In production use `npm run admin:create` instead (your own email + a strong password).
  if (process.env.NODE_ENV === "production" && process.env.SEED_ALLOW_DEMO !== "1") {
    console.error("Refusing to seed demo data in production: it contains well-known passwords. Use `npm run admin:create -- you@domain.dz 'a long strong password'`.");
    process.exit(1);
  }
  console.log("🌱 Seeding Naklo database...");

  // ─── Naklo Super Admin ───────────────────────────────────────────
  const adminHash = await bcrypt.hash("naklo2026", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@naklo.dz" },
    update: {},
    create: {
      email: "admin@naklo.dz",
      passwordHash: adminHash,
      name: "Naklo Admin",
      role: "SUPER_ADMIN",
    },
  });
  // ─── Platform Plans ───────────────────────────────────────────────
  const feat = (items: string[]) => JSON.stringify(items);
  // Monthly prices: priceDzd is what restaurants pay, listPriceDzd the "normal" price shown crossed out. 3 / 6 / 12 months = monthly x months.
  const plansData = [
    { id: "SIMPLE", name: "Simple", description: "Pour un petit café ou un snack.", priceDzd: 1500, listPriceDzd: 3000, tags: feat([]), popular: false, maxTables: 10, maxWaiters: 2, customDomain: false,
      features: feat(["Menu QR et commandes à table", "Écran cuisine", "Statistiques de base"]) },
    { id: "PLUS", name: "Plus", description: "Pour un restaurant qui grandit.", priceDzd: 2500, listPriceDzd: 4500, tags: feat([]), popular: false, maxTables: 20, maxWaiters: 3, customDomain: false,
      features: feat(["Tout Simple", "Stock et ingrédients", "Promotions et réservations"]) },
    { id: "PRO", name: "Pro", description: "Tables et serveurs illimités, sans limite de croissance.", priceDzd: 3500, listPriceDzd: 7000, tags: feat(["Recommandé"]), popular: true, maxTables: 0, maxWaiters: 0, customDomain: true,
      features: feat(["Tout Plus", "Adresse web personnalisée", "Support prioritaire"]) },
  ];

  for (const p of plansData) {
    await prisma.platformPlan.upsert({ where: { id: p.id }, update: p, create: p });
  }
  await prisma.platformPlan.deleteMany({ where: { id: { in: ["FREE", "ENTERPRISE"] } } });
  console.log("✅ Platform Plans Seeded!");

  // ─── Demo Restaurant: Dar Zitoun ─────────────────────────────────
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: "dar-zitoun" },
    update: {
      subscriptionTier: "MID",
      subscriptionStatus: "ACTIVE",
      subscriptionStartDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      subscriptionEndDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1),
      subscriptionGracePeriodEnd: null,
      isAccessDisabled: false,
      lastPaymentDate: new Date(),
    },
    create: {
      name: "Dar Zitoun",
      slug: "dar-zitoun",
      coverPhoto: "https://lh3.googleusercontent.com/aida-public/AB6AXuAAkGfxP2f2ygBcscBBkFx6HpN4HPPxlyV_QacaUAhf2v81AFbCtLdapsGccctKWUqELPpyWNRZfxEzXGEdJnfh-Flr_bTPVKQODU4uCc9rklkWVdWq9HiPCx45Wr7SqckyGivhZFiBR_7I6e-YtdcWADc1dvyaj16UNMji9ZLVnSOHyrKc74bdTurfQpZezkXyvunQm-SXpPaKw7Y_j2ltZlsbXXIZFP1Duo9X3NPyT5N4nctoxNsTPLV12ienTY4n-PPrG6jJdDav",
      address: "12 Rue Didouche Mourad, Algiers, Algeria",
      phone: "+213 (0) 21 00 00 00",
      cuisine: "Algerian",
      plan: "PRO",
      planExpiresAt: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000), // 18 days
      adminPassword: await bcrypt.hash("admin123", 10), // demo only — change it from Team & access
      kitchenCode: "KITCHEN123",
      waiterCode: "WAITER123",
      // Subscription initialization
      subscriptionTier: "MID",
      subscriptionStatus: "ACTIVE",
      subscriptionStartDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      subscriptionEndDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1),
      subscriptionGracePeriodEnd: null,
      isAccessDisabled: false,
      lastPaymentDate: new Date(),
    },
  });
  console.log("✅ Restaurant:", restaurant.name, "- Subscription Tier:", restaurant.subscriptionTier);

  // ─── Restaurant Owner ─────────────────────────────────────────────
  const ownerHash = await bcrypt.hash("restaurant123", 12);
  const existingOwner = await prisma.user.findFirst({
    where: {
      OR: [
        { email: "restaurant@darzitoun.dz" },
        { role: "RESTAURANT_OWNER", restaurantId: restaurant.id },
      ],
    },
  });

  const owner = existingOwner
    ? await prisma.user.update({
      where: { id: existingOwner.id },
      data: {
        email: "restaurant@darzitoun.dz",
        passwordHash: ownerHash,
        name: "Chef Karim",
        role: "RESTAURANT_OWNER",
        restaurantId: restaurant.id,
      },
    })
    : await prisma.user.create({
      data: {
        email: "restaurant@darzitoun.dz",
        passwordHash: ownerHash,
        name: "Chef Karim",
        role: "RESTAURANT_OWNER",
        restaurantId: restaurant.id,
      },
    });

  console.log("✅ Owner:", owner.email);

  // ─── Restaurant Settings ──────────────────────────────────────────
  const defaultHours = {
    Monday: { open: true, from: "10:00", to: "22:00" },
    Tuesday: { open: true, from: "10:00", to: "22:00" },
    Wednesday: { open: true, from: "10:00", to: "22:00" },
    Thursday: { open: true, from: "10:00", to: "22:00" },
    Friday: { open: true, from: "12:00", to: "23:00" },
    Saturday: { open: true, from: "12:00", to: "23:00" },
    Sunday: { open: false, from: "10:00", to: "22:00" },
  };

  await prisma.restaurantSettings.upsert({
    where: { restaurantId: restaurant.id },
    update: {},
    create: {
      restaurantId: restaurant.id,
      vatRate: 19.0,
      serviceCharge: 0,
      openingHours: JSON.stringify(defaultHours),
      notifSoundAlerts: true,
    },
  });

  // ─── Categories ───────────────────────────────────────────────────
  const cats = [
    { name: "Starters", nameAr: "مقبلات", nameEn: "Starters", sortOrder: 0 },
    { name: "Mains", nameAr: "أطباق", nameEn: "Mains", sortOrder: 1 },
    { name: "Specials", nameAr: "خاص", nameEn: "Specials", sortOrder: 2 },
    { name: "Desserts", nameAr: "حلويات", nameEn: "Desserts", sortOrder: 3 },
    { name: "Drinks", nameAr: "مشروبات", nameEn: "Drinks", sortOrder: 4 },
  ];

  const createdCats: Record<string, string> = {};
  for (const cat of cats) {
    const existing = await prisma.category.findFirst({
      where: { name: cat.name, restaurantId: restaurant.id },
    });
    const created = existing ?? await prisma.category.create({
      data: { ...cat, restaurantId: restaurant.id },
    });
    createdCats[cat.name] = created.id;
  }
  console.log("✅ Categories seeded");

  // ─── Menu Items ───────────────────────────────────────────────────
  const items = [
    // Starters
    {
      cat: "Starters",
      name: "Chorba Frik", nameAr: "شربة فريك", nameEn: "Cracked Wheat Soup",
      price: 450, description: "Traditional cracked wheat soup with lamb and fresh coriander.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuArDYp3xscOciuqSZFpkykV3PkT-iZlaPQtZvDoHEZb1vVi9skt0Wb8UlOg5m3nfyL_eWkApRbu0_pGGKKorSAFietvhGleUOlJ0Shbsa9jxvNxAzxsSPa5Yu8bgSxPp4hDCzFA-w0txX9kySpfg-5Cm2wreqpzeGZTRloXQwJ_NJd2_LvpyPUyKWOMneUiCcKIMiaM3tVWnAlbtR5Sm_IR6VVGPZfK6DwRMtJf4HxAbc0UtOLWTb-uYLXTorxXtWRffbMo_T5Hbbot",
      tags: JSON.stringify(["halal"]), badges: JSON.stringify([]), available: true,
    },
    // Mains
    {
      cat: "Mains",
      name: "Couscous Royal", nameAr: "كسكس ملكي", nameEn: "Royal Couscous",
      price: 1500, description: "Slow-cooked semolina with seven vegetables and tender lamb.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuCTVw3we7usKq4PVL3Ei5DzjiRosNaDeUFhyuMDRGoAlYhuDQUgucEyzucAOb3YSPMDs7nn_53XqGzdT0bvA1l8oT52pfCUKxgXAXKV_f96ab2Jb_8bJraFUkqU_eBk5cU_SOMK4QUtB1m6juxKrwRtSJwy_ZtZTzYdr2NjPi1AjV3GeuH3p6L6O0RwKhuXh-AoN747q4zG5V_BDpZLTzU_hQUedn2UotSZ4E_KeY1bwsHe-0KMWhzr6Q4SmZGhrWmR14pbu977RLWR",
      tags: JSON.stringify(["halal"]), badges: JSON.stringify(["Popular", "Tradition"]), available: true, stock: 12,
    },
    {
      cat: "Mains",
      name: "Tajine Zitoune", nameAr: "طاجين زيتون", nameEn: "Olive Tajine",
      price: 1200, description: "Braised chicken with green olives, preserved lemon and spices.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuBkAed1rp8w9uXFQcCcVSQ3Uwn1jStn6vBTtoqEco0WxYx2mudIOKVCvS8G9B3Pkpp4xLmekgonW28-G7DPZgg7wgzBMQ8WhL03ZCElnAyXWgOa-G6XYeCl2eOcdsd8yvj_vspPjGFLaLUUH1T1JnPcLvJWHqr_g7FFXemuc6Tm_Q0Ny_BPfAdLuochGAHfcZnVC21dX6FcyMsA6bd0RU7XB5iCxhVVzBvKyC3lrvXA7S3Wc_SaXaPqksgZxDEFwLZLVXcAeVXID0Sq",
      tags: JSON.stringify(["halal", "gluten-free"]), badges: JSON.stringify([]), available: true,
    },
    {
      cat: "Mains",
      name: "Merguez", nameAr: "مرقاز", nameEn: "Spiced Lamb Sausage",
      price: 800, description: "Grilled spiced lamb sausages with harissa and flatbread.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDltSeLMMak6S64yBYtv2s_pucM8QKngOfYDG1UQm6dw1AEX-oZit_jGidVfExntJPPA8PQ85VVt1JeupqpHbpz6hlC3QEz-7mVhpytuoRQcqRGSCI3GYOMh1CDBxA65wECfcKjiGIzI-T5cdHvFQmhR2hYB_TIjog59dOY9nzj5hjV5M9pFszwA8MXc7L09b1ul0lCDVm00FaxD-JzN3r9uU0sxIUp8Rc4Iv5KCdI7wMnWfFVNuElLmRXhuX7xl92nkMu5B_FPkCHl",
      tags: JSON.stringify(["halal", "spicy"]), badges: JSON.stringify([]), available: false,
    },
    // Specials
    {
      cat: "Specials",
      name: "Mechoui", nameAr: "مشوي", nameEn: "Roasted Lamb",
      price: 2800, description: "Whole-roasted lamb seasoned with cumin, coriander and butter — a feast.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuDH6xixZnmzbIRJPTubLAfVPjEI5vriJS7GhMkHVCqncP2hzBwSz7UevwnJtq3WS5evHSBph_YgdLMbNDAsaHnTD2G5-X64AaG0K-wZ3flXkUG8ex9h4mMyW1j4hJQsSbppcg-yHFABRb4_dxJqIlhVx6t_xSVp4bw4pgSstkssREpfP5lakTWnj0yObJ1sBpWsQnIv2Lbp01gWIHjQk7C1kfKc_w5jiVgr3WYsAqb934qTQ03gvkpKOSsnpZYURDBVWJy9xNx9bqRl",
      tags: JSON.stringify(["halal", "gluten-free"]), badges: JSON.stringify(["Chef's Special", "Limited"]), available: true,
    },
    {
      cat: "Specials",
      name: "Bourak Plate", nameAr: "بوراك", nameEn: "Pastry Plate",
      price: 900, description: "6 golden fried pastries stuffed with spiced meat and fresh herbs.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuA3o-QlE3hZBU8471oOMxvEE44TdVkkXMFwN7P24lu0OfPJpg_qA_BGMSJFfio13ShxVvrGJlXzCcaYlbpO0-xdE5RVIJgRx5IQCfMQYvzTLIZO12sjCTthU44ns2lVrOfNUseHnUzarlPvIgNEjhQSMxJ75SRlIVD9-ejUV9tk7LhpU0kDyN6RvMr7caG1cn5Ck0Dg0vmPI-yQBX_SuiwF7GxYMEW3dmH3fSlGCxib9S3YfCvz8micVfxTTQDfU0PKWiIoEwhXOYcW",
      tags: JSON.stringify([]), badges: JSON.stringify([]), available: true,
    },
    // Desserts
    {
      cat: "Desserts",
      name: "Makroud", nameAr: "مقروط", nameEn: "Date Semolina Cookie",
      price: 150, description: "Deep-fried semolina pastry filled with date paste and soaked in honey.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuB8eTpllZNIPncHBh5gBmwgbhQB7gY1J8PZu716kzWAMmTZWLUleZmz3MEeGsr2wpI_O0gJuLIZ0b_2ysWypfAS12pjwRLAruXbMnsP9YgdJKnCXQZSfalynUgp0Ybwj9I5gHaVNAkMyN3UL02P73l6_ZQkm1gEyiPSb_49KMzmr6LaLFaNzUedLR8KTJM_CijTLfqWfEodA1-ULe2Vo-8CMq7mZfC_su1Y1uhqhg7Y_u1CTTBS8qK49FqU3A8x34pxgjSnAjYDfoY0",
      tags: JSON.stringify(["vegetarian"]), badges: JSON.stringify([]), available: true,
    },
    {
      cat: "Desserts",
      name: "Qalb Ellouz", nameAr: "قلب اللوز", nameEn: "Almond Heart",
      price: 200, description: "Semolina cake soaked in orange blossom syrup, topped with almonds.",
      image: "https://lh3.googleusercontent.com/aida-public/AB6AXuAQP_o2YzVStLxQjTZr4_RHGD5tmM2mt6xsGMqh2vXI3SHbvbBLtdQRWEQoxQtP71Idb-tNbutDod6g3rpyBXHVPzrPBiclrhHX6vnLkkj-pGiiE9_alI76eowzZfPORZsOYdAA2hzqC8MXfEsP7GYQbE8BtogYK_7MihooiTjo5aUcFcvieXFUpD1PkvSgg4bjvSexzgkBwlc2KCH5Y7Ng8paUEPYOyTTpaD87oBAR7jYm1J-mR0qXajw4zRXCzrwo8aL8wNeCrE3r",
      tags: JSON.stringify(["vegetarian"]), badges: JSON.stringify([]), available: true,
    },
    // Drinks
    { cat: "Drinks", name: "Coca Cola", nameAr: "كوكا كولا", nameEn: "Coca Cola", price: 150, description: null, image: null, tags: JSON.stringify([]), badges: JSON.stringify([]), available: true },
    { cat: "Drinks", name: "Jus d'Orange", nameAr: "عصير برتقال", nameEn: "Orange Juice", price: 200, description: null, image: null, tags: JSON.stringify([]), badges: JSON.stringify([]), available: true },
    { cat: "Drinks", name: "Thé à la Menthe", nameAr: "شاي بالنعناع", nameEn: "Mint Tea", price: 100, description: null, image: null, tags: JSON.stringify(["vegan"]), badges: JSON.stringify([]), available: true },
    { cat: "Drinks", name: "Eau Minérale", nameAr: "ماء معدني", nameEn: "Mineral Water", price: 80, description: null, image: null, tags: JSON.stringify([]), badges: JSON.stringify([]), available: true },
  ];

  for (const item of items) {
    const existing = await prisma.menuItem.findFirst({
      where: { name: item.name, categoryId: createdCats[item.cat] },
    });
    if (existing && INGREDIENTS[item.name]) {
      await prisma.menuItem.update({ where: { id: existing.id }, data: { ingredients: INGREDIENTS[item.name] } });
    }
    if (!existing) {
      await prisma.menuItem.create({
        data: {
          name: item.name,
          nameAr: item.nameAr,
          nameEn: item.nameEn,
          price: item.price,
          description: item.description ?? undefined,
          image: item.image ?? undefined,
          tags: item.tags,
          ingredients: INGREDIENTS[item.name] ?? undefined,
          badges: item.badges,
          available: item.available,
          stock: (item as any).stock ?? undefined,
          categoryId: createdCats[item.cat],
        },
      });
    }
  }
  console.log("✅ Menu items seeded");

  // ─── Inventory Items (consumables) ─────────────────────────────
  const inventoryData = [
    { name: "Coca Cola Bottle", unit: "bottle", stock: 50, lowThreshold: 5 },
    { name: "Orange Juice Carton", unit: "carton", stock: 30, lowThreshold: 5 },
    { name: "Mineral Water", unit: "bottle", stock: 100, lowThreshold: 10 },
    { name: "Bread Loaf", unit: "loaf", stock: 40, lowThreshold: 5 },
    { name: "Sauce Bottle", unit: "bottle", stock: 20, lowThreshold: 3 },
  ];

  for (const inv of inventoryData) {
    const existing = await prisma.inventoryItem.findFirst({ where: { name: inv.name, restaurantId: restaurant.id } });
    if (!existing) {
      await prisma.inventoryItem.create({ data: { ...inv, restaurantId: restaurant.id } });
    }
  }

  // Map Coca Cola menu item to Coca Cola Bottle inventory usage (1 bottle per order)
  const cokeMenu = await prisma.menuItem.findFirst({ where: { name: "Coca Cola", categoryId: createdCats["Drinks"] } });
  const cokeInv = await prisma.inventoryItem.findFirst({ where: { name: "Coca Cola Bottle", restaurantId: restaurant.id } });
  if (cokeMenu && cokeInv) {
    const exists = await prisma.inventoryUsage.findFirst({ where: { menuItemId: cokeMenu.id, inventoryItemId: cokeInv.id } });
    if (!exists) {
      await prisma.inventoryUsage.create({ data: { menuItemId: cokeMenu.id, inventoryItemId: cokeInv.id, qtyPerItem: 1 } });
    }
  }

  // ─── Tables ───────────────────────────────────────────────────────
  const tables = [
    { number: "01", capacity: 4, status: "occupied", posX: 1, posY: 1, posW: 2, posH: 2 },
    { number: "02", capacity: 2, status: "available", posX: 1, posY: 4, posW: 1, posH: 2 },
    { number: "03", capacity: 2, status: "reserved", posX: 2, posY: 4, posW: 1, posH: 2 },
    { number: "04", capacity: 6, status: "cleaning", posX: 4, posY: 1, posW: 3, posH: 2 },
    { number: "05", capacity: 4, status: "occupied", posX: 4, posY: 4, posW: 2, posH: 2 },
    { number: "06", capacity: 4, status: "occupied", posX: 3, posY: 1, posW: 1, posH: 2 },
    { number: "VIP", capacity: 8, status: "occupied", posX: 7, posY: 1, posW: 3, posH: 3 },
    { number: "07", capacity: 4, status: "available", posX: 8, posY: 5, posW: 2, posH: 2 },
    { number: "08", capacity: 4, status: "available", posX: 1, posY: 7, posW: 2, posH: 2 },
    { number: "09", capacity: 2, status: "available", posX: 3, posY: 7, posW: 1, posH: 2 },
    { number: "10", capacity: 2, status: "available", posX: 4, posY: 7, posW: 1, posH: 2 },
    { number: "11", capacity: 4, status: "available", posX: 5, posY: 7, posW: 2, posH: 2 },
    { number: "12", capacity: 4, status: "available", posX: 7, posY: 7, posW: 2, posH: 2 },
    { number: "13", capacity: 4, status: "available", posX: 9, posY: 7, posW: 2, posH: 2 },
    { number: "14", capacity: 6, status: "available", posX: 11, posY: 1, posW: 2, posH: 3 },
  ];

  for (const t of tables) {
    const existing = await prisma.table.findFirst({
      where: { number: t.number, restaurantId: restaurant.id },
    });
    if (existing) {
      await prisma.table.update({
        where: { id: existing.id },
        data: { status: t.status },
      });
    } else {
      await prisma.table.create({
        data: { ...t, restaurantId: restaurant.id },
      });
    }
  }
  console.log("✅ Tables seeded");

  console.log("\n🎉 Seed complete!\n");
  console.log("─── Login Credentials ────────────────────────────────────────");
  console.log("Super Admin:        admin@naklo.dz          / naklo2026");
  console.log("Restaurant Owner:   restaurant@darzitoun.dz / restaurant123");
  console.log("");
  console.log("─── Staff Access Codes (code-based login, no email needed) ──");
  console.log("Kitchen Staff:  KITCHEN123");
  console.log("Waiter Staff:   WAITER123");
  console.log("");
  console.log("─── Admin Role Password ───────────────────────────────────────");
  console.log("Admin Password: admin123");
  console.log("─────────────────────────────────────────────────────────────");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
