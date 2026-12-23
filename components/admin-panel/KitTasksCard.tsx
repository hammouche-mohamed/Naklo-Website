"use client";

import { useCallback, useEffect, useState } from "react";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { fmtDate } from "@/components/admin-panel/FilterBar";

interface Task {
  id: string;
  restaurantName: string;
  fromPlan: string;
  toPlan: string;
  oldLimit: number;
  newLimit: number;
  reactivated: number;
  headroom: number;
  amountDzd: number;
  status: string;
  createdAt: string;
  doneAt: string | null;
}
const lim = (n: number) => (n === 0 ? "illimité" : String(n));

/** Restaurants that moved to a plan with more tables: the NFC cards and stands for the new tables are yours to make (and invoice). */
export default function KitTasksCard({ onOpen }: { onOpen?: (n: number) => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [todo, setTodo] = useState<Task[]>([]);
  const [done, setDone] = useState<Task[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin-panel/kits", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setTodo(d.todo);
    setDone(d.done);
    onOpen?.(d.open);
  }, [onOpen]);
  useEffect(() => {
    load();
    const poll = () => document.visibilityState === "visible" && load();
    const id = setInterval(poll, 60_000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [load]);

  const mark = async (t: Task, action: "done" | "reopen") => {
    if (!(await confirm({ title: action === "done" ? `Kits de ${t.restaurantName} faits ?` : "Remettre cette tâche à faire ?", body: action === "done" ? "La tâche sort de la liste." : "", confirmLabel: action === "done" ? "C'est fait" : "Remettre" }))) return;
    setBusy(true);
    const r = await fetch("/api/admin-panel/kits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, action }) });
    setBusy(false);
    if (r.ok) {
      toast.show(action === "done" ? "Tâche terminée" : "Tâche rouverte");
      load();
    } else toast.show("Erreur", "error");
  };

  if (!todo.length && !done.length) return null;
  return (
    <div className="rounded-[16px] border border-s-line bg-s-surface">
      <h2 className="s-label border-b border-s-line px-5 py-3.5 text-s-ink-2">Kits à fabriquer {todo.length ? `(${todo.length})` : ""}</h2>
      {todo.length === 0 ? (
        <p className="px-5 py-3 text-[13px] text-s-ink-3">Rien à fabriquer pour le moment.</p>
      ) : (
        <ul className="divide-y divide-s-line">
          {todo.map((t) => (
            <li key={t.id} className="flex flex-wrap items-start gap-4 px-5 py-4 text-[14px]">
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-medium">
                  {t.restaurantName} : {t.fromPlan} → {t.toPlan}
                </p>
                <p className="mt-1 text-[13px] text-s-ink-2">
                  Tables autorisées : {lim(t.oldLimit)} → {lim(t.newLimit)}.{" "}
                  {t.headroom > 0 ? <>Kits à fabriquer : <b>jusqu&apos;à {t.headroom}</b> (nouvelles tables seulement).</> : <>Tables illimitées : un kit par nouvelle table créée.</>}
                  {t.reactivated > 0 && <> {t.reactivated} table(s) réactivée(s) : leurs kits existent déjà.</>}
                </p>
                {t.amountDzd > 0 && <p className="mt-1 text-[13px] text-s-ink-2">À facturer (achat unique) : <b>{t.amountDzd.toLocaleString("fr-DZ")} DA</b></p>}
                <p className="mt-1 text-[12px] text-s-ink-3">Depuis le {fmtDate(t.createdAt)}. Créez ensuite les codes dans la liste ci-dessous.</p>
              </div>
              <SButton size="sm" variant="primary" disabled={busy} onClick={() => mark(t, "done")}>
                C&apos;est fait
              </SButton>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <details className="border-t border-s-line px-5 py-3 text-[13px] text-s-ink-2">
          <summary className="cursor-pointer text-s-ink-3">Terminées récemment ({done.length})</summary>
          <ul className="mt-2 space-y-1">
            {done.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2">
                ✓ {t.restaurantName} : {t.fromPlan} → {t.toPlan} · {t.doneAt ? fmtDate(t.doneAt) : ""}
                <button type="button" onClick={() => mark(t, "reopen")} className="text-s-ink-3 underline">
                  rouvrir
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
