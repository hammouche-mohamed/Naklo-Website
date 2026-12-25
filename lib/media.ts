import { createHash } from "crypto";
import { prisma } from "@/lib/db";

/**
 * Photos stored in the database (table Media). A photo is addressed as /media/<id>.
 * Every restaurant has a storage limit (MEDIA_QUOTA_MB, default 100), so one account can never fill the disk.
 */
export const MEDIA_ID = /^[a-z0-9]{20,32}$/;
export const mediaQuotaBytes = () => Math.max(5, Number(process.env.MEDIA_QUOTA_MB) || 100) * 1024 * 1024;

export const mediaUrl = (id: string) => `/media/${id}`;
export const supportMediaUrl = (id: string) => `/api/support/media/${id}`;
export const SUPPORT_HASH_PREFIX = "support:";
/** "/media/abc123" or "/api/support/media/abc123" -> "abc123" (anything else -> null) */
export const mediaIdOf = (url: string | null | undefined) => {
  const m = /^(?:\/api\/support)?\/media\/([a-z0-9]+)$/.exec(url ?? "");
  return m && MEDIA_ID.test(m[1]) ? m[1] : null;
};

export async function mediaUsage(restaurantId: string) {
  const a = await prisma.media.aggregate({ where: { restaurantId }, _sum: { bytes: true }, _count: { _all: true } });
  return { usedBytes: a._sum.bytes ?? 0, count: a._count._all, quotaBytes: mediaQuotaBytes() };
}

/** Store a photo or support attachment for a restaurant. The same bytes twice give back the first copy. Returns { full: true } when the limit would be passed. */
export async function saveMedia(
  restaurantId: string,
  data: Buffer,
  mime: string,
  scope: "public" | "support" = "public"
): Promise<{ id: string; reused: boolean } | { full: true }> {
  const digest = createHash("sha256").update(data).digest("hex");
  const hash = scope === "support" ? `${SUPPORT_HASH_PREFIX}${digest}` : digest;
  const same = await prisma.media.findUnique({ where: { restaurantId_hash: { restaurantId, hash } }, select: { id: true } });
  if (same) return { id: same.id, reused: true };
  const { usedBytes, quotaBytes } = await mediaUsage(restaurantId);
  if (usedBytes + data.length > quotaBytes) return { full: true };
  try {
    const row = await prisma.media.create({ data: { restaurantId, mime, bytes: data.length, hash, data }, select: { id: true } });
    return { id: row.id, reused: false };
  } catch (e) {
    // the same photo sent twice at the same moment: the second one finds the first
    if ((e as { code?: string }).code === "P2002") {
      const again = await prisma.media.findUnique({ where: { restaurantId_hash: { restaurantId, hash } }, select: { id: true } });
      if (again) return { id: again.id, reused: true };
    }
    throw e;
  }
}

/** A photo used by another restaurant (a branch copying a menu) becomes its own copy, so deleting one restaurant never breaks the other. */
export async function copyMedia(url: string | null, toRestaurantId: string): Promise<string | null> {
  const id = mediaIdOf(url);
  if (!id) return url; // not a stored photo (an old file, an outside address, nothing): keep as is
  const src = await prisma.media.findUnique({ where: { id } });
  if (!src) return null;
  const r = await saveMedia(toRestaurantId, Buffer.from(src.data), src.mime);
  return "full" in r ? null : mediaUrl(r.id);
}

/**
 * Daily: delete photos nothing uses any more (replaced, or their dish was deleted).
 * A photo counts as used when a logo, a cover or a dish anywhere points to it. Photos younger than 24 hours are left alone (an upload not saved yet).
 */
export async function sweepMedia(): Promise<{ checked: number; removed: number; freedBytes: number }> {
  const cutoff = new Date(Date.now() - 24 * 3_600_000);
  const old = await prisma.media.findMany({ where: { createdAt: { lt: cutoff } }, select: { id: true, bytes: true } });
  if (!old.length) return { checked: 0, removed: 0, freedBytes: 0 };
  const used = new Set<string>();
  const add = (v: string | null) => {
    const id = mediaIdOf(v);
    if (id) used.add(id);
  };
  for (const r of await prisma.restaurant.findMany({ where: { OR: [{ logo: { startsWith: "/media/" } }, { coverPhoto: { startsWith: "/media/" } }] }, select: { logo: true, coverPhoto: true } })) {
    add(r.logo);
    add(r.coverPhoto);
  }
  for (const i of await prisma.menuItem.findMany({ where: { image: { startsWith: "/media/" } }, select: { image: true } })) add(i.image);
  // Keep any media referenced in support chat messages (old /media/<id> or new /api/support/media/<id>)
  const supportAttRe = /(?:\/api\/support)?\/media\/([a-z0-9]{20,32})/g;
  for (const m of await prisma.supportMessage.findMany({ where: { body: { contains: "/media/" } }, select: { body: true } })) {
    let hit: RegExpExecArray | null;
    while ((hit = supportAttRe.exec(m.body)) !== null) used.add(hit[1]);
    supportAttRe.lastIndex = 0;
  }
  const dead = old.filter((m) => !used.has(m.id));
  for (let i = 0; i < dead.length; i += 200) await prisma.media.deleteMany({ where: { id: { in: dead.slice(i, i + 200).map((m) => m.id) } } });
  return { checked: old.length, removed: dead.length, freedBytes: dead.reduce((n, m) => n + m.bytes, 0) };
}
