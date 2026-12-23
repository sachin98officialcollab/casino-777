"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onDemoLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Demo sign-in failed");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-950 text-white p-6">
      <form
        onSubmit={onDemoLogin}
        className="w-full max-w-sm space-y-4 rounded-xl border border-neutral-800 bg-neutral-900 p-6"
      >
        <h1 className="text-xl font-semibold">Casino 777 Sign In</h1>
        <p className="text-sm text-neutral-400">
          Continue with the seeded demo account (<code>demo@casino777.local</code>).
        </p>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-amber-500 py-2 text-sm font-medium text-black disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Continue as Demo User"}
        </button>
        <div className="pt-2 text-center text-xs text-neutral-400">
          <Link href="/store" className="underline hover:text-white">
            Browse Coin Store
          </Link>
        </div>
      </form>
    </main>
  );
}
