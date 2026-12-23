"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Gift,
  History,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";

export interface LedgerEntryDTO {
  id: string;
  type: string;
  amount: string;
  balanceAfter: string;
  referenceId: string | null;
  createdAt: string;
}

interface WalletLedgerHistoryProps {
  userId: string;
  initialEntries?: LedgerEntryDTO[];
  refreshToken?: number;
}

type FilterKey = "ALL" | "SPINS" | "BONUSES" | "IAP_PURCHASE";

const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "SPINS", label: "Spins" },
  { key: "BONUSES", label: "Bonuses" },
  { key: "IAP_PURCHASE", label: "IAP Credits" },
];

function getTypeMeta(type: string) {
  switch (type) {
    case "IAP_PURCHASE":
      return {
        label: "Coin Pack Purchase",
        badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-300",
        Icon: ShoppingBag,
      };
    case "DAILY_BONUS":
      return {
        label: "Daily Bonus",
        badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
        Icon: Gift,
      };
    case "STARTER_BONUS":
      return {
        label: "Starter Grant",
        badgeClass: "border-sky-500/30 bg-sky-500/10 text-sky-300",
        Icon: Coins,
      };
    case "SPIN_WIN":
      return {
        label: "Slot 777 Win",
        badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
        Icon: ArrowDownLeft,
      };
    case "SPIN_BET":
    default:
      return {
        label: "Slot 777 Bet",
        badgeClass: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
        Icon: ArrowUpRight,
      };
  }
}

export default function WalletLedgerHistory({
  userId,
  initialEntries = [],
  refreshToken = 0,
}: WalletLedgerHistoryProps) {
  const [entries, setEntries] = useState<LedgerEntryDTO[]>(initialEntries);
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [loading, setLoading] = useState(initialEntries.length === 0);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = useCallback(
    async (activeFilter: FilterKey) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ userId, limit: "30" });
        if (activeFilter === "IAP_PURCHASE") {
          params.set("type", "IAP_PURCHASE");
        }

        const res = await fetch(`/api/wallet/ledger?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load ledger");
        }

        const rows: LedgerEntryDTO[] = data.entries ?? [];
        const filtered =
          activeFilter === "SPINS"
            ? rows.filter((r) => r.type === "SPIN_BET" || r.type === "SPIN_WIN")
            : activeFilter === "BONUSES"
              ? rows.filter(
                  (r) => r.type === "DAILY_BONUS" || r.type === "STARTER_BONUS"
                )
              : rows;

        setEntries(filtered);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Could not load ledger");
      } finally {
        setLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ limit: "25" });
    if (filter !== "ALL") params.set("type", filter);
    fetch(`/api/wallet/ledger?${params.toString()}`)
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as { entries?: unknown[] };
        if (active && Array.isArray(data.entries)) {
          setEntries(data.entries as typeof entries);
          setLoading(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [filter, refreshToken]);

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 text-white">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
            Wallet Ledger
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                filter === tab.key
                  ? "bg-amber-500 text-black"
                  : "border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => void loadLedger(filter)}
            aria-label="Refresh wallet ledger"
            className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-300 transition hover:bg-zinc-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </p>
      )}

      {loading && entries.length === 0 ? (
        <div className="space-y-2">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className="h-14 animate-pulse rounded-xl border border-zinc-800 bg-zinc-950/70"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="rounded-xl border border-zinc-800 bg-zinc-950/50 py-6 text-center text-xs text-zinc-400">
          No ledger entries for this filter yet.
        </p>
      ) : (
        <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800 bg-zinc-950/70">
          {entries.map((entry) => {
            const amountBig = BigInt(entry.amount);
            const isCredit = amountBig >= BigInt(0);
            const meta = getTypeMeta(entry.type);
            const Icon = meta.Icon;

            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-100">
                      {meta.label}
                    </p>
                    <p className="truncate font-mono text-[11px] text-zinc-500">
                      {new Date(entry.createdAt).toLocaleString()}
                      {entry.referenceId ? ` · ${entry.referenceId}` : ""}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono">
                  <p
                    className={`font-bold ${
                      isCredit ? "text-emerald-400" : "text-rose-300"
                    }`}
                  >
                    {isCredit ? "+" : ""}
                    {amountBig.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Bal: {BigInt(entry.balanceAfter).toLocaleString()}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
