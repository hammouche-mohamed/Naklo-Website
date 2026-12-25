"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import ChatMessageBody, { formatAttachmentTag } from "@/components/shared/ChatMessageBody";
import { Empty, Icon, LoadFailed, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useAdminT } from "@/lib/admin/i18n";
import { telLink } from "@/lib/phone";

interface Contact { name: string | null; email: string | null; phone: string | null; hours: string | null; message: string | null; replyHours?: number }
interface Row { id: string; subject: string; status: string; lastMessageAt: string; unread: number; preview: string }
interface Msg { id: string; sender: "OWNER" | "ADMIN"; body: string; createdAt: string }
interface Thread { id: string; subject: string; status: string; lastMessageAt: string; messages: Msg[] }
interface PendingFile { url: string; name: string; isImage: boolean }

const cleanPreview = (s: string) =>
  s.replace(/\[attachment:[^\]]+\]/g, "📎").trim();

const input = "w-full rounded-[10px] border border-s-line bg-s-surface px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";
const WEEK_MS = 7 * 86_400_000;
const EDIT_WINDOW_MS = 60_000;

/** Owner → platform operator: contact details set by the operator, plus a simple message inbox. */
export default function SupportPage() {
  const { t, date } = useAdminT();
  const toast = useStaffToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [contact, setContact] = useState<Contact | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<Thread | null>(null);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");

  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/support", { cache: "no-store" });
      if (!r.ok) return setFailed(true);
      const d = await r.json();
      setContact(d.contact);
      setRows(d.threads);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const openThread = async (id: string) => {
    const r = await fetch(`/api/admin/support?id=${id}`, { cache: "no-store" });
    if (r.ok) {
      setOpen((await r.json()).thread);
      setComposing(false);
      setBody("");
      setPendingFiles([]);
      setEditingId(null);
      load();
    }
  };

  const buildBody = (text: string, files: PendingFile[]) =>
    [text.trim(), ...files.map((f) => formatAttachmentTag(f.url, f.name, f.isImage))].filter(Boolean).join("\n");

  const send = async (payload: { threadId?: string; subject?: string; body: string }) => {
    const finalBody = buildBody(payload.body, pendingFiles);
    if (!finalBody) return;
    if (!(await confirm({ title: t("supportConfirmTitle"), body: t("supportConfirmBody"), confirmLabel: t("supportSend") }))) return;
    setBusy(true);
    const res = await fetch("/api/admin/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, body: finalBody }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Error", "error");
    toast.show(t("supportSent"));
    setSubject("");
    setBody("");
    setPendingFiles([]);
    await load();
    openThread(d.threadId);
  };

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/support/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return toast.show(d.error || "Upload failed", "error");
      setPendingFiles((prev) => [...prev, { url: d.url, name: d.name, isImage: !!d.isImage }]);
    } finally {
      setUploading(false);
    }
  };

  const removePendingFile = (url: string) => setPendingFiles((prev) => prev.filter((f) => f.url !== url));

  const renderPendingFiles = () =>
    pendingFiles.length > 0 ? (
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
              aria-label={t("delete")}
              className="absolute end-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-s-ink-3 hover:bg-s-danger-soft hover:text-s-danger"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
    ) : null;

  const adminRepliedAfter = (msg: Msg) =>
    !!open?.messages.some((m) => m.sender === "ADMIN" && new Date(m.createdAt).getTime() > new Date(msg.createdAt).getTime());

  const canModifyMsg = (msg: Msg) =>
    open?.status !== "closed" && msg.sender === "OWNER" && !adminRepliedAfter(msg) && Date.now() - new Date(msg.createdAt).getTime() <= EDIT_WINDOW_MS;

  const canDeleteMsg = (msg: Msg) =>
    open?.status !== "closed" && msg.sender === "OWNER" && !adminRepliedAfter(msg);

  const canDeleteThread = (th: { status: string; lastMessageAt: string }) =>
    th.status === "closed" && Date.now() - new Date(th.lastMessageAt).getTime() >= WEEK_MS;

  const saveEdit = async () => {
    if (!editingId || !editingBody.trim() || !open) return;
    setBusy(true);
    const res = await fetch("/api/admin/support", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: editingId, body: editingBody.trim() }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Error", "error");
    setEditingId(null);
    openThread(open.id);
  };

  const deleteMsg = async (msgId: string) => {
    if (!open) return;
    if (!(await confirm({ title: t("delete"), danger: true, confirmLabel: t("delete") }))) return;
    const res = await fetch(`/api/admin/support?messageId=${encodeURIComponent(msgId)}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.show(d.error || "Error", "error");
    openThread(open.id);
  };

  const deleteThread = async (threadId: string) => {
    if (!(await confirm({ title: t("delete"), danger: true, confirmLabel: t("delete") }))) return;
    const res = await fetch(`/api/admin/support?threadId=${encodeURIComponent(threadId)}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.show(d.error || "Error", "error");
    if (open?.id === threadId) setOpen(null);
    load();
  };

  const hasContact = !!contact && (contact.email || contact.phone || contact.message);

  return (
    <>
      <PageHeader title={t("supportTitle")} sub={t("supportSub")} actions={<SButton variant="primary" onClick={() => { setComposing(true); setOpen(null); }}><Icon name="edit" size={18} />{t("supportNew")}</SButton>} />

      <Card className="mb-6 break-words p-5">
        <h2 className="font-dish text-[24px] leading-none">{t("supportContact")}</h2>
        {contact?.replyHours ? <p className="mt-3 flex items-center gap-2 text-[14px]"><Icon name="schedule" size={18} className="text-s-accent" />{t("supportReplyTime", { name: contact.name || "Naklo", n: contact.replyHours })}</p> : null}
        {!hasContact ? (
          <p className="mt-3 text-[14px] text-s-ink-3">{t("supportContactNone")}</p>
        ) : (
          <div className="mt-3 space-y-3">
            {contact?.message && <p className="text-[14px] text-s-ink-2">{contact.message}</p>}
            <div className="flex flex-wrap gap-2">
              {contact?.phone && <a href={telLink(contact.phone)} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-s-line px-3.5 text-[14px] hover:bg-s-hover"><Icon name="call" size={18} />{t("supportPhoneLbl")} <span className="tabular text-s-ink-3" dir="ltr">{contact.phone}</span></a>}
              {contact?.email && <a href={`mailto:${contact.email}`} className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-s-line px-3.5 text-[14px] hover:bg-s-hover"><Icon name="mail" size={18} />{t("supportEmailLbl")} <span className="text-s-ink-3">{contact.email}</span></a>}
            </div>
            {contact?.hours && <p className="text-[13px] text-s-ink-3">{t("supportHoursLbl")} : {contact.hours}</p>}
          </div>
        )}
      </Card>

      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={uploadFile} />

      <div className={`grid gap-5 ${listCollapsed && open ? "grid-cols-1" : "lg:grid-cols-[320px_1fr]"}`}>
        {(!listCollapsed || !open) && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="s-label text-s-ink-3">{t("supportTitle")}</span>
              {open && (
                <button
                  type="button"
                  onClick={() => setListCollapsed(true)}
                  aria-label="Hide conversations"
                  title="Hide conversations"
                  className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-s-line px-2 text-[12px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
                >
                  <Icon name="chevron_left" size={16} className="rtl:rotate-180" />
                </button>
              )}
            </div>
            {rows === null ? (
              failed ? <LoadFailed onRetry={load} /> : <div className="h-40 animate-pulse rounded-[14px] bg-s-surface" aria-busy="true" />
            ) : rows.length === 0 && !composing ? (
              <Empty icon="forum" title={t("supportNone")} />
            ) : (
              <ul className="divide-y divide-s-line rounded-[14px] border border-s-line">
                {(rows ?? []).map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => openThread(r.id)} aria-current={open?.id === r.id} className={`block w-full px-4 py-3 text-start hover:bg-s-hover ${open?.id === r.id ? "bg-s-hover" : ""}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-medium">{r.subject}</span>
                        {r.unread > 0 && <span className="tabular rounded-full bg-s-accent px-2 py-0.5 text-[11px] text-s-on-accent">{r.unread}</span>}
                      </span>
                      <span className="block truncate text-[12px] text-s-ink-3">{r.status === "closed" ? `${t("supportClosed")} · ` : ""}{date(r.lastMessageAt)} · {cleanPreview(r.preview)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {composing ? (
          <div className="space-y-3 rounded-[14px] border border-s-line p-5">
            <label className="block text-[13px] text-s-ink-2">{t("supportSubject")}<input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} className={`${input} mt-1.5 h-11`} /></label>
            <label className="block text-[13px] text-s-ink-2">{t("supportBody")}<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} className={`${input} mt-1.5 py-2.5`} /></label>
            {renderPendingFiles()}
            <div className="flex flex-wrap items-center gap-2">
              <SButton size="sm" variant="ghost" disabled={uploading} onClick={() => fileRef.current?.click()}>
                <Icon name="upload_file" size={16} />
                {uploading ? "..." : "File / Photo"}
              </SButton>
              <SButton variant="primary" disabled={busy || !subject.trim() || (!body.trim() && pendingFiles.length === 0)} onClick={() => send({ subject, body })}>{t("supportSend")}</SButton>
            </div>
          </div>
        ) : open ? (
          <div className="rounded-[14px] border border-s-line p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setListCollapsed((v) => !v)}
                  aria-label={listCollapsed ? "Show conversations" : "Hide conversations"}
                  title={listCollapsed ? "Show conversations" : "Hide conversations"}
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-[10px] border border-s-line px-2.5 text-[13px] text-s-ink-2 hover:bg-s-hover hover:text-s-ink"
                >
                  <Icon name={listCollapsed ? "chevron_right" : "chevron_left"} size={18} className="rtl:rotate-180" />
                </button>
                <h2 className="font-dish truncate text-[26px] leading-tight">{open.subject}</h2>
              </div>
              <div className="flex items-center gap-2">
                {canDeleteThread(open) && (
                  <SButton size="sm" variant="danger" onClick={() => deleteThread(open.id)}>
                    <Icon name="delete" size={16} />
                    {t("delete")}
                  </SButton>
                )}
                <button
                  type="button"
                  onClick={() => { setOpen(null); setListCollapsed(false); }}
                  aria-label={t("close")}
                  title={t("close")}
                  className="grid h-9 w-9 place-items-center rounded-[10px] border border-s-line text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
            </div>
            <ul className="mt-4 space-y-3">
              {open.messages.map((m) => (
                <li key={m.id} className={`max-w-[85%] rounded-[14px] px-4 py-3 text-[15px] ${m.sender === "OWNER" ? "ms-auto bg-s-accent-soft" : "bg-s-surface"}`}>
                  {editingId === m.id ? (
                    <div className="space-y-2">
                      <textarea value={editingBody} onChange={(e) => setEditingBody(e.target.value)} rows={2} className={`${input} py-2`} />
                      <div className="flex justify-end gap-2">
                        <SButton size="sm" onClick={() => setEditingId(null)}>{t("cancel")}</SButton>
                        <SButton size="sm" variant="primary" disabled={busy || !editingBody.trim()} onClick={saveEdit}>{t("save")}</SButton>
                      </div>
                    </div>
                  ) : (
                    <>
                      <ChatMessageBody body={m.body} />
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-s-ink-3">
                        <span>{m.sender === "OWNER" ? t("supportYou") : t("supportTeam")} · {date(m.createdAt)}</span>
                        {(canModifyMsg(m) || canDeleteMsg(m)) && (
                          <span className="inline-flex items-center gap-1">
                            {canModifyMsg(m) && (
                              <button
                                type="button"
                                onClick={() => { setEditingId(m.id); setEditingBody(m.body); }}
                                aria-label={t("edit")}
                                title={t("edit")}
                                className="grid h-7 w-7 place-items-center rounded-[8px] text-s-ink-3 hover:bg-s-hover hover:text-s-ink"
                              >
                                <Icon name="edit" size={15} />
                              </button>
                            )}
                            {canDeleteMsg(m) && (
                              <button
                                type="button"
                                onClick={() => deleteMsg(m.id)}
                                aria-label={t("delete")}
                                title={t("delete")}
                                className="grid h-7 w-7 place-items-center rounded-[8px] text-s-danger/80 hover:bg-s-danger-soft hover:text-s-danger"
                              >
                                <Icon name="delete" size={15} />
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {open.status === "closed" ? (
              <p className="mt-4 rounded-[10px] border border-s-line bg-s-raised px-4 py-3 text-[13px] text-s-ink-2">
                {t("supportClosed")} — {t("supportNew")}.
              </p>
            ) : (
              <div className="mt-4">
                {renderPendingFiles()}
                <div className="flex flex-wrap items-end gap-2">
                  <SButton size="sm" variant="ghost" disabled={uploading} onClick={() => fileRef.current?.click()} aria-label="Attach file">
                    <Icon name="upload_file" size={18} />
                  </SButton>
                  <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} placeholder={t("supportReplyPh")} className={`${input} min-h-12 flex-1 py-2.5`} />
                  <SButton variant="primary" disabled={busy || (!body.trim() && pendingFiles.length === 0)} onClick={() => send({ threadId: open.id, body })}>{t("supportSend")}</SButton>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
