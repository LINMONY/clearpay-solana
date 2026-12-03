import type {
  CheckStatus,
  PoolSummary,
  SafetyCheckItem,
  SafetyReport,
  SafetyVerdict,
  TopHolderItem,
} from "./types";

// Known regulated stablecoins & tokenized real-world assets on Solana where issuer freeze/mint control is legally required
export const REGULATED_SOLANA_MINTS = new Set<string>([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "C6oFsE8nXRDThzrMEQ5SxaNFGKoyyfWDDVPw37JKvPTe", // PAXG (wormhole/Solana)
  "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",  // NVDAx
  "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",  // TSLAx
  "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",  // SPYx
  "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",  // cbBTC
]);

export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";

export function estimateTradeSlippagePct(tradeUsd: number, liquidityUsd: number): number {
  if (!Number.isFinite(tradeUsd) || tradeUsd <= 0) return 0;
  if (!Number.isFinite(liquidityUsd) || liquidityUsd <= 0) return 99.9;
  // Constant-product half-pool approximation (one side of pair holds ~50% of TVL)
  const halfReserve = liquidityUsd * 0.5;
  const impact = (tradeUsd / (halfReserve + tradeUsd)) * 100;
  return Math.min(99.9, Math.max(0.01, Number(impact.toFixed(2))));
}

export function formatAgePlain(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return "Unknown launch date";
  if (days < 1) {
    const hours = Math.max(1, Math.round(days * 24));
    return `${hours} ${hours === 1 ? "hour" : "hours"} old`;
  }
  if (days < 60) {
    const d = Math.round(days);
    return `${d} ${d === 1 ? "day" : "days"} old`;
  }
  const months = Math.round(days / 30);
  if (months < 24) return `${months} months old`;
  const years = (days / 365).toFixed(1);
  return `${years} years old`;
}

