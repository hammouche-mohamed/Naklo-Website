"use client";

import { useEffect, useRef } from "react";

export function useNakloEvents(onEvent: () => void) {
  const callback = useRef(onEvent);
  callback.current = onEvent;

  useEffect(() => {
    if (!("EventSource" in window)) return;
    const source = new EventSource("/api/events", { withCredentials: true });
    source.addEventListener("naklo", () => callback.current());
    source.addEventListener("naklo-error", () => callback.current());
    source.onerror = () => {
      // The existing polling interval remains responsible for recovery.
    };
    return () => source.close();
  }, []);
}
