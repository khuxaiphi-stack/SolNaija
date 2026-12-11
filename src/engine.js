/**
 * Solana Naija Pulse — Unified Isomorphic Analytics & Multilingual Engine
 * Single source of truth shared between Node.js backend/CLI and the browser UI.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SolanaNaijaEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function formatUsd(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num === 0) return "$0.00";
    const abs = Math.abs(num);
    const sign = num < 0 ? "-" : "";
    if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
    if (abs < 0.0001) return `${sign}$${abs.toFixed(7)}`;
    if (abs < 0.01) return `${sign}$${abs.toFixed(5)}`;
    return `${sign}$${abs.toFixed(2)}`;
  }

  function formatNgn(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num === 0) return "₦0";
    const abs = Math.abs(num);
    const sign = num < 0 ? "-" : "";
    if (abs >= 1e12) return `${sign}₦${(abs / 1e12).toFixed(2)}T`;
    if (abs >= 1e9) return `${sign}₦${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}₦${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}₦${(abs / 1e3).toFixed(1)}K`;
    if (abs < 0.01) return `${sign}₦${abs.toFixed(5)}`;
    if (abs < 1) return `${sign}₦${abs.toFixed(3)}`;
    if (abs < 100) return `${sign}₦${abs.toFixed(2)}`;
    return `${sign}₦${Math.round(abs).toLocaleString("en-US")}`;
  }

  function formatAge(hours) {
    if (!Number.isFinite(hours)) return "—";
    if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
    if (hours < 48) return `${hours.toFixed(1)}h`;
    return `${Math.round(hours / 24)}d`;
  }

  function clampPost(text, maxLen = 280) {
    if (text.length <= maxLen) return text;
    return `${text.slice(0, maxLen - 1).trimEnd()}…`;
  }

  function estimateExitImpact(reserveUsd, sellUsd) {
    const r = Number(reserveUsd) || 0;
    const s = Number(sellUsd) || 0;
    if (r <= 0 || s <= 0) return { impactPct: s > 0 ? 100 : 0, netUsd: 0 };
    const halfReserve = r / 2;
    const impactRatio = s / (halfReserve + s);
    const impactPct = Number((impactRatio * 100).toFixed(2));
    const netUsd = Number((s * (1 - impactRatio)).toFixed(2));
    return { impactPct, netUsd };
  }

  function normalizeGeckoPool(item, includedMap = {}) {
    const attr = item?.attributes || {};
    const tx24 = attr.transactions?.h24 || {};
    const dexId = item?.relationships?.dex?.data?.id || "solana-dex";
    const dexName = includedMap[dexId]?.attributes?.name || dexId;
    const rawName = attr.name || "UNKNOWN / SOL";
    const baseName = rawName.split("/")[0].trim();
    const baseTokenId = item?.relationships?.base_token?.data?.id || "";
    const baseTokenAddress = baseTokenId.replace(/^solana_/, "");
    const rawImg = includedMap[baseTokenId]?.attributes?.image_url || "";
    const imageUrl = (rawImg && /^https?:\/\//i.test(rawImg) && !rawImg.includes("missing.png")) ? rawImg : "";

    return {
      id: item?.id || `solana_${attr.address || Math.random().toString(36).slice(2)}`,
      name: rawName,
      symbol: baseName,
      dex: dexName,
      address: attr.address || "",
      base_token_address: baseTokenAddress,
      image_url: imageUrl,
      price_usd: parseFloat(attr.base_token_price_usd || "0") || 0,
      price_change_1h_pct: parseFloat(attr.price_change_percentage?.h1 || "0") || 0,
      price_change_6h_pct: parseFloat(attr.price_change_percentage?.h6 || "0") || 0,
      price_change_24h_pct: parseFloat(attr.price_change_percentage?.h24 || "0") || 0,
      volume_24h_usd: parseFloat(attr.volume_usd?.h24 || "0") || 0,
      reserve_in_usd: parseFloat(attr.reserve_in_usd || "0") || 0,
      fdv_usd: parseFloat(attr.fdv_usd || "0") || 0,
      buys_24h: Number(tx24.buys || 0),
      sells_24h: Number(tx24.sells || 0),
      unique_traders_24h: Number(tx24.unique_traders || 0),
      pool_created_at: attr.pool_created_at || new Date().toISOString()
    };
  }

  const FLAG_DETAILS = {
    critical_thin_liquidity: {
      en: "Ultra-thin pool reserves (< $15K): high rug and slippage danger.",
      ha: "Ajiyar tafki ta yi ƙanƙanta sosai (< $15K): akwai babban haɗarin zamewar farashi.",
      pcm: "Liquidity small pass (< $15K): exit go hard and slippage go choke."
    },
    thin_liquidity: {
      en: "Thin pool reserves (< $50K): moderate sells can move price sharply.",
      ha: "Ƙarancin ajiyar kuɗi (< $50K): sayar da kaya kaɗan zai iya karya farashi.",
      pcm: "Pool liquidity thin (< $50K): small sell fit drop price sharp-sharp."
    },
    moderate_liquidity: {
      en: "Mid-depth liquidity ($50K–$250K): verify quote depth before larger orders.",
      ha: "Matsakaicin ajiyar kuɗi ($50K–$250K): a duba zurfin kasuwa kafin babban ciniki.",
      pcm: "Liquidity dey average ($50K–$250K): check slippage before you drop big money."
    },
    extreme_vol_to_liq: {
      en: "24h volume exceeds 20x pool liquidity: extreme churn or wash-trading risk.",
      ha: "Cinikin awa 24 ya wuce ninki 20 na ajiyar tafki: alamar juyawa mai tsanani ko wash-trading.",
      pcm: "24h volume pass 20x liquidity: heavy churn or wash-trade flag dey show."
    },
    elevated_vol_to_liq: {
      en: "Elevated turnover (10x–20x Vol/Liq): fast intraday volatility.",
      ha: "Yawan juyawar ciniki (10x–20x Vol/Liq): farashi yana sauyawa da sauri.",
      pcm: "Volume dey run hot (10x–20x Vol/Liq): price fit swing fast."
    },
    fresh_launch_under_24h: {
      en: "Pool is under 24 hours old: unproven survival window.",
      ha: "Tafkin bai kai awa 24 da buɗewa ba: ba a tabbatar da dorewarsa ba tukuna.",
      pcm: "Pool never reach 24 hours old: fresh launch still dey danger zone."
    },
    heavy_sell_pressure: {
      en: "Sellers dominate 24h order flow (< 40% buys).",
      ha: "Masu sayarwa sun fi masu saye yawa (< 40% buys).",
      pcm: "Sellers dey press market pass buyers (< 40% buys)."
    },
    zero_sell_honeypot_check: {
      en: "Zero recorded sells so far: verify token is sellable before entering.",
      ha: "Babu wanda ya sayar tukuna (0 sells): a tabbatar ana iya sayarwa kafin saye.",
      pcm: "Zero sells recorded yet: check well make e no be honeypot."
    },
    sharp_drawdown: {
      en: "Sharp 24h drawdown (> 35% drop from prior day).",
      ha: "Faɗuwar farashi mai tsanani (> 35%) a cikin awa 24.",
      pcm: "Price don fall heavy (> 35% down) inside 24 hours."
    }
  };

  function analyzePool(pool, usdNgnRate = 1368.47, nowMs = Date.now(), category = "trending") {
    const reserveUsd = Number(pool.reserve_in_usd) || 0;
    const volUsd = Number(pool.volume_24h_usd) || 0;
    const fdvUsd = Number(pool.fdv_usd) || 0;
    const priceUsd = Number(pool.price_usd) || 0;
    const change24h = Number(pool.price_change_24h_pct) || 0;
    const change1h = Number(pool.price_change_1h_pct) || 0;
    const buys = Number(pool.buys_24h) || 0;
    const sells = Number(pool.sells_24h) || 0;
    const totalTx = buys + sells;

    const volLiqRatio = reserveUsd > 0 ? Number((volUsd / reserveUsd).toFixed(1)) : 999;
    const buyPressurePct = totalTx > 0 ? Number(((buys / totalTx) * 100).toFixed(1)) : 50;
    const fdvLiqRatio = reserveUsd > 0 && fdvUsd > 0 ? Number((fdvUsd / reserveUsd).toFixed(1)) : null;

    const createdMs = pool.pool_created_at ? Date.parse(pool.pool_created_at) : nowMs;
    const ageHours = Math.max(0.05, Number(((nowMs - createdMs) / 3600000).toFixed(2)));

    let score = 100;
    const flags = [];

    if (reserveUsd < 15000) {
      score -= 45;
      flags.push("critical_thin_liquidity");
    } else if (reserveUsd < 50000) {
      score -= 30;
      flags.push("thin_liquidity");
    } else if (reserveUsd < 250000) {
      score -= 14;
      flags.push("moderate_liquidity");
    }

    if (volLiqRatio > 20) {
      score -= 26;
      flags.push("extreme_vol_to_liq");
    } else if (volLiqRatio > 10) {
      score -= 12;
      flags.push("elevated_vol_to_liq");
    }

    if (ageHours < 24) {
      score -= 18;
      flags.push("fresh_launch_under_24h");
    }

    if (totalTx >= 3 && sells === 0) {
      score -= 15;
      flags.push("zero_sell_honeypot_check");
    } else if (totalTx > 0 && buyPressurePct < 40) {
      score -= 14;
      flags.push("heavy_sell_pressure");
    }

    if (change24h < -35) {
      score -= 12;
      flags.push("sharp_drawdown");
    }

    score = Math.max(5, Math.min(100, Math.round(score)));
    const verdict = score >= 70 ? "HEALTHY" : score >= 45 ? "WATCH" : "HIGH_RISK";

    const impact100 = estimateExitImpact(reserveUsd, 100);
    const impact1k = estimateExitImpact(reserveUsd, 1000);
    const impact10k = estimateExitImpact(reserveUsd, 10000);

    return {
      ...pool,
      category: pool.category || category,
      price_ngn: Number((priceUsd * usdNgnRate).toFixed(5)),
      reserve_ngn: Math.round(reserveUsd * usdNgnRate),
      volume_24h_ngn: Math.round(volUsd * usdNgnRate),
      vol_liq_ratio: volLiqRatio,
      buy_pressure_pct: buyPressurePct,
      fdv_liq_ratio: fdvLiqRatio,
      age_hours: ageHours,
      age_label: formatAge(ageHours),
      est_impact_100_pct: impact100.impactPct,
      est_impact_1k_pct: impact1k.impactPct,
      est_impact_10k_pct: impact10k.impactPct,
      health_score: score,
      verdict,
      flags,
      flag_explanations: flags.map((f) => ({ code: f, ...(FLAG_DETAILS[f] || { en: f, ha: f, pcm: f }) })),
      formatted: {
        price_usd: formatUsd(priceUsd),
        price_ngn: formatNgn(priceUsd * usdNgnRate),
        reserve_usd: formatUsd(reserveUsd),
        reserve_ngn: formatNgn(reserveUsd * usdNgnRate),
        volume_24h_usd: formatUsd(volUsd),
        volume_24h_ngn: formatNgn(volUsd * usdNgnRate),
        change_1h: `${change1h >= 0 ? "+" : ""}${change1h.toFixed(1)}%`,
        change_24h: `${change24h >= 0 ? "+" : ""}${change24h.toFixed(1)}%`
      }
    };
  }

  function summarizeMarket(snapshot, nowMs = Date.now()) {
    const fx = snapshot?.market_fx || { sol_usd: 56.38, sol_ngn: 77170, usd_ngn: 1368.47, sol_24h_change_pct: 0 };
    const trending = (snapshot?.trending_pools || []).map((p) => analyzePool(p, fx.usd_ngn, nowMs, "trending"));
    const newPools = (snapshot?.new_pools || []).map((p) => analyzePool(p, fx.usd_ngn, nowMs, "new"));

    // Deduplicate by pool address while preserving order
    const seen = new Set();
    const all = [];
    for (const p of [...trending, ...newPools]) {
      const key = p.address || p.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(p);
    }

    const totalVolumeUsd = all.reduce((acc, p) => acc + (p.volume_24h_usd || 0), 0);
    const totalReserveUsd = all.reduce((acc, p) => acc + (p.reserve_in_usd || 0), 0);
    const topGainer = [...all].sort((a, b) => b.price_change_24h_pct - a.price_change_24h_pct)[0] || null;
    const topLiquid = [...all].sort((a, b) => b.reserve_in_usd - a.reserve_in_usd)[0] || null;
    const highestRisk = [...all].sort((a, b) => (a.health_score - b.health_score) || (b.volume_24h_usd - a.volume_24h_usd))[0] || null;
    const highRiskCount = all.filter((p) => p.verdict === "HIGH_RISK").length;
    const watchCount = all.filter((p) => p.verdict === "WATCH").length;
    const healthyCount = all.filter((p) => p.verdict === "HEALTHY").length;

    return {
      generated_at: snapshot?.generated_at || new Date(nowMs).toISOString(),
      source: snapshot?.source || "CoinGecko On-Chain API",
      market_fx: fx,
      trending,
      new_pools: newPools,
      all,
      highlights: {
        total_pools_scanned: all.length,
        high_risk_count: highRiskCount,
        watch_count: watchCount,
        healthy_count: healthyCount,
        total_volume_24h_usd: totalVolumeUsd,
        total_volume_24h_ngn: Math.round(totalVolumeUsd * fx.usd_ngn),
        total_reserve_usd: totalReserveUsd,
        top_gainer: topGainer,
        top_liquid: topLiquid,
        highest_risk: highestRisk
      }
    };
  }

  function buildSinglePoolAlert(pool, lang = "ha") {
    if (!pool) return "";
    const topReason = pool.flag_explanations?.[0]?.[lang] || (
      lang === "ha" ? "Ajiyar tafki tana da ƙarfi kuma ciniki ya daidaita." :
      lang === "pcm" ? "Pool liquidity dey steady and order flow balanced." :
      "Pool reserves and order flow look balanced."
    );

    if (lang === "ha") {
      return clampPost(
        `Binciken Tafki: ${pool.name} (${pool.dex})\nFarashi: ${pool.formatted.price_usd} (${pool.formatted.price_ngn}) [${pool.formatted.change_24h}]\nAjiyar Kuɗi: ${pool.formatted.reserve_usd} (${pool.formatted.reserve_ngn}) | Vol/Liq: ${pool.vol_liq_ratio}x\nMakin Lafiya: ${pool.health_score}/100 (${pool.verdict}) — ${topReason}`
      );
    }
    if (lang === "pcm") {
      return clampPost(
        `Pool Check: ${pool.name} (${pool.dex})\nPrice: ${pool.formatted.price_usd} (${pool.formatted.price_ngn}) [${pool.formatted.change_24h}]\nLiquidity: ${pool.formatted.reserve_usd} (${pool.formatted.reserve_ngn}) | Vol/Liq: ${pool.vol_liq_ratio}x\nHealth: ${pool.health_score}/100 (${pool.verdict}) — ${topReason}`
      );
    }
    return clampPost(
      `Pool Audit: ${pool.name} (${pool.dex})\nPrice: ${pool.formatted.price_usd} (${pool.formatted.price_ngn}) [${pool.formatted.change_24h}]\nLiquidity: ${pool.formatted.reserve_usd} (${pool.formatted.reserve_ngn}) | Vol/Liq: ${pool.vol_liq_ratio}x\nHealth: ${pool.health_score}/100 (${pool.verdict}) — ${topReason}`
    );
  }

  function buildHausaThread(summary) {
    const { market_fx: fx, highlights: h } = summary;
    const solSign = fx.sol_24h_change_pct >= 0 ? "+" : "";
    const solUsdStr = Number(fx.sol_usd).toFixed(2);
    const solNgnStr = `₦${Math.round(fx.sol_ngn).toLocaleString("en-US")}`;
    const usdNgnStr = `₦${Math.round(fx.usd_ngn).toLocaleString("en-US")}`;
    const g = h.top_gainer;
    const l = h.top_liquid;
    const r = h.highest_risk;

    if (!g || !l || !r) {
      return [
        clampPost(`Rahoton SolNaija: SOL = $${solUsdStr} (${solNgnStr}). Babu tafkunan kasuwa da aka dawo da su yanzu.`)
      ];
    }

    return [
      clampPost(`1/5 Rahoton Kasuwar Solana na Yau\nSOL: ${solNgnStr} ($${solUsdStr}, ${solSign}${fx.sol_24h_change_pct}%) · 1 USD ≈ ${usdNgnStr}\nMun duba tafkuna ${h.total_pools_scanned} a Solana; guda ${h.high_risk_count} suna da alamar haɗari (High Risk).`),
      clampPost(`2/5 Babban Mai Tashi (24h Top Mover)\n${g.name} (${g.dex}): ${g.formatted.price_ngn} (${g.formatted.price_usd}) · ${g.formatted.change_24h}\nCinikin awa 24: ${g.formatted.volume_24h_usd} · Ajiyar tafki: ${g.formatted.reserve_ngn} (${g.formatted.reserve_usd}).`),
      clampPost(`3/5 Tafki Mafi Ƙarfin Ajiya\n${l.name} (${l.dex}) yana riƙe da ${l.formatted.reserve_ngn} (${l.formatted.reserve_usd}).\nMatsin saye: ${l.buy_pressure_pct}% · Zamewar $1k sell: ~${l.est_impact_1k_pct}% · Makin lafiya: ${l.health_score}/100.`),
      clampPost(`4/5 Gargaɗin Haɗari (Long-Tail Risk Alert)\n${r.name} (${r.dex}) — Makin lafiya: ${r.health_score}/100 (${r.verdict}).\nAjiya: ${r.formatted.reserve_usd} · Vol/Liq: ${r.vol_liq_ratio}x · Shekaru: ${r.age_label} · Est. $1k sell: ~${r.est_impact_1k_pct}%. A yi hattara!`),
      clampPost(`5/5 Bayanan on-chain kai tsaye daga @coingecko_api da lissafin Naira (₦) don masu cinikin Solana a Najeriya da Afirka ta Yamma.\nBa shawarar kuɗi ba ce (NFA) — duba zurfin ajiyar tafki kafin saye. @superteam`)
    ];
  }

  function buildPidginThread(summary) {
    const { market_fx: fx, highlights: h } = summary;
    const solSign = fx.sol_24h_change_pct >= 0 ? "+" : "";
    const solUsdStr = Number(fx.sol_usd).toFixed(2);
    const solNgnStr = `₦${Math.round(fx.sol_ngn).toLocaleString("en-US")}`;
    const usdNgnStr = `₦${Math.round(fx.usd_ngn).toLocaleString("en-US")}`;
    const g = h.top_gainer;
    const l = h.top_liquid;
    const r = h.highest_risk;

    if (!g || !l || !r) {
      return [
        clampPost(`SolNaija: SOL dey $${solUsdStr} (${solNgnStr}). No pools loaded yet.`)
      ];
    }

    return [
      clampPost(`1/5 Today Solana Long-Tail Tori\nSOL dey ${solNgnStr} ($${solUsdStr}, ${solSign}${fx.sol_24h_change_pct}%) · 1 USD ≈ ${usdNgnStr}\nWe scan ${h.total_pools_scanned} Solana pools today — ${h.high_risk_count} carry red-flag risk. Shine your eye!`),
      clampPost(`2/5 Token Wey Move Pass (24h Top Mover)\n${g.name} on ${g.dex}: ${g.formatted.price_ngn} (${g.formatted.price_usd}) · ${g.formatted.change_24h}\n24h Vol: ${g.formatted.volume_24h_usd} · Liquidity: ${g.formatted.reserve_ngn} (${g.formatted.reserve_usd}).`),
      clampPost(`3/5 Pool Wey Get Strong Ground\n${l.name} (${l.dex}) hold ${l.formatted.reserve_ngn} (${l.formatted.reserve_usd}).\nBuyers pressure: ${l.buy_pressure_pct}% · Est. $1k sell: ~${l.est_impact_1k_pct}% · Score: ${l.health_score}/100.`),
      clampPost(`4/5 No Go Enter Trap (Risk Watch)\n${r.name} (${r.dex}) — Score ${r.health_score}/100 (${r.verdict}).\nLiquidity: ${r.formatted.reserve_usd} · Vol/Liq: ${r.vol_liq_ratio}x · Age: ${r.age_label} · Est. $1k sell: ~${r.est_impact_1k_pct}%. Trade sharp!`),
      clampPost(`5/5 Live Solana on-chain data from @coingecko_api in Naira (₦) & USD — built for Naija & West Africa traders.\nNo be financial advice (NFA) — always check pool depth before you enter! @superteam`)
    ];
  }

  function buildEnglishThread(summary) {
    const { market_fx: fx, highlights: h } = summary;
    const solSign = fx.sol_24h_change_pct >= 0 ? "+" : "";
    const solUsdStr = Number(fx.sol_usd).toFixed(2);
    const solNgnStr = `₦${Math.round(fx.sol_ngn).toLocaleString("en-US")}`;
    const usdNgnStr = `₦${Math.round(fx.usd_ngn).toLocaleString("en-US")}`;
    const g = h.top_gainer;
    const l = h.top_liquid;
    const r = h.highest_risk;

    if (!g || !l || !r) {
      return [
        clampPost(`SolNaija: SOL is $${solUsdStr} (${solNgnStr}). No pools available yet.`)
      ];
    }

    return [
      clampPost(`1/5 SolNaija Daily On-Chain Brief\nSOL: ${solNgnStr} ($${solUsdStr}, ${solSign}${fx.sol_24h_change_pct}%) · 1 USD ≈ ${usdNgnStr}\nScanned ${h.total_pools_scanned} Solana pools via CoinGecko On-Chain data; ${h.high_risk_count} flagged High Risk.`),
      clampPost(`2/5 Top 24h Mover\n${g.name} (${g.dex}): ${g.formatted.price_ngn} (${g.formatted.price_usd}) · ${g.formatted.change_24h}\n24h Volume: ${g.formatted.volume_24h_usd} · Liquidity: ${g.formatted.reserve_ngn} (${g.formatted.reserve_usd}).`),
      clampPost(`3/5 Deepest Pool Reserves\n${l.name} (${l.dex}) holds ${l.formatted.reserve_ngn} (${l.formatted.reserve_usd}).\nBuy Pressure: ${l.buy_pressure_pct}% · Est. $1k sell: ~${l.est_impact_1k_pct}% · Health: ${l.health_score}/100.`),
      clampPost(`4/5 Highest Long-Tail Risk Signal\n${r.name} (${r.dex}) — Health ${r.health_score}/100 (${r.verdict}).\nReserves: ${r.formatted.reserve_usd} · Vol/Liq: ${r.vol_liq_ratio}x · Age: ${r.age_label} · Est. $1k sell: ~${r.est_impact_1k_pct}%.`),
      clampPost(`5/5 Powered by @coingecko_api on-chain Solana data with live NGN/USD conversion and deterministic Hausa Boko, Nigerian Pidgin & English market briefs. NFA. @superteam`)
    ];
  }

  function normalizeTokenSecurity(infoJson, topHoldersJson, usdNgnRate = 1368.47) {
    const attr = infoJson?.data?.attributes || {};
    const dist = attr.holders?.distribution_percentage || {};
    const parsePct = (v) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? Number(n.toFixed(1)) : null;
    };
    const scoreRaw = parseFloat(attr.gt_score);
    const gtScore = Number.isFinite(scoreRaw) ? Math.round(scoreRaw) : null;
    const det = attr.gt_score_details || {};
    const scoreDetails = {
      pool: Number.isFinite(Number(det.pool)) ? Math.round(Number(det.pool)) : null,
      transaction: Number.isFinite(Number(det.transaction)) ? Math.round(Number(det.transaction)) : null,
      creation: Number.isFinite(Number(det.creation)) ? Math.round(Number(det.creation)) : null,
      info: Number.isFinite(Number(det.info)) ? Math.round(Number(det.info)) : null,
      holders: Number.isFinite(Number(det.holders)) ? Math.round(Number(det.holders)) : null
    };

    const rawHolders = topHoldersJson?.data?.attributes?.holders || [];
    const topHolders = rawHolders.slice(0, 8).map((h, i) => {
      const addr = String(h.address || "");
      const pct = parseFloat(h.percentage);
      const valUsd = parseFloat(h.value);
      const pnlPct = parseFloat(h.unrealized_pnl_percentage);
      return {
        rank: Number(h.rank || i + 1),
        address: addr,
        short_address: addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr,
        label: h.label || null,
        percentage: Number.isFinite(pct) ? Number(pct.toFixed(2)) : 0,
        value_usd: Number.isFinite(valUsd) ? valUsd : 0,
        formatted_usd: formatUsd(Number.isFinite(valUsd) ? valUsd : 0),
        formatted_ngn: formatNgn((Number.isFinite(valUsd) ? valUsd : 0) * usdNgnRate),
        unrealized_pnl_pct: Number.isFinite(pnlPct) ? Number(pnlPct.toFixed(1)) : null
      };
    });

    const rawImg = attr.image?.small || attr.image_url || "";
    const imageUrl = rawImg && /^https?:\/\//i.test(rawImg) && !rawImg.includes("missing.png") ? rawImg : "";

    return {
      gt_score: gtScore,
      gt_verified: Boolean(attr.gt_verified),
      score_details: scoreDetails,
      holder_count: Number.isFinite(Number(attr.holders?.count)) ? Number(attr.holders.count) : null,
      distribution: {
        top_10: parsePct(dist.top_10),
        h_11_20: parsePct(dist["11_20"]),
        h_21_40: parsePct(dist["21_40"]),
        rest: parsePct(dist.rest)
      },
      websites: Array.isArray(attr.websites) ? attr.websites.filter((u) => /^https?:\/\//i.test(u)).slice(0, 2) : [],
      twitter_handle: attr.twitter_handle || null,
      telegram_handle: attr.telegram_handle || null,
      categories: Array.isArray(attr.categories) ? attr.categories.slice(0, 4) : [],
      image_url: imageUrl,
      top_holders: topHolders,
      has_pro_holders: topHolders.length > 0
    };
  }

  function normalizePoolTrades(tradesJson, usdNgnRate = 1368.47) {
    const rows = Array.isArray(tradesJson?.data) ? tradesJson.data : [];
    const nowMs = Date.now();
    return rows.slice(0, 15).map((item) => {
      const a = item?.attributes || {};
      const kind = String(a.kind || "buy").toLowerCase() === "sell" ? "sell" : "buy";
      const volUsd = parseFloat(a.volume_in_usd || "0") || 0;
      const priceUsd = parseFloat(kind === "buy" ? a.price_to_in_usd : a.price_from_in_usd) || parseFloat(a.price_to_in_usd || a.price_from_in_usd || "0") || 0;
      const tsMs = a.block_timestamp ? new Date(a.block_timestamp).getTime() : nowMs;
      const secAgo = Math.max(1, Math.round((nowMs - tsMs) / 1000));
      const ageLabel = secAgo < 60 ? `${secAgo}s` : secAgo < 3600 ? `${Math.round(secAgo / 60)}m` : `${Math.round(secAgo / 3600)}h`;
      const maker = String(a.tx_from_address || "");
      return {
        kind,
        volume_usd: volUsd,
        formatted_usd: formatUsd(volUsd),
        formatted_ngn: formatNgn(volUsd * usdNgnRate),
        price_usd: priceUsd,
        formatted_price_usd: formatUsd(priceUsd),
        formatted_price_ngn: formatNgn(priceUsd * usdNgnRate),
        maker_short: maker.length > 8 ? `${maker.slice(0, 4)}…${maker.slice(-4)}` : maker || "—",
        tx_hash: a.tx_hash || "",
        age_label: ageLabel
      };
    });
  }

  function normalizeSolanaNarratives(categoriesJson) {
    const list = Array.isArray(categoriesJson) ? categoriesJson : [];
    const targets = [
      { id: "solana-ecosystem", label: "Solana" },
      { id: "solana-meme-coins", label: "Solana Meme" },
      { id: "depin", label: "DePIN" },
      { id: "artificial-intelligence", label: "AI Agents" },
      { id: "real-world-assets-rwa", label: "RWA" }
    ];
    const byId = new Map(list.map((c) => [c.id, c]));
    const out = [];
    for (const t of targets) {
      const c = byId.get(t.id);
      if (!c) continue;
      const ch = Number(c.market_cap_change_24h);
      if (!Number.isFinite(ch)) continue;
      out.push({
        id: t.id,
        label: t.label,
        change_24h: Number(ch.toFixed(1)),
        market_cap_usd: Number(c.market_cap) || 0,
        formatted_mcap: formatUsd(Number(c.market_cap) || 0)
      });
    }
    return out;
  }

  function buildAllReports(summary) {
    return {
      ha: { language: "Hausa (Boko Orthography)", thread: buildHausaThread(summary) },
      pcm: { language: "Nigerian Pidgin", thread: buildPidginThread(summary) },
      en: { language: "English", thread: buildEnglishThread(summary) }
    };
  }

  return {
    formatUsd,
    formatNgn,
    formatAge,
    clampPost,
    estimateExitImpact,
    normalizeGeckoPool,
    normalizeTokenSecurity,
    normalizePoolTrades,
    normalizeSolanaNarratives,
    analyzePool,
    summarizeMarket,
    buildSinglePoolAlert,
    buildHausaThread,
    buildPidginThread,
    buildEnglishThread,
    buildAllReports
  };
});
