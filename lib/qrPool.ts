import { prisma } from "@/lib/db";

/** A deleted table's QR / NFC code waits for the restaurant's next new table, so the stand or card we issued stays valid. */
export async function parkKey(t: { id: string; qrCode: string | null; restaurantId: string; createdAt: Date }) {
  const key = t.qrCode || t.id;
  await prisma.spareQr.upsert({ where: { key }, create: { key, restaurantId: t.restaurantId, issued: !!t.qrCode, priorityAt: t.createdAt }, update: {} });
}

/**
 * The code a NEW table takes: the best waiting one of this restaurant.
 * Priority: codes we issued (typed by the platform) before original links, then the oldest table's first.
 * Atomic: two tables created at the same moment never get the same code.
 */
export async function takeSpareKey(restaurantId: string): Promise<string | null> {
  for (let i = 0; i < 5; i++) {
    const best = await prisma.spareQr.findFirst({ where: { restaurantId }, orderBy: [{ issued: "desc" }, { priorityAt: "asc" }, { key: "asc" }] });
    if (!best) return null;
    const won = await prisma.spareQr.deleteMany({ where: { key: best.key } });
    if (won.count === 1) return best.key;
  }
  return null;
}

/** Put a code back (the table could not be created after all). */
export async function putBack(restaurantId: string, key: string, issued: boolean) {
  await prisma.spareQr.upsert({ where: { key }, create: { key, restaurantId, issued, priorityAt: new Date(0) }, update: {} }).catch(() => {});
}
