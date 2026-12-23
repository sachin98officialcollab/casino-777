import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { COOKIE_NAME, createSessionToken } from "@/lib/auth";

export async function POST() {
  try {
    const user = await prisma.user.findUnique({
      where: { email: "demo@casino777.local" },
      select: { id: true, email: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Demo user not found in database" },
        { status: 404 }
      );
    }

    const token = createSessionToken(user.id);
    const res = NextResponse.json({ ok: true, email: user.email });

    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60,
    });

    return res;
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json(
      { error: "Failed to create demo session" },
      { status: 500 }
    );
  }
}
