import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { signToken, COOKIE_NAME } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        restaurant: { select: { id: true, slug: true, name: true, active: true } },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    if (user.restaurant && !user.restaurant.active) {
      return NextResponse.json(
        { error: "Your restaurant account has been suspended. Please contact Naklo support." },
        { status: 403 }
      );
    }

    const token = await signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      restaurantId: user.restaurantId ?? null,
      restaurantSlug: user.restaurant?.slug ?? null,
    });

    // Determine redirect based on role
    const redirectMap: Record<string, string> = {
      SUPER_ADMIN: "/admin-panel",
      RESTAURANT_OWNER: "/select-role",
    };
    const redirect = redirectMap[user.role] ?? "/dashboard";

    const response = NextResponse.json({
      success: true,
      redirect,
      user: { name: user.name, email: user.email, role: user.role },
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[LOGIN]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
