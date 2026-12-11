const assert = require("assert");
const { loadBundledSnapshot, normalizeGeckoPool } = require("../src/coingecko-client");
const { analyzePool, summarizeMarket } = require("../src/analytics");
const { buildAllReports } = require("../src/templates");

// 1. Test bundled snapshot analytics
const snapshot = loadBundledSnapshot();
const summary = summarizeMarket(snapshot, Date.parse("2026-12-11T15:00:00Z"));

assert.strictEqual(summary.highlights.total_pools_scanned, 9, "Expected 9 total pools in snapshot");
assert.ok(summary.highlights.high_risk_count >= 2, "Expected at least 2 HIGH_RISK pools flagged");
assert.strictEqual(summary.highlights.top_gainer.symbol, "NAIJASOL");
assert.strictEqual(summary.highlights.top_liquid.symbol, "JUP");
assert.strictEqual(summary.highlights.highest_risk.symbol, "MOONX99");
assert.strictEqual(summary.highlights.highest_risk.verdict, "HIGH_RISK");
assert.strictEqual(summary.highlights.top_liquid.verdict, "HEALTHY");

// 2. Test NGN FX conversion & constant-product impact math
const jup = summary.trending[0];
assert.ok(jup.price_ngn > 1800 && jup.price_ngn < 2000, `Expected JUP NGN price around 1888, got ${jup.price_ngn}`);
assert.ok(jup.est_impact_1k_pct < 0.1, `Expected negligible $1k impact on deep JUP pool, got ${jup.est_impact_1k_pct}`);
assert.ok(summary.highlights.highest_risk.est_impact_1k_pct > 10, "Expected >10% est. $1k sell impact on thin MOONX99 pool");

// 3. Test deterministic multilingual threads & 280-char X limit
const reports = buildAllReports(summary);
for (const lang of ["ha", "pcm", "en"]) {
  assert.strictEqual(reports[lang].thread.length, 5, `Expected 5 posts for ${lang}`);
  reports[lang].thread.forEach((post, idx) => {
    assert.ok(post.length <= 280, `${lang} post ${idx + 1} exceeded 280 chars (${post.length})`);
    assert.ok(!/undefined|NaN/.test(post), `${lang} post ${idx + 1} contained undefined/NaN`);
  });
}

// 4. Verify Hausa Boko hooked consonants (ɓ/ɗ/ƙ) preserved
const haJoined = reports.ha.thread.join(" ");
assert.ok(/[ɗƙ]/.test(haJoined), "Expected standard Hausa Boko hooked consonants (ɗ, ƙ) in Hausa report");

// 5. Verify CoinGecko On-Chain API response normalization
const mockGeckoItem = {
  id: "solana_testpool",
  attributes: {
    name: "TEST / SOL",
    address: "TestAddr111",
    base_token_price_usd: "0.05",
    price_change_percentage: { h24: "42.5" },
    volume_usd: { h24: "120000" },
    reserve_in_usd: "45000",
    fdv_usd: "500000",
    transactions: { h24: { buys: 300, sells: 100 } },
    pool_created_at: "2026-12-11T12:00:00Z"
  },
  relationships: { dex: { data: { id: "raydium" } } }
};
const normalized = normalizeGeckoPool(mockGeckoItem, { raydium: { attributes: { name: "Raydium AMM" } } });
const analyzed = analyzePool(normalized, 1600, Date.parse("2026-12-11T15:00:00Z"));
assert.strictEqual(analyzed.dex, "Raydium AMM");
assert.strictEqual(analyzed.buy_pressure_pct, 75);
assert.strictEqual(analyzed.verdict, "WATCH");

console.log("ALL SOLANA NAIJA PULSE ANALYTICS, COINGECKO NORMALIZER & MULTILINGUAL THREAD TESTS PASSED!");
