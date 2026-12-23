"use client";

import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/admin/AdminShell";
import { SButton, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useStaffT } from "@/lib/staff/i18n";

const TXT = {
  fr: {
    title: "Adresse de votre restaurant",
    hint: "Les clients ouvrent votre menu avec cette adresse (liens, Instagram, Google Maps). Choisissez un nom court et facile à retenir.",
    rules: "3 à 30 caractères : lettres minuscules, chiffres et tirets.",
    ok: "Disponible", same: "C'est votre adresse actuelle", format: "Format invalide : 3 à 30 caractères, lettres minuscules, chiffres et tirets au milieu", reserved: "Ce nom est réservé", taken: "Ce nom est déjà pris",
    once: "Vous pouvez garder votre adresse actuelle ou en choisir une autre une seule fois, gratuitement. Ensuite, tout changement passe par une demande.",
    save: "Choisir cette adresse", keep: "Garder cette adresse", cfKeepTitle: "Garder cette adresse ?", cfKeepBody: "Votre adresse actuelle deviendra définitive. Tout changement ultérieur passera par une demande validée par notre équipe.", cfKeepBtn: "Garder", kept: "Adresse confirmée", currentLabel: "Adresse actuelle", cfTitle: "Choisir cette adresse ?", cfBody: "C'est votre choix gratuit : après cela, un changement devra être demandé et validé par notre équipe. Vos QR codes et cartes NFC ne changent pas.", cfBtn: "Choisir", done: "Adresse enregistrée",
    locked: "Votre adresse est définitive. Pour la changer, envoyez-nous une demande avec la raison : notre équipe la valide. Vos QR codes et cartes NFC continuent de fonctionner.",
    reqTitle: "Demander un changement", newName: "Nouvelle adresse souhaitée", why: "Pourquoi voulez-vous la changer ?", send: "Envoyer la demande",
    cfReqTitle: "Envoyer cette demande ?", cfReqBody: "Notre équipe l'examine et vous répond ici. L'ancienne adresse continuera de rediriger.", cfReqBtn: "Envoyer", sent: "Demande envoyée",
    pending: "Demande en attente", cancel: "Annuler la demande", cfCancel: "Annuler votre demande ?", cfCancelBtn: "Annuler la demande", canceled: "Demande annulée",
    approved: "Dernière demande acceptée", rejected: "Dernière demande refusée", reasonShort: "Quelques mots suffisent",
    contact: "Ce nom ne peut pas être pris. Quelqu'un d'autre l'a peut-être pris avant vous : contactez-nous et nous vérifions.", contactBtn: "Nous contacter",
    appealBtn: "Déposer une réclamation",
    appealIntro: "Vous êtes le vrai propriétaire de ce nom ? Expliquez-nous (ville, téléphone, lien Instagram / Google Maps ou registre de commerce) pour que notre équipe vérifie.",
    appealPlaceholder: "Ex. : Mon restaurant existe depuis 2019 à Alger, Instagram @..., téléphone...",
    appealSend: "Envoyer la réclamation",
    appealSent: "Réclamation envoyée. Notre équipe vérifie et vous répondra dans Support.",
    appealView: "Voir mes messages",
    appealCancel: "Annuler",
    appealMin: "Ajoutez quelques détails (au moins 10 caractères).",
    appealSubject: "Réclamation d'adresse",
    releaseAt: "Votre essai est terminé. Vous gardez cette adresse jusqu'au {d}. Après cette date elle ne sera plus à vous : abonnez-vous avant.", released: "Votre ancienne adresse a été libérée. Dès que vous vous abonnez, vous pourrez en choisir une nouvelle ici.",
  },
  en: {
    title: "Your restaurant address",
    hint: "Guests open your menu with this address (links, Instagram, Google Maps). Pick a short name that is easy to remember.",
    rules: "3 to 30 characters: lowercase letters, digits and hyphens.",
    ok: "Available", same: "This is your current address", format: "Invalid format: 3 to 30 characters, lowercase letters, digits and hyphens inside", reserved: "This name is reserved", taken: "This name is already taken",
    once: "You can keep your current address or pick another one once, for free. After that, any change goes through a request.",
    save: "Choose this address", keep: "Keep this address", cfKeepTitle: "Keep this address?", cfKeepBody: "Your current address will become permanent. Any later change will go through a request reviewed by our team.", cfKeepBtn: "Keep", kept: "Address confirmed", currentLabel: "Current address", cfTitle: "Choose this address?", cfBody: "This is your free choice: after it, a change must be requested and approved by our team. Your QR codes and NFC cards do not change.", cfBtn: "Choose", done: "Address saved",
    locked: "Your address is final. To change it, send us a request with the reason and our team reviews it. Your QR codes and NFC cards keep working.",
    reqTitle: "Request a change", newName: "New address you want", why: "Why do you want to change it?", send: "Send the request",
    cfReqTitle: "Send this request?", cfReqBody: "Our team reviews it and answers you here. The old address keeps redirecting.", cfReqBtn: "Send", sent: "Request sent",
    pending: "Request waiting", cancel: "Cancel the request", cfCancel: "Cancel your request?", cfCancelBtn: "Cancel the request", canceled: "Request canceled",
    approved: "Last request approved", rejected: "Last request declined", reasonShort: "A few words are enough",
    contact: "This name cannot be taken. Someone else may have taken it before you: contact us and we will check.", contactBtn: "Contact us",
    appealBtn: "Submit an appeal",
    appealIntro: "Are you the real owner of this name? Share details (city, phone, Instagram / Google Maps link, or business registration) so our team can verify.",
    appealPlaceholder: "e.g. Restaurant open since 2019 in Algiers, Instagram @..., phone...",
    appealSend: "Send appeal",
    appealSent: "Appeal submitted. Our team will verify and reply to you in Support.",
    appealView: "View my messages",
    appealCancel: "Cancel",
    appealMin: "Please add a few details (at least 10 characters).",
    appealSubject: "Address appeal",
    releaseAt: "Your trial is over. You keep this address until {d}. After that date it is no longer yours: subscribe before then.", released: "Your old address was released. As soon as you subscribe you can choose a new one here.",
  },
  ar: {
    title: "عنوان مطعمك",
    hint: "يفتح الزبائن قائمتك بهذا العنوان (الروابط، إنستغرام، خرائط جوجل). اختر اسمًا قصيرًا يسهل تذكره.",
    rules: "من 3 إلى 30 حرفًا: أحرف إنجليزية صغيرة وأرقام وشرطات.",
    ok: "متاح", same: "هذا هو عنوانك الحالي", format: "صيغة غير صالحة: من 3 إلى 30 حرفًا، أحرف صغيرة وأرقام وشرطات في الوسط", reserved: "هذا الاسم محجوز", taken: "هذا الاسم مستخدم بالفعل",
    once: "يمكنك الاحتفاظ بعنوانك الحالي أو اختيار عنوان آخر مرة واحدة مجانًا. بعد ذلك يتم أي تغيير عبر طلب.",
    save: "اختيار هذا العنوان", keep: "الاحتفاظ بهذا العنوان", cfKeepTitle: "الاحتفاظ بهذا العنوان؟", cfKeepBody: "سيصبح عنوانك الحالي نهائيًا. أي تغيير لاحق سيكون عبر طلب يراجعه فريقنا.", cfKeepBtn: "احتفاظ", kept: "تم تأكيد العنوان", currentLabel: "العنوان الحالي", cfTitle: "اختيار هذا العنوان؟", cfBody: "هذا اختيارك المجاني: بعده يجب طلب أي تغيير وموافقة فريقنا. رموز QR وبطاقات NFC لا تتغير.", cfBtn: "اختيار", done: "تم حفظ العنوان",
    locked: "عنوانك نهائي. لتغييره أرسل لنا طلبًا مع السبب وسيراجعه فريقنا. رموز QR وبطاقات NFC تواصل العمل.",
    reqTitle: "طلب تغيير", newName: "العنوان الجديد المطلوب", why: "لماذا تريد تغييره؟", send: "إرسال الطلب",
    cfReqTitle: "إرسال هذا الطلب؟", cfReqBody: "يراجعه فريقنا ويجيبك هنا. العنوان القديم يظل يعيد التوجيه.", cfReqBtn: "إرسال", sent: "تم إرسال الطلب",
    pending: "طلب قيد الانتظار", cancel: "إلغاء الطلب", cfCancel: "إلغاء طلبك؟", cfCancelBtn: "إلغاء الطلب", canceled: "تم إلغاء الطلب",
    approved: "آخر طلب: مقبول", rejected: "آخر طلب: مرفوض", reasonShort: "بضع كلمات تكفي",
    contact: "لا يمكن أخذ هذا الاسم. ربما أخذه شخص آخر قبلك: تواصل معنا وسنتحقق.", contactBtn: "تواصل معنا",
    appealBtn: "تقديم اعتراض",
    appealIntro: "هل أنت المالك الحقيقي لهذا الاسم؟ أرسل بعض التفاصيل (المدينة، الهاتف، رابط إنستغرام / خرائط جوجل، أو السجل التجاري) ليتمكن فريقنا من التحقق.",
    appealPlaceholder: "مثال: المطعم مفتوح منذ 2019 في الجزائر العاصمة، إنستغرام @...، الهاتف...",
    appealSend: "إرسال الاعتراض",
    appealSent: "تم إرسال الاعتراض. سيتحقق فريقنا ويرد عليك في صفحة الدعم.",
    appealView: "عرض رسائلي",
    appealCancel: "إلغاء",
    appealMin: "يرجى إضافة بعض التفاصيل (10 أحرف على الأقل).",
    appealSubject: "اعتراض على عنوان",
    releaseAt: "انتهت تجربتك المجانية. تحتفظ بهذا العنوان حتى {d}. بعد هذا التاريخ لن يكون لك: اشترك قبل ذلك.", released: "تم تحرير عنوانك القديم. بمجرد اشتراكك يمكنك اختيار عنوان جديد هنا.",
  },
} as const;

