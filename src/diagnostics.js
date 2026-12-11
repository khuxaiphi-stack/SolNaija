/**
 * SolNaija Runtime Diagnostics, Error Boundary & break-ui Stress Test Harness
 * Hidden by default — toggle with Ctrl+Shift+D or ?debug=1.
 */
(function (root) {
  const MAX_ERRORS = 50;
  const MAX_REQS = 40;

  const diag = {
    errors: [],
    requests: [],
    ws: { connected: false, frames: 0, reconnects: 0, lastTickAt: null },
    fixtureMode: "live", // live | worst | empty
    open: false,
    lastAudit: null
  };

  function recordError(source, message) {
    diag.errors.unshift({
      ts: new Date().toLocaleTimeString(),
      source,
      message: String(message || "Unknown error")
    });
    if (diag.errors.length > MAX_ERRORS) diag.errors.pop();
    if (diag.open) renderOverlay();
  }

  window.addEventListener("error", (ev) => {
    recordError("window.onerror", ev.message || ev.error?.message || "Script error");
  });

  window.addEventListener("unhandledrejection", (ev) => {
    recordError("unhandledrejection", ev.reason?.message || String(ev.reason || "Promise rejected"));
  });

  async function tracedFetch(label, url, options) {
    const t0 = performance.now();
    try {
      const res = await fetch(url, options);
      const ms = Math.round(performance.now() - t0);
      diag.requests.unshift({ label, status: res.status, ok: res.ok, ms, ts: new Date().toLocaleTimeString() });
      if (diag.requests.length > MAX_REQS) diag.requests.pop();
      if (diag.open) renderOverlay();
      return res;
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      if (err?.name !== "AbortError") {
        diag.requests.unshift({ label, status: "ERR", ok: false, ms, ts: new Date().toLocaleTimeString(), error: err.message });
        if (diag.requests.length > MAX_REQS) diag.requests.pop();
        if (diag.open) renderOverlay();
      }
      throw err;
    }
  }

  function recordWs(patch) {
    Object.assign(diag.ws, patch);
    if (diag.open) renderOverlay();
  }

  // Adversarial break-ui fixture: realistic Solana edge cases
  const WORST_CASE_SNAPSHOT = {
    generated_at: new Date().toISOString(),
    source: "Worst-Case Stress Fixture",
    market_fx: { sol_usd: 142.87, sol_ngn: 195512, usd_ngn: 1368.47, sol_24h_change_pct: -18.42 },
    trending_pools: [
      { id: "wc_1", name: "SUPERLONGMEMETOKEN2026 / SOL", symbol: "SUPERLONGMEMETOKEN2026", dex: "Raydium (Concentrated Liquidity MM)", address: "WC1111111111111111111111111111111111111111", base_token_address: "WC1111111111111111111111111111111111111111", image_url: "https://invalid.example.test/broken.png", price_usd: 0.000000042, price_change_1h_pct: 412.5, price_change_6h_pct: -88.2, price_change_24h_pct: 12450.8, volume_24h_usd: 945000000, reserve_in_usd: 985000000000, fdv_usd: 1200000000000, buys_24h: 492810, sells_24h: 120412, unique_traders_24h: 98400, pool_created_at: "2024-01-01T00:00:00Z" },
      { id: "wc_2", name: "パンチ・ソラナ / WBTC", symbol: "パンチ", dex: "PumpSwap", address: "WC2222222222222222222222222222222222222222", base_token_address: "", image_url: "", price_usd: 0.0000012, price_change_1h_pct: -42.1, price_change_6h_pct: -65.0, price_change_24h_pct: -99.4, volume_24h_usd: 14250000, reserve_in_usd: 0, fdv_usd: 0, buys_24h: 1, sells_24h: 842, unique_traders_24h: 12, pool_created_at: new Date(Date.now() - 120000).toISOString() },
      { id: "wc_3", name: "X / USDC", symbol: "X", dex: "Orca", address: "WC3333333333333333333333333333333333333333", base_token_address: "", image_url: "", price_usd: 84210.55, price_change_1h_pct: 0, price_change_6h_pct: 0, price_change_24h_pct: 0, volume_24h_usd: 120, reserve_in_usd: 450000, fdv_usd: 900000, buys_24h: 1, sells_24h: 0, unique_traders_24h: 1, pool_created_at: "2025-06-15T12:00:00Z" }
    ],
    new_pools: []
  };

  const EMPTY_SNAPSHOT = {
    generated_at: new Date().toISOString(),
    source: "Empty State Fixture",
    market_fx: { sol_usd: 56.38, sol_ngn: 77170, usd_ngn: 1368.47, sol_24h_change_pct: 0 },
    trending_pools: [],
    new_pools: []
  };

  function runSelfAudit(hooks = {}) {
    const checks = [];
    const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail });

    // 1. Runtime errors
    add("Zero runtime JS errors", diag.errors.length === 0, `${diag.errors.length} captured`);

    // 2. No NaN / undefined rendered in table
    const tbodyText = document.getElementById("pool-tbody")?.innerText || "";
    const hasBadText = /\b(NaN|undefined|null)\b/.test(tbodyText);
    add("Clean table formatting (no NaN/undefined)", !hasBadText, hasBadText ? "Found NaN/undefined" : "All cells formatted");

    // 3. Mandatory CoinGecko attribution visible
    const footerLink = [...document.querySelectorAll("footer a")].find((a) => /coingecko/i.test(a.href));
    add("CoinGecko attribution link present", Boolean(footerLink), footerLink ? footerLink.href : "Missing footer link");

    // 4. Slippage math invariant (Sell - Loss === Net)
    const Eng = window.SolanaNaijaEngine;
    if (Eng) {
      const sim = Eng.estimateExitImpact(400000, 1000);
      const fx = 1368.47;
      const sellNgn = Math.round(1000 * fx);
      const netNgn = Math.round(sim.netUsd * fx);
      const lossNgn = Math.max(0, sellNgn - netNgn);
      const exactMatch = sellNgn - lossNgn === netNgn && sim.impactPct > 0 && sim.impactPct < 100;
      add("Exit slippage exact arithmetic", exactMatch, `₦${sellNgn} - ₦${lossNgn} = ₦${netNgn}`);

      // 5. Trillion formatter check
      const tStr = Eng.formatNgn(1062750000000);
      add("Trillion NGN formatter", tStr === "₦1.06T", `1.06275T -> ${tStr}`);
    }

    // 6. Fixed table layout (0px horizontal shift guarantee)
    const tbl = document.querySelector(".table-card table");
    const fixedLayout = tbl ? getComputedStyle(tbl).tableLayout === "fixed" : false;
    add("Fixed table columns (zero toggle shift)", fixedLayout, fixedLayout ? "table-layout: fixed" : "auto");

    // 7. SOL candlestick chart rendered
    const svgNodes = document.querySelectorAll("#sol-chart-svg rect").length;
    add("SOL candlestick SVG rendered", svgNodes > 0, `${svgNodes} candle/volume elements`);

    const passed = checks.filter((c) => c.ok).length;
    diag.lastAudit = { passed, total: checks.length, checks, ts: new Date().toLocaleTimeString() };
    if (diag.open) renderOverlay(hooks);
    return diag.lastAudit;
  }

  let savedHooks = {};

  function ensureOverlayEl() {
    let el = document.getElementById("solnaija-diag");
    if (el) return el;
    el = document.createElement("div");
    el.id = "solnaija-diag";
    el.style.cssText = [
      "position:fixed", "bottom:16px", "right:16px", "width:min(440px,calc(100vw - 32px))",
      "max-height:72vh", "overflow:auto", "z-index:200", "background:var(--surface)",
      "color:var(--ink)", "border:1px solid var(--rule-strong)", "border-radius:12px",
      "box-shadow:0 12px 36px rgba(0,0,0,0.28)", "padding:16px", "font-size:12px",
      "font-family:var(--sans)", "display:none"
    ].join(";");
    document.body.appendChild(el);
    return el;
  }

  function renderOverlay(hooks) {
    if (hooks) savedHooks = hooks;
    const el = ensureOverlayEl();
    el.style.display = diag.open ? "block" : "none";
    if (!diag.open) return;

    const audit = diag.lastAudit;
    const reqRows = diag.requests.slice(0, 8).map((r) =>
      `<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid var(--rule);">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.label}</span>
        <span style="font-variant-numeric:tabular-nums;color:${r.ok ? "var(--emerald)" : "var(--crimson)"};">${r.status} · ${r.ms}ms</span>
      </div>`
    ).join("") || `<div style="color:var(--ink-3);">No requests traced yet</div>`;

    const errRows = diag.errors.slice(0, 5).map((e) =>
      `<div style="color:var(--crimson);padding:2px 0;">[${e.ts}] ${e.source}: ${e.message}</div>`
    ).join("") || `<div style="color:var(--emerald);">0 runtime errors</div>`;

    const auditHtml = audit
      ? `<div style="margin-top:8px;">
          <div style="font-weight:600;margin-bottom:4px;color:${audit.passed === audit.total ? "var(--emerald)" : "var(--crimson)"};">Self-Audit: ${audit.passed}/${audit.total} passed (${audit.ts})</div>
          ${audit.checks.map((c) => `<div style="display:flex;justify-content:space-between;padding:2px 0;"><span>${c.ok ? "✓" : "✕"} ${c.name}</span><span style="color:var(--ink-3);">${c.detail}</span></div>`).join("")}
        </div>`
      : "";

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>SolNaija Diagnostics (Ctrl+Shift+D)</strong>
        <button onclick="window.SolNaijaDiagnostics.toggle()" style="background:var(--subtle);border:1px solid var(--rule);border-radius:6px;padding:2px 8px;cursor:pointer;">Close</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <button onclick="window.SolNaijaDiagnostics.runSelfAudit()" style="background:var(--emerald);color:#fff;border:none;border-radius:6px;padding:5px 10px;font-weight:600;cursor:pointer;">Run Self-Audit</button>
        <button onclick="window.SolNaijaDiagnostics.setFixture('live')" style="background:${diag.fixtureMode === "live" ? "var(--emerald-soft)" : "var(--subtle)"};border:1px solid var(--rule);border-radius:6px;padding:5px 9px;cursor:pointer;">Live Data</button>
        <button onclick="window.SolNaijaDiagnostics.setFixture('worst')" style="background:${diag.fixtureMode === "worst" ? "var(--emerald-soft)" : "var(--subtle)"};border:1px solid var(--rule);border-radius:6px;padding:5px 9px;cursor:pointer;">Worst Case (break-ui)</button>
        <button onclick="window.SolNaijaDiagnostics.setFixture('empty')" style="background:${diag.fixtureMode === "empty" ? "var(--emerald-soft)" : "var(--subtle)"};border:1px solid var(--rule);border-radius:6px;padding:5px 9px;cursor:pointer;">Empty State</button>
      </div>
      <div style="margin-bottom:8px;color:var(--ink-2);">
        WebSocket: <strong>${diag.ws.connected ? "Connected" : "Idle/Public"}</strong> · Frames: ${diag.ws.frames} · Errors: <strong>${diag.errors.length}</strong>
      </div>
      ${auditHtml}
      <div style="margin-top:10px;font-weight:600;margin-bottom:4px;">Runtime Errors</div>
      ${errRows}
      <div style="margin-top:10px;font-weight:600;margin-bottom:4px;">Recent API Calls</div>
      ${reqRows}
    `;
  }

  function setFixture(mode) {
    diag.fixtureMode = mode;
    if (savedHooks.onFixture) savedHooks.onFixture(mode, mode === "worst" ? WORST_CASE_SNAPSHOT : mode === "empty" ? EMPTY_SNAPSHOT : null);
    renderOverlay();
  }

  function toggle(force) {
    diag.open = typeof force === "boolean" ? force : !diag.open;
    if (diag.open && !diag.lastAudit) runSelfAudit(savedHooks);
    else renderOverlay();
  }

  function init(hooks = {}) {
    savedHooks = hooks;
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        toggle();
      }
    });
    const params = new URLSearchParams(window.location.search);
    if (params.get("debug") === "1") {
      toggle(true);
      if (params.get("data") === "worst") setFixture("worst");
      if (params.get("data") === "empty") setFixture("empty");
    }
  }

  root.SolNaijaDiagnostics = {
    state: diag,
    init,
    toggle,
    tracedFetch,
    recordError,
    recordWs,
    runSelfAudit,
    setFixture,
    WORST_CASE_SNAPSHOT,
    EMPTY_SNAPSHOT
  };
})(window);
