import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawLimit = Number(req.nextUrl.searchParams.get("limit") ?? "25");
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100)
    : 25;

  const entries = await prisma.walletLedger.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      type: true,
      amount: true,
      balanceAfter: true,
      referenceId: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    entries: entries.map((entry) => ({
      id: entry.id,
      type: entry.type,
      deltaCoins: entry.amount.toString(),
      balanceAfter: entry.balanceAfter.toString(),
      referenceId: entry.referenceId,
      createdAt: entry.createdAt.toISOString(),
    })),
  });
}