interface Info {
  enabled: boolean;
  root: string;
  slug: string;
  origin: string | null;
  mode: "free" | "locked";
  releaseAt: string | null;
  released: boolean;
  pending: { id: string; newSlug: string; reason: string } | null;
  last: { status: "approved" | "rejected"; newSlug: string; note: string | null } | null;
}
type Check = "" | "ok" | "same" | "format" | "reserved" | "taken";

const input = "h-11 min-w-0 flex-1 rounded-[10px] border border-s-line bg-s-bg px-3 text-[15px] text-s-ink focus:border-s-accent focus:outline-none";

/** Settings card: the restaurant's address (slug.naklo.dz). One free choice; later changes are requests the platform approves. */
export default function AddressCard() {
  const { lang } = useStaffT();
  const t = TXT[(["fr", "en", "ar"].includes(lang) ? lang : "fr") as "fr" | "en" | "ar"];
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [info, setInfo] = useState<Info | null>(null);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [state, setState] = useState<Check>("");
  const [busy, setBusy] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealDetails, setAppealDetails] = useState("");
  const [appealSentFor, setAppealSentFor] = useState("");
  const seq = useRef(0);

  const load = () =>
    fetch("/api/admin/subdomain")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Info | null) => d && setInfo(d))
      .catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const canType = info?.mode === "free" || (info?.mode === "locked" && !info.pending);
  // live availability check, a moment after the owner stops typing
  useEffect(() => {
    if (!canType) return;
    const v = name.trim().toLowerCase();
    if (!v) return void setState("");
    const n = ++seq.current;
    const timer = setTimeout(() => {
      fetch(`/api/admin/subdomain?check=${encodeURIComponent(v)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => n === seq.current && d && setState(d.result))
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [name, canType]);

  if (!info || !info.enabled) return null; // subdomains are off on this server: nothing to show

  const send = async (body: Record<string, unknown>, ask: { title: string; body: string; confirmLabel: string }, ok: string) => {
    if (!(await confirm(ask))) return;
    setBusy(true);
    const r = await fetch("/api/admin/subdomain", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      toast.show(ok);
      setName("");
      setReason("");
      setState("");
      load();
    } else toast.show(d.error ?? "Error", "error");
  };

  const submitAppeal = async () => {
    const disputed = name.trim().toLowerCase();
    const details = appealDetails.trim();
    if (!info || !disputed || details.length < 10) {
      toast.show(t.appealMin, "error");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: `${t.appealSubject} : ${disputed}.${info.root}`,
          body: `Disputed address: ${disputed}.${info.root}\nCurrent address: ${info.slug}.${info.root}\n\n${details}`,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Error");
      setAppealSentFor(disputed);
      setAppealOpen(false);
      setAppealDetails("");
      toast.show(t.appealSent);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : "Error", "error");
    } finally {
      setBusy(false);
    }
  };

  const disputedName = name.trim().toLowerCase();
  const msg = state === "ok" ? t.ok : state ? t[state] : "";
  const nameRow = (
    <>
      <div className="flex items-center gap-2" dir="ltr">
        <input name="subdomain" value={name} onChange={(e) => { setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); setAppealOpen(false); }} maxLength={30} autoComplete="off" spellCheck={false} placeholder={info.mode === "locked" ? t.newName : info.slug} aria-label={t.newName} className={input} />
        <span className="shrink-0 text-[15px] text-s-ink-3">.{info.root}</span>
      </div>
      <span className={`text-[13px] ${state === "ok" ? "text-s-free" : state ? "text-s-danger" : "text-s-ink-3"}`} role="status">
        {msg || t.rules}
      </span>
      {state === "reserved" && (
        <p className="rounded-[10px] bg-s-raised px-3 py-2 text-[13px] text-s-ink-2">
          {t.contact}{" "}
          <a href="/support" className="font-medium text-s-accent underline">
            {t.contactBtn}
          </a>
        </p>
      )}
      {state === "taken" && (
        <div className="rounded-[12px] border border-s-accent/30 bg-s-raised p-3.5 text-[13px] text-s-ink-2">
          {appealSentFor === disputedName ? (
            <p className="text-s-free">
              {t.appealSent}{" "}
              <a href="/support" className="font-medium text-s-accent underline">
                {t.appealView}
              </a>
            </p>
          ) : !appealOpen ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <p className="min-w-0 flex-1">{t.contact}</p>
              <SButton size="sm" variant="ghost" onClick={() => setAppealOpen(true)}>
                {t.appealBtn}
              </SButton>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <p>{t.appealIntro}</p>
              <textarea
                value={appealDetails}
                onChange={(e) => setAppealDetails(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder={t.appealPlaceholder}
                className="w-full rounded-[10px] border border-s-line bg-s-bg px-3 py-2 text-[14px] text-s-ink focus:border-s-accent focus:outline-none"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <SButton size="sm" onClick={() => setAppealOpen(false)} disabled={busy}>
                  {t.appealCancel}
                </SButton>
                <SButton size="sm" variant="primary" onClick={submitAppeal} disabled={busy || appealDetails.trim().length < 10}>
                  {t.appealSend}
                </SButton>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );

  return (
    <Card title={t.title}>
      <div className="flex flex-col gap-3 p-5 text-[13px] text-s-ink-2">
        <p>{t.hint}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-s-raised px-3.5 py-2.5">
          <span className="text-[12px] text-s-ink-3">{t.currentLabel}</span>
          <a
            href={info.origin ?? `/Rpublicsharelink/${info.slug}`}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            translate="no"
            className="text-[15px] font-medium text-s-ink hover:text-s-accent hover:underline"
          >
            {info.slug}.{info.root}
          </a>
        </div>

        {info.releaseAt && (
          <p className="rounded-[10px] border border-s-accent/40 bg-s-accent-soft px-3 py-2 text-s-ink">{t.releaseAt.replace("{d}", new Date(info.releaseAt).toLocaleDateString(lang === "ar" ? "ar-DZ" : lang === "en" ? "en-GB" : "fr-FR"))}</p>
        )}
        {info.released && <p className="rounded-[10px] border border-s-accent/40 bg-s-accent-soft px-3 py-2 text-s-ink">{t.released}</p>}

        {info.mode === "free" && (
          <>
            <p className="text-s-ink-3">{t.once}</p>
            {nameRow}
            <div className="flex flex-wrap justify-end gap-2">
              {!info.released && (
                <SButton
                  variant="ghost"
                  disabled={busy}
                  onClick={() => send({ action: "keep" }, { title: t.cfKeepTitle, body: t.cfKeepBody, confirmLabel: t.cfKeepBtn }, t.kept)}
                >
                  {t.keep}
                </SButton>
              )}
              <SButton variant="primary" disabled={busy || state !== "ok"} onClick={() => send({ slug: name.trim().toLowerCase() }, { title: t.cfTitle, body: t.cfBody, confirmLabel: t.cfBtn }, t.done)}>
                {t.save}
              </SButton>
            </div>
          </>
        )}

        {info.mode === "locked" && (
          <>
            <p className="text-s-ink-3">{t.locked}</p>
            {info.last && (
              <p className={`text-[13px] ${info.last.status === "approved" ? "text-s-free" : "text-s-danger"}`}>
                {info.last.status === "approved" ? t.approved : t.rejected} : {info.last.newSlug}
                {info.last.note ? `  -  ${info.last.note}` : ""}
              </p>
            )}
            {info.pending ? (
              <div className="rounded-[10px] border border-s-line bg-s-bg p-3">
                <p className="font-medium text-s-ink">
                  {t.pending} : <span dir="ltr">{info.pending.newSlug}.{info.root}</span>
                </p>
                <p className="mt-1 text-s-ink-3">{info.pending.reason}</p>
                <div className="mt-3">
                  <SButton disabled={busy} onClick={() => send({ action: "cancel" }, { title: t.cfCancel, body: "", confirmLabel: t.cfCancelBtn }, t.canceled)}>
                    {t.cancel}
                  </SButton>
                </div>
              </div>
            ) : (
              <>
                <p className="s-label text-s-ink-3">{t.reqTitle}</p>
                {nameRow}
                <label className="flex flex-col gap-1.5">
                  {t.why}
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} placeholder={t.reasonShort} className="w-full rounded-[10px] border border-s-line bg-s-bg px-3 py-2 text-[15px] text-s-ink focus:border-s-accent focus:outline-none" />
                </label>
                <div className="flex justify-end">
                  <SButton variant="primary" disabled={busy || state !== "ok" || reason.trim().length < 5} onClick={() => send({ slug: name.trim().toLowerCase(), reason: reason.trim() }, { title: t.cfReqTitle, body: t.cfReqBody, confirmLabel: t.cfReqBtn }, t.sent)}>
                    {t.send}
                  </SButton>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
