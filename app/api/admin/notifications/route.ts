import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

type Scope = { restaurantId: string; staffId?: string; roleKey: "OWNER" | "WAITER" | "KITCHEN"; where: Record<string, unknown> };

/**
 * Who is asking and which notifications are theirs. Read and "removed" are kept per role (owner / waiter / kitchen),
 * so the owner opening the bell never clears a waiter's counter, and removing one only removes it from your own list.
 */
async function scope(request: NextRequest): Promise<Scope | null> {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return null;

  let effectiveRole = session.selectedRole || session.role;
  const requestedRole = request.nextUrl.searchParams.get("role");
  if (requestedRole && ["WAITER", "KITCHEN"].includes(requestedRole)) effectiveRole = requestedRole;

  const isOwnerOrAdmin = ["RESTAURANT_OWNER", "ADMIN", "SUPER_ADMIN"].includes(effectiveRole || "");
  const roleKey = isOwnerOrAdmin ? "OWNER" : effectiveRole === "KITCHEN" ? "KITCHEN" : "WAITER";
  const and: object[] = [{ NOT: { hiddenRoles: { contains: `,${roleKey},` } } }];

  if (!isOwnerOrAdmin) {
    if (effectiveRole === "WAITER" || effectiveRole === "KITCHEN") {
      and.push({ OR: [{ recipientRole: null }, { recipientRole: effectiveRole }, { recipientRole: "BOTH" }] });
    } else {
      and.push({ recipientRole: null });
    }
    if (effectiveRole === "WAITER") {
      // A waiter sees what is for everybody or for them, and no longer sees what a colleague already took
      const me = session.staffId;
      and.push({ OR: me ? [{ targetStaffId: null }, { targetStaffId: me }] : [{ targetStaffId: null }] });
      and.push({ OR: me ? [{ claimedById: null }, { claimedById: me }] : [{ claimedById: null }] });
    }
  }
  const where: Record<string, unknown> = { restaurantId: session.restaurantId, AND: and };
  if (!isOwnerOrAdmin) where.type = { not: "staff_login" };
  return { restaurantId: session.restaurantId, staffId: session.staffId, roleKey, where };
}

const add = (csv: string, role: string) => (csv.includes(`,${role},`) ? csv : `${csv || ","}${role},`);

