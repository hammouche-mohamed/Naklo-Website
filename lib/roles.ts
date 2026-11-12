import type { SessionPayload } from "@/lib/auth";

/** Management (owner / admin station). Waiters and kitchen are staff: they run the service, they don't change the setup. */
export const isOwnerSession = (s: Pick<SessionPayload, "role" | "selectedRole"> | null | undefined) => {
  const r = s?.selectedRole || s?.role;
  return r === "RESTAURANT_OWNER" || r === "ADMIN";
};
