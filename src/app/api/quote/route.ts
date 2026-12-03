import { NextRequest, NextResponse } from "next/server";
import {
  fetchFiatRatesPerUsd,
  fetchOnchainTokenPrices,
  fetchTokenInfo,
  fetchTokenPools,
  FIAT_CURRENCIES,
  PAY_TOKENS,
} from "@/lib/coingecko";
import { estimateTradeSlippagePct, formatUsdCompact } from "@/lib/safety";
import { DEMO_MERCHANT_WALLET, isValidSolanaAddress } from "@/lib/solana";
import { buildJupiterSwapUrl, buildSolanaPayUri } from "@/lib/solana-pay";
import type { CheckStatus, FiatCode, PayQuoteResponse, PayTokenMeta } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export async function GET(req: NextRequest) {
  try {
    const fiatRaw = (req.nextUrl.searchParams.get("fiat") || "EUR").toUpperCase() as FiatCode;
    const validFiat = FIAT_CURRENCIES.some((c) => c.code === fiatRaw) ? fiatRaw : "EUR";
    const fiatAmount = Math.max(0.01, Math.min(1_000_000, Number(req.nextUrl.searchParams.get("amount")) || 18.5));
    const mint = (req.nextUrl.searchParams.get("mint") || PAY_TOKENS[0].mint).trim();
    const recipientRaw = (req.nextUrl.searchParams.get("recipient") || DEMO_MERCHANT_WALLET).trim();
    const memo = (req.nextUrl.searchParams.get("memo") || `ClearPay ${validFiat} ${fiatAmount}`).trim().slice(0, 64);

    if (!isValidSolanaAddress(mint)) {
      return NextResponse.json({ error: "Invalid payment token address." }, { status: 400 });
    }
    const recipient = isValidSolanaAddress(recipientRaw) ? recipientRaw : DEMO_MERCHANT_WALLET;

    const known = PAY_TOKENS.find((t) => t.mint === mint);

    const [fiatRates, poolData, onchainPrices, tokenInfo] = await Promise.all([
      fetchFiatRatesPerUsd(),
      fetchTokenPools(mint),
      fetchOnchainTokenPrices([mint]),
      known ? Promise.resolve(null) : fetchTokenInfo(mint),
    ]);

    const token: PayTokenMeta = known || {
      mint,
      symbol: tokenInfo?.symbol || "TOKEN",
      name: tokenInfo?.name || "Solana Token",
      decimals: tokenInfo?.decimals ?? 6,
      imageUrl: tokenInfo?.imageUrl || undefined,
    };

    const tokenPriceUsd = onchainPrices[mint] || poolData.priceUsd || (mint === USDC_MINT ? 1 : 0);
    if (!tokenPriceUsd || tokenPriceUsd <= 0) {
      return NextResponse.json(
        { error: "Could not find a live market price for this token on Solana." },
        { status: 404 }
      );
    }

    const fiatPerUsd = fiatRates[validFiat] || 1;
    const usdValue = fiatAmount / fiatPerUsd;
    const tokenPriceInFiat = tokenPriceUsd * fiatPerUsd;
    const tokenAmountNeeded = usdValue / tokenPriceUsd;

    const poolLiquidityUsd =
      mint === USDC_MINT
        ? 50_000_000
        : poolData.pools.reduce((sum, p) => sum + Math.max(0, p.reserveUsd), 0);

    const deepestPoolUsd =
      mint === USDC_MINT
        ? 50_000_000
        : poolData.pools.length > 0
          ? Math.max(...poolData.pools.map((p) => p.reserveUsd))
          : 0;

    const estimatedSlippagePct =
      mint === USDC_MINT ? 0 : estimateTradeSlippagePct(usdValue, deepestPoolUsd || poolLiquidityUsd);

    let liquidityStatus: CheckStatus = "pass";
    let liquidityMessage =
      mint === USDC_MINT
        ? "Direct USDC transfer — zero conversion slippage."
        : `Plenty of liquidity (${formatUsdCompact(poolLiquidityUsd)}) to settle cleanly into USDC (~${estimatedSlippagePct}% impact).`;

    if (mint !== USDC_MINT && (estimatedSlippagePct > 2.0 || poolLiquidityUsd < 25_000)) {
      liquidityStatus = "fail";
      liquidityMessage = `Low liquidity (${formatUsdCompact(poolLiquidityUsd)}). Paying ${formatUsdCompact(usdValue)} in ${token.symbol} could lose ~${estimatedSlippagePct}% to price impact — pick a more liquid token.`;
    } else if (mint !== USDC_MINT && (estimatedSlippagePct > 0.5 || poolLiquidityUsd < 100_000)) {
      liquidityStatus = "warn";
      liquidityMessage = `Moderate liquidity (${formatUsdCompact(poolLiquidityUsd)}). Expect ~${estimatedSlippagePct}% conversion impact when settling to USDC.`;
    }

    const solanaPayUri = buildSolanaPayUri({
      recipient,
      amount: tokenAmountNeeded,
      splTokenMint: mint,
      label: "ClearPay Checkout",
      message: `${memo} (${fiatAmount} ${validFiat})`,
      memo,
    });

    const jupiterSwapUrl =
      mint === USDC_MINT ? `https://solscan.io/account/${recipient}` : buildJupiterSwapUrl(mint, USDC_MINT);

    const payload: PayQuoteResponse = {
      fiatCode: validFiat,
      fiatAmount,
      usdValue: Number(usdValue.toFixed(2)),
      fiatPerUsd: Number(fiatPerUsd.toFixed(4)),
      token,
      tokenPriceUsd,
      tokenPriceInFiat,
      tokenAmountNeeded,
      poolLiquidityUsd,
      estimatedSlippagePct,
      liquidityStatus,
      liquidityMessage,
      recipient,
      memo,
      solanaPayUri,
      jupiterSwapUrl,
      usdcMerchantSettlement: Number(usdValue.toFixed(2)),
      quotedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to calculate payment quote";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
