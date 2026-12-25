"use client";

import ThemeToggle from "@/components/shared/ThemeToggle";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/guest/ui";
import { useGuestLang, formatPrice, formatTime, formatDate, type GuestKey } from "@/lib/guest/i18n";
import { myOrders } from "@/lib/guest/cart";
import { reorder, savedOrder, currentSlug } from "@/lib/guest/reorder";
import { useToast } from "@/components/guest/ui";
import { useRouter } from "next/navigation";

interface OrderLite {
  id: string;
  status: string;
  total: number;
  createdAt: string;
  table?: { number: string } | null;
  restaurant?: { name: string } | null;
  items: { name: string; qty: number }[];
}

const STATUS: Record<string, { key: GuestKey; live: boolean }> = {
  new: { key: "stepReceived", live: true },
  preparing: { key: "stepPreparing", live: true },
  ready: { key: "stepReady", live: true },
  completed: { key: "stepServed", live: false },
  cancelled: { key: "statusCancelled", live: false },
};

export default function MyOrdersPage() {
  const { lang, t, dir } = useGuestLang();
  const [orders, setOrders] = useState<OrderLite[] | null>(null);
  const toast = useToast();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const slug = typeof window === "undefined" ? null : currentSlug();
  const again = async (id: string) => {
    setBusyId(id);
    const r = await reorder(id).catch(() => null);
    setBusyId(null);
    if (!r || r.added === 0) return toast.show(t("reorderNone"), "error");
    router.push("/cart");
  };

  useEffect(() => {
    const refs = myOrders();
    if (!refs.length) return setOrders([]);
    Promise.all(
      refs.map((r) =>
        fetch(`/api/orders/${r.id}`, { cache: "no-store" })
          .then((res) => (res.ok ? res.json() : null))
          .then((d) => (d?.order as OrderLite) ?? null)
          .catch(() => null)
      )
    ).then((list) => setOrders(list.filter((o): o is OrderLite => !!o)));
  }, []);

  const today = new Date().toDateString();

  return (
    <div dir={dir} className="guest pb-16">
      <header className="sticky top-0 z-30 bg-g-bg/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[36rem] items-center justify-between px-3">
          <Link href="/menu" aria-label={t("menu")} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken">
            <Icon name={dir === "rtl" ? "arrow_forward" : "arrow_back"} size={22} />
          </Link>
          <ThemeToggle labels={{ toLight: t("lightMode"), toDark: t("darkMode") }} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken" />
        </div>
      </header>

      <main className="mx-auto max-w-[36rem] px-6">
        <div className="g-section-rise" style={{ "--i": 0 } as React.CSSProperties}>
          <h1 className="font-dish pt-2 text-[48px] leading-none">{t("myOrders")}</h1>
          <p className="mt-3 text-[15px] font-light text-g-ink-2">{t("myOrdersBody")}</p>
        </div>

        <section className="g-section-rise mt-10" style={{ "--i": 1 } as React.CSSProperties} aria-busy={orders === null}>
          {orders === null ? (
            <div className="divide-y divide-g-line border-y border-g-line">
              {[0, 1].map((i) => (
                <div key={i} className="py-5">
                  <div className="g-skeleton h-6 w-1/2 rounded" />
                  <div className="g-skeleton mt-2 h-4 w-3/4 rounded" />
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="border-y border-g-line py-14 text-center">
              <p className="font-dish text-[28px]">{t("noOrders")}</p>
              <p className="mt-1 text-[14px] font-light text-g-ink-2">{t("noOrdersBody")}</p>
              <Link
                href="/menu"
                className="mt-7 inline-flex min-h-[52px] items-center rounded-full bg-g-ink px-8 text-[15px] font-medium text-g-on-ink hover:opacity-90"
              >
                {t("browseMenu")}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-g-line border-y border-g-line">
              {orders.map((o, idx) => {
                const s = STATUS[o.status] ?? STATUS.new;
                const when = new Date(o.createdAt).toDateString() === today ? t("today") : formatDate(o.createdAt, lang);
                return (
                  <li key={o.id} className="g-card-enter" style={{ "--i": Math.min(idx, 8) } as React.CSSProperties}>
                    <Link href={`/order-status?orderId=${o.id}`} className="group flex items-start gap-4 py-5">
                      <div className="min-w-0 flex-1">
                        <p className="g-label flex items-center gap-2 text-g-ink-3">
                          {s.live && <span className="g-breathe h-1.5 w-1.5 rounded-full bg-g-brand" aria-hidden="true" />}
                          <span className={s.live ? "text-g-brand" : ""}>{t(s.key)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular">
                            {when} {formatTime(o.createdAt, lang)}
                          </span>
                        </p>
                        <p className="font-dish mt-1.5 truncate text-[24px] leading-tight">{o.restaurant?.name ?? " - "}</p>
                        <p className="mt-1 line-clamp-1 text-[14px] font-light text-g-ink-2">
                          {o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 pt-6">
                        <span className="tabular text-[15px]">{formatPrice(o.total, lang)}</span>
                        <Icon
                          name={dir === "rtl" ? "chevron_left" : "chevron_right"}
                          size={20}
                          className="text-g-ink-3 transition-transform group-hover:translate-x-0.5"
                        />
                      </div>
                    </Link>
                    {o.status !== "cancelled" && savedOrder(o.id) && savedOrder(o.id)?.slug === slug && (
                      <button type="button" onClick={() => again(o.id)} disabled={busyId === o.id} className="g-pill-press mb-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-g-ink px-5 text-[14px] font-medium hover:bg-g-ink hover:text-g-on-ink disabled:opacity-50">
                        <Icon name="replay" size={18} />
                        {t("reorderBtn")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
      {toast.node}
    </div>
  );
}
