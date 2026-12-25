"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { playAlert, unlockAudio } from "@/lib/sounds";

export function notificationHref(n: { type: string; tableId?: string | null }, role: "WAITER" | "KITCHEN" | "OWNER"): string | null {
  if (role === "OWNER") {
    if (n.type === "support_reply") return "/support";
    if (n.type === "low_stock") return "/stock";
    if (n.type === "staff_login") return "/logins";
    if (n.type === "new_order" || n.type === "order_completed" || n.type === "order_ready" || n.type === "order_cancelled" || n.type === "waiter_call") return "/orders";
    if (n.type === "staff_announcement") return "/settings";
    return null;
  }
  if (role === "WAITER") return "/pos";
  if (role === "KITCHEN") return "/kitchen/display";
  return null;
}

export interface StaffNotification {
  id: string;
  type: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  read: boolean;
  createdAt: string;
  tableId?: string | null;
  claimedById?: string | null;
  /** this very device took the task */
  claimedByMe?: boolean;
}

interface AlertsCtx {
  notifications: StaffNotification[];
  unread: number;
  loaded: boolean;
  /** the first load failed (so "no alerts" would be untrue) */
  failed: boolean;
  soundOn: boolean;
  volume: number;
  setSoundOn: (v: boolean) => void;
  setVolume: (v: number) => void;
  refresh: () => Promise<void>;
  markRead: (id?: string) => Promise<boolean>;
  /** waiter accounts: take a task so colleagues stop seeing it. Returns "ok" | "taken" | "error". */
  claim: (id: string) => Promise<"ok" | "taken" | "error">;
  /** give a task back to everybody */
  release: (id: string) => Promise<boolean>;
  clearAll: () => Promise<boolean>;
  /** remove one alert from my own list (others keep theirs) */
  remove: (id: string) => Promise<boolean>;
}

const Ctx = createContext<AlertsCtx | null>(null);

const SOUND_KEY = "naklo_staff_sound";
const VOL_KEY = "naklo_staff_volume";

/**
 * One poller per staff surface. Plays a chime for every new unread alert,
 * whichever page the staff member is on.
 */
