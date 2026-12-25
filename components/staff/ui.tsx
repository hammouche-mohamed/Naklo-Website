"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/guest/ui";
import { useLanguage } from "@/lib/LanguageContext";

export { Icon };

/* ── Buttons ─────────────────────────────────────────────── */
type BtnVariant = "primary" | "ghost" | "quiet" | "danger";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-s-accent text-s-on-accent hover:brightness-110",
  ghost: "border border-s-line-strong text-s-ink hover:border-s-ink-3 hover:bg-s-hover",
  quiet: "text-s-ink-2 hover:bg-s-hover hover:text-s-ink",
  danger: "border border-s-danger/40 text-s-danger hover:bg-s-danger-soft",
};

export function SButton({
  variant = "ghost",
  size = "md",
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg" }) {
  const h = size === "sm" ? "min-h-9 px-3 text-[13px]" : size === "lg" ? "min-h-14 px-6 text-[16px]" : "min-h-11 px-4 text-[14px]";
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] font-medium tracking-[0.01em] transition-[background-color,border-color,color,filter,transform,translate,scale] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${h} ${BTN[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/* ── Status dot + label ──────────────────────────────────── */
export const STATUS_COLOR: Record<string, string> = {
  available: "bg-s-free",
  occupied: "bg-s-busy",
  reserved: "bg-s-reserved",
  cleaning: "bg-s-cleaning",
  new: "bg-s-accent",
  preparing: "bg-s-busy",
  ready: "bg-s-free",
  completed: "bg-s-ink-3",
  cancelled: "bg-s-danger",
};

export function StatusDot({ status, pulse = false }: { status: string; pulse?: boolean }) {
  return (
    <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
      {pulse && <span className={`g-breathe absolute inset-0 rounded-full ${STATUS_COLOR[status] ?? "bg-s-ink-3"}`} />}
      <span className={`relative h-2 w-2 rounded-full ${STATUS_COLOR[status] ?? "bg-s-ink-3"}`} />
    </span>
  );
}

/* ── Overlay plumbing: focus trap, Escape, scroll lock ───── */
function useOverlay(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key !== "Tab" || !ref.current) return;
      const f = ref.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])'
      );
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault();
        f[0].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);
  return ref;
}

/** Full-height panel from the end edge (full screen on phones). */
export function Drawer({
  open,
  onClose,
  label,
  width = 980,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  width?: number;
  children: ReactNode;
}) {
  const ref = useOverlay(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <div className="g-fade-in absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className="s-drawer-in relative flex h-dvh w-full flex-col border-s border-s-line bg-s-surface outline-none"
        style={{ maxWidth: width, overscrollBehavior: "contain", paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
      >
        {children}
      </div>
    </div>
  );
}

/** Small centred confirm dialog. */
export function Confirm({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useOverlay(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="g-fade-in absolute inset-0 bg-black/65" onClick={busy ? undefined : onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="g-rise relative w-full max-w-[24rem] rounded-[16px] border border-s-line bg-s-raised p-6 outline-none"
      >
        <h2 className="font-dish text-[28px] leading-tight text-balance">{title}</h2>
        {body && <p className="mt-2 text-[14px] leading-relaxed text-s-ink-2 text-pretty">{body}</p>}
        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <SButton onClick={onClose} disabled={busy}>
            {cancelLabel}
          </SButton>
          <SButton
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={busy}
            className={danger ? "!bg-s-danger !text-s-bg hover:!brightness-110" : ""}
          >
            {busy ? <Icon name="progress_activity" size={18} className="animate-spin" /> : confirmLabel}
          </SButton>
        </div>
      </div>
    </div>
  );
}

/* ── Toasts ──────────────────────────────────────────────── */
type ToastMsg = { id: number; text: string; tone: "ok" | "error" };

export function useStaffToast() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const show = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  const node = (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[95] flex flex-col items-center gap-2 px-4 md:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`g-rise pointer-events-auto flex max-w-[26rem] items-center gap-2.5 rounded-[12px] border px-4 py-3 text-[14px] ${
            t.tone === "error" ? "border-s-danger/40 bg-s-danger-soft text-s-danger" : "border-s-line-strong bg-s-raised text-s-ink"
          }`}
        >
          <Icon name={t.tone === "error" ? "error" : "check"} size={18} weight={400} className={t.tone === "error" ? "" : "text-s-free"} />
          <span className="text-pretty">{t.text}</span>
        </div>
      ))}
    </div>
  );
  return { show, node };
}

/* ── Segmented filter ────────────────────────────────────── */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="no-scrollbar flex max-w-full gap-1 overflow-x-auto">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`flex min-h-10 shrink-0 items-center gap-2 rounded-[10px] border px-3.5 text-[14px] transition-colors ${
              active ? "border-s-line-strong bg-s-raised text-s-ink" : "border-transparent text-s-ink-3 hover:text-s-ink-2"
            }`}
          >
            {o.label}
            {typeof o.count === "number" && (
              <span className={`tabular text-[12px] ${active ? "text-s-accent" : "text-s-ink-3"}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const LOAD_FAILED = {
  fr: { title: "Impossible de charger cet écran", body: "Ce n'est pas que la liste est vide : les données n'ont pas pu être lues. Vérifiez la connexion, puis réessayez.", retry: "Réessayer" },
  en: { title: "This screen could not be loaded", body: "It is not that the list is empty: the data could not be read. Check the connection, then try again.", retry: "Try again" },
  ar: { title: "تعذّر تحميل هذه الشاشة", body: "ليست القائمة فارغة: تعذّرت قراءة البيانات. تحقق من الاتصال ثم أعد المحاولة.", retry: "إعادة المحاولة" },
} as const;

/** What a screen shows when its FIRST load failed: never the "nothing here" message, which would be a lie. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { lang } = useLanguage();
  const x = LOAD_FAILED[lang === "ar" ? "ar" : lang === "en" ? "en" : "fr"];
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-s-danger/40 px-6 py-14 text-center">
      <Icon name="cloud_off" size={32} className="text-s-danger" />
      <p className="font-dish mt-4 text-[24px]">{x.title}</p>
      <p className="mt-1 max-w-[40ch] text-[14px] text-s-ink-3 text-pretty">{x.body}</p>
      <button type="button" onClick={onRetry} className="mt-5 min-h-11 rounded-[10px] border border-s-line-strong px-5 text-[14px] font-medium hover:bg-s-hover">
        {x.retry}
      </button>
    </div>
  );
}

export function Empty({ icon, title, body }: { icon: string; title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-s-line px-6 py-16 text-center">
      <Icon name={icon} size={32} className="text-s-ink-3" />
      <p className="font-dish mt-4 text-[26px]">{title}</p>
      {body && <p className="mt-1 max-w-[28ch] text-[14px] text-s-ink-3 text-pretty">{body}</p>}
    </div>
  );
}
