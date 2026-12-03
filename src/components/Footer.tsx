export function Footer() {
  return (
    <footer className="mt-14 border-t border-[var(--rule)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 text-sm text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Market & on-chain security data powered by{" "}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[var(--brand)] hover:underline"
            >
              CoinGecko API
            </a>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-muted)]">
          <span>Mint & freeze checks live on Solana Mainnet RPC</span>
          <a href="/actions.json" target="_blank" rel="noreferrer" className="font-mono-num hover:text-[var(--ink-primary)]">
            actions.json
          </a>
        </div>
      </div>
    </footer>
  );
}
