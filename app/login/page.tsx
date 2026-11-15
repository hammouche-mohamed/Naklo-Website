"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthFrame from "@/components/site/AuthFrame";
import { Icon, SButton } from "@/components/staff/ui";
import { useAuthT } from "@/lib/site/auth-i18n";
import { formatWait } from "@/lib/errorCodes";
import { NAKLO, telHref } from "@/lib/brand";

const field =
  "h-12 w-full rounded-[10px] border border-s-line bg-s-surface px-3.5 text-[16px] text-s-ink placeholder:text-s-ink-3 transition-colors focus:border-s-accent focus:outline-none aria-[invalid=true]:border-s-danger";

export default function LoginPage() {
  const router = useRouter();
  const { t, lang } = useAuthT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [help, setHelp] = useState(false);
  const [locked, setLocked] = useState<"EXPIRED" | "PAUSED" | null>(null);
  // too many wrong passwords: the wait (seconds) counts down on screen and the button stays off until it ends
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => clearInterval(id);
  }, [wait > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wait > 0) return;
    if (!email.trim() || !password) {
      setError(t("fillAll"));
      (document.getElementById(email.trim() ? "password" : "email") as HTMLInputElement | null)?.focus();
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429 && typeof data.retryAfterSeconds === "number") {
          setWait(data.retryAfterSeconds);
          setError("");
        } else {
          setError(res.status === 429 ? t("tooMany") : data.error || t("failed"));
        }
        setBusy(false);
        return;
      }
      if (data.locked) {
        // not paid (after the 5 days) or paused: tell them clearly instead of dropping them on a page
        setLocked(data.locked);
        setBusy(false);
        return;
      }
      router.push(data.redirect || "/select-role");
    } catch {
      setError(t("failed"));
      setBusy(false);
    }
  };

  if (locked) {
    return (
      <AuthFrame>
        <div role="alert" className="rounded-[16px] border border-s-danger/40 bg-s-danger-soft p-6">
          <Icon name={locked === "PAUSED" ? "pause_circle" : "lock"} size={32} className="text-s-danger" />
          <h1 className="font-dish mt-4 text-[34px] leading-tight">{t(locked === "PAUSED" ? "lockedPausedTitle" : "lockedExpiredTitle")}</h1>
          <p className="mt-2 text-[15px] text-s-ink-2">{t(locked === "PAUSED" ? "lockedPausedBody" : "lockedExpiredBody")}</p>
          <SButton variant="primary" size="lg" className="mt-6 w-full" onClick={() => router.push("/subscription")}>
            {t(locked === "PAUSED" ? "lockedPausedGo" : "lockedExpiredGo")}
          </SButton>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <h1 className="font-dish text-[48px] leading-none">{t("welcome")}</h1>
      <p className="mt-3 text-[15px] text-s-ink-2">{t("signInSub")}</p>

      <form onSubmit={submit} className="mt-10 flex flex-col gap-5" noValidate>
        <label className="flex flex-col gap-1.5 text-[13px] text-s-ink-2">
          {t("email")}
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="vous@restaurant.dz…"
            aria-invalid={!!error && !email.trim()}
            className={field}
          />
        </label>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[13px]">
            <label htmlFor="password" className="text-s-ink-2">
              {t("password")}
            </label>
            <button type="button" onClick={() => setHelp((h) => !h)} className="text-s-accent hover:underline" aria-expanded={help}>
              {t("forgot")}
            </button>
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error && !password}
              aria-describedby={error ? "login-error" : undefined}
              className={`${field} pe-20`}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute end-2 top-1/2 h-8 -translate-y-1/2 rounded-[8px] px-2.5 text-[13px] text-s-ink-2 hover:bg-s-hover"
            >
              {show ? t("hide") : t("show")}
            </button>
          </div>
        </div>

        {help && (
          <div className="g-rise rounded-[12px] border border-s-line bg-s-surface p-4 text-[14px]">
            <p className="text-s-ink-2">{t("forgotBody")}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              <a href={`mailto:${NAKLO.email}`} className="inline-flex items-center gap-1.5 text-s-accent hover:underline" translate="no">
                <Icon name="mail" size={16} /> {NAKLO.email}
              </a>
              <a href={telHref(NAKLO.phone)} className="tabular inline-flex items-center gap-1.5 text-s-accent hover:underline">
                <Icon name="call" size={16} /> {NAKLO.phone}
              </a>
            </div>
          </div>
        )}

        {error && (
          <p id="login-error" role="alert" className="flex items-center gap-2 text-[14px] text-s-danger">
            <Icon name="error" size={18} />
            {error}
          </p>
        )}

        {wait > 0 && (
          <p role="alert" className="flex items-center gap-2 text-[14px] text-s-danger">
            <Icon name="timer" size={18} />
            <span className="tabular">{t("tooManyWait", { time: formatWait(wait, lang) })}</span>
          </p>
        )}
        <SButton type="submit" variant="primary" size="lg" disabled={busy || wait > 0} className="mt-2 w-full">
          {busy ? (
            <>
              <Icon name="progress_activity" size={18} className="animate-spin" />
              {t("signingIn")}
            </>
          ) : (
            t("signIn")
          )}
        </SButton>
      </form>

      <p className="mt-10 text-[14px] text-s-ink-3">
        {t("noAccount")}{" "}
        <Link href="/signup" className="text-s-accent underline underline-offset-2">
          {t("requestAccess")}
        </Link>
      </p>
    </AuthFrame>
  );
}
