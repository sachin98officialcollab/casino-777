import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const REEL_STRIP = [
  "7", "CHERRY", "LEMON", "BAR", "CHERRY", "BELL", "LEMON", "CHERRY",
  "BAR", "LEMON", "CHERRY", "BELL", "LEMON", "BAR", "CHERRY", "LEMON",
  "BELL", "CHERRY", "LEMON", "BAR",
] as const;
type SymbolCode = (typeof REEL_STRIP)[number];

const PAYTABLE: Record<string, number> = {
  "7-7-7": 50,
  "BAR-BAR-BAR": 15,
  "BELL-BELL-BELL": 10,
  "CHERRY-CHERRY-CHERRY": 5,
  "LEMON-LEMON-LEMON": 3,
};

const ALLOWED_BETS = new Set([10, 25, 50, 100, 250, 500]);

function drawReels(): [SymbolCode, SymbolCode, SymbolCode] {
  return [
    REEL_STRIP[randomInt(0, REEL_STRIP.length)],
    REEL_STRIP[randomInt(0, REEL_STRIP.length)],
    REEL_STRIP[randomInt(0, REEL_STRIP.length)],
  ];
}

function evaluateMultiplier(reels: [SymbolCode, SymbolCode, SymbolCode]): number {
  const key = `${reels[0]}-${reels[1]}-${reels[2]}`;
  if (PAYTABLE[key]) return PAYTABLE[key];
  if (reels[0] === "7" && reels[1] === "7") return 4;
  if (reels[0] === "CHERRY" && reels[1] === "CHERRY") return 2;
  return 0;
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let betCoins = 10;
  try {
    const body = (await req.json()) as { betCoins?: unknown };
    if (typeof body?.betCoins === "number" && Number.isInteger(body.betCoins)) {
      betCoins = body.betCoins;
    }
  } catch {
    // Default to 10 when body is empty
  }

  if (!ALLOWED_BETS.has(betCoins)) {
    return NextResponse.json(
      { error: "Invalid betCoins denomination" },
      { status: 400 }
    );
  }

  const betBig = BigInt(betCoins);
  const reels = drawReels();
  const multiplier = evaluateMultiplier(reels);
  const payoutBig = betBig * BigInt(multiplier);

  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext(${userId}))
      `;

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, coinBalance: true },
      });

      if (!user) {
        return { kind: "NOT_FOUND" as const };
      }

      if (user.coinBalance < betBig) {
        return {
          kind: "INSUFFICIENT_FUNDS" as const,
          balance: user.coinBalance,
        };
      }

      const afterBet = user.coinBalance - betBig;
      const finalBalance = afterBet + payoutBig;

      await tx.user.update({
        where: { id: userId },
        data: { coinBalance: finalBalance },
      });

      await tx.walletLedger.create({
        data: {
          userId,
          type: "SLOT_777_BET",
          amount: -betBig,
          balanceAfter: afterBet,
        },
      });

      if (payoutBig > BigInt(0)) {
        await tx.walletLedger.create({
          data: {
            userId,
            type: "SLOT_777_WIN",
            amount: payoutBig,
            balanceAfter: finalBalance,
          },
        });
      }

      const round = await tx.gameRound.create({
        data: {
          userId,
          game: "SLOT_777",
          betAmount: betBig,
          winAmount: payoutBig,
          reels: JSON.stringify({ reels, multiplier }),
        },
      });

      return {
        kind: "OK" as const,
        roundId: round.id,
        reels,
        multiplier,
        betCoins,
        payoutCoins: payoutBig.toString(),
        newBalance: finalBalance.toString(),
      };
    });

    if (result.kind === "NOT_FOUND") {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (result.kind === "INSUFFICIENT_FUNDS") {
      return NextResponse.json(
        {
          error: "Insufficient coin balance",
          balance: result.balance.toString(),
        },
        { status: 409 }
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
