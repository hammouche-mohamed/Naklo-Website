import { prisma } from "@/lib/db";
import { slugProblem } from "@/lib/hosts";
import { clearHostCache } from "@/lib/hostLookup";

/** Is this name free for this restaurant? (its own old names count as free: it can go back to one) */
export async function slugStatus(slug: string, restaurantId: string): Promise<"ok" | "format" | "reserved" | "taken"> {
  const bad = slugProblem(slug);
  if (bad) return bad;
  const [r, alias] = await Promise.all([prisma.restaurant.findUnique({ where: { slug }, select: { id: true } }), prisma.slugAlias.findUnique({ where: { slug } })]);
  if (r && r.id !== restaurantId) return "taken";
  if (alias && alias.restaurantId !== restaurantId) return "taken";
  return "ok";
}

/**
 * Give a restaurant a new address. The old name keeps redirecting (printed links never break) and stays reserved for it.
 * Table QR codes and NFC cards do NOT depend on the name (they carry the table's own id), so they are never affected.
 */
export async function applySlugChange(restaurantId: string, slug: string): Promise<{ ok: true; old: string } | { ok: false }> {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { slug: true } });
  if (!r) return { ok: false };
  try {
    await prisma.$transaction([
      prisma.slugAlias.deleteMany({ where: { slug, restaurantId } }), // going back to one of its own old names
      prisma.slugAlias.upsert({ where: { slug: r.slug }, create: { slug: r.slug, restaurantId }, update: { restaurantId } }),
      prisma.restaurant.update({ where: { id: restaurantId }, data: { slug, slugChosenAt: new Date() } }),
    ]);
  } catch {
    return { ok: false }; // lost a race for the same name: the unique column decides
  }
  clearHostCache(r.slug, slug);
  return { ok: true, old: r.slug };
}
