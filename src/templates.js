/**
 * Deterministic Multilingual Report & X-Thread Engine
 * Languages: Hausa (Standard Boko Orthography: ɓ, ɗ, ƙ, ƴ), Nigerian Pidgin, English.
 * Uses fixed audited templates with live CoinGecko numbers injected directly so
 * financial metrics can never be hallucinated.
 */
const { formatNgn } = require("./analytics");

function buildHausaThread(summary) {
  const { market_fx: fx, highlights: h } = summary;
  const solSign = fx.sol_24h_change_pct >= 0 ? "+" : "";
  const g = h.top_gainer;
  const l = h.top_liquid;
  const r = h.highest_risk;

  return [
    `1/5 🇳🇬 Rahoton Kasuwar Solana na Yau (Hausa Boko):\nSOL = $${fx.sol_usd} (${formatNgn(fx.sol_ngn)}) [${solSign}${fx.sol_24h_change_pct}%]\nMun duba tafkunan kasuwa ${h.total_pools_scanned} a Solana; guda ${h.high_risk_count} suna da alamar haɗari (High Risk). 🧵👇`,
    `2/5 📈 Babban Mai Tashi (Top Mover):\n${g.name} (${g.dex}): ${g.formatted.price_usd} (${g.formatted.price_ngn}) | ${g.formatted.change_24h}\nCinikin awa 24: ${g.formatted.volume_24h_usd} | Ajiyar kasuwa (Liquidity): ${g.formatted.reserve_usd} (${g.formatted.reserve_ngn}).`,
    `3/5 🛡️ Tafki Mafi Ƙarfin Ajiya (Deepest Liquidity):\n${l.name} (${l.dex}) yana da ajiyar ${l.formatted.reserve_usd} (${l.formatted.reserve_ngn}).\nMatsin saye (Buy Pressure): ${l.buy_pressure_pct}% | Makin lafiya: ${l.health_score}/100 (${l.verdict}).`,
    `4/5 ⚠️ Gargaɗin Haɗari (Long-Tail Risk Alert):\n${r.name} (${r.dex}) — Makin lafiya: ${r.health_score}/100!\nAjiyar kuɗi: ${r.formatted.reserve_usd}, amma cinikin awa 24 ya kai ${r.vol_liq_ratio}x na ajiyar. Zamewar farashi (est. $1k sell): ~${r.est_impact_1k_pct}%. A yi hattara!`,
    `5/5 📊 An gina wannan rahoto kai tsaye da bayanan on-chain na @coingecko_api don masu amfani da Solana a Najeriya da Afirka ta Yamma.\nBa shawarar kuɗi ba ce (NFA) — ku bincika ajiyar kasuwa kafin saye. @superteam`
  ];
}

function buildPidginThread(summary) {
  const { market_fx: fx, highlights: h } = summary;
  const solSign = fx.sol_24h_change_pct >= 0 ? "+" : "";
  const g = h.top_gainer;
  const l = h.top_liquid;
  const r = h.highest_risk;

  return [
    `1/5 🇳🇬 Today Solana Long-Tail Tori (Naija Pidgin):\nSOL dey $${fx.sol_usd} (${formatNgn(fx.sol_ngn)}) [${solSign}${fx.sol_24h_change_pct}%].\nWe scan ${h.total_pools_scanned} Solana pools today — ${h.high_risk_count} get red-flag risk wahala. Shine your eye! 🧵👇`,
    `2/5 🚀 Token Wey Move Pass (24h Top Mover):\n${g.name} on ${g.dex}: ${g.formatted.price_usd} (${g.formatted.price_ngn}) | ${g.formatted.change_24h}\n24h Vol: ${g.formatted.volume_24h_usd} | Pool Liquidity: ${g.formatted.reserve_usd} (${g.formatted.reserve_ngn}).`,
    `3/5 🏦 Pool Wey Get Strong Ground (Deepest Liquidity):\n${l.name} (${l.dex}) hold ${l.formatted.reserve_usd} (${l.formatted.reserve_ngn}) inside pool.\nBuyers pressure: ${l.buy_pressure_pct}% | Health Score: ${l.health_score}/100 (${l.verdict}).`,
    `4/5 🚨 No Go Enter Trap (Risk Watch):\n${r.name} (${r.dex}) score only ${r.health_score}/100!\nLiquidity na ${r.formatted.reserve_usd} while 24h volume be ${r.vol_liq_ratio}x liquidity. Est. $1k sell impact: ~${r.est_impact_1k_pct}%. Trade sharp!`,
    `5/5 📡 Live on-chain data straight from @coingecko_api — built for Naija & West Africa Solana traders in Naira & USD.\nNo be financial advice (NFA) — always check liquidity before you ape! @superteam`
  ];
}

function buildEnglishThread(summary) {
  const { market_fx: fx, highlights: h } = summary;
  const solSign = fx.sol_24h_change_pct >= 0 ? "+" : "";
  const g = h.top_gainer;
  const l = h.top_liquid;
  const r = h.highest_risk;

  return [
    `1/5 🇳🇬 Solana Long-Tail Pulse (Daily On-Chain Brief):\nSOL: $${fx.sol_usd} (${formatNgn(fx.sol_ngn)}) [${solSign}${fx.sol_24h_change_pct}%]\nScanned ${h.total_pools_scanned} Solana pools via CoinGecko On-Chain API; ${h.high_risk_count} flagged HIGH_RISK. 🧵👇`,
    `2/5 📈 Top 24h Mover:\n${g.name} (${g.dex}): ${g.formatted.price_usd} (${g.formatted.price_ngn}) | ${g.formatted.change_24h}\n24h Volume: ${g.formatted.volume_24h_usd} | Liquidity: ${g.formatted.reserve_usd} (${g.formatted.reserve_ngn}).`,
    `3/5 🛡️ Deepest Liquidity Pool:\n${l.name} (${l.dex}) holds ${l.formatted.reserve_usd} (${l.formatted.reserve_ngn}) in pool reserves.\nBuy Pressure: ${l.buy_pressure_pct}% | Health Score: ${l.health_score}/100 (${l.verdict}).`,
    `4/5 ⚠️ Highest Long-Tail Risk Flag:\n${r.name} (${r.dex}) — Health Score ${r.health_score}/100.\nLiquidity: ${r.formatted.reserve_usd} with ${r.vol_liq_ratio}x Vol/Liq ratio. Est. $1k sell impact: ~${r.est_impact_1k_pct}%.`,
    `5/5 📊 Powered by live @coingecko_api on-chain Solana pool data with automatic NGN/USD conversion and deterministic Hausa, Pidgin & English briefs. NFA. @superteam`
  ];
}

function buildAllReports(summary) {
  return {
    ha: {
      language: "Hausa (Boko Orthography)",
      thread: buildHausaThread(summary)
    },
    pcm: {
      language: "Nigerian Pidgin",
      thread: buildPidginThread(summary)
    },
    en: {
      language: "English",
      thread: buildEnglishThread(summary)
    }
  };
}

module.exports = {
  buildHausaThread,
  buildPidginThread,
  buildEnglishThread,
  buildAllReports
};
