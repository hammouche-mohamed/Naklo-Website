"use client";

import { LogoFull } from "@/components/shared/Logo";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { NAKLO } from "@/lib/brand";
import { useStaffT, type StaffLang } from "@/lib/staff/i18n";

const TXT = {
  missing: {
    fr: { h: "Restaurant introuvable", p: "Cette adresse ne correspond à aucun restaurant. Vérifiez l'orthographe du lien ou scannez de nouveau le QR code.", q: "C'est votre restaurant ?", a: "Créer votre restaurant sur Naklo" },
    en: { h: "Restaurant not found", p: "This address does not match any restaurant. Check the spelling of the link or scan the QR code again.", q: "Is this your restaurant?", a: "Create it on Naklo" },
    ar: { h: "المطعم غير موجود", p: "هذا العنوان لا يطابق أي مطعم. تحقق من كتابة الرابط أو امسح رمز QR مرة أخرى.", q: "هل هذا مطعمك؟", a: "أنشئه على Naklo" },
  },
  unavailable: {
    fr: { h: "Restaurant momentanément indisponible", p: "La commande en ligne de ce restaurant est fermée pour le moment. Revenez un peu plus tard.", q: "", a: "" },
    en: { h: "Restaurant temporarily unavailable", p: "Online ordering for this restaurant is closed for now. Please come back a little later.", q: "", a: "" },
    ar: { h: "المطعم غير متاح مؤقتًا", p: "الطلب عبر الإنترنت لهذا المطعم مغلق حاليًا. يرجى العودة لاحقًا.", q: "", a: "" },
  },
  qr: {
    fr: { h: "Ce QR code n'est plus valide", p: "Il a été remplacé. Demandez au personnel du restaurant de vous indiquer le QR code à jour de votre table.", q: "", a: "" },
    en: { h: "This QR code is no longer valid", p: "It has been replaced. Ask the restaurant staff for the current QR code of your table.", q: "", a: "" },
    ar: { h: "رمز QR هذا لم يعد صالحًا", p: "تم استبداله. اطلب من موظفي المطعم رمز QR الحالي لطاولتك.", q: "", a: "" },
  },
  off: {
    fr: { h: "Cette table n'est pas disponible", p: "Cette table est désactivée pour le moment. Demandez au personnel de vous placer à une autre table.", q: "", a: "" },
    en: { h: "This table is not available", p: "This table is switched off for now. Please ask the staff to seat you at another table.", q: "", a: "" },
    ar: { h: "هذه الطاولة غير متاحة", p: "هذه الطاولة معطّلة حاليًا. اطلب من الموظفين إجلاسك على طاولة أخرى.", q: "", a: "" },
  },
} as const;

/** The page shown on an address that has no (open) restaurant behind it. The server answers it with 404 / 503. */
export default function RestaurantStatus({ kind }: { kind: "missing" | "unavailable" | "qr" | "off" }) {
  const { lang, setLang, dir } = useStaffT();
  const l = (["fr", "en", "ar"].includes(lang) ? lang : "fr") as "fr" | "en" | "ar";
  const t = TXT[kind][l];
  const home = NAKLO.site;
  return (
    <div dir={dir} className="staff min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-[34rem] flex-col items-center justify-center gap-6 px-6 text-center">
        <LogoFull height={76} />
        <h1 className="font-dish text-[28px] leading-tight">{t.h}</h1>
        <p className="text-[16px] leading-relaxed text-s-ink-2">{t.p}</p>
        {t.a && (
          <div className="flex flex-col items-center gap-3">
            <p className="text-[14px] text-s-ink-3">{t.q}</p>
            <a href={`${home.replace(/\/+$/, "")}/signup`} className="inline-flex h-12 items-center rounded-full bg-s-accent px-6 text-[15px] font-medium text-s-on-accent">
              {t.a}
            </a>
          </div>
        )}
        <a href={home} className="px-3 py-2.5 text-[14px] text-s-ink-3 underline underline-offset-4">
          naklo
        </a>
        <div className="flex items-center gap-2">
        <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] border border-s-line bg-s-surface text-s-ink-2" />
        <select value={lang} onChange={(e) => setLang(e.target.value as StaffLang)} aria-label="Langue" className="h-10 cursor-pointer rounded-[10px] border border-s-line bg-s-surface px-2.5 text-[13px] font-medium tracking-[0.08em]">
          <option value="fr">FR</option>
          <option value="en">EN</option>
          <option value="ar">AR</option>
        </select>
        </div>
      </main>
    </div>
  );
}