export async function GET(request: NextRequest) {
  try {
    const sc = await scope(request);
    if (!sc) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const rows = await prisma.notification.findMany({ where: sc.where, orderBy: { createdAt: "desc" }, take: 50 });
    const notifications = rows.map(({ readRoles, hiddenRoles, read, ...n }) => {
      void hiddenRoles;
      void read;
      return { ...n, read: readRoles.includes(`,${sc.roleKey},`) };
    });
    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    console.error("[GET_NOTIFICATIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const sc = await scope(request);
    if (!sc) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const { id, markAll } = body;

    // "I'll take care of it": the first waiter to claim wins, the others stop seeing it
    if (id && body.claim) {
      const me = sc.staffId;
      if (!me) return NextResponse.json({ error: "Sign in with your waiter account to take this." }, { status: 400 });
      const n = await prisma.notification.findFirst({ where: { id, restaurantId: sc.restaurantId } });
      if (!n) return NextResponse.json({ error: "Not found" }, { status: 404 });
      const res = await prisma.notification.updateMany({ where: { id, restaurantId: sc.restaurantId, claimedById: null }, data: { claimedById: me, claimedAt: new Date() } });
      if (res.count === 0 && n.claimedById !== me) {
        return NextResponse.json({ error: "A colleague already took this.", taken: true }, { status: 409 });
      }
      if (n.tableId) await prisma.table.updateMany({ where: { id: n.tableId, restaurantId: sc.restaurantId }, data: { waiterId: me } });
      return NextResponse.json({ success: true });
    }

    if (!markAll && !id) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    // only what is in this person's own list, and only what they have not read yet
    const rows = await prisma.notification.findMany({
      where: { ...sc.where, ...(id ? { id } : {}), NOT: { readRoles: { contains: `,${sc.roleKey},` } } } as never,
      select: { id: true, readRoles: true },
    });
    await Promise.all(rows.map((r) => prisma.notification.update({ where: { id: r.id }, data: { readRoles: add(r.readRoles, sc.roleKey) } })));
    return NextResponse.json({ success: true, marked: rows.length });
  } catch (error) {
    console.error("[PATCH_NOTIFICATIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const restaurant = await prisma.restaurant.findUnique({ where: { id: session.restaurantId } });

    if (!restaurant) {
      console.error("[POST_NOTIFICATIONS] invalid session restaurant", {
        restaurantId: session.restaurantId,
        restaurantSlug: session.restaurantSlug,
        session,
      });
      return NextResponse.json({ error: "Invalid session restaurant" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const message = String(body?.message || "").trim();

    let targets: string[] = [];
    if (Array.isArray(body?.targets)) {
      targets = body.targets.map(String);
    } else if (typeof body?.targets === "string") {
      targets = [body.targets];
    } else if (typeof body?.target === "string") {
      targets = [body.target];
    }

    const validTargets = targets.filter((target) => ["WAITER", "KITCHEN", "BOTH", "OWNER"].includes(target));
    if (!message || validTargets.length === 0) {
      return NextResponse.json(
        { error: "Invalid announcement payload", details: { message, targets, body } },
        { status: 400 }
      );
    }

    const recipientRole = validTargets.includes("BOTH")
      ? "BOTH"
      : validTargets.includes("OWNER")
      ? "OWNER"
      : validTargets.includes("WAITER")
      ? "WAITER"
      : validTargets.includes("KITCHEN")
      ? "KITCHEN"
      : validTargets[0];

    const targetLabel = recipientRole === "BOTH"
      ? "All"
      : recipientRole === "WAITER"
      ? "Waiter"
      : recipientRole === "OWNER"
      ? "Owner"
      : recipientRole === "KITCHEN"
      ? "Kitchen"
      : "All";

    const announcement = await createNotification({
      restaurantId: session.restaurantId,
      restaurantSlug: restaurant.slug,
      type: "staff_announcement",
      recipientRole,
      title: `Announcement to ${targetLabel} sent`,
      description: message,
    });

    if (!announcement) {
      return NextResponse.json(
        { error: "Failed to create announcement. Restaurant not found or invalid notification configuration." },
        { status: 500 }
      );
    }

    // Also send a confirmation notification to the sender
    const senderRole = session.selectedRole || session.role;
    await createNotification({
      restaurantId: session.restaurantId,
      restaurantSlug: restaurant.slug,
      type: "announcement_sent",
      recipientRole: senderRole,
      title: "Announcement sent",
      description: `Your announcement to ${targetLabel} was sent successfully.`,
    });

    return NextResponse.json({ success: true, recipientRole, targetLabel });
  } catch (error) {
    console.error("[POST_NOTIFICATIONS]", error);
    const message = error instanceof Error ? error.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** Remove from MY list: one (?id=...) or all of them. Other roles keep theirs. Old removed rows are purged. */
export async function DELETE(request: NextRequest) {
  try {
    const sc = await scope(request);
    if (!sc) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const id = request.nextUrl.searchParams.get("id");
    const rows = await prisma.notification.findMany({ where: { ...sc.where, ...(id ? { id } : {}) } as never, select: { id: true, hiddenRoles: true, readRoles: true } });
    await Promise.all(rows.map((r) => prisma.notification.update({ where: { id: r.id }, data: { hiddenRoles: add(r.hiddenRoles, sc.roleKey), readRoles: add(r.readRoles, sc.roleKey) } })));
    await prisma.notification.deleteMany({ where: { restaurantId: sc.restaurantId, createdAt: { lt: new Date(Date.now() - 14 * 86_400_000) } } });
    return NextResponse.json({ success: true, removed: rows.length });
  } catch (error) {
    console.error("[DELETE_NOTIFICATIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
