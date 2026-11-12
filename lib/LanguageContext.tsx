"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Lang = "fr" | "en" | "ar";
const isRTL = (lang: Lang) => lang === "ar";

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  rtl: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("fr");

  useEffect(() => {
    const saved = localStorage.getItem("ui_lang") as Lang | null;
    if (saved === "fr" || saved === "en" || saved === "ar") setLangState(saved);
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    localStorage.setItem("ui_lang", next);
    localStorage.setItem("naklo_lang", next);
  };

  const rtl = isRTL(lang);

  useEffect(() => {
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [lang, rtl]);

  return <LanguageContext.Provider value={{ lang, setLang, rtl }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within a LanguageProvider");
  return context;
}
