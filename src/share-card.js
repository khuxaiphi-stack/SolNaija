/**
 * SolNaija Share Card Generator — Zero-Dependency 1200x630 Retina PNG Exporter
 * Renders crisp, publication-grade market & pool audit graphics for X, WhatsApp, and Telegram.
 */
(function (root) {
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW, maxLines = 3) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = w;
        if (lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    return lines;
  }

  function triggerDownload(canvas, filename) {
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return url;
  }

  function downloadPoolCard(pool, lang = "en", security = null) {
    if (!pool) return null;
    const W = 1200, H = 630;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Background & inner desk frame (graphite neutral)
    ctx.fillStyle = "#111212";
    ctx.fillRect(0, 0, W, H);

    roundRect(ctx, 36, 36, W - 72, H - 72, 20);
    ctx.fillStyle = "#181919";
    ctx.fill();
    ctx.strokeStyle = "rgba(237, 237, 237, 0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const emerald = "#2bb67d";
    const amber = "#e3a03b";
    const crimson = "#e5534b";
    const statusCol = pool.verdict === "HEALTHY" ? emerald : pool.verdict === "WATCH" ? amber : crimson;
    const statusLbl = pool.verdict === "HEALTHY" ? "Healthy" : pool.verdict === "WATCH" ? "Watch" : "High Risk";

    // Brand & kicker
    ctx.fillStyle = "#ededed";
    ctx.font = "600 26px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("SolNaija", 76, 98);

    const kicker = lang === "ha" ? "Binciken Tafkin Solana" : lang === "pcm" ? "Solana Pool Check" : "Solana Pool Audit";
    ctx.fillStyle = "#8f9296";
    ctx.font = "500 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`·  ${kicker}`, 196, 97);

    // Health pill top-right
    const pillText = `${statusLbl}  ${pool.health_score}%`;
    ctx.font = "600 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    const pillW = ctx.measureText(pillText).width + 52;
    roundRect(ctx, W - 76 - pillW, 66, pillW, 44, 22);
    ctx.fillStyle = pool.verdict === "HEALTHY" ? "rgba(43,182,125,0.16)" : pool.verdict === "WATCH" ? "rgba(227,160,59,0.16)" : "rgba(229,83,75,0.16)";
    ctx.fill();
    ctx.strokeStyle = statusCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(W - 76 - pillW + 22, 88, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = statusCol;
    ctx.fill();

    ctx.fillStyle = statusCol;
    ctx.fillText(pillText, W - 76 - pillW + 38, 95);

    // Pool title + meta
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 50px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(String(pool.name || "Solana Pool").slice(0, 26), 76, 182);

    const cleanDex = String(pool.dex || "").replace(/[()]/g, "").trim();
    const metaParts = [cleanDex, `Age ${pool.age_label}`, `${pool.buy_pressure_pct}% buys`];
    if (security?.distribution?.top_10 != null) metaParts.push(`Top 10 whales ${security.distribution.top_10}%`);
    ctx.fillStyle = "#a1a1a6";
    ctx.font = "400 21px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(metaParts.join("  ·  "), 76, 220);

    // 3 Metric tiles
    const tiles = [
      { lbl: "Token price", val: pool.formatted.price_ngn, sub: `${pool.formatted.price_usd} (${pool.formatted.change_24h})`, subCol: pool.price_change_24h_pct >= 0 ? emerald : crimson },
      { lbl: "Pool liquidity", val: pool.formatted.reserve_ngn, sub: pool.formatted.reserve_usd, subCol: "#a1a1a6" },
      { lbl: "24h volume & depth", val: pool.formatted.volume_24h_ngn, sub: `${pool.vol_liq_ratio}x Vol/Liq · $1K impact ~${pool.est_impact_1k_pct}%`, subCol: pool.vol_liq_ratio > 20 ? crimson : "#a1a1a6" }
    ];

    const tileW = 334;
    const tileGap = 23;
    tiles.forEach((t, idx) => {
      const tx = 76 + idx * (tileW + tileGap);
      roundRect(ctx, tx, 256, tileW, 134, 14);
      ctx.fillStyle = "#121313";
      ctx.fill();
      ctx.strokeStyle = "rgba(237, 237, 237, 0.08)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#7d7e83";
      ctx.font = "500 18px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(t.lbl, tx + 22, 290);

      ctx.fillStyle = "#ededed";
      ctx.font = "600 32px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(t.val, tx + 22, 336);

      ctx.fillStyle = t.subCol;
      ctx.font = "500 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(t.sub, tx + 22, 368);
    });

    // Localized Verdict Box
    const takeaway = pool.flag_explanations?.length
      ? (pool.flag_explanations[0][lang] || pool.flag_explanations[0].en)
      : (lang === "ha" ? "Ajiyar kuɗi da ciniki suna da daidaito a yanzu."
        : lang === "pcm" ? "Pool liquidity and trades look balanced right now."
        : "Pool reserves and order flow look balanced.");

    roundRect(ctx, 76, 418, W - 152, 92, 12);
    ctx.fillStyle = "rgba(237, 237, 237, 0.03)";
    ctx.fill();
    ctx.fillStyle = statusCol;
    ctx.fillRect(76, 418, 5, 92);

    ctx.fillStyle = "#ededed";
    ctx.font = "500 22px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    const lines = wrapLines(ctx, takeaway, W - 210, 2);
    lines.forEach((ln, i) => ctx.fillText(ln, 102, 456 + i * 32));

    // Footer with mandatory CoinGecko attribution
    ctx.strokeStyle = "rgba(237, 237, 237, 0.08)";
    ctx.beginPath();
    ctx.moveTo(76, 540);
    ctx.lineTo(W - 76, 540);
    ctx.stroke();

    ctx.fillStyle = "#8f9296";
    ctx.font = "500 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("khuxaiphi-stack.github.io/SolNaija  ·  NFA", 76, 574);

    ctx.fillStyle = emerald;
    ctx.font = "600 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    const attr = "Powered by CoinGecko API";
    ctx.fillText(attr, W - 76 - ctx.measureText(attr).width, 574);

    const safeSlug = String(pool.symbol || "pool").replace(/[^a-z0-9]/gi, "-").toLowerCase();
    return triggerDownload(canvas, `solnaija-${safeSlug}-audit.png`);
  }

  function downloadBriefCard(summary, lang = "ha") {
    if (!summary) return null;
    const W = 1200, H = 630;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#111212";
    ctx.fillRect(0, 0, W, H);

    roundRect(ctx, 36, 36, W - 72, H - 72, 20);
    ctx.fillStyle = "#181919";
    ctx.fill();
    ctx.strokeStyle = "rgba(237, 237, 237, 0.1)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Solid deep emerald top band
    roundRect(ctx, 36, 36, W - 72, 162, 20);
    ctx.fillStyle = "#0a5c42";
    ctx.fill();
    ctx.fillRect(36, 178, W - 72, 20);

    const langTitle = lang === "ha" ? "Hausa Daily Brief" : lang === "pcm" ? "Nigerian Pidgin Daily Brief" : "English Daily Brief";
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = "500 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`SolNaija  ·  ${langTitle}`, 76, 94);

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 44px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Solana On-Chain Market Dispatch", 76, 152);

    const fx = summary.market_fx || {};
    const h = summary.highlights || {};
    const g = h.top_gainer;
    const l = h.top_liquid;
    const r = h.highest_risk;

    const rows = [
      { lbl: "SOL Spot", val: `₦${Math.round(fx.sol_ngn || 0).toLocaleString("en-US")} ($${Number(fx.sol_usd || 0).toFixed(2)})`, note: `1 USD ≈ ₦${Math.round(fx.usd_ngn || 1368).toLocaleString("en-US")}  ·  ${h.high_risk_count || 0}/${h.total_pools_scanned || 0} High Risk` },
      { lbl: "Top 24h Mover", val: g ? `${g.name} (${g.formatted.change_24h})` : "—", note: g ? `${g.formatted.price_ngn} · Vol ${g.formatted.volume_24h_usd}` : "" },
      { lbl: "Deepest Pool", val: l ? `${l.name} (${l.formatted.reserve_ngn})` : "—", note: l ? `Health ${l.health_score}% · $1K sell ~${l.est_impact_1k_pct}%` : "" },
      { lbl: "Risk Watch", val: r ? `${r.name} (Health ${r.health_score}%)` : "—", note: r ? `Vol/Liq ${r.vol_liq_ratio}x · Age ${r.age_label}` : "" }
    ];

    rows.forEach((row, idx) => {
      const rx = 76 + (idx % 2) * 536;
      const ry = 228 + Math.floor(idx / 2) * 142;
      roundRect(ctx, rx, ry, 512, 122, 14);
      ctx.fillStyle = "#121313";
      ctx.fill();
      ctx.strokeStyle = "rgba(237,237,237,0.08)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#7d7e83";
      ctx.font = "500 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(row.lbl, rx + 22, ry + 34);

      ctx.fillStyle = "#ededed";
      ctx.font = "600 26px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(row.val.slice(0, 30), rx + 22, ry + 72);

      ctx.fillStyle = "#a1a1a6";
      ctx.font = "400 16px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(row.note, rx + 22, ry + 102);
    });

    ctx.fillStyle = "#8f9296";
    ctx.font = "500 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("khuxaiphi-stack.github.io/SolNaija  ·  NFA", 76, 568);

    ctx.fillStyle = "#2bb67d";
    ctx.font = "600 17px Inter, -apple-system, BlinkMacSystemFont, sans-serif";
    const attr = "Powered by CoinGecko API";
    ctx.fillText(attr, W - 76 - ctx.measureText(attr).width, 568);

    return triggerDownload(canvas, `solnaija-daily-brief-${lang}.png`);
  }

  root.SolNaijaShareCard = { downloadPoolCard, downloadBriefCard };
})(window);
