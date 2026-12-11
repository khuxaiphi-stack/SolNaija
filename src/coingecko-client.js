/**
 * CoinGecko On-Chain & Analyst API Client for Solana Naija Pulse
 * 3-Tier Live Data Resolution:
 *   1. CoinGecko Analyst / Pro API (pro-api.coingecko.com/api/v3) when API key is provided
 *   2. Live Public CoinGecko FX + GeckoTerminal (by CoinGecko) On-Chain Solana API (zero key!)
 *   3. Captured Real Dec 11, 2026 Snapshot fallback when offline
 */
const fs = require("fs");
const path = require("path");
const { normalizeGeckoPool } = require("./engine");

const SNAPSHOT_PATH = path.join(__dirname, "..", "data", "solana_snapshot.json");

function loadBundledSnapshot() {
  return JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveCoinGeckoSnapshot({ apiKey = "", plan = "pro", allowPublicLive = true } = {}) {
  // Tier 1: Authenticated CoinGecko Analyst / Pro or Demo API
  if (apiKey) {
    const baseUrl = plan === "pro"
      ? "https://pro-api.coingecko.com/api/v3"
      : "https://api.coingecko.com/api/v3";

    const headers = plan === "pro"
      ? { "x-cg-pro-api-key": apiKey, accept: "application/json" }
      : { "x-cg-demo-api-key": apiKey, accept: "application/json" };

    const [fxJson, trendJson, newJson] = await Promise.all([
      fetchJsonWithTimeout(`${baseUrl}/simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true`, { headers }),
      fetchJsonWithTimeout(`${baseUrl}/onchain/networks/solana/trending_pools?include=dex&page=1`, { headers }),
      fetchJsonWithTimeout(`${baseUrl}/onchain/networks/solana/new_pools?include=dex&page=1`, { headers })
    ]);

    return assembleSnapshot(fxJson, trendJson, newJson, `Live CoinGecko ${plan.toUpperCase()} On-Chain API`);
  }

  // Tier 2: Zero-Key Live CoinGecko Public Price + GeckoTerminal (by CoinGecko) On-Chain API
  if (allowPublicLive) {
    const [fxJson, trendJson, newJson] = await Promise.all([
      fetchJsonWithTimeout("https://api.coingecko.com/api/v3/simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true"),
      fetchJsonWithTimeout("https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?include=dex&page=1"),
      fetchJsonWithTimeout("https://api.geckoterminal.com/api/v2/networks/solana/new_pools?include=dex&page=1")
    ]);

    return assembleSnapshot(fxJson, trendJson, newJson, "Live CoinGecko + GeckoTerminal On-Chain API");
  }

  // Tier 3: Captured Snapshot Fallback
  return loadBundledSnapshot();
}

function assembleSnapshot(fxJson, trendJson, newJson, sourceLabel) {
  const solUsd = fxJson?.solana?.usd || 56.38;
  const solNgn = fxJson?.solana?.ngn || Math.round(solUsd * 1368.47);
  const usdNgn = fxJson?.["usd-coin"]?.ngn || Number((solNgn / solUsd).toFixed(2));
  const solChange = fxJson?.solana?.usd_24h_change || 0;

  const incMap = {};
  for (const inc of [...(trendJson?.included || []), ...(newJson?.included || [])]) {
    incMap[inc.id] = inc;
  }

  return {
    generated_at: new Date().toISOString(),
    source: sourceLabel,
    market_fx: {
      sol_usd: Number(solUsd.toFixed(2)),
      sol_ngn: Math.round(solNgn),
      usd_ngn: Number(usdNgn.toFixed(2)),
      sol_24h_change_pct: Number(solChange.toFixed(2))
    },
    trending_pools: (trendJson?.data || []).slice(0, 10).map((i) => normalizeGeckoPool(i, incMap)),
    new_pools: (newJson?.data || []).slice(0, 10).map((i) => normalizeGeckoPool(i, incMap))
  };
}

async function lookupSolanaTokenOrPool(query, { apiKey = "", plan = "pro" } = {}) {
  const q = String(query || "").trim();
  if (!q || q.length < 2) {
    throw new Error("Provide a Solana token mint, pool address, or ticker symbol.");
  }

  const usePro = Boolean(apiKey && plan === "pro");
  const baseOnchain = usePro
    ? "https://pro-api.coingecko.com/api/v3/onchain"
    : "https://api.geckoterminal.com/api/v2";
  const headers = usePro ? { "x-cg-pro-api-key": apiKey, accept: "application/json" } : { accept: "application/json" };

  // Try direct pool lookup first if it looks like a Base58 address
  if (/^[1-9A-HJ-NP-Za-km-z]{32,48}$/.test(q)) {
    try {
      const poolRes = await fetchJsonWithTimeout(`${baseOnchain}/networks/solana/pools/${q}?include=dex`, { headers });
      if (poolRes?.data) {
        const incMap = Object.fromEntries((poolRes.included || []).map((i) => [i.id, i]));
        return [normalizeGeckoPool(poolRes.data, incMap)];
      }
    } catch (_) {
      // Not a pool address — fall through to token pools lookup
    }

    const tokenRes = await fetchJsonWithTimeout(`${baseOnchain}/networks/solana/tokens/${q}/pools?include=dex&page=1`, { headers });
    const incMap = Object.fromEntries((tokenRes.included || []).map((i) => [i.id, i]));
    return (tokenRes.data || []).slice(0, 6).map((i) => normalizeGeckoPool(i, incMap));
  }

  // Otherwise search Solana pools by symbol / query
  const searchRes = await fetchJsonWithTimeout(
    `${baseOnchain}/search/pools?query=${encodeURIComponent(q)}&network=solana&include=dex`,
    { headers }
  );
  const incMap = Object.fromEntries((searchRes.included || []).map((i) => [i.id, i]));
  return (searchRes.data || []).slice(0, 6).map((i) => normalizeGeckoPool(i, incMap));
}

module.exports = {
  loadBundledSnapshot,
  normalizeGeckoPool,
  fetchLiveCoinGeckoSnapshot,
  lookupSolanaTokenOrPool
};
