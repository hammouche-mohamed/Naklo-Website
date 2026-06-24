import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Waitstaff POS — Naklo",
  description: "Mobile point of sale for waitstaff.",
};

export default function WaiterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
          <div className="flex items-center gap-xs px-sm py-[2px] rounded-full bg-green-100 text-green-700 border border-green-200">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            <span className="font-bold text-xs uppercase tracking-widest">Sarah M.</span>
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
        <Link href="/pos" className="flex flex-col items-center gap-1 w-20 pt-sm text-tertiary">
          <div className="w-16 h-8 rounded-full bg-tertiary/10 flex items-center justify-center">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>grid_view</span>
          </div>
          <span className="text-[11px] font-bold">Tables</span>
        </Link>
        
        <Link href="/pos/orders" className="flex flex-col items-center gap-1 w-20 pt-sm text-on-surface-variant hover:text-on-surface transition-colors">
          <div className="w-16 h-8 rounded-full flex items-center justify-center">
            <span className="material-symbols-outlined">receipt_long</span>
          </div>
          <span className="text-[11px] font-bold">Orders</span>
        </Link>

        <Link href="/pos/alerts" className="flex flex-col items-center gap-1 w-20 pt-sm text-on-surface-variant hover:text-on-surface transition-colors relative">
          <div className="absolute top-1 right-3 w-4 h-4 bg-red-500 text-white rounded-full flex items-center justify-center text-[9px] font-bold border-2 border-surface-container-lowest z-10">
            2
          </div>
          <div className="w-16 h-8 rounded-full flex items-center justify-center">
            <span className="material-symbols-outlined">notifications</span>
          </div>
          <span className="text-[11px] font-bold">Alerts</span>
        </Link>
      </nav>
    </div>
  );
}
