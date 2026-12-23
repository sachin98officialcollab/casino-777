"use client";

import { useState, useSyncExternalStore } from "react";

const STORAGE_KEY = "casino777_18plus_confirmed";

const emptySubscribe = () => () => {};

function readStoredConfirmation(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export default function SocialCasinoGate() {
  const [confirmed, setConfirmed] = useState(false);

  const storedConfirmed = useSyncExternalStore(
    emptySubscribe,
    readStoredConfirmation,
    () => true
  );

  if (confirmed || storedConfirmed) {
    return null;
  }

  function handleAccept() {
    try {
      window.localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Ignore storage access errors in restricted browsers
    }
    setConfirmed(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
          18+ Social Casino Notice
        </p>
        <h2 className="mt-2 text-xl font-bold">Play for Fun Only</h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Casino 777 is a free-to-play social casino for entertainment. Virtual coins
          have no real-world monetary value, cannot be redeemed for cash or prizes,
          and practice does not imply future real-money gambling success.
        </p>
        <button
          type="button"
          onClick={handleAccept}
          className="mt-5 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
        >
          I am 18+ — Enter Casino 777
        </button>
      </div>
    </div>
  );
}
