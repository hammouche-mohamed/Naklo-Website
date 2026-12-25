"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ChatMessageBody, { formatAttachmentTag } from "@/components/shared/ChatMessageBody";
import { Empty, Icon, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";

interface Row { id: string; restaurantId: string; restaurant: string; subject: string; status: string; lastMessageAt: string; unread: number; late?: boolean; preview: string }
interface Msg { id: string; sender: "OWNER" | "ADMIN"; body: string; createdAt: string }
interface Thread { id: string; subject: string; status: string; lastMessageAt: string; restaurant: { id: string; name: string }; messages: Msg[] }
interface PendingFile { url: string; name: string; isImage: boolean }

const when = (iso: string) => new Intl.DateTimeFormat("fr-DZ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", numberingSystem: "latn" }).format(new Date(iso));
const cleanPreview = (s: string) =>
  s.replace(/\[attachment:[^\]]+\]/g, "📎 Pièce jointe").trim();

const WEEK_MS = 7 * 86_400_000;
const EDIT_WINDOW_MS = 60_000;

/** Inbox: restaurant owners write to you here; you answer in the app (and by e-mail when e-mail is set up). */
export default function MessagesTab({ onUnread, onOpenRestaurant }: { onUnread: (n: number) => void; onOpenRestaurant?: (restaurantId: string) => void }) {
  const toast = useStaffToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<Thread | null>(null);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [reply, setReply] = useState("");
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");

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
      setPendingFiles([]);
      setEditingId(null);
      loadList();
    }
  };

  const buildBody = (text: string, files: PendingFile[]) =>
    [text.trim(), ...files.map((f) => formatAttachmentTag(f.url, f.name, f.isImage))].filter(Boolean).join("\n");

  const send = async () => {
    const finalBody = buildBody(reply, pendingFiles);
    if (!open || !finalBody) return;
    if (!(await confirm({ title: "Envoyer cette réponse ?", body: "Le restaurateur la verra dans son espace, et par e-mail si l’envoi est configuré.", confirmLabel: "Envoyer" }))) return;
    setBusy(true);
    const res = await fetch("/api/admin-panel/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ threadId: open.id, body: finalBody }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Échec", "error");
    toast.show(d.emailed ? "Réponse envoyée (e-mail inclus)" : "Réponse envoyée");
    setPendingFiles([]);
    openThread(open.id);
  };

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !open) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("restaurantId", open.restaurant.id);
      const res = await fetch("/api/support/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return toast.show(d.error || "Échec de l’envoi", "error");
      setPendingFiles((prev) => [...prev, { url: d.url, name: d.name, isImage: !!d.isImage }]);
    } finally {
      setUploading(false);
    }
  };

  const removePendingFile = (url: string) => setPendingFiles((prev) => prev.filter((f) => f.url !== url));

  const toggle = async () => {
    if (!open) return;
    const closing = open.status !== "closed";
    if (!(await confirm({ title: closing ? "Clore cette conversation ?" : "Rouvrir cette conversation ?", confirmLabel: closing ? "Clore" : "Rouvrir" }))) return;
    await fetch("/api/admin-panel/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: open.id, status: closing ? "closed" : "open" }) });
    openThread(open.id);
  };

  const saveEdit = async () => {
    if (!editingId || !editingBody.trim() || !open) return;
    setBusy(true);
    const res = await fetch("/api/admin-panel/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messageId: editingId, body: editingBody.trim() }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Échec", "error");
    setEditingId(null);
    openThread(open.id);
  };

  const deleteMsg = async (msgId: string) => {
    if (!open) return;
    if (!(await confirm({ title: "Supprimer ce message ?", danger: true, confirmLabel: "Supprimer" }))) return;
    const res = await fetch(`/api/admin-panel/support?messageId=${encodeURIComponent(msgId)}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.show(d.error || "Échec", "error");
    openThread(open.id);
  };

  const deleteThread = async () => {
    if (!open) return;
    if (!(await confirm({ title: "Supprimer cette conversation ?", body: "Elle sera définitivement supprimée.", danger: true, confirmLabel: "Supprimer" }))) return;
    const res = await fetch(`/api/admin-panel/support?threadId=${encodeURIComponent(open.id)}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.show(d.error || "Échec", "error");
    setOpen(null);
    loadList();
  };

  const canDeleteThread = !!open && open.status === "closed" && Date.now() - new Date(open.lastMessageAt).getTime() >= WEEK_MS;

  if (!rows) return <div className="mt-5 h-40 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />;
  if (!rows.length) return <Empty icon="forum" title="Aucun message" body="Quand un restaurateur vous écrit depuis son espace, la conversation apparaît ici." />;

  return (
    <section className={`mt-5 grid gap-5 ${listCollapsed && open ? "grid-cols-1" : "lg:grid-cols-[340px_1fr]"}`}>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={uploadFile} />
      {(!listCollapsed || !open) && (
        <div className="self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="s-label text-s-ink-3">Conversations</span>
            {open && (
              <button
                type="button"
                onClick={() => setListCollapsed(true)}
                aria-label="Masquer les conversations"
                title="Masquer les conversations"
                className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-s-line px-2 text-[12px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
              >
                <Icon name="chevron_left" size={16} />
                <span className="hidden sm:inline">Masquer</span>
              </button>
            )}
          </div>
          <ul className="divide-y divide-s-line rounded-[14px] border border-s-line">
            {rows.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => openThread(t.id)} aria-current={open?.id === t.id} className={`block w-full px-4 py-3 text-start hover:bg-s-hover ${open?.id === t.id ? "bg-s-hover" : ""}`}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-medium">{t.restaurant}</span>
                    {t.late && <span className="rounded-full bg-s-danger-soft px-2 py-0.5 text-[11px] text-s-danger">En retard</span>}
                    {t.unread > 0 && <span className="tabular rounded-full bg-s-accent px-2 py-0.5 text-[11px] text-s-on-accent">{t.unread}</span>}
                  </span>
                  <span className="block truncate text-[14px]">{t.subject}</span>
                  <span className="block truncate text-[12px] text-s-ink-3">{t.status === "closed" ? "Clos · " : ""}{when(t.lastMessageAt)} · {cleanPreview(t.preview)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open ? (
        <div className="rounded-[14px] border border-s-line p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <button
                type="button"
                onClick={() => setListCollapsed((v) => !v)}
                aria-label={listCollapsed ? "Afficher les conversations" : "Masquer les conversations"}
                title={listCollapsed ? "Afficher les conversations" : "Masquer les conversations"}
                className="mt-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-s-line px-2.5 text-[13px] text-s-ink-2 hover:bg-s-hover hover:text-s-ink"
              >
                <Icon name={listCollapsed ? "chevron_right" : "chevron_left"} size={18} />
                {listCollapsed && <span>Conversations</span>}
              </button>
              <div className="min-w-0">
                <p className="text-[13px] text-s-ink-3">{open.restaurant.name}</p>
                <h2 className="font-dish text-[26px] leading-tight">{open.subject}</h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenRestaurant && (
                <SButton size="sm" onClick={() => onOpenRestaurant(open.restaurant.id)}>
                  <Icon name="storefront" size={16} />
                  Ouvrir le restaurant
                </SButton>
              )}
              <SButton size="sm" onClick={toggle}>
                <Icon name={open.status === "closed" ? "undo" : "task_alt"} size={16} />
                {open.status === "closed" ? "Rouvrir" : "Clore"}
              </SButton>
              {canDeleteThread && (
                <SButton size="sm" variant="danger" onClick={deleteThread}>
                  <Icon name="delete" size={16} />
                  Supprimer
                </SButton>
              )}
              <button
                type="button"
                onClick={() => { setOpen(null); setListCollapsed(false); }}
                aria-label="Fermer la conversation"
                title="Fermer la conversation"
                className="grid h-9 w-9 place-items-center rounded-[10px] border border-s-line text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
          </div>
          <ul className="mt-4 space-y-3">
            {open.messages.map((m) => {
              const isOwn = m.sender === "ADMIN";
              const canEdit = isOwn && Date.now() - new Date(m.createdAt).getTime() <= EDIT_WINDOW_MS;
              return (
                <li key={m.id} className={`max-w-[85%] rounded-[14px] px-4 py-3 text-[15px] ${isOwn ? "ms-auto bg-s-accent-soft" : "bg-s-surface"}`}>
                  {editingId === m.id ? (
                    <div className="space-y-2">
                      <textarea value={editingBody} onChange={(e) => setEditingBody(e.target.value)} rows={2} className="w-full rounded-[10px] border border-s-line bg-s-bg px-3 py-2 text-[14px] focus:border-s-accent focus:outline-none" />
                      <div className="flex justify-end gap-2">
                        <SButton size="sm" onClick={() => setEditingId(null)}>Annuler</SButton>
                        <SButton size="sm" variant="primary" disabled={busy || !editingBody.trim()} onClick={saveEdit}>Enregistrer</SButton>
                      </div>
                    </div>
                  ) : (
                    <>
                      <ChatMessageBody body={m.body} />
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-s-ink-3">
                        <span>{isOwn ? "Vous" : "Restaurateur"} · {when(m.createdAt)}</span>
                        {isOwn && (
                          <span className="inline-flex items-center gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => { setEditingId(m.id); setEditingBody(m.body); }}
                                aria-label="Modifier"
                                title="Modifier"
                                className="grid h-7 w-7 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
                              >
                                <Icon name="edit" size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteMsg(m.id)}
                              aria-label="Supprimer"
                              title="Supprimer"
                              className="grid h-7 w-7 place-items-center rounded-[8px] text-s-danger/80 hover:bg-s-danger-soft hover:text-s-danger"
                            >
                              <Icon name="delete" size={15} />
                            </button>
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {open.status === "closed" ? (
            <p className="mt-4 rounded-[10px] border border-s-line bg-s-raised px-4 py-3 text-[13px] text-s-ink-2">
              Conversation close — cliquez sur <strong>Rouvrir</strong> pour pouvoir répondre.
            </p>
          ) : (
            <div className="mt-4">
              {pendingFiles.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {pendingFiles.map((f) => (
                    <div key={f.url} className="relative flex items-center gap-2 rounded-[10px] border border-s-line bg-s-bg p-1.5 pe-8 text-[12.5px] text-s-ink">
                      {f.isImage ? (
                        <img src={f.url} alt={f.name} className="h-10 w-10 rounded-[6px] object-cover" />
                      ) : (
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[6px] bg-s-surface text-s-accent">
                          <Icon name="upload_file" size={18} />
                        </span>
                      )}
                      <a href={f.url} target="_blank" rel="noreferrer" className="max-w-[160px] truncate hover:text-s-accent hover:underline">
                        {f.name}
                      </a>
                      <button
                        type="button"
                        onClick={() => removePendingFile(f.url)}
                        aria-label="Supprimer la pièce jointe"
                        className="absolute end-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger"
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <SButton size="sm" variant="ghost" disabled={uploading} onClick={() => fileRef.current?.click()} aria-label="Joindre un fichier">
                  <Icon name="upload_file" size={18} />
                </SButton>
                <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} placeholder="Votre réponse" className="min-h-12 flex-1 rounded-[10px] border border-s-line bg-s-surface px-3 py-2.5 text-[15px] focus:border-s-accent focus:outline-none" />
                <SButton variant="primary" disabled={busy || (!reply.trim() && pendingFiles.length === 0)} onClick={send}>Envoyer</SButton>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="grid place-items-center text-[14px] text-s-ink-3">Choisissez une conversation.</p>
      )}
    </section>
  );
}
