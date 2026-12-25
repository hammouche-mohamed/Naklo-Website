"use client";

import ThemeToggle from "@/components/shared/ThemeToggle";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon, Sheet, Stepper, Segmented, PrimaryButton, GhostButton, useToast } from "@/components/guest/ui";
import { useGuestLang, formatPrice, localName } from "@/lib/guest/i18n";
import { cart, useCart, cartCount, cartTotal, readCookie, rememberOrder, lineLabel } from "@/lib/guest/cart";
import { saveOrderLines, currentSlug } from "@/lib/guest/reorder";
import { parseOpeningHours, isOpenNow } from "@/lib/openingHours";

type OrderType = "dine-in" | "takeaway";
type TakeawayMode = "pickup" | "delivery";

const inputCls =
  "h-12 w-full border-0 border-b border-g-line bg-transparent px-0 text-[17px] text-g-ink placeholder:text-g-ink-3 transition-colors focus:border-g-ink focus:outline-none aria-[invalid=true]:border-g-danger";

function storedTableNumber(): string {
  try {
    return localStorage.getItem("naklo_table_number") ?? " - ";
  } catch {
    return " - ";
  }
}

export default function CartPage() {
  const router = useRouter();
  const { lang, t, dir } = useGuestLang();
  const toast = useToast();
  const lines = useCart();

  const [hydrated, setHydrated] = useState(false);
  const [tableId, setTableId] = useState<string | null>(null);
  const [tableNumber, setTableNumber] = useState(" - ");
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(true);
  const [orderType, setOrderType] = useState<OrderType>("dine-in");
  const [mode, setMode] = useState<TakeawayMode>("pickup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ phone?: string; address?: string }>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [slug, setSlug] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; discount: number; label: string } | null>(null);
  const [promoMsg, setPromoMsg] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);

  useEffect(() => {
    const tId = readCookie("naklo_table_id");
    setTableId(tId);
    setTableNumber(storedTableNumber());
    setOrderType(tId && readCookie("naklo_order_type") !== "takeaway" ? "dine-in" : "takeaway");
    try {
      setRestaurantId(localStorage.getItem("naklo_restaurant_id"));
      setName(localStorage.getItem("naklo_customer_name") ?? "");
      setPhone(localStorage.getItem("naklo_customer_phone") ?? "");
      const slug = localStorage.getItem("naklo_restaurant_slug");
      setSlug(slug);
      if (slug) {
        const q = tId ? `?tableId=${encodeURIComponent(tId)}` : "";
        fetch(`/api/restaurants/${encodeURIComponent(slug)}/menu${q}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!d) return;
            setIsOpen(isOpenNow(parseOpeningHours(d.settings?.openingHours)));
            const tableReset = !!d.table && (d.table.status === "available" || d.table.status === "cleaning");
            if (tableReset && localStorage.getItem("naklo_table_was_occupied") === "1") {
              localStorage.removeItem("naklo_my_orders");
              localStorage.removeItem("naklo_table_was_occupied");
              cart.clear();
            } else if (d.table?.status === "occupied") {
              localStorage.setItem("naklo_table_was_occupied", "1");
            }
          })
          .catch(() => {});
      }
    } catch {}
    setHydrated(true);
  }, []);

  const count = cartCount(lines);
  const subtotal = cartTotal(lines);
  const total = Math.max(0, subtotal - (promo?.discount ?? 0));

  // Ask the server what a promo code is worth for this cart (the real discount is recomputed when ordering)
  const checkPromo = useCallback(
    async (code: string) => {
      if (!slug || !code.trim()) return null;
      const res = await fetch(`/api/restaurants/${encodeURIComponent(slug)}/promo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, lines: lines.map((l) => ({ id: l.menuItemId, qty: l.qty, unitPrice: l.unitPrice })) }),
      });
      return res.ok ? ((await res.json()) as { valid: boolean; applies?: boolean; discount?: number; label?: string }) : null;
    },
    [slug, lines]
  );
  const applyPromo = async () => {
    setPromoBusy(true);
    setPromoMsg("");
    try {
      const r = await checkPromo(promoInput);
      if (!r?.valid) setPromoMsg(t("promoInvalid"));
      else if (!r.applies) setPromoMsg(t("promoNoEffect"));
      else {
        setPromo({ code: promoInput.trim().toUpperCase(), discount: r.discount ?? 0, label: r.label ?? "" });
        setPromoInput("");
      }
    } finally {
      setPromoBusy(false);
    }
  };
  // keep the discount right when the cart changes
  useEffect(() => {
    if (!promo) return;
    let alive = true;
    checkPromo(promo.code).then((r) => {
      if (!alive) return;
      if (r?.valid && r.applies) setPromo((p) => (p ? { ...p, discount: r.discount ?? 0, label: r.label ?? p.label } : p));
      else setPromo(null);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines]);

  const validate = () => {
    const e: typeof errors = {};
    if (orderType === "takeaway") {
      if (!phone.trim()) e.phone = t("phoneRequired");
      if (mode === "delivery" && !address.trim()) e.address = t("addressRequired");
    }
    setErrors(e);
    if (e.phone) document.getElementById("phone")?.focus();
    else if (e.address) document.getElementById("address")?.focus();
    return !e.phone && !e.address;
  };

  const review = () => {
    if (!isOpen) return toast.show(t("closedCantOrder"), "error");
    if (orderType === "dine-in" && !tableId) return toast.show(t("tableRequired"), "error");
    if (!validate()) return;
    setConfirmOpen(true);
  };

  const placeOrder = async () => {
    if (!restaurantId || lines.length === 0) return;
    setPlacing(true);
    let instructions = notes.trim();
    if (orderType === "takeaway") {
      const who = `[Client: ${name.trim() || " - "} | Tél: ${phone.trim()}]`;
      const how = mode === "delivery" ? `[Livraison: ${address.trim()}]` : "[À emporter: retrait sur place]";
      instructions = `${who} ${how}${instructions ? ` | ${instructions}` : ""}`;
    }
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          tableId: orderType === "dine-in" ? tableId : null,
          orderType,
          specialInstructions: instructions || undefined,
          customerName: orderType === "takeaway" ? name.trim() || undefined : undefined,
          customerPhone: orderType === "takeaway" ? phone.trim() || undefined : undefined,
          promoCode: promo?.code,
          // The server prices every line from the menu; we only send choices
          items: lines.map((l) => ({
            id: l.menuItemId,
            qty: l.qty,
            size: l.size ?? null,
            extras: l.extras.map((e) => e.name),
            removed: l.without,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // what the server says (closed, dish gone...) is shown as it is; anything else is a connection problem
        throw Object.assign(new Error(typeof data.error === "string" ? data.error : ""), { fromServer: true });
      }
      const data = await res.json();
      try {
        if (orderType === "takeaway") {
          localStorage.setItem("naklo_customer_name", name.trim());
          localStorage.setItem("naklo_customer_phone", phone.trim());
        }
      } catch {}
      rememberOrder(data.order.id);
      saveOrderLines(data.order.id, currentSlug() ?? "", lines);
      cart.clear();
      router.replace(`/order-status?orderId=${data.order.id}`);
    } catch (err) {
      setPlacing(false);
      setConfirmOpen(false);
      // a browser's own wording ("Failed to fetch") means nothing to a guest: say the order did not go through
      toast.show(err instanceof Error && (err as { fromServer?: boolean }).fromServer && err.message ? err.message : t("orderFailed"), "error");
    }
  };

  const label = "g-label mb-4 block text-g-ink-3";

  return (
    <div dir={dir} className="guest pb-[calc(8rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 bg-g-bg/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[36rem] items-center gap-2 px-3">
          <Link href="/menu" aria-label={t("back")} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken">
            <Icon name={dir === "rtl" ? "arrow_forward" : "arrow_back"} size={22} />
          </Link>
          <p className="g-label flex-1 text-center text-g-ink-2">{t("cart")}</p>
          <ThemeToggle labels={{ toLight: t("lightMode"), toDark: t("darkMode") }} className="grid h-10 w-10 place-items-center rounded-full hover:bg-g-sunken" />
        </div>
      </header>

      <main className="mx-auto max-w-[36rem] px-6">
        {hydrated && lines.length === 0 ? (
          <div className="g-section-rise flex min-h-[70dvh] flex-col items-center justify-center text-center">
            <h1 className="font-dish text-[40px] leading-tight">{t("cartEmptyTitle")}</h1>
            <p className="mt-2 text-[15px] font-light text-g-ink-2">{t("cartEmptyBody")}</p>
            <Link
              href="/menu"
              className="g-pill-press mt-8 flex min-h-[52px] items-center rounded-full bg-g-ink px-8 text-[15px] font-medium text-g-on-ink hover:opacity-90"
            >
              {t("browseMenu")}
            </Link>
          </div>
        ) : (
          <>
            <div className="g-section-rise" style={{ "--i": 0 } as React.CSSProperties}>
              <h1 className="font-dish pt-4 text-[44px] leading-none">{t("yourOrder")}</h1>
              <p className="tabular mt-2 text-[14px] font-light text-g-ink-3">{t("items", { n: count })}</p>
            </div>

            {/* Items */}
            <ul className="mt-8 divide-y divide-g-line border-y border-g-line">
              {lines.map((l, idx) => {
                const detail = [
                  l.size,
                  l.extras.length ? `+ ${l.extras.map((e) => lineLabel(l, e.name, lang)).join(", ")}` : null,
                  l.without.length ? `${t("without")} ${l.without.map((w) => lineLabel(l, w, lang)).join(", ")}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={l.key} className="g-card-enter flex gap-4 py-5" style={{ "--i": Math.min(idx, 8) } as React.CSSProperties}>
                    {l.image && (
                      <img src={l.image} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-[5px] object-cover transition-transform duration-300 hover:scale-105" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="font-dish text-[21px] leading-tight">{localName(l, lang)}</p>
                        <p className="tabular shrink-0 text-[15px]">{formatPrice(l.unitPrice * l.qty, lang)}</p>
                      </div>
                      {detail && <p className="mt-1 text-[13px] font-light text-g-ink-2">{detail}</p>}
                      <div className="mt-3">
                        <Stepper
                          size="sm"
                          deletable
                          value={l.qty}
                          onInc={() => cart.setQty(l.key, l.qty + 1)}
                          onDec={() => cart.setQty(l.key, l.qty - 1)}
                          labels={{ inc: t("increase"), dec: t("decrease"), qty: t("quantity") }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Link
              href="/menu"
              className="g-label mt-5 inline-flex min-h-11 items-center gap-2 text-g-ink-2 underline decoration-g-line underline-offset-8 hover:text-g-ink"
            >
              {t("addMore")}
            </Link>

            {/* Order type */}
            <section className="g-section-rise mt-12" style={{ "--i": 1 } as React.CSSProperties} aria-labelledby="type-h">
              <h2 id="type-h" className={label}>
                {t("orderType")}
              </h2>
              <Segmented<OrderType>
                label={t("orderType")}
                value={orderType}
                onChange={setOrderType}
                options={[
                  { value: "dine-in", label: t("dineIn"), disabled: !tableId },
                  { value: "takeaway", label: t("takeaway") },
                ]}
              />
              {orderType === "dine-in" && tableId && (
                <p className="mt-3 text-center text-[14px] font-light text-g-ink-2">
                  {t("table")} <span className="tabular text-g-ink">{tableNumber}</span>
                </p>
              )}
            </section>

            {orderType === "takeaway" && (
              <section className="mt-10" aria-labelledby="details-h">
                <h2 id="details-h" className={label}>
                  {t("yourDetails")}
                </h2>
                <Segmented<TakeawayMode>
                  label={t("takeaway")}
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "pickup", label: t("pickup") },
                    { value: "delivery", label: t("delivery") },
                  ]}
                />
                <div className="mt-6 flex flex-col gap-6">
                  <div>
                    <label htmlFor="name" className="text-[13px] text-g-ink-2">
                      {t("name")} <span className="text-g-ink-3">· {t("optional")}</span>
                    </label>
                    <input id="name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="phone" className="text-[13px] text-g-ink-2">
                      {t("phone")}
                    </label>
                    <input
                      id="phone"
                      name="tel"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (errors.phone) setErrors((x) => ({ ...x, phone: undefined }));
                      }}
                      placeholder={t("phonePlaceholder")}
                      aria-invalid={!!errors.phone}
                      aria-describedby={errors.phone ? "phone-err" : undefined}
                      className={`${inputCls} tabular`}
                    />
                    {errors.phone && (
                      <p id="phone-err" className="mt-2 text-[13px] text-g-danger">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                  {mode === "delivery" && (
                    <div>
                      <label htmlFor="address" className="text-[13px] text-g-ink-2">
                        {t("address")}
                      </label>
                      <input
                        id="address"
                        name="street-address"
                        autoComplete="street-address"
                        value={address}
                        onChange={(e) => {
                          setAddress(e.target.value);
                          if (errors.address) setErrors((x) => ({ ...x, address: undefined }));
                        }}
                        placeholder={t("addressPlaceholder")}
                        aria-invalid={!!errors.address}
                        aria-describedby={errors.address ? "address-err" : undefined}
                        className={inputCls}
                      />
                      {errors.address && (
                        <p id="address-err" className="mt-2 text-[13px] text-g-danger">
                          {errors.address}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Notes */}
            <section className="g-section-rise mt-10" style={{ "--i": 2 } as React.CSSProperties}>
              <label htmlFor="notes" className={label}>
                {t("notes")}
              </label>
              <textarea
                id="notes"
                name="notes"
                autoComplete="off"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("notesPlaceholder")}
                className="w-full resize-none border-0 border-b border-g-line bg-transparent px-0 py-2 text-[17px] text-g-ink placeholder:text-g-ink-3 focus:border-g-ink focus:outline-none"
              />
            </section>

            {/* Promo code */}
            <section aria-labelledby="promo-h" className="g-section-rise mt-10" style={{ "--i": 3 } as React.CSSProperties}>
              <h2 id="promo-h" className="g-label text-g-ink-3">
                {t("promoCodeLabel")}
              </h2>
              {promo ? (
                <p className="mt-3 flex items-center justify-between gap-3 text-[15px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon name="sell" size={18} className="shrink-0 text-g-brand" />
                    <span className="truncate">
                      <span className="tabular tracking-[0.1em]">{promo.code}</span> {promo.label && <span className="font-light text-g-ink-2">· {promo.label}</span>}
                    </span>
                  </span>
                  <button type="button" onClick={() => setPromo(null)} className="g-label shrink-0 text-g-ink-3 underline underline-offset-4 hover:text-g-ink">
                    {t("promoRemove")}
                  </button>
                </p>
              ) : (
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    applyPromo();
                  }}
                >
                  <input
                    name="promo-code"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase().replace(/\s/g, ""));
                      setPromoMsg("");
                    }}
                    placeholder="BIENVENUE10"
                    className="tabular h-12 min-w-0 flex-1 rounded-full border border-g-line bg-transparent px-5 text-[15px] tracking-[0.1em] focus:border-g-ink focus:outline-none"
                  />
                  <GhostButton type="submit" disabled={promoBusy || !promoInput.trim()} className="!min-h-12 shrink-0">
                    {t("promoApply")}
                  </GhostButton>
                </form>
              )}
              {promoMsg && (
                <p role="alert" className="mt-2 text-[13px] text-g-danger">
                  {promoMsg}
                </p>
              )}
            </section>

            {/* Total */}
            {promo && promo.discount > 0 && (
              <dl className="mt-8 flex items-baseline justify-between text-[15px] text-g-ink-2">
                <dt>{t("promoSavings")}</dt>
                <dd className="tabular">− {formatPrice(promo.discount, lang)}</dd>
              </dl>
            )}
            <dl className="mt-12 flex items-baseline justify-between border-t border-g-ink pt-5">
              <dt className="g-label">{t("total")}</dt>
              <dd className="tabular font-dish text-[34px] leading-none">{formatPrice(total, lang)}</dd>
            </dl>
          </>
        )}
      </main>

      {lines.length > 0 && (
        <div className="g-section-rise pb-safe fixed inset-x-0 bottom-0 z-30 px-4 pt-3 [background:linear-gradient(to_top,var(--color-g-bg)_65%,transparent)]">
          <div className="mx-auto mb-4 max-w-[30rem]">
            <PrimaryButton onClick={review} disabled={!isOpen} className="g-pill-press h-14 w-full">
              {isOpen ? (
                <>
                  <span>{t("checkout")}</span>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <span className="tabular">{formatPrice(total, lang)}</span>
                </>
              ) : (
                t("closedNow")
              )}
            </PrimaryButton>
            {!isOpen && <p className="mt-2 text-center text-[13px] text-g-ink-2">{t("closedCantOrder")}</p>}
          </div>
        </div>
      )}

      <Sheet open={confirmOpen} onClose={() => !placing && setConfirmOpen(false)} label={t("confirmTitle")}>
        <div className="overflow-y-auto px-6 pb-2 pt-8" style={{ overscrollBehavior: "contain" }}>
          <p className="g-label text-g-brand">
            {orderType === "dine-in" ? (
              <>
                {t("table")} <span className="tabular">{tableNumber}</span> · {t("dineIn")}
              </>
            ) : mode === "delivery" ? (
              t("delivery")
            ) : (
              `${t("takeaway")} · ${t("pickup")}`
            )}
          </p>
          <h2 className="font-dish mt-2 text-[34px] leading-tight">{t("confirmTitle")}</h2>
          {orderType === "takeaway" && mode === "delivery" && <p className="mt-1 text-[14px] font-light text-g-ink-2">{address}</p>}
          <ul className="mt-6 divide-y divide-g-line border-y border-g-line">
            {lines.map((l) => (
              <li key={l.key} className="flex items-baseline justify-between gap-4 py-3 text-[15px]">
                <span className="min-w-0">
                  <span className="tabular me-3 text-g-ink-3">{l.qty}×</span>
                  {localName(l, lang)}
                  {l.size && <span className="font-light text-g-ink-2"> · {l.size}</span>}
                </span>
                <span className="tabular shrink-0">{formatPrice(l.unitPrice * l.qty, lang)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-baseline justify-between">
            <span className="g-label">{t("total")}</span>
            <span className="tabular font-dish text-[30px] leading-none">{formatPrice(total, lang)}</span>
          </div>
        </div>
        <div className="pb-safe grid shrink-0 grid-cols-[1fr_2fr] gap-3 px-6 py-5">
          <GhostButton onClick={() => setConfirmOpen(false)} disabled={placing}>
            {t("back")}
          </GhostButton>
          <PrimaryButton onClick={placeOrder} disabled={placing}>
            {placing ? (
              <>
                <Icon name="progress_activity" size={18} className="animate-spin" />
                {t("placing")}
              </>
            ) : (
              t("confirmSend")
            )}
          </PrimaryButton>
        </div>
      </Sheet>

      {toast.node}
    </div>
  );
}
