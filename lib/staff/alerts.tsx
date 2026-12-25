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
        setPopup(newest);
        if (popupTimer.current) clearTimeout(popupTimer.current);
        popupTimer.current = setTimeout(() => setPopup(null), 3000);
        if (prefs.current.soundOn) {
          const urgent = fresh.some((n) => n.type === "waiter_call" || n.type === "order_ready");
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
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 5000);
    return () => clearInterval(id);
  }, [refresh]);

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
      {popup && (
        <div
          role="status"
          className="fixed end-4 top-20 z-[85] w-[min(23rem,calc(100vw-2rem))] rounded-[14px] border border-s-accent/40 bg-s-surface p-4 shadow-xl print:hidden"
        >
          <button
            type="button"
            className="block w-full text-start"
            onClick={async () => {
              const target = popup;
              if (popupTimer.current) clearTimeout(popupTimer.current);
              setPopup(null);
              await markRead(target.id);
              const href = notificationHref(target, role);
              if (href) router.push(href);
            }}
          >
            <p className="text-[14px] font-semibold text-s-ink">{popup.title}</p>
            <p className="mt-1 line-clamp-2 text-[13px] text-s-ink-2">{popup.description}</p>
          </button>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useAlerts() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAlerts must be used inside AlertsProvider");
  return c;
}
