import { prisma } from "@/lib/db";
import type { SessionPayload } from "@/lib/auth";

/**
 * Append-only journal of what matters for money and access: cancellations, payments, cash register, price rules,
 * password / code resets. It never throws (a journal problem must not block the sale) and nothing here is editable
 * from the app: owners can read it, nobody can change it.
 */
export type Actor = { name: string; role: "OWNER" | "WAITER" | "CASHIER" | "KITCHEN" | "GUEST" | "PLATFORM" };

export function actorOf(session: Pick<SessionPayload, "name" | "role" | "selectedRole" | "staffName"> | null | undefined): Actor {
  if (!session) return { name: "Guest", role: "GUEST" };
  const role = session.role === "SUPER_ADMIN" || session.role === "PLATFORM_ASSISTANT" ? "PLATFORM" : session.selectedRole === "WAITER" ? "WAITER" : session.selectedRole === "CASHIER" ? "CASHIER" : session.selectedRole === "KITCHEN" ? "KITCHEN" : "OWNER";
  return { name: session.staffName || session.name || role, role };
}

export async function audit(restaurantId: string | null, actor: Actor, action: string, detail?: string | null, target?: string | null) {
  try {
    await prisma.auditLog.create({ data: { restaurantId, actorName: actor.name.slice(0, 80), actorRole: actor.role, action: action.slice(0, 60), target: target?.slice(0, 60) ?? null, detail: detail ? detail.slice(0, 1000) : null } });
  } catch (e) {
    console.error("[AUDIT]", e instanceof Error ? e.message : e);
  }
}
