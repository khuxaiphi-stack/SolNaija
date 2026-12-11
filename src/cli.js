#!/usr/bin/env node
/**
 * Solana Naija Pulse — Automated CLI Daily Brief Generator
 * Usage:
 *   node src/cli.js --snapshot       (offline captured Dec 11 snapshot)
 *   node src/cli.js                  (live CoinGecko Pro key from .env, or live public CoinGecko + GeckoTerminal API)
 */
const fs = require("fs");
const path = require("path");
const { fetchLiveCoinGeckoSnapshot, loadBundledSnapshot } = require("./coingecko-client");
const { summarizeMarket, buildAllReports } = require("./engine");

function loadDotEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadDotEnv();
  const forceSnapshot = process.argv.includes("--snapshot");
  const apiKey = forceSnapshot ? "" : (process.env.COINGECKO_API_KEY || "");
  const plan = process.env.COINGECKO_PLAN || "pro";

  let snapshot;
  if (forceSnapshot) {
    snapshot = loadBundledSnapshot();
  } else {
    try {
      snapshot = await fetchLiveCoinGeckoSnapshot({ apiKey, plan, allowPublicLive: true });
    } catch (err) {
      console.warn(`Live API unavailable (${err.message}); falling back to captured snapshot.`);
      snapshot = loadBundledSnapshot();
    }
  }

  const summary = summarizeMarket(snapshot);
  const reports = buildAllReports(summary);

  const outDir = path.join(__dirname, "..", "reports");
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(
    path.join(outDir, "latest_brief.json"),
    JSON.stringify({ summary, reports }, null, 2)
  );

  const md = [
    `# Solana Naija Pulse — Automated Multilingual Brief`,
    ``,
    `- **Generated:** ${summary.generated_at}`,
    `- **Source:** ${summary.source}`,
    `- **SOL Price:** $${summary.market_fx.sol_usd} (₦${summary.market_fx.sol_ngn.toLocaleString("en-US")})`,
    `- **USD/NGN FX:** ₦${summary.market_fx.usd_ngn}`,
    `- **Pools Scanned:** ${summary.highlights.total_pools_scanned} (${summary.highlights.high_risk_count} flagged HIGH_RISK)`,
    ``,
    ...Object.values(reports).flatMap((r) => [
      `## ${r.language}`,
      ``,
      ...r.thread.map((post) => `> ${post.replace(/\n/g, "\n> ")}\n`)
    ])
  ].join("\n");

  fs.writeFileSync(path.join(outDir, "latest_threads.md"), md);
  console.log(`Generated reports/latest_brief.json and reports/latest_threads.md (${summary.source})`);
}

main().catch((err) => {
  console.error("Failed to generate report:", err.message);
  process.exit(1);
});
