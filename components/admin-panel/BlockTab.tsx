"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { fieldCls, fmtDate } from "@/components/admin-panel/FilterBar";

interface Blocked {
  ip: string;
  reason: string | null;
  until: string;
  createdAt: string;
}
const DURATIONS = [
  { v: "1", label: "1 heure" },
  { v: "24", label: "24 heures" },
  { v: "168", label: "7 jours" },
  { v: "720", label: "30 jours" },
  { v: "2160", label: "90 jours" },
  { v: "perm", label: "Définitivement" },
];
const isPermanent = (until: string) => new Date(until).getFullYear() >= 2099;

/** Block an address (or a whole range) from the whole platform: no page, no API, no sign-in. */
export default function BlockTab() {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Blocked[] | null>(null);
  const [mine, setMine] = useState("");
  const [ip, setIp] = useState("");
  const [dur, setDur] = useState("24");
  const [reason, setReason] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/admin-panel/security?only=blocked", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setRows(d.blocked);
    setMine(d.yourIp ?? "");
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const post = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    try {
      const r = await fetch("/api/admin-panel/security", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Erreur");
      toast.show(ok);
      await load();
      return true;
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Erreur", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const block = async (e: React.FormEvent) => {
    e.preventDefault();
    const addr = ip.trim();
    if (!addr) return;
    const label = DURATIONS.find((d) => d.v === dur)!.label.toLowerCase();
    const range = addr.includes("/");
    if (!(await confirm({ title: `Bloquer ${addr} (${label}) ?`, body: `${range ? "Toutes les adresses de cette plage" : "Cette adresse"} n'aura plus accès à rien : ni menu, ni connexion, ni inscription. Attention : un restaurant partage souvent une seule adresse pour tout son Wi-Fi, ses clients seraient bloqués aussi.`, confirmLabel: "Bloquer", danger: true }))) return;
    const body = dur === "perm" ? { action: "block", ip: addr, permanent: true, reason } : { action: "block", ip: addr, hours: Number(dur), reason };
    if (await post(body, "Adresse bloquée")) {
      setIp("");
      setReason("");
    }
  };

  const shown = (rows ?? []).filter((b) => !filter.trim() || b.ip.includes(filter.trim()) || (b.reason ?? "").toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <section className="mt-5 grid gap-6">
      <form onSubmit={block} className="rounded-[16px] border border-s-line bg-s-surface p-5">
        <h2 className="s-label text-s-ink-2">Bloquer une adresse</h2>
        <p className="mt-2 text-[13px] text-s-ink-2">
          L&apos;adresse bloquée ne peut plus rien ouvrir sur Naklo (pages, menu, API, connexion). Vous pouvez bloquer une adresse (<span dir="ltr">41.200.1.5</span>) ou une plage entière (<span dir="ltr">41.200.0.0/16</span>). Les adresses vues dans l&apos;onglet Sécurité ou Journal se copient ici.
        </p>
        <div className="mt-3 grid gap-2.5 md:grid-cols-[1.2fr_1fr_1.6fr_auto]">
          <input dir="ltr" aria-label="Adresse IP ou plage" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="41.200.1.5 ou 41.200.0.0/16" autoComplete="off" spellCheck={false} className={fieldCls} />
          <select aria-label="Durée" value={dur} onChange={(e) => setDur(e.target.value)} className={fieldCls}>
            {DURATIONS.map((d) => (
              <option key={d.v} value={d.v}>
                {d.label}
              </option>
            ))}
          </select>
          <input aria-label="Raison" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Raison (ex. essais de mot de passe)" className={fieldCls} />
          <SButton type="submit" variant="primary" disabled={busy || !ip.trim()}>
            <Icon name="block" size={16} />
            Bloquer
          </SButton>
        </div>
        {mine && (
          <p className="mt-2 text-[12px] text-s-ink-3">
            Votre adresse actuelle : <span dir="ltr" className="tabular">{mine}</span> (elle ne peut pas être bloquée, pour que vous ne soyez jamais exclu).
          </p>
        )}
      </form>

      <div className="rounded-[16px] border border-s-line bg-s-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-s-line px-5 py-3.5">
          <h2 className="s-label text-s-ink-2">Adresses bloquées {rows ? `(${rows.length})` : ""}</h2>
          <input aria-label="Chercher une adresse bloquée" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Chercher…" className={`${fieldCls} max-w-[14rem]`} />
        </div>
        {!rows ? (
          <div className="h-24 animate-pulse" aria-busy="true" />
        ) : shown.length === 0 ? (
          <Empty icon="block" title={rows.length ? "Aucun résultat" : "Aucune adresse bloquée"} body={rows.length ? "" : "Les adresses que vous bloquez apparaissent ici."} />
        ) : (
          <ul className="divide-y divide-s-line">
            {shown.map((b) => (
              <li key={b.ip} className="flex flex-wrap items-center gap-4 px-5 py-3 text-[14px]">
                <span className="tabular font-medium" dir="ltr">
                  {b.ip}
                </span>
                <span className="min-w-0 flex-1 text-[13px] text-s-ink-3">
                  {b.reason ? `${b.reason} · ` : ""}
                  {isPermanent(b.until) ? "définitif" : `jusqu'au ${fmtDate(b.until)}`} · depuis le {fmtDate(b.createdAt)}
                </span>
                <SButton
                  size="sm"
                  disabled={busy}
                  onClick={async () => {
                    if (await confirm({ title: `Débloquer ${b.ip} ?`, body: "Cette adresse pourra de nouveau utiliser Naklo.", confirmLabel: "Débloquer" })) post({ action: "unblock", ip: b.ip }, "Débloquée");
                  }}
                >
                  Débloquer
                </SButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
