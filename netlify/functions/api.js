/**
 * SolNaija — Netlify Serverless CoinGecko Pro API Proxy
 * Keeps COINGECKO_API_KEY strictly server-side in Netlify Environment Variables.
 */
const {
  normalizeGeckoPool,
  summarizeMarket,
  buildAllReports,
  analyzePool,
  normalizeTokenSecurity,
  normalizePoolTrades,
  normalizeSolanaNarratives
} = require("../../src/engine");

const SOL_USDC_POOL = "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE";
const memCache = new Map();

function getCached(key, ttlMs) {
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.val;
  return null;
}
function setCached(key, val) {
  memCache.set(key, { ts: Date.now(), val });
}

function getUpstreamConfig() {
  const apiKey = process.env.COINGECKO_API_KEY || "";
  const plan = (process.env.COINGECKO_PLAN || "pro").toLowerCase();
  const usePro = Boolean(apiKey && plan === "pro");
  return {
    apiKey,
    usePro,
    cgBase: usePro ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3",
    onchainBase: usePro ? "https://pro-api.coingecko.com/api/v3/onchain" : "https://api.geckoterminal.com/api/v2",
    headers: usePro
      ? { "x-cg-pro-api-key": apiKey, accept: "application/json" }
      : apiKey && plan === "demo"
      ? { "x-cg-demo-api-key": apiKey, accept: "application/json" }
      : { accept: "application/json" }
  };
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=10"
    },
    body: JSON.stringify(body)
  };
}

async function fetchJson(url, headers) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
  return res.json();
}

