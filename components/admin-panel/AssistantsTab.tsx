"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { PERMS, PRESETS, type Perm } from "@/lib/platformPerms";
const fieldCls = "mt-1.5 block h-11 w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

interface Assistant {
  id: string;
  name: string;
  email: string;
  permissions: Perm[];
  disabledAt: string | null;
  passwordTemp: boolean;
  lastSeenAt: string | null;
}
type Creds = { email: string; password: string };

const when = (iso: string | null) => (iso ? new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso)) : "jamais");

/** Checkboxes of what an assistant may do, with three ready-made sets. Money, access recovery and IP blocking are marked as sensitive. */
function PermPicker({ value, onChange }: { value: Perm[]; onChange: (v: Perm[]) => void }) {
  const toggle = (k: Perm) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-s-ink-3">Modèles :</span>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => onChange(p.perms)} className="rounded-full border border-s-line px-3 py-1 text-[12px] hover:bg-s-hover">
            {p.fr}
          </button>
        ))}
        <button type="button" onClick={() => onChange([])} className="rounded-full border border-s-line px-3 py-1 text-[12px] text-s-ink-3 hover:bg-s-hover">
          Rien
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {PERMS.map((p) => (
          <label key={p.key} className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-3 ${value.includes(p.key) ? "border-s-accent bg-s-accent-soft" : "border-s-line"}`}>
            <input type="checkbox" checked={value.includes(p.key)} onChange={() => toggle(p.key)} className="mt-1 h-4 w-4 accent-[var(--s-accent)]" />
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[14px] font-medium">
                {p.fr}
                {p.sensitive && <span className="rounded bg-s-danger-soft px-1.5 text-[10px] font-semibold uppercase text-s-danger">sensible</span>}
              </span>
              <span className="block text-[12px] text-s-ink-3">{p.hint.fr}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-[12px] text-s-ink-3">Jamais accordé à un assistant : offres et tarifs, réglages de la plateforme, sauvegardes, suppression d&apos;un restaurant, gestion des assistants.</p>
    </div>
  );
}

function Credentials({ c, onCopy }: { c: Creds; onCopy: () => void }) {
  const text = `E-mail : ${c.email}\nMot de passe : ${c.password}`;
  return (
    <div className="rounded-[12px] border border-s-accent/40 bg-s-accent-soft p-4">
      <p className="text-[13px] text-s-ink-2">À transmettre à l&apos;assistant  -  affiché une seule fois. Il devra le changer à sa première connexion.</p>
      <pre className="tabular mt-3 whitespace-pre-wrap break-all text-[14px] text-s-ink">{text}</pre>
      <SButton size="sm" className="mt-3" onClick={async () => { await navigator.clipboard.writeText(text).catch(() => {}); onCopy(); }}>
        <Icon name="content_copy" size={16} />
        Copier
      </SButton>
    </div>
  );
}

/** Super admin only: hire, limit, disable and remove assistants. */
export default function AssistantsTab() {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Assistant[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [perms, setPerms] = useState<Perm[]>([]);
  const [creds, setCreds] = useState<Creds | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editPerms, setEditPerms] = useState<Perm[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/admin-panel/assistants", { cache: "no-store" });
    if (r.ok) setRows((await r.json()).assistants);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (method: string, body?: unknown, url = "/api/admin-panel/assistants") => {
    setBusy(true);
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.show(d.error ?? "Échec", "error");
        return { ok: false as const, d };
      }
      await load();
      return { ok: true as const, d };
    } finally {
      setBusy(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await fetch("/api/admin-panel/assistants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, permissions: perms }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setError(d.error ?? "Échec");
      setCreds(d.credentials);
      setF({ name: "", email: "", password: "" });
      setPerms([]);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[40rem] text-[14px] text-s-ink-2">Vos assistants vous aident avec les restaurants. Vous créez leur compte, vous leur donnez l&apos;e-mail et le mot de passe, et vous choisissez ce qu&apos;ils peuvent voir et faire.</p>
        <SButton variant="primary" onClick={() => { setCreating(true); setCreds(null); setError(""); }}>
          <Icon name="person_add" size={18} />
          Nouvel assistant
        </SButton>
      </div>

      {creating && (
        <form onSubmit={create} className="space-y-4 rounded-[16px] border border-s-line bg-s-surface p-5">
          {creds ? (
            <>
              <Credentials c={creds} onCopy={() => toast.show("Copié")} />
              <SButton onClick={() => { setCreating(false); setCreds(null); }}>Terminé</SButton>
            </>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <label className="block text-[13px] text-s-ink-2">Nom<input className={fieldCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={80} /></label>
                <label className="block text-[13px] text-s-ink-2">E-mail de connexion<input type="email" className={fieldCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
                <label className="block text-[13px] text-s-ink-2">Mot de passe (vide = généré)<input className={fieldCls} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={8} autoComplete="off" /></label>
              </div>
              <PermPicker value={perms} onChange={setPerms} />
              {error && <p role="alert" className="text-[13px] text-s-danger">{error}</p>}
              <div className="flex gap-2">
                <SButton type="submit" variant="primary" disabled={busy || !f.name || !f.email}>Créer le compte</SButton>
                <SButton onClick={() => setCreating(false)}>Annuler</SButton>
              </div>
            </>
          )}
        </form>
      )}

      {rows === null ? (
        <div className="h-24 animate-pulse rounded-[16px] bg-s-surface" />
      ) : rows.length === 0 ? (
        <Empty icon="support_agent" title="Aucun assistant" body="Créez un compte pour déléguer une partie du travail." />
      ) : (
        <div className="space-y-3">
          {rows.map((a) => (
            <article key={a.id} className={`rounded-[16px] border border-s-line bg-s-surface p-5 ${a.disabledAt ? "opacity-70" : ""}`}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-medium">
                    {a.name} {a.disabledAt && <span className="ms-2 rounded bg-s-danger-soft px-2 py-0.5 text-[11px] text-s-danger">désactivé</span>}
                    {a.passwordTemp && !a.disabledAt && <span className="ms-2 rounded bg-s-accent-soft px-2 py-0.5 text-[11px] text-s-accent">mot de passe provisoire</span>}
                  </p>
                  <p className="text-[13px] text-s-ink-3">{a.email} · dernière activité : {when(a.lastSeenAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <SButton size="sm" onClick={() => { setEditing(editing === a.id ? null : a.id); setEditPerms(a.permissions); }}>
                    <Icon name="tune" size={16} />
                    Droits
                  </SButton>
                  <SButton size="sm" disabled={busy} onClick={async () => {
                    if (!(await confirm({ title: "Nouveau mot de passe ?", body: "L'ancien ne fonctionnera plus et ses appareils seront déconnectés.", confirmLabel: "Générer" }))) return;
                    const r = await send("PATCH", { id: a.id, resetPassword: true });
                    if (r.ok && r.d.credentials) { setCreating(true); setCreds(r.d.credentials); }
                  }}>
                    <Icon name="key" size={16} />
                    Mot de passe
                  </SButton>
                  <SButton size="sm" disabled={busy} onClick={async () => {
                    if (!a.disabledAt && !(await confirm({ title: "Désactiver ce compte ?", body: "Il est déconnecté tout de suite et ne peut plus se connecter.", confirmLabel: "Désactiver" }))) return;
                    await send("PATCH", { id: a.id, disabled: !a.disabledAt });
                  }}>
                    <Icon name={a.disabledAt ? "check_circle" : "block"} size={16} />
                    {a.disabledAt ? "Réactiver" : "Désactiver"}
                  </SButton>
                  <SButton size="sm" variant="danger" disabled={busy} onClick={async () => {
                    if (!(await confirm({ title: `Supprimer ${a.name} ?`, body: "Le compte est supprimé et déconnecté. Le journal garde ses actions passées.", confirmLabel: "Supprimer", danger: true } as never))) return;
                    await send("DELETE", undefined, `/api/admin-panel/assistants?id=${a.id}`);
                  }}>
                    <Icon name="delete" size={16} />
                  </SButton>
                </div>
              </div>
              {editing === a.id ? (
                <div className="mt-4 space-y-3 border-t border-s-line pt-4">
                  <PermPicker value={editPerms} onChange={setEditPerms} />
                  <div className="flex gap-2">
                    <SButton variant="primary" disabled={busy} onClick={async () => { const r = await send("PATCH", { id: a.id, permissions: editPerms }); if (r.ok) { toast.show("Droits enregistrés"); setEditing(null); } }}>Enregistrer</SButton>
                    <SButton onClick={() => setEditing(null)}>Annuler</SButton>
                  </div>
                </div>
              ) : (
                <p className="mt-3 flex flex-wrap gap-1.5 text-[12px]">
                  {a.permissions.length === 0 ? <span className="text-s-ink-3">Aucun droit : il ne voit que son compte.</span> : a.permissions.map((k) => (
                    <span key={k} className="rounded-full border border-s-line px-2.5 py-0.5 text-s-ink-2">{PERMS.find((p) => p.key === k)?.fr ?? k}</span>
                  ))}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
      {toast.node}
    </section>
  );
}
