import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const restaurants = await prisma.restaurant.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        users: { where: { role: "RESTAURANT_OWNER" } },
        _count: { select: { orders: true } },
      },
    });

    return NextResponse.json({ success: true, restaurants });
  } catch (error) {
    console.error("[GET_RESTAURANTS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session || session.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, ownerName, ownerEmail } = body;

    if (!name || !ownerName || !ownerEmail) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Check if email exists
    const existing = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (existing) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 });
    }

    // Generate slug
    let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const existingSlug = await prisma.restaurant.findUnique({ where: { slug } });
    if (existingSlug) {
      slug += "-" + Date.now().toString().slice(-4);
    }

    // Generate temp password
    const tempPassword = randomBytes(4).toString("hex").toUpperCase();
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    const restaurant = await prisma.restaurant.create({
      data: {
        name,
        slug,
        // Default staff access codes — owner can change these from the Staff page
        kitchenCode: `KITCHEN-${slug.slice(0, 6).toUpperCase()}`,
        waiterCode: `WAITER-${slug.slice(0, 6).toUpperCase()}`,
        users: {
          create: {
            email: ownerEmail,
            name: ownerName,
            passwordHash,
            role: "RESTAURANT_OWNER",
          },
        },
        settings: {
          create: {},
        },
      },
    });

    return NextResponse.json({
      success: true,
      restaurant,
      credentials: { email: ownerEmail, password: tempPassword },
    });
  } catch (error) {
    console.error("[POST_RESTAURANT]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
