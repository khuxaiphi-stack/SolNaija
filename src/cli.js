#!/usr/bin/env node
/**
 * Solana Naija Pulse — Automated CLI Daily Brief Generator
 * Usage:
 *   node src/cli.js --snapshot       (runs offline on bundled CoinGecko schema snapshot)
 *   node src/cli.js                  (uses COINGECKO_API_KEY from .env if set, else falls back to snapshot)
 */
const fs = require("fs");
const path = require("path");
const { fetchLiveCoinGeckoSnapshot, loadBundledSnapshot } = require("./coingecko-client");
const { summarizeMarket } = require("./analytics");
const { buildAllReports } = require("./templates");

function loadDotEnv() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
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

  const snapshot = apiKey
    ? await fetchLiveCoinGeckoSnapshot({ apiKey, plan })
    : loadBundledSnapshot();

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
    `- **SOL Price:** $${summary.market_fx.sol_usd} (₦${summary.market_fx.sol_ngn.toLocaleString("en-NG")})`,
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
