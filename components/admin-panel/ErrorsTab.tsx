"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";

interface Err {
  id: string;
  source: "server" | "client";
  message: string;
  stack: string | null;
  route: string | null;
  userAgent: string | null;
  count: number;
  resolved: boolean;
  firstSeen: string;
  lastSeen: string;
}

const when = (iso: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso));

/** What broke, where, how often. The same problem is one line with a counter; mark it fixed and it only comes back if it happens again. */
export default function ErrorsTab({ onRecent }: { onRecent: (n: number) => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Err[] | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin-panel/errors${showResolved ? "?resolved=1" : ""}`, { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setRows(d.errors);
    onRecent(d.recent);
  }, [showResolved, onRecent]);
  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (id: string, resolved: boolean) => {
    await fetch("/api/admin-panel/errors", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, resolved }) });
    load();
  };
  const resolveAll = async () => {
    if (!(await confirm({ title: "Tout marquer comme résolu ?", body: "La liste se vide. Un problème réapparaît tout seul s'il se reproduit.", confirmLabel: "Tout résoudre" }))) return;
    await fetch("/api/admin-panel/errors", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resolveAll: true }) });
    toast.show("Liste vidée");
    load();
  };

  if (!rows) return <div className="mt-5 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;

  return (
    <section className="mt-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-10 items-center gap-2 text-[14px] text-s-ink-2">
          <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} className="h-4 w-4" />
          Afficher aussi les résolues
        </label>
        <span className="flex-1" />
        {rows.some((r) => !r.resolved) && (
          <SButton onClick={resolveAll}>
            <Icon name="done_all" size={18} />
            Tout marquer résolu
          </SButton>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty icon="verified" title="Aucune erreur" body="Rien ne s'est cassé. Les erreurs des serveurs et des navigateurs apparaissent ici, et vous êtes prévenu par e-mail." />
      ) : (
        <ul className="divide-y divide-s-line rounded-[14px] border border-s-line">
          {rows.map((e) => (
            <li key={e.id} className={e.resolved ? "opacity-60" : ""}>
              <button type="button" onClick={() => setOpen(open === e.id ? null : e.id)} aria-expanded={open === e.id} className="flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-s-hover">
                <Icon name={e.source === "server" ? "dns" : "web"} size={20} className={e.source === "server" ? "mt-0.5 text-s-danger" : "mt-0.5 text-s-busy"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{e.message}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-s-ink-3">
                    {e.source === "server" ? "Serveur" : "Navigateur"}
                    {e.route ? ` · ${e.route}` : ""} · dernière fois {when(e.lastSeen)}
                  </span>
                </span>
                <span className="tabular shrink-0 rounded-full bg-s-hover px-2.5 py-0.5 text-[12px]" title="Nombre de fois">
                  {e.count}×
                </span>
              </button>
              {open === e.id && (
                <div className="space-y-3 border-t border-s-line bg-s-raised px-4 py-4">
                  <dl className="grid gap-x-6 gap-y-1 text-[12px] text-s-ink-3 sm:grid-cols-2">
                    <div>Première fois : <span className="text-s-ink-2">{when(e.firstSeen)}</span></div>
                    <div>Dernière fois : <span className="text-s-ink-2">{when(e.lastSeen)}</span></div>
                    {e.userAgent && <div className="sm:col-span-2 truncate">Appareil : <span className="text-s-ink-2">{e.userAgent}</span></div>}
                  </dl>
                  {e.stack && <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-[10px] bg-s-bg p-3 text-[11px] leading-relaxed text-s-ink-2">{e.stack}</pre>}
                  <div className="flex gap-2">
                    <SButton size="sm" onClick={() => resolve(e.id, !e.resolved)}>
                      <Icon name={e.resolved ? "undo" : "check"} size={16} />
                      {e.resolved ? "Rouvrir" : "Marquer résolu"}
                    </SButton>
                    <SButton
                      size="sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`${e.message}\n${e.route ?? ""}\n${e.stack ?? ""}`).catch(() => {});
                        toast.show("Copié");
                      }}
                    >
                      <Icon name="content_copy" size={16} />
                      Copier
                    </SButton>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {toast.node}
    </section>
  );
}
