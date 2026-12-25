"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/AdminShell";
import { Empty, Icon, SButton, Tabs, useStaffToast } from "@/components/staff/ui";
import { useConfirm } from "@/lib/confirm";
import { useAdminT, type AdminKey } from "@/lib/admin/i18n";

interface Row {
  id: string;
  kind: string;
  role: string | null;
  actorName: string | null;
  email: string | null;
  ip: string | null;
  device: string | null;
  detail: string | null;
  createdAt: string;
}
interface Person {
  role: string | null;
  actorName: string | null;
  ip: string | null;
  device: string | null;
  createdAt: string;
}
interface Dev {
  id: string;
  role: string | null;
  name: string | null;
  ip: string | null;
  device: string | null;
  createdAt: string;
  lastSeenAt: string;
}
type Result = "all" | "ok" | "failed";

const EV: Record<string, { key: AdminKey; icon: string; bad?: boolean }> = {
  login: { key: "evLogin", icon: "login" },
  login_failed: { key: "evLoginFailed", icon: "gpp_bad", bad: true },
  role: { key: "evRole", icon: "key" },
  role_failed: { key: "evRoleFailed", icon: "gpp_bad", bad: true },
  logout: { key: "evLogout", icon: "logout" },
  locked: { key: "evLocked", icon: "block", bad: true },
};
const ROLE_KEY: Record<string, AdminKey> = { OWNER: "roleOwnerS", WAITER: "roleWaiterS", CASHIER: "roleCashierS", KITCHEN: "roleKitchenS" };
const PAGE = 15;

