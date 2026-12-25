"use client";

import ThemeToggle from "@/components/shared/ThemeToggle";
import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Icon, Sheet, PrimaryButton, GhostButton, useToast } from "@/components/guest/ui";
import { useGuestLang, formatPrice, formatTime, type GuestKey } from "@/lib/guest/i18n";
import { rememberOrder } from "@/lib/guest/cart";
import { reorder, savedOrder, currentSlug } from "@/lib/guest/reorder";
import { playAlert, unlockAudio } from "@/lib/sounds";

type Status = "new" | "preparing" | "ready" | "completed" | "cancelled";

interface Order {
  id: string;
  status: Status;
  total: number;
  orderType?: string;
  estimatedWaitMins: number;
  createdAt: string;
  startedAt?: string | null;
  readyAt?: string | null;
  servedAt?: string | null;
  avgPrepMins?: number | null;
  review?: { rating: number } | null;
  table?: { number: string } | null;
  restaurant?: { name: string } | null;
  items: { name: string; qty: number; price: number; notes?: string | null }[];
}

const STEPS: { status: Status; key: GuestKey }[] = [
  { status: "new", key: "stepReceived" },
  { status: "preparing", key: "stepPreparing" },
  { status: "ready", key: "stepReady" },
  { status: "completed", key: "stepServed" },
];
const STEP_INDEX: Record<Status, number> = { new: 0, preparing: 1, ready: 2, completed: 3, cancelled: -1 };

function useElapsedMinutes(iso?: string) {
  const [mins, setMins] = useState<number | null>(null);
  useEffect(() => {
    if (!iso) return;
    const tick = () => setMins(Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000)));
    tick();
    const updateWhenVisible = () => document.visibilityState === "visible" && tick();
    const id = setInterval(updateWhenVisible, 15000);
    document.addEventListener("visibilitychange", updateWhenVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", updateWhenVisible);
    };
  }, [iso]);
  return mins;
}

