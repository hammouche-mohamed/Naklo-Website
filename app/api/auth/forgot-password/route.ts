import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // Don't reveal if email exists or not
    if (!user) {
      return NextResponse.json({
        success: true,
        message: "If that email exists, a reset link has been sent.",
      });
    }

    // Generate a random temp password
    const tempPassword = randomBytes(4).toString("hex").toUpperCase(); // e.g. "A3F7B2C1"
    const hashed = await bcrypt.hash(tempPassword, 12);

    // Update user password directly (dev mode — no email)
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashed },
    });

    // In production you'd send an email. For now, return the temp password directly.
    return NextResponse.json({
      success: true,
      // Only returned in dev mode
      tempPassword: process.env.NODE_ENV !== "production" ? tempPassword : undefined,
      message: `Password reset. Your new temporary password is shown below. Please change it after login.`,
    });
  } catch (error) {
    console.error("[FORGOT_PASSWORD]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
