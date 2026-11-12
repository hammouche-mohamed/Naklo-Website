"use client";

import { useEffect } from "react";

/** Sends uncaught browser errors to /api/log-error (the built-in monitoring). A few per page, noise filtered. */
export function reportError(message: string, stack?: string) {
  try {
    const body = JSON.stringify({ message: message.slice(0, 500), stack: stack?.slice(0, 3000), route: location.pathname });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/log-error", new Blob([body], { type: "application/json" }));
    else fetch("/api/log-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {
    /* nothing to do */
  }
}

const NOISE = /ResizeObserver loop|Script error|Non-Error promise rejection|Failed to fetch|NetworkError|Load failed|AbortError|cancelled|extension:/i;

export default function ErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const send = (message: string, stack?: string) => {
      if (sent >= 5 || !navigator.onLine || NOISE.test(message)) return;
      sent++;
      reportError(message, stack);
    };
    const onError = (e: ErrorEvent) => send(e.message || "Error", e.error?.stack);
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      send(r instanceof Error ? r.message : typeof r === "string" ? r : "Unhandled promise rejection", r instanceof Error ? r.stack : undefined);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
