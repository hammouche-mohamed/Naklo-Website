"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/menu", icon: "restaurant_menu", label: "Menu" },
  { href: "/cart", icon: "shopping_basket", label: "Cart" },
  { href: "/order-status", icon: "receipt_long", label: "Orders" },
  { href: "/profile", icon: "person", label: "Profile" },
];

interface BottomNavProps {
  cartCount?: number;
}

export default function BottomNav({ cartCount = 0 }: BottomNavProps) {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 w-full z-40 md:hidden glass-nav border-t"
      style={{ borderColor: "var(--color-outline-variant)", height: "72px" }}>
      <div className="flex justify-around items-center h-full px-sm">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || pathname.startsWith(tab.href + "/");
          const isCart = tab.href === "/cart";
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex flex-col items-center justify-center relative transition-all active:scale-90"
              style={{ minWidth: "60px", paddingTop: "6px", paddingBottom: "6px" }}
            >
              {/* Active pill background */}
              {isActive && (
                <span
                  className="absolute inset-x-0 mx-auto rounded-full"
                  style={{
                    backgroundColor: "rgba(254,165,32,0.15)",
                    top: "2px",
                    height: "32px",
                    width: "56px",
                  }}
                />
              )}

              {/* Icon + cart badge */}
              <span className="relative">
                <span
                  className="material-symbols-outlined"
                  style={{
                    fontSize: "24px",
                    fontVariationSettings: isActive ? "'FILL' 1" : "'FILL' 0",
                    color: isActive
                      ? "var(--color-on-secondary-container)"
                      : "var(--color-on-surface-variant)",
                    transition: "color 0.2s, font-variation-settings 0.2s",
                  }}
                >
                  {tab.icon}
                </span>
                {isCart && cartCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center font-bold border-2 border-white"
                    style={{
                      backgroundColor: "var(--color-primary)",
                      color: "white",
                      fontSize: "9px",
                    }}
                  >
                    {cartCount > 9 ? "9+" : cartCount}
                  </span>
                )}
              </span>

              {/* Label */}
              <span
                className="text-[11px] mt-0.5 font-label-md transition-colors"
                style={{
                  color: isActive
                    ? "var(--color-on-secondary-container)"
                    : "var(--color-on-surface-variant)",
                  fontWeight: isActive ? 700 : 500,
                }}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
