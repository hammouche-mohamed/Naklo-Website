import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";
import { effectiveLimits } from "@/lib/subscription";
import { reconcileTables } from "@/lib/tableActive";
import { getPlatformSettings } from "@/lib/platform";
import { securityRecipients } from "@/lib/security";
import { sendMail } from "@/lib/mailer";

/** 20000 -> "20 000" (a fixed format, whatever the server locale) */
const dz = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const num = (n: number) => (n === 0 ? "illimité" : String(n));

/**
 * A restaurant changed plan (a paid invoice just activated).
 *  - Bigger table allowance: the platform admin gets a to-do ("make the NFC cards and stands for the NEW tables only": the restaurant
 *    already owns the kits of its old tables) and the owner is told what happens next. Tables that were switched off come back by themselves.
 *  - Smaller allowance: the newest tables switch off (their QR / NFC stay valid for when the plan goes up again); the owner is told.
 * Never throws: it must not break the payment that triggered it.
 */
export async function noteTablePlanChange(r: { id: string; name: string; plan: string; extraTables: number; extraWaiters: number; extrasPlan: string | null }, newPlanId: string): Promise<void> {
  try {
    if (r.plan === newPlanId) return;
    const [oldPlan, newPlan, settings] = await Promise.all([
      prisma.platformPlan.findUnique({ where: { id: r.plan } }),
      prisma.platformPlan.findUnique({ where: { id: newPlanId } }),
      getPlatformSettings(),
    ]);
    if (!newPlan) return;
    const oldL = effectiveLimits(r, oldPlan).tables; // 0 = unlimited
    const newL = effectiveLimits({ plan: newPlanId, extraTables: 0, extraWaiters: 0, extrasPlan: null }, newPlan).tables; // extras end with a plan change
    if (oldL === newL) return;
    const grows = newL === 0 || (oldL !== 0 && newL > oldL);
    const moved = await reconcileTables(r.id, oldL, newL); // hide (downgrade) or bring back in grey (upgrade) the tables

    if (grows) {
      const reactivated = moved.revealed; // tables that were hidden and are back (in grey): their kits already exist
      const headroom = newL === 0 ? 0 : newL - oldL;
      const price = settings.kitPriceDzd ?? 0;
      const amount = price > 0 && headroom > 0 ? headroom * price : 0;
      await prisma.kitTask.create({ data: { restaurantId: r.id, fromPlan: oldPlan?.name ?? r.plan, toPlan: newPlan.name, oldLimit: oldL, newLimit: newL, reactivated, headroom, amountDzd: amount } });
      await createNotification({
        restaurantId: r.id,
        type: "staff_announcement",
        title: "Plus de tables · More tables · طاولات أكثر",
        description:
          `Votre offre ${newPlan.name} permet ${num(newL)} tables.${reactivated ? ` ${reactivated} table(s) réapparaissent en gris dans Tables et QR : activez-les quand vous voulez, avec leurs QR et cartes NFC d'origine.` : ""} Pour vos NOUVELLES tables, le kit carte NFC + support QR est un achat unique${price > 0 ? ` (${dz(price)} DA par table)` : ""} : nous vous contactons. ` +
          `/ Your ${newPlan.name} plan allows ${num(newL) === "illimité" ? "unlimited" : newL} tables.${reactivated ? ` ${reactivated} table(s) are back in grey under Tables & QR: switch them on whenever you want, with their original QR codes and NFC cards.` : ""} For your NEW tables, the NFC card + QR stand kit is a one-time purchase${price > 0 ? ` (${dz(price)} DZD per table)` : ""}: we will contact you. ` +
          `/ تسمح باقة ${newPlan.name} بـ ${newL === 0 ? "عدد غير محدود من" : newL} الطاولات. للطاولات الجديدة، طقم بطاقة NFC وحامل QR يُشترى مرة واحدة: سنتواصل معك.`,
        recipientRole: "OWNER",
      }).catch(() => {});
      // the platform admin's e-mail (best effort; the to-do also shows in the console)
      const to = await securityRecipients();
      const msg = `${r.name} passe de ${oldPlan?.name ?? r.plan} à ${newPlan.name}: ${num(oldL)} → ${num(newL)} tables.\n${reactivated ? `${reactivated} table(s) de retour en gris (kits déjà faits).\n` : ""}${headroom ? `À fabriquer : jusqu'à ${headroom} kit(s) pour les NOUVELLES tables seulement${amount ? ` (${dz(amount)} DA à facturer)` : ""}.` : "Tables illimitées : kits à fabriquer selon les tables créées."}`;
      for (const addr of to) await sendMail({ to: addr, subject: `Naklo  -  kits à fabriquer pour ${r.name}`, html: `<p>${msg.replace(/\n/g, "<br>")}</p>`, text: msg }).catch(() => {});
    } else {
      const off = moved.hidden;
      if (off > 0) {
        await createNotification({
          restaurantId: r.id,
          type: "staff_announcement",
          title: "Tables désactivées · Tables switched off · طاولات معطّلة",
          description:
            `Votre offre ${newPlan.name} permet ${newL} tables : ${off} table(s) (les plus récentes) sont désactivées et masquées : leurs QR codes et cartes NFC ne fonctionnent plus. Elles réapparaîtront en gris si vous reprenez une offre supérieure, et vous pourrez les réactiver. ` +
            `/ Your ${newPlan.name} plan allows ${newL} tables: ${off} table(s) (the newest) are switched off and hidden: their QR codes and NFC cards no longer work. They come back in grey if you move to a bigger plan, and you can switch them on again. ` +
            `/ تسمح باقة ${newPlan.name} بـ ${newL} طاولات: تم تعطيل وإخفاء ${off} (الأحدث): لم تعد رموز QR وبطاقات NFC تعمل. ستعود باللون الرمادي عند الترقية ويمكنك إعادة تفعيلها.`,
          recipientRole: "OWNER",
        }).catch(() => {});
      }
    }
  } catch (e) {
    console.error("[KIT_NOTE]", e);
  }
}
