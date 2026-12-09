"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, PageHeader } from "@/components/admin/AdminShell";
import { Empty, Icon, LoadFailed, SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useAdminT } from "@/lib/admin/i18n";
import { telLink } from "@/lib/phone";

interface Contact { name: string | null; email: string | null; phone: string | null; hours: string | null; message: string | null; replyHours?: number }
interface Row { id: string; subject: string; status: string; lastMessageAt: string; unread: number; preview: string }
interface Thread { id: string; subject: string; status: string; messages: { id: string; sender: "OWNER" | "ADMIN"; body: string; createdAt: string }[] }

const input = "w-full rounded-[10px] border border-s-line bg-s-surface px-3 text-[15px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none";

/** Owner → platform operator: contact details set by the operator, plus a simple message inbox. */
export default function SupportPage() {
  const { t, date } = useAdminT();
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [contact, setContact] = useState<Contact | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<Thread | null>(null);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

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
      load();
    }
  };

  const send = async (payload: { threadId?: string; subject?: string; body: string }) => {
    if (!(await confirm({ title: t("supportConfirmTitle"), body: t("supportConfirmBody"), confirmLabel: t("supportSend") }))) return;
    setBusy(true);
    const res = await fetch("/api/admin/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.show(d.error || "Error", "error");
    toast.show(t("supportSent"));
    setSubject("");
    setBody("");
    await load();
    openThread(d.threadId);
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

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div>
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
                    <span className="block truncate text-[12px] text-s-ink-3">{r.status === "closed" ? `${t("supportClosed")} · ` : ""}{date(r.lastMessageAt)} · {r.preview}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {composing ? (
          <div className="space-y-3 rounded-[14px] border border-s-line p-5">
            <label className="block text-[13px] text-s-ink-2">{t("supportSubject")}<input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} className={`${input} mt-1.5 h-11`} /></label>
            <label className="block text-[13px] text-s-ink-2">{t("supportBody")}<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} className={`${input} mt-1.5 py-2.5`} /></label>
            <SButton variant="primary" disabled={busy || !subject.trim() || !body.trim()} onClick={() => send({ subject, body })}>{t("supportSend")}</SButton>
          </div>
        ) : open ? (
          <div className="rounded-[14px] border border-s-line p-5">
            <h2 className="font-dish text-[26px] leading-tight">{open.subject}</h2>
            <ul className="mt-4 space-y-3">
              {open.messages.map((m) => (
                <li key={m.id} className={`max-w-[85%] rounded-[14px] px-4 py-3 text-[15px] ${m.sender === "OWNER" ? "ms-auto bg-s-accent-soft" : "bg-s-surface"}`}>
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-[11px] text-s-ink-3">{m.sender === "OWNER" ? t("supportYou") : t("supportTeam")} · {date(m.createdAt)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} placeholder={t("supportReplyPh")} className={`${input} min-h-12 flex-1 py-2.5`} />
              <SButton variant="primary" disabled={busy || !body.trim()} onClick={() => send({ threadId: open.id, body })}>{t("supportSend")}</SButton>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
