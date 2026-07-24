import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";

export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let effectiveRole = session.selectedRole || session.role;
    const requestedRole = request.nextUrl.searchParams.get("role");
    if (requestedRole && ["WAITER", "KITCHEN"].includes(requestedRole)) {
      effectiveRole = requestedRole;
    }

    const where: any = { restaurantId: session.restaurantId };

    const isOwnerOrAdmin = ["RESTAURANT_OWNER", "ADMIN", "SUPER_ADMIN"].includes(effectiveRole || "");

    if (!isOwnerOrAdmin) {
      where.type = { not: "staff_login" };
      if (effectiveRole === "WAITER" || effectiveRole === "KITCHEN") {
        where.OR = [
          { recipientRole: null },
          { recipientRole: effectiveRole },
          { recipientRole: "BOTH" },
        ];
      } else {
        where.OR = [
          { recipientRole: null },
        ];
      }
    }

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    console.error("[GET_NOTIFICATIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { id, markAll } = body;

    if (markAll) {
      await prisma.notification.updateMany({
        where: { restaurantId: session.restaurantId, read: false },
        data: { read: true },
      });
    } else if (id) {
      await prisma.notification.updateMany({
        where: { id, restaurantId: session.restaurantId },
        data: { read: true },
      });
    } else {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    return NextResponse.json({ success: true });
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
    console.log("[POST_NOTIFICATIONS] incoming", {
      body,
      message,
      targets,
      validTargets,
      session: {
        role: session.role,
        restaurantId: session.restaurantId,
        selectedRole: session.selectedRole,
      },
    });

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

export async function DELETE(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.notification.deleteMany({
      where: { restaurantId: session.restaurantId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE_NOTIFICATIONS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
