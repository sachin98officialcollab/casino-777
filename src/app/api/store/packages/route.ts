import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const packages = await prisma.coinPackage.findMany({
      where: { isActive: true },
      orderBy: { priceInr: "asc" },
    });

    return NextResponse.json({
      packages: packages.map((pkg) => ({
        id: pkg.id,
        sku: pkg.sku,
        name: pkg.name,
        coins: pkg.coins.toString(),
        priceInr: pkg.priceInr,
      })),
    });
  } catch (err) {
    console.error("Packages fetch error:", err);
    return NextResponse.json(
      { error: "Failed to load coin packages" },
      { status: 500 }
    );
  }
}
