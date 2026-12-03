import type { FiatCode, FiatCurrencyMeta, PayTokenMeta, PoolSummary, TopHolderItem } from "./types";
import { NATIVE_SOL_MINT } from "./safety";

const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const CACHE_TTL_MS = 30_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memCache = new Map<string, CacheEntry<unknown>>();

export const FIAT_CURRENCIES: FiatCurrencyMeta[] = [
  { code: "EUR", symbol: "€", name: "Euro", exampleBill: 18.5, exampleLabel: "Lisbon espresso & lunch" },
  { code: "USD", symbol: "$", name: "US Dollar", exampleBill: 24.0, exampleLabel: "Coffee & pastry" },
  { code: "GBP", symbol: "£", name: "British Pound", exampleBill: 42.0, exampleLabel: "London dinner split" },
  { code: "UAH", symbol: "₴", name: "Ukrainian Hryvnia", exampleBill: 850, exampleLabel: "Kyiv coworking day" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar", exampleBill: 35.0, exampleLabel: "Toronto lunch" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", exampleBill: 28.0, exampleLabel: "Sydney brunch" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", exampleBill: 3200, exampleLabel: "Tokyo ramen & drinks" },
  { code: "PHP", symbol: "₱", name: "Philippine Peso", exampleBill: 1200, exampleLabel: "Manila grocery run" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", exampleBill: 25000, exampleLabel: "Lagos delivery bill" },
];

export const PAY_TOKENS: PayTokenMeta[] = [
  {
    mint: NATIVE_SOL_MINT,
    symbol: "SOL",
    name: "Solana",
    coingeckoId: "solana",
    decimals: 9,
    isNativeSol: true,
  },
  {
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    symbol: "USDC",
    name: "USD Coin",
    coingeckoId: "usd-coin",
    decimals: 6,
    isRegulated: true,
  },
  {
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    symbol: "JUP",
    name: "Jupiter",
    coingeckoId: "jupiter-exchange-solana",
    decimals: 6,
  },
  {
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    symbol: "BONK",
    name: "Bonk",
    coingeckoId: "bonk",
    decimals: 5,
  },
  {
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    symbol: "WIF",
    name: "dogwifhat",
    coingeckoId: "dogwifcoin",
    decimals: 6,
  },
  {
    mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
    symbol: "cbBTC",
    name: "Wrapped BTC",
    coingeckoId: "coinbase-wrapped-btc",
    decimals: 8,
    isRegulated: true,
  },
  {
    mint: "C6oFsE8nXRDThzrMEQ5SxaNFGKoyyfWDDVPw37JKvPTe",
    symbol: "PAXG",
    name: "PAX Gold",
    coingeckoId: "pax-gold",
    decimals: 8,
    isRegulated: true,
  },
  {
    mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
    symbol: "NVDAx",
    name: "NVIDIA Stock",
    decimals: 8,
    isRegulated: true,
  },
];

function getApiKey(): string {
  const k = process.env.COINGECKO_API_KEY?.trim();
  if (!k) {
    throw new Error("COINGECKO_API_KEY is not configured in server environment.");
  }
  return k;
}

export async function cgFetch<T>(path: string, ttlMs = CACHE_TTL_MS): Promise<T> {
  const now = Date.now();
  const cached = memCache.get(path);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  const res = await fetch(`${PRO_BASE}${path}`, {
    headers: {
      "x-cg-pro-api-key": getApiKey(),
      accept: "application/json",
    },
    next: { revalidate: 30 },
  });

  if (!res.ok) {
    throw new Error(`CoinGecko API returned HTTP ${res.status} for ${path}`);
  }

  const data = (await res.json()) as T;
  memCache.set(path, { value: data, expiresAt: now + ttlMs });
  return data;
}

export interface RawTokenInfo {
  name: string;
  symbol: string;
  decimals: number;
  imageUrl: string | null;
  gtScore: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: boolean;
  totalHoldersCount: number | null;
  coingeckoCoinId: string | null;
}

export async function fetchTokenInfo(mint: string): Promise<RawTokenInfo | null> {
  try {
    const json = await cgFetch<{
      data?: {
        attributes?: {
          name?: string;
          symbol?: string;
          decimals?: number;
          image_url?: string | null;
          gt_score?: number | null;
          mint_authority?: string | null;
          freeze_authority?: string | null;
          is_honeypot?: boolean | null;
          coingecko_coin_id?: string | null;
          holders?: { count?: number | null };
        };
      };
    }>(`/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`, 45_000);

    const a = json.data?.attributes;
    if (!a) return null;
    const rawMintAuth = typeof a.mint_authority === "string" ? a.mint_authority.trim() : null;
    const rawFreezeAuth = typeof a.freeze_authority === "string" ? a.freeze_authority.trim() : null;
    const isRealAuthority = (v: string | null) =>
      Boolean(v && v.toLowerCase() !== "no" && v.toLowerCase() !== "false" && v.toLowerCase() !== "none");
    const hpRaw = String(a.is_honeypot ?? "").trim().toLowerCase();
    const isHoneypot = a.is_honeypot === true || hpRaw === "yes" || hpRaw === "true";

    return {
      name: a.name || "Unknown Token",
      symbol: (a.symbol || "TOKEN").toUpperCase(),
      decimals: typeof a.decimals === "number" ? a.decimals : 6,
      imageUrl: a.image_url || null,
      gtScore: typeof a.gt_score === "number" ? Number(a.gt_score.toFixed(1)) : null,
      mintAuthority: isRealAuthority(rawMintAuth) ? rawMintAuth : null,
      freezeAuthority: isRealAuthority(rawFreezeAuth) ? rawFreezeAuth : null,
      isHoneypot,
      totalHoldersCount: typeof a.holders?.count === "number" ? a.holders.count : null,
      coingeckoCoinId: a.coingecko_coin_id || null,
    };
  } catch {
    return null;
  }
}

export async function fetchTokenTopHolders(mint: string): Promise<TopHolderItem[]> {
  try {
    const json = await cgFetch<{
      data?: {
        attributes?: {
          holders?: Array<{
            rank?: number;
            address?: string;
            label?: string | null;
            percentage?: string | number;
            value?: string | number | null;
          }>;
        };
      };
    }>(`/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/top_holders?holders=10`, 60_000);

    const rows = json.data?.attributes?.holders || [];
    return rows.map((h, i) => ({
      rank: h.rank ?? i + 1,
      address: h.address || "",
      label: h.label || null,
      percentage: Number(Number(h.percentage || 0).toFixed(2)),
      valueUsd: h.value != null ? Number(h.value) : null,
    }));
  } catch {
    return [];
  }
}

export async function fetchTokenPools(mint: string): Promise<{
  pools: PoolSummary[];
  priceUsd: number;
  priceChange24hPct: number | null;
}> {
  const json = await cgFetch<{
    data?: Array<{
      id: string;
      attributes?: {
        address?: string;
        name?: string;
        pool_created_at?: string | null;
        reserve_in_usd?: string | number;
        base_token_price_usd?: string | number;
        quote_token_price_usd?: string | number;
        price_change_percentage?: { h24?: string | number };
        volume_usd?: { h24?: string | number };
        transactions?: { h24?: { buys?: number; sells?: number } };
      };
      relationships?: {
        dex?: { data?: { id?: string } };
        base_token?: { data?: { id?: string } };
      };
    }>;
  }>(`/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools?page=1`, 30_000);

  const nowMs = Date.now();
  const rawList = json.data || [];
  let priceUsd = 0;
  let priceChange24hPct: number | null = null;

  const pools: PoolSummary[] = rawList.slice(0, 8).map((item) => {
    const a = item.attributes || {};
    const baseId = item.relationships?.base_token?.data?.id || "";
    const isBase = baseId.toLowerCase().endsWith(mint.toLowerCase());
    const pUsd = Number(isBase ? a.base_token_price_usd : a.quote_token_price_usd) || 0;
    if (priceUsd === 0 && pUsd > 0) {
      priceUsd = pUsd;
      const ch = Number(a.price_change_percentage?.h24);
      if (Number.isFinite(ch)) priceChange24hPct = Number(ch.toFixed(2));
    }

    const createdAt = a.pool_created_at || null;
    let ageDays: number | null = null;
    if (createdAt) {
      const t = Date.parse(createdAt);
      if (Number.isFinite(t)) {
        ageDays = Math.max(0, (nowMs - t) / 86_400_000);
      }
    }

    return {
      address: a.address || item.id.replace(/^solana_/, ""),
      name: a.name || "Solana Pool",
      dex: (item.relationships?.dex?.data?.id || "solana-dex").replace(/-/g, " "),
      reserveUsd: Number(a.reserve_in_usd) || 0,
      volume24hUsd: Number(a.volume_usd?.h24) || 0,
      buys24h: Number(a.transactions?.h24?.buys) || 0,
      sells24h: Number(a.transactions?.h24?.sells) || 0,
      createdAt,
      ageDays,
    };
  });

  // Fallback price via onchain token_price if pools did not supply it
  if (priceUsd === 0) {
    const prices = await fetchOnchainTokenPrices([mint]);
    priceUsd = prices[mint] || 0;
  }

  return { pools, priceUsd, priceChange24hPct };
}

export async function fetchOnchainTokenPrices(mints: string[]): Promise<Record<string, number>> {
  const uniq = Array.from(new Set(mints.filter(Boolean)));
  if (uniq.length === 0) return {};
  const chunks: string[][] = [];
  for (let i = 0; i < uniq.length; i += 25) {
    chunks.push(uniq.slice(i, i + 25));
  }
  const out: Record<string, number> = {};
  for (const ch of chunks) {
    try {
      const json = await cgFetch<{
        data?: { attributes?: { token_prices?: Record<string, string | number> } };
      }>(`/onchain/simple/networks/solana/token_price/${encodeURIComponent(ch.join(","))}`, 30_000);
      const map = json.data?.attributes?.token_prices || {};
      for (const [k, v] of Object.entries(map)) {
        const num = Number(v);
        if (Number.isFinite(num) && num > 0) out[k] = num;
      }
    } catch {
      // ignore chunk error gracefully
    }
  }
  return out;
}

export async function fetchFiatRatesPerUsd(): Promise<Record<FiatCode, number>> {
  const vs = "usd,eur,gbp,uah,cad,aud,jpy,php,ngn";
  const json = await cgFetch<Record<string, Record<string, number>>>(
    `/simple/price?ids=usd-coin&vs_currencies=${vs}`,
    60_000
  );
  const usdc = json["usd-coin"] || {};
  const usdBase = usdc.usd || 1;
  return {
    USD: 1,
    EUR: (usdc.eur || 0.92) / usdBase,
    GBP: (usdc.gbp || 0.77) / usdBase,
    UAH: (usdc.uah || 41.5) / usdBase,
    CAD: (usdc.cad || 1.42) / usdBase,
    AUD: (usdc.aud || 1.51) / usdBase,
    JPY: (usdc.jpy || 152) / usdBase,
    PHP: (usdc.php || 58.2) / usdBase,
    NGN: (usdc.ngn || 1550) / usdBase,
  };
}

export async function fetchLiveRiskyNewLaunch(): Promise<{
  mint: string;
  symbol: string;
  name: string;
  reserveUsd: number;
} | null> {
  try {
    const json = await cgFetch<{
      data?: Array<{
        attributes?: { name?: string; reserve_in_usd?: string | number };
        relationships?: { base_token?: { data?: { id?: string } } };
      }>;
    }>("/onchain/networks/solana/new_pools?page=1", 60_000);

    const list = json.data || [];
    for (const p of list) {
      const baseId = p.relationships?.base_token?.data?.id || "";
      const mint = baseId.replace(/^solana_/, "");
      const reserve = Number(p.attributes?.reserve_in_usd) || 0;
      if (mint && mint !== NATIVE_SOL_MINT && reserve > 500 && reserve < 40_000) {
        const rawName = (p.attributes?.name || "New Launch").split("/")[0].trim();
        return {
          mint,
          symbol: rawName.slice(0, 10),
          name: `${rawName} (new launch)`,
          reserveUsd: reserve,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function searchSolanaTokenByQuery(query: string): Promise<Array<{ mint: string; name: string; symbol: string; reserveUsd: number }>> {
  try {
    const json = await cgFetch<{
      data?: Array<{
        attributes?: { name?: string; reserve_in_usd?: string | number };
        relationships?: { base_token?: { data?: { id?: string } } };
      }>;
    }>(`/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&page=1`, 30_000);

    const seen = new Set<string>();
    const results: Array<{ mint: string; name: string; symbol: string; reserveUsd: number }> = [];
    for (const item of json.data || []) {
      const baseId = item.relationships?.base_token?.data?.id || "";
      const mint = baseId.replace(/^solana_/, "");
      if (!mint || seen.has(mint)) continue;
      seen.add(mint);
      const raw = (item.attributes?.name || "").split("/")[0].trim();
      results.push({
        mint,
        symbol: raw.slice(0, 12) || "TOKEN",
        name: item.attributes?.name || raw,
        reserveUsd: Number(item.attributes?.reserve_in_usd) || 0,
      });
      if (results.length >= 6) break;
    }
    return results;
  } catch {
    return [];
  }
}
