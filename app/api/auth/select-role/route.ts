import { NextRequest, NextResponse } from "next/server";
import { getSession, signToken } from "@/lib/auth";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { role, adminPassword } = body;

    if (!role || !["RESTAURANT_OWNER", "ADMIN", "KITCHEN", "WAITER"].includes(role)) {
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

    // Redirect based on selected role
    let redirect = "/dashboard";
    if (role === "KITCHEN") {
      redirect = "/kitchen/display";
    } else if (role === "WAITER") {
      redirect = "/pos";
    }

    return NextResponse.json({ success: true, redirect });
  } catch (error: any) {
    console.error("[SELECT_ROLE]", error);
    return NextResponse.json({ error: "Failed to select role" }, { status: 500 });
  }
}
