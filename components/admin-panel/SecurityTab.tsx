"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, Tabs, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { fieldCls, fmtDate, useDebounced } from "@/components/admin-panel/FilterBar";

interface Alert {
  id: string;
  rule: string;
  severity: "low" | "medium" | "high" | "critical";
  ip: string | null;
  device: string | null;
  email: string | null;
  restaurantName: string | null;
  count: number;
  detail: string | null;
  status: "open" | "ack";
  emailedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
interface Blocked {
  ip: string;
  reason: string | null;
  until: string;
}
interface Sess {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  staffName: string | null;
  role: string | null;
  restaurantName: string | null;
  ip: string | null;
  device: string | null;
  createdAt: string;
  lastSeenAt: string;
}

const RULE: Record<string, { title: string; advice: string }> = {
  BRUTE_FORCE: { title: "Beaucoup de mots de passe faux depuis une adresse", advice: "Aucune intrusion : le compte attend de plus en plus longtemps après chaque erreur. Bloquez l'adresse si ça continue." },
  STUFFING: { title: "Une adresse essaie de nombreux comptes différents", advice: "C'est un outil de piratage automatique. Bloquez cette adresse maintenant." },
  DISTRIBUTED: { title: "Un compte est attaqué depuis plusieurs adresses", advice: "Plusieurs machines visent le même compte. Vérifiez que son mot de passe est solide ; réinitialisez-le en cas de doute." },
  SUPER_TARGET: { title: "Votre compte SUPER ADMIN est attaqué", advice: "Bloquez les adresses ci-dessous et vérifiez que votre mot de passe est long et unique. Si ce n'était pas vous, changez-le maintenant." },
  TAKEOVER: { title: "Une connexion a réussi juste après beaucoup d'échecs : intrusion possible", advice: "Si ce n'est pas le propriétaire : déconnectez cette session ci-dessous, puis réinitialisez le mot de passe du compte." },
  SUPER_NEW_IP: { title: "Le super admin s'est connecté depuis une nouvelle adresse", advice: "Si c'était vous (nouveau réseau ou appareil), marquez comme vu. Sinon, déconnectez la session et changez le mot de passe." },
  ROLE_GUESS: { title: "Quelqu'un devine les codes du personnel ou le mot de passe admin d'un restaurant", advice: "Vérifiez avec le restaurant. Changez les codes si les essais continuent." },
  BOT: { title: "Un outil automatique essaie de se connecter", advice: "Bloquez l'adresse si ça continue." },
};
const SEV = {
  critical: { label: "CRITIQUE", cls: "bg-s-danger text-white", ring: "border-s-danger/60" },
  high: { label: "ÉLEVÉ", cls: "bg-s-busy text-white", ring: "border-s-busy/60" },
  medium: { label: "MOYEN", cls: "bg-s-hover text-s-ink", ring: "border-s-line" },
  low: { label: "FAIBLE", cls: "bg-s-hover text-s-ink-2", ring: "border-s-line" },
} as const;
const ROLE: Record<string, string> = { OWNER: "Propriétaire", WAITER: "Serveur", KITCHEN: "Cuisine", SUPER_ADMIN: "Super admin", PLATFORM_ASSISTANT: "Assistant" };

async function post(body: Record<string, unknown>) {
  const r = await fetch("/api/admin-panel/security", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Erreur");
  return d;
}

/** Attack detector results: who is trying to break in, what to do about it, and every device signed in right now. */
export default function SecurityTab({ onCounts }: { onCounts: (c: { open: number; critical: number; high: number }) => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [status, setStatus] = useState<"open" | "ack">("open");
  const [q, setQ] = useState("");
  const qNow = useDebounced(q.trim());
  const [role, setRole] = useState("");
  const [data, setData] = useState<{ alerts: Alert[]; blocked: Blocked[]; sessions: Sess[]; emailTo: string[]; securityEmail: string } | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const p = new URLSearchParams({ status });
    if (qNow) p.set("q", qNow);
    if (role) p.set("role", role);
    const r = await fetch(`/api/admin-panel/security?${p}`, { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setData(d);
    setEmail((cur) => cur || d.securityEmail || "");
    onCounts(d.counts);
  }, [status, qNow, role, onCounts]);
  useEffect(() => {
    load();
    const poll = () => document.visibilityState === "visible" && load();
    const id = setInterval(poll, 30_000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [load]);

  const run = async (body: Record<string, unknown>, ask?: { title: string; body: string; confirmLabel: string; danger?: boolean }, ok?: string) => {
    if (ask && !(await confirm(ask))) return;
    setBusy(true);
    try {
      await post(body);
      if (ok) toast.show(ok);
      await load();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Erreur", "error");
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <div className="mt-5 h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;

  return (
    <section className="mt-5 grid gap-6">
      {/* where the urgent e-mails go */}
      <div className="rounded-[16px] border border-s-line bg-s-surface p-5">
        <h2 className="s-label text-s-ink-2">Alertes par e-mail</h2>
        <p className="mt-2 text-[13px] text-s-ink-2">
          Une alerte ÉLEVÉE ou CRITIQUE envoie tout de suite un e-mail URGENT (une fois par niveau, 12 par heure au maximum). Envoyé à :{" "}
          <b>{data.emailTo.length ? data.emailTo.join(", ") : "personne : ajoutez une adresse"}</b>
        </p>
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run({ action: "setEmail", email }, { title: "Enregistrer cette adresse d'alerte ?", body: "Les alertes de sécurité urgentes iront à cette adresse (sinon à l'e-mail du support).", confirmLabel: "Enregistrer" }, "Adresse enregistrée");
          }}
        >
          <input type="email" aria-label="E-mail pour les alertes de sécurité" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="securite@votre-domaine.dz" className={`${fieldCls} min-w-[16rem] flex-1`} />
          <SButton type="submit" disabled={busy}>
            Enregistrer
          </SButton>
          <SButton disabled={busy} onClick={() => run({ action: "test" }, undefined, "E-mail de test envoyé")}>
            <Icon name="send" size={16} />
            Envoyer un test
          </SButton>
        </form>
      </div>

      {/* alerts */}
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <Tabs<"open" | "ack"> label="Alertes" value={status} onChange={setStatus} options={[{ value: "open", label: "À traiter" }, { value: "ack", label: "Déjà vues" }]} />
          <span className="flex-1" />
          {status === "open" && data.alerts.length > 0 && (
            <SButton disabled={busy} onClick={() => run({ action: "ackAll" }, { title: "Tout marquer comme vu ?", body: "Les alertes quittent la liste « à traiter ». Une nouvelle alerte apparaît si l'attaque continue.", confirmLabel: "Tout marquer" }, "Fait")}>
              <Icon name="done_all" size={18} />
              Tout marquer comme vu
            </SButton>
          )}
        </div>

        <div className="mt-4">
          {data.alerts.length === 0 ? (
            <Empty icon="verified_user" title={status === "open" ? "Aucune alerte" : "Rien ici"} body="Aucune tentative suspecte n'a été détectée. Cette liste se met à jour toute seule." />
          ) : (
            <ul className="grid gap-3">
              {data.alerts.map((a) => {
                const rule = RULE[a.rule] ?? { title: a.rule, advice: "" };
                const sev = SEV[a.severity];
                return (
                  <li key={a.id} className={`rounded-[16px] border bg-s-surface p-5 ${sev.ring}`}>
                    <div className="flex flex-wrap items-start gap-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${sev.cls}`}>{sev.label}</span>
                      <p className="min-w-0 flex-1 text-[15px] font-medium">{rule.title}</p>
                      <span className="tabular text-[12px] text-s-ink-3">{fmtDate(a.updatedAt)}</span>
                    </div>
                    {a.detail && <p className="mt-2 text-[14px] text-s-ink-2">{a.detail}</p>}
                    <p className="mt-2 break-words text-[13px] text-s-ink-3">
                      {a.ip && (
                        <>
                          Adresse <span className="tabular text-s-ink" dir="ltr">{a.ip}</span> ·{" "}
                        </>
                      )}
                      {a.device && <>{a.device} · </>}
                      {a.email && <>{a.email} · </>}
                      {a.restaurantName && <>{a.restaurantName} · </>}
                      {a.count} essai(s) · {a.emailedAt ? `e-mail urgent envoyé ${fmtDate(a.emailedAt)}` : "pas d'e-mail (niveau moyen)"}
                    </p>
                    {a.status === "open" && <p className="mt-2 text-[13px] text-s-ink-2">→ {rule.advice}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {a.ip && a.ip !== "local" && (
                        <SButton size="sm" variant="primary" disabled={busy} onClick={() => run({ action: "block", ip: a.ip, hours: 24, reason: rule.title }, { title: `Bloquer ${a.ip} pendant 24 h ?`, body: "Cette adresse ne pourra plus se connecter, s'inscrire ni demander un mot de passe. Attention : un restaurant partage souvent une seule adresse pour tout son Wi-Fi.", confirmLabel: "Bloquer 24 h", danger: true }, "Adresse bloquée")}>
                          <Icon name="block" size={16} />
                          Bloquer l'adresse (24 h)
                        </SButton>
                      )}
                      {a.status === "open" && (
                        <SButton size="sm" disabled={busy} onClick={() => run({ action: "ack", id: a.id }, undefined, "Marquée comme vue")}>
                          <Icon name="check" size={16} />
                          Marquer comme vu
                        </SButton>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* blocked */}
      {data.blocked.length > 0 && (
        <div className="rounded-[16px] border border-s-line bg-s-surface">
          <h2 className="s-label border-b border-s-line px-5 py-3.5 text-s-ink-2">Adresses bloquées</h2>
          <ul className="divide-y divide-s-line">
            {data.blocked.map((b) => (
              <li key={b.ip} className="flex flex-wrap items-center gap-4 px-5 py-3 text-[14px]">
                <span className="tabular font-medium" dir="ltr">{b.ip}</span>
                <span className="min-w-0 flex-1 text-[13px] text-s-ink-3">
                  {b.reason ?? ""} · jusqu'au {fmtDate(b.until)}
                </span>
                <SButton size="sm" disabled={busy} onClick={() => run({ action: "unblock", ip: b.ip }, { title: `Débloquer ${b.ip} ?`, body: "Cette adresse pourra de nouveau essayer de se connecter.", confirmLabel: "Débloquer" }, "Débloquée")}>
                  Débloquer
                </SButton>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* sessions */}
      <div>
        <h2 className="s-label mb-3 text-s-ink-2">Appareils connectés ({data.sessions.length})</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[14rem] flex-1">
            <Icon name="search" size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-s-ink-3" />
            <input aria-label="Chercher un appareil" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, e-mail, restaurant, appareil, adresse…" autoComplete="off" spellCheck={false} className={`${fieldCls} w-full ps-10`} />
          </div>
          <select aria-label="Rôle" value={role} onChange={(e) => setRole(e.target.value)} className={fieldCls}>
            <option value="">Tous les rôles</option>
            {Object.entries(ROLE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3">
          {data.sessions.length === 0 ? (
            <Empty icon="devices" title="Aucun appareil" body="Personne n'est connecté pour ces filtres." />
          ) : (
            <ul className="divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
              {data.sessions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[14px]">
                  <Icon name={s.role === "SUPER_ADMIN" ? "admin_panel_settings" : "devices"} size={20} className={s.role === "SUPER_ADMIN" ? "text-s-accent" : "text-s-ink-3"} />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{s.staffName || s.name || s.email}</span>
                    <span className="text-s-ink-3"> ({s.role ? ROLE[s.role] ?? s.role : "choix du rôle en cours"})</span>
                    {s.restaurantName && <span className="text-s-ink-2"> · {s.restaurantName}</span>}
                    <span className="block text-[12px] text-s-ink-3">
                      {s.device ?? " - "} · <span className="tabular" dir="ltr">{s.ip ?? " - "}</span> · connecté {fmtDate(s.createdAt)} · actif {fmtDate(s.lastSeenAt)}
                    </span>
                  </span>
                  <SButton
                    size="sm"
                    disabled={busy}
                    onClick={() => run({ action: "revoke", id: s.id }, { title: "Déconnecter cet appareil ?", body: `${s.staffName || s.name || s.email} sera déconnecté en quelques secondes et devra se reconnecter.`, confirmLabel: "Déconnecter", danger: true }, "Appareil déconnecté")}
                  >
                    Déconnecter
                  </SButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
