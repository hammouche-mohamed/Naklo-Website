"use client";

import { useEffect, useRef } from "react";

export function useNakloEvents(onEvent: () => void) {
  const callback = useRef(onEvent);
  callback.current = onEvent;

  useEffect(() => {
    const supportsEvents = "EventSource" in window;
    let visible = document.visibilityState === "visible";
    let source: EventSource | null = null;
    let fallback: ReturnType<typeof setInterval> | null = null;
    let refreshing = false;
    let lastSnapshot: string | null = null;

    const refresh = async () => {
      if (!visible || refreshing) return;
      refreshing = true;
      try {
        await callback.current();
      } finally {
        refreshing = false;
      }
    };

    const stopFallback = () => {
      if (!fallback) return;
      clearInterval(fallback);
      fallback = null;
    };
    const startFallback = () => {
      if (visible && !fallback) fallback = setInterval(() => void refresh(), 5000);
    };
    const connect = () => {
      if (!visible || !supportsEvents || source) return;
      source = new EventSource("/api/events", { withCredentials: true });
      source.addEventListener("naklo", (event) => {
        stopFallback();
        const snapshot = (event as MessageEvent<string>).data;
        if (snapshot === lastSnapshot) return;
        lastSnapshot = snapshot;
        void refresh();
      });
      source.addEventListener("naklo-error", startFallback);
      source.onopen = stopFallback;
      source.onerror = startFallback;
    };
    const onVisibilityChange = () => {
      visible = document.visibilityState === "visible";
      if (visible) {
        if (supportsEvents) connect();
        else startFallback();
        void refresh();
      } else {
        source?.close();
        source = null;
        stopFallback();
      }
    };

    if (visible) {
      if (supportsEvents) connect();
      else startFallback();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      source?.close();
      stopFallback();
    };
  }, []);
}
