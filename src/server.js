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
const { summarizeMarket, buildAllReports, analyzePool, buildSinglePoolAlert } = require("./engine");

const ROOT_DIR = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 45000;

let cachedPulse = { timestamp: 0, payload: null };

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
    if (pathname === "/src/engine.js") {
      return serveStatic(res, "src/engine.js", "application/javascript; charset=utf-8");
    }
    if (pathname === "/data/solana_snapshot.json") {
      return serveStatic(res, "data/solana_snapshot.json", "application/json; charset=utf-8");
    }
    if (pathname === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "solana-naija-pulse",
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
    console.log(`Solana Naija Pulse running on http://localhost:${PORT}`);
    console.log(`CoinGecko server key configured: ${Boolean(process.env.COINGECKO_API_KEY)}`);
  });
}

module.exports = { server, getPulsePayload };
