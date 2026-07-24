"use client";

import { useState, useEffect, useRef } from "react";
import { playAlert, unlockAudio } from "@/lib/sounds";

interface Notification {
  id: string;
  type: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  read: boolean;
  createdAt: string;
}

export default function WaiterAlertsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(0.35);
  const seenNotifsRef = useRef<Record<string, boolean>>({});
  const isFirstLoadRef = useRef(true);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/admin/notifications?role=WAITER", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        const notifications = data.notifications || [];
        const unreads = notifications.filter((n: Notification) => !n.read);

        const newUnreads = unreads.filter((n: Notification) => !seenNotifsRef.current[n.id]);
        newUnreads.forEach((n: Notification) => {
          seenNotifsRef.current[n.id] = true;
        });

        if (!isFirstLoadRef.current && newUnreads.length > 0 && soundEnabled) {
          await unlockAudio();
          await playAlert("ready", volume);
        }

        if (isFirstLoadRef.current) {
          isFirstLoadRef.current = false;
        }

        setNotifications(notifications);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 5000);
    return () => clearInterval(interval);
  }, [soundEnabled, volume]);

  const handleMarkRead = async (id?: string) => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { markAll: true }),
      });
      if (res.ok) {
        showToast(id ? "Notification marked as read" : "All notifications marked as read");
        fetchNotifications();
      }
    } catch {
      showToast("❌ Error updating notifications");
    }
  };

  const handleDeleteAll = async () => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        method: "DELETE",
      });
      if (res.ok) {
        showToast("All notifications cleared");
        fetchNotifications();
      }
    } catch {
      showToast("❌ Error clearing notifications");
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface-container flex items-center justify-center">
        <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: "36px" }}>progress_activity</span>
      </div>
    );
  }

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="min-h-screen bg-surface-container pb-[90px] p-md flex flex-col">
      <div className="flex justify-between items-start gap-md mb-md flex-wrap">
        <div>
          <h1 className="font-display-md text-xl font-bold">Staff Alerts</h1>
          <p className="text-xs text-on-surface-variant mt-xs">Real-time alerts from clients and kitchen.</p>
        </div>
        <div className="flex items-center gap-sm">
          <div className="flex items-center gap-sm">
            <button
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="flex items-center gap-xs px-sm py-[6px] rounded-xl font-bold text-xs border border-outline-variant hover:bg-surface-container-high transition-all"
              style={{ color: soundEnabled ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}
              title={soundEnabled ? "Mute alert sound" : "Unmute alert sound"}
            >
              <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                {soundEnabled ? "volume_up" : "volume_off"}
              </span>
            </button>

            <div className="flex items-center gap-xs">
              <label className="text-xs font-semibold" htmlFor="sound-volume" style={{ color: soundEnabled ? "var(--color-on-surface)" : "var(--color-on-surface-variant)" }}>
                Volume
              </label>
              <input
                id="sound-volume"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                disabled={!soundEnabled}
                className="h-2 w-40 rounded-full bg-surface-container-high accent-primary"
                style={{ opacity: soundEnabled ? 1 : 0.4 }}
              />
              <span className="text-xs" style={{ color: soundEnabled ? "var(--color-on-surface)" : "var(--color-on-surface-variant)" }}>
                {Math.round(volume * 100)}%
              </span>
              <button
                onClick={async () => {
                  if (!soundEnabled) return;
                  await unlockAudio();
                  await playAlert("ping", volume);
                }}
                className="px-2 py-[6px] rounded-xl text-xs border border-outline-variant hover:bg-surface-container-high transition-all"
                type="button"
              >
                Test
              </button>
            </div>
          </div>

          <div className="flex gap-xs">
            {notifications.length > 0 && (
              <button
                onClick={() => handleMarkRead()}
                className="px-sm py-[6px] rounded-xl font-bold text-xs bg-primary text-white hover:opacity-90 shadow-sm transition-all"
              >
                Mark All Read
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={handleDeleteAll}
                className="px-sm py-[6px] rounded-xl font-bold text-xs border border-outline-variant text-on-surface-variant hover:bg-surface-container-high transition-all"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-background rounded-2xl p-xl text-center border border-outline-variant flex flex-col items-center justify-center text-on-surface-variant flex-1 min-h-[300px]">
          <span className="material-symbols-outlined mb-sm opacity-45" style={{ fontSize: "48px" }}>notifications_off</span>
          <p className="font-bold">No notifications</p>
          <p className="text-xs opacity-75 mt-[2px]">Everything is quiet right now.</p>
        </div>
      ) : (
        <div className="space-y-xs overflow-y-auto flex-1">
          {notifications.map((n) => {
            const timeStr = new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const dateStr = new Date(n.createdAt).toLocaleDateString([], { month: "short", day: "numeric" });

            return (
              <div
                key={n.id}
                onClick={() => !n.read && handleMarkRead(n.id)}
                className={`rounded-2xl p-md border shadow-sm transition-all flex items-start gap-md ${
                  n.read
                    ? "bg-background border-outline-variant text-on-surface-variant opacity-75"
                    : "bg-surface-container-lowest border-primary/20 text-on-surface font-semibold cursor-pointer relative overflow-hidden"
                }`}
              >
                {!n.read && (
                  <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary" />
                )}
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white"
                  style={{ backgroundColor: n.color }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>{n.icon}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start gap-sm">
                    <h3 className="font-bold text-sm truncate">{n.title}</h3>
                    <span className="text-[10px] text-on-surface-variant font-medium whitespace-nowrap">{dateStr} • {timeStr}</span>
                  </div>
                  <p className="text-xs opacity-90 mt-xs leading-normal">{n.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] animate-fade-up">
          <div className="px-lg py-md rounded-2xl shadow-2xl font-bold text-sm text-white bg-primary">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
