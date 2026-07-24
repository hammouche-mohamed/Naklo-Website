"use client";

import { useState, useRef, useEffect } from "react";
import ThemeToggle from "./ThemeToggle";
import { useLanguage } from "@/lib/LanguageContext";
import { t } from "@/lib/translations";
import { playAlert, unlockAudio } from "@/lib/sounds";

interface TopBarProps {
  restaurantName?: string;
  ownerRole?: string;
  ownerAvatar?: string;
}

interface NotificationItem {
  id: string;
  icon: string;
  color: string;
  title: string;
  description: string;
  read: boolean;
  createdAt: string;
}

const LANGUAGES = [
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "en", label: "English",  flag: "🇬🇧" },
  { code: "ar", label: "العربية",  flag: "🇩🇿" },
];

function formatRelativeTime(iso: string, lang: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return lang === "ar" ? "الآن" : lang === "en" ? "Just now" : "À l'instant";
  if (mins < 60) return lang === "ar" ? `منذ ${mins} د` : lang === "en" ? `${mins} min ago` : `Il y a ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "ar" ? `منذ ${hrs} س` : lang === "en" ? `${hrs} hr ago` : `Il y a ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return lang === "ar" ? `منذ ${days} ي` : lang === "en" ? `${days} d ago` : `Il y a ${days} j`;
}

