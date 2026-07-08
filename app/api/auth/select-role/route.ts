import { NextRequest, NextResponse } from "next/server";
import { getSession, signToken } from "@/lib/auth";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { createNotification } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { role, adminPassword, staffCode } = body;

    if (!role || !["RESTAURANT_OWNER", "ADMIN", "KITCHEN", "WAITER", "CLIENT"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    // If selecting ADMIN role, validate the admin password
    if (role === "ADMIN") {
      if (!adminPassword) {
        return NextResponse.json({ error: "Admin password is required" }, { status: 400 });
      }

      const restaurant = await prisma.restaurant.findUnique({
        where: { id: session.restaurantId ?? "" },
      });

      if (!restaurant || restaurant.adminPassword !== adminPassword) {
        return NextResponse.json({ error: "Invalid admin password" }, { status: 403 });
      }
    }

    // If selecting KITCHEN or WAITER role, validate their code if configured
    if (role === "KITCHEN" || role === "WAITER") {
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: session.restaurantId ?? "" },
      });

      if (!restaurant) {
        return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
      }

      const requiredCode = role === "KITCHEN" ? restaurant.kitchenCode : restaurant.waiterCode;

      if (requiredCode && requiredCode.trim()) {
        if (!staffCode) {
          return NextResponse.json({ error: `${role === "KITCHEN" ? "Kitchen" : "Waiter"} code is required`, codeRequired: true }, { status: 400 });
        }

        if (staffCode.trim() !== requiredCode.trim()) {
          return NextResponse.json({ error: `Invalid ${role === "KITCHEN" ? "kitchen" : "waiter"} code` }, { status: 403 });
        }
      }
    }

    // Update session with selected role
    const newSession = {
      ...session,
      selectedRole: role,
    };

    const token = await signToken(newSession);
    const cookieStore = await cookies();
    cookieStore.set("naklo_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    if ((role === "KITCHEN" || role === "WAITER") && session.restaurantId) {
      await createNotification({
        restaurantId: session.restaurantId,
        type: "staff_login",
        recipientRole: "OWNER",
        title: "Staff Login",
        description:
          role === "KITCHEN"
            ? "Kitchen staff accessed KDS"
            : "Waiter staff accessed POS",
      });
    }

    // Redirect based on selected role
    let redirect = "/dashboard";
    if (role === "KITCHEN") {
      redirect = "/kitchen/display";
    } else if (role === "WAITER") {
      redirect = "/pos";
    } else if (role === "CLIENT") {
      redirect = "/menu";
    }

    return NextResponse.json({ success: true, redirect });
  } catch (error: any) {
    console.error("[SELECT_ROLE]", error);
    return NextResponse.json({ error: "Failed to select role" }, { status: 500 });
  }
}
