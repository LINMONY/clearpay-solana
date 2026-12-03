"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Loader2,
} from "lucide-react";
import type { CheckStatus, QuickTokenPreset, SafetyReport } from "@/lib/types";
import { formatAgePlain, formatUsdCompact } from "@/lib/safety";

interface TokenSafetyViewProps {
  report: SafetyReport | null;
  loading: boolean;
  error: string | null;
  presets: QuickTokenPreset[];
  activeMint: string;
  onInspect: (mintOrQuery: string) => void;
  onPayWithToken: (mint: string) => void;
}

function formatPrice(p: number): string {
  if (!Number.isFinite(p) || p <= 0) return "$0.00";
  if (p >= 1) return `$${p.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (p >= 0.01) return `$${p.toFixed(4)}`;
  return `$${p.toFixed(7)}`;
}

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === "pass") {
    return <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--safe)]" strokeWidth={2} />;
  }
  if (status === "warn") {
    return <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--caution)]" strokeWidth={2} />;
  }
  return <ShieldAlert className="h-5 w-5 shrink-0 text-[var(--danger)]" strokeWidth={2} />;
}

function verdictStyles(verdict: SafetyReport["verdict"]) {
  if (verdict === "established") {
    return {
      bg: "bg-[var(--safe-soft)]",
      border: "border-[var(--safe-border)]",
      text: "text-[var(--safe)]",
      badge: "bg-[var(--safe)] text-white",
      Icon: ShieldCheck,
    };
  }
  if (verdict === "caution") {
    return {
      bg: "bg-[var(--caution-soft)]",
      border: "border-[var(--caution-border)]",
      text: "text-[var(--caution)]",
      badge: "bg-[var(--caution)] text-white",
      Icon: AlertTriangle,
    };
  }
  return {
    bg: "bg-[var(--danger-soft)]",
    border: "border-[var(--danger-border)]",
    text: "text-[var(--danger)]",
    badge: "bg-[var(--danger)] text-white",
    Icon: ShieldAlert,
  };
}

export function TokenSafetyView({
  report,
  loading,
  error,
  presets,
  activeMint,
  onInspect,
  onPayWithToken,
}: TokenSafetyViewProps) {
  const [query, setQuery] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [copiedBlink, setCopiedBlink] = useState(false);
  const [testSpendUsd, setTestSpendUsd] = useState<number>(100);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onInspect(trimmed);
  };

  const handleCopyBlink = async () => {
    if (!report) return;
    const blinkUrl = `${window.location.origin}/api/actions/check?mint=${encodeURIComponent(report.mint)}`;
    try {
      await navigator.clipboard.writeText(blinkUrl);
      setCopiedBlink(true);
      setTimeout(() => setCopiedBlink(false), 2000);
    } catch {
      // ignore clipboard denial
    }
  };

  const totalTxns = report ? report.buys24h + report.sells24h : 0;
  const buyPct = totalTxns > 0 && report ? Math.round((report.buys24h / totalTxns) * 100) : 50;
  const sellPct = 100 - buyPct;

  const customSlippage =
    report && report.totalLiquidityUsd > 0
      ? Math.min(
          99.9,
          Math.max(
            0.01,
            Number(
              (
                (testSpendUsd /
                  ((report.topPools[0]?.reserveUsd || report.totalLiquidityUsd) * 0.5 + testSpendUsd)) *
                100
              ).toFixed(2)
            )
          )
        )
      : 0;

  return (
    <section className="space-y-6">
      {/* Hero heading + 1 plain sentence (visible immediately above fold) */}
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl">
          Check any Solana token before you buy
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-[var(--ink-secondary)]">
          Paste a token address or name to get a plain-English safety check powered by live Solana Mainnet and CoinGecko data.
        </p>
      </div>

      {/* Search bar + quick presets */}
      <div className="space-y-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              strokeWidth={2}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Paste Solana token address or type BONK, JUP, NVDAx..."
              aria-label="Solana token address or name"
              className="w-full rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] py-3 pr-4 pl-10 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] shadow-[var(--shadow-control)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn-tactile inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-3 text-base font-semibold text-white hover:bg-[var(--brand-hover)] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>Check safety</span>
          </button>
        </form>

        {/* Quick examples including live brand-new risky launch */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-[var(--ink-muted)]">Try an example:</span>
          {presets.map((p) => {
            const isSelected = activeMint === p.mint;
            return (
              <button
                key={p.mint}
                type="button"
                onClick={() => {
                  setQuery("");
                  onInspect(p.mint);
                }}
                className={`btn-tactile inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium ${
                  isSelected
                    ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white"
                    : p.isRiskyExample
                      ? "border-[var(--caution-border)] bg-[var(--caution-soft)] text-[var(--caution)] hover:border-[var(--caution)]"
                      : "border-[var(--rule)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--rule-strong)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <span>{p.symbol}</span>
                <span
                  className={`text-xs ${
                    isSelected
                      ? "text-white/80"
                      : p.isRiskyExample
                        ? "text-[var(--caution)]"
                        : "text-[var(--ink-muted)]"
                  }`}
                >
                  {p.tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !report && (
        <div className="surface-sheet rounded-2xl p-8 text-center">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[var(--brand)]" />
          <p className="mt-3 text-base font-medium text-[var(--ink-primary)]">
            Reading live Solana Mainnet authorities and CoinGecko liquidity...
          </p>
        </div>
      )}

      {/* Main unified safety report sheet (zero nested cards!) */}
      {report && (() => {
        const vs = verdictStyles(report.verdict);
        const VerdictIcon = vs.Icon;

        return (
          <div className="surface-sheet overflow-hidden rounded-2xl">
            {/* Top Verdict Header */}
            <div className={`border-b ${vs.border} ${vs.bg} px-5 py-5 sm:px-7 sm:py-6`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  {report.imageUrl ? (
                    <img
                      src={report.imageUrl}
                      alt={report.name}
                      className="h-12 w-12 shrink-0 rounded-full border border-[var(--rule)] bg-white object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--rule)] bg-white font-display text-base font-bold text-[var(--ink-primary)]">
                      {report.symbol.slice(0, 3)}
                    </div>
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                        {report.name}
                      </h2>
                      <span className="font-mono-num text-sm font-medium text-[var(--ink-secondary)]">
                        {report.symbol}
                      </span>
                      <span className="font-mono-num text-base font-semibold text-[var(--ink-primary)]">
                        {formatPrice(report.priceUsd)}
                      </span>
                      {report.priceChange24hPct !== null && (
                        <span
                          className={`font-mono-num text-sm font-semibold ${
                            report.priceChange24hPct >= 0 ? "text-[var(--safe)]" : "text-[var(--danger)]"
                          }`}
                        >
                          {report.priceChange24hPct >= 0 ? "+" : ""}
                          {report.priceChange24hPct}% today
                        </span>
                      )}
                    </div>

                    <div className={`flex items-center gap-2 pt-0.5 text-base font-semibold ${vs.text}`}>
                      <VerdictIcon className="h-5 w-5 shrink-0" strokeWidth={2.1} />
                      <span>{report.verdictTitle}</span>
                    </div>
                    <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-primary)]">
                      {report.verdictSummary}
                    </p>
                  </div>
                </div>

                {/* Clear numeric safety score */}
                <div className="flex flex-col items-end gap-1">
                  <span className={`font-mono-num rounded-xl px-3.5 py-1.5 text-sm font-semibold ${vs.badge}`}>
                    Safety {report.score} / 100
                  </span>
                  {report.onChainSlot && (
                    <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                      Solana slot #{report.onChainSlot.toLocaleString("en-US")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 5 Plain-English Safety Checks */}
            <div className="divide-y divide-[var(--rule)] px-5 sm:px-7">
              {report.checks.map((item) => (
                <div key={item.id} className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      <StatusIcon status={item.status} />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-[var(--ink-secondary)]">{item.question}</p>
                      <p className="text-base font-semibold text-[var(--ink-primary)]">{item.shortAnswer}</p>
                      <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{item.explanation}</p>
                    </div>
                  </div>
                  {item.detailValue && (
                    <span className="font-mono-num shrink-0 self-start rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]">
                      {item.detailValue}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Market Activity + Interactive "If you buy $X" Price Impact Preview */}
            <div className="grid gap-6 border-t border-[var(--rule)] bg-[var(--bg-canvas)]/55 px-5 py-5 sm:grid-cols-2 sm:px-7">
              {/* Buy vs Sell bar */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    Last 24 hours of trading
                  </span>
                  <span className="font-mono-num text-xs text-[var(--ink-secondary)]">
                    Volume {formatUsdCompact(report.volume24hUsd)}
                  </span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full bg-[var(--safe)]"
                    style={{ width: `${buyPct}%` }}
                    title={`Buys: ${buyPct}%`}
                  />
                  <div
                    className="h-full bg-[var(--danger)]"
                    style={{ width: `${sellPct}%` }}
                    title={`Sells: ${sellPct}%`}
                  />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[var(--safe)]">
                    Buys {buyPct}% ({report.buys24h.toLocaleString("en-US")})
                  </span>
                  <span className="font-medium text-[var(--danger)]">
                    Sells {sellPct}% ({report.sells24h.toLocaleString("en-US")})
                  </span>
                </div>
              </div>

              {/* Interactive purchase size impact preview */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">
                    If you buy right now
                  </span>
                  <div className="flex items-center gap-1">
                    {[50, 100, 500, 1000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTestSpendUsd(amt)}
                        className={`btn-tactile font-mono-num rounded-lg px-2 py-1 text-xs font-semibold ${
                          testSpendUsd === amt
                            ? "bg-[var(--ink-primary)] text-white"
                            : "bg-[var(--bg-surface)] text-[var(--ink-secondary)] border border-[var(--rule)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                  A <span className="font-mono-num font-semibold text-[var(--ink-primary)]">${testSpendUsd}</span> swap
                  moves the pool price by roughly{" "}
                  <span
                    className={`font-mono-num font-semibold ${
                      customSlippage > 2
                        ? "text-[var(--danger)]"
                        : customSlippage > 0.5
                          ? "text-[var(--caution)]"
                          : "text-[var(--safe)]"
                    }`}
                  >
                    {customSlippage}%
                  </span>
                  {customSlippage > 2
                    ? " — high slippage, consider a smaller trade."
                    : " — clean entry and exit."}
                </p>
              </div>
            </div>

            {/* Expandable On-Chain Details (Holders + Pools) */}
            <div className="border-t border-[var(--rule)] px-5 py-3.5 sm:px-7">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="btn-tactile flex w-full items-center justify-between py-1 text-sm font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <span>
                  Inspect raw on-chain details ({report.topHolders.length} top holders, {report.topPools.length} pools)
                </span>
                {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showDetails && (
                <div className="mt-4 grid gap-6 border-t border-[var(--rule)] pt-4 sm:grid-cols-2">
                  {/* Top holders */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                      Largest token holders (CoinGecko)
                    </h3>
                    {report.topHolders.length === 0 ? (
                      <p className="text-sm text-[var(--ink-muted)]">Holder breakdown unavailable for this mint.</p>
                    ) : (
                      <div className="divide-y divide-[var(--rule)] text-sm">
                        {report.topHolders.slice(0, 6).map((h) => (
                          <div key={`${h.rank}-${h.address}`} className="flex items-center justify-between py-2">
                            <div className="min-w-0">
                              <a
                                href={`https://solscan.io/account/${h.address}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono-num text-xs text-[var(--brand)] hover:underline"
                              >
                                #{h.rank} {h.address.slice(0, 6)}…{h.address.slice(-4)}
                              </a>
                              {h.label && (
                                <span className="ml-2 text-xs text-[var(--ink-muted)]">{h.label}</span>
                              )}
                            </div>
                            <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                              {h.percentage}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Top liquidity pools */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                      Active Solana liquidity pools
                    </h3>
                    <div className="divide-y divide-[var(--rule)] text-sm">
                      {report.topPools.slice(0, 5).map((p) => (
                        <div key={p.address} className="flex items-center justify-between py-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--ink-primary)]">{p.name}</p>
                            <p className="text-xs text-[var(--ink-muted)]">
                              {p.dex} ({formatAgePlain(p.ageDays)})
                            </p>
                          </div>
                          <span className="font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                            {formatUsdCompact(p.reserveUsd)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule)] bg-[var(--bg-surface)] px-5 py-4 sm:px-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onPayWithToken(report.mint)}
                  className="btn-tactile inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
                >
                  <span>Pay a bill with {report.symbol}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCopyBlink}
                  className="btn-tactile inline-flex items-center gap-2 rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
                >
                  {copiedBlink ? <Check className="h-4 w-4 text-[var(--safe)]" /> : <Copy className="h-4 w-4" />}
                  <span>{copiedBlink ? "Solana Blink copied" : "Copy Solana Blink"}</span>
                </button>
              </div>

              <div className="flex items-center gap-4 text-sm font-medium">
                <a
                  href={report.solscanUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                >
                  <span>Solscan</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={report.jupiterUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline"
                >
                  <span>Swap on Jupiter</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
