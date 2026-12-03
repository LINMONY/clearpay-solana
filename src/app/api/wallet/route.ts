import { NextRequest, NextResponse } from "next/server";
import { fetchOnchainTokenPrices, PAY_TOKENS } from "@/lib/coingecko";
import { DEMO_MAINNET_WALLET, fetchWalletBalancesOnChain, isValidSolanaAddress } from "@/lib/solana";
import type { WalletLookupResponse, WalletTokenBalance } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VERIFIED_PAY_MINTS = new Set(PAY_TOKENS.map((t) => t.mint));

export async function GET(req: NextRequest) {
  try {
    const rawAddr = req.nextUrl.searchParams.get("address")?.trim() || DEMO_MAINNET_WALLET;
    if (!isValidSolanaAddress(rawAddr)) {
      return NextResponse.json({ error: "Please enter a valid Solana wallet address." }, { status: 400 });
    }

    const { slot, accounts } = await fetchWalletBalancesOnChain(rawAddr);
    const prices = await fetchOnchainTokenPrices(accounts.map((a) => a.mint));

    const balances: WalletTokenBalance[] = accounts
      .map((a) => {
        const isKnown = VERIFIED_PAY_MINTS.has(a.mint);
        const rawPrice = prices[a.mint] ?? null;
        // Guard against unverified spam airdrops with fake inflated thin-pool prices
        const rawVal = rawPrice !== null ? a.amount * rawPrice : null;
        const looksLikeSpamValuation = !isKnown && rawVal !== null && rawVal > 25_000;
        const priceUsd = looksLikeSpamValuation ? null : rawPrice;
        const valueUsd = !looksLikeSpamValuation && rawVal !== null ? Number(rawVal.toFixed(2)) : null;
        return {
          ...a,
          priceUsd,
          valueUsd,
        };
      })
      .sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));

    const totalValueUsd = Number(
      balances.reduce((sum, b) => sum + (b.valueUsd ?? 0), 0).toFixed(2)
    );

    const payload: WalletLookupResponse = {
      address: rawAddr,
      slot,
      totalValueUsd,
      balances: balances.slice(0, 12),
      fetchedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to read Solana wallet balances";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
