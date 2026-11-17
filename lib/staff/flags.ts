"use client";

import { useEffect, useState } from "react";

export interface StaffFlags {
  loaded: boolean;
  role: string;
  /** may this user record payments? Management always; waiters only if the owner allows it */
  canPay: boolean;
  /** optional stock module switched on in Settings */
  stockEnabled: boolean;
  stationsEnabled: boolean;
  lateAfterMins: number;
  restaurantName: string;
  /** set when a waiter signed in with a personal account */
  staffId: string | null;
  staffName: string | null;
}

let cache: Omit<StaffFlags, "loaded"> | null = null;

/** Per-session switches set by the owner (waiter payments, stock module). */
export function useStaffFlags(): StaffFlags {
  const [flags, setFlags] = useState<StaffFlags>(cache ? { ...cache, loaded: true } : { loaded: false, role: "", canPay: false, stockEnabled: false, stationsEnabled: false, lateAfterMins: 15, restaurantName: "", staffId: null, staffName: null });

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch("/api/auth/session", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/admin/settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([session, settings]) => {
      if (!alive) return;
      const role: string = session?.session?.selectedRole || session?.session?.role || "";
      const s = settings?.restaurant?.settings;
      cache = {
        role,
        canPay: role !== "WAITER" || (typeof session?.session?.canPay === "boolean" ? session.session.canPay : s?.waiterCanPay !== false),
        stockEnabled: s?.stockEnabled === true,
        stationsEnabled: s?.stationsEnabled === true,
        lateAfterMins: typeof s?.lateAfterMins === "number" ? s.lateAfterMins : 15,
        restaurantName: settings?.restaurant?.name ?? "",
        staffId: session?.session?.staffId ?? null,
        staffName: session?.session?.staffName ?? null,
      };
      setFlags({ ...cache, loaded: true });
    });
    return () => {
      alive = false;
    };
  }, []);

  return flags;
}

/** Forget the cached switches (after the owner changes them in Settings). */
export function resetStaffFlags() {
  cache = null;
}
