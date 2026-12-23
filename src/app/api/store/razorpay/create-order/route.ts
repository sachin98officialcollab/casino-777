import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let sku = "";
  try {
    const body = (await req.json()) as { sku?: unknown };
    if (typeof body?.sku === "string") {
      sku = body.sku.trim();
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!sku) {
    return NextResponse.json({ error: "sku is required" }, { status: 400 });
  }

  const pkg = await prisma.coinPackage.findFirst({
    where: { sku, isActive: true },
  });

  if (!pkg) {
    return NextResponse.json(
      { error: "Coin package not found" },
      { status: 404 }
    );
  }

  const amountPaise = pkg.priceInr * 100;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return NextResponse.json(
      { error: "Razorpay keys are not configured" },
      { status: 500 }
    );
  }

  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: `c777_${userId.slice(0, 8)}_${Date.now()}`,
      notes: {
        userId,
        sku: pkg.sku,
        coins: pkg.coins.toString(),
      },
    }),
  });

  if (!rzpRes.ok) {
    return NextResponse.json(
      { error: "Failed to create Razorpay order" },
      { status: 502 }
    );
  }

  const rzpOrder = (await rzpRes.json()) as RazorpayOrderResponse;

  const order = await prisma.coinOrder.create({
    data: {
      userId,
      packageId: pkg.id,
      provider: "RAZORPAY",
      providerOrderId: rzpOrder.id,
      amountPaise,
      coinsGranted: pkg.coins,
      status: "CREATED",
    },
    select: {
      id: true,
      providerOrderId: true,
      amountPaise: true,
      coinsGranted: true,
      status: true,
    },
  });

  return NextResponse.json({
    keyId,
    orderId: order.providerOrderId,
    amount: order.amountPaise,
    currency: "INR",
    coins: order.coinsGranted.toString(),
    packageName: pkg.name,
  });
}
