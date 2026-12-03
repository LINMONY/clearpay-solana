"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Wallet, X } from "lucide-react";
import type { WalletLookupResponse } from "@/lib/types";

interface WalletDrawerProps {
  open: boolean;
  onClose: () => void;
  walletData: WalletLookupResponse | null;
  loading: boolean;
  error: string | null;
  onLookupAddress: (addr: string) => void;
  onLoadDemo: () => void;
  onUseTokenForBill: (mint: string) => void;
}

declare global {
  interface Window {
    solana?: {
      isPhantom?: boolean;
      connect: () => Promise<{ publicKey: { toString: () => string } }>;
    };
  }
}

export function WalletDrawer({
  open,
  onClose,
  walletData,
  loading,
  error,
  onLookupAddress,
  onLoadDemo,
  onUseTokenForBill,
}: WalletDrawerProps) {
  const [inputAddr, setInputAddr] = useState("");
  const [extError, setExtError] = useState<string | null>(null);

  if (!open) return null;

  const handleConnectBrowserWallet = async () => {
    setExtError(null);
    if (!window.solana) {
      setExtError("No Phantom or Solflare extension detected in this browser. Try loading the public Mainnet demo wallet below.");
      return;
    }
    try {
      const resp = await window.solana.connect();
      const pubkey = resp.publicKey.toString();
      onLookupAddress(pubkey);
    } catch {
      setExtError("Wallet connection was cancelled.");
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputAddr.trim()) return;
    onLookupAddress(inputAddr.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Solana wallet balances"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--rule)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--rule)] px-6 py-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[var(--brand)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              Solana wallet
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet panel"
            className="btn-tactile rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Connect Phantom or inspect any public Solana Mainnet address. ClearPay reads live balances via Solana RPC and prices them with CoinGecko so you can pay bills with whatever you hold.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleConnectBrowserWallet}
              className="btn-tactile rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              Connect Phantom
            </button>
            <button
              type="button"
              onClick={onLoadDemo}
              className="btn-tactile rounded-xl bg-[var(--brand)] px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
            >
              Load Mainnet demo
            </button>
          </div>

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <input
              type="text"
              value={inputAddr}
              onChange={(e) => setInputAddr(e.target.value)}
              placeholder="Or paste any Solana address..."
              className="font-mono-num flex-1 rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn-tactile rounded-xl border border-[var(--rule-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"
            >
              Load
            </button>
          </form>

          {(extError || error) && (
            <div className="rounded-xl border border-[var(--caution-border)] bg-[var(--caution-soft)] p-3 text-sm text-[var(--caution)]">
              {extError || error}
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-[var(--ink-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
              <span>Fetching live Solana Mainnet balances...</span>
            </div>
          )}

          {walletData && !loading && (
            <div className="space-y-4 border-t border-[var(--rule)] pt-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Total priced balance</p>
                  <p className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
                    ${walletData.totalValueUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                  Slot #{walletData.slot.toLocaleString("en-US")}
                </span>
              </div>

              <div className="divide-y divide-[var(--rule)]">
                {walletData.balances.map((b) => (
                  <div key={b.mint} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">{b.symbol}</p>
                      <p className="font-mono-num text-xs text-[var(--ink-secondary)]">
                        {b.amount.toLocaleString("en-US", { maximumFractionDigits: 4 })}
                        {b.valueUsd !== null ? ` ($${b.valueUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })})` : ""}
                      </p>
                    </div>
                    {b.valueUsd !== null && b.valueUsd >= 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onUseTokenForBill(b.mint);
                          onClose();
                        }}
                        className="btn-tactile inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-border)]/60"
                      >
                        <span>Pay with</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
