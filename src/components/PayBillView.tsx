"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  ShieldAlert,
  Smartphone,
  Wallet,
} from "lucide-react";
import type {
  FiatCode,
  FiatCurrencyMeta,
  PayQuoteResponse,
  PayTokenMeta,
  WalletTokenBalance,
} from "@/lib/types";

interface PayBillViewProps {
  fiatCurrencies: FiatCurrencyMeta[];
  payTokens: PayTokenMeta[];
  selectedMint: string;
  onSelectMint: (mint: string) => void;
  walletAddress: string | null;
  walletBalances: WalletTokenBalance[];
  onOpenWallet: () => void;
}

const BILL_PRESETS: Array<{ fiat: FiatCode; amount: number; label: string }> = [
  { fiat: "EUR", amount: 18.5, label: "€18.50 Lisbon lunch" },
  { fiat: "GBP", amount: 42, label: "£42 London dinner" },
  { fiat: "UAH", amount: 850, label: "₴850 Kyiv coworking" },
  { fiat: "USD", amount: 24, label: "$24 Coffee & pastry" },
  { fiat: "JPY", amount: 3200, label: "¥3,200 Tokyo ramen" },
];

function formatTokenQty(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return "0";
  if (qty >= 1000) return qty.toLocaleString("en-US", { maximumFractionDigits: 1 });
  if (qty >= 1) return qty.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return qty.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

export function PayBillView({
  fiatCurrencies,
  payTokens,
  selectedMint,
  onSelectMint,
  walletAddress,
  walletBalances,
  onOpenWallet,
}: PayBillViewProps) {
  const [fiat, setFiat] = useState<FiatCode>("EUR");
  const [amountStr, setAmountStr] = useState<string>("18.50");
  const [memo, setMemo] = useState<string>("Lisbon espresso & lunch");
  const [recipient, setRecipient] = useState<string>("86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY");
  const [quote, setQuote] = useState<PayQuoteResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string>("");
  const [copiedUri, setCopiedUri] = useState<boolean>(false);

  const fiatMeta = fiatCurrencies.find((c) => c.code === fiat) || {
    code: fiat,
    symbol: "$",
    name: fiat,
    exampleBill: 20,
    exampleLabel: "Payment",
  };

  useEffect(() => {
    const num = Number(amountStr.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          fiat,
          amount: String(num),
          mint: selectedMint,
          recipient,
          memo,
        });
        const res = await fetch(`/api/quote?${params.toString()}`, { signal: controller.signal });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not quote payment");
        setQuote(json as PayQuoteResponse);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError(e instanceof Error ? e.message : "Quote error");
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fiat, amountStr, selectedMint, recipient, memo]);

  useEffect(() => {
    if (!quote?.solanaPayUri) {
      setQrSvg("");
      return;
    }
    let active = true;
    QRCode.toString(quote.solanaPayUri, {
      type: "svg",
      width: 210,
      margin: 1,
      color: { dark: "#181815", light: "#FFFFFF" },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg("");
      });
    return () => {
      active = false;
    };
  }, [quote?.solanaPayUri]);

  const balanceMap = new Map(walletBalances.map((b) => [b.mint, b]));
  const selectedBalance = balanceMap.get(selectedMint);
  const hasEnoughBalance =
    selectedBalance && quote ? selectedBalance.amount >= quote.tokenAmountNeeded : null;

  const handleCopyUri = async () => {
    if (!quote) return;
    try {
      await navigator.clipboard.writeText(quote.solanaPayUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <section className="space-y-6">
      {/* Hero heading + 1 plain sentence */}
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
          Pay any local bill with any Solana token
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-[var(--ink-secondary)]">
          Price the bill in euros, pounds, hryvnias, or dollars. ClearPay quotes the live CoinGecko rate, checks pool liquidity, and builds a scannable Solana Pay QR.
        </p>
      </div>

      {/* Quick everyday bill presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-[var(--ink-muted)]">Everyday examples:</span>
        {BILL_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setFiat(p.fiat);
              setAmountStr(String(p.amount));
              setMemo(p.label.replace(/^[^\s]+\s+/, ""));
            }}
            className={`btn-tactile rounded-full border px-3 py-1.5 text-sm font-medium ${
              fiat === p.fiat && Number(amountStr) === p.amount
                ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white"
                : "border-[var(--rule)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Single unified Checkout Sheet */}
      <div className="surface-sheet grid overflow-hidden rounded-2xl md:grid-cols-[1.18fr_0.82fr]">
        {/* Left: Bill & Token Selection */}
        <div className="space-y-6 p-5 sm:p-7">
          {/* Bill amount + currency */}
          <div className="space-y-2">
            <label htmlFor="bill-amount" className="block text-sm font-semibold text-[var(--ink-primary)]">
              Bill amount in local currency
            </label>
            <div className="flex items-stretch gap-2.5">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono-num text-lg font-semibold text-[var(--ink-muted)]">
                  {fiatMeta.symbol}
                </span>
                <input
                  id="bill-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="font-mono-num w-full rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] py-3 pr-4 pl-11 text-xl font-semibold text-[var(--ink-primary)]"
                />
              </div>
              <select
                aria-label="Local currency"
                value={fiat}
                onChange={(e) => setFiat(e.target.value as FiatCode)}
                className="rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3.5 py-3 text-base font-semibold text-[var(--ink-primary)]"
              >
                {fiatCurrencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Token selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--ink-primary)]">
                Pay with any token you hold
              </span>
              {!walletAddress && (
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="btn-tactile inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand)] hover:underline"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>Check my wallet balances</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {payTokens.map((t) => {
                const active = selectedMint === t.mint;
                const bal = balanceMap.get(t.mint);
                return (
                  <button
                    key={t.mint}
                    type="button"
                    onClick={() => onSelectMint(t.mint)}
                    className={`btn-tactile flex flex-col items-start rounded-xl border px-3 py-2.5 text-left ${
                      active
                        ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                        : "border-[var(--rule)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <span className="text-sm font-semibold">{t.symbol}</span>
                    <span className="w-full truncate text-xs text-[var(--ink-secondary)]">
                      {bal ? `${formatTokenQty(bal.amount)} owned` : t.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recipient + Memo */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="recipient-addr" className="text-sm font-semibold text-[var(--ink-primary)]">
                  Recipient Solana address
                </label>
                {walletAddress && (
                  <button
                    type="button"
                    onClick={() => setRecipient(walletAddress)}
                    className="text-xs font-semibold text-[var(--brand)] hover:underline"
                  >
                    Use mine
                  </button>
                )}
              </div>
              <input
                id="recipient-addr"
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs text-[var(--ink-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bill-memo" className="block text-sm font-semibold text-[var(--ink-primary)]">
                Receipt note
              </label>
              <input
                id="bill-memo"
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="Dinner split, invoice #12..."
                className="w-full rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--ink-primary)]"
              />
            </div>
          </div>

          {/* Live Liquidity Safety Banner */}
          {quote && (
            <div
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${
                quote.liquidityStatus === "pass"
                  ? "border-[var(--safe-border)] bg-[var(--safe-soft)] text-[var(--safe)]"
                  : quote.liquidityStatus === "warn"
                    ? "border-[var(--caution-border)] bg-[var(--caution-soft)] text-[var(--caution)]"
                    : "border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]"
              }`}
            >
              {quote.liquidityStatus === "pass" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : quote.liquidityStatus === "warn" ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="space-y-0.5">
                <p className="font-semibold">Live conversion safety check</p>
                <p className="text-[var(--ink-primary)]">{quote.liquidityMessage}</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-3.5 text-sm text-[var(--danger)]">
              {error}
            </div>
          )}
        </div>

        {/* Right: Scannable Solana Pay QR & Live Receipt */}
        <div className="flex flex-col justify-between border-t border-[var(--rule)] bg-[var(--bg-canvas)]/70 p-5 sm:p-7 md:border-t-0 md:border-l">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-semibold text-[var(--ink-primary)]">
                Solana Pay checkout
              </span>
              {loading && <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />}
            </div>

            {quote ? (
              <>
                {/* Main clear conversion number */}
                <div className="space-y-1">
                  <p className="text-sm text-[var(--ink-secondary)]">Customer pays</p>
                  <p className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
                    {formatTokenQty(quote.tokenAmountNeeded)} {quote.token.symbol}
                  </p>
                  <p className="text-sm text-[var(--ink-secondary)]">
                    Settles as{" "}
                    <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                      ${quote.usdcMerchantSettlement.toFixed(2)} USDC
                    </span>{" "}
                    ({fiatMeta.symbol}
                    {quote.fiatAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                  </p>
                  <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                    Live rate: 1 {quote.token.symbol} = {fiatMeta.symbol}
                    {quote.tokenPriceInFiat >= 1
                      ? quote.tokenPriceInFiat.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : quote.tokenPriceInFiat.toFixed(6)}
                  </p>
                </div>

                {/* Wallet sufficiency feedback */}
                {hasEnoughBalance !== null && (
                  <p
                    className={`text-sm font-medium ${
                      hasEnoughBalance ? "text-[var(--safe)]" : "text-[var(--caution)]"
                    }`}
                  >
                    {hasEnoughBalance
                      ? `Covered by your wallet (${formatTokenQty(selectedBalance!.amount)} ${quote.token.symbol} available)`
                      : `Wallet holds ${formatTokenQty(selectedBalance!.amount)} ${quote.token.symbol} — pick another token or top up`}
                  </p>
                )}

                {/* Crisp client-rendered SVG Solana Pay QR Code */}
                <div className="flex flex-col items-center rounded-xl border border-[var(--rule)] bg-white p-4">
                  {qrSvg ? (
                    <div
                      className="h-[196px] w-[196px]"
                      aria-label="Solana Pay QR Code"
                      dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
                  ) : (
                    <div className="flex h-[196px] w-[196px] items-center justify-center text-sm text-[var(--ink-muted)]">
                      Generating QR...
                    </div>
                  )}
                  <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                    <Smartphone className="h-3.5 w-3.5 text-[var(--brand)]" />
                    <span>Scan with Phantom or Solflare</span>
                  </p>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-sm text-[var(--ink-muted)]">
                Enter a bill amount to generate a live Solana Pay quote.
              </div>
            )}
          </div>

          {quote && (
            <div className="mt-5 space-y-2.5">
              <a
                href={quote.solanaPayUri}
                className="btn-tactile flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
              >
                <span>Open in Solana wallet</span>
                <ExternalLink className="h-4 w-4" />
              </a>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyUri}
                  className="btn-tactile inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                >
                  {copiedUri ? <Check className="h-3.5 w-3.5 text-[var(--safe)]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUri ? "Copied URI" : "Copy Solana Pay"}</span>
                </button>
                <a
                  href={quote.jupiterSwapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-tactile inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <span>Swap to USDC</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
