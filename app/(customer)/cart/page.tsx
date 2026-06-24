"use client";

import { useState } from "react";
import Link from "next/link";

/* ─── Mock Data ──────────────────────────────────────────── */
const mockCartItems = [
  { id: "item-1", name: "Couscous Royal", price: 1500, qty: 1, note: "Extra spicy harissa" },
  { id: "item-2", name: "Mint Tea Pot", price: 300, qty: 1 },
];

export default function CartPage() {
  const [tipPercent, setTipPercent] = useState(10);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [splitCount, setSplitCount] = useState(2);
  
  const subtotal = mockCartItems.reduce((acc, item) => acc + (item.price * item.qty), 0);
  const tax = subtotal * 0.19; // 19% VAT in Algeria
  const tip = (subtotal * tipPercent) / 100;
  const total = subtotal + tax + tip;

  return (
    <div className="bg-background text-on-background font-body-md min-h-screen pt-16 pb-32 px-lg max-w-[600px] mx-auto">
      {/* Header */}
      <header className="fixed top-0 left-0 w-full z-50 flex items-center px-lg h-16 bg-background/95 backdrop-blur-md border-b border-outline-variant">
        <Link href="/menu" className="w-10 h-10 rounded-full flex items-center justify-center transition-colors hover:bg-surface-container-high -ml-sm">
          <span className="material-symbols-outlined" style={{ fontSize: "24px" }}>arrow_back</span>
        </Link>
        <h1 className="font-headline-md ml-xs" style={{ fontSize: "20px" }}>Checkout</h1>
      </header>

      {/* Items List */}
      <section className="mt-xl">
        <h2 className="font-label-md font-bold uppercase tracking-wider mb-md" style={{ color: "var(--color-on-surface-variant)" }}>Your Order</h2>
        <div className="space-y-md">
          {mockCartItems.map(item => (
            <div key={item.id} className="flex items-start gap-md pb-md border-b border-outline-variant">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold"
                style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
                {item.qty}×
              </div>
              <div className="flex-1">
                <p className="font-bold text-base">{item.name}</p>
                {item.note && <p className="text-xs mt-1 italic" style={{ color: "var(--color-on-surface-variant)" }}>"{item.note}"</p>}
              </div>
              <p className="font-price-display font-bold" style={{ color: "var(--color-primary)" }}>
                {(item.price * item.qty).toLocaleString()} DZD
              </p>
            </div>
          ))}
        </div>
        <Link href="/menu" className="inline-flex items-center gap-xs mt-md font-bold transition-opacity hover:opacity-80" style={{ color: "var(--color-primary)" }}>
          <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
          Add more items
        </Link>
      </section>

      {/* Tip Selector */}
      <section className="mt-xl bg-surface-container-lowest p-lg rounded-2xl border border-outline-variant shadow-sm">
        <h2 className="font-label-md font-bold uppercase tracking-wider mb-md" style={{ color: "var(--color-on-surface-variant)" }}>Add a Tip</h2>
        <div className="flex gap-sm">
          {[0, 10, 15, 20].map(percent => (
            <button
              key={percent}
              onClick={() => setTipPercent(percent)}
              className="flex-1 py-sm rounded-xl font-bold transition-all border"
              style={{
                backgroundColor: tipPercent === percent ? "var(--color-primary)" : "transparent",
                borderColor: tipPercent === percent ? "var(--color-primary)" : "var(--color-outline-variant)",
                color: tipPercent === percent ? "white" : "var(--color-on-surface)"
              }}
            >
              {percent === 0 ? "No Tip" : `${percent}%`}
            </button>
          ))}
        </div>
      </section>

      {/* Breakdown */}
      <section className="mt-xl">
        <div className="space-y-sm text-sm" style={{ color: "var(--color-on-surface-variant)" }}>
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-price-display">{subtotal.toLocaleString()} DZD</span>
          </div>
          <div className="flex justify-between">
            <span>VAT (19%)</span>
            <span className="font-price-display">{tax.toLocaleString()} DZD</span>
          </div>
          {tip > 0 && (
            <div className="flex justify-between">
              <span>Tip ({tipPercent}%)</span>
              <span className="font-price-display">{tip.toLocaleString()} DZD</span>
            </div>
          )}
        </div>
        <div className="flex justify-between items-center mt-md pt-md border-t border-outline-variant">
          <span className="font-headline-sm font-bold">Total</span>
          <div className="text-right">
            <span className="font-price-display font-bold text-xl block" style={{ color: "var(--color-on-background)" }}>
              {total.toLocaleString()} DZD
            </span>
            <button 
              onClick={() => setIsSplitModalOpen(true)}
              className="text-xs font-bold text-primary hover:underline flex items-center justify-end gap-xs mt-1"
            >
              <span className="material-symbols-outlined" style={{ fontSize: "14px" }}>call_split</span>
              Split Bill
            </button>
          </div>
        </div>
      </section>

      {/* Fixed Footer Actions */}
      <div className="fixed bottom-0 left-0 w-full p-lg bg-background/95 backdrop-blur-md border-t border-outline-variant shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
        <div className="max-w-[600px] mx-auto flex gap-md">
          <button className="flex-1 py-md rounded-2xl font-bold border-2 transition-all active:scale-95"
            style={{ borderColor: "var(--color-primary)", color: "var(--color-primary)" }}>
            Pay Cash
          </button>
          <Link href="/order-status" className="flex-[2] py-md rounded-2xl font-bold text-white flex items-center justify-center gap-sm transition-all active:scale-95 shadow-md"
            style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}>
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>contactless</span>
            Pay digitally
          </Link>
        </div>
      </div>

      {/* --- Split Bill Modal --- */}
      {isSplitModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-sm animate-fade-up" style={{ animationDuration: "200ms" }}>
          <div className="bg-background w-full max-w-[600px] rounded-t-3xl p-xl shadow-2xl relative animate-slide-in-up">
            <button 
              onClick={() => setIsSplitModalOpen(false)}
              className="absolute top-md right-md w-10 h-10 rounded-full flex items-center justify-center bg-surface-container-low text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            <h2 className="font-display-md text-2xl font-bold mb-xs">Split the Bill</h2>
            <p className="text-on-surface-variant mb-xl">How many ways would you like to split the {total.toLocaleString()} DZD total?</p>

            <div className="flex items-center justify-center gap-xl py-xl border-y border-outline-variant mb-xl">
              <button 
                onClick={() => setSplitCount(Math.max(2, splitCount - 1))}
                className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-3xl hover:bg-primary/10 hover:text-primary transition-colors"
              >
                -
              </button>
              <div className="text-center w-24">
                <span className="font-display-lg text-6xl font-black text-primary">{splitCount}</span>
                <span className="block text-sm font-bold text-on-surface-variant uppercase tracking-widest mt-2">Ways</span>
              </div>
              <button 
                onClick={() => setSplitCount(Math.min(10, splitCount + 1))}
                className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-3xl hover:bg-primary/10 hover:text-primary transition-colors"
              >
                +
              </button>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-lg border border-outline-variant mb-xl flex justify-between items-center">
              <span className="font-bold text-on-surface-variant">Each person pays</span>
              <span className="font-price-display font-black text-2xl text-primary">{(total / splitCount).toLocaleString(undefined, { maximumFractionDigits: 0 })} DZD</span>
            </div>

            <button 
              onClick={() => setIsSplitModalOpen(false)}
              className="w-full py-md rounded-2xl font-bold text-white shadow-md transition-all active:scale-95"
              style={{ background: "linear-gradient(135deg, var(--color-primary), var(--color-primary-container))" }}
            >
              Confirm Split
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
