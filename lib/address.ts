import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { slugProblem, restaurantOrigin } from "@/lib/hosts";
import { clearHostCache } from "@/lib/hostLookup";
import { createNotification } from "@/lib/notifications";
import { sendMail } from "@/lib/mailer";
import { addressNoticeEmail } from "@/lib/emails";
import { billingRecipient } from "@/lib/reminders";
import { audit } from "@/lib/audit";

/** A restaurant whose free trial ended and never paid keeps its address this long; then the name is free again. */
export const ADDRESS_KEEP_DAYS = 30;
const DAY = 86_400_000;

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
      prisma.restaurant.update({ where: { id: restaurantId }, data: { slug, slugChosenAt: new Date(), slugReleaseAt: null, slugReleasedAt: null } }),
    ]);
  } catch {
    return { ok: false }; // lost a race for the same name: the unique column decides
  }
  clearHostCache(r.slug, slug);
  return { ok: true, old: r.slug };
}

/**
 * Platform side: set a restaurant's address by hand, whatever its state (the owner's one free choice is used up).
 *  - a name held by another restaurant is refused (the answer says who, so the platform can investigate and move that one first);
 *  - a name that is only an OLD address of another restaurant is taken over (the old redirect is removed);
 *  - keepOld: the previous address keeps redirecting to the new one (default), or is freed for anyone.
 */
export async function setAddressByPlatform(
  restaurantId: string,
  slug: string,
  keepOld: boolean
): Promise<{ ok: true; old: string; tookFrom: string | null } | { ok: false; reason: "format" | "reserved" | "same" | "held"; holder?: string }> {
  const bad = slugProblem(slug);
  if (bad) return { ok: false, reason: bad };
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { slug: true } });
  if (!r) return { ok: false, reason: "held" };
  if (r.slug === slug) return { ok: false, reason: "same" };
  const owner = await prisma.restaurant.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (owner && owner.id !== restaurantId) return { ok: false, reason: "held", holder: owner.name };
  const alias = await prisma.slugAlias.findUnique({ where: { slug } });
  let tookFrom: string | null = null;
  if (alias && alias.restaurantId !== restaurantId) tookFrom = (await prisma.restaurant.findUnique({ where: { id: alias.restaurantId }, select: { name: true } }))?.name ?? "?";
  try {
    await prisma.$transaction([
      prisma.slugAlias.deleteMany({ where: { slug } }), // its own old name, or another restaurant's old redirect
      ...(keepOld ? [prisma.slugAlias.upsert({ where: { slug: r.slug }, create: { slug: r.slug, restaurantId }, update: { restaurantId } })] : []),
      prisma.restaurant.update({ where: { id: restaurantId }, data: { slug, slugChosenAt: new Date(), slugReleaseAt: null, slugReleasedAt: null } }),
    ]);
  } catch {
    return { ok: false, reason: "held" };
  }
  clearHostCache(r.slug, slug);
  return { ok: true, old: r.slug, tookFrom };
}

/**
 * Take the address back (platform decision, or 30 days after an unpaid trial ended): the name becomes free for anyone,
 * the restaurant gets a neutral one (libre-xxxxxxxx, which only shows "unavailable") and is no longer reachable by name
 * until the platform sets a new one or the owner chooses one after paying. Table QR codes and NFC cards keep their own ids.
 */
export async function releaseAddress(restaurantId: string): Promise<{ ok: true; old: string } | { ok: false }> {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId }, select: { slug: true } });
  if (!r) return { ok: false };
  const neutral = `libre-${randomBytes(4).toString("hex")}`;
  const aliases = await prisma.slugAlias.findMany({ where: { restaurantId }, select: { slug: true } });
  await prisma.$transaction([
    prisma.slugAlias.deleteMany({ where: { restaurantId } }), // its old names are free again too
    prisma.restaurant.update({ where: { id: restaurantId }, data: { slug: neutral, slugChosenAt: null, slugReleaseAt: null, slugReleasedAt: new Date() } }),
  ]);
  clearHostCache(r.slug, neutral, ...aliases.map((a) => a.slug));
  return { ok: true, old: r.slug };
}

