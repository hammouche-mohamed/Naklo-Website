"use client";

import { useCallback, useEffect, useState } from "react";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";

interface Row { id: string; restaurant: string; subject: string; status: string; lastMessageAt: string; unread: number; late?: boolean; preview: string }
interface Thread { id: string; subject: string; status: string; restaurant: { name: string }; messages: { id: string; sender: "OWNER" | "ADMIN"; body: string; createdAt: string }[] }

const when = (iso: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso));

/** Inbox: restaurant owners write to you here; you answer in the app (and by e-mail when e-mail is set up). */
export default function MessagesTab({ onUnread }: { onUnread: (n: number) => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<Thread | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    const r = await fetch("/api/admin-panel/support", { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setRows(d.threads);
    onUnread(d.unread);
  }, [onUnread]);
  useEffect(() => {
    loadList();
  }, [loadList]);

  const openThread = async (id: string) => {
    const r = await fetch(`/api/admin-panel/support?id=${id}`, { cache: "no-store" });
    if (r.ok) {
      setOpen((await r.json()).thread);
      setReply("");
      loadList();
    }
  };

  const send = async () => {
    if (!open || !reply.trim()) return;
    if (!(await confirm({ title: "Envoyer cette réponse ?", body: "Le restaurateur la verra dans son espace, et par e-mail si l’envoi est configuré.", confirmLabel: "Envoyer" }))) return;
    setBusy(true);
    const res = await fetch("/api/admin-panel/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ threadId: open.id, body: reply }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Échec", "error");
    toast.show(d.emailed ? "Réponse envoyée (e-mail inclus)" : "Réponse envoyée");
    openThread(open.id);
  };

  const toggle = async () => {
    if (!open) return;
    const closing = open.status !== "closed";
    if (!(await confirm({ title: closing ? "Clore cette conversation ?" : "Rouvrir cette conversation ?", confirmLabel: closing ? "Clore" : "Rouvrir" }))) return;
    await fetch("/api/admin-panel/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: open.id, status: closing ? "closed" : "open" }) });
    openThread(open.id);
  };

  if (!rows) return <div className="mt-5 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;
  if (!rows.length) return <Empty icon="forum" title="Aucun message" body="Quand un restaurateur vous écrit depuis son espace, la conversation apparaît ici." />;

  return (
    <section className="mt-5 grid gap-5 lg:grid-cols-[340px_1fr]">
      <ul className="divide-y divide-s-line self-start rounded-[14px] border border-s-line">
        {rows.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => openThread(t.id)} aria-current={open?.id === t.id} className={`block w-full px-4 py-3 text-start hover:bg-s-hover ${open?.id === t.id ? "bg-s-hover" : ""}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-[15px] font-medium">{t.restaurant}</span>
                {t.late && <span className="rounded-full bg-s-danger-soft px-2 py-0.5 text-[11px] text-s-danger">En retard</span>}
                {t.unread > 0 && <span className="tabular rounded-full bg-s-accent px-2 py-0.5 text-[11px] text-s-on-accent">{t.unread}</span>}
              </span>
              <span className="block truncate text-[14px]">{t.subject}</span>
              <span className="block truncate text-[12px] text-s-ink-3">{t.status === "closed" ? "Clos · " : ""}{when(t.lastMessageAt)} · {t.preview}</span>
            </button>
          </li>
        ))}
      </ul>

      {open ? (
        <div className="rounded-[14px] border border-s-line p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] text-s-ink-3">{open.restaurant.name}</p>
              <h2 className="font-dish text-[26px] leading-tight">{open.subject}</h2>
            </div>
            <SButton onClick={toggle}><Icon name={open.status === "closed" ? "undo" : "task_alt"} size={18} />{open.status === "closed" ? "Rouvrir" : "Clore"}</SButton>
          </div>
          <ul className="mt-4 space-y-3">
            {open.messages.map((m) => (
              <li key={m.id} className={`max-w-[85%] rounded-[14px] px-4 py-3 text-[15px] ${m.sender === "ADMIN" ? "ms-auto bg-s-accent-soft" : "bg-s-surface"}`}>
                <p className="whitespace-pre-wrap">{m.body}</p>
                <p className="mt-1 text-[11px] text-s-ink-3">{m.sender === "ADMIN" ? "Vous" : "Restaurateur"} · {when(m.createdAt)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} placeholder="Votre réponse" className="min-h-12 flex-1 rounded-[10px] border border-s-line bg-s-surface px-3 py-2.5 text-[15px] focus:border-s-accent focus:outline-none" />
            <SButton variant="primary" disabled={busy || !reply.trim()} onClick={send}>Envoyer</SButton>
          </div>
        </div>
      ) : (
        <p className="grid place-items-center text-[14px] text-s-ink-3">Choisissez une conversation.</p>
      )}
    </section>
  );
}
