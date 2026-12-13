"use client";

import { useEffect, useRef, useState, useCallback, type ReactNode } from "react";

/* ── Icon (Material Symbols, light weight; decorative by default) ── */
export function Icon({
  name,
  size = 20,
  fill = false,
  weight = 300,
  className = "",
}: {
  name: string;
  size?: number;
  fill?: boolean;
  weight?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined select-none leading-none ${className}`}
      style={{ fontSize: size, fontVariationSettings: `'FILL' ${fill ? 1 : 0}, 'wght' ${weight}, 'opsz' ${Math.min(48, Math.max(20, size))}` }}
    >
      {name}
    </span>
  );
}

/* ── Bottom sheet / dialog ────────────────────────────────── */
export function Sheet({
  open,
  onClose,
  label,
  children,
  maxWidth = 560,
  dark = false,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  maxWidth?: number;
  /** a dark panel behind a photo that runs to the corners: no light fringe where the rounded corner cuts the picture */
  dark?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) {
        const f = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])'
        );
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
      <div className="g-fade-in absolute inset-0 bg-[rgb(18_15_12/0.5)] backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`g-sheet-in relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[22px] ${dark ? "bg-[#1b1612]" : "bg-g-surface"} text-g-ink outline-none sm:rounded-[22px]`}
        style={{ maxWidth, overscrollBehavior: "contain" }}
      >
        {children}
      </div>
    </div>
  );
}

/* ── Toasts ───────────────────────────────────────────────── */
type ToastMsg = { id: number; text: string; tone: "ok" | "error" };

export function useToast() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const show = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-1), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const node = (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(12px+env(safe-area-inset-top))] z-[90] flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`g-rise pointer-events-auto flex max-w-[24rem] items-center gap-2.5 rounded-full px-5 py-3 text-[14px] shadow-g-float ${
            t.tone === "error" ? "bg-g-danger text-white" : "bg-g-ink text-g-on-ink"
          }`}
        >
          <Icon name={t.tone === "error" ? "error" : "check"} size={18} weight={400} />
          <span className="text-pretty">{t.text}</span>
        </div>
      ))}
    </div>
  );
  return { show, node };
}

/* ── Quantity stepper  -  thin outline ──────────────────────── */
export function Stepper({
  value,
  onInc,
  onDec,
  labels,
  size = "md",
  deletable = false,
}: {
  value: number;
  onInc: () => void;
  onDec: () => void;
  labels: { inc: string; dec: string; qty: string };
  size?: "sm" | "md";
  /** show a trash icon at 1, since decrementing removes the line */
  deletable?: boolean;
}) {
  const btn = size === "sm" ? "h-8 w-8" : "h-11 w-11";
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={labels.qty}>
      <button
        type="button"
        onClick={onDec}
        aria-label={labels.dec}
        className={`${btn} grid place-items-center rounded-full border border-g-line text-g-ink transition-[border-color,transform,translate,scale] hover:border-g-ink active:scale-90`}
      >
        <Icon name={deletable && value === 1 ? "delete" : "remove"} size={18} />
      </button>
      <span className="tabular min-w-8 text-center text-[16px]" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={onInc}
        aria-label={labels.inc}
        className={`${btn} grid place-items-center rounded-full border border-g-line text-g-ink transition-[border-color,transform,translate,scale] hover:border-g-ink active:scale-90`}
      >
        <Icon name="add" size={18} />
      </button>
    </div>
  );
}

/* ── Choice row group (radio-like), hairline style ────────── */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; icon?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-full border px-4 text-[15px] transition-[background-color,color,border-color] disabled:cursor-not-allowed disabled:opacity-35 ${
              active ? "border-g-ink bg-g-ink text-g-on-ink" : "border-g-line text-g-ink hover:border-g-ink-3"
            }`}
          >
            {o.icon && <Icon name={o.icon} size={18} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Buttons ──────────────────────────────────────────────── */
export function PrimaryButton({
  children,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-g-ink px-6 text-[15px] font-medium tracking-[0.02em] text-g-on-ink transition-[opacity,transform,translate,scale] hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-g-line px-6 text-[15px] font-medium tracking-[0.02em] text-g-ink transition-[border-color,transform,translate,scale] hover:border-g-ink active:scale-[0.98] disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

/** Small-caps kicker + serif title, used to open sections */
export function SectionTitle({
  kicker,
  title,
  id,
  aside,
}: {
  kicker?: string;
  title: string;
  id?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <p className="g-label text-g-brand">{kicker}</p>}
        <h2 id={id} className="font-dish mt-1 text-[34px] leading-[1.05] text-balance">
          {title}
        </h2>
      </div>
      {aside}
    </div>
  );
}
