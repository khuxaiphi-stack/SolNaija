# Solana Naija Pulse 🇳🇬⚡

**CoinGecko Long Tail Hackathon (`Analytics, Data & Media` Track on Superteam Earn)**

**Solana Naija Pulse** is an on-chain Solana long-tail liquidity & risk analytics dashboard paired with a **deterministic multilingual media studio** that generates daily market briefs and X (Twitter) threads in **Hausa (Standard Boko Orthography `ɓ, ɗ, ƙ, ƴ`)**, **Nigerian Pidgin**, and **English** — with automatic **₦ Naira (`NGN`)** and **`$ USD`** pricing powered by the **CoinGecko On-Chain & Analyst API**.

---

## Why This Matters
Nigeria and West Africa represent one of the fastest-growing Solana retail trading regions globally, yet virtually all on-chain analytics dashboards are English-only, USD-only, and bury critical long-tail liquidity risks. Meanwhile, naive LLM-translated crypto recaps frequently hallucinate token prices or strip Hausa hooked consonants (`ɓ, ɗ, ƙ, ƴ`).

**Solana Naija Pulse solves both:**
1. **CoinGecko On-Chain Long-Tail Risk Scanner:** Pulls Solana's trending and newly launched pools via CoinGecko API and computes auditable health metrics:
   - **Liquidity Depth (`USD` & `₦ NGN`)**
   - **24h Volume-to-Liquidity Ratio** (flags wash-trading / hyper-volatility when `> 20x`)
   - **Buy vs. Sell Transaction Pressure (%)**
   - **Approximate Constant-Product `$1,000` Sell Impact Estimate** (clearly labeled as an estimate)
   - **Composite Health Score (`0–100`) & Verdict (`HEALTHY`, `WATCH`, `HIGH_RISK`)**
2. **Deterministic Multilingual Brief & X-Thread Engine:** Uses native-audited sentence templates in **Hausa (Boko)**, **Nigerian Pidgin**, and **English** with live CoinGecko numbers dropped directly into fixed slots—guaranteeing zero hallucinated prices and strict `≤ 280`-character X posts.

---

## CoinGecko API Endpoints Used
- `GET /simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true` — Live `SOL/USD`, `SOL/NGN`, and `USD/NGN` FX rates.
- `GET /onchain/networks/solana/trending_pools?include=dex&page=1` — Trending Solana DEX pools across Raydium, Orca, Meteora, and PumpSwap.
- `GET /onchain/networks/solana/new_pools?include=dex&page=1` — Newly launched long-tail Solana pools for early risk screening.

> **API Key Privacy:** No API key is stored in this repository. Locally, place your key in `.env` (gitignored); in the web app, your key stays strictly in your browser's `localStorage`. Judges can test the live dashboard immediately using the bundled verified CoinGecko schema snapshot.

---

## Quick Start

```bash
# Run automated unit tests (analytics, normalizer, 280-char X-thread checks, Boko orthography)
npm test

# Generate daily multilingual reports from the bundled verified snapshot
npm run generate:snapshot

# Generate live reports using your private CoinGecko Analyst API key
cp .env.example .env
# Edit .env and add COINGECKO_API_KEY=...
npm run generate
```

Generated reports are saved to `reports/latest_brief.json` and `reports/latest_threads.md`.

---

## Author
**Huzaifa Ahmed** (`@khuxaiphi-stack`) — B.Sc. Computer Science (Kaduna State University) & Native Hausa AI Data Specialist.
