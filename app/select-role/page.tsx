"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AuthFrame from "@/components/site/AuthFrame";
import ResetFlow from "@/components/site/ResetFlow";
import { Icon, SButton } from "@/components/staff/ui";
import { useAuthT, type AuthKey } from "@/lib/site/auth-i18n";
import { ROOT_HOST, subdomainsEnabled } from "@/lib/hosts";

type Role = "ADMIN" | "KITCHEN" | "WAITER" | "CASHIER";
const ROLES: { role: Role; icon: string; title: AuthKey; desc: AuthKey; secret: AuthKey }[] = [
  { role: "ADMIN", icon: "space_dashboard", title: "manage", desc: "manageDesc", secret: "adminPassword" },
  { role: "KITCHEN", icon: "skillet", title: "kitchen", desc: "kitchenDesc", secret: "staffCode" },
  { role: "WAITER", icon: "room_service", title: "floor", desc: "floorDesc", secret: "staffCode" },
  { role: "CASHIER", icon: "point_of_sale", title: "cashier", desc: "cashierDesc", secret: "staffCode" },
];

export default function SelectRolePage() {
  const router = useRouter();
  const { t } = useAuthT();
  const [session, setSession] = useState<{ name: string; restaurantSlug: string | null } | null>(null);
  const [picked, setPicked] = useState<Role | null>(null);
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [account, setAccount] = useState<{ id: string; name: string } | null>(null);
  const [adminReset, setAdminReset] = useState(false); // forgot the management password: e-mailed code flow
  const [credentials, setCredentials] = useState<{ kitchenCode: string; cashierCode: string; managementPassword: string } | null>(null);
  const [copied, setCopied] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d.session) return router.replace("/login");
        setSession({ name: d.session.name, restaurantSlug: d.session.restaurantSlug });
      })
      .catch(() => router.replace("/login"));
    try {
      const stored = sessionStorage.getItem("naklo_signup_credentials");
      if (stored) setCredentials(JSON.parse(stored));
    } catch { }
  }, [router]);

  const copyCredential = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1800);
    } catch { }
  };

  const finishCredentialReveal = () => {
    try {
      sessionStorage.removeItem("naklo_signup_credentials");
    } catch { }
    setCredentials(null);
  };

  useEffect(() => {
    if (picked) input.current?.focus();
  }, [picked]);

  const choose = async (role: Role, value?: string, staffId?: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/select-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(role === "ADMIN" ? { role, adminPassword: value } : { role, staffCode: value, staffId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return router.push(data.redirect || "/dashboard");
      if (res.status === 429) setError(t("tooMany"));
      else if (data.codeRequired || data.passwordRequired) setPicked(role);
      else if (res.status === 403) setError(role === "ADMIN" ? t("wrongPassword") : t("wrongCode"));
      else setError(data.error || t("wrongCode"));
      if (res.status !== 400) setSecret("");
      setPicked(role);
    } catch {
      setError(t("wrongCode"));
    } finally {
      setBusy(false);
    }
  };

  const start = async (role: Role) => {
    setSecret("");
    setError("");
    setAccount(null);
    if (role === "ADMIN") return setPicked(role);
    if (role === "WAITER" || role === "CASHIER") {
      // personal accounts: pick your name first (a cashier always has one)
      setBusy(true);
      const d = await fetch(`/api/auth/waiters?role=${role}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ accounts: [] }));
      setBusy(false);
      if (d.accounts?.length) {
        setAccounts(d.accounts);
        return setPicked(role);
      }
      if (role === "WAITER") return setError(t("noWaiter"));
      if (role === "CASHIER") {
        if (d.shared) return setPicked("CASHIER"); // the shared till code
        return setError(t("noCashier"));
      }
    }
    // Kitchen/floor may have no code configured: try without one first
    choose(role);
  };

  const accountMode = (picked === "WAITER" || picked === "CASHIER") && accounts.length > 0;

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => { });
    router.replace("/login");
  };

  const current = ROLES.find((r) => r.role === picked);

  return (
    <AuthFrame image={false} wide>
      <div className="text-center">
        <h1 className="font-dish text-[44px] leading-none sm:text-[52px]">{t("chooseStation")}</h1>
        <p className="mt-3 text-[15px] text-s-ink-2">{session ? t("chooseSub", { name: session.name }) : "…"}</p>
      </div>
      {error && !picked && (
        <p role="alert" className="mt-4 flex items-center justify-center gap-2 text-[14px] text-s-danger">
          <Icon name="error" size={18} />
          {error}
        </p>
      )}

      {adminReset ? (
        <div className="mx-auto mt-8 max-w-[28rem]">
          <ResetFlow mode="admin" onBack={() => setAdminReset(false)} />
        </div>
      ) : credentials ? (
        <section
          className="g-rise mx-auto mt-8 w-full rounded-[20px] border border-s-accent/30 bg-s-raised p-6 sm:p-8"
          aria-labelledby="signup-credentials-title"
        >
          <p id="signup-credentials-title" className="font-dish text-[30px] leading-tight">{t("credentialsTitle")}</p>
          <p className="mt-2 text-[14px] leading-relaxed text-s-ink-3">{t("credentialsHint")}</p>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([
              ["kitchenCode", t("kitchenCodeL"), credentials.kitchenCode],
              ["cashierCode", t("cashierCodeL"), credentials.cashierCode],
              ["managementPassword", t("ownerPwL"), credentials.managementPassword],
            ] as const).map(([key, label, value]) => {
              const isPassword = key === "managementPassword";
              const isCopied = copied === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => copyCredential(value, key)}
                  className={`flex min-h-[76px] w-full min-w-0 items-center justify-between gap-3 rounded-[12px] border px-4 py-3 text-start transition-colors hover:border-s-accent ${isPassword ? "sm:col-span-2" : ""
                    } ${isCopied ? "border-s-accent bg-s-accent-soft/40" : "border-s-line bg-s-surface"
                    }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] text-s-ink-3">{label}</span>
                    <span
                      dir="ltr"
                      className={`mt-1 block break-all font-mono font-semibold text-s-ink rtl:text-end ${isPassword ? "text-[16px] tracking-[0.04em]" : "text-[15px] tracking-[0.1em]"
                        }`}
                    >
                      {value}
                    </span>
                  </span>
                  <Icon name={isCopied ? "check" : "content_copy"} size={18} className="shrink-0 text-s-accent" />
                </button>
              );
            })}
          </div>
          <SButton type="button" variant="primary" size="lg" className="mt-6 w-full" onClick={finishCredentialReveal}>
            {t("credentialsContinue")}
          </SButton>
        </section>
      ) : accountMode && !account ? (
        <div className="g-rise mx-auto mt-8 max-w-[36rem]">
          <p className="font-dish text-center text-[28px] leading-none">{t("whoAreYou")}</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {accounts.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    setAccount(a);
                    setSecret("");
                    setError("");
                  }}
                  className="flex w-full items-center gap-3 rounded-[14px] border border-s-line bg-s-surface p-4 text-start transition-colors hover:border-s-line-strong hover:bg-s-raised"
                >
                  <span className="font-dish grid h-11 w-11 shrink-0 place-items-center rounded-full bg-s-accent-soft text-[22px] text-s-accent">{a.name.charAt(0).toUpperCase()}</span>
                  <span className="min-w-0 flex-1 truncate text-[16px]">{a.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-center">
            <SButton onClick={() => { setPicked(null); setAccounts([]); }}>
              {t("cancel")}
            </SButton>
          </div>
        </div>
      ) : !current ? (
        <ul className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {ROLES.map((r) => (
            <li key={r.role} className="min-w-0">
              <button
                type="button"
                onClick={() => start(r.role)}
                disabled={busy || !session}
                className="group flex h-full w-full items-center gap-4 rounded-[16px] border border-s-line bg-s-surface p-5 text-start transition-colors hover:border-s-line-strong hover:bg-s-raised disabled:opacity-60"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-s-accent-soft text-s-accent">
                  <Icon name={r.icon} size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-dish block text-[26px] leading-tight">{t(r.title)}</span>
                  <span className="mt-0.5 block text-[13px] text-s-ink-3">{t(r.desc)}</span>
                </span>
                <Icon name="arrow_forward" size={20} className="shrink-0 text-s-ink-3 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
              </button>
            </li>
          ))}
          {session?.restaurantSlug && (
            <li className="min-w-0 sm:col-span-2">
              <a
                href={`/Rpublicsharelink/${session.restaurantSlug}`}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center gap-4 rounded-[16px] border border-dashed border-s-line px-5 py-4 text-start transition-colors hover:bg-s-hover"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-s-line text-s-ink-2">
                  <Icon name="visibility" size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-dish block text-[23px] leading-tight">{t("preview")}</span>
                  <span className="block text-[13px] text-s-ink-3">{t("previewDesc")}</span>
                  {subdomainsEnabled && (
                    <span dir="ltr" translate="no" className="mt-1 inline-block font-mono text-[12px] text-s-accent">
                      {session.restaurantSlug}.{ROOT_HOST}
                    </span>
                  )}
                </span>
                <Icon name="open_in_new" size={18} className="shrink-0 text-s-ink-3" />
              </a>
            </li>
          )}
        </ul>
      ) : (
        <form
          className="g-rise mx-auto mt-8 max-w-[28rem] rounded-[16px] border border-s-line bg-s-surface p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (secret) choose(current.role, secret, account?.id);
          }}
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-s-accent-soft text-s-accent">
              <Icon name={current.icon} size={20} />
            </span>
            <p className="font-dish text-[26px] leading-none">{account ? account.name : t(current.title)}</p>
            {account && (
              <button type="button" onClick={() => { setAccount(null); setSecret(""); setError(""); }} className="ms-auto text-[13px] text-s-accent hover:underline">
                {t("switchAccount")}
              </button>
            )}
          </div>
          <label className="mt-5 flex flex-col gap-1.5 text-[13px] text-s-ink-2">
            {account ? t("personalCode") : t(current.secret)}
            <input
              ref={input}
              name={current.role === "ADMIN" ? "password" : "access-code"}
              type={current.role === "ADMIN" ? "password" : "text"}
              autoComplete={current.role === "ADMIN" ? "current-password" : "one-time-code"}
              autoCapitalize={current.role === "ADMIN" ? undefined : "characters"}
              spellCheck={false}
              value={secret}
              onChange={(e) => setSecret(current.role === "ADMIN" ? e.target.value : e.target.value.toUpperCase())}
              aria-invalid={!!error}
              aria-describedby={error ? "role-error" : undefined}
              className={`h-12 rounded-[10px] border border-s-line bg-s-bg px-3.5 text-[16px] focus:border-s-accent focus:outline-none aria-[invalid=true]:border-s-danger ${current.role === "ADMIN" ? "" : "tabular tracking-[0.2em]"}`}
            />
          </label>
          {current.role === "ADMIN" && <p className="mt-2 text-[12px] leading-relaxed text-s-ink-3">{t("adminHint")}</p>}
          {current.role === "ADMIN" && (
            <button type="button" onClick={() => setAdminReset(true)} className="mt-3 text-[13px] text-s-accent underline underline-offset-2">
              {t("forgotAdmin")}
            </button>
          )}
          {error && (
            <p id="role-error" role="alert" className="mt-3 flex items-center gap-2 text-[14px] text-s-danger">
              <Icon name="error" size={18} />
              {error}
            </p>
          )}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <SButton
              onClick={() => {
                setPicked(null);
                setError("");
              }}
            >
              {t("cancel")}
            </SButton>
            <SButton type="submit" variant="primary" disabled={busy || !secret}>
              {busy ? <Icon name="progress_activity" size={18} className="animate-spin" /> : t("continue")}
            </SButton>
          </div>
        </form>
      )}

      <div className="mt-8 flex justify-center">
        <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 text-[13px] text-s-ink-3 hover:text-s-ink">
          <Icon name="logout" size={16} />
          {t("logout")}
        </button>
      </div>
    </AuthFrame>
  );
}
