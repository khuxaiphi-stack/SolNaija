const assert = require("assert");
const pkgMain = require("../src/report-generator");
const {
  loadBundledSnapshot,
  normalizeGeckoPool,
  analyzePool,
  summarizeMarket,
  estimateExitImpact,
  buildAllReports,
  buildSinglePoolAlert
} = pkgMain;

// 1. Test real Dec 11 snapshot analytics
const snapshot = loadBundledSnapshot();
const summary = summarizeMarket(snapshot, Date.parse("2026-12-11T15:40:00Z"));

assert.strictEqual(summary.highlights.total_pools_scanned, 9, "Expected 9 total pools in snapshot");
assert.ok(summary.highlights.high_risk_count >= 4, `Expected >=4 HIGH_RISK pools, got ${summary.highlights.high_risk_count}`);
assert.strictEqual(summary.highlights.top_gainer.symbol, "MOONCAT");
assert.strictEqual(summary.highlights.top_liquid.symbol, "Punch");

// 2. Test NGN FX conversion & constant-product impact math
const punch = summary.trending[0];
assert.ok(punch.price_ngn > 4 && punch.price_ngn < 6, `Expected Punch NGN price around 5.10, got ${punch.price_ngn}`);
assert.ok(punch.est_impact_1k_pct < 1, `Expected <1% impact on $404k Punch pool, got ${punch.est_impact_1k_pct}`);

const impactThin = estimateExitImpact(2000, 1000);
assert.strictEqual(impactThin.impactPct, 50, "Expected 50% impact selling $1,000 into $1,000 half-reserve");

// 3. Test deterministic multilingual threads & strict 280-char X limit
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

// 5. Verify single-pool alerts & empty-pool defensive guard
const alertHa = buildSinglePoolAlert(summary.highlights.highest_risk, "ha");
assert.ok(alertHa.length > 40 && alertHa.length <= 280);
const emptySummary = summarizeMarket({ market_fx: snapshot.market_fx, trending_pools: [], new_pools: [] });
const emptyReports = buildAllReports(emptySummary);
assert.strictEqual(emptyReports.ha.thread.length, 1);

// 6. Verify CoinGecko / GeckoTerminal On-Chain API normalization
const mockItem = {
  id: "solana_testpool",
  attributes: {
    name: "TEST / SOL",
    address: "TestAddr111",
    base_token_price_usd: "0.05",
    price_change_percentage: { h1: "5.2", h6: "12.0", h24: "42.5" },
    volume_usd: { h24: "120000" },
    reserve_in_usd: "45000",
    fdv_usd: "500000",
    transactions: { h24: { buys: 300, sells: 100, unique_traders: 140 } },
    pool_created_at: "2026-12-11T12:00:00Z"
  },
  relationships: {
    dex: { data: { id: "raydium" } },
    base_token: { data: { id: "solana_TestMint111" } }
  }
};
const normalized = normalizeGeckoPool(mockItem, { raydium: { attributes: { name: "Raydium AMM" } } });
const analyzed = analyzePool(normalized, 1368.47, Date.parse("2026-12-11T15:00:00Z"));
assert.strictEqual(analyzed.dex, "Raydium AMM");
assert.strictEqual(analyzed.base_token_address, "TestMint111");
assert.strictEqual(analyzed.buy_pressure_pct, 75);

// 7. Verify v2 normalizers: trillion NGN formatting, token security, trades, narratives
const engine = require("../src/engine");
assert.strictEqual(engine.formatNgn(1062750000000), "₦1.06T", "Expected trillion NGN formatting");
const sec = engine.normalizeTokenSecurity(
  { data: { attributes: { gt_score: 84.2, gt_verified: true, gt_score_details: { pool: 77, transaction: 100, creation: 100, info: 100, holders: 94 }, holders: { count: 32895, distribution_percentage: { top_10: "16.4", "11_20": "6.9", "21_40": "9.8", rest: "66.8" } } } } },
  { data: { attributes: { holders: [{ rank: 1, address: "A6KHMiFzn9AM7VKBtVP4fZNY9bCo2jP63R9dphaW1vrq", label: "LP", percentage: "6.44", value: "207800" }] } } },
  1368.47
);
assert.strictEqual(sec.gt_score, 84);
assert.strictEqual(sec.gt_verified, true);
assert.strictEqual(sec.distribution.top_10, 16.4);
assert.strictEqual(sec.top_holders.length, 1);

const trades = engine.normalizePoolTrades({ data: [{ attributes: { kind: "buy", volume_in_usd: "1250", price_to_in_usd: "0.004", tx_from_address: "FHpc12345678907wCT", block_timestamp: new Date().toISOString() } }] }, 1368.47);
assert.strictEqual(trades.length, 1);
assert.strictEqual(trades[0].kind, "buy");

const narr = engine.normalizeSolanaNarratives([{ id: "solana-meme-coins", market_cap_change_24h: 4.56, market_cap: 9000000000 }]);
assert.strictEqual(narr.length, 1);
assert.strictEqual(narr[0].change_24h, 4.6);

console.log("ALL SOLNAIJA V2 ENGINE, SECURITY, TRADES, NARRATIVES & MULTILINGUAL TESTS PASSED!");
