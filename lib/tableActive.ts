import { prisma } from "@/lib/db";
import { effectiveLimits } from "@/lib/subscription";

/**
 * Table activation. Every table is in one of three states:
 *   on      works: its QR / NFC link opens the menu, guests can order
 *   off     visible to the owner in grey: it came back after an upgrade and the owner can switch it on (up to the plan's limit)
 *   hidden  removed from the owner's view by a downgrade: its QR / NFC link does nothing until an upgrade brings it back (as "off")
 * The plan limits how many tables are ON. Nothing is ever deleted by a plan change, so the QR codes and NFC cards already issued
 * keep their meaning for good.
 */
export type Activation = "on" | "off" | "hidden";

/** How many tables the restaurant's plan lets it have ON (0 = unlimited). */
export async function planTableLimit(restaurantId: string): Promise<number> {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { plan: true, extraTables: true, extraWaiters: true, extrasPlan: true } });
  if (!r) return 0;
  const plan = await prisma.platformPlan.findUnique({ where: { id: r.plan } });
  return effectiveLimits(r, plan).tables;
}

export const onTableCount = (restaurantId: string) => prisma.table.count({ where: { restaurantId, activation: "on" } });

/**
 * The plan's table allowance changed. Run once, right after the change.
 *  - Smaller allowance: the NEWEST tables beyond it are hidden, and tables waiting in grey are hidden too.
 *  - Bigger allowance: hidden tables come back as "off" (grey): the owner switches them on himself.
 * Returns how many tables were hidden / brought back.
 */
export async function reconcileTables(restaurantId: string, oldLimit: number, newLimit: number): Promise<{ hidden: number; revealed: number }> {
  const bigger = newLimit === 0 || (oldLimit !== 0 && newLimit > oldLimit);
  if (bigger) {
    const r = await prisma.table.updateMany({ where: { restaurantId, activation: "hidden" }, data: { activation: "off" } });
    return { hidden: 0, revealed: r.count };
  }
  let hidden = 0;
  const on = await prisma.table.findMany({ where: { restaurantId, activation: "on" }, select: { id: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  const excess = on.slice(newLimit);
  if (excess.length) hidden += (await prisma.table.updateMany({ where: { id: { in: excess.map((t) => t.id) } }, data: { activation: "hidden" } })).count;
  hidden += (await prisma.table.updateMany({ where: { restaurantId, activation: "off" }, data: { activation: "hidden" } })).count;
  return { hidden, revealed: 0 };
}
