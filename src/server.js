#!/usr/bin/env node
/**
 * Solana Naija Pulse — Local Production HTTP Server & Secure CoinGecko API Proxy
 * Keeps COINGECKO_API_KEY strictly server-side in .env (never exposed to browser clients).
 * Usage: npm start  (serves http://localhost:3000)
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { fetchLiveCoinGeckoSnapshot, loadBundledSnapshot, lookupSolanaTokenOrPool } = require("./coingecko-client");
const { summarizeMarket, buildAllReports, analyzePool, buildSinglePoolAlert, normalizeTokenSecurity, normalizePoolTrades, normalizeSolanaNarratives } = require("./engine");

const ROOT_DIR = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 45000;

let cachedPulse = { timestamp: 0, payload: null };
const candleCache = {};
const SOL_USDC_POOL = "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE";

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const k = trimmed.slice(0, idx).trim();
    const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function serveStatic(res, relPath, contentType) {
  const full = path.join(ROOT_DIR, relPath);
  if (!fs.existsSync(full)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": contentType });
  fs.createReadStream(full).pipe(res);
}

async function getPulsePayload(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedPulse.payload && now - cachedPulse.timestamp < CACHE_TTL_MS) {
    return cachedPulse.payload;
  }

  const apiKey = process.env.COINGECKO_API_KEY || "";
  const plan = process.env.COINGECKO_PLAN || "pro";
  let snapshot;
  try {
    snapshot = await fetchLiveCoinGeckoSnapshot({ apiKey, plan, allowPublicLive: true });
  } catch (err) {
    snapshot = loadBundledSnapshot();
    snapshot.source = `Fallback Snapshot (${err.message})`;
  }

  const summary = summarizeMarket(snapshot);
  const reports = buildAllReports(summary);
  const payload = { summary, reports, apiKeyConfigured: Boolean(apiKey) };
  cachedPulse = { timestamp: now, payload };
  return payload;
}

loadDotEnv();

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = urlObj.pathname;

  try {
    if (pathname === "/" || pathname === "/index.html") {
      return serveStatic(res, "index.html", "text/html; charset=utf-8");
    }
    if (pathname === "/src/engine.js" || pathname === "/src/chart.js" || pathname === "/src/share-card.js" || pathname === "/src/diagnostics.js") {
      return serveStatic(res, pathname.slice(1), "application/javascript; charset=utf-8");
    }
    if (pathname === "/data/solana_snapshot.json") {
      return serveStatic(res, "data/solana_snapshot.json", "application/json; charset=utf-8");
    }
    if (pathname === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "solnaija",
        apiKeyConfigured: Boolean(process.env.COINGECKO_API_KEY),
        plan: process.env.COINGECKO_PLAN || "pro"
      });
    }
    if (pathname === "/api/pulse") {
      const refresh = urlObj.searchParams.get("refresh") === "1";
      const data = await getPulsePayload(refresh);
      return sendJson(res, 200, data);
    }
    if (pathname === "/api/brief") {
      const lang = urlObj.searchParams.get("lang") || "ha";
      const data = await getPulsePayload(false);
      const selected = data.reports[lang] || data.reports.ha;
      return sendJson(res, 200, {
        generated_at: data.summary.generated_at,
        source: data.summary.source,
        language: selected.language,
        thread: selected.thread
      });
    }
    if (pathname === "/api/sol-candles") {
      const tf = ["1m", "2h", "4h", "1d"].includes(urlObj.searchParams.get("tf")) ? urlObj.searchParams.get("tf") : "1m";
      const now = Date.now();
      if (candleCache[tf] && now - candleCache[tf].ts < 60000) {
        return sendJson(res, 200, { tf, candles: candleCache[tf].candles });
      }
      const apiKey = process.env.COINGECKO_API_KEY || "";
      const usePro = Boolean(apiKey && (process.env.COINGECKO_PLAN || "pro") === "pro");
      const base = usePro ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2";
      const headers = usePro ? { "x-cg-pro-api-key": apiKey, accept: "application/json" } : { accept: "application/json" };
      let ep = `networks/solana/pools/${SOL_USDC_POOL}/ohlcv/minute?aggregate=1&limit=36`;
      if (tf === "2h") ep = `networks/solana/pools/${SOL_USDC_POOL}/ohlcv/hour?aggregate=1&limit=72`;
      else if (tf === "4h") ep = `networks/solana/pools/${SOL_USDC_POOL}/ohlcv/hour?aggregate=4&limit=36`;
      else if (tf === "1d") ep = `networks/solana/pools/${SOL_USDC_POOL}/ohlcv/day?aggregate=1&limit=36`;
      const r = await fetch(`${base}/${ep}`, { headers });
      if (!r.ok) return sendJson(res, r.status, { error: `Upstream HTTP ${r.status}` });
      const j = await r.json();
      let list = (j?.data?.attributes?.ohlcv_list || []).slice().reverse();
      if (tf === "2h" && list.length >= 2) {
        const merged = [];
        for (let i = 0; i < list.length; i += 2) {
          const a = list[i], b = list[i + 1] || a;
          merged.push([a[0], a[1], Math.max(a[2], b[2]), Math.min(a[3], b[3]), b[4], (a[5] || 0) + (b[5] || 0)]);
        }
        list = merged;
      }
      const candles = list.map(([ts, o, h, l, c, v]) => ({ ts, o, h, l, c, v }));
      candleCache[tf] = { ts: now, candles };
      return sendJson(res, 200, { tf, candles });
    }
    if (pathname === "/api/pool-candles") {
      const addr = (urlObj.searchParams.get("address") || "").trim();
      const tf = ["15m", "1h", "4h"].includes(urlObj.searchParams.get("tf")) ? urlObj.searchParams.get("tf") : "15m";
      if (!addr) return sendJson(res, 400, { error: "Missing address" });
      const apiKey = process.env.COINGECKO_API_KEY || "";
      const usePro = Boolean(apiKey && (process.env.COINGECKO_PLAN || "pro") === "pro");
      const base = usePro ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2";
      const headers = usePro ? { "x-cg-pro-api-key": apiKey, accept: "application/json" } : { accept: "application/json" };
      const ep = tf === "15m"
        ? `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/minute?aggregate=15&limit=36`
        : tf === "1h"
        ? `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/hour?aggregate=1&limit=36`
        : `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/hour?aggregate=4&limit=36`;
      const r = await fetch(`${base}/${ep}`, { headers });
      if (!r.ok) return sendJson(res, r.status, { error: `Upstream HTTP ${r.status}` });
      const j = await r.json();
      const candles = (j?.data?.attributes?.ohlcv_list || []).slice().reverse().map(([ts, o, h, l, c, v]) => ({ ts, o, h, l, c, v }));
      return sendJson(res, 200, { address: addr, tf, candles });
    }
    if (pathname === "/api/token-security") {
      const mint = (urlObj.searchParams.get("mint") || "").trim();
      if (!mint) return sendJson(res, 400, { error: "Missing mint" });
      const pulse = await getPulsePayload(false);
      const usdNgn = pulse.summary.market_fx.usd_ngn || 1368.47;
      const apiKey = process.env.COINGECKO_API_KEY || "";
      const usePro = Boolean(apiKey && (process.env.COINGECKO_PLAN || "pro") === "pro");
      const base = usePro ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2";
      const headers = usePro ? { "x-cg-pro-api-key": apiKey, accept: "application/json" } : { accept: "application/json" };
      const reqs = [fetch(`${base}/networks/solana/tokens/${encodeURIComponent(mint)}/info`, { headers }).then((r) => (r.ok ? r.json() : null))];
      if (usePro) {
        reqs.push(fetch(`${base}/networks/solana/tokens/${encodeURIComponent(mint)}/top_holders?holders=10`, { headers }).then((r) => (r.ok ? r.json() : null)));
      }
      const [infoJson, holdersJson] = await Promise.all(reqs);
      return sendJson(res, 200, normalizeTokenSecurity(infoJson, holdersJson || null, usdNgn));
    }
    if (pathname === "/api/pool-trades") {
      const addr = (urlObj.searchParams.get("address") || "").trim();
      if (!addr) return sendJson(res, 400, { error: "Missing address" });
      const pulse = await getPulsePayload(false);
      const usdNgn = pulse.summary.market_fx.usd_ngn || 1368.47;
      const apiKey = process.env.COINGECKO_API_KEY || "";
      const usePro = Boolean(apiKey && (process.env.COINGECKO_PLAN || "pro") === "pro");
      const base = usePro ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2";
      const headers = usePro ? { "x-cg-pro-api-key": apiKey, accept: "application/json" } : { accept: "application/json" };
      const r = await fetch(`${base}/networks/solana/pools/${encodeURIComponent(addr)}/trades`, { headers });
      if (!r.ok) return sendJson(res, r.status, { error: `Upstream HTTP ${r.status}` });
      return sendJson(res, 200, { trades: normalizePoolTrades(await r.json(), usdNgn) });
    }
    if (pathname === "/api/narratives") {
      const apiKey = process.env.COINGECKO_API_KEY || "";
      const usePro = Boolean(apiKey && (process.env.COINGECKO_PLAN || "pro") === "pro");
      const url = usePro ? "https://pro-api.coingecko.com/api/v3/coins/categories?order=market_cap_desc" : "https://api.coingecko.com/api/v3/coins/categories?order=market_cap_desc";
      const headers = usePro ? { "x-cg-pro-api-key": apiKey, accept: "application/json" } : { accept: "application/json" };
      const r = await fetch(url, { headers });
      if (!r.ok) return sendJson(res, r.status, { narratives: [] });
      return sendJson(res, 200, { narratives: normalizeSolanaNarratives(await r.json()) });
    }
    if (pathname === "/api/lookup") {
      const q = urlObj.searchParams.get("q") || "";
      const pulse = await getPulsePayload(false);
      const usdNgn = pulse.summary.market_fx.usd_ngn || 1368.47;
      const rawPools = await lookupSolanaTokenOrPool(q, {
        apiKey: process.env.COINGECKO_API_KEY || "",
        plan: process.env.COINGECKO_PLAN || "pro"
      });
      const analyzed = rawPools.map((p) => {
        const a = analyzePool(p, usdNgn, Date.now(), "lookup");
        return {
          ...a,
          alerts: {
            ha: buildSinglePoolAlert(a, "ha"),
            pcm: buildSinglePoolAlert(a, "pcm"),
            en: buildSinglePoolAlert(a, "en")
          }
        };
      });
      return sendJson(res, 200, { query: q, count: analyzed.length, pools: analyzed });
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not Found");
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`SolNaija running on http://localhost:${PORT}`);
    console.log(`CoinGecko server key configured: ${Boolean(process.env.COINGECKO_API_KEY)}`);
  });
}

module.exports = { server, getPulsePayload };
