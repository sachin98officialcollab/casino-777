import crypto from "crypto";

type SymbolKey = "7" | "BAR" | "BELL" | "CHERRY" | "LEMON";

interface ReelSymbol {
  key: SymbolKey;
  weight: number;
}

const REEL_SYMBOLS: ReelSymbol[] = [
  { key: "7", weight: 5 },
  { key: "BAR", weight: 10 },
  { key: "BELL", weight: 18 },
  { key: "CHERRY", weight: 30 },
  { key: "LEMON", weight: 37 },
];

const TOTAL_WEIGHT = REEL_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);

function pickWeightedSymbol(): SymbolKey {
  const roll = crypto.randomInt(0, TOTAL_WEIGHT);
  let cumulative = 0;

  for (const symbol of REEL_SYMBOLS) {
    cumulative += symbol.weight;
    if (roll < cumulative) return symbol.key;
  }
  return "LEMON";
}

function spinReels(): [SymbolKey, SymbolKey, SymbolKey] {
  return [pickWeightedSymbol(), pickWeightedSymbol(), pickWeightedSymbol()];
}

function evaluateSpin(reels: [SymbolKey, SymbolKey, SymbolKey], bet: number) {
  const [a, b, c] = reels;

  if (a === "7" && b === "7" && c === "7") {
    return { multiplier: 50, payout: bet * 50, tier: "JACKPOT_777" };
  }
  if (a === "BAR" && b === "BAR" && c === "BAR") {
    return { multiplier: 20, payout: bet * 20, tier: "TRIPLE_BAR" };
  }
  if (a === "BELL" && b === "BELL" && c === "BELL") {
    return { multiplier: 10, payout: bet * 10, tier: "TRIPLE_BELL" };
  }
  if (a === "CHERRY" && b === "CHERRY" && c === "CHERRY") {
    return { multiplier: 5, payout: bet * 5, tier: "TRIPLE_CHERRY" };
  }
  if (a === "LEMON" && b === "LEMON" && c === "LEMON") {
    return { multiplier: 3, payout: bet * 3, tier: "TRIPLE_LEMON" };
  }

  const cherryCount = reels.filter((r) => r === "CHERRY").length;
  if (cherryCount === 2) {
    return { multiplier: 2, payout: bet * 2, tier: "DOUBLE_CHERRY" };
  }

  return { multiplier: 0, payout: 0, tier: "MISS" };
}

function main() {
  const spins = Number(process.argv[2] ?? 100_000);
  const bet = Number(process.argv[3] ?? 100);

  if (!Number.isFinite(spins) || spins <= 0 || !Number.isFinite(bet) || bet <= 0) {
    console.error("Usage: npx tsx scripts/sim-rtp.ts [spins=100000] [bet=100]");
    process.exit(1);
  }

  let totalWagered = 0;
  let totalReturned = 0;
  let winningSpins = 0;

  const counts: Record<string, number> = {
    JACKPOT_777: 0,
    TRIPLE_BAR: 0,
    TRIPLE_BELL: 0,
    TRIPLE_CHERRY: 0,
    TRIPLE_LEMON: 0,
    DOUBLE_CHERRY: 0,
    MISS: 0,
  };

  const start = performance.now();

  for (let i = 0; i < spins; i++) {
    const reels = spinReels();
    const { payout, tier } = evaluateSpin(reels, bet);
    totalWagered += bet;
    totalReturned += payout;
    if (payout > 0) winningSpins++;
    counts[tier] = (counts[tier] ?? 0) + 1;
  }

  const elapsedMs = (performance.now() - start).toFixed(1);
  const rtpPercent = (totalReturned / totalWagered) * 100;
  const hitRatePercent = (winningSpins / spins) * 100;
  const houseEdgePercent = 100 - rtpPercent;

  console.log("=== Casino 777 RTP Simulation ===");
  console.log(`Spins:         ${spins.toLocaleString()}`);
  console.log(`Bet / spin:    ${bet.toLocaleString()}`);
  console.log(`Total wagered: ${totalWagered.toLocaleString()}`);
  console.log(`Total payout:  ${totalReturned.toLocaleString()}`);
  console.log(`Observed RTP:  ${rtpPercent.toFixed(2)}%`);
  console.log(`House edge:    ${houseEdgePercent.toFixed(2)}%`);
  console.log(`Hit frequency: ${hitRatePercent.toFixed(2)}%`);
  console.log(`Runtime:       ${elapsedMs} ms`);
  console.log("\nOutcome breakdown:");

  for (const [tier, count] of Object.entries(counts)) {
    const pct = ((count / spins) * 100).toFixed(3);
    console.log(`  ${tier.padEnd(15)} ${count.toLocaleString().padStart(8)} (${pct}%)`);
  }
}

main();
