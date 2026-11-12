"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import { Drawer, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useAdminT } from "@/lib/admin/i18n";
import { useConfirm, useGuardedClose } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

interface Branch {
  id: string;
  name: string;
  slug: string;
  plan: string;
  state: "ACTIVE" | "GRACE_PERIOD" | "EXPIRED" | "SUSPENDED";
  daysLeft: number | null;
  canOperate: boolean;
  isCurrent: boolean;
}
const field =
  "h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** The owner's branches: switch between them, add a new one. */
export default function BranchesPage() {
  const { t } = useAdminT();
  const { t: ts } = useStaffT();
  const confirm = useConfirm();
  const toast = useStaffToast();
  const [data, setData] = useState<{ organization: string | null; branches: Branch[] } | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [copyMenu, setCopyMenu] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/branches", { cache: "no-store" });
      setData(r.ok ? await r.json() : { organization: null, branches: [] });
    } catch {
      setData({ organization: null, branches: [] });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const close = useGuardedClose(adding && name.trim() !== "", () => setAdding(false));

  const create = async () => {
    if (!name.trim()) return;
    if (!(await confirm({ title: t("cfBranch"), body: t("cfBranchBody"), confirmLabel: ts("cfBtnAdd") }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/branches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, copyMenu }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error);
      toast.show(t("saved"));
      setAdding(false);
      setName("");
      load();
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : t("failed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const manage = async (b: Branch) => {
    if (b.isCurrent) return;
    const res = await fetch("/api/admin/branches/switch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId: b.id }) });
    if (res.ok) window.location.assign("/dashboard");
    else toast.show(t("failed"), "error");
  };

  const stateLabel = { ACTIVE: t("branchActive"), GRACE_PERIOD: t("branchGrace"), EXPIRED: t("branchNeedsPlan"), SUSPENDED: t("branchSuspended") };
  const stateCls = { ACTIVE: "border-s-free/50 text-s-free", GRACE_PERIOD: "border-s-busy/50 text-s-busy", EXPIRED: "border-s-danger/50 text-s-danger", SUSPENDED: "border-s-danger/50 text-s-danger" };

  return (
    <div className="mx-auto max-w-[56rem]">
      <PageHeader
        title={t("branchesTitle")}
        sub={data?.organization ?? undefined}
        actions={
          <SButton variant="primary" onClick={() => setAdding(true)}>
            <Icon name="add_business" size={18} />
            {t("addBranch")}
          </SButton>
        }
      />
      <p className="mb-5 max-w-[60ch] text-[14px] leading-relaxed text-s-ink-3">{t("branchesHint")}</p>

      {data === null ? (
        <div className="h-32 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
      ) : (
        <Card>
          <ul className="divide-y divide-s-line">
            {data.branches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                <span className="font-dish grid h-11 w-11 shrink-0 place-items-center rounded-full bg-s-accent-soft text-[22px] text-s-accent">{b.name.charAt(0).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[16px] font-medium">
                    {b.name}
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-normal ${stateCls[b.state]}`}>{stateLabel[b.state]}</span>
                    {b.isCurrent && <span className="rounded-full bg-s-accent-soft px-2 py-0.5 text-[11px] font-normal text-s-accent">{t("branchCurrent")}</span>}
                  </p>
                  <p className="tabular mt-0.5 text-[12px] text-s-ink-3">
                    {b.plan}
                    {b.daysLeft !== null && b.state === "ACTIVE" && ` · ${b.daysLeft} ${t("daysLeftShort")}`}
                  </p>
                </div>
                {!b.isCurrent && (
                  <SButton size="sm" onClick={() => manage(b)}>
                    <Icon name="swap_horiz" size={16} />
                    {t("branchManage")}
                  </SButton>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Drawer open={adding} onClose={close} label={t("addBranch")} width={460}>
        <form
          className="flex h-full flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <div className="flex items-center justify-between border-b border-s-line px-6 py-5">
            <h2 className="font-dish text-[32px] leading-none">{t("addBranch")}</h2>
            <button type="button" onClick={close} aria-label={t("close")} className="grid h-10 w-10 place-items-center rounded-[10px] hover:bg-s-hover">
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-5 px-6 py-6">
            <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
              {t("branchName")}
              <input name="branch-name" required autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </label>
            <label className="flex items-start gap-3 text-[14px]">
              <input type="checkbox" checked={copyMenu} onChange={(e) => setCopyMenu(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[var(--color-s-accent)]" />
              <span>
                {t("copyMenu")}
                <span className="mt-0.5 block text-[12px] text-s-ink-3">{t("copyMenuHint")}</span>
              </span>
            </label>
            <p className="rounded-[12px] border border-s-line bg-s-bg p-4 text-[13px] leading-relaxed text-s-ink-2">{t("branchNoTrial")}</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 border-t border-s-line px-6 py-4">
            <SButton onClick={close}>{t("cancel")}</SButton>
            <SButton type="submit" variant="primary" disabled={busy || !name.trim()}>
              {busy ? t("saving") : ts("cfBtnAdd")}
            </SButton>
          </div>
        </form>
      </Drawer>
      {toast.node}
    </div>
  );
}
