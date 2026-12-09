"use client";

import { LogoFull } from "@/components/shared/Logo";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { SITE_URL } from "@/lib/site/seo";
import { useStaffT, type StaffLang } from "@/lib/staff/i18n";

const COPY = {
  fr: {
    kicker: "Adresse de restaurant non attribuée",
    headline: "Ce restaurant n’existe pas… encore !",
    body: "Aucun restaurant n’est enregistré à cette adresse. Vous pouvez la demander lors de l’inscription ; Naklo vérifiera sa disponibilité.",
    register: "Inscrire votre restaurant",
    discover: "Découvrir Naklo",
    promotion: "Avec Naklo, les restaurateurs peuvent obtenir une adresse en ligne personnalisée et gérer leur restaurant au quotidien.",
    address: "Adresse non attribuée",
    preview: "Votre restaurant en ligne",
    menu: "Menu et catégories",
    orders: "Commandes et cuisine",
    tables: "Tables et commande par QR",
    language: "Langue",
  },
  en: {
    kicker: "Restaurant address not claimed",
    headline: "This restaurant doesn't exist... yet!",
    body: "No restaurant is registered at this address right now. Request it during signup; Naklo will check that it is available.",
    register: "Register your restaurant",
    discover: "Discover Naklo",
    promotion: "With Naklo, restaurant owners can claim a personalized online address and manage their restaurant digitally.",
    address: "Address not claimed",
    preview: "Your restaurant online",
    menu: "Menu and categories",
    orders: "Orders and kitchen",
    tables: "Tables and QR ordering",
    language: "Language",
  },
  ar: {
    kicker: "عنوان مطعم غير محجوز",
    headline: "هذا المطعم غير موجود... بعد!",
    body: "لا يوجد مطعم مسجل على هذا العنوان حالياً. يمكنك طلبه أثناء التسجيل، وسيتحقق Naklo من توفره.",
    register: "سجّل مطعمك",
    discover: "اكتشف Naklo",
    promotion: "يتيح Naklo لأصحاب المطاعم الحصول على عنوان إلكتروني مخصص وإدارة مطاعمهم رقمياً.",
    address: "عنوان غير محجوز",
    preview: "مطعمك على الإنترنت",
    menu: "القائمة والفئات",
    orders: "الطلبات والمطبخ",
    tables: "الطاولات والطلب عبر QR",
    language: "اللغة",
  },
} as const;

