"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import ImagePicker from "@/components/admin/ImagePicker";
import StationsCard from "@/components/admin/StationsCard";
import AddressCard from "@/components/admin/AddressCard";
import AccountPasswordCard from "@/components/admin/AccountPasswordCard";
import { Icon, LoadFailed, SButton, useStaffToast } from "@/components/staff/ui";
import { resetStaffFlags } from "@/lib/staff/flags";
import { useConfirm, useUnsavedChanges } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";
import { useAdminT, type DayName } from "@/lib/admin/i18n";

const DAYS: DayName[] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
type Hours = Record<DayName, { open: boolean; from: string; to: string }>;
interface Filter {
  id: string;
  label: string;
  icon?: string;
}
const PRESETS = ["#bf4a05", "#7a2e2e", "#2f5d50", "#2c3e66", "#6b4f8a", "#b4582a", "#17130f"];
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

function parseHours(raw: unknown): Hours {
  let v: Partial<Hours> = {};
  try {
    v = typeof raw === "string" ? JSON.parse(raw) : {};
  } catch {}
  return Object.fromEntries(DAYS.map((d) => [d, { open: v[d]?.open ?? true, from: v[d]?.from ?? "11:00", to: v[d]?.to ?? "23:00" }])) as Hours;
}
const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || `f${Date.now()}`;

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="block text-[14px]">{label}</span>
        {hint && <span className="mt-0.5 block text-[12px] text-s-ink-3">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-s-accent" : "bg-s-line-strong"}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-[inset-inline-start] ${on ? "start-6" : "start-1"}`} />
      </button>
    </label>
  );
}