/** Who signs in to this restaurant (owner, kitchen, each waiter), and every failed attempt. Read-only. */
export default function LoginsPage() {
  const { t, date, time, lang } = useAdminT();
  const [result, setResult] = useState<Result>("all");
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [qNow, setQNow] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [failed24h, setFailed24h] = useState(0);
  const [people, setPeople] = useState<Person[]>([]);
  const toast = useStaffToast();
  const confirm = useConfirm();
  const [devices, setDevices] = useState<Dev[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  const loadDevices = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/sessions", { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      setDevices(d.sessions);
      setCurrent(d.current);
    } catch {}
  }, []);
  useEffect(() => {
    loadDevices();
    const poll = () => document.visibilityState === "visible" && loadDevices();
    const id = setInterval(poll, 60_000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [loadDevices]);

  const signOut = async (d: Dev | null) => {
    const label = d ? d.name || (d.role && ROLE_KEY[d.role] ? t(ROLE_KEY[d.role]) : " - ") : "";
    const ok = d
      ? await confirm({ title: t("deviceSignOutTitle"), body: t("deviceSignOutBody", { name: label }), confirmLabel: t("deviceSignOut"), danger: true })
      : await confirm({ title: t("deviceSignOutAllTitle"), body: t("deviceSignOutAllBody"), confirmLabel: t("deviceSignOutAll"), danger: true });
    if (!ok) return;
    const r = await fetch("/api/admin/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d ? { id: d.id } : { all: true }) });
    if (r.ok) {
      toast.show(t("deviceDone"));
      if ((await r.json()).self) window.location.href = "/login";
      else loadDevices();
    } else toast.show(t("failed"), "error");
  };

  useEffect(() => {
    const id = setTimeout(() => setQNow(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  const query = useCallback(
    (skip: number) => {
      const p = new URLSearchParams({ take: String(PAGE), skip: String(skip) });
      if (result !== "all") p.set("result", result);
      if (role) p.set("role", role);
      if (qNow) p.set("q", qNow);
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      return `/api/admin/access?${p}`;
    },
    [result, role, qNow, from, to]
  );

  useEffect(() => {
    setPage(0);
  }, [result, role, qNow, from, to]);

  useEffect(() => {
    let live = true;
    setRows(null);
    fetch(query(page * PAGE), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { rows: [], total: 0, people: [], failed24h: 0 }))
      .then((d) => {
        if (!live) return;
        setRows(d.rows);
        setTotal(d.total);
        setFailed24h(d.failed24h);
        setPeople(d.people);
      })
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
  }, [query, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE));
  const filtered = result !== "all" || role || q || from || to;
  const reset = () => {
    setResult("all");
    setRole("");
    setQ("");
    setFrom("");
    setTo("");
  };
  const field = "h-11 rounded-[10px] border border-s-line bg-s-bg px-3 text-[14px] focus:border-s-accent focus:outline-none";

  return (
    <div className="mx-auto max-w-[64rem]">
      <PageHeader title={t("loginsNav")} sub={t("loginsSub")} />

      <section className="mb-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="s-label text-s-ink-3">{t("devicesTitle")}</h2>
            <p className="mt-1 max-w-[60ch] text-[13px] text-s-ink-3">{t("devicesSub")}</p>
          </div>
          {devices.filter((d) => d.id !== current).length > 0 && (
            <SButton size="sm" onClick={() => signOut(null)}>
              <Icon name="logout" size={16} />
              {t("deviceSignOutAll")}
            </SButton>
          )}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {devices.map((d) => (
            <li key={d.id} className="flex items-start gap-3 rounded-[14px] border border-s-line bg-s-surface p-4">
              <Icon name="devices" size={22} className="mt-0.5 shrink-0 text-s-ink-3" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">
                  {d.name || " - "}
                  {d.id === current && <span className="ms-2 rounded-full bg-s-accent-soft px-2 py-0.5 text-[11px] font-medium text-s-accent">{t("deviceThis")}</span>}
                </p>
                <p className="text-[12px] text-s-accent">{d.role && ROLE_KEY[d.role] ? t(ROLE_KEY[d.role]) : d.role}</p>
                <p className="mt-1.5 truncate text-[12px] text-s-ink-3">
                  {d.device || " - "} · <span className="tabular" dir="ltr">{d.ip || " - "}</span>
                </p>
                <p className="text-[12px] text-s-ink-3">
                  {t("deviceSince")} {date(d.createdAt, { day: "numeric", month: "short" })} {time(d.createdAt)} · {t("deviceActive")} {date(d.lastSeenAt, { day: "numeric", month: "short" })} {time(d.lastSeenAt)}
                </p>
              </div>
              {d.id !== current && (
                <SButton size="sm" onClick={() => signOut(d)}>
                  {t("deviceSignOut")}
                </SButton>
              )}
            </li>
          ))}
        </ul>
        {devices.filter((d) => d.id !== current).length === 0 && <p className="mt-3 text-[13px] text-s-ink-3">{t("deviceNone")}</p>}
      </section>

      {people.length > 0 && (
        <section className="mb-6">
          <h2 className="s-label mb-3 text-s-ink-3">{t("loginsLast")}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((p, i) => (
              <li key={i} className="rounded-[14px] border border-s-line bg-s-surface p-4">
                <p className="truncate text-[15px] font-medium">{p.actorName || " - "}</p>
                <p className="text-[12px] text-s-accent">{p.role && ROLE_KEY[p.role] ? t(ROLE_KEY[p.role]) : p.role}</p>
                <p className="mt-2 text-[12px] text-s-ink-3">
                  {date(p.createdAt, { day: "numeric", month: "short" })} {time(p.createdAt)}
                </p>
                <p className="truncate text-[12px] text-s-ink-3">
                  {p.device || " - "} · <span className="tabular" dir="ltr">{p.ip || " - "}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Tabs<Result>
          label={t("loginsNav")}
          value={result}
          onChange={setResult}
          options={[
            { value: "all", label: t("loginsAll") },
            { value: "ok", label: t("loginsOk") },
            { value: "failed", label: t("loginsBad"), count: failed24h || undefined },
          ]}
        />
        <span className="flex-1" />
        <span className="text-[13px] text-s-ink-3">{t("loginsCount", { n: total })}</span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <input aria-label={t("loginsSearch")} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("loginsSearch")} autoComplete="off" spellCheck={false} className={field} />
        <select aria-label={t("loginsAnyRole")} value={role} onChange={(e) => setRole(e.target.value)} className={field}>
          <option value="">{t("loginsAnyRole")}</option>
          <option value="OWNER">{t("roleOwnerS")}</option>
          <option value="WAITER">{t("roleWaiterS")}</option>
          <option value="CASHIER">{t("roleCashierS")}</option>
          <option value="KITCHEN">{t("roleKitchenS")}</option>
        </select>
        <label className="flex items-center gap-2 text-[13px] text-s-ink-3">
          {t("loginsFrom")}
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${field} min-w-0 flex-1`} />
        </label>
        <label className="flex items-center gap-2 text-[13px] text-s-ink-3">
          {t("loginsTo")}
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${field} min-w-0 flex-1`} />
        </label>
        {filtered && <SButton onClick={reset}>{t("loginsReset")}</SButton>}
      </div>

      <div className="mt-5">
        {rows === null ? (
          <div className="h-48 animate-pulse rounded-[16px] bg-s-surface" aria-busy="true" />
        ) : rows.length === 0 ? (
          <Empty icon="devices" title={t("loginsEmpty")} body={t("loginsEmptyBody")} />
        ) : (
          <>
            <ul className="divide-y divide-s-line rounded-[16px] border border-s-line bg-s-surface">
              {rows.map((e) => {
                const ev = EV[e.kind] ?? { key: "evLogin" as AdminKey, icon: "history" };
                return (
                  <li key={e.id} className="flex items-start gap-4 px-5 py-3.5">
                    <Icon name={ev.icon} size={20} className={`mt-0.5 shrink-0 ${ev.bad ? "text-s-danger" : "text-s-ink-3"}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px]">
                        <span className="font-medium">{e.actorName || e.email || " - "}</span>
                        {e.role && <span className="text-s-ink-3"> ({ROLE_KEY[e.role] ? t(ROLE_KEY[e.role]) : e.role})</span>} · <span className={ev.bad ? "text-s-danger" : "text-s-accent"}>{t(ev.key)}</span>
                      </p>
                      <p className="mt-0.5 break-words text-[12px] text-s-ink-3">
                        {[e.device, e.ip, e.email && !e.actorName ? null : e.email].filter(Boolean).join(" · ")}
                        {e.detail ? `  -  ${e.detail}` : ""}
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-[12px] text-s-ink-3">
                      {date(e.createdAt, { day: "numeric", month: "short" })} {time(e.createdAt)}
                    </span>
                  </li>
                );
              })}
            </ul>
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <SButton size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  <Icon name="chevron_left" size={16} className="rtl:rotate-180" />
                  {t("back")}
                </SButton>
                <span className="tabular text-[13px] text-s-ink-3">
                  {page + 1} / {totalPages}
                </span>
                <SButton size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  {lang === "ar" ? "التالي" : lang === "en" ? "Next" : "Suivant"}
                  <Icon name="chevron_right" size={16} className="rtl:rotate-180" />
                </SButton>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