export default function UnclaimedRestaurantLanding({
  subdomain,
  rootHost,
}: {
  subdomain: string;
  rootHost: string;
}) {
  const { lang, setLang, dir } = useStaffT();
  const t = COPY[lang] ?? COPY.fr;
  const address = `${subdomain}.${rootHost}`;
  const signupUrl = new URL("/signup", SITE_URL);
  signupUrl.searchParams.set("subdomain", subdomain);

  return (
    <div dir={dir} className="staff min-h-dvh overflow-hidden">
      <header className="mx-auto flex w-full max-w-[1160px] items-center justify-between gap-4 px-5 py-5 sm:px-8 sm:py-7">
        <a href={SITE_URL} aria-label="Naklo home" className="shrink-0">
          <LogoFull height={40} taglineFromSm />
        </a>
        <div className="flex items-center gap-1">
          <ThemeToggle
            className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
            labels={{ toLight: "Light", toDark: "Dark" }}
          />
          <label className="relative">
            <span className="sr-only">{t.language}</span>
            <select
              value={lang}
              onChange={(event) => setLang(event.target.value as StaffLang)}
              className="h-10 cursor-pointer appearance-none rounded-[10px] border border-s-line bg-s-surface ps-3 pe-8 text-[13px] font-medium tracking-[0.08em] text-s-ink"
            >
              <option value="fr">FR</option>
              <option value="en">EN</option>
              <option value="ar">ع</option>
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 text-[18px] text-s-ink-3">
              expand_more
            </span>
          </label>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1160px] items-center gap-12 px-5 pb-12 pt-6 sm:px-8 md:min-h-[calc(100dvh-110px)] md:grid-cols-[1.05fr_.95fr] md:gap-10 lg:gap-16 lg:pb-16">
        <section className="max-w-[620px]">
          <p className="inline-flex items-center gap-2 rounded-full border border-s-line bg-s-surface px-3.5 py-2 text-[13px] font-medium text-s-ink-2">
            <span className="h-2 w-2 rounded-full bg-s-free" aria-hidden="true" />
            {t.kicker}
          </p>
          <h1 className="mt-6 max-w-[13ch] text-balance font-dish text-[clamp(2.8rem,6vw,4.65rem)] leading-[0.98] tracking-[-0.035em] text-s-ink">
            {t.headline}
          </h1>
          <p className="mt-5 max-w-[48ch] text-[17px] leading-[1.65] text-s-ink-2 sm:text-[18px]">
            {t.body}
          </p>

          <div className="mt-6 inline-flex min-h-12 max-w-full items-center gap-2.5 rounded-[12px] border border-s-line bg-s-surface px-4 py-2.5">
            <span className="material-symbols-outlined shrink-0 text-[19px] text-s-accent" aria-hidden="true">
              language
            </span>
            <span dir="ltr" className="break-all font-mono text-[14px] font-medium text-s-ink sm:text-[15px]">
              {address}
            </span>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a
              href={signupUrl.toString()}
              className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-s-accent px-6 text-[15px] font-medium text-s-on-accent hover:-translate-y-0.5 hover:bg-s-accent/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-s-accent"
            >
              {t.register}
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                arrow_forward
              </span>
            </a>
            <a
              href={SITE_URL}
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-s-line-strong bg-s-surface px-6 text-[15px] font-medium text-s-ink hover:-translate-y-0.5 hover:bg-s-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-s-accent"
            >
              {t.discover}
            </a>
          </div>

          <p className="mt-6 max-w-[48ch] text-[15px] leading-relaxed text-s-ink-3">
            {t.promotion}
          </p>
        </section>

        <aside
          aria-label={`${t.preview}: ${address}`}
          className="relative mx-auto w-full max-w-[440px]"
        >
          <span className="absolute -end-3 top-8 h-20 w-20 rounded-full bg-s-accent-soft" aria-hidden="true" />
          <span className="absolute -start-4 bottom-8 h-16 w-16 rounded-[20px] border border-s-line bg-s-raised" aria-hidden="true" />
          <div className="relative overflow-hidden rounded-[22px] border border-s-line bg-s-surface shadow-[0_24px_70px_-48px_rgb(23_19_15/0.55)]">
            <div className="flex h-12 items-center gap-2.5 border-b border-s-line px-4">
              <span className="h-2 w-2 rounded-full bg-s-line-strong" />
              <span className="h-2 w-2 rounded-full bg-s-line-strong" />
              <span className="h-2 w-2 rounded-full bg-s-line-strong" />
              <span className="ms-2 min-w-0 flex-1 truncate rounded-[7px] bg-s-raised px-3 py-1 text-center font-mono text-[12px] text-s-ink-3">
                {address}
              </span>
            </div>
            <div className="p-5 sm:p-7">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[13px] text-s-ink-3">{t.preview}</p>
                  <p dir="ltr" className="mt-1 truncate font-mono text-[14px] font-medium text-s-ink">
                    {address}
                  </p>
                </div>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-s-accent-soft text-s-accent">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    storefront
                  </span>
                </span>
              </div>
              <div className="mt-5 divide-y divide-s-line border-y border-s-line">
                {[
                  ["menu_book", t.menu],
                  ["receipt_long", t.orders],
                  ["qr_code_2", t.tables],
                ].map(([icon, label]) => (
                  <div key={label} className="flex min-h-14 items-center gap-3 py-3">
                    <span className="material-symbols-outlined text-[20px] text-s-accent" aria-hidden="true">
                      {icon}
                    </span>
                    <span className="text-[15px] text-s-ink-2">{label}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 flex items-center gap-2 text-[13px] font-medium text-s-ink-3">
                <span className="h-2 w-2 rounded-full bg-s-busy" aria-hidden="true" />
                {t.address}
              </p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
