import { NextRequest, NextResponse } from "next/server";
import {
  fetchTokenInfo,
  fetchTokenPools,
  fetchTokenTopHolders,
  PAY_TOKENS,
  searchSolanaTokenByQuery,
} from "@/lib/coingecko";
import { evaluateTokenSafety } from "@/lib/safety";
import { fetchMintAuthoritiesOnChain, isValidSolanaAddress } from "@/lib/solana";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const rawMint = req.nextUrl.searchParams.get("mint")?.trim() || "";
    const rawQuery = req.nextUrl.searchParams.get("q")?.trim() || "";

    let mint = rawMint;
    if (!mint && rawQuery) {
      // Allow beginners to type "SOL", "BONK", "NVIDIA", or a raw mint address
      if (isValidSolanaAddress(rawQuery)) {
        mint = rawQuery;
      } else {
        const known = PAY_TOKENS.find(
          (t) =>
            t.symbol.toLowerCase() === rawQuery.toLowerCase() ||
            t.name.toLowerCase().includes(rawQuery.toLowerCase())
        );
        if (known) {
          mint = known.mint;
        } else {
          const matches = await searchSolanaTokenByQuery(rawQuery);
          if (matches.length > 0) {
            mint = matches[0].mint;
          }
        }
      }
    }

    if (!mint || !isValidSolanaAddress(mint)) {
      return NextResponse.json(
        {
          error:
            "We could not find a matching Solana token. Paste a Solana token address or try a name like BONK, JUP, or PAXG.",
        },
        { status: 400 }
      );
    }

    const [info, topHolders, poolData, rpcMint] = await Promise.all([
      fetchTokenInfo(mint),
      fetchTokenTopHolders(mint),
      fetchTokenPools(mint),
      fetchMintAuthoritiesOnChain(mint),
    ]);

    const knownFallback = PAY_TOKENS.find((t) => t.mint === mint);
    const name = info?.name || knownFallback?.name || poolData.pools[0]?.name.split("/")[0]?.trim() || "Solana Token";
    const symbol = info?.symbol || knownFallback?.symbol || "TOKEN";

    // Prefer live Solana Mainnet RPC for mint & freeze authority; fall back to CoinGecko info if RPC slot is null
    const mintAuthority = rpcMint.slot !== null ? rpcMint.mintAuthority : info?.mintAuthority ?? null;
    const freezeAuthority = rpcMint.slot !== null ? rpcMint.freezeAuthority : info?.freezeAuthority ?? null;

    const report = evaluateTokenSafety({
      mint,
      name,
      symbol,
      imageUrl: info?.imageUrl || null,
      priceUsd: poolData.priceUsd,
      priceChange24hPct: poolData.priceChange24hPct,
      onChainSlot: rpcMint.slot,
      mintAuthority,
      freezeAuthority,
      isHoneypot: info?.isHoneypot ?? false,
      gtScore: info?.gtScore ?? null,
      topHolders,
      totalHoldersCount: info?.totalHoldersCount ?? null,
      topPools: poolData.pools,
    });

    return NextResponse.json(report);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to inspect token";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