/**
 * Daily (called by the subscription cron): restaurants whose free trial ended and who never paid.
 *  - the day we notice: tell the owner they keep the address 30 days after the end of the trial (e-mail + notification);
 *  - 3 days before: one last reminder;
 *  - after that date: the address is taken back (releaseAddress);
 *  - if the trial is extended or they pay in the meantime, the countdown is cancelled.
 */
export async function runAddressRelease(baseUrl: string) {
  const out = { noticed: 0, lastCall: 0, released: 0, cancelled: 0 };
  const now = new Date();

  // saved: trial extended, or paid
  const saved = await prisma.restaurant.updateMany({ where: { slugReleaseAt: { not: null }, slugReleasedAt: null, OR: [{ isTrial: false }, { subscriptionEndDate: { gt: now } }] }, data: { slugReleaseAt: null } });
  out.cancelled = saved.count;

  const list = await prisma.restaurant.findMany({ where: { isTrial: true, slugReleasedAt: null, subscriptionEndDate: { lt: now } }, select: { id: true, name: true, slug: true, subscriptionEndDate: true, slugReleaseAt: true } });
  for (const r of list) {
    let releaseAt = r.slugReleaseAt;
    const to = await billingRecipient(r.id);
    const renewUrl = `${baseUrl}/subscription`;
    const mailIt = async (key: string, last: boolean) => {
      if (!to || !releaseAt) return;
      if (await prisma.reminderLog.findUnique({ where: { restaurantId_dedupeKey: { restaurantId: r.id, dedupeKey: key } } })) return;
      const res = await sendMail({ to, ...addressNoticeEmail({ restaurant: r.name, address: restaurantOrigin(r.slug) ?? r.slug, releaseAt, renewUrl, last }) });
      if (res.ok) await prisma.reminderLog.upsert({ where: { restaurantId_dedupeKey: { restaurantId: r.id, dedupeKey: key } }, update: {}, create: { restaurantId: r.id, dedupeKey: key } });
    };

    if (!releaseAt) {
      // 30 days after the trial ended (at least a week of notice if we only notice now)
      releaseAt = new Date(Math.max(r.subscriptionEndDate!.getTime() + ADDRESS_KEEP_DAYS * DAY, now.getTime() + 7 * DAY));
      await prisma.restaurant.update({ where: { id: r.id }, data: { slugReleaseAt: releaseAt } });
      const when = releaseAt.toLocaleDateString("fr-FR");
      await createNotification({
        restaurantId: r.id,
        type: "staff_announcement",
        title: "Votre adresse sera libérée · Your address will be released · سيتم تحرير عنوانك",
        description: `Votre essai est terminé. Vous gardez l'adresse ${r.slug} jusqu'au ${when}, puis elle ne sera plus à vous : abonnez-vous avant cette date. / Your trial is over. You keep the address ${r.slug} until ${when}; after that it is no longer yours: subscribe before then. / انتهت تجربتك المجانية. تحتفظ بالعنوان ${r.slug} حتى ${when} وبعدها لن يكون لك: اشترك قبل هذا التاريخ.`,
        recipientRole: "OWNER",
      }).catch(() => {});
      await mailIt(`addr-notice:${releaseAt.toISOString().slice(0, 10)}`, false).catch(() => {});
      out.noticed++;
      continue;
    }

    if (releaseAt <= now) {
      const done = await releaseAddress(r.id);
      if (done.ok) {
        out.released++;
        await audit(r.id, { name: "Naklo", role: "PLATFORM" }, "settings.address_released", `${done.old} released (trial over, never paid)`);
      }
      continue;
    }

    const key = releaseAt.toISOString().slice(0, 10);
    if (releaseAt.getTime() - now.getTime() <= 3 * DAY) {
      const seen = await prisma.reminderLog.findUnique({ where: { restaurantId_dedupeKey: { restaurantId: r.id, dedupeKey: `addr-last:${key}` } } });
      if (!seen) {
        await mailIt(`addr-last:${key}`, true).catch(() => {});
        out.lastCall++;
      }
    } else {
      await mailIt(`addr-notice:${key}`, false).catch(() => {}); // sent again later if the mail server was not set up on the first day
    }
  }
  return out;
}
