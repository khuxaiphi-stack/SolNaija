# SolNaija

**CoinGecko Long Tail Hackathon (`Analytics, Data & Media` Track on Superteam Earn)**

- **Live App:** https://khuxaiphi-stack.github.io/SolNaija/
- **Repository:** https://github.com/khuxaiphi-stack/SolNaija

**SolNaija** is an on-chain Solana liquidity and risk intelligence desk built for Nigerian and West African traders. It screens live Solana DEX pools via CoinGecko's on-chain data stack, converts every price, reserve, volume, and exit-slippage estimate into **₦ Naira (`NGN`)** alongside **`$ USD`**, and publishes deterministic 5-post daily market dispatches in **Hausa (Standard Boko Orthography `ɓ, ɗ, ƙ, ƴ`)**, **Nigerian Pidgin**, and **English**.

---

## Core Architecture & Features

1. **3-Tier Live CoinGecko Data Pipeline (`src/coingecko-client.js` & `src/server.js`):**
   - **Tier 1 (Authenticated Analyst/Pro):** Uses `pro-api.coingecko.com/api/v3` when `COINGECKO_API_KEY` is configured in `.env` (server-side proxy keeps keys hidden from browsers) or entered in browser settings (`localStorage`-only).
   - **Tier 2 (Zero-Key Live Public Mode — Default):** Streams real-time `SOL/USD/NGN` pricing from CoinGecko (`/api/v3/simple/price`) and live Solana trending pools, new launches, and on-demand token/pool searches from GeckoTerminal by CoinGecko (`/api/v2/networks/solana/...`).
   - **Tier 3 (Captured Real Snapshot Fallback):** Falls back gracefully to a real Dec 11, 2026 Solana pool snapshot (`data/solana_snapshot.json`) when offline.

2. **Unified Isomorphic Risk Engine (`src/engine.js`):**
   - Shared single source of truth across the browser UI, Node.js HTTP server, and automated CLI.
   - Scores every pool from `5–100` (`HEALTHY`, `WATCH`, `HIGH_RISK`) across pool reserve depth, 24h volume-to-liquidity churn, buy/sell order flow, zero-sell honeypot warnings, pool age, and 24h drawdown.
   - **Interactive Exit-Slippage Estimator:** Slide any sell size (`$100`–`$25,000` / `₦137K`–`₦34M`) in the Pool Inspector Drawer to estimate price impact and net proceeds in Naira and USD.

3. **Deterministic Multilingual Dispatch Studio (`Hausa Boko`, `Nigerian Pidgin`, `English`):**
   - Native-audited templates inject live CoinGecko metrics directly into fixed slots—preventing LLM numerical hallucinations and preserving Hausa Boko hooked consonants (`ɓ, ɗ, ƙ, ƴ`).
   - Strictly enforces `≤ 280` characters per X post with 1-click single-post copy, full-thread copy, X compose intent, and JSON export.

---

## Quick Start

```bash
# Run automated backend & multilingual tests
npm test

# Start the local web app & secure CoinGecko API proxy on http://localhost:3000
npm start

# Generate daily multilingual reports to reports/latest_brief.json & reports/latest_threads.md
npm run generate

# Offline snapshot report generation
npm run generate:snapshot
```

### Local REST API Endpoints (`npm start`)
- `GET /api/health` — Server status & API key configuration flag
- `GET /api/pulse` — Live screened Solana trending + new pools with NGN/USD FX and multilingual dispatches (45s cache)
- `GET /api/lookup?q=<mint|pool|ticker>` — Live on-demand Solana token or pool audit + translated risk cards
- `GET /api/brief?lang=ha|pcm|en` — Ready-to-post 5-post X thread in Hausa Boko, Nigerian Pidgin, or English

---

## Author
**Huzaifa Ahmed** (`@khuxaiphi-stack`) — B.Sc. Computer Science (Kaduna State University) & Native Hausa AI Data Specialist.
