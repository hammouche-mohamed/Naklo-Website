"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";

const navItems = [
  { href: "/dashboard", icon: "dashboard", key: "dashboard" as const },
  { href: "/orders", icon: "restaurant", key: "liveOrders" as const },
  { href: "/menu-manager", icon: "menu_book", key: "menuManager" as const },
  { href: "/stock", icon: "inventory", key: "stock" as const },
  { href: "/table-manager", icon: "grid_view", key: "tableManager" as const },
  { href: "/staff", icon: "badge", key: "staff" as const },
  { href: "/history", icon: "history", key: "history" as const },
  { href: "/analytics", icon: "monitoring", key: "analytics" as const },
  { href: "/subscription", icon: "payments", key: "subscription" as const },
  { href: "/settings", icon: "settings", key: "settings" as const },
];

export default function SideNav() {
  const pathname = usePathname();
  const { lang, rtl } = useLanguage();

  return (
    <aside
      className={`fixed top-0 h-full w-64 flex flex-col py-lg z-50 print:hidden ${rtl ? "right-0" : "left-0"}`}
      style={{
        backgroundColor: "var(--color-surface-container-lowest)",
        boxShadow: rtl ? "-4px 0 24px rgba(0,0,0,0.06)" : "4px 0 24px rgba(0,0,0,0.06)",
      }}
    >
      {/* Brand */}
      <div className="px-lg mb-xl">
        <div className="flex items-center gap-sm mb-xs">
          {/* Logo mark */}
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined text-white" style={{ fontSize: "18px", fontVariationSettings: "'FILL' 1" }}>
              nfc
            </span>
          </div>
          <h1 className="font-display-lg text-[22px] font-bold" style={{ color: "var(--color-primary)" }}>
            Naklo
          </h1>
        </div>
        <p className={`font-label-md text-xs ${rtl ? "pr-[40px]" : "pl-[40px]"}`} style={{ color: "var(--color-on-surface-variant)", opacity: 0.6 }}>
          Algeria Central Branch
        </p>
      </div>

      {/* Nav section label */}
      <p className="px-lg mb-xs font-label-md text-[10px] uppercase tracking-widest"
        style={{ color: "var(--color-on-surface-variant)", opacity: 0.4 }}>
        {t(lang, "mainMenu")}
      </p>

      {/* Nav links */}
      <nav className="flex-1 flex flex-col gap-xs overflow-y-auto custom-scrollbar px-sm">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-md rounded-xl font-label-md transition-all duration-200 group relative ${
                isActive
                  ? "font-bold"
                  : "hover:bg-surface-container-high"
              }`}
              style={isActive ? {
                padding: "10px 14px",
                backgroundColor: "rgba(158,61,0,0.1)",
                color: "var(--color-primary)",
              } : {
                padding: "10px 14px",
                color: "var(--color-on-surface-variant)",
              }}
            >
              {/* Active indicator bar */}
              {isActive && (
                <span className={`absolute top-1/2 -translate-y-1/2 w-1 h-6 ${rtl ? "right-0 rounded-l-full" : "left-0 rounded-r-full"}`}
                  style={{ backgroundColor: "var(--color-primary)" }} />
              )}
              <span
                className="material-symbols-outlined transition-all"
                style={{
                  fontSize: "20px",
                  fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0",
                  color: isActive ? "var(--color-primary)" : "var(--color-on-surface-variant)",
                }}
              >
                {item.icon}
              </span>
              <span>{t(lang, item.key)}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom actions */}
      <div className="mt-auto px-sm pt-md" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
        <div className="flex items-center justify-between px-md py-sm">
          <Link
            href="/login"
            className="flex items-center gap-md rounded-xl transition-all duration-200 group"
            style={{ color: "var(--color-error)" }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>logout</span>
            <span className="font-label-md">{t(lang, "logout")}</span>
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
}
