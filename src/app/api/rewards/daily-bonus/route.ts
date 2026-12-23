import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const COOLDOWN_MS = 24 * 60 * 60 * 1000;
const BASE_BONUS = BigInt(250);
const STREAK_STEP = BigInt(50);
const MAX_STREAK_BONUS = BigInt(500);

export async function POST() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext(${`daily:${userId}`}))
      `;

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, coinBalance: true },
      });

      if (!user) {
        return { kind: "NOT_FOUND" as const };
      }

      const lastClaim = await tx.walletLedger.findFirst({
        where: { userId, type: "DAILY_BONUS" },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });

      const now = Date.now();
      if (lastClaim) {
        const nextClaimMs = lastClaim.createdAt.getTime() + COOLDOWN_MS;
        if (now < nextClaimMs) {
          return {
            kind: "COOLDOWN" as const,
            nextClaimAt: new Date(nextClaimMs).toISOString(),
          };
        }
      }

      const withinStreakWindow =
        lastClaim !== null && now - lastClaim.createdAt.getTime() <= COOLDOWN_MS * 2;

      const priorBonusCount = withinStreakWindow
        ? await tx.walletLedger.count({
            where: {
              userId,
              type: "DAILY_BONUS",
              createdAt: {
                gte: new Date(now - COOLDOWN_MS * 7),
              },
            },
          })
        : 0;

      const streakBonus = STREAK_STEP * BigInt(Math.min(priorBonusCount, 5));
      const bonusCoins =
        BASE_BONUS + streakBonus > MAX_STREAK_BONUS
          ? MAX_STREAK_BONUS
          : BASE_BONUS + streakBonus;

      const newBalance = user.coinBalance + bonusCoins;

      await tx.user.update({
        where: { id: userId },
        data: { coinBalance: newBalance },
      });

      const entry = await tx.walletLedger.create({
        data: {
          userId,
          type: "DAILY_BONUS",
          amount: bonusCoins,
          balanceAfter: newBalance,
        },
        select: { createdAt: true },
      });

      return {
        kind: "CLAIMED" as const,
        bonusCoins: bonusCoins.toString(),
        newBalance: newBalance.toString(),
        nextClaimAt: new Date(entry.createdAt.getTime() + COOLDOWN_MS).toISOString(),
      };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (result.kind === "COOLDOWN") {
      return NextResponse.json(
        { error: "Daily bonus not ready yet", nextClaimAt: result.nextClaimAt },
        { status: 429 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      return NextResponse.json(
        { error: "Database transaction failed", code: err.code },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
