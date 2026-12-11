# CoinGecko Long Tail Hackathon — 3-Minute Demo Script & X Build-in-Public Post

## 1. Ready-to-Post Build-in-Public X Post
> Building **Solana Naija Pulse** for the Long Tail Hackathon: live CoinGecko on-chain Solana liquidity & rug-risk analytics in **₦ Naira + USD**, with automated daily briefs & X threads in **Hausa (Boko ɓ/ɗ/ƙ/ƴ)**, **Nigerian Pidgin**, and **English**. Zero hallucinated numbers. 👀🇳🇬⚡ @coingecko_api @superteam

---

## 2. 3-Minute Screen-Recording Demo Script

### [0:00 – 0:30] The Problem & Why It Matters
- *Show the live Solana Naija Pulse web dashboard (`index.html`).*
- **Say:** "Hi, I'm Huzaifa Ahmed from Kaduna, Nigeria. Nigeria is one of the largest Solana retail communities in the world, yet almost every on-chain analytics tool is English-only and USD-only. New traders jump into long-tail Solana pools without seeing thin liquidity or wash-trading ratios—and if they rely on AI-translated summaries, models often hallucinate prices or butcher Hausa orthography."

### [0:30 – 1:20] Live CoinGecko On-Chain Analytics & Naira Conversion
- *Highlight the top KPI cards (`SOL Spot in USD & ₦ NGN`, `Pools Scanned`, `Top 24h Mover`, `Highest Risk Alert`) and click the filter tabs (`All Pools`, `Trending Pools`, `New Launches`, `High Risk Only`).*
- **Say:** "Solana Naija Pulse connects directly to CoinGecko's On-Chain API—specifically `/onchain/networks/solana/trending_pools`, `/new_pools`, and `/simple/price` for live USD and Naira conversion. For every pool, it calculates a transparent 0-to-100 Liquidity Health Score based on pool reserves, 24-hour volume-to-liquidity ratio, buy/sell pressure, and pool age, plus an approximate constant-product price-impact estimate for a $1,000 sell."

### [1:20 – 2:20] Deterministic Multilingual Studio (Hausa Boko, Pidgin & English)
- *Scroll to the Deterministic X-Thread Studio and click between **Hausa (Boko)**, **Nigerian Pidgin**, and **English**, then point to the **Side-by-Side Risk Alert Verification** panel.*
- **Say:** "Here is what makes this unique: instead of asking an LLM to freestyle financial numbers, we use native-audited deterministic templates in Hausa with proper Boko hooked consonants (`ɓ, ɗ, ƙ`), Nigerian Pidgin, and English. Every single number—price in USD and Naira, liquidity, volume ratio, and risk score—is injected straight from CoinGecko's API, and every post is validated under 280 characters. With one click, a community analyst can copy the full 5-post thread or post directly to X."

### [2:20 – 3:00] CLI Automation, API Key Security & Wrap-Up
- *Briefly show running `npm test` and `npm run generate:snapshot` in your terminal.*
- **Say:** "We also include a Node.js CLI for daily cron automation, full unit tests, and strict API key privacy—keys live only in `.env` locally or browser `localStorage`, never in GitHub. Thank you to CoinGecko and Superteam!"
