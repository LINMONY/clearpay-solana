import { NextRequest, NextResponse } from "next/server";
import {
  fetchFiatRatesPerUsd,
  fetchLiveRiskyNewLaunch,
  FIAT_CURRENCIES,
  PAY_TOKENS,
  searchSolanaTokenByQuery,
} from "@/lib/coingecko";
import type { QuickTokenPreset } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q")?.trim();
    if (q) {
      const results = await searchSolanaTokenByQuery(q);
      return NextResponse.json({ results });
    }

    const [riskyLaunch, fiatRates] = await Promise.all([
      fetchLiveRiskyNewLaunch(),
      fetchFiatRatesPerUsd(),
    ]);

    const presets: QuickTokenPreset[] = [
      { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", symbol: "BONK", name: "Bonk", tag: "Popular" },
      { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP", name: "Jupiter", tag: "DeFi" },
      { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", symbol: "USDC", name: "USD Coin", tag: "Dollar" },
      { mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", symbol: "NVDAx", name: "NVIDIA Stock", tag: "Stock" },
      { mint: "C6oFsE8nXRDThzrMEQ5SxaNFGKoyyfWDDVPw37JKvPTe", symbol: "PAXG", name: "PAX Gold", tag: "Gold" },
    ];

    if (riskyLaunch) {
      presets.push({
        mint: riskyLaunch.mint,
        symbol: riskyLaunch.symbol,
        name: riskyLaunch.name,
        tag: "New launch",
        isRiskyExample: true,
      });
    }

    return NextResponse.json({
      presets,
      fiatCurrencies: FIAT_CURRENCIES,
      fiatRates,
      payTokens: PAY_TOKENS,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Discovery lookup failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
