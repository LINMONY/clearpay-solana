import { NATIVE_SOL_MINT } from "./safety";
import { PAY_TOKENS } from "./coingecko";

const DEFAULT_RPCS = [
  process.env.SOLANA_RPC_URL?.trim(),
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
].filter((u): u is string => Boolean(u));

export const DEMO_MAINNET_WALLET = "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY";
export const DEMO_MERCHANT_WALLET = "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY";

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaAddress(addr: string): boolean {
  return BASE58_RE.test(addr.trim());
}

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  let lastErr: unknown;
  for (const endpoint of DEFAULT_RPCS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
      const json = (await res.json()) as { result?: T; error?: { message?: string } };
      if (json.error) throw new Error(json.error.message || "Solana RPC error");
      return json.result as T;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Solana RPC unavailable");
}

export interface OnChainMintCheck {
  slot: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  decimals: number | null;
}

export async function fetchMintAuthoritiesOnChain(mint: string): Promise<OnChainMintCheck> {
  if (mint === NATIVE_SOL_MINT || !isValidSolanaAddress(mint)) {
    return { slot: null, mintAuthority: null, freezeAuthority: null, decimals: 9 };
  }
  try {
    const res = await rpcCall<{
      context?: { slot?: number };
      value?: {
        data?: {
          parsed?: {
            info?: {
              mintAuthority?: string | null;
              freezeAuthority?: string | null;
              decimals?: number;
            };
          };
        };
      } | null;
    }>("getAccountInfo", [mint, { encoding: "jsonParsed" }]);

    const info = res?.value?.data?.parsed?.info;
    return {
      slot: res?.context?.slot ?? null,
      mintAuthority: info?.mintAuthority || null,
      freezeAuthority: info?.freezeAuthority || null,
      decimals: typeof info?.decimals === "number" ? info.decimals : null,
    };
  } catch {
    return { slot: null, mintAuthority: null, freezeAuthority: null, decimals: null };
  }
}

export interface RawWalletAccount {
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  decimals: number;
  isNativeSol?: boolean;
}

const KNOWN_BY_MINT = new Map(PAY_TOKENS.map((t) => [t.mint, t]));

export async function fetchWalletBalancesOnChain(address: string): Promise<{
  slot: number;
  accounts: RawWalletAccount[];
}> {
  if (!isValidSolanaAddress(address)) {
    throw new Error("Invalid Solana wallet address.");
  }

  const [balRes, splRes] = await Promise.all([
    rpcCall<{ context?: { slot?: number }; value?: number }>("getBalance", [address]),
    rpcCall<{
      context?: { slot?: number };
      value?: Array<{
        account?: {
          data?: {
            parsed?: {
              info?: {
                mint?: string;
                tokenAmount?: { uiAmount?: number | null; decimals?: number };
              };
            };
          };
        };
      }>;
    }>("getTokenAccountsByOwner", [
      address,
      { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" },
      { encoding: "jsonParsed" },
    ]),
  ]);

  const slot = balRes?.context?.slot || splRes?.context?.slot || 0;
  const solAmount = Number(((balRes?.value || 0) / 1e9).toFixed(6));

  const accounts: RawWalletAccount[] = [
    {
      mint: NATIVE_SOL_MINT,
      symbol: "SOL",
      name: "Solana",
      amount: solAmount,
      decimals: 9,
      isNativeSol: true,
    },
  ];

  for (const item of splRes?.value || []) {
    const info = item.account?.data?.parsed?.info;
    const mint = info?.mint;
    const amt = info?.tokenAmount?.uiAmount ?? 0;
    const dec = info?.tokenAmount?.decimals ?? 6;
    if (!mint || !amt || amt <= 0) continue;
    const known = KNOWN_BY_MINT.get(mint);
    accounts.push({
      mint,
      symbol: known?.symbol || `${mint.slice(0, 4)}…${mint.slice(-3)}`,
      name: known?.name || "SPL Token",
      amount: amt,
      decimals: dec,
    });
  }

  return { slot, accounts };
}
