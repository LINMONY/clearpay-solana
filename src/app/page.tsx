"use client";

import { useCallback, useEffect, useState } from "react";
import { TopNav, type AppMode } from "@/components/TopNav";
import { TokenSafetyView } from "@/components/TokenSafetyView";
import { PayBillView } from "@/components/PayBillView";
import { WalletDrawer } from "@/components/WalletDrawer";
import { Footer } from "@/components/Footer";
import type {
  FiatCurrencyMeta,
  PayTokenMeta,
  QuickTokenPreset,
  SafetyReport,
  WalletLookupResponse,
} from "@/lib/types";
import { DEMO_MAINNET_WALLET } from "@/lib/solana";

const DEFAULT_PRESETS: QuickTokenPreset[] = [
  { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", symbol: "BONK", name: "Bonk", tag: "Popular" },
  { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP", name: "Jupiter", tag: "DeFi" },
  { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", symbol: "USDC", name: "USD Coin", tag: "Dollar" },
  { mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", symbol: "NVDAx", name: "NVIDIA Stock", tag: "Stock" },
  { mint: "C6oFsE8nXRDThzrMEQ5SxaNFGKoyyfWDDVPw37JKvPTe", symbol: "PAXG", name: "PAX Gold", tag: "Gold" },
];

const DEFAULT_FIATS: FiatCurrencyMeta[] = [
  { code: "EUR", symbol: "€", name: "Euro", exampleBill: 18.5, exampleLabel: "Lisbon espresso & lunch" },
  { code: "USD", symbol: "$", name: "US Dollar", exampleBill: 24, exampleLabel: "Coffee & pastry" },
  { code: "GBP", symbol: "£", name: "British Pound", exampleBill: 42, exampleLabel: "London dinner split" },
  { code: "UAH", symbol: "₴", name: "Ukrainian Hryvnia", exampleBill: 850, exampleLabel: "Kyiv coworking day" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar", exampleBill: 35, exampleLabel: "Toronto lunch" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", exampleBill: 28, exampleLabel: "Sydney brunch" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", exampleBill: 3200, exampleLabel: "Tokyo ramen & drinks" },
  { code: "PHP", symbol: "₱", name: "Philippine Peso", exampleBill: 1200, exampleLabel: "Manila grocery run" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", exampleBill: 25000, exampleLabel: "Lagos delivery bill" },
];

const DEFAULT_PAY_TOKENS: PayTokenMeta[] = [
  { mint: "So11111111111111111111111111111111111111112", symbol: "SOL", name: "Solana", decimals: 9, isNativeSol: true },
  { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", symbol: "USDC", name: "USD Coin", decimals: 6 },
  { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", symbol: "JUP", name: "Jupiter", decimals: 6 },
  { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", symbol: "BONK", name: "Bonk", decimals: 5 },
  { mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", symbol: "WIF", name: "dogwifhat", decimals: 6 },
  { mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", symbol: "cbBTC", name: "Wrapped BTC", decimals: 8 },
  { mint: "C6oFsE8nXRDThzrMEQ5SxaNFGKoyyfWDDVPw37JKvPTe", symbol: "PAXG", name: "PAX Gold", decimals: 8 },
  { mint: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh", symbol: "NVDAx", name: "NVIDIA Stock", decimals: 8 },
];

export default function HomePage() {
  const [mode, setMode] = useState<AppMode>("check");
  const [presets, setPresets] = useState<QuickTokenPreset[]>(DEFAULT_PRESETS);
  const [fiatCurrencies, setFiatCurrencies] = useState<FiatCurrencyMeta[]>(DEFAULT_FIATS);
  const [payTokens, setPayTokens] = useState<PayTokenMeta[]>(DEFAULT_PAY_TOKENS);

  const [activeMint, setActiveMint] = useState<string>(DEFAULT_PRESETS[0].mint);
  const [report, setReport] = useState<SafetyReport | null>(null);
  const [checkLoading, setCheckLoading] = useState<boolean>(true);
  const [checkError, setCheckError] = useState<string | null>(null);

  const [payMint, setPayMint] = useState<string>(DEFAULT_PAY_TOKENS[0].mint);

  const [walletOpen, setWalletOpen] = useState<boolean>(false);
  const [walletData, setWalletData] = useState<WalletLookupResponse | null>(null);
  const [walletLoading, setWalletLoading] = useState<boolean>(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const inspectToken = useCallback(async (mintOrQuery: string) => {
    setCheckLoading(true);
    setCheckError(null);
    try {
      const isRawMint = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mintOrQuery.trim());
      const param = isRawMint ? `mint=${encodeURIComponent(mintOrQuery.trim())}` : `q=${encodeURIComponent(mintOrQuery.trim())}`;
      const res = await fetch(`/api/check?${param}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not inspect token");
      setReport(json as SafetyReport);
      setActiveMint((json as SafetyReport).mint);
    } catch (e) {
      setCheckError(e instanceof Error ? e.message : "Unable to check token");
    } finally {
      setCheckLoading(false);
    }
  }, []);

  const lookupWallet = useCallback(async (address: string) => {
    setWalletLoading(true);
    setWalletError(null);
    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(address)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load wallet");
      setWalletData(json as WalletLookupResponse);
    } catch (e) {
      setWalletError(e instanceof Error ? e.message : "Wallet lookup failed");
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load live discovery presets (includes a fresh live risky new launch!)
    fetch("/api/discover")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.presets) && data.presets.length > 0) setPresets(data.presets);
        if (Array.isArray(data.fiatCurrencies) && data.fiatCurrencies.length > 0) setFiatCurrencies(data.fiatCurrencies);
        if (Array.isArray(data.payTokens) && data.payTokens.length > 0) setPayTokens(data.payTokens);
      })
      .catch(() => {});

    // Check URL query (?mint=...) or default to BONK
    const urlMint = new URLSearchParams(window.location.search).get("mint");
    inspectToken(urlMint || DEFAULT_PRESETS[0].mint);
  }, [inspectToken]);

  const handlePayWithToken = (mint: string) => {
    // If custom mint isn't in payTokens yet, add it dynamically so PayBillView displays it cleanly
    if (!payTokens.some((t) => t.mint === mint) && report && report.mint === mint) {
      setPayTokens((prev) => [
        { mint: report.mint, symbol: report.symbol, name: report.name, decimals: 6 },
        ...prev,
      ]);
    }
    setPayMint(mint);
    setMode("pay");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <TopNav
        mode={mode}
        onModeChange={setMode}
        walletAddress={walletData?.address ?? null}
        walletUsd={walletData?.totalValueUsd ?? null}
        onOpenWallet={() => setWalletOpen(true)}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 sm:px-6 sm:pt-10">
        {mode === "check" ? (
          <TokenSafetyView
            report={report}
            loading={checkLoading}
            error={checkError}
            presets={presets}
            activeMint={activeMint}
            onInspect={inspectToken}
            onPayWithToken={handlePayWithToken}
          />
        ) : (
          <PayBillView
            fiatCurrencies={fiatCurrencies}
            payTokens={payTokens}
            selectedMint={payMint}
            onSelectMint={setPayMint}
            walletAddress={walletData?.address ?? null}
            walletBalances={walletData?.balances ?? []}
            onOpenWallet={() => setWalletOpen(true)}
          />
        )}
      </main>

      <Footer />

      <WalletDrawer
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        walletData={walletData}
        loading={walletLoading}
        error={walletError}
        onLookupAddress={lookupWallet}
        onLoadDemo={() => lookupWallet(DEMO_MAINNET_WALLET)}
        onUseTokenForBill={(mint) => {
          setPayMint(mint);
          setMode("pay");
        }}
      />
    </div>
  );
}
