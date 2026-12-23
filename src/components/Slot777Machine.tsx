"use client";

import { useEffect, useRef, useState } from "react";
import { Coins, Sparkles, Volume2, VolumeX } from "lucide-react";
import { casinoAudio } from "@/lib/casino-audio";

type SymbolKey = "7" | "BAR" | "BELL" | "CHERRY" | "LEMON";

const SYMBOL_MAP: Record<SymbolKey, string> = {
  "7": "7️⃣",
  BAR: "🎰",
  BELL: "🔔",
  CHERRY: "🍒",
  LEMON: "🍋",
};

const ALL_SYMBOLS: SymbolKey[] = ["7", "BAR", "BELL", "CHERRY", "LEMON"];
const BET_OPTIONS = [10, 50, 100, 500, 1000];
const REEL_STOP_DELAYS_MS = [900, 1350, 1800] as const;

interface Slot777MachineProps {
  userId: string;
  initialBalance: string;
  onSpinSettled?: (payload: {
    newBalance: string;
    winAmount: string;
    multiplier: number;
    label: string;
  }) => void;
}

export default function Slot777Machine({
  userId,
  initialBalance,
  onSpinSettled,
}: Slot777MachineProps) {
  const [balance, setBalance] = useState<string>(initialBalance);
  const [bet, setBet] = useState<number>(50);
  const [reels, setReels] = useState<[SymbolKey, SymbolKey, SymbolKey]>([
    "7",
    "7",
    "7",
  ]);
  const [reelSpinning, setReelSpinning] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [spinning, setSpinning] = useState(false);
  const [muted, setMuted] = useState(false);
  const [statusLabel, setStatusLabel] = useState("READY TO SPIN");
  const [lastWin, setLastWin] = useState<string>("0");
  const [error, setError] = useState<string | null>(null);

  const intervalsRef = useRef<Array<ReturnType<typeof setInterval> | null>>([
    null,
    null,
    null,
  ]);
  const timeoutsRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  function clearSpinTimers() {
    intervalsRef.current.forEach((id, idx) => {
      if (id) clearInterval(id);
      intervalsRef.current[idx] = null;
    });
    timeoutsRef.current.forEach((id) => clearTimeout(id));
    timeoutsRef.current = [];
  }

  useEffect(() => {
    return () => clearSpinTimers();
  }, []);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    casinoAudio.setMuted(next);
  }

  async function handleSpin() {
    if (spinning) return;
    clearSpinTimers();

    setError(null);
    setLastWin("0");
    setSpinning(true);
    setReelSpinning([true, true, true]);
    setStatusLabel("SPINNING...");

    ([0, 1, 2] as const).forEach((idx) => {
      intervalsRef.current[idx] = setInterval(() => {
        const nextSym =
          ALL_SYMBOLS[Math.floor(Math.random() * ALL_SYMBOLS.length)];
        setReels((prev) => {
          const copy: [SymbolKey, SymbolKey, SymbolKey] = [...prev] as [
            SymbolKey,
            SymbolKey,
            SymbolKey,
          ];
          copy[idx] = nextSym;
          return copy;
        });
        if (idx === 0) {
          casinoAudio.playSpinTick();
        }
      }, 85 + idx * 15);
    });

    try {
      const res = await fetch("/api/games/slot-777/spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, betAmount: bet }),
      });

      const data = await res.json();
      if (!res.ok) {
        clearSpinTimers();
        setReelSpinning([false, false, false]);
        setSpinning(false);
        setError(data.error || "Spin failed");
        setStatusLabel("TRY AGAIN");
        return;
      }

      const finalReels = data.reels as [SymbolKey, SymbolKey, SymbolKey];

      ([0, 1, 2] as const).forEach((idx) => {
        const timer = setTimeout(() => {
          const intervalId = intervalsRef.current[idx];
          if (intervalId) {
            clearInterval(intervalId);
            intervalsRef.current[idx] = null;
          }

          setReels((prev) => {
            const copy: [SymbolKey, SymbolKey, SymbolKey] = [...prev] as [
              SymbolKey,
              SymbolKey,
              SymbolKey,
            ];
            copy[idx] = finalReels[idx];
            return copy;
          });

          setReelSpinning((prev) => {
            const copy: [boolean, boolean, boolean] = [...prev] as [
              boolean,
              boolean,
              boolean,
            ];
            copy[idx] = false;
            return copy;
          });

          casinoAudio.playReelStop(idx);

          if (idx === 2) {
            setBalance(data.newBalance);
            setLastWin(data.winAmount);
            setStatusLabel(data.label);
            setSpinning(false);

            const multiplier = Number(data.multiplier ?? 0);
            if (BigInt(data.winAmount) > BigInt(0)) {
              casinoAudio.playWinFanfare(multiplier);
            }

            onSpinSettled?.({
              newBalance: data.newBalance,
              winAmount: data.winAmount,
              multiplier,
              label: data.label,
            });
          }
        }, REEL_STOP_DELAYS_MS[idx]);

        timeoutsRef.current.push(timer);
      });
    } catch {
      clearSpinTimers();
      setReelSpinning([false, false, false]);
      setSpinning(false);
      setError("Network error. Please try again.");
      setStatusLabel("ERROR");
    }
  }

  const isWin = BigInt(lastWin) > BigInt(0);

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-amber-500/30 bg-zinc-950 p-6 text-white shadow-2xl">
      <div className="mb-6 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-wider text-amber-400">
            CASINO 777
          </h2>
          <p className="text-xs text-zinc-400">Play-for-fun virtual coins</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
            className="rounded-full border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 transition hover:bg-zinc-800"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-zinc-500" />
            ) : (
              <Volume2 className="h-4 w-4 text-amber-400" />
            )}
          </button>

          <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2">
            <Coins className="h-4 w-4 text-amber-400" />
            <span className="font-mono font-semibold">
              {BigInt(balance).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-3 rounded-xl border border-zinc-800 bg-gradient-to-b from-zinc-900 to-black p-4">
        {reels.map((symbol, i) => {
          const isReelActive = reelSpinning[i];
          return (
            <div
              key={i}
              className={`flex h-24 items-center justify-center rounded-lg border bg-zinc-900 text-5xl shadow-inner transition-all duration-150 ${
                isReelActive
                  ? "scale-95 border-amber-500/20 blur-[1px]"
                  : "scale-100 border-amber-400/50 ring-1 ring-amber-400/20"
              }`}
            >
              {SYMBOL_MAP[symbol]}
            </div>
          );
        })}
      </div>

      <div
        className={`mb-5 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-bold tracking-wide ${
          isWin
            ? "border border-emerald-500/30 bg-emerald-500/20 text-emerald-400"
            : "border border-zinc-800 bg-zinc-900 text-zinc-300"
        }`}
      >
        {isWin && <Sparkles className="h-4 w-4" />}
        <span>
          {statusLabel}
          {isWin ? ` (+${BigInt(lastWin).toLocaleString()})` : ""}
        </span>
      </div>

      <div className="mb-5">
        <p className="mb-2 text-xs font-medium tracking-wider text-zinc-400 uppercase">
          Select Bet
        </p>
        <div className="grid grid-cols-5 gap-2">
          {BET_OPTIONS.map((amount) => (
            <button
              key={amount}
              type="button"
              disabled={spinning}
              onClick={() => setBet(amount)}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                bet === amount
                  ? "bg-amber-500 text-black"
                  : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {amount}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mb-3 text-center text-xs text-red-400">{error}</p>
      )}

      <button
        type="button"
        onClick={handleSpin}
        disabled={spinning}
        className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 text-base font-extrabold tracking-widest text-black shadow-lg transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
      >
        {spinning ? "SPINNING..." : `SPIN (${bet} COINS)`}
      </button>
    </div>
  );
}
