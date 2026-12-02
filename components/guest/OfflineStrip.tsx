"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";

const TXT = {
  fr: "Pas de connexion : le menu affiché est la dernière version enregistrée, et vous ne pouvez pas commander pour l'instant.",
  en: "No connection: this is the last saved version of the menu, and you can't order right now.",
  ar: "لا يوجد اتصال: هذه آخر نسخة محفوظة من القائمة، ولا يمكنك الطلب الآن.",
} as const;

/** A guest without internet still sees the saved menu: say so, so a failed order is not a surprise. */
export default function OfflineStrip() {
  const { lang } = useLanguage();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (!offline) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[90] bg-g-ink px-4 py-2 text-center text-[13px] text-g-bg">
      {TXT[lang === "ar" ? "ar" : lang === "en" ? "en" : "fr"]}
    </div>
  );
}