export function formatUsdCompact(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "$0";
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

export interface EvaluateSafetyInput {
  mint: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number;
  priceChange24hPct: number | null;
  onChainSlot: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: boolean;
  gtScore: number | null;
  topHolders: TopHolderItem[];
  totalHoldersCount: number | null;
  topPools: PoolSummary[];
}

export function evaluateTokenSafety(input: EvaluateSafetyInput): SafetyReport {
  const isNativeSol = input.mint === NATIVE_SOL_MINT;
  const isRegulated = REGULATED_SOLANA_MINTS.has(input.mint);

  const totalLiquidityUsd = input.topPools.reduce((sum, p) => sum + Math.max(0, p.reserveUsd), 0);
  const volume24hUsd = input.topPools.reduce((sum, p) => sum + Math.max(0, p.volume24hUsd), 0);
  const buys24h = input.topPools.reduce((sum, p) => sum + p.buys24h, 0);
  const sells24h = input.topPools.reduce((sum, p) => sum + p.sells24h, 0);

  const ages = input.topPools
    .map((p) => p.ageDays)
    .filter((d): d is number => d !== null && Number.isFinite(d) && d >= 0);
  const oldestPoolAgeDays = ages.length > 0 ? Math.max(...ages) : null;

  const top10HolderPct =
    input.topHolders.length > 0
      ? Number(
          Math.min(
            100,
            input.topHolders.slice(0, 10).reduce((s, h) => s + h.percentage, 0)
          ).toFixed(1)
        )
      : null;

  // Slippage based on deepest single pool (where a real swap routes)
  const deepestPoolUsd = input.topPools.length > 0 ? Math.max(...input.topPools.map((p) => p.reserveUsd)) : 0;
  const slippage100UsdPct = estimateTradeSlippagePct(100, deepestPoolUsd || totalLiquidityUsd);
  const slippage1000UsdPct = estimateTradeSlippagePct(1000, deepestPoolUsd || totalLiquidityUsd);

  const checks: SafetyCheckItem[] = [];
  let score = 100;
  let hardFails = 0;

  // 1. Mint & Freeze Authority (Live Solana Mainnet RPC)
  if (input.isHoneypot) {
    hardFails += 2;
    score -= 55;
    checks.push({
      id: "controls",
      question: "Can someone block you from selling?",
      status: "fail",
      shortAnswer: "Honeypot risk flagged",
      explanation: "On-chain data flags this token as a potential honeypot where buyers may not be able to sell back.",
      detailValue: "Flagged",
    });
  } else if (isNativeSol) {
    checks.push({
      id: "controls",
      question: "Can anyone print extra coins or freeze your wallet?",
      status: "pass",
      shortAnswer: "Native Solana currency",
      explanation: "SOL is the native currency of the Solana network. No individual account can freeze your balance.",
      detailValue: "Network native",
    });
  } else if (isRegulated) {
    checks.push({
      id: "controls",
      question: "Can anyone print extra coins or freeze your wallet?",
      status: "pass",
      shortAnswer: "Regulated issuer asset",
      explanation:
        "This is a major regulated stablecoin or tokenized asset. Its issuer keeps standard compliance controls to back tokens 1-to-1.",
      detailValue: "Regulated issuer",
    });
  } else {
    const hasMint = Boolean(input.mintAuthority);
    const hasFreeze = Boolean(input.freezeAuthority);
    if (hasMint || hasFreeze) {
      hardFails += 1;
      score -= hasFreeze ? 32 : 24;
      const flags = [hasMint ? "mint new supply" : null, hasFreeze ? "freeze wallets" : null]
        .filter(Boolean)
        .join(" and ");
      checks.push({
        id: "controls",
        question: "Can anyone print extra coins or freeze your wallet?",
        status: "fail",
        shortAnswer: `Yes, owner can ${flags}`,
        explanation: `Verified live on Solana Mainnet: the token creator still has permission to ${flags}. Most safe community tokens turn these off permanently.`,
        detailValue: hasFreeze ? "Freeze active" : "Mint active",
      });
    } else {
      checks.push({
        id: "controls",
        question: "Can anyone print extra coins or freeze your wallet?",
        status: "pass",
        shortAnswer: "No, controls are permanently off",
        explanation:
          "Verified live on Solana Mainnet: both mint and freeze authorities are revoked. Nobody can dilute supply or lock your balance.",
        detailValue: "Revoked on-chain",
      });
    }
  }

  // 2. Pool Liquidity & Sellability
  if (totalLiquidityUsd >= 250_000 && slippage1000UsdPct <= 1.5) {
    checks.push({
      id: "liquidity",
      question: "Can you easily sell it back for cash?",
      status: "pass",
      shortAnswer: `${formatUsdCompact(totalLiquidityUsd)} in live pools`,
      explanation: `Deep trading liquidity across ${input.topPools.length} Solana pools. A $100 swap moves the price by ~${slippage100UsdPct}%.`,
      detailValue: `${slippage100UsdPct}% on $100`,
    });
  } else if (totalLiquidityUsd >= 30_000) {
    score -= 18;
    checks.push({
      id: "liquidity",
      question: "Can you easily sell it back for cash?",
      status: "warn",
      shortAnswer: `Moderate liquidity (${formatUsdCompact(totalLiquidityUsd)})`,
      explanation: `Small orders ($100) have ~${slippage100UsdPct}% price impact, but a $1,000 order moves the price by ~${slippage1000UsdPct}%.`,
      detailValue: `${slippage1000UsdPct}% on $1K`,
    });
  } else {
    hardFails += 1;
    score -= 36;
    checks.push({
      id: "liquidity",
      question: "Can you easily sell it back for cash?",
      status: "fail",
      shortAnswer: `Very thin pools (${formatUsdCompact(totalLiquidityUsd)})`,
      explanation: `Very little money backs this token right now. Even a $100 trade shifts the price by ~${slippage100UsdPct}%, making it hard to exit safely.`,
      detailValue: `${slippage100UsdPct}% on $100`,
    });
  }

  // 3. Holder Concentration (CoinGecko Analyst Top Holders)
  const isMatureDeepMarket =
    oldestPoolAgeDays !== null && oldestPoolAgeDays >= 180 && totalLiquidityUsd >= 500_000;

  if (isNativeSol || isRegulated) {
    checks.push({
      id: "holders",
      question: "Do a few wallets control most of the supply?",
      status: "pass",
      shortAnswer: isRegulated ? "Distributed across exchanges & users" : "Widely held network asset",
      explanation: isRegulated
        ? "Large balances belong to exchange reserves, payment processors, and liquidity vaults rather than one insider."
        : "Ownership is spread broadly across exchanges, staking validators, and everyday wallets.",
      detailValue: top10HolderPct !== null ? `Top 10: ${top10HolderPct}%` : "Broad",
    });
  } else if (top10HolderPct === null) {
    score -= 12;
    checks.push({
      id: "holders",
      question: "Do a few wallets control most of the supply?",
      status: "warn",
      shortAnswer: "Holder distribution not indexed yet",
      explanation:
        "This token is too new or unindexed for a full top-wallet breakdown. Treat ownership concentration as unknown.",
      detailValue: "Unindexed",
    });
  } else if (top10HolderPct <= 35) {
    checks.push({
      id: "holders",
      question: "Do a few wallets control most of the supply?",
      status: "pass",
      shortAnswer: `Top 10 wallets hold ${top10HolderPct}%`,
      explanation: "Supply is reasonably spread out, so no single wallet can wipe out the price overnight.",
      detailValue: `${top10HolderPct}%`,
    });
  } else if (top10HolderPct <= 60 || isMatureDeepMarket) {
    score -= isMatureDeepMarket ? 8 : 15;
    checks.push({
      id: "holders",
      question: "Do a few wallets control most of the supply?",
      status: isMatureDeepMarket && top10HolderPct <= 50 ? "pass" : "warn",
      shortAnswer: `Top 10 wallets hold ${top10HolderPct}%`,
      explanation: isMatureDeepMarket
        ? "For mature Solana assets, the largest addresses are usually major exchange hot wallets, DEX pools, or DAO staking vaults."
        : "A noticeable chunk sits in the largest 10 wallets. Inspect the holder list below before putting in large sums.",
      detailValue: `${top10HolderPct}%`,
    });
  } else {
    hardFails += 1;
    score -= 28;
    checks.push({
      id: "holders",
      question: "Do a few wallets control most of the supply?",
      status: "fail",
      shortAnswer: `Highly concentrated (${top10HolderPct}% in top 10)`,
      explanation:
        "Most of this token is held by just a handful of wallets. If one or two decide to cash out, the price can drop dramatically.",
      detailValue: `${top10HolderPct}%`,
    });
  }

  // 4. Pool Age
  if (isNativeSol || (oldestPoolAgeDays !== null && oldestPoolAgeDays >= 30)) {
    checks.push({
      id: "age",
      question: "Has this token survived the first month?",
      status: "pass",
      shortAnswer: isNativeSol ? "Active since 2020" : formatAgePlain(oldestPoolAgeDays),
      explanation: "It has maintained active trading pools on Solana well past the risky first-week launch window.",
      detailValue: isNativeSol ? "5+ years" : formatAgePlain(oldestPoolAgeDays),
    });
  } else if (oldestPoolAgeDays !== null && oldestPoolAgeDays >= 3) {
    score -= 14;
    checks.push({
      id: "age",
      question: "Has this token survived the first month?",
      status: "warn",
      shortAnswer: `New launch (${formatAgePlain(oldestPoolAgeDays)})`,
      explanation: "Most tokens under 30 days old are still volatile and unproven. Keep position sizes small.",
      detailValue: formatAgePlain(oldestPoolAgeDays),
    });
  } else {
    hardFails += 1;
    score -= 26;
    checks.push({
      id: "age",
      question: "Has this token survived the first month?",
      status: "fail",
      shortAnswer: `Brand new (${formatAgePlain(oldestPoolAgeDays)})`,
      explanation: "Launched very recently with almost no trading track record. The vast majority of brand-new tokens lose liquidity within 48 hours.",
      detailValue: formatAgePlain(oldestPoolAgeDays),
    });
  }

  // 5. Recent Buy vs Sell Pressure (24h CoinGecko pool transactions)
  const totalTxns = buys24h + sells24h;
  const buySharePct = totalTxns > 0 ? Math.round((buys24h / totalTxns) * 100) : 50;
  if (totalTxns < 10) {
    score -= 10;
    checks.push({
      id: "activity",
      question: "Are real people actively trading it today?",
      status: "warn",
      shortAnswer: `Very quiet (${totalTxns} trades in 24h)`,
      explanation: "Almost no trading activity in the last 24 hours. Thin activity makes prices unpredictable.",
      detailValue: `${totalTxns} trades`,
    });
  } else if (buySharePct < 35) {
    score -= 12;
    checks.push({
      id: "activity",
      question: "Are real people actively trading it today?",
      status: "warn",
      shortAnswer: `Heavy selling (${100 - buySharePct}% sells today)`,
      explanation: `${sells24h.toLocaleString("en-US")} sells vs ${buys24h.toLocaleString("en-US")} buys over the past 24 hours. Sellers clearly outnumber buyers right now.`,
      detailValue: `${buySharePct}% buys`,
    });
  } else {
    checks.push({
      id: "activity",
      question: "Are real people actively trading it today?",
      status: "pass",
      shortAnswer: `${totalTxns.toLocaleString("en-US")} trades today (${buySharePct}% buys)`,
      explanation: `Healthy two-way market with ${formatUsdCompact(volume24hUsd)} in 24-hour trading volume across Solana DEXes.`,
      detailValue: `${buySharePct}% buys`,
    });
  }

  score = Math.max(5, Math.min(100, Math.round(score)));

  let verdict: SafetyVerdict = "established";
  let verdictTitle = "Looks established";
  let verdictSummary = `Active trading (${formatUsdCompact(totalLiquidityUsd)} liquidity) with no red flags on Solana Mainnet.`;

  if (hardFails >= 2 || score < 50) {
    verdict = "high_risk";
    verdictTitle = "High risk — double check before buying";
    verdictSummary = `${checks.filter((c) => c.status === "fail").length} major warning signs found, including ${
      totalLiquidityUsd < 30_000
        ? `thin liquidity (${formatUsdCompact(totalLiquidityUsd)})`
        : oldestPoolAgeDays !== null && oldestPoolAgeDays < 3
          ? `a brand-new launch (${formatAgePlain(oldestPoolAgeDays)})`
          : "elevated holder or contract risks"
    }.`;
  } else if (hardFails === 1 || score < 78) {
    verdict = "caution";
    verdictTitle = "Proceed with caution";
    verdictSummary = "Tradeable on Solana, though at least one risk factor (liquidity depth, age, or concentration) warrants a smaller size.";
  }

  return {
    mint: input.mint,
    name: input.name,
    symbol: input.symbol,
    imageUrl: input.imageUrl,
    priceUsd: input.priceUsd,
    priceChange24hPct: input.priceChange24hPct,
    verdict,
    verdictTitle,
    verdictSummary,
    score,
    isRegulatedAsset: isRegulated,
    onChainSlot: input.onChainSlot,
    mintAuthority: input.mintAuthority,
    freezeAuthority: input.freezeAuthority,
    totalLiquidityUsd,
    volume24hUsd,
    buys24h,
    sells24h,
    oldestPoolAgeDays,
    top10HolderPct,
    totalHoldersCount: input.totalHoldersCount,
    slippage100UsdPct,
    slippage1000UsdPct,
    gtScore: input.gtScore,
    checks,
    topHolders: input.topHolders,
    topPools: input.topPools,
    solscanUrl: `https://solscan.io/token/${input.mint}`,
    jupiterUrl: `https://jup.ag/swap/USDC-${input.mint}`,
    checkedAt: new Date().toISOString(),
  };
}
