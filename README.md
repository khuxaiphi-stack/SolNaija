# SolNaija

**CoinGecko Long Tail Hackathon — Analytics, Data & Media Track (Superteam Earn)**

- **Live App:** https://khuxaiphi-stack.github.io/SolNaija/
- **Repository:** https://github.com/khuxaiphi-stack/SolNaija

**SolNaija** is an on-chain Solana long-tail liquidity and risk intelligence desk tailored for Nigerian and West African traders. It screens live Solana DEX pools via CoinGecko's on-chain data stack, converts every price, reserve, 24h volume, and exit-slippage estimate into **₦ Naira (`NGN`)** alongside **`$ USD`**, and publishes deterministic 5-post daily market dispatches in **Hausa**, **Nigerian Pidgin**, and **English**.

---

## Screenshots

### 1. Live Solana Liquidity Screener, Sector Narratives & SOL/NGN Terminal (Night Mode)
![SolNaija Pools Night Mode](assets/screenshot-pools-dark.png)

### 2. Tabbed Pool Inspector — Overview & Exact Naira/USD Exit-Slippage Simulator
![SolNaija Pool Inspector Overview](assets/screenshot-inspector.png)

### 3. CoinGecko GT Security Score, Holder Concentration & Analyst Top Whale Wallets
![SolNaija Token Security and Whales](assets/screenshot-security.png)

### 4. Daily Brief — Multilingual Editorial Timeline & PNG Share Cards (Hausa, Pidgin & English)
![SolNaija Daily Brief Timeline](assets/screenshot-daily-brief.png)

---

## How CoinGecko API is Used

CoinGecko API data powers every figure, chart, health score, and automated dispatch in SolNaija:

- **Live Spot & Naira FX (`GET /simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true`):** Fetches real-time `SOL/USD`, `SOL/NGN`, `USD/NGN`, and 24h percentage change so Nigerian traders see native Naira valuations across all pools.
- **Paginated Solana Pools & Logos (`GET /onchain/networks/solana/{trending_pools,new_pools}?include=dex,base_token&page=1..10`):** Streams up to 200+ active long-tail pools across Solana DEXes (`PumpSwap`, `Pump.fun`, `Raydium`, `Orca`, `Meteora`) with token avatars, reserve USD depth, 24h volume, buy/sell order flow, and pool creation timestamps.
- **Real-Time Pro WebSocket Streaming (`wss://stream.coingecko.com/v1`):** Subscribes to `CGSimplePrice` (`solana`) and `OnchainSimpleTokenPrice` (active Solana base tokens) when a CoinGecko Analyst / Pro key is configured, updating prices, 24h deltas, and the live `SOL/NGN` candle on a calm, non-destructive 2-second heartbeat.
- **DEXScreener-Style Candlestick & Volume OHLCV (`GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}`):** Powers both the top `SOL/NGN` terminal (`1m | 2h | 4h | 1D`) and per-pool candlestick + volume charts (`15m | 1h | 4h`) inside the Pool Inspector with interactive hover crosshair and live price pills.
- **Token Security & Whale Holder Concentration (`GET /onchain/networks/solana/tokens/{mint}/info` + Analyst `/top_holders`):** Displays CoinGecko's `GT Security Score` (`Pool / Tx / Age / Info / Holders`), verified status, total holder count, `Top 10 / 11–20 / 21–40 / Rest` supply concentration bar, and Analyst Pro Top Whale Wallets with LP tags & Naira holdings.
- **Live Pool Trade Tape (`GET /onchain/networks/solana/pools/{pool}/trades`):** Streams recent Buy/Sell swaps sized in Naira and USD inside the Pool Inspector's **Chart & Trades** tab.
- **Solana Narrative Rotation (`GET /coins/categories`):** Surfaces live 24h market-cap momentum across Solana Ecosystem, Solana Meme, DePIN, AI Agents, and RWA sectors.
- **On-Demand Lookup (`GET /onchain/networks/solana/pools/{address}`, `/tokens/{mint}/pools`, `/search/pools?network=solana`):** Paste any Solana ticker, mint, or pool address for an instant liquidity audit, PNG share card, and translated risk alert.
- **3-Tier Privacy-First Key Resolution & 1-Click Serverless Deploy:**
  1. **Server-Side Pro Proxy (`src/server.js`, `netlify.toml` + `netlify/functions/api.js`, or `render.yaml`):** Keeps `COINGECKO_API_KEY` strictly in server environment variables (never in Git or browser DevTools). The frontend auto-detects `/api/health` on Netlify, Render, or `localhost` and automatically unlocks Pro mode for all visitors.
  2. **Zero-Key Static Live Mode (GitHub Pages Default):** Uses CoinGecko public `simple/price` + GeckoTerminal (by CoinGecko) public on-chain endpoints so judges can test immediately with zero setup, plus optional browser-only `localStorage` Pro key entry.
  3. **Offline Fallback:** Real Dec 11, 2026 captured Solana pool snapshot (`data/solana_snapshot.json`).
- **Attribution:** Powered by [CoinGecko API](https://www.coingecko.com/en/api), attributed directly in the footer, generated X threads (`@coingecko_api`), and exported `1200×630` PNG share cards.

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

### Local & Serverless REST API Endpoints (`npm start` / Netlify / Render)
- `GET /api/health` — Server status & private `.env` API key status (auto-detected by frontend)
- `GET /api/pulse?page=1..10` — Live screened Solana pools, NGN/USD FX, and multilingual briefs
- `GET /api/sol-candles?tf=1m|2h|4h|1d` — Live SOL/USDC OHLCV candles + volume
- `GET /api/pool-candles?address=<pool>&tf=15m|1h|4h` — Per-pool OHLCV candles + volume
- `GET /api/token-security?mint=<mint>` — CoinGecko GT Security Score, holder distribution & Analyst top whale wallets
- `GET /api/pool-trades?address=<pool>` — Recent on-chain Buy/Sell swap tape
- `GET /api/narratives` — Solana sector 24h market-cap momentum
- `GET /api/lookup?q=<mint|pool|ticker>` — Live Solana token or pool audit + translated risk cards
- `GET /api/brief?lang=ha|pcm|en` — 5-post X thread in Hausa, Nigerian Pidgin, or English

### 1-Click Server-Side Pro Proxy Deployment (Optional)
- **Netlify (Recommended — zero cold-start sleep):** Import `https://github.com/khuxaiphi-stack/SolNaija` into Netlify (`netlify.toml` and `netlify/functions/api.js` are preconfigured) and set `COINGECKO_API_KEY` + `COINGECKO_PLAN=pro` in **Site Settings → Environment Variables**.
- **Render:** Connect the repo using the included `render.yaml` Blueprint and enter `COINGECKO_API_KEY` privately during setup.

### Built-In Runtime Diagnostics (`Ctrl + Shift + D` or `?debug=1`)
Press `Ctrl + Shift + D` (or append `?debug=1`) to open the developer Diagnostics overlay with live endpoint latency traces, WebSocket frame telemetry, runtime error count, a 7-point **`Run Self-Audit`** suite, and a **`break-ui` Worst-Case Stress Fixture** toggle.

---

## Author
**Huzaifa Ahmed** (`@khuxaiphi-stack`) — B.Sc. Computer Science (Kaduna State University) & Native Hausa AI Data Specialist.
