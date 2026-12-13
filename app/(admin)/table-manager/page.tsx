"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { QrSvg, QrAddressNotice, downloadQrPng, downloadQrSvg, tableQrUrl, shareUrlFor } from "@/components/admin/Qr";
import QrRequestCard from "@/components/admin/QrRequestCard";
import { qrKey } from "@/lib/qrCode";
import { Confirm, Drawer, Empty, Icon, SButton, StatusDot, useStaffToast } from "@/components/staff/ui";
import type { StaffTable, TableStatus } from "@/components/staff/types";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const STATUS_KEY: Record<TableStatus, AdminKey> = { available: "free", occupied: "occupied", reserved: "reserved", cleaning: "cleaning" };
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

const OFF = {
  fr: { badge: "Désactivée", activate: "Activer", note: "{n} table(s) sont de retour en grisé : elles ont gardé leurs QR codes et cartes NFC. Votre offre autorise {max} tables actives ; activez celles que vous voulez, tant qu'il reste de la place.", full: "Offre complète : passez à une offre supérieure pour activer cette table.", done: "Table activée", greyHint: "Désactivée : le QR ne fonctionne pas encore" },
  en: { badge: "Switched off", activate: "Switch on", note: "{n} table(s) are back in grey: they kept their QR codes and NFC cards. Your plan allows {max} active tables; switch on the ones you want, as long as there is room.", full: "Plan full: move to a bigger plan to switch this table on.", done: "Table switched on", greyHint: "Switched off: its QR does not work yet" },
  ar: { badge: "معطّلة", activate: "تفعيل", note: "عادت {n} طاولة باللون الرمادي: احتفظت برموز QR وبطاقات NFC. تسمح باقتك بـ {max} طاولات نشطة؛ فعّل ما تريد طالما يوجد مكان.", full: "الباقة ممتلئة: انتقل إلى باقة أكبر لتفعيل هذه الطاولة.", done: "تم تفعيل الطاولة", greyHint: "معطّلة: رمز QR لا يعمل بعد" },
} as const;

