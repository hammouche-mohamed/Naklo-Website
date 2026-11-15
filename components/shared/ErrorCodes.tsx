"use client";

import { useEffect } from "react";
import { errorText } from "@/lib/errorCodes";

/**
 * Every API error has a `code`. This puts it at the end of the message the user sees (and translates the known ones),
 * so a screenshot or a message to support is enough to know what happened. It rewrites error responses only.
 */
export default function ErrorCodes() {
  useEffect(() => {
    const w = window as typeof window & { __nakloFetch?: boolean };
    if (w.__nakloFetch) return;
    w.__nakloFetch = true;
    const original = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const res = await original(...args);
      if (res.ok || !(res.headers.get("content-type") ?? "").includes("application/json")) return res;
      try {
        const d = await res.clone().json();
        if (!d || typeof d.error !== "string" || typeof d.code !== "string") return res;
        let lang = "fr";
        try {
          lang = localStorage.getItem("ui_lang") || "fr";
        } catch {}
        const headers = new Headers(res.headers);
        headers.delete("content-length");
        return new Response(JSON.stringify({ ...d, error: errorText(d.code, d.error, lang, d.vars) }), { status: res.status, statusText: res.statusText, headers });
      } catch {
        return res;
      }
    };
  }, []);
  return null;
}
