/**
 * SolNaija Chart Engine — Reusable DEXScreener-Style Candlestick & Volume SVG Renderer
 * Used by both the top SOL/NGN terminal and the Pool Inspector per-pool chart.
 */
(function (root) {
  function fmtTime(tsSec, tf) {
    if (!tsSec) return "";
    const d = new Date(tsSec * 1000);
    if (tf === "1d") return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  }

  function candleIndexFromEvent(ev, svg, count, width = 460, padL = 6, padR = 64) {
    if (!svg || !count) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return null;
    const relX = ((ev.clientX - rect.left) / rect.width) * width;
    const plotW = width - padL - padR;
    return Math.max(0, Math.min(count - 1, Math.floor(((relX - padL) / plotW) * count)));
  }

  function setOhlcHeader(ohlcEl, candle, pairLabel, formatPrice) {
    if (!ohlcEl || !candle) return;
    const pct = candle.o > 0 ? ((candle.c - candle.o) / candle.o) * 100 : 0;
    const pctStr = `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
    const prefix = pairLabel ? `${pairLabel} ` : "";
    ohlcEl.innerHTML = `${prefix}O ${formatPrice(candle.o)} H ${formatPrice(candle.h)} L ${formatPrice(candle.l)} C ${formatPrice(candle.c)} <span class="${pct >= 0 ? "pos" : "neg"}">(${pctStr})</span>`;
  }

  function renderCandles(opts) {
    const {
      svg,
      ohlcEl,
      candles = [],
      pairLabel = "SOL/NGN",
      tf = "1m",
      hoverIdx = null,
      formatPrice = (v) => String(v),
      width = 460,
      height = 148
    } = opts || {};

    if (!svg || !candles.length) return;

    const W = width;
    const H = height;
    const padL = 6;
    const padR = 64;
    const padT = 10;
    const padB = 18;
    const plotW = W - padL - padR;
    const totalH = H - padT - padB;
    const priceH = totalH * 0.78;
    const volH = totalH * 0.2;
    const volBottom = padT + totalH;

    let minP = Infinity;
    let maxP = -Infinity;
    let maxV = 0;
    for (const c of candles) {
      if (c.l < minP) minP = c.l;
      if (c.h > maxP) maxP = c.h;
      if ((c.v || 0) > maxV) maxV = c.v || 0;
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return;
    if (maxP <= minP) {
      maxP = minP > 0 ? minP * 1.002 : 1;
      minP = minP > 0 ? minP * 0.998 : 0;
    }
    const pPad = (maxP - minP) * 0.06;
    const loP = minP - pPad;
    const hiP = maxP + pPad;
    const range = hiP - loP || 1;
    const yOf = (val) => padT + ((hiP - val) / range) * priceH;

    const step = plotW / candles.length;
    const bodyW = Math.max(2.6, Math.min(9, step * 0.64));

    const gridColor = "var(--chart-grid)";
    const labelColor = "var(--ink-3)";
    const upColor = "var(--candle-up)";
    const downColor = "var(--candle-down)";
    const font = "Inter, -apple-system, BlinkMacSystemFont, sans-serif";

    let out = "";

    const last = candles[candles.length - 1];
    const liveCol = last.c >= last.o ? upColor : downColor;
    const liveY = Math.max(padT + 7, Math.min(padT + priceH - 7, yOf(last.c)));
    const hoverY = (hoverIdx !== null && candles[hoverIdx])
      ? Math.max(padT + 7, Math.min(padT + priceH - 7, yOf(candles[hoverIdx].c)))
      : null;

    // Horizontal dashed price gridlines (hide axis text if colliding with live or hover pill)
    for (let g = 0; g < 4; g++) {
      const val = hiP - (range * g) / 3;
      const yNum = yOf(val);
      const y = yNum.toFixed(1);
      out += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${gridColor}" stroke-width="1" stroke-dasharray="2 3" />`;
      const collidesLive = Math.abs(yNum - liveY) < 13;
      const collidesHover = hoverY !== null && Math.abs(yNum - hoverY) < 13;
      if (!collidesLive && !collidesHover) {
        out += `<text x="${W - padR + 6}" y="${(yNum + 3).toFixed(1)}" fill="${labelColor}" font-size="8.2" font-family="${font}">${formatPrice(val)}</text>`;
      }
    }

    // Vertical time gridlines + bottom X-axis timestamps
    const xTicks = [0, Math.floor(candles.length * 0.33), Math.floor(candles.length * 0.66), candles.length - 1];
    const seenX = new Set();
    for (const idx of xTicks) {
      if (idx < 0 || idx >= candles.length || seenX.has(idx)) continue;
      seenX.add(idx);
      const cx = (padL + idx * step + step / 2).toFixed(1);
      out += `<line x1="${cx}" y1="${padT}" x2="${cx}" y2="${volBottom}" stroke="${gridColor}" stroke-width="1" stroke-dasharray="2 3" />`;
      const anchor = idx === 0 ? "start" : idx === candles.length - 1 ? "end" : "middle";
      out += `<text x="${cx}" y="${H - 4}" text-anchor="${anchor}" fill="${labelColor}" font-size="8" font-family="${font}">${fmtTime(candles[idx].ts, tf)}</text>`;
    }

    // Volume histogram + Candlesticks
    candles.forEach((c, i) => {
      const cx = padL + i * step + step / 2;
      const up = c.c >= c.o;
      const col = up ? upColor : downColor;
      const isHover = hoverIdx === i;

      if (maxV > 0 && c.v > 0) {
        const vh = Math.max(1.5, (c.v / maxV) * volH);
        out += `<rect x="${(cx - bodyW / 2).toFixed(1)}" y="${(volBottom - vh).toFixed(1)}" width="${bodyW.toFixed(1)}" height="${vh.toFixed(1)}" rx="0.8" fill="${col}" fill-opacity="${isHover ? 0.55 : 0.24}" />`;
      }

      const yH = yOf(c.h).toFixed(1);
      const yL = yOf(c.l).toFixed(1);
      const yTop = yOf(Math.max(c.o, c.c)).toFixed(1);
      const yBot = yOf(Math.min(c.o, c.c)).toFixed(1);
      const h = Math.max(1.8, Number(yBot) - Number(yTop)).toFixed(1);

      out += `<line x1="${cx.toFixed(1)}" y1="${yH}" x2="${cx.toFixed(1)}" y2="${yL}" stroke="${col}" stroke-width="${isHover ? 1.6 : 1.2}" />`;
      out += `<rect x="${(cx - bodyW / 2).toFixed(1)}" y="${yTop}" width="${bodyW.toFixed(1)}" height="${h}" rx="1" fill="${col}" fill-opacity="${isHover ? 1 : 0.92}" />`;
    });

    // Live current price dashed line + right Y-axis price pill
    out += `<line x1="${padL}" y1="${liveY.toFixed(1)}" x2="${W - padR}" y2="${liveY.toFixed(1)}" stroke="${liveCol}" stroke-width="1" stroke-dasharray="3 3" stroke-opacity="0.75" />`;
    out += `<rect x="${W - padR + 2}" y="${(liveY - 7).toFixed(1)}" width="${padR - 4}" height="14" rx="3" fill="${liveCol}" />`;
    out += `<text x="${W - padR + 6}" y="${(liveY + 3).toFixed(1)}" fill="#ffffff" font-size="8" font-weight="600" font-family="${font}">${formatPrice(last.c)}</text>`;

    // Interactive hover crosshair + floating Y-axis price tag
    if (hoverIdx !== null && candles[hoverIdx]) {
      const hc = candles[hoverIdx];
      const hx = padL + hoverIdx * step + step / 2;
      const hy = Math.max(padT + 7, Math.min(padT + priceH - 7, yOf(hc.c)));
      out += `<line x1="${hx.toFixed(1)}" y1="${padT}" x2="${hx.toFixed(1)}" y2="${volBottom}" stroke="var(--ink-3)" stroke-width="0.9" stroke-dasharray="2 2" />`;
      out += `<line x1="${padL}" y1="${hy.toFixed(1)}" x2="${W - padR}" y2="${hy.toFixed(1)}" stroke="var(--ink-3)" stroke-width="0.9" stroke-dasharray="2 2" />`;
      out += `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="2.6" fill="var(--ink)" />`;
      out += `<rect x="${W - padR + 2}" y="${(hy - 7).toFixed(1)}" width="${padR - 4}" height="14" rx="3" fill="var(--ink)" />`;
      out += `<text x="${W - padR + 6}" y="${(hy + 3).toFixed(1)}" fill="var(--surface)" font-size="8" font-weight="600" font-family="${font}">${formatPrice(hc.c)}</text>`;
      setOhlcHeader(ohlcEl, hc, pairLabel, formatPrice);
    } else {
      setOhlcHeader(ohlcEl, last, pairLabel, formatPrice);
    }

    svg.innerHTML = out;
  }

  root.SolNaijaChart = { renderCandles, candleIndexFromEvent, setOhlcHeader };
})(window);
