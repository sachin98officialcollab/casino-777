"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { Coins, ShieldCheck, Sparkles } from "lucide-react";

interface CoinPackageDTO {
  id: string;
  sku: string;
  name: string;
  coins: string;
  priceInr: number; // paise
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

// Replace with your authenticated session userId
const DEMO_USER_ID = "demo_user_id";

export default function CoinStorePage() {
  const [packages, setPackages] = useState<CoinPackageDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePackageId, setActivePackageId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetch("/api/store/packages");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load packages");
        if (mounted) setPackages(data.packages ?? []);
      } catch (err: unknown) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load store");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleBuy(pkg: CoinPackageDTO) {
    setError(null);
    setMessage(null);

    if (!window.Razorpay) {
      setError("Razorpay checkout is still loading. Try again in a moment.");
      return;
    }

    setActivePackageId(pkg.id);

    try {
      const res = await fetch("/api/store/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: DEMO_USER_ID, packageId: pkg.id }),
      });

      const orderData = await res.json();
      if (!res.ok) {
        throw new Error(orderData.error || "Order creation failed");
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Casino 777 Social",
        description: `${BigInt(pkg.coins).toLocaleString()} Virtual Coins`,
        order_id: orderData.orderId,
        notes: { packageId: pkg.id, sku: pkg.sku },
        theme: { color: "#f59e0b" },
        handler: () => {
          // Coins are credited exclusively by the verified /api/store/razorpay/webhook
          setMessage(
            "Payment captured. Your virtual coins are being credited via verified webhook."
          );
          setActivePackageId(null);
        },
        modal: {
          ondismiss: () => {
            setActivePackageId(null);
          },
        },
      });

      rzp.open();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Checkout error");
      setActivePackageId(null);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />

      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Virtual Coin Store
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
              Refill Your 777 Bankroll
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Play-for-fun virtual coins only. Zero real-money withdrawals or cashouts.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span>Webhook-Verified Credit</span>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {message}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/70"
              />
            ))}
          </div>
        ) : packages.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-sm text-zinc-400">
            No active coin packages found. Seed `CoinPackage` rows in PostgreSQL first.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-3">
            {packages.map((pkg, idx) => {
              const isPopular = idx === packages.length - 1 && packages.length > 1;
              const isBusy = activePackageId === pkg.id;
              const rupees = (pkg.priceInr / 100).toFixed(0);

              return (
                <div
                  key={pkg.id}
                  className={`relative flex flex-col justify-between rounded-2xl border p-6 transition ${
                    isPopular
                      ? "border-amber-400/60 bg-gradient-to-b from-amber-500/10 to-zinc-900"
                      : "border-zinc-800 bg-zinc-900/80"
                  }`}
                >
                  {isPopular && (
                    <span className="mb-3 inline-flex w-fit items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-black">
                      <Sparkles className="h-3 w-3" /> BEST VALUE
                    </span>
                  )}

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      {pkg.name}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <Coins className="h-6 w-6 text-amber-400" />
                      <span className="font-mono text-2xl font-extrabold">
                        {BigInt(pkg.coins).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">SKU: {pkg.sku}</p>
                  </div>

                  <button
                    type="button"
                    disabled={activePackageId !== null}
                    onClick={() => handleBuy(pkg)}
                    className="mt-6 w-full rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-black transition hover:bg-amber-400 disabled:opacity-50"
                  >
                    {isBusy ? "Opening Razorpay..." : `Buy for ₹${rupees}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
