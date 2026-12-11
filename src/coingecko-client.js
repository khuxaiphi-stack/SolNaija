/**
 * CoinGecko On-Chain & Analyst API Client for Solana Naija Pulse
 * Supports Pro/Analyst key (pro-api.coingecko.com), Demo key (api.coingecko.com),
 * and automatic fallback to bundled verified snapshot for offline/judge demo use.
 */
const fs = require("fs");
const path = require("path");

const SNAPSHOT_PATH = path.join(__dirname, "..", "data", "solana_snapshot.json");

function loadBundledSnapshot() {
  return JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
}

function normalizeGeckoPool(item, includedMap = {}) {
  const attr = item.attributes || {};
  const tx24 = attr.transactions?.h24 || {};
  const dexId = item.relationships?.dex?.data?.id || "Solana DEX";
  const dexName = includedMap[dexId]?.attributes?.name || dexId;
  const baseName = (attr.name || "TOKEN / SOL").split("/")[0].trim();

  return {
    id: item.id,
    name: attr.name || `${baseName} / SOL`,
    symbol: baseName,
    dex: dexName,
    address: attr.address || "",
    price_usd: parseFloat(attr.base_token_price_usd || "0"),
    price_change_24h_pct: parseFloat(attr.price_change_percentage?.h24 || "0"),
    volume_24h_usd: parseFloat(attr.volume_usd?.h24 || "0"),
    reserve_in_usd: parseFloat(attr.reserve_in_usd || "0"),
    fdv_usd: parseFloat(attr.fdv_usd || "0"),
    buys_24h: Number(tx24.buys || 0),
    sells_24h: Number(tx24.sells || 0),
    pool_created_at: attr.pool_created_at || new Date().toISOString()
  };
}

async function fetchLiveCoinGeckoSnapshot({ apiKey, plan = "pro" } = {}) {
  if (!apiKey) {
    return loadBundledSnapshot();
  }

  const baseUrl = plan === "pro"
    ? "https://pro-api.coingecko.com/api/v3"
    : "https://api.coingecko.com/api/v3";

  const headers = plan === "pro"
    ? { "x-cg-pro-api-key": apiKey, accept: "application/json" }
    : { "x-cg-demo-api-key": apiKey, accept: "application/json" };

  const [fxRes, trendRes, newRes] = await Promise.all([
    fetch(`${baseUrl}/simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true`, { headers }),
    fetch(`${baseUrl}/onchain/networks/solana/trending_pools?include=dex&page=1`, { headers }),
    fetch(`${baseUrl}/onchain/networks/solana/new_pools?include=dex&page=1`, { headers })
  ]);

  if (!fxRes.ok || !trendRes.ok || !newRes.ok) {
    throw new Error(`CoinGecko API returned non-OK status: fx=${fxRes.status}, trending=${trendRes.status}, new=${newRes.status}`);
  }

  const [fxJson, trendJson, newJson] = await Promise.all([fxRes.json(), trendRes.json(), newRes.json()]);

  const solUsd = fxJson.solana?.usd || 190;
  const solNgn = fxJson.solana?.ngn || solUsd * 1600;
  const usdNgn = fxJson["usd-coin"]?.ngn || (solNgn / solUsd);
  const solChange = fxJson.solana?.usd_24h_change || 0;

  const incMap = {};
  for (const inc of [...(trendJson.included || []), ...(newJson.included || [])]) {
    incMap[inc.id] = inc;
  }

  return {
    generated_at: new Date().toISOString(),
    source: `Live CoinGecko ${plan.toUpperCase()} On-Chain API`,
    market_fx: {
      sol_usd: Number(solUsd.toFixed(2)),
      sol_ngn: Math.round(solNgn),
      usd_ngn: Number(usdNgn.toFixed(2)),
      sol_24h_change_pct: Number(solChange.toFixed(2))
    },
    trending_pools: (trendJson.data || []).slice(0, 8).map((i) => normalizeGeckoPool(i, incMap)),
    new_pools: (newJson.data || []).slice(0, 8).map((i) => normalizeGeckoPool(i, incMap))
  };
}

module.exports = {
  loadBundledSnapshot,
  normalizeGeckoPool,
  fetchLiveCoinGeckoSnapshot
};