function StatusContent() {
  const router = useRouter();
  const orderId = useSearchParams().get("orderId");
  const { lang, t, dir } = useGuestLang();
  const toast = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [rated, setRated] = useState<number | null>(null);
  const [rating, setRating] = useState(false);
  const prevStatus = useRef<Status | null>(null);
  const elapsed = useElapsedMinutes(order?.createdAt);

  const load = useCallback(async () => {
    if (!orderId) return setState("missing");
    try {
      const res = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const { order: o } = await res.json();
      if (prevStatus.current && prevStatus.current !== o.status && o.status === "ready") {
        unlockAudio().then(() => playAlert("ready")).catch(() => {});
        if ("vibrate" in navigator) navigator.vibrate?.([120, 60, 120]);
      }
      prevStatus.current = o.status;
      setOrder(o);
      setState("ready");
    } catch {
      setState((s) => (s === "ready" ? s : "missing"));
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) rememberOrder(orderId);
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 5000);
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      clearInterval(id);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [load, orderId]);

  const sendReview = async () => {
    if (!stars) return;
    setRating(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/review`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating: stars, comment }) });
      if (!res.ok && res.status !== 409) throw new Error();
      setRated(stars);
    } catch {
      toast.show(t("orderFailed"), "error");
    } finally {
      setRating(false);
    }
  };

  const doReorder = async () => {
    if (!order || reordering) return;
    setReordering(true);
    const r = await reorder(order.id).catch(() => null);
    setReordering(false);
    if (!r || r.added === 0) return toast.show(t("reorderNone"), "error");
    router.push("/cart");
  };

  const cancel = async () => {
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      if (!res.ok) throw new Error();
      await load();
    } catch {
      toast.show(t("cancelFailed"), "error");
    } finally {
      setCancelling(false);
      setCancelOpen(false);
    }
  };

  if (state === "loading") {
    return (
      <div dir={dir} className="guest grid place-items-center" aria-busy="true">
        <p className="g-label g-breathe text-g-ink-3">{t("loading")}</p>
      </div>
    );
  }

  if (state === "missing" || !order) {
    return (
      <div dir={dir} className="guest grid place-items-center px-8 text-center">
        <div>
          <h1 className="font-dish text-[40px] leading-tight">{t("orderNotFound")}</h1>
          <p className="mt-2 text-[15px] font-light text-g-ink-2">{t("orderNotFoundBody")}</p>
          <Link href="/menu" className="mt-8 inline-flex min-h-[52px] items-center rounded-full bg-g-ink px-8 text-[15px] font-medium text-g-on-ink hover:opacity-90">
            {t("browseMenu")}
          </Link>
        </div>
      </div>
    );
  }

  const idx = STEP_INDEX[order.status];
  const cancelled = order.status === "cancelled";
  const takeaway = order.orderType === "takeaway" || !order.table;
  const ref = order.id.slice(-4).toUpperCase();
  const live = !cancelled && order.status !== "completed";

  const headline: Record<Status, [GuestKey, GuestKey]> = {
    new: ["statusNew", "statusNewBody"],
    preparing: ["statusPreparing", "statusPreparingBody"],
    ready: ["statusReady", takeaway ? "statusReadyTakeaway" : "statusReadyBody"],
    completed: ["statusCompleted", "statusCompletedBody"],
    cancelled: ["statusCancelled", "statusCancelledBody"],
  };
  const [titleKey, bodyKey] = headline[order.status];

  // A real estimate: this restaurant's average time over the last two weeks, minus what has already passed
  const usual = order.avgPrepMins ?? order.estimatedWaitMins;
  const left = usual - (elapsed ?? 0);
  const eta = order.status === "new" || order.status === "preparing" ? (left >= 2 ? t("eta", { n: Math.round(left) }) : (elapsed ?? 0) <= usual + 3 ? t("etaSoon") : t("etaLate")) : null;
  const stepTimes = [order.createdAt, order.startedAt, order.readyAt, order.servedAt];
  const doneReview = rated ?? order.review?.rating ?? null;

  return (
    <div dir={dir} className="guest pb-16">
      <header className="sticky top-0 z-30 bg-g-bg/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[36rem] items-center gap-2 px-3">
          <Link href="/menu" aria-label={t("menu")} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken">
            <Icon name="close" size={22} />
          </Link>
          <p className="g-label tabular flex-1 text-center text-g-ink-2">{t("orderNo", { id: ref })}</p>
          <ThemeToggle labels={{ toLight: t("lightMode"), toDark: t("darkMode") }} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken" />
          {!cancelled && (
            <Link href={`/receipt/${order.id}`} aria-label={t("receipt")} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken">
              <Icon name="receipt_long" size={22} />
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-[36rem] px-6">
        <section aria-live="polite" className="pt-12 text-center">
          <p className="g-label text-g-brand">
            {live ? (
              <span className="inline-flex items-center gap-2">
                <span className="g-breathe h-1.5 w-1.5 rounded-full bg-g-brand" aria-hidden="true" />
                {order.restaurant?.name ?? ""}
              </span>
            ) : (
              order.restaurant?.name ?? ""
            )}
          </p>
          <h1 key={order.status} className="font-dish g-rise mx-auto mt-4 max-w-[16ch] text-[50px] leading-[0.98] text-balance">
            {t(titleKey)}
          </h1>
          <p className="mx-auto mt-4 max-w-[26ch] text-[16px] font-light leading-relaxed text-g-ink-2 text-pretty">{t(bodyKey)}</p>
          {eta && <p className="g-label tabular mt-5 text-g-brand">{eta}</p>}
        </section>

        {/* Progress */}
        {!cancelled && (
          <ol className="mt-12 grid grid-cols-4" aria-label={t(titleKey)}>
            {STEPS.map((s, i) => {
              const done = i <= idx;
              return (
                <li key={s.status} aria-current={i === idx ? "step" : undefined} className="flex flex-col gap-3">
                  <span className="relative h-px bg-g-line">
                    <span
                      className="absolute inset-y-0 start-0 bg-g-ink transition-[width] duration-700"
                      style={{ width: done ? "100%" : "0%", height: 1 }}
                    />
                    <span
                      className={`absolute -top-[3px] start-0 h-[7px] w-[7px] rounded-full border transition-colors ${
                        done ? "border-g-ink bg-g-ink" : "border-g-ink-3 bg-g-bg"
                      } ${i === idx && live ? "g-status-pulse !border-g-brand !bg-g-brand" : ""}`}
                    />
                  </span>
                  <span className={`g-label !text-[10px] ${done ? "text-g-ink" : "text-g-ink-3"}`}>{t(s.key)}</span>
                  {done && stepTimes[i] && <span className="tabular -mt-2 text-[11px] font-light text-g-ink-3">{formatTime(stepTimes[i]!, lang)}</span>}
                </li>
              );
            })}
          </ol>
        )}

        {/* Facts */}
        <dl className="mt-12 grid grid-cols-3 divide-x divide-g-line border-y border-g-line text-center rtl:divide-x-reverse">
          <div className="py-4">
            <dt className="g-label !text-[10px] text-g-ink-3">{order.table ? t("table") : t("orderType")}</dt>
            <dd className="font-dish tabular mt-1 text-[24px]">{order.table ? order.table.number : t("takeaway")}</dd>
          </div>
          <div className="py-4">
            <dt className="g-label !text-[10px] text-g-ink-3">{t("time")}</dt>
            <dd className="font-dish tabular mt-1 text-[24px]">{formatTime(order.createdAt, lang)}</dd>
          </div>
          <div className="py-4">
            <dt className="g-label !text-[10px] text-g-ink-3">{live ? t("waiting") : t("total")}</dt>
            <dd className="font-dish tabular mt-1 text-[24px]">
              {live ? `${elapsed ?? 0}′` : formatPrice(order.total, lang)}
            </dd>
          </div>
        </dl>

        {/* Summary */}
        <section aria-labelledby="sum-h" className="mt-12">
          <h2 id="sum-h" className="g-label text-g-ink-3">
            {t("summary")}
          </h2>
          <ul className="mt-4 divide-y divide-g-line border-y border-g-line">
            {order.items.map((it, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 py-3.5 text-[15px]">
                <div className="min-w-0">
                  <p>
                    <span className="tabular me-3 text-g-ink-3">{it.qty}×</span>
                    {it.name}
                  </p>
                  {it.notes && <p className="mt-0.5 ps-8 text-[13px] font-light text-g-ink-2">{it.notes}</p>}
                </div>
                <span className="tabular shrink-0">{formatPrice(it.price * it.qty, lang)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-baseline justify-between">
            <span className="g-label">{t("total")}</span>
            <span className="tabular font-dish text-[30px] leading-none">{formatPrice(order.total, lang)}</span>
          </div>
        </section>

        {order.status === "completed" && (
          <section aria-labelledby="rate-h" className="mt-12 rounded-[20px] border border-g-line px-6 py-7 text-center">
            {doneReview ? (
              <>
                <div className="flex justify-center gap-1 text-g-brand" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Icon key={n} name="star" size={26} fill={n <= doneReview} />
                  ))}
                </div>
                <p className="font-dish mt-3 text-[26px] leading-tight">{doneReview >= 4 ? t("rateThanks") : t("rateThanksLow")}</p>
              </>
            ) : (
              <>
                <h2 id="rate-h" className="font-dish text-[28px] leading-tight">
                  {t("rateTitle")}
                </h2>
                <p className="mt-1 text-[14px] font-light text-g-ink-2">{t("rateSub")}</p>
                <div role="radiogroup" aria-label={t("rateTitle")} className="mt-5 flex justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={stars === n}
                      aria-label={t("rateStar", { n })}
                      onClick={() => setStars(n)}
                      className="grid h-12 w-12 place-items-center rounded-full text-g-brand transition-transform hover:scale-110"
                    >
                      <Icon name="star" size={34} fill={n <= stars} />
                    </button>
                  ))}
                </div>
                {stars > 0 && (
                  <div className="g-rise mt-4">
                    <textarea
                      name="review-comment"
                      rows={3}
                      maxLength={500}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={stars <= 3 ? t("rateLowPh") : t("rateCommentPh")}
                      className="w-full resize-none rounded-[14px] border border-g-line bg-g-surface px-4 py-3 text-[15px] focus:border-g-ink focus:outline-none"
                    />
                    <PrimaryButton onClick={sendReview} disabled={rating} className="mt-3 w-full">
                      {rating ? t("placing") : t("rateSend")}
                    </PrimaryButton>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        <div className="mt-10 flex flex-col items-center gap-3">
          {!cancelled && (
            <Link
              href={`/receipt/${order.id}`}
              className="g-pill-press flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-g-ink bg-g-surface text-[15px] font-medium text-g-ink hover:bg-g-sunken"
            >
              <Icon name="receipt_long" size={20} />
              {t("receipt")}
            </Link>
          )}
          {cancelled && savedOrder(order.id) && savedOrder(order.id)?.slug === currentSlug() && (
            <button
              type="button"
              onClick={doReorder}
              disabled={reordering}
              className="g-pill-press flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-g-ink bg-g-surface text-[15px] font-medium text-g-ink hover:bg-g-sunken disabled:opacity-50"
            >
              <Icon name="replay" size={20} />
              {t("reorderBtn")}
            </button>
          )}
          {(order.status === "completed" || cancelled || order.status === "ready") && (
            <Link href="/menu" className="flex min-h-[52px] w-full items-center justify-center rounded-full bg-g-ink text-[15px] font-medium text-g-on-ink hover:opacity-90">
              {t("browseMenu")}
            </Link>
          )}
          {order.status === "new" && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="g-label min-h-11 text-g-ink-3 underline decoration-g-line underline-offset-8 hover:text-g-danger"
            >
              {t("cancelOrder")}
            </button>
          )}
        </div>
      </main>

      <Sheet open={cancelOpen} onClose={() => !cancelling && setCancelOpen(false)} label={t("cancelOrderTitle")} maxWidth={420}>
        <div className="px-6 pb-6 pt-9 text-center">
          <h2 className="font-dish text-[32px] leading-tight">{t("cancelOrderTitle")}</h2>
          <p className="mt-2 text-[15px] font-light text-g-ink-2">{t("cancelOrderBody")}</p>
          <div className="pb-safe mt-8 grid grid-cols-2 gap-3">
            <GhostButton onClick={() => setCancelOpen(false)} disabled={cancelling}>
              {t("keepOrder")}
            </GhostButton>
            <PrimaryButton onClick={cancel} disabled={cancelling} className="!bg-g-danger !text-white">
              {cancelling ? t("placing") : t("confirmCancel")}
            </PrimaryButton>
          </div>
        </div>
      </Sheet>

      {toast.node}
    </div>
  );
}

export default function OrderStatusPage() {
  return (
    <Suspense fallback={<div className="guest" />}>
      <StatusContent />
    </Suspense>
  );
}
