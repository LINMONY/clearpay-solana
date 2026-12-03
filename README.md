# ClearPay — Plain-English Solana Token Safety & Any-Token Checkout

**Built from scratch for the CoinGecko Long Tail Hackathon (Consumer Apps track).**

ClearPay is an everyday consumer web app and Solana Blink built for people who should not need a 10-tab trading terminal just to avoid a scam token or pay a local bill with crypto.

- **Mode 1 — Check a token:** Paste any Solana token address (or type a name like `BONK`, `JUP`, `NVDAx`, or `PAXG`) and get a plain-English verdict (*Looks established*, *Proceed with caution*, or *High risk*) backed by live **Solana Mainnet RPC** authority checks and **CoinGecko Analyst API** liquidity, top-holder concentration, pool age, and 24-hour buy/sell pressure.
- **Mode 2 — Pay a bill:** Price any everyday bill in **9 local currencies** (`EUR`, `USD`, `GBP`, `UAH`, `CAD`, `AUD`, `JPY`, `PHP`, `NGN`), pick any token in your wallet, verify that pool liquidity can settle cleanly into USDC without excessive slippage, and scan the generated **Solana Pay QR code** directly with Phantom or Solflare.
- **Solana Actions / Blinks:** Includes spec-compliant `/actions.json` and `/api/actions/check?mint=...` endpoints so any Blink-compatible client can preview a live token safety card.

---

## Screenshots

| Plain-English Token Safety Check | Risky New Launch Detection |
| :---: | :---: |
| ![Established token safety report](docs/clearpay_1_safety_established.png) | ![Risky new launch warning](docs/clearpay_2_safety_risky.png) |

| Pay Any Local Bill with Any Token (Solana Pay QR) | Live Solana Mainnet Wallet Balances |
| :---: | :---: |
| ![Solana Pay multi-fiat checkout](docs/clearpay_3_pay_bill.png) | ![Solana Mainnet wallet drawer](docs/clearpay_4_wallet.png) |

---

## How CoinGecko API is Used

All CoinGecko API requests run server-side through Next.js Route Handlers with a short TTL cache (`COINGECKO_API_KEY` is never exposed to the browser):

1. **Token Security & Metadata** (`GET /onchain/networks/solana/tokens/{address}/info`): Fetches verified metadata, token icon, honeypot flags, GT score, and holder metadata.
2. **Top-10 Holder Concentration** (`GET /onchain/networks/solana/tokens/{address}/top_holders?holders=10`): Uses the Analyst-tier holder distribution endpoint to detect whether a handful of wallets control most of a token's supply.
3. **Live DEX Pool Liquidity, Age & Buy/Sell Pressure** (`GET /onchain/networks/solana/tokens/{address}/pools`): Calculates total liquidity, deepest-pool slippage for `$50`–`$1,000` purchases, oldest pool age, and 24-hour buy vs sell transaction ratios.
4. **Live Risky Launch Discovery & Search** (`GET /onchain/networks/solana/new_pools` & `/onchain/search/pools`): Surfaces a real newly launched Solana pool as a one-click comparison example and lets beginners search tokens by plain name instead of memorizing base58 mint addresses.
5. **Multi-Fiat Checkout Rates & Wallet Pricing** (`GET /simple/price` & `/onchain/simple/networks/solana/token_price/{addresses}`): Converts local currency bills (`EUR`, `USD`, `GBP`, `UAH`, `CAD`, `AUD`, `JPY`, `PHP`, `NGN`) into exact token amounts and values connected Solana wallets live.

Market and on-chain security data powered by [CoinGecko API](https://www.coingecko.com/en/api).

---

## How Solana is Used

- **Live On-Chain Mint & Freeze Authority Verification:** Every safety check queries Solana Mainnet JSON-RPC (`getAccountInfo` with `jsonParsed` encoding) directly on the SPL mint account so users see verified on-chain `mintAuthority` and `freezeAuthority` status along with the current Mainnet slot number.
- **Solana Pay Transfer Requests & QR Codes:** Checkout generates spec-compliant `solana:<recipient>?amount=...&spl-token=...&label=...&memo=...` URIs rendered locally as crisp SVG QR codes scannable in Phantom and Solflare mobile wallets.
- **Wallet Connection & Public Mainnet RPC Inspection:** Connects Phantom/Solflare via browser wallet injection or inspects any public Mainnet address via live `getBalance` and `getTokenAccountsByOwner` calls so users immediately see which tokens in their wallet can cover a bill.
- **Solana Actions / Blinks (`v2.2`):** Serves `/actions.json` and `/api/actions/check?mint=<mint>` with full CORS and `X-Action-Version: 2.2` headers.

---

## Run Locally

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local` and add your server-side CoinGecko API key:
```bash
cp .env.example .env.local
```

```env
COINGECKO_API_KEY=your_coingecko_api_key_here
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

### 3. Run unit tests & start the app
```bash
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Tests & Deterministic Safety Math

Run `npm test` to execute the unit test suite (`src/lib/__tests__/safety.test.ts`), covering constant-product price impact estimation, regulated stablecoin/RWA authority handling, risky new-launch detection, and Solana Pay URI construction.

*Data powered by [CoinGecko API](https://www.coingecko.com/en/api).*
