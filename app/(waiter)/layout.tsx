"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/LanguageContext";

export default function WaiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();
  const { lang, setLang } = useLanguage();

  useEffect(() => {
    const fetchNotifs = async () => {
      try {
        const res = await fetch("/api/admin/notifications", { credentials: "same-origin", cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const notifications = data.notifications || [];
        const unreads = notifications.filter((n: any) => !n.read);
        setUnreadCount(unreads.length);
      } catch (e) {
        console.error(e);
      }
    };

    fetchNotifs();
    const interval = setInterval(fetchNotifs, 5000);
    return () => {
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background font-body-md text-on-background pb-[80px]">
      {/* Top Bar */}
      <header className="fixed top-0 left-0 w-full z-40 flex items-center justify-between px-lg h-16 bg-surface-container-lowest border-b border-outline-variant shadow-sm">
        <div className="flex items-center gap-sm">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
               style={{ background: "linear-gradient(135deg, var(--color-tertiary), #4b63a6)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "16px", fontVariationSettings: "'FILL' 1" }}>point_of_sale</span>
          </div>
          <span className="font-display-md font-bold text-lg">Naklo POS</span>
        </div>
        <div className="flex items-center gap-sm">
          <div className="flex items-center gap-xs rounded-full bg-surface-container py-[4px] px-2 border border-outline-variant">
            {(["FR", "EN", "AR"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setLang(option.toLowerCase() as any)}
                className={`rounded-full px-2 py-[2px] text-[11px] font-bold transition-all ${lang === option.toLowerCase() ? "bg-primary text-white" : "text-on-surface-variant hover:text-on-surface"}`}
              >
                {option}
              </button>
            ))}
          </div>
          
          <Link href="/login" className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container transition-colors">
            <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "20px" }}>logout</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-16 min-h-screen">
        {children}
      </main>

      {/* Waiter Bottom Nav */}
      <nav className="fixed bottom-0 left-0 w-full h-[80px] bg-surface-container-lowest border-t border-outline-variant shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-50 px-md pb-md flex justify-around items-center">
        {[
          { href: "/pos", icon: "grid_view", label: "Tables", exact: true },
          { href: "/pos/orders", icon: "receipt_long", label: "Orders", exact: false },
          { href: "/pos/alerts", icon: "notifications", label: "Alerts", exact: false },
        ].map(({ href, icon, label, exact }) => {
          const isActive = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-1 w-20 pt-sm transition-colors relative ${
                isActive ? "text-tertiary" : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {label === "Alerts" && unreadCount > 0 && (
                <div className="absolute top-1 right-3 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-surface-container-lowest z-10 animate-pulse">
                  {unreadCount}
                </div>
              )}
              <div className={`w-16 h-8 rounded-full flex items-center justify-center ${
                isActive ? "bg-tertiary/10" : ""
              }`}>
                <span
                  className="material-symbols-outlined"
                  style={{ fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0" }}
                >
                  {icon}
                </span>
              </div>
              <span className="text-[11px] font-bold">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
