"use client";

import Link from "next/link";
import { LogoFull } from "@/components/shared/Logo";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { NAKLO } from "@/lib/brand";
import { legalDoc, LEGAL_UPDATED, type LegalLang } from "@/lib/site/legal";
import { useStaffT, type StaffLang } from "@/lib/staff/i18n";

const NAV = { fr: { terms: "Conditions", privacy: "Confidentialité", back: "Retour à l'accueil" }, en: { terms: "Terms", privacy: "Privacy", back: "Back to home" }, ar: { terms: "الشروط", privacy: "الخصوصية", back: "العودة إلى الرئيسية" } };

/** Terms of service and privacy policy, readable on a phone, in the visitor's language. */
export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { lang, setLang, dir } = useStaffT();
  const l = (["fr", "en", "ar"].includes(lang) ? lang : "fr") as LegalLang;
  const doc = legalDoc(kind, l, { company: NAKLO.legalName, email: NAKLO.email, city: NAKLO.city });
  const date = new Intl.DateTimeFormat(l === "ar" ? "ar-DZ-u-nu-latn" : l, { day: "numeric", month: "long", year: "numeric" }).format(new Date(LEGAL_UPDATED));
  const nav = NAV[l];
  return (
    <div dir={dir} className="staff min-h-dvh">
      <header className="border-b border-s-line">
        <div className="mx-auto flex h-20 max-w-[52rem] items-center justify-between gap-3 px-5">
          <Link href="/" aria-label="Naklo">
            <LogoFull height={52} taglineFromSm />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink" labels={{ toLight: "Light", toDark: "Dark" }} />
            <select value={lang} onChange={(e) => setLang(e.target.value as StaffLang)} aria-label="Langue" className="h-10 cursor-pointer rounded-[10px] border border-s-line bg-s-surface px-2.5 text-[13px] font-medium tracking-[0.08em]">
              <option value="fr">FR</option>
              <option value="en">EN</option>
              <option value="ar">AR</option>
            </select>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[52rem] px-5 pb-24 pt-12">
        <nav className="mb-8 flex flex-wrap gap-2 text-[14px]" aria-label="Legal">
          {(["terms", "privacy"] as const).map((k) => (
            <Link key={k} href={`/${k}`} aria-current={k === kind ? "page" : undefined} className={`rounded-full px-4 py-1.5 ${k === kind ? "bg-s-ink text-s-bg" : "border border-s-line text-s-ink-2 hover:bg-s-hover"}`}>
              {nav[k]}
            </Link>
          ))}
        </nav>
        <h1 className="font-dish text-[44px] leading-[1.05] text-balance md:text-[56px]">{doc.title}</h1>
        <p className="mt-3 text-[13px] text-s-ink-3">
          {doc.updated} : {date}
        </p>
        <p className="mt-6 max-w-[62ch] text-[16px] leading-relaxed text-s-ink-2">{doc.intro}</p>

        <div className="mt-10 space-y-9">
          {doc.sections.map((s) => (
            <section key={s.h}>
              <h2 className="font-dish text-[26px] leading-tight">{s.h}</h2>
              <div className="mt-3 max-w-[66ch] space-y-3 text-[15px] leading-[1.75] text-s-ink-2">
                {s.p.map((x, i) => (
                  <p key={i}>{x}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <Link href="/" className="mt-14 inline-flex min-h-11 items-center text-[14px] text-s-accent hover:underline">
          {nav.back}
        </Link>
      </main>
    </div>
  );
}
