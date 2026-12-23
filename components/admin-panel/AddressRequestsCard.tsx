"use client";

import { useCallback, useEffect, useState } from "react";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { fmtDate } from "@/components/admin-panel/FilterBar";

interface Req {
  id: string;
  restaurantName: string;
  currentSlug: string;
  newSlug: string;
  reason: string;
  status: string;
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
}

/** Restaurants asking to change their address (they already used their free choice). Shows nothing when there is nothing to do. */
export default function AddressRequestsCard() {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [pending, setPending] = useState<Req[]>([]);
  const [recent, setRecent] = useState<Req[]>([]);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await fetch("/api/admin-panel/address-requests", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setPending(d.pending);
    setRecent(d.recent);
  }, []);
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

  const decide = async (r: Req, action: "approve" | "reject") => {
    const note = (notes[r.id] ?? "").trim();
    if (!(await confirm({ title: action === "approve" ? `Accepter « ${r.newSlug} » pour ${r.restaurantName} ?` : `Refuser la demande de ${r.restaurantName} ?`, body: action === "approve" ? `${r.currentSlug} → ${r.newSlug}. L'ancienne adresse redirige vers la nouvelle ; les QR codes et cartes NFC ne changent pas.` : "Le restaurateur est prévenu.", confirmLabel: action === "approve" ? "Accepter" : "Refuser", danger: action === "reject" }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin-panel/address-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, action, note }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Erreur");
      toast.show(action === "approve" ? "Adresse modifiée" : "Demande refusée");
      await load();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Erreur", "error");
    } finally {
      setBusy(false);
    }
  };

  if (!pending.length && !recent.length) return null;
  return (
    <div className="mb-5 rounded-[16px] border border-s-line bg-s-surface">
      <h2 className="s-label border-b border-s-line px-5 py-3.5 text-s-ink-2">Demandes de changement d&apos;adresse {pending.length ? `(${pending.length})` : ""}</h2>
      {pending.length === 0 ? (
        <p className="px-5 py-3 text-[13px] text-s-ink-3">Aucune demande en attente.</p>
      ) : (
        <ul className="divide-y divide-s-line">
          {pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-4 px-5 py-4 text-[14px]">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium">
                  {r.restaurantName} · <span className="tabular" dir="ltr">{r.currentSlug}</span> → <span className="tabular" dir="ltr">{r.newSlug}</span>
                </p>
                <p className="mt-1 text-[13px] text-s-ink-2">« {r.reason} »</p>
                <p className="mt-1 text-[12px] text-s-ink-3">Demandée le {fmtDate(r.createdAt)}</p>
                <input aria-label="Note pour le restaurateur" value={notes[r.id] ?? ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} maxLength={300} placeholder="Note pour le restaurateur (facultatif)" className="mt-2 h-10 w-full max-w-md rounded-[10px] border border-s-line bg-s-bg px-3 text-[13px] focus:border-s-accent focus:outline-none" />
              </div>
              <div className="flex gap-2">
                <SButton size="sm" variant="primary" disabled={busy} onClick={() => decide(r, "approve")}>
                  Accepter
                </SButton>
                <SButton size="sm" disabled={busy} onClick={() => decide(r, "reject")}>
                  Refuser
                </SButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {recent.length > 0 && (
        <details className="border-t border-s-line px-5 py-3 text-[13px] text-s-ink-2">
          <summary className="cursor-pointer text-s-ink-3">Dernières décisions ({recent.length})</summary>
          <ul className="mt-2 space-y-1">
            {recent.map((r) => (
              <li key={r.id}>
                {r.status === "approved" ? "✓" : "✗"} {r.restaurantName} : {r.currentSlug} → {r.newSlug}
                {r.note ? ` (${r.note})` : ""} · {r.decidedAt ? fmtDate(r.decidedAt) : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
