"use client";

import { useCallback, useEffect, useState } from "react";

export type ThemePref = "light" | "dark" | "system";
const KEY = "theme";

function systemDark() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyTheme(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && systemDark());
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  return dark;
}

/** Light / dark preference shared by every surface (guest, staff, admin). */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>("system");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let p: ThemePref = "system";
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") p = saved;
    } catch {}
    setPref(p);
    setDark(applyTheme(p));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      let cur: ThemePref = "system";
      try {
        const s = localStorage.getItem(KEY);
        if (s === "light" || s === "dark") cur = s;
      } catch {}
      if (cur === "system") setDark(applyTheme("system"));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const set = useCallback((p: ThemePref) => {
    setPref(p);
    try {
      if (p === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, p);
    } catch {}
    setDark(applyTheme(p));
  }, []);

  const toggle = useCallback(() => set(document.documentElement.classList.contains("dark") ? "light" : "dark"), [set]);

  return { pref, dark, setTheme: set, toggle };
}
