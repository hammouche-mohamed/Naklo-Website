"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/AdminShell";
import { Confirm, Drawer, Empty, Icon, LoadFailed, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Ingredient {
  id: string;
  name: string;
  nameAr: string | null;
  nameEn: string | null;
  available: boolean;
  usedIn: number;
}

const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** The ingredient library: type and translate an ingredient once, then pick it on any dish. */
export default function IngredientsPage() {
  const { t } = useAdminT();
  const { t: ts } = useStaffT();
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [list, setList] = useState<Ingredient[] | null>(null);
  const [query, setQuery] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [edit, setEdit] = useState<Ingredient | "new" | null>(null);
  const [form, setForm] = useState({ name: "", nameAr: "", nameEn: "" });
  const [initial, setInitial] = useState("");
  const [del, setDel] = useState<Ingredient | null>(null);
  const [busy, setBusy] = useState(false);

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/ingredients", { cache: "no-store" });
      if (r.ok) {
        setList((await r.json()).ingredients);
        setFailed(false);
      } else setFailed(true);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const missing = (i: Ingredient) => !i.nameAr || !i.nameEn;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (list ?? []).filter((i) => (!onlyMissing || missing(i)) && (!q || [i.name, i.nameAr, i.nameEn].join(" ").toLowerCase().includes(q)));
  }, [list, query, onlyMissing]);
  const missingCount = (list ?? []).filter(missing).length;

  const open = (i: Ingredient | "new") => {
    const f = i === "new" ? { name: "", nameAr: "", nameEn: "" } : { name: i.name, nameAr: i.nameAr ?? "", nameEn: i.nameEn ?? "" };
    setForm(f);
    setInitial(JSON.stringify(f));
    setEdit(i);
  };
  const dirty = edit !== null && JSON.stringify(form) !== initial;
  const close = useGuardedClose(dirty, () => setEdit(null));

  const save = async () => {
    if (!form.name.trim()) return;
    const isNew = edit === "new";
    if (!(await confirm({ title: ts(isNew ? "cfAdd" : "cfSave"), body: ts(isNew ? "cfAddBody" : "cfSaveBody"), confirmLabel: ts(isNew ? "cfBtnAdd" : "cfBtnSave") }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ingredients", {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isNew ? form : { id: (edit as Ingredient).id, ...form }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.exists ? t("ingExists") : "");
      setEdit(null);
      await load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const toggleAvailable = async (i: Ingredient) => {
    const next = !i.available;
    setList((prev) => prev?.map((x) => (x.id === i.id ? { ...x, available: next } : x)) ?? null);
    try {
      const res = await fetch("/api/admin/ingredients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: i.id, available: next }),
      });
      if (!res.ok) throw new Error();
      toast.show(t("saved"));
    } catch {
      toast.show(t("failed"), "error");
      load();
    }
  };

  const remove = async () => {
    if (!del) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/ingredients?id=${del.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDel(null);
      setEdit(null);
      await load();
    } catch {
      toast.show(t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[64rem]">
      <PageHeader
        title={t("ingNav")}
        sub={list ? t("ingSub", { n: list.length }) : t("loading")}
        actions={
          <SButton variant="primary" onClick={() => open("new")}>
            <Icon name="add" size={18} />
            {t("ingAdd")}
          </SButton>
        }
      />
      <p className="-mt-2 mb-6 max-w-[62ch] text-[14px] text-s-ink-3">{t("ingIntro")}</p>

      {list === null && failed ? (
        <LoadFailed onRetry={load} />
      ) : list === null ? (
        <div className="h-72 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : list.length === 0 ? (
        <Empty icon="nutrition" title={t("ingEmptyTitle")} body={t("ingEmptyBody")} />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <label className="relative min-w-60 flex-1 sm:max-w-sm">
              <span className="sr-only">{t("ingSearch")}</span>
              <Icon name="search" size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-s-ink-3" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("ingSearch")} className={`${field} !ps-10`} />
            </label>
            {missingCount > 0 && (
              <button
                type="button"
                aria-pressed={onlyMissing}
                onClick={() => setOnlyMissing((v) => !v)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-[13px] ${onlyMissing ? "border-s-accent bg-s-accent-soft" : "border-s-line text-s-ink-2 hover:border-s-line-strong"}`}
              >
                <Icon name="translate" size={16} />
                {t("ingToTranslate", { n: missingCount })}
              </button>
            )}
          </div>

          {shown.length === 0 ? (
            <p className="py-12 text-center text-[14px] text-s-ink-3">{t("ingNoMatch")}</p>
          ) : (
            <ul className="divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
              {shown.map((i, idx) => (
                <li key={i.id} style={{ "--i": Math.min(idx, 10) } as React.CSSProperties} className="a-rise flex items-center gap-2 pe-4">
                  <button type="button" onClick={() => open(i)} className="flex min-w-0 flex-1 items-center gap-4 px-5 py-3.5 text-start hover:bg-s-hover">
                    <span className="min-w-0 flex-1">
                      <span className={`block break-words text-[15px] font-medium ${i.available ? "" : "text-s-ink-3 line-through"}`}>{i.name}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] text-s-ink-3">
                        <span dir="rtl" lang="ar" className={i.nameAr ? "" : "opacity-60"}>{i.nameAr || t("ingNoAr")}</span>
                        <span aria-hidden="true">·</span>
                        <span lang="en" className={i.nameEn ? "" : "opacity-60"}>{i.nameEn || t("ingNoEn")}</span>
                      </span>
                    </span>
                    <span className="tabular shrink-0 text-[12px] text-s-ink-3">{i.usedIn > 0 ? t("ingUsed", { n: i.usedIn }) : t("ingUnused")}</span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={i.available}
                    aria-label={`${t("available")} - ${i.name}`}
                    onClick={() => toggleAvailable(i)}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${i.available ? "bg-s-free" : "bg-s-line-strong"}`}
                  >
                    <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-[inset-inline-start] ${i.available ? "start-6" : "start-1"}`} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Drawer open={edit !== null} onClose={close} label={t("ingAdd")} width={440}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{edit === "new" ? t("ingAdd") : form.name || t("ingNav")}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("ingName")}
              <input name="ingredient" autoComplete="off" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} placeholder="Semoule…" />
              <span className="text-[12px] text-s-ink-3">{t("ingNameHint")}</span>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("nameAr")}
              <input name="ingredient-ar" dir="rtl" lang="ar" autoComplete="off" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("nameEn")}
              <input name="ingredient-en" lang="en" autoComplete="off" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className={field} />
            </label>
            {edit && edit !== "new" && edit.usedIn > 0 && <p className="text-[13px] text-s-ink-3">{t("ingRenameNote", { n: edit.usedIn })}</p>}
          </div>
          <div className="flex items-center gap-2.5 border-t border-s-line px-6 py-4">
            {edit && edit !== "new" && (
              <SButton variant="danger" onClick={() => setDel(edit)} aria-label={t("delete")}>
                <Icon name="delete" size={18} />
              </SButton>
            )}
            <SButton className="ms-auto" onClick={close}>
              {t("cancel")}
            </SButton>
            <SButton type="submit" variant="primary" disabled={busy || !form.name.trim()}>
              {busy ? t("saving") : t("save")}
            </SButton>
          </div>
        </form>
      </Drawer>

      <Confirm
        open={!!del}
        danger
        title={t("ingDeleteQ", { name: del?.name ?? "" })}
        body={del && del.usedIn > 0 ? t("ingDeleteUsed", { n: del.usedIn }) : t("confirmDeleteBody")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        busy={busy}
        onConfirm={del && del.usedIn > 0 ? () => setDel(null) : remove}
        onClose={() => setDel(null)}
      />
    </div>
  );
}
