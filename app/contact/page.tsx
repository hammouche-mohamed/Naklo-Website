"use client";

import { useState } from "react";
import AuthFrame from "@/components/site/AuthFrame";
import { Icon, SButton } from "@/components/staff/ui";
import { useAuthT } from "@/lib/site/auth-i18n";
import { NAKLO, telHref } from "@/lib/brand";
import Kw from "@/components/shared/Kw";

const field =
  "h-12 w-full rounded-[10px] border border-s-line bg-s-surface px-3.5 text-[16px] text-s-ink placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none aria-[invalid=true]:border-s-danger";

/** Demo / access request. No backend lead store yet: composes an e-mail to Naklo. */
export default function ContactPage() {
  const { t } = useAuthT();
  const [f, setF] = useState({ restaurant: "", name: "", phone: "", city: "", message: "" });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState("");

  const missing = !f.restaurant.trim() || !f.name.trim() || !f.phone.trim();
  const send = async () => {
    setTouched(true);
    setSendError("");
    setSent(false);
    if (missing) {
      const first = !f.restaurant.trim() ? "restaurant" : !f.name.trim() ? "name" : "phone";
      document.getElementById(`c-${first}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.sent) {
        setSendError(typeof data.error === "string" ? data.error : t("sendFailed"));
        return;
      }
      setSent(true);
      setF({ restaurant: "", name: "", phone: "", city: "", message: "" });
      setTouched(false);
    } catch {
      setSendError(t("sendFailed"));
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const err = (v: string) => touched && !v.trim();

  return (
    <AuthFrame>
      <h1 className="font-dish text-[44px] leading-[1.02] text-balance"><Kw text={t("contactTitle")} /></h1>
      <p className="mt-3 text-[15px] text-s-ink-2">{t("contactSub")}</p>

      <form
        className="mt-8 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        noValidate
      >
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2 sm:col-span-2">
          {t("restaurantName")}
          <input id="c-restaurant" name="organization" autoComplete="organization" value={f.restaurant} onChange={set("restaurant")} aria-invalid={err(f.restaurant)} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("yourName")}
          <input id="c-name" name="name" autoComplete="name" value={f.name} onChange={set("name")} aria-invalid={err(f.name)} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("phone")}
          <input id="c-phone" name="tel" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} aria-invalid={err(f.phone)} placeholder="0550 12 34 56…" className={`${field} tabular`} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2 sm:col-span-2">
          {t("city")}
          <input name="address-level2" autoComplete="address-level2" value={f.city} onChange={set("city")} placeholder="Alger, Oran…" className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2 sm:col-span-2">
          {t("message")}
          <textarea
            name="message"
            rows={3}
            value={f.message}
            onChange={set("message")}
            placeholder={t("messagePh")}
            className="resize-none rounded-[10px] border border-s-line bg-s-surface px-3.5 py-3 text-[16px] placeholder:text-s-ink-3 focus:border-s-accent focus:outline-none"
          />
        </label>
        {touched && missing && (
          <p role="alert" className="text-[13px] text-s-danger sm:col-span-2">
            {t("required")} : {[!f.restaurant.trim() && t("restaurantName"), !f.name.trim() && t("yourName"), !f.phone.trim() && t("phone")].filter(Boolean).join(", ")}
          </p>
        )}
        {sent && (
          <p role="status" className="flex items-center gap-2 rounded-[10px] border border-s-free/40 bg-s-free-soft px-3 py-2.5 text-[13px] text-s-ink sm:col-span-2">
            <Icon name="check_circle" size={18} className="text-s-free" />
            {t("sendSent")}
          </p>
        )}
        {sendError && (
          <p role="alert" className="flex items-center gap-2 rounded-[10px] border border-s-danger/40 bg-s-danger-soft px-3 py-2.5 text-[13px] text-s-danger sm:col-span-2">
            <Icon name="error" size={18} />
            {sendError}
          </p>
        )}
        <SButton type="submit" variant="primary" size="lg" className="w-full sm:col-span-2" disabled={busy}>
          {busy ? <Icon name="progress_activity" size={18} className="animate-spin" /> : <Icon name="mail" size={18} />}
          {busy ? t("sendSending") : t("sendEmail")}
        </SButton>
      </form>

      <div className="mt-10 border-t border-s-line pt-6">
        <p className="s-label text-s-ink-3">{t("orReach")}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
          <a href={telHref(NAKLO.phone)} className="tabular inline-flex items-center gap-1.5 hover:text-s-accent">
            <Icon name="call" size={16} /> {NAKLO.phone}
          </a>
          <a href={`mailto:${NAKLO.email}`} translate="no" className="inline-flex items-center gap-1.5 hover:text-s-accent">
            <Icon name="mail" size={16} /> {NAKLO.email}
          </a>
        </div>
      </div>
    </AuthFrame>
  );
}