exports.handler = async (event) => {
  const rawPath = (event.path || "").replace(/^\/\.netlify\/functions\/api/, "").replace(/^\/api/, "");
  const route = rawPath.replace(/^\/+/, "").split("?")[0];
  const qs = event.queryStringParameters || {};
  const cfg = getUpstreamConfig();

  try {
    if (route === "health") {
      return jsonResponse(200, {
        ok: true,
        service: "solnaija-netlify",
        apiKeyConfigured: Boolean(cfg.apiKey),
        proEnabled: cfg.usePro
      });
    }

    if (route === "pulse") {
      const page = Math.max(1, Math.min(10, Number(qs.page || 1)));
      const force = qs.refresh === "1";
      const cacheKey = `pulse_${page}`;
      if (!force) {
        const hit = getCached(cacheKey, cfg.usePro ? 12000 : 30000);
        if (hit) return jsonResponse(200, hit);
      }

      const [fxS, trendS, newS] = await Promise.allSettled([
        fetchJson(`${cfg.cgBase}/simple/price?ids=solana,usd-coin&vs_currencies=usd,ngn&include_24hr_change=true`, cfg.usePro ? cfg.headers : { accept: "application/json" }),
        fetchJson(`${cfg.onchainBase}/networks/solana/trending_pools?include=dex,base_token&page=${page}`, cfg.headers),
        fetchJson(`${cfg.onchainBase}/networks/solana/new_pools?include=dex,base_token&page=${page}`, cfg.headers)
      ]);

      if (trendS.status !== "fulfilled" && newS.status !== "fulfilled") {
        return jsonResponse(502, { error: "Upstream Solana pool feeds unavailable" });
      }

      const trendJson = trendS.status === "fulfilled" ? trendS.value : { data: [], included: [] };
      const newJson = newS.status === "fulfilled" ? newS.value : { data: [], included: [] };
      const fxJson = fxS.status === "fulfilled" ? fxS.value : null;

      const incMap = {};
      for (const inc of [...(trendJson.included || []), ...(newJson.included || [])]) incMap[inc.id] = inc;

      const quoteSol = parseFloat(trendJson.data?.[0]?.attributes?.quote_token_price_usd || "0");
      const solUsd = fxJson?.solana?.usd || (quoteSol > 5 && quoteSol < 1000 ? quoteSol : 56.38);
      const usdNgn = fxJson?.["usd-coin"]?.ngn || 1368.47;
      const solNgn = fxJson?.solana?.ngn || Math.round(solUsd * usdNgn);
      const solChange = fxJson?.solana?.usd_24h_change ?? 0;

      const snap = {
        generated_at: new Date().toISOString(),
        source: cfg.usePro ? "Live · Pro Proxy" : "Live · CoinGecko",
        market_fx: {
          sol_usd: Number(solUsd.toFixed(2)),
          sol_ngn: Math.round(solNgn),
          usd_ngn: Number(usdNgn.toFixed(2)),
          sol_24h_change_pct: Number(solChange.toFixed(2))
        },
        trending_pools: (trendJson.data || []).slice(0, 10).map((i) => normalizeGeckoPool(i, incMap)),
        new_pools: (newJson.data || []).slice(0, 10).map((i) => normalizeGeckoPool(i, incMap))
      };

      const summary = summarizeMarket(snap);
      const reports = buildAllReports(summary);
      const payload = { summary, reports, apiKeyConfigured: Boolean(cfg.apiKey), proEnabled: cfg.usePro, page };
      setCached(cacheKey, payload);
      return jsonResponse(200, payload);
    }

    if (route === "sol-candles" || route === "pool-candles") {
      const addr = route === "sol-candles" ? SOL_USDC_POOL : (qs.address || "").trim();
      const tf = (qs.tf || (route === "sol-candles" ? "1m" : "15m")).toLowerCase();
      if (!addr) return jsonResponse(400, { error: "Missing address" });
      const ck = `ohlcv_${addr}_${tf}`;
      const hit = getCached(ck, 45000);
      if (hit) return jsonResponse(200, hit);

      let ep = `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/minute?aggregate=1&limit=36`;
      if (tf === "15m") ep = `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/minute?aggregate=15&limit=36`;
      else if (tf === "1h") ep = `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/hour?aggregate=1&limit=36`;
      else if (tf === "2h") ep = `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/hour?aggregate=1&limit=72`;
      else if (tf === "4h") ep = `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/hour?aggregate=4&limit=36`;
      else if (tf === "1d") ep = `networks/solana/pools/${encodeURIComponent(addr)}/ohlcv/day?aggregate=1&limit=36`;

      const j = await fetchJson(`${cfg.onchainBase}/${ep}`, cfg.headers);
      let list = (j?.data?.attributes?.ohlcv_list || []).slice().reverse();
      if (tf === "2h" && list.length >= 2) {
        const merged = [];
        for (let i = 0; i < list.length; i += 2) {
          const a = list[i], b = list[i + 1] || a;
          merged.push([a[0], a[1], Math.max(a[2], b[2]), Math.min(a[3], b[3]), b[4], (a[5] || 0) + (b[5] || 0)]);
        }
        list = merged;
      }
      const out = { address: addr, tf, candles: list.map(([ts, o, h, l, c, v]) => ({ ts, o, h, l, c, v })) };
      setCached(ck, out);
      return jsonResponse(200, out);
    }

    if (route === "token-security") {
      const mint = (qs.mint || "").trim();
      const usdNgn = Number(qs.fx || 1368.47);
      if (!mint) return jsonResponse(400, { error: "Missing mint" });
      const ck = `sec_${mint}`;
      const hit = getCached(ck, 60000);
      if (hit) return jsonResponse(200, hit);

      const reqs = [
        fetch(`${cfg.onchainBase}/networks/solana/tokens/${encodeURIComponent(mint)}/info`, { headers: cfg.headers }).then((r) => (r.ok ? r.json() : null))
      ];
      if (cfg.usePro) {
        reqs.push(
          fetch(`${cfg.onchainBase}/networks/solana/tokens/${encodeURIComponent(mint)}/top_holders?holders=10`, { headers: cfg.headers }).then((r) => (r.ok ? r.json() : null))
        );
      }
      const [infoJson, holdersJson] = await Promise.all(reqs);
      const out = normalizeTokenSecurity(infoJson, holdersJson || null, usdNgn);
      setCached(ck, out);
      return jsonResponse(200, out);
    }

    if (route === "pool-trades") {
      const addr = (qs.address || "").trim();
      const usdNgn = Number(qs.fx || 1368.47);
      if (!addr) return jsonResponse(400, { error: "Missing address" });
      const ck = `trades_${addr}`;
      const hit = getCached(ck, 15000);
      if (hit) return jsonResponse(200, hit);
      const j = await fetchJson(`${cfg.onchainBase}/networks/solana/pools/${encodeURIComponent(addr)}/trades`, cfg.headers);
      const out = { trades: normalizePoolTrades(j, usdNgn) };
      setCached(ck, out);
      return jsonResponse(200, out);
    }

    if (route === "narratives") {
      const hit = getCached("narratives", 180000);
      if (hit) return jsonResponse(200, hit);
      const j = await fetchJson(`${cfg.cgBase}/coins/categories?order=market_cap_desc`, cfg.usePro ? cfg.headers : { accept: "application/json" });
      const out = { narratives: normalizeSolanaNarratives(j) };
      setCached("narratives", out);
      return jsonResponse(200, out);
    }

    if (route === "lookup") {
      const q = (qs.q || "").trim();
      const usdNgn = Number(qs.fx || 1368.47);
      if (!q) return jsonResponse(400, { error: "Missing query" });
      const isAddr = /^[1-9A-HJ-NP-Za-km-z]{32,48}$/.test(q);
      let raw = [], incMap = {};
      if (isAddr) {
        let r = await fetch(`${cfg.onchainBase}/networks/solana/pools/${q}?include=dex,base_token`, { headers: cfg.headers });
        if (r.ok) {
          const j = await r.json();
          incMap = Object.fromEntries((j.included || []).map((i) => [i.id, i]));
          if (j.data) raw = [j.data];
        } else {
          r = await fetch(`${cfg.onchainBase}/networks/solana/tokens/${q}/pools?include=dex,base_token&page=1`, { headers: cfg.headers });
          if (r.ok) {
            const j = await r.json();
            incMap = Object.fromEntries((j.included || []).map((i) => [i.id, i]));
            raw = (j.data || []).slice(0, 6);
          }
        }
      } else {
        const r = await fetch(`${cfg.onchainBase}/search/pools?query=${encodeURIComponent(q)}&network=solana&include=dex,base_token`, { headers: cfg.headers });
        if (r.ok) {
          const j = await r.json();
          incMap = Object.fromEntries((j.included || []).map((i) => [i.id, i]));
          raw = (j.data || []).slice(0, 6);
        }
      }
      const pools = raw.map((item) => analyzePool(normalizeGeckoPool(item, incMap), usdNgn, Date.now(), "lookup"));
      return jsonResponse(200, { query: q, count: pools.length, pools });
    }

    return jsonResponse(404, { error: "Unknown API route" });
  } catch (err) {
    return jsonResponse(500, { error: err.message });
  }
};
