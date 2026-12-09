"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "./ui";
import { LogoFull } from "@/components/shared/Logo";
import ThemeToggle from "@/components/shared/ThemeToggle";
import ConnectionBanner from "@/components/staff/ConnectionBanner";
import InstallButton from "@/components/staff/InstallButton";
import { clearOfflineData } from "@/lib/offline/outbox";
import { useStaffFlags } from "@/lib/staff/flags";
import { useStaffT, type StaffLang } from "@/lib/staff/i18n";

export interface NavItem {
  href: string;
  icon: string;
  label: string;
  exact?: boolean;
  badge?: number;
}

/**
 * Chrome shared by every staff surface (waiter, kitchen, admin):
 * top bar with tabs on tablet/laptop, bottom tab bar on phones.
 */
export default function StaffShell({
  nav,
  roleLabel,
  children,
}: {
  nav: NavItem[];
  roleLabel: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, setLang, t, dir } = useStaffT();
  const { staffName } = useStaffFlags();

  const isActive = (n: NavItem) => (n.exact ? pathname === n.href : pathname === n.href || pathname.startsWith(n.href + "/"));

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    clearOfflineData();
    router.replace("/login");
  };

  return (
    <div dir={dir} className="staff">
      <header className="sticky top-0 z-40 border-b border-s-line bg-s-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-2 px-4 sm:gap-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <LogoFull height={54} taglineFromSm />
            <span className="s-label hidden text-s-ink-3 sm:inline">{staffName ? `${roleLabel} · ${staffName}` : roleLabel}</span>
          </div>

          <nav aria-label={roleLabel} className="ms-6 hidden h-full items-stretch gap-1 md:flex">
            {nav.map((n) => {
              const active = isActive(n);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-2 px-3 text-[14px] transition-colors ${active ? "text-s-ink" : "text-s-ink-3 hover:text-s-ink-2"}`}
                >
                  <Icon name={n.icon} size={20} fill={active} />
                  {n.label}
                  {!!n.badge && (
                    <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-s-accent px-1.5 text-[11px] font-semibold text-s-on-accent">
                      {n.badge > 99 ? "99+" : n.badge}
                    </span>
                  )}
                  <span className={`absolute inset-x-2 -bottom-px h-px bg-s-accent transition-opacity ${active ? "opacity-100" : "opacity-0"}`} aria-hidden="true" />
                </Link>
              );
            })}
          </nav>

          <div className="ms-auto flex items-center gap-1">
            <InstallButton />
            <ThemeToggle
              labels={{ toLight: t("lightMode"), toDark: t("darkMode") }}
              className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 transition-colors hover:bg-s-hover hover:text-s-ink"
            />
            <label className="relative">
              <span className="sr-only">{t("language")}</span>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as StaffLang)}
                className="h-10 cursor-pointer appearance-none rounded-[10px] border border-s-line bg-s-surface ps-3 pe-8 text-[13px] font-medium tracking-[0.08em] text-s-ink hover:border-s-line-strong"
              >
                <option value="fr">FR</option>
                <option value="en">EN</option>
                <option value="ar">ع</option>
              </select>
              <Icon name="expand_more" size={16} className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-s-ink-3" />
            </label>
            <button
              type="button"
              onClick={logout}
              aria-label={t("logout")}
              title={t("logout")}
              className="grid h-10 w-10 place-items-center rounded-[10px] text-s-ink-3 transition-colors hover:bg-s-hover hover:text-s-ink"
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
        </div>
      </header>
      <ConnectionBanner />

      <main key={pathname} className="page-in pb-[calc(72px+env(safe-area-inset-bottom))] md:pb-0">{children}</main>

      {/* Phone tab bar */}
      <nav
        aria-label={roleLabel}
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-s-line bg-s-bg/95 backdrop-blur-xl md:hidden"
      >
        <ul className="flex h-16">
          {nav.map((n) => {
            const active = isActive(n);
            return (
              <li key={n.href} className="flex flex-1">
                <Link
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] tracking-[0.04em] ${active ? "text-s-ink" : "text-s-ink-3"}`}
                >
                  <span className="relative">
                    <Icon name={n.icon} size={22} fill={active} />
                    {!!n.badge && (
                      <span className="tabular absolute -top-1.5 -end-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-s-accent px-1 text-[10px] font-semibold text-s-on-accent">
                        {n.badge > 99 ? "99+" : n.badge}
                      </span>
                    )}
                  </span>
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
