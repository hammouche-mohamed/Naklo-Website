"use client";

import { LogoFull } from "@/components/shared/Logo";
import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "@/components/shared/ThemeToggle";
import { Icon } from "@/components/staff/ui";
import { useAuthT } from "@/lib/site/auth-i18n";
import type { StaffLang } from "@/lib/staff/i18n";

/** Split layout for login / access pages: atmosphere photo + quiet form column. */
export default function AuthFrame({
  children,
  image = true,
  wide = false,
}: {
  children: ReactNode;
  image?: boolean;
  wide?: boolean;
}) {
  const { t, dir, lang, setLang } = useAuthT();
  return (
    <div
      dir={dir}
      className={
        image
          ? "staff grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
          : "staff flex min-h-dvh w-full flex-col"
      }
    >
      <div className="flex min-h-dvh w-full flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Naklo" className="block">
            <span className="block sm:hidden">
              <LogoFull height={40} taglineFromSm />
            </span>
            <span className="hidden sm:block">
              <LogoFull height={64} />
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink" labels={{ toLight: "Light", toDark: "Dark" }} />
            <label className="relative">
              <span className="sr-only">Langue</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as StaffLang)}
                className="h-10 cursor-pointer appearance-none rounded-[10px] border border-s-line bg-s-surface ps-3 pe-8 text-[13px] font-medium tracking-[0.08em] text-s-ink"
              >
                <option value="fr">FR</option>
                <option value="en">EN</option>
                <option value="ar">ع</option>
              </select>
              <Icon name="expand_more" size={16} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-s-ink-3" />
            </label>
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className={`w-full ${wide ? "max-w-[44rem]" : "max-w-[26rem]"}`}>
            <div className="a-rise">{children}</div>
          </div>
        </div>
        <Link href="/" className="inline-flex min-h-10 items-center gap-1.5 self-start text-[13px] text-s-ink-3 hover:text-s-ink">
          <Icon name="arrow_back" size={16} className="rtl:rotate-180" />
          {t("backHome")}
        </Link>
      </div>
      {image && (
        <div className="relative hidden overflow-hidden lg:block">
          <img
            src="/optimized/table.webp"
            alt="Table de restaurant dressée pour accueillir les clients"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(12_10_8/0.15),rgb(12_10_8/0.7))]" aria-hidden="true" />
          <p className="font-dish absolute inset-x-12 bottom-14 max-w-[18ch] text-[44px] leading-[1.05] text-white text-balance">{t("quote")}</p>
        </div>
      )}
    </div>
  );
}
