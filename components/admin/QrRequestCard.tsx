"use client";

import { useState } from "react";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const TXT = {
  fr: {
    h: "Vos QR codes : les règles",
    rules: [
      "Vos QR codes et cartes NFC sont définitifs. Imprimez-les autant que vous voulez, mais vous ne pouvez pas les modifier.",
      "Perdu, abîmé ou utilisé à tort ? Faites-nous une demande ci-dessous : nous remplaçons le code et l'ancien cesse de fonctionner immédiatement. Vous n'avez qu'à imprimer le nouveau.",
      "Une nouvelle table a tout de suite un lien qui fonctionne. Le kit (carte NFC + support QR) est un achat unique : contactez-nous pour le commander.",
      "Ne publiez pas vos QR codes en ligne : toute personne qui a le lien peut commander pour cette table.",
    ],
    btn: "Demander un changement de QR code", tables: "Quelles tables ? (ex. 4 et 7)", why: "Pourquoi ?", send: "Envoyer la demande", cancel: "Fermer",
    cfT: "Envoyer cette demande ?", cfB: "Notre équipe vous recontacte. Le QR code actuel continue de fonctionner jusqu'au remplacement.", cfBtn: "Envoyer", sent: "Demande envoyée",
  },
  en: {
    h: "Your QR codes: the rules",
    rules: [
      "Your QR codes and NFC cards are permanent. Print them as often as you like, but you cannot change them.",
      "Lost, damaged or misused? Send us a request below: we replace the code and the old one stops working immediately. You only print the new one.",
      "A new table has a working link right away. The kit (NFC card + QR stand) is a one-time purchase: contact us to order it.",
      "Do not post your QR codes online: anyone with the link can order for that table.",
    ],
    btn: "Request a QR code change", tables: "Which tables? (e.g. 4 and 7)", why: "Why?", send: "Send the request", cancel: "Close",
    cfT: "Send this request?", cfB: "Our team will contact you. The current QR code keeps working until it is replaced.", cfBtn: "Send", sent: "Request sent",
  },
  ar: {
    h: "رموز QR الخاصة بك: القواعد",
    rules: [
      "رموز QR وبطاقات NFC ثابتة. اطبعها كما تشاء لكن لا يمكنك تغييرها.",
      "ضاع الرمز أو تلف أو أسيء استعماله؟ أرسل لنا طلبًا أدناه: نستبدل الرمز ويتوقف القديم عن العمل فورًا. عليك فقط طباعة الجديد.",
      "الطاولة الجديدة لها رابط يعمل فورًا. الطقم (بطاقة NFC + حامل QR) شراء لمرة واحدة: تواصل معنا لطلبه.",
      "لا تنشر رموز QR على الإنترنت: أي شخص لديه الرابط يمكنه الطلب لهذه الطاولة.",
    ],
    btn: "طلب تغيير رمز QR", tables: "أي الطاولات؟ (مثال: 4 و 7)", why: "لماذا؟", send: "إرسال الطلب", cancel: "إغلاق",
    cfT: "إرسال هذا الطلب؟", cfB: "سيتواصل معك فريقنا. يظل الرمز الحالي يعمل إلى حين استبداله.", cfBtn: "إرسال", sent: "تم إرسال الطلب",
  },
} as const;

/** The rules for the owner, and how to ask for a new QR code (the owner cannot change one). */
export default function QrRequestCard() {
  const { lang } = useStaffT();
  const t = TXT[(["fr", "en", "ar"].includes(lang) ? lang : "fr") as "fr" | "en" | "ar"];
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [tables, setTables] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const field = "w-full rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

  const send = async () => {
    if (!(await confirm({ title: t.cfT, body: t.cfB, confirmLabel: t.cfBtn }))) return;
    setBusy(true);
    const r = await fetch("/api/admin/tables/qr-request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tables, reason }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      toast.show(t.sent);
      setOpen(false);
      setTables("");
      setReason("");
    } else toast.show(d.error ?? "Error", "error");
  };

  return (
    <div className="mb-5 rounded-[14px] border border-s-line bg-s-surface p-4 text-[13px] text-s-ink-2">
      <p className="font-medium text-s-ink">{t.h}</p>
      <ul className="mt-2 list-disc space-y-1.5 ps-5 leading-relaxed">
        {t.rules.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
      {!open ? (
        <div className="mt-3">
          <SButton onClick={() => setOpen(true)}>{t.btn}</SButton>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5">
          <input value={tables} onChange={(e) => setTables(e.target.value)} maxLength={120} placeholder={t.tables} aria-label={t.tables} className={`${field} h-11`} />
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={2} placeholder={t.why} aria-label={t.why} className={`${field} py-2`} />
          <div className="flex flex-wrap gap-2">
            <SButton variant="primary" disabled={busy || reason.trim().length < 5} onClick={send}>
              {t.send}
            </SButton>
            <SButton disabled={busy} onClick={() => setOpen(false)}>
              {t.cancel}
            </SButton>
          </div>
        </div>
      )}
    </div>
  );
}
