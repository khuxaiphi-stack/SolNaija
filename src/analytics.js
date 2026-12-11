/**
 * Solana Naija Pulse — On-Chain Long-Tail Risk & Liquidity Analytics Engine
 * Deterministic, auditable math using CoinGecko On-Chain Pool Data + NGN FX.
 */

function formatUsd(n) {
  const num = Number(n) || 0;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e3) return `$${(num / 1e3).toFixed(1)}K`;
  if (num < 0.01 && num > 0) return `$${num.toFixed(6)}`;
  return `$${num.toFixed(2)}`;
}

function formatNgn(n) {
  const num = Number(n) || 0;
  if (num >= 1e9) return `₦${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `₦${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e3) return `₦${(num / 1e3).toFixed(1)}K`;
  if (num < 1 && num > 0) return `₦${num.toFixed(4)}`;
  return `₦${Math.round(num).toLocaleString("en-NG")}`;
}

function analyzePool(pool, usdNgnRate = 1600, nowMs = Date.now()) {
  const reserveUsd = Number(pool.reserve_in_usd) || 0;
  const volUsd = Number(pool.volume_24h_usd) || 0;
  const fdvUsd = Number(pool.fdv_usd) || 0;
  const priceUsd = Number(pool.price_usd) || 0;
  const change24h = Number(pool.price_change_24h_pct) || 0;
  const buys = Number(pool.buys_24h) || 0;
  const sells = Number(pool.sells_24h) || 0;
  const totalTx = buys + sells;

  const volLiqRatio = reserveUsd > 0 ? Number((volUsd / reserveUsd).toFixed(2)) : 999;
  const buyPressurePct = totalTx > 0 ? Number(((buys / totalTx) * 100).toFixed(1)) : 50;
  const fdvLiqRatio = reserveUsd > 0 ? Number((fdvUsd / reserveUsd).toFixed(1)) : 999;

  const createdMs = pool.pool_created_at ? Date.parse(pool.pool_created_at) : nowMs;
  const ageHours = Math.max(0.1, Number(((nowMs - createdMs) / 3600000).toFixed(1)));

  let score = 100;
  const flags = [];

  if (reserveUsd < 50000) {
    score -= 35;
    flags.push("thin_liquidity");
  } else if (reserveUsd < 250000) {
    score -= 15;
    flags.push("moderate_liquidity");
  }

  if (volLiqRatio > 20) {
    score -= 30;
    flags.push("extreme_vol_to_liq");
  } else if (volLiqRatio > 10) {
    score -= 12;
    flags.push("elevated_vol_to_liq");
  }

  if (ageHours < 24) {
    score -= 15;
    flags.push("fresh_launch_under_24h");
  }

  if (buyPressurePct < 40) {
    score -= 15;
    flags.push("heavy_sell_pressure");
  }

  if (change24h < -35) {
    score -= 10;
    flags.push("sharp_drawdown");
  }

  score = Math.max(0, Math.min(100, score));
  const verdict = score >= 75 ? "HEALTHY" : score >= 45 ? "WATCH" : "HIGH_RISK";

  // Approximate constant-product price impact estimate for a $1,000 sell (labeled as estimate)
  const halfReserve = reserveUsd / 2;
  const estImpact1kPct = halfReserve > 0 ? Number(((1000 / (halfReserve + 1000)) * 100).toFixed(2)) : 100;

  return {
    ...pool,
    price_ngn: Number((priceUsd * usdNgnRate).toFixed(4)),
    reserve_ngn: Math.round(reserveUsd * usdNgnRate),
    volume_24h_ngn: Math.round(volUsd * usdNgnRate),
    vol_liq_ratio: volLiqRatio,
    buy_pressure_pct: buyPressurePct,
    fdv_liq_ratio: fdvLiqRatio,
    age_hours: ageHours,
    est_impact_1k_pct: estImpact1kPct,
    health_score: score,
    verdict,
    flags,
    formatted: {
      price_usd: formatUsd(priceUsd),
      price_ngn: formatNgn(priceUsd * usdNgnRate),
      reserve_usd: formatUsd(reserveUsd),
      reserve_ngn: formatNgn(reserveUsd * usdNgnRate),
      volume_24h_usd: formatUsd(volUsd),
      volume_24h_ngn: formatNgn(volUsd * usdNgnRate),
      change_24h: `${change24h >= 0 ? "+" : ""}${change24h.toFixed(1)}%`
    }
  };
}

function summarizeMarket(snapshot, nowMs = Date.now()) {
  const fx = snapshot.market_fx || { sol_usd: 190, sol_ngn: 304000, usd_ngn: 1600, sol_24h_change_pct: 0 };
  const trending = (snapshot.trending_pools || []).map((p) => analyzePool(p, fx.usd_ngn, nowMs));
  const newPools = (snapshot.new_pools || []).map((p) => analyzePool(p, fx.usd_ngn, nowMs));
  const all = [...trending, ...newPools];

  const topGainer = [...all].sort((a, b) => b.price_change_24h_pct - a.price_change_24h_pct)[0] || null;
  const topLiquid = [...all].sort((a, b) => b.reserve_in_usd - a.reserve_in_usd)[0] || null;
  const highestRisk = [...all].sort((a, b) => a.health_score - b.health_score)[0] || null;
  const highRiskCount = all.filter((p) => p.verdict === "HIGH_RISK").length;

  return {
    generated_at: snapshot.generated_at || new Date(nowMs).toISOString(),
    source: snapshot.source || "CoinGecko On-Chain API",
    market_fx: fx,
    trending,
    new_pools: newPools,
    highlights: {
      total_pools_scanned: all.length,
      high_risk_count: highRiskCount,
      top_gainer: topGainer,
      top_liquid: topLiquid,
      highest_risk: highestRisk
    }
  };
}

module.exports = {
  formatUsd,
  formatNgn,
  analyzePool,
  summarizeMarket
};
