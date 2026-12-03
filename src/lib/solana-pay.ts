import { NATIVE_SOL_MINT } from "./safety";

export interface SolanaPayUriParams {
  recipient: string;
  amount: number;
  splTokenMint?: string;
  label?: string;
  message?: string;
  memo?: string;
}

/**
 * Builds an official Solana Pay Transfer Request URI:
 * solana:<recipient>?amount=<amount>&spl-token=<mint>&label=<label>&message=<message>&memo=<memo>
 */
export function buildSolanaPayUri(params: SolanaPayUriParams): string {
  const cleanRecipient = params.recipient.trim();
  const q = new URLSearchParams();

  if (Number.isFinite(params.amount) && params.amount > 0) {
    // Limit to sensible decimal precision without scientific notation
    const formatted = params.amount >= 1 ? params.amount.toFixed(6) : params.amount.toFixed(9);
    q.set("amount", formatted.replace(/\.?0+$/, ""));
  }

  if (params.splTokenMint && params.splTokenMint !== NATIVE_SOL_MINT) {
    q.set("spl-token", params.splTokenMint);
  }

  if (params.label?.trim()) {
    q.set("label", params.label.trim().slice(0, 64));
  }

  if (params.message?.trim()) {
    q.set("message", params.message.trim().slice(0, 120));
  }

  if (params.memo?.trim()) {
    q.set("memo", params.memo.trim().slice(0, 64));
  }

  const qs = q.toString();
  return qs ? `solana:${cleanRecipient}?${qs}` : `solana:${cleanRecipient}`;
}

export function buildJupiterSwapUrl(inputMint: string, outputMint: string): string {
  return `https://jup.ag/swap/${encodeURIComponent(inputMint)}-${encodeURIComponent(outputMint)}`;
}
