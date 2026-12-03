import test from "node:test";
import assert from "node:assert/strict";
import { estimateTradeSlippagePct, evaluateTokenSafety, NATIVE_SOL_MINT } from "../safety";
import { buildSolanaPayUri } from "../solana-pay";

test("estimateTradeSlippagePct calculates realistic constant-product price impact", () => {
  assert.equal(estimateTradeSlippagePct(100, 1_000_000), 0.02);
  assert.ok(estimateTradeSlippagePct(1_000, 20_000) > 8.0);
  assert.equal(estimateTradeSlippagePct(100, 0), 99.9);
});

test("evaluateTokenSafety grades established deep-liquidity token with revoked authorities as established", () => {
  const report = evaluateTokenSafety({
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    name: "Bonk",
    symbol: "BONK",
    imageUrl: null,
    priceUsd: 0.00002,
    priceChange24hPct: 2.1,
    onChainSlot: 300000000,
    mintAuthority: null,
    freezeAuthority: null,
    isHoneypot: false,
    gtScore: 82,
    topHolders: [
      { rank: 1, address: "AAA", label: null, percentage: 10.2, valueUsd: 1000000 },
      { rank: 2, address: "BBB", label: null, percentage: 8.5, valueUsd: 800000 },
    ],
    totalHoldersCount: 850000,
    topPools: [
      {
        address: "pool1",
        name: "BONK / USDC",
        dex: "orca",
        reserveUsd: 1_500_000,
        volume24hUsd: 800_000,
        buys24h: 1200,
        sells24h: 1100,
        createdAt: "2024-01-01T00:00:00Z",
        ageDays: 450,
      },
    ],
  });

  assert.equal(report.verdict, "established");
  assert.ok(report.score >= 85);
});

test("evaluateTokenSafety recognizes regulated USDC without false scam warning", () => {
  const report = evaluateTokenSafety({
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    name: "USD Coin",
    symbol: "USDC",
    imageUrl: null,
    priceUsd: 1.0,
    priceChange24hPct: 0.01,
    onChainSlot: 300000000,
    mintAuthority: "BJE5MMbq...",
    freezeAuthority: "3sNBr7kM...",
    isHoneypot: false,
    gtScore: 95,
    topHolders: [{ rank: 1, address: "AAA", label: "Circle", percentage: 25, valueUsd: 1e9 }],
    totalHoldersCount: 2_000_000,
    topPools: [
      {
        address: "pool-usdc",
        name: "SOL / USDC",
        dex: "orca",
        reserveUsd: 18_000_000,
        volume24hUsd: 40_000_000,
        buys24h: 50000,
        sells24h: 49000,
        createdAt: "2022-01-01T00:00:00Z",
        ageDays: 1000,
      },
    ],
  });

  assert.equal(report.verdict, "established");
  assert.equal(report.isRegulatedAsset, true);
  assert.equal(report.checks[0].status, "pass");
});

test("evaluateTokenSafety flags brand-new thin-liquidity token with active freeze authority as high_risk", () => {
  const report = evaluateTokenSafety({
    mint: "FakeRiskyMint1111111111111111111111111111111",
    name: "RugCoin",
    symbol: "RUG",
    imageUrl: null,
    priceUsd: 0.001,
    priceChange24hPct: -42,
    onChainSlot: 300000000,
    mintAuthority: "CreatorWallet111",
    freezeAuthority: "CreatorWallet111",
    isHoneypot: false,
    gtScore: 18,
    topHolders: [
      { rank: 1, address: "W1", label: null, percentage: 48, valueUsd: 12000 },
      { rank: 2, address: "W2", label: null, percentage: 31, valueUsd: 8000 },
    ],
    totalHoldersCount: 42,
    topPools: [
      {
        address: "pool-thin",
        name: "RUG / SOL",
        dex: "pump-fun",
        reserveUsd: 3_500,
        volume24hUsd: 1_200,
        buys24h: 8,
        sells24h: 35,
        createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
        ageDays: 0.125,
      },
    ],
  });

  assert.equal(report.verdict, "high_risk");
  assert.ok(report.score < 35);
});

test("buildSolanaPayUri omits spl-token for native SOL and includes it for SPL tokens", () => {
  const solUri = buildSolanaPayUri({
    recipient: "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY",
    amount: 0.25,
    splTokenMint: NATIVE_SOL_MINT,
    label: "ClearPay Coffee",
  });
  assert.ok(solUri.startsWith("solana:86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY?"));
  assert.ok(!solUri.includes("spl-token="));

  const bonkUri = buildSolanaPayUri({
    recipient: "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY",
    amount: 125000,
    splTokenMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    memo: "Invoice 42",
  });
  assert.ok(bonkUri.includes("spl-token=DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"));
  assert.ok(bonkUri.includes("amount=125000"));
});