export function AlertsProvider({ role, children }: { role: "WAITER" | "KITCHEN" | "OWNER"; children: ReactNode }) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<StaffNotification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [soundOn, setSoundOnState] = useState(true);
  const [volume, setVolumeState] = useState(0.5);
  const [popup, setPopup] = useState<StaffNotification | null>(null);
  const [popupBusy, setPopupBusy] = useState(false);
  const popupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seen = useRef<Set<string>>(new Set());
  const first = useRef(true);
  const prefs = useRef({ soundOn: true, volume: 0.5 });

  useEffect(() => {
    try {
      const s = localStorage.getItem(SOUND_KEY);
      const v = localStorage.getItem(VOL_KEY);
      if (s !== null) setSoundOnState(s === "1");
      if (v !== null) setVolumeState(Number(v));
    } catch {}
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    prefs.current = { soundOn, volume };
  }, [soundOn, volume]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/notifications?role=${role}`, { cache: "no-store" });
      if (!res.ok) return setFailed(true);
      const data = await res.json();
      const list: StaffNotification[] = data.notifications ?? [];
      const fresh = list.filter((n) => !n.read && !seen.current.has(n.id));
      list.forEach((n) => seen.current.add(n.id));
      if (!first.current && fresh.length) {
        const newest = fresh[0];
        const urgent = fresh.some((n) => n.type === "waiter_call" || n.type === "order_ready" || n.type === "order_cancelled");
        setPopup(newest);
        if (popupTimer.current) clearTimeout(popupTimer.current);
        // Keep waiter / urgent alerts on screen longer so they cannot be missed on a busy floor
        const ms = role === "WAITER" || urgent ? 7000 : 4000;
        popupTimer.current = setTimeout(() => setPopup(null), ms);
        if (typeof navigator !== "undefined" && (role === "WAITER" || urgent)) {
          try {
            navigator.vibrate?.([200, 100, 200]);
          } catch {}
        }
        if (prefs.current.soundOn) {
          unlockAudio()
            .then(() => playAlert(urgent ? "ready" : "new_order", prefs.current.volume))
            .catch(() => {});
        }
      }
      first.current = false;
      setNotifications(list);
      setLoaded(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [role]);

  useEffect(() => {
    refresh();
    const intervalMs = role === "WAITER" || role === "KITCHEN" ? 2000 : 4000;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, role]);

  const markRead = useCallback(
    async (id?: string) => {
      setNotifications((list) => list.map((n) => (!id || n.id === id ? { ...n, read: true } : n)));
      try {
        const res = await fetch(`/api/admin/notifications?role=${role}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(id ? { id } : { markAll: true }),
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refresh();
      }
    },
    [refresh, role]
  );

  const claim = useCallback(
    async (id: string) => {
      try {
        const res = await fetch("/api/admin/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, claim: true }) });
        await refresh();
        return res.ok ? ("ok" as const) : res.status === 409 ? ("taken" as const) : ("error" as const);
      } catch {
        return "error" as const;
      }
    },
    [refresh]
  );

  const release = useCallback(
    async (id: string) => {
      try {
        const res = await fetch("/api/admin/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, release: true }) });
        await refresh();
        return res.ok;
      } catch {
        return false;
      }
    },
    [refresh]
  );

  const remove = useCallback(
    async (id: string) => {
      setNotifications((list) => list.filter((n) => n.id !== id));
      try {
        const res = await fetch(`/api/admin/notifications?id=${encodeURIComponent(id)}&role=${role}`, { method: "DELETE" });
        return res.ok;
      } catch {
        return false;
      } finally {
        refresh();
      }
    },
    [refresh, role]
  );

  const clearAll = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/notifications?role=${role}`, { method: "DELETE" });
      await refresh();
      return res.ok;
    } catch {
      return false;
    }
  }, [refresh, role]);

  const setSoundOn = (v: boolean) => {
    setSoundOnState(v);
    try {
      localStorage.setItem(SOUND_KEY, v ? "1" : "0");
    } catch {}
  };
  const setVolume = (v: number) => {
    setVolumeState(v);
    try {
      localStorage.setItem(VOL_KEY, String(v));
    } catch {}
  };

  return (
    <Ctx.Provider
      value={{
        notifications,
        unread: notifications.filter((n) => !n.read).length,
        loaded,
        failed,
        soundOn,
        volume,
        setSoundOn,
        setVolume,
        refresh,
        markRead,
        claim,
        release,
        clearAll,
        remove,
      }}
    >
      {children}
      {popup && (() => {
        const isUrgent = popup.type === "waiter_call" || popup.type === "order_ready" || popup.type === "order_cancelled";
        const isCancel = popup.type === "order_cancelled";
        const isWaiter = role === "WAITER";
        const closePopup = () => {
          if (popupTimer.current) clearTimeout(popupTimer.current);
          setPopup(null);
        };
        const openPopup = async () => {
          const target = popup;
          closePopup();
          await markRead(target.id);
          const href = notificationHref(target, role);
          if (href) router.push(href);
        };
        const claimPopup = async () => {
          const target = popup;
          setPopupBusy(true);
          await claim(target.id);
          await markRead(target.id);
          setPopupBusy(false);
          closePopup();
        };
        return (
          <div
            role="alert"
            aria-live="assertive"
            className={`fixed z-[95] print:hidden ${
              isWaiter
                ? "inset-x-3 top-3 mx-auto max-w-[30rem] sm:inset-x-auto sm:end-5 sm:top-5 sm:w-[26rem]"
                : "end-4 top-20 w-[min(24rem,calc(100vw-2rem))]"
            }`}
          >
            <div
              className={`rounded-[16px] border-2 p-4 shadow-2xl transition-all ${
                isCancel
                  ? "border-s-danger bg-s-danger text-white ring-4 ring-s-danger/25"
                  : isWaiter || isUrgent
                    ? "border-s-accent bg-s-accent text-white ring-4 ring-s-accent/30"
                    : "border-s-accent/50 bg-s-surface text-s-ink ring-2 ring-s-accent/15"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`relative mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full ${
                    isCancel || isWaiter || isUrgent ? "bg-white/20 text-white" : "bg-s-accent/15 text-s-accent"
                  }`}
                >
                  {(isWaiter || isUrgent) && (
                    <span className="absolute inset-0 animate-ping rounded-full bg-white/30" aria-hidden="true" />
                  )}
                  <svg className="relative h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </div>
                <button type="button" onClick={openPopup} className="min-w-0 flex-1 text-start">
                  <p className={`text-[15px] font-bold leading-snug ${isCancel || isWaiter || isUrgent ? "text-white" : "text-s-ink"}`}>
                    {popup.title}
                  </p>
                  <p className={`mt-1 line-clamp-2 text-[13.5px] leading-snug ${isCancel || isWaiter || isUrgent ? "text-white/95" : "text-s-ink-2"}`}>
                    {popup.description}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={closePopup}
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
                    isCancel || isWaiter || isUrgent ? "text-white/80 hover:bg-white/20 hover:text-white" : "text-s-ink-3 hover:bg-s-sunken hover:text-s-ink"
                  }`}
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
              {isWaiter && (popup.type === "waiter_call" || popup.type === "order_ready") && (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={popupBusy}
                    onClick={claimPopup}
                    className="flex-1 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-s-accent shadow-sm transition-transform active:scale-95 disabled:opacity-60"
                  >
                    {popupBusy ? "..." : "OK · I'm going"}
                  </button>
                  <button
                    type="button"
                    onClick={openPopup}
                    className="rounded-full bg-white/20 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/30"
                  >
                    Open
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </Ctx.Provider>
  );
}

export function useAlerts() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAlerts must be used inside AlertsProvider");
  return c;
}