export default function TopBar({
  restaurantName = "Dar Zitoun",
  ownerRole,
  ownerAvatar = "",
}: TopBarProps) {
  const [imgError, setImgError] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showLang, setShowLang] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [restaurantNameState, setRestaurantNameState] = useState<string>(restaurantName);
  const [isFirstFetch, setIsFirstFetch] = useState(true);
  
  const { lang, setLang } = useLanguage();

  const notifsRef = useRef<HTMLDivElement>(null);
  const langRef   = useRef<HTMLDivElement>(null);
  const seenNotifsIdsRef = useRef<Record<string, boolean>>({});

  const unread = notifs.filter((n) => !n.read).length;

  const fetchNotifs = async () => {
    try {
      const res = await fetch("/api/admin/notifications", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const notifications = data.notifications ?? [];
      setNotifs(notifications);

      const newUnreads = notifications.filter((n: NotificationItem) => !n.read && !seenNotifsIdsRef.current[n.id]) as NotificationItem[];
      newUnreads.forEach((n: NotificationItem) => {
        seenNotifsIdsRef.current[n.id] = true;
      });

      if (newUnreads.length > 0 && soundEnabled) {
        await unlockAudio();
        await playAlert("ping");
      }
      if (isFirstFetch) {
        setIsFirstFetch(false);
      }
    } catch {
      // ignore
    }
  };

  const clearAll = async () => {
    try {
      const res = await fetch("/api/admin/notifications", { credentials: "same-origin", method: "DELETE" });
      if (res.ok) {
        setNotifs([]);
        seenNotifsIdsRef.current = {};
      }
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (res.ok) setNotifs((p) => p.map((n) => ({ ...n, read: true })));
    } catch {
      // ignore
    }
  };

  const markRead = async (id: string) => {
    try {
      const res = await fetch("/api/admin/notifications", {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) setNotifs((p) => p.map((n) => n.id === id ? { ...n, read: true } : n));
    } catch {
      // ignore
    }
  };

  const toggleSound = async () => {
    const newSoundEnabled = !soundEnabled;
    
    // Update state immediately for UI responsiveness
    setSoundEnabled(newSoundEnabled);
    
    // Play a ping sound when turning sound ON (to confirm it works)
    if (newSoundEnabled) {
      await unlockAudio();
      await playAlert("ping");
    }
    
    try {
      await fetch("/api/admin/settings", {
        credentials: "same-origin",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notifSoundAlerts: newSoundEnabled }),
      });
    } catch {
      // ignore
    }
  };

  const selectLang = (code: string) => {
    setLang(code as any);
    setShowLang(false);
  };

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifsRef.current && !notifsRef.current.contains(e.target as Node)) setShowNotifs(false);
      if (langRef.current   && !langRef.current.contains(e.target as Node))   setShowLang(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/admin/settings", { credentials: "same-origin", cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        setSoundEnabled(data.restaurant?.settings?.notifSoundAlerts ?? true);
        setRestaurantNameState(data.restaurant?.name ?? restaurantName);
      } catch {
        // ignore
      }
    };

    const unlockOnInteraction = () => unlockAudio();
    window.addEventListener("pointerdown", unlockOnInteraction, { once: true });
    window.addEventListener("mousedown", unlockOnInteraction, { once: true });
    window.addEventListener("keydown", unlockOnInteraction, { once: true });
    window.addEventListener("touchstart", unlockOnInteraction, { once: true });

    fetchSettings();
    if (canSeeNotifs) {
      fetchNotifs();
      const interval = setInterval(fetchNotifs, 3000);
      return () => {
        clearInterval(interval);
        window.removeEventListener("pointerdown", unlockOnInteraction);
        window.removeEventListener("mousedown", unlockOnInteraction);
        window.removeEventListener("keydown", unlockOnInteraction);
        window.removeEventListener("touchstart", unlockOnInteraction);
      };
    }
    return () => {
      window.removeEventListener("pointerdown", unlockOnInteraction);
      window.removeEventListener("mousedown", unlockOnInteraction);
      window.removeEventListener("keydown", unlockOnInteraction);
      window.removeEventListener("touchstart", unlockOnInteraction);
    };
  }, []);

  const displayOwnerRole = ownerRole || t(lang, "ownerRole");
  const canSeeNotifs = !ownerRole || ["RESTAURANT_OWNER", "ADMIN", "SUPER_ADMIN"].includes(ownerRole);

  return (
    <header
      className="flex justify-end items-center w-full h-[72px] px-xl sticky top-0 z-40 print:hidden"
      style={{
        backgroundColor: "var(--color-surface-container-lowest)",
        borderBottom: "1px solid var(--color-outline-variant)",
        height: "72px",
      }}
    >
      {/* Right side */}
      <div className="flex items-center gap-lg">
        <div className="flex items-center gap-xs">

          {/* ── Notifications (owner/admin only) ── */}
          {canSeeNotifs && (
          <div className="relative" ref={notifsRef}>
            <button
              onClick={() => { setShowNotifs((p) => !p); setShowLang(false); fetchNotifs(); }}
              className="relative p-sm rounded-xl transition-all hover:bg-surface-container-low group"
              style={{ color: "var(--color-on-surface-variant)" }}
              title={t(lang, "notifications")}
            >
              <span className="material-symbols-outlined group-hover:text-primary transition-colors" style={{ fontSize: "22px" }}>
                notifications
              </span>
              {unread > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full text-[10px] font-bold flex items-center justify-center text-white border-2"
                  style={{ backgroundColor: "var(--color-error)", borderColor: "var(--color-surface-container-lowest)" }}
                >
                  {unread}
                </span>
              )}
            </button>

            {showNotifs && (
              <div
                className="absolute right-0 top-full mt-2 w-[360px] rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-up"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}
              >
                <div className="flex items-center justify-between px-lg py-md" style={{ borderBottom: "1px solid var(--color-outline-variant)" }}>
                  <h3 className="font-bold text-sm" style={{ color: "var(--color-on-surface)" }}>{t(lang, "notifications")}</h3>
                  <div className="flex items-center gap-md">
                    <button
                      onClick={toggleSound}
                      className="flex items-center gap-xs text-xs font-bold transition-all hover:opacity-80"
                      style={{ color: soundEnabled ? "var(--color-primary)" : "var(--color-on-surface-variant)" }}
                      title={soundEnabled ? "Mute" : "Unmute"}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>
                        {soundEnabled ? "volume_up" : "volume_off"}
                      </span>
                    </button>
                    {unread > 0 && (
                      <button onClick={markAllRead} className="text-xs font-bold hover:underline" style={{ color: "var(--color-primary)" }}>
                        {t(lang, "markAllRead")}
                      </button>
                    )}
                    {notifs.length > 0 && (
                      <button onClick={clearAll} className="text-xs font-bold hover:underline" style={{ color: "var(--color-error)" }}>
                        {t(lang, "clearAll")}
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-[320px] overflow-y-auto">
                  {notifs.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => markRead(n.id)}
                      className="w-full flex items-start gap-md px-lg py-md text-left transition-colors hover:bg-surface-container-low"
                      style={{ opacity: n.read ? 0.55 : 1 }}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center mt-0.5"
                        style={{ backgroundColor: `${n.color}18` }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: "18px", color: n.color, fontVariationSettings: "'FILL' 1" }}>
                          {n.icon}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-sm">
                          <p className="font-bold text-xs truncate" style={{ color: "var(--color-on-surface)" }}>{n.title}</p>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: "var(--color-primary)" }} />
                          )}
                        </div>
                        <p className="text-xs truncate mt-[2px]" style={{ color: "var(--color-on-surface-variant)" }}>{n.description}</p>
                        <p className="text-[10px] mt-1 font-bold uppercase tracking-wider" style={{ color: "var(--color-outline)" }}>{formatRelativeTime(n.createdAt, lang)}</p>
                      </div>
                    </button>
                  ))}
                  {notifs.length === 0 && (
                    <div className="py-xl text-center text-on-surface-variant opacity-60 text-xs flex flex-col items-center justify-center gap-sm">
                      <span className="material-symbols-outlined text-[32px] opacity-40">notifications_off</span>
                      <p>{t(lang, "noNewNotifications")}</p>
                    </div>
                  )}
                </div>
                <div className="px-lg py-sm" style={{ borderTop: "1px solid var(--color-outline-variant)" }}>
                  <p className="text-xs text-center font-bold" style={{ color: "var(--color-on-surface-variant)" }}>
                    {notifs.length === 0 
                      ? t(lang, "allClear")
                      : (unread === 0 ? t(lang, "allCaughtUp") : `${unread} ${unread > 1 ? t(lang, "unreadNotifs") : t(lang, "unreadNotif")}`)}
                  </p>
                </div>
              </div>
            )}
          </div>
          )}

          {/* ── Language Switcher ── */}
          <div className="relative" ref={langRef}>
            <button
              onClick={() => { setShowLang((p) => !p); setShowNotifs(false); }}
              className="flex items-center gap-xs px-sm py-[7px] rounded-xl transition-all hover:bg-surface-container-low group"
              style={{ color: "var(--color-on-surface-variant)" }}
              title="Language"
            >
              <span className="text-xs font-bold uppercase" style={{ color: "var(--color-on-surface-variant)" }}>
                {lang.toUpperCase()}
              </span>
              <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>expand_more</span>
            </button>

            {showLang && (
              <div
                className="absolute right-0 top-full mt-2 w-[160px] rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-up"
                style={{ backgroundColor: "var(--color-surface-container-lowest)", border: "1px solid var(--color-outline-variant)" }}
              >
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => selectLang(l.code)}
                    className="w-full flex items-center gap-md px-lg py-sm text-left transition-colors hover:bg-surface-container-low"
                    style={{ color: lang === l.code ? "var(--color-primary)" : "var(--color-on-surface)" }}
                  >
                    <span className="text-base">{l.flag}</span>
                    <span className={`text-sm ${lang === l.code ? "font-bold" : ""}`}>{l.label}</span>
                    {lang === l.code && (
                      <span className="material-symbols-outlined ml-auto" style={{ fontSize: "16px", color: "var(--color-primary)", fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Dark / Light Toggle ── */}
          <ThemeToggle />
        </div>

        {/* Divider */}
        <div className="w-px h-8" style={{ backgroundColor: "var(--color-outline-variant)" }} />

        {/* Profile */}
        <div className="flex items-center gap-md cursor-pointer group">
          <div className="text-right">
            <p className="font-label-md font-bold text-sm" style={{ color: "var(--color-on-surface)" }}>
              {restaurantNameState}
            </p>
            <p className="text-[11px] uppercase tracking-wider" style={{ color: "var(--color-on-surface-variant)", opacity: 0.6 }}>
              {displayOwnerRole}
            </p>
          </div>
          {imgError || !ownerAvatar ? (
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm"
              style={{ backgroundColor: "var(--color-primary)", color: "var(--color-on-primary)" }}
            >
              {restaurantName.charAt(0)}
            </div>
          ) : (
            <img
              alt="Owner Profile"
              className="w-10 h-10 rounded-full object-cover transition-transform group-hover:scale-105"
              src={ownerAvatar}
              onError={() => setImgError(true)}
              style={{ border: "2px solid var(--color-primary-fixed)" }}
            />
          )}
        </div>
      </div>
    </header>
  );
}
