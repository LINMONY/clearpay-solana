import { NextRequest, NextResponse } from "next/server";
import { fetchTokenInfo, fetchTokenPools, fetchTokenTopHolders } from "@/lib/coingecko";
import { evaluateTokenSafety, formatUsdCompact } from "@/lib/safety";
import { fetchMintAuthoritiesOnChain, isValidSolanaAddress } from "@/lib/solana";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BLINK_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
  "X-Action-Version": "2.2",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: BLINK_HEADERS });
}

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get("mint")?.trim() || "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
  const origin = req.nextUrl.origin;

  if (!isValidSolanaAddress(mint)) {
    return NextResponse.json({ message: "Invalid Solana token mint address" }, { status: 400, headers: BLINK_HEADERS });
  }

  try {
    const [info, holders, pools, rpc] = await Promise.all([
      fetchTokenInfo(mint),
      fetchTokenTopHolders(mint),
      fetchTokenPools(mint),
      fetchMintAuthoritiesOnChain(mint),
    ]);

    const report = evaluateTokenSafety({
      mint,
      name: info?.name || "Solana Token",
      symbol: info?.symbol || "TOKEN",
      imageUrl: info?.imageUrl || null,
      priceUsd: pools.priceUsd,
      priceChange24hPct: pools.priceChange24hPct,
      onChainSlot: rpc.slot,
      mintAuthority: rpc.slot !== null ? rpc.mintAuthority : info?.mintAuthority ?? null,
      freezeAuthority: rpc.slot !== null ? rpc.freezeAuthority : info?.freezeAuthority ?? null,
      isHoneypot: info?.isHoneypot ?? false,
      gtScore: info?.gtScore ?? null,
      topHolders: holders,
      totalHoldersCount: info?.totalHoldersCount ?? null,
      topPools: pools.pools,
    });

    return NextResponse.json(
      {
        type: "action",
        icon: report.imageUrl || `${origin}/favicon.ico`,
        title: `${report.symbol}: ${report.verdictTitle} (${report.score}/100)`,
        description: `${report.verdictSummary} Liquidity: ${formatUsdCompact(report.totalLiquidityUsd)}. Data powered by CoinGecko API + Solana Mainnet RPC.`,
        label: `Open full report`,
        links: {
          actions: [
            {
              type: "external-link",
              label: `Inspect ${report.symbol} in ClearPay`,
              href: `${origin}/?mint=${encodeURIComponent(mint)}`,
            },
          ],
        },
      },
      { headers: BLINK_HEADERS }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to build safety Blink";
    return NextResponse.json({ message: msg }, { status: 500, headers: BLINK_HEADERS });
  }
}
