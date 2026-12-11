# SolNaija

**CoinGecko Long Tail Hackathon — Analytics, Data & Media Track (Superteam Earn)**

- **Live App:** https://khuxaiphi-stack.github.io/SolNaija/
- **Repository:** https://github.com/khuxaiphi-stack/SolNaija

**SolNaija** is an on-chain Solana long-tail liquidity and risk intelligence desk tailored for Nigerian and West African traders. It screens live Solana DEX pools via CoinGecko's on-chain data stack, converts every price, reserve, 24h volume, and exit-slippage estimate into **₦ Naira (`NGN`)** alongside **`$ USD`**, and publishes deterministic 5-post daily market dispatches in **Hausa**, **Nigerian Pidgin**, and **English**.

---

## Screenshots

### 1. Live Solana Liquidity Screener & SOL/NGN Candlestick Chart (Night Mode)
![SolNaija Pools Night Mode](assets/screenshot-pools-dark.png)

### 2. Interactive Pool Inspector & Naira Exit-Slippage Simulator
![SolNaija Pool Inspector Drawer](assets/screenshot-inspector.png)

### 3. On-Chain Pool Ledger (Light Mode)
![SolNaija Pools Light Mode](assets/screenshot-pools-light.png)

### 4. Daily Brief — Parallel Multilingual Timeline (Hausa, Nigerian Pidgin & English)
![SolNaija Daily Brief Timeline](assets/screenshot-daily-brief.png)

---

## How CoinGecko API is Used

CoinGecko API data powers every figure, chart, health score, and automated dispatch in SolNaija:

- **Live Spot & Naira FX (`GET /simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true`):** Fetches real-time `SOL/USD`, `SOL/NGN`, `USD/NGN`, and 24h percentage change so Nigerian traders see native Naira valuations across all pools.
- **Solana Trending & New On-Chain Pools (`GET /onchain/networks/solana/trending_pools` & `GET /onchain/networks/solana/new_pools`):** Streams active long-tail pools across Solana DEXes (`PumpSwap`, `Pump.fun`, `Raydium`, `Orca`, `Meteora`) with reserve USD depth, 24h volume, buy/sell transaction counts, unique traders, and pool creation timestamps.
- **Live SOL Candlestick OHLCV (`GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}`):** Powers the interactive `1m`, `2h`, `4h`, and `1D` SOL candlestick chart directly above the spot price strip, with 60-second caching and Naira/USD currency sync.
- **On-Demand Token & Pool Lookup (`GET /onchain/networks/solana/pools/{address}`, `/tokens/{mint}/pools`, `/search/pools?network=solana`):** Lets any user paste a Solana ticker, mint, or pool address to run an instant liquidity audit and translated risk card.
- **3-Tier Privacy-First Key Resolution:**
  1. **CoinGecko Analyst / Pro API (`pro-api.coingecko.com/api/v3`):** Uses `COINGECKO_API_KEY` server-side via `src/server.js` (`.env`, never exposed to the browser) or optional browser-only `localStorage` entry.
  2. **Zero-Key Live Mode (Default for Hosted Demo):** Uses CoinGecko's public `simple/price` endpoint + GeckoTerminal (by CoinGecko) public on-chain endpoints so judges can test the live app immediately with no key required.
  3. **Offline Fallback:** Real Dec 11, 2026 captured Solana pool snapshot (`data/solana_snapshot.json`).
- **Attribution:** Powered by [CoinGecko API](https://www.coingecko.com/en/api), attributed directly in the application footer and generated X threads (`@coingecko_api`).

---

## How Solana is Used

- **Solana On-Chain Liquidity & Risk Scoring (`src/engine.js`):** Evaluates Solana DEX pools (`network: solana`) on a transparent `5–100%` Health Score combining reserve depth (`< $15K`, `< $50K`, `< $250K`), 24h Volume-to-Liquidity churn (`> 20x` wash-trade/volatility flag), pool age (`< 24h` fresh-launch flag), 24h order-flow imbalance (`0` sells honeypot check or `< 40%` buys), and sharp 24h drawdowns (`< -35%`).
- **Solana Constant-Product Exit-Slippage Estimator:** Clicking any Solana pool opens a slide-over inspector with an interactive sell-size slider (`$100`–`$25,000` / `₦137K`–`₦34M`) estimating price impact and net proceeds in Naira and USD (explicitly labeled as an estimate for CLMM/DLMM pools).
- **Direct On-Chain Verification:** Supports Base58 Solana mint and pool addresses in the search bar and links every inspected pool directly to **Solscan** (`solscan.io/account/{pool}`) and **GeckoTerminal** (`geckoterminal.com/solana/pools/{pool}`).
- **Deterministic Multilingual Solana Media (`Hausa`, `Nigerian Pidgin`, `English`):** Injects live Solana on-chain metrics into native-reviewed templates (preserving standard Hausa Boko orthography `ɓ, ɗ, ƙ, ƴ` and strict `≤ 280`-char X posts) with zero LLM number hallucination.

---

## Setup & Running Locally

No build step or external npm dependencies are required (runs on Node.js 18+).

```bash
# 1. Clone the repository
git clone https://github.com/khuxaiphi-stack/SolNaija.git
cd SolNaija

# 2. Configure your private CoinGecko API key (optional — live public mode works without a key)
cp .env.example .env
# Edit .env and set:
#   COINGECKO_API_KEY=your_coingecko_analyst_api_key
#   COINGECKO_PLAN=pro

# 3. Start the local server & secure CoinGecko API proxy (http://localhost:3000)
npm start

# 4. Run automated unit tests (analytics, normalizer, exit-impact math, <=280 char multilingual threads)
npm test

# 5. Generate daily multilingual JSON & Markdown briefs via CLI
npm run generate
```

### Local REST API Endpoints (`npm start`)
- `GET /api/health` — Server status & `.env` API key status
- `GET /api/pulse` — Live screened Solana pools, NGN/USD FX, and multilingual briefs (45s cache)
- `GET /api/sol-candles?tf=1m|2h|4h|1d` — Live SOL/USDC OHLCV candles (60s cache)
- `GET /api/lookup?q=<mint|pool|ticker>` — Live Solana token or pool audit + translated risk cards
- `GET /api/brief?lang=ha|pcm|en` — 5-post X thread in Hausa, Nigerian Pidgin, or English

---

## Author
**Huzaifa Ahmed** (`@khuxaiphi-stack`) — B.Sc. Computer Science (Kaduna State University) & Native Hausa AI Data Specialist.
