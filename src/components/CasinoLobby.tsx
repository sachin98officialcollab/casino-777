"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, ShoppingBag } from "lucide-react";
import DailyBonusButton from "@/components/DailyBonusButton";
import Slot777Machine from "@/components/Slot777Machine";
import WalletLedgerHistory from "@/components/WalletLedgerHistory";

interface CasinoLobbyProps {
  userId: string;
  userEmail: string;
  initialBalance: string;
  initialNextClaimAt: string | null;
}

export default function CasinoLobby({
  userId,
  userEmail,
  initialBalance,
  initialNextClaimAt,
}: CasinoLobbyProps) {
  const router = useRouter();
  const [balanceKey, setBalanceKey] = useState(0);
  const [balance, setBalance] = useState(initialBalance);
  const [refreshToken, setRefreshToken] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-amber-400 uppercase">
              Active Session
            </p>
            <h1 className="text-lg font-bold">{userEmail}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <DailyBonusButton
              initialNextClaimAt={initialNextClaimAt}
              onClaimed={({ newBalance }) => {
                setBalance(newBalance);
                setBalanceKey((prev) => prev + 1);
                setRefreshToken((prev) => prev + 1);
              }}
            />

            <Link
              href="/store"
              className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300 transition hover:bg-amber-500/20"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Coin Store</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </button>
          </div>
        </header>

        <Slot777Machine
          key={`${userId}-${balanceKey}`}
          userId={userId}
          initialBalance={balance}
          onSpinSettled={({ newBalance }) => {
            setBalance(newBalance);
            setRefreshToken((prev) => prev + 1);
          }}
        />

        <WalletLedgerHistory userId={userId} refreshToken={refreshToken} />
      </div>
    </main>
  );
}
