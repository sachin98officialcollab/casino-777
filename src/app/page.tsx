import { redirect } from "next/navigation";
import CasinoLobby from "@/components/CasinoLobby";
import { getSessionUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const userId = await getSessionUserId();
  if (!userId) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      coinBalance: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  const latestBonus = await prisma.walletLedger.findFirst({
    where: {
      userId: user.id,
      type: "DAILY_BONUS",
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });

  const nextClaimAt = latestBonus
    ? new Date(latestBonus.createdAt.getTime() + 24 * 60 * 60 * 1000).toISOString()
    : null;

  return (
    <CasinoLobby
      userId={user.id}
      userEmail={user.email}
      initialBalance={user.coinBalance.toString()}
      initialNextClaimAt={nextClaimAt}
    />
  );
}