export default function SettingsPage() {
  const { t, day } = useAdminT();
  const { restaurant, reload, failed } = useAdmin();
  const toast = useStaffToast();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const [form, setForm] = useState<Record<string, string>>({});
  const [logo, setLogo] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [brand, setBrand] = useState<string>("");
  const [hours, setHours] = useState<Hours>(parseHours("{}"));
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = useState<Filter[]>([]);
  const [newFilter, setNewFilter] = useState("");
  const [initial, setInitial] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!restaurant) return;
    const s = (restaurant.settings ?? {}) as Record<string, unknown>;
    const f = {
      name: restaurant.name ?? "",
      cuisine: restaurant.cuisine ?? "",
      address: restaurant.address ?? "",
      phone: restaurant.phone ?? "",
      vatRate: String(s.vatRate ?? 19),
      serviceCharge: String(s.serviceCharge ?? 0),
      lateAfterMins: String(s.lateAfterMins ?? 15),
      discountLimitPct: String(s.discountLimitPct ?? 10),
    };
    let fl: Filter[] = [];
    try {
      fl = JSON.parse((s.customFilters as string) ?? "[]");
    } catch {}
    const fg = {
      notifNewOrder: (s.notifNewOrder as boolean) ?? true,
      notifLowStock: (s.notifLowStock as boolean) ?? true,
      notifStaffLogin: (s.notifStaffLogin as boolean) ?? false,
      notifSoundAlerts: (s.notifSoundAlerts as boolean) ?? true,
      stockEnabled: (s.stockEnabled as boolean) ?? false,
      stationsEnabled: (s.stationsEnabled as boolean) ?? false,
      waiterCanPay: (s.waiterCanPay as boolean) ?? false,
    };
    setForm(f);
    setLogo(restaurant.logo ?? null);
    setCover(restaurant.coverPhoto ?? null);
    setBrand((s.brandColor as string) ?? "");
    setHours(parseHours(s.openingHours));
    setFlags(fg);
    setFilters(Array.isArray(fl) ? fl : []);
    setInitial(JSON.stringify([f, restaurant.logo ?? null, restaurant.coverPhoto ?? null, s.brandColor ?? "", parseHours(s.openingHours), fg, fl]));
  }, [restaurant]);

  const snapshot = JSON.stringify([form, logo, cover, brand, hours, flags, filters]);
  const dirty = !!initial && snapshot !== initial;

  useUnsavedChanges(dirty);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const imgLabels = useMemo(() => ({ change: t("changePhoto"), remove: t("removePhoto") }), [t]);

  const save = async () => {
    if (!(await confirm({ title: ts("cfSave"), body: ts("cfSaveBody"), confirmLabel: ts("cfBtnSave") }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          cuisine: form.cuisine,
          address: form.address,
          phone: form.phone,
          logo,
          coverPhoto: cover,
          settings: {
            vatRate: form.vatRate,
            serviceCharge: form.serviceCharge,
            lateAfterMins: form.lateAfterMins,
            discountLimitPct: form.discountLimitPct,
            openingHours: JSON.stringify(hours),
            customFilters: JSON.stringify(filters),
            brandColor: brand || null,
            ...flags,
          },
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.show(t("saved"));
      resetStaffFlags();
      await reload();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  if (!restaurant && failed) return <div className="mx-auto max-w-[56rem]"><LoadFailed onRetry={reload} /></div>;
  if (!restaurant) return <div className="mx-auto h-96 max-w-[56rem] animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;

  return (
    <div className="mx-auto max-w-[56rem] pb-24">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
      <PageHeader title={t("settings")} />

      <div className="grid gap-6">
        <Card title={t("profile")}>
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2 sm:col-span-2">
              {t("restaurantName")}
              <input name="organization" autoComplete="organization" required value={form.name ?? ""} onChange={set("name")} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("cuisine")}
              <input name="cuisine" autoComplete="off" value={form.cuisine ?? ""} onChange={set("cuisine")} placeholder={t("cuisinePh")} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("phone")}
              <input name="tel" type="tel" inputMode="tel" autoComplete="tel" value={form.phone ?? ""} onChange={set("phone")} placeholder="0550 12 34 56…" className={`${field} tabular`} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2 sm:col-span-2">
              {t("address")}
              <input name="street-address" autoComplete="street-address" value={form.address ?? ""} onChange={set("address")} className={field} />
            </label>
            <ImagePicker label={t("logo")} value={logo} onChange={setLogo} aspect="aspect-square max-w-[160px]" labels={imgLabels} onError={(m) => toast.show(m, "error")} />
          </div>
        </Card>

        <Card title={t("coverCard")}>
          <div className="p-5">
          <p className="mb-4 max-w-[60ch] text-[13px] text-s-ink-3">{t("coverCardBody")}</p>
          <div className="max-w-[640px]">
            <ImagePicker label={t("cover")} value={cover} onChange={setCover} aspect="aspect-[16/9]" labels={imgLabels} hint={t("coverHint")} onError={(m) => toast.show(m, "error")} />
          </div>
          </div>
        </Card>

        <Card title={t("brandColor")}>
          <div className="p-5">
            <p className="text-[13px] text-s-ink-3">{t("brandColorHint")}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3" role="radiogroup" aria-label={t("brandColor")}>
              {PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={(brand || PRESETS[0]) === c}
                  aria-label={c}
                  onClick={() => setBrand(c === PRESETS[0] ? "" : c)}
                  className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-s-surface transition-shadow ${(brand || PRESETS[0]) === c ? "ring-2 ring-s-ink" : ""}`}
                  style={{ background: c }}
                />
              ))}
              <label className="flex items-center gap-2 text-[13px] text-s-ink-2">
                <input type="color" value={brand || PRESETS[0]} onChange={(e) => setBrand(e.target.value)} className="h-10 w-12 cursor-pointer rounded-[8px] border border-s-line bg-transparent" />
                <span className="tabular uppercase">{brand || PRESETS[0]}</span>
              </label>
            </div>
          </div>
        </Card>

        <Card title={t("hours")}>
          <ul className="divide-y divide-s-line">
            {DAYS.map((d) => (
              <li key={d} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
                <span className="w-28 text-[14px]">{day(d)}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hours[d].open}
                  aria-label={day(d)}
                  onClick={() => setHours((h) => ({ ...h, [d]: { ...h[d], open: !h[d].open } }))}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${hours[d].open ? "bg-s-accent" : "bg-s-line-strong"}`}
                >
                  <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-[inset-inline-start] ${hours[d].open ? "start-6" : "start-1"}`} />
                </button>
                {hours[d].open ? (
                  <span className="flex items-center gap-2">
                    <input
                      type="time"
                      aria-label={`${day(d)}  -  ${t("from")}`}
                      value={hours[d].from}
                      onChange={(e) => setHours((h) => ({ ...h, [d]: { ...h[d], from: e.target.value } }))}
                      className="tabular h-10 rounded-[10px] border border-s-line bg-s-bg px-2 text-[14px]"
                    />
                    <span className="text-s-ink-3">–</span>
                    <input
                      type="time"
                      aria-label={`${day(d)}  -  ${t("to")}`}
                      value={hours[d].to}
                      onChange={(e) => setHours((h) => ({ ...h, [d]: { ...h[d], to: e.target.value } }))}
                      className="tabular h-10 rounded-[10px] border border-s-line bg-s-bg px-2 text-[14px]"
                    />
                  </span>
                ) : (
                  <span className="text-[13px] text-s-ink-3">{t("closed")}</span>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card title={t("billing")}>
            <div className="grid grid-cols-2 gap-4 p-5">
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("vatRate")}
                <input type="number" inputMode="decimal" min={0} max={100} step="0.5" value={form.vatRate ?? ""} onChange={set("vatRate")} className={`${field} tabular`} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
                {t("serviceCharge")}
                <input type="number" inputMode="decimal" min={0} max={100} step="0.5" value={form.serviceCharge ?? ""} onChange={set("serviceCharge")} className={`${field} tabular`} />
              </label>
            </div>
          </Card>

          <Card title={t("optionsTitle")}>
            <div className="divide-y divide-s-line px-5">
              <Toggle label={t("waiterPay")} hint={t("waiterPayHint")} on={!!flags.waiterCanPay} onChange={(v) => setFlags((f) => ({ ...f, waiterCanPay: v }))} />
              <Toggle label={t("stockModule")} hint={t("stockModuleHint")} on={!!flags.stockEnabled} onChange={(v) => setFlags((f) => ({ ...f, stockEnabled: v }))} />
              <Toggle label={t("stationsModule")} hint={t("stationsModuleHint")} on={!!flags.stationsEnabled} onChange={(v) => setFlags((f) => ({ ...f, stationsEnabled: v }))} />
              <label className="flex min-h-12 items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block text-[14px]">{t("discountLimit")}</span>
                  <span className="mt-0.5 block text-[12px] text-s-ink-3">{t("discountLimitHint")}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <input type="number" inputMode="numeric" min={0} max={100} value={form.discountLimitPct ?? ""} onChange={set("discountLimitPct")} className={`${field} tabular !h-10 !w-20 text-center`} />
                  <span className="text-[13px] text-s-ink-3">%</span>
                </span>
              </label>
              <label className="flex min-h-12 items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block text-[14px]">{t("lateAfter")}</span>
                  <span className="mt-0.5 block text-[12px] text-s-ink-3">{t("lateAfterHint")}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <input type="number" inputMode="numeric" min={3} max={180} value={form.lateAfterMins ?? ""} onChange={set("lateAfterMins")} className={`${field} tabular !h-10 !w-20 text-center`} />
                  <span className="text-[13px] text-s-ink-3">min</span>
                </span>
              </label>
            </div>
          </Card>

          {restaurant.settings?.stationsEnabled === true && <StationsCard />}

          <Card title={t("alerts")}>
            <div className="divide-y divide-s-line px-5">
              {(["notifNewOrder", "notifLowStock", "notifStaffLogin", "notifSoundAlerts"] as const).filter((k) => k !== "notifLowStock" || flags.stockEnabled).map((k) => (
                <Toggle key={k} label={t(k)} on={!!flags[k]} onChange={(v) => setFlags((f) => ({ ...f, [k]: v }))} />
              ))}
            </div>
          </Card>
        </div>

        <Card title={t("menuFilters")}>
          <div className="p-5">
            <p className="text-[13px] text-s-ink-3">{t("menuFiltersHint")}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {filters.map((f) => (
                <li key={f.id} className="flex items-center gap-1 rounded-full border border-s-line-strong py-1 pe-1 ps-3 text-[14px]">
                  {f.label}
                  <button
                    type="button"
                    onClick={() => setFilters((l) => l.filter((x) => x.id !== f.id))}
                    aria-label={`${t("delete")} ${f.label}`}
                    className="grid h-7 w-7 place-items-center rounded-full text-s-ink-3 hover:bg-s-hover hover:text-s-danger"
                  >
                    <Icon name="close" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex max-w-[24rem] gap-2">
              <input
                name="new-filter"
                autoComplete="off"
                value={newFilter}
                onChange={(e) => setNewFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (newFilter.trim()) {
                      setFilters((l) => [...l, { id: slug(newFilter), label: newFilter.trim() }]);
                      setNewFilter("");
                    }
                  }
                }}
                placeholder="Halal…"
                className={field}
              />
              <SButton
                onClick={() => {
                  if (!newFilter.trim()) return;
                  setFilters((l) => [...l, { id: slug(newFilter), label: newFilter.trim() }]);
                  setNewFilter("");
                }}
              >
                <Icon name="add" size={18} />
                {t("add")}
              </SButton>
            </div>
          </div>
        </Card>
      </div>

      {/* Sticky save bar */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-s-line bg-s-bg/95 backdrop-blur-xl transition-transform lg:start-[260px] ${dirty ? "translate-y-0" : "translate-y-full"}`}
        aria-hidden={!dirty}
      >
        <div className="mx-auto flex max-w-[56rem] items-center justify-end gap-2 px-4 py-3 md:px-8">
          <SButton onClick={() => reload()} disabled={busy} tabIndex={dirty ? 0 : -1}>
            {t("cancel")}
          </SButton>
          <SButton type="submit" variant="primary" disabled={busy || !form.name?.trim()} tabIndex={dirty ? 0 : -1}>
            {busy ? t("saving") : t("save")}
          </SButton>
        </div>
      </div>
      </form>

      <div className="mt-6 grid gap-6">
        <AddressCard />

        <AccountPasswordCard />
      </div>
      {toast.node}
    </div>
  );
}