export default function TablesPage() {
  const { t } = useAdminT();
  const { lang: uiLang } = useStaffT();
  const offLang = ((["fr", "en", "ar"] as const).includes(uiLang as "fr") ? uiLang : "fr") as "fr" | "en" | "ar";
  const { restaurant } = useAdmin();
  const toast = useStaffToast();
  const [tables, setTables] = useState<StaffTable[] | null>(null);
  const [maxTables, setMaxTables] = useState(10);
  const [qrBase, setQrBase] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [editing, setEditing] = useState<StaffTable | "new" | null>(null);
  const [qrFor, setQrFor] = useState<StaffTable | "takeaway" | null>(null);
  const [del, setDel] = useState<StaffTable | null>(null);
  const [form, setForm] = useState({ number: "", capacity: "4" });
  const [busy, setBusy] = useState(false);
  const [initial, setInitial] = useState("");
  const { t: ts } = useStaffT();
  const confirm = useConfirm();

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/tables", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setTables(d.tables ?? []);
      setMaxTables(d.maxTables ?? 10);
      setQrBase(d.qrBaseUrl ?? null);
      setSlug(d.restaurantSlug ?? null);
    } catch {
      setTables([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // switch a grey table (back after an upgrade) on, if the plan has room
  const activate = async (tb: StaffTable) => {
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/tables/${tb.id}/activate`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Error");
      toast.show(OFF[offLang].done);
      await load();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Error", "error");
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (x: StaffTable | "new") => {
    let f: { number: string; capacity: string };
    if (x === "new") {
      const nums = (tables ?? []).map((tb) => Number(tb.number)).filter((n) => !Number.isNaN(n));
      f = { number: String((nums.length ? Math.max(...nums) : 0) + 1), capacity: "4" };
    } else f = { number: x.number, capacity: String(x.capacity) };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEditing(x);
  };
  const dirty = editing !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEditing(null));

  const save = async () => {
    if (!form.number.trim()) return;
    const isNew = editing === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const body = JSON.stringify({ number: form.number.trim(), capacity: Math.max(1, Number(form.capacity) || 1) });
      const res =
        editing === "new"
          ? await fetch("/api/admin/tables", { method: "POST", headers: { "Content-Type": "application/json" }, body })
          : await fetch(`/api/admin/tables/${(editing as StaffTable).id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      toast.show(t("saved"));
      setEditing(null);
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/tables/${del.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      setDel(null);
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const count = tables?.length ?? 0;
  const atLimit = maxTables > 0 && count >= maxTables; // 0 = unlimited
  const qrValue = qrFor === "takeaway" ? (slug ? shareUrlFor(slug, qrBase) : "") : qrFor ? tableQrUrl(qrKey(qrFor), qrBase) : "";
  const qrTitle = qrFor === "takeaway" ? t("takeawayQr") : qrFor ? `${t("table")} ${qrFor.number}` : "";
  const fileBase = `naklo-${slug ?? "menu"}-${qrFor === "takeaway" ? "takeaway" : `table-${qrFor ? qrFor.number : ""}`}`;

  return (
    <div className="mx-auto max-w-[80rem]">
      <PageHeader
        title={t("tables")}
        sub={
          <span className="tabular">
            {maxTables > 0 ? t("planLimit", { n: count, max: maxTables }) : t("tablesUsedUnlimited", { n: count })}
            {atLimit && (
              <>
                {" · "}
                <Link href="/subscription" className="text-s-accent underline underline-offset-2">
                  {t("upgradeToPro")}
                </Link>
              </>
            )}
          </span>
        }
        actions={
          <>
            <Link
              href="/table-manager/print"
              className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-s-line-strong px-4 text-[14px] font-medium hover:bg-s-hover ${count ? "" : "pointer-events-none opacity-40"}`}
            >
              <Icon name="print" size={18} />
              {t("printAllQr")}
            </Link>
            <SButton variant="primary" onClick={() => openEdit("new")} disabled={atLimit}>
              <Icon name="add" size={18} />
              {t("addTable")}
            </SButton>
          </>
        }
      />

      {atLimit && (
        <p className="mb-5 flex items-center gap-2 rounded-[12px] border border-s-line bg-s-accent-soft px-4 py-3 text-[14px]">
          <Icon name="info" size={18} className="text-s-accent" />
          <span className="flex-1">{t("limitReached")}</span>
          <Link href="/subscription" className="font-medium text-s-accent hover:underline">
            {t("subscription")}
          </Link>
        </p>
      )}

      <QrAddressNotice url={slug ? shareUrlFor(slug, qrBase) : ""} />
      <QrRequestCard />
      {(tables ?? []).some((x) => x.activation === "off") && (
        <p role="status" className="mb-5 flex items-start gap-3 rounded-[12px] border border-s-busy/40 bg-s-surface px-4 py-3 text-[13px] leading-relaxed">
          <Icon name="info" size={20} className="mt-0.5 shrink-0 text-s-busy" />
          <span>{OFF[offLang].note.replace("{n}", String((tables ?? []).filter((x) => x.activation === "off").length)).replace("{max}", String(maxTables))}</span>
        </p>
      )}

      {/* Takeaway / share */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-5 p-5">
          {slug && <QrSvg value={shareUrlFor(slug, qrBase)} size={88} className="border border-s-line" />}
          <div className="min-w-[12rem] flex-1">
            <p className="font-dish text-[24px] leading-tight">{t("takeawayQr")}</p>
            <p className="mt-1 text-[13px] text-s-ink-3">{t("takeawayQrHint")}</p>
            {slug && (
              <p translate="no" className="mt-1 truncate text-[13px] text-s-ink-2">
                {shareUrlFor(slug, qrBase).replace(/^https?:\/\//, "")}
              </p>
            )}
          </div>
          <SButton onClick={() => setQrFor("takeaway")} disabled={!slug}>
            <Icon name="qr_code_2" size={18} />
            {t("qrCode")}
          </SButton>
        </div>
      </Card>

      {tables === null ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-[14px] bg-s-surface" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <Empty icon="table_restaurant" title={t("addTable")} body={t("qrHint")} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {tables.map((tb) => (
            <li key={tb.id} className={`flex flex-col rounded-[14px] border border-s-line bg-s-surface ${tb.activation === "off" ? "opacity-70 grayscale" : ""}`}>
              {tb.activation === "off" && <p className="rounded-t-[13px] bg-s-busy/15 px-3 py-1 text-center text-[11px] font-medium text-s-busy">{OFF[offLang].badge}</p>}
              <button type="button" onClick={() => setQrFor(tb)} className="group flex flex-col items-center gap-3 px-4 pb-3 pt-5" aria-label={`${t("qrCode")}  -  ${t("table")} ${tb.number}`}>
                <QrSvg value={tableQrUrl(qrKey(tb), qrBase)} size={96} className="border border-s-line transition-transform group-hover:scale-[1.03]" />
                <span className="font-dish tabular text-[32px] leading-none">{tb.number}</span>
              </button>
              <div className="flex items-center justify-between gap-2 border-t border-s-line px-3 py-2 text-[12px] text-s-ink-3">
                <span className="flex items-center gap-1.5">
                  <StatusDot status={tb.status} />
                  {t(STATUS_KEY[tb.status])}
                </span>
                <span className="tabular flex items-center gap-0.5">
                  <Icon name="person" size={14} />
                  {tb.capacity}
                </span>
              </div>
              {tb.activation === "off" && (
                <button type="button" onClick={() => activate(tb)} disabled={busy} className="flex min-h-10 items-center justify-center gap-1.5 border-t border-s-line bg-s-accent-soft text-[13px] font-medium text-s-accent hover:bg-s-hover disabled:opacity-50">
                  <Icon name="power_settings_new" size={16} />
                  {OFF[offLang].activate}
                </button>
              )}
              <div className="grid grid-cols-2 border-t border-s-line">
                <button type="button" onClick={() => openEdit(tb)} className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[12px] text-s-ink-2 hover:bg-s-hover hover:text-s-ink sm:min-h-10 sm:flex-row sm:gap-1.5 sm:text-[13px]">
                  <Icon name="edit" size={16} />
                  {t("edit")}
                </button>
                <button
                  type="button"
                  onClick={() => setDel(tb)}
                  className="flex min-h-12 flex-col items-center justify-center gap-0.5 border-s border-s-line text-[12px] sm:min-h-10 sm:flex-row sm:gap-1.5 sm:text-[13px] text-s-ink-2 hover:bg-s-danger-soft hover:text-s-danger"
                >
                  <Icon name="delete" size={16} />
                  {t("delete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Edit / add */}
      <Drawer open={editing !== null} onClose={close} label={t("addTable")} width={420}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{editing === "new" ? t("addTable") : `${t("table")} ${(editing as StaffTable | null)?.number ?? ""}`}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("tableNumber")}
              <input name="table-number" autoComplete="off" required value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} className={`${field} tabular`} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("seats")}
              <input
                name="seats"
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className={`${field} tabular`}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.number.trim()}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>

      {/* QR */}
      <Drawer open={qrFor !== null} onClose={() => setQrFor(null)} label={qrTitle} width={460}>
        <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
          <h2 className="font-dish text-[32px] leading-none">{qrTitle}</h2>
          <button type="button" onClick={() => setQrFor(null)} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="flex flex-1 flex-col items-center gap-5 overflow-y-auto px-6 py-8 text-center">
          {qrValue && (
            <div className="rounded-[18px] border border-s-line bg-white p-5 text-[#17130f]">
              <p className="font-dish text-[22px]">{restaurant?.name}</p>
              <QrSvg value={qrValue} size={240} className="mx-auto mt-3" />
              <p className="mt-3 text-[11px] uppercase tracking-[0.2em]">{qrFor === "takeaway" ? t("takeaway") : qrTitle}</p>
            </div>
          )}
          <p className="max-w-[30ch] text-[13px] text-s-ink-3">{qrFor === "takeaway" ? t("takeawayQrHint") : t("qrHint")}</p>
          <p translate="no" className="max-w-full truncate rounded-[8px] bg-s-raised px-3 py-1.5 text-[12px] text-s-ink-2">
            {qrValue.replace(/^https?:\/\//, "")}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 border-t border-s-line px-6 py-4 min-[420px]:grid-cols-2">
          <SButton onClick={() => downloadQrPng(qrValue, `${fileBase}.png`)}>
            <Icon name="image" size={18} />
            {t("downloadPng")}
          </SButton>
          <SButton onClick={() => downloadQrSvg(qrValue, `${fileBase}.svg`)}>
            <Icon name="draw" size={18} />
            {t("downloadSvg")}
          </SButton>
          <a
            href={qrValue}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 min-[420px]:col-span-2 items-center justify-center gap-2 rounded-[10px] text-[14px] text-s-accent hover:bg-s-hover"
          >
            {t("openMenu")}
            <Icon name="open_in_new" size={16} />
          </a>
        </div>
      </Drawer>

      <Confirm
        open={!!del}
        danger
        title={t("deleteTableQ", { n: del?.number ?? "" })}
        body={t("confirmDeleteBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={remove}
        onClose={() => setDel(null)}
      />
      {toast.node}
    </div>
  );
}
