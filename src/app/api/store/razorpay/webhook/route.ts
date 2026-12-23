import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        status?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
      };
    };
  };
}

function verifySignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let parsed: RazorpayWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const event = parsed.event ?? "";
  if (event !== "payment.captured" && event !== "order.paid") {
    return NextResponse.json({ received: true, ignored: event });
  }

  const payment = parsed.payload?.payment?.entity;
  const providerOrderId =
    payment?.order_id ?? parsed.payload?.order?.entity?.id ?? "";

  if (!providerOrderId) {
    return NextResponse.json({ error: "Missing order_id" }, { status: 400 });
  }

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext(${`rzp:${providerOrderId}`}))
      `;

      const order = await tx.coinOrder.findFirst({
        where: { providerOrderId },
      });

      if (!order) {
        return { kind: "ORDER_NOT_FOUND" as const };
      }

      if (order.status === "PAID") {
        return { kind: "ALREADY_PAID" as const };
      }

      if (
        typeof payment?.amount === "number" &&
        payment.amount !== order.amountPaise
      ) {
        return { kind: "AMOUNT_MISMATCH" as const };
      }

      const user = await tx.user.findUnique({
        where: { id: order.userId },
        select: { id: true, coinBalance: true },
      });

      if (!user) {
        return { kind: "USER_NOT_FOUND" as const };
      }

      const newBalance = user.coinBalance + order.coinsGranted;

      await tx.coinOrder.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paymentId: payment?.id ?? order.paymentId,
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { coinBalance: newBalance },
      });

      await tx.walletLedger.create({
        data: {
          userId: user.id,
          type: "RAZORPAY_COIN_PACK",
          amount: order.coinsGranted,
          balanceAfter: newBalance,
          referenceId: order.id,
        },
      });

      return { kind: "CREDITED" as const, newBalance: newBalance.toString() };
    });

    if (outcome.kind === "AMOUNT_MISMATCH") {
      return NextResponse.json({ error: "Amount mismatch" }, { status: 409 });
    }

    return NextResponse.json({ received: true, ...outcome });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      return NextResponse.json(
        { error: "Webhook transaction failed", code: err.code },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
