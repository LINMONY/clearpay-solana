"use client";

import { ShieldCheck, Receipt, Wallet } from "lucide-react";

export type AppMode = "check" | "pay";

interface TopNavProps {
  mode: AppMode;
  onModeChange: (m: AppMode) => void;
  walletAddress: string | null;
  walletUsd: number | null;
  onOpenWallet: () => void;
}

export function TopNav({
  mode,
  onModeChange,
  walletAddress,
  walletUsd,
  onOpenWallet,
}: TopNavProps) {
  return (
    <header className="border-b border-[var(--rule)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        {/* Bespoke ClearPay brand mark */}
        <button
          type="button"
          onClick={() => onModeChange("check")}
          className="btn-tactile flex items-center gap-2.5 text-left"
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="9" fill="#0F6D52" />
            <path
              d="M16 6.5L23.5 9.6V15.5C23.5 20.1 20.3 24 16 25.5C11.7 24 8.5 20.1 8.5 15.5V9.6L16 6.5Z"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M12.6 16.1L15 18.5L19.8 13.7"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
            ClearPay
          </span>
        </button>

        {/* Clean 2-mode pill-in-track switcher */}
        <nav
          aria-label="Primary modes"
          className="flex items-center rounded-xl border border-[var(--rule)] bg-[var(--bg-subtle)] p-1"
        >
          <button
            type="button"
            onClick={() => onModeChange("check")}
            className={`btn-tactile flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold ${
              mode === "check"
                ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-[var(--brand)]" strokeWidth={1.9} />
            <span>Check a token</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange("pay")}
            className={`btn-tactile flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold ${
              mode === "pay"
                ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[var(--shadow-control)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            }`}
          >
            <Receipt className="h-4 w-4 text-[var(--brand)]" strokeWidth={1.9} />
            <span>Pay a bill</span>
          </button>
        </nav>

        {/* Wallet button */}
        <button
          type="button"
          onClick={onOpenWallet}
          className={`btn-tactile flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold ${
            walletAddress
              ? "border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand)]"
              : "border-[var(--rule-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <Wallet className="h-4 w-4" strokeWidth={1.85} />
          {walletAddress ? (
            <span className="font-mono-num">
              {walletAddress.slice(0, 4)}…{walletAddress.slice(-4)}
              {walletUsd !== null ? ` ($${walletUsd.toLocaleString("en-US", { maximumFractionDigits: 0 })})` : ""}
            </span>
          ) : (
            <span>Connect wallet</span>
          )}
        </button>
      </div>
    </header>
  );
}
