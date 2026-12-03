export type SafetyVerdict = "established" | "caution" | "high_risk";
export type CheckStatus = "pass" | "warn" | "fail";

export interface SafetyCheckItem {
  id: string;
  question: string;
  status: CheckStatus;
  shortAnswer: string;
  explanation: string;
  detailValue?: string;
}

export interface TopHolderItem {
  rank: number;
  address: string;
  label: string | null;
  percentage: number;
  valueUsd: number | null;
}

export interface PoolSummary {
  address: string;
  name: string;
  dex: string;
  reserveUsd: number;
  volume24hUsd: number;
  buys24h: number;
  sells24h: number;
  createdAt: string | null;
  ageDays: number | null;
}

export interface SafetyReport {
  mint: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number;
  priceChange24hPct: number | null;
  verdict: SafetyVerdict;
  verdictTitle: string;
  verdictSummary: string;
  score: number;
  isRegulatedAsset: boolean;
  onChainSlot: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  totalLiquidityUsd: number;
  volume24hUsd: number;
  buys24h: number;
  sells24h: number;
  oldestPoolAgeDays: number | null;
  top10HolderPct: number | null;
  totalHoldersCount: number | null;
  slippage100UsdPct: number;
  slippage1000UsdPct: number;
  gtScore: number | null;
  checks: SafetyCheckItem[];
  topHolders: TopHolderItem[];
  topPools: PoolSummary[];
  solscanUrl: string;
  jupiterUrl: string;
  checkedAt: string;
}

export type FiatCode = "EUR" | "USD" | "GBP" | "UAH" | "CAD" | "AUD" | "JPY" | "PHP" | "NGN";

export interface FiatCurrencyMeta {
  code: FiatCode;
  symbol: string;
  name: string;
  exampleBill: number;
  exampleLabel: string;
}

export interface PayTokenMeta {
  mint: string;
  symbol: string;
  name: string;
  coingeckoId?: string;
  decimals: number;
  isNativeSol?: boolean;
  isRegulated?: boolean;
  imageUrl?: string;
}

export interface PayQuoteResponse {
  fiatCode: FiatCode;
  fiatAmount: number;
  usdValue: number;
  fiatPerUsd: number;
  token: PayTokenMeta;
  tokenPriceUsd: number;
  tokenPriceInFiat: number;
  tokenAmountNeeded: number;
  poolLiquidityUsd: number;
  estimatedSlippagePct: number;
  liquidityStatus: CheckStatus;
  liquidityMessage: string;
  recipient: string;
  memo: string;
  solanaPayUri: string;
  jupiterSwapUrl: string;
  usdcMerchantSettlement: number;
  quotedAt: string;
}

export interface WalletTokenBalance {
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  decimals: number;
  priceUsd: number | null;
  valueUsd: number | null;
  isNativeSol?: boolean;
}

export interface WalletLookupResponse {
  address: string;
  slot: number;
  totalValueUsd: number;
  balances: WalletTokenBalance[];
  fetchedAt: string;
}

export interface QuickTokenPreset {
  mint: string;
  symbol: string;
  name: string;
  tag: string;
  isRiskyExample?: boolean;
}
