"use client";

import { useEffect, useState } from "react";

interface DailyBonusButtonProps {
  initialNextClaimAt: string | null;
  onClaimed?: (payload: {
    bonusCoins: string;
    newBalance: string;
    nextClaimAt: string;
  }) => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function DailyBonusButton({
  initialNextClaimAt,
  onClaimed,
}: DailyBonusButtonProps) {
  const [nextClaimAt, setNextClaimAt] = useState<string | null>(initialNextClaimAt);
  const [tickMs, setTickMs] = useState<number>(() => Date.now());
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!nextClaimAt) return;
    const id = window.setInterval(() => {
      setTickMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [nextClaimAt]);

  const targetMs = nextClaimAt ? new Date(nextClaimAt).getTime() : 0;
  const remainingMs = nextClaimAt ? Math.max(0, targetMs - tickMs) : 0;
  const isReady = remainingMs === 0;

  async function handleClaim() {
    if (claiming || !isReady) return;
    setClaiming(true);
    setMessage(null);
    try {
      const res = await fetch("/api/rewards/daily-bonus", { method: "POST" });
      const data = (await res.json()) as {
        bonusCoins?: string;
        newBalance?: string;
        nextClaimAt?: string;
        error?: string;
      };
      if (res.ok && data.bonusCoins && data.newBalance && data.nextClaimAt) {
        setNextClaimAt(data.nextClaimAt);
        setTickMs(Date.now());
        setMessage(`Claimed +${data.bonusCoins} coins`);
        onClaimed?.({
          bonusCoins: data.bonusCoins,
          newBalance: data.newBalance,
          nextClaimAt: data.nextClaimAt,
        });
      } else {
        if (data.nextClaimAt) setNextClaimAt(data.nextClaimAt);
        setMessage(data.error ?? "Unable to claim bonus");
      }
    } catch {
      setMessage("Network error while claiming bonus");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClaim}
        disabled={claiming || !isReady}
        className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {claiming
          ? "Claiming..."
          : isReady
            ? "Claim Daily Bonus"
            : `Next Bonus in ${formatCountdown(remainingMs)}`}
      </button>
      {message ? <p className="text-xs text-amber-300">{message}</p> : null}
    </div>
  );
}
