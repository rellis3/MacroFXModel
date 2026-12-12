// js/terminal/riverDraw.js: THE PROBABILITY RIVER, the one renderer of the Multiverse cloud (plans/MULTIVERSE_ENGINE.md, "Graphics: one renderer, three mounts").
// Used by multiverse.html, the Desk Terminal's River tab (riverView.js) and Helix's RIVER view (jarvisViewRiver.js), so all three draw the same picture of the same numbers.
//
// ENCODING (x = London clock time 00:00 -> 22:00; y = price)
//   bright line          the day so far (15-minute closes from the London open)
//   glowing threads      past London sessions weighted like today, laid from NOW to 22:00 at today's volatility; additive blending, so where many agree the river glows brighter
//   outer / inner band   90% and 50% of those sessions at each quarter-hour
//   dashed levels        prices you asked about, each with the share of sessions that reached it ("reached in N%")
//   NOW                  the vertical line; in REPLAY the morning's river stays still and the real day draws through it, ending on its percentile
// DESCRIPTION ONLY: symmetric by design (every session also enters mirrored), so it shows how far a market can still travel, never which way.
// Pure layout and text helpers are exported for tests (riverDraw.test.mjs); drawRiver needs a 2D canvas context.

export const SLOTS = 88, SLOT_MIN = 15;
export const KEY = 'threads = past London sessions like today, from now to 22:00 · bands = 50% and 90% of them · symmetric by design: how far, never which way';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const hhmm = slot => `${String(Math.floor(slot * SLOT_MIN / 60)).padStart(2, '0')}:${String(slot * SLOT_MIN % 60).padStart(2, '0')}`;

/** Price formatting by magnitude (FX 5 places, JPY 3, indices/gold 1-2). */
export function fmtPrice(v, ref = v) {
  const a = Math.abs(ref);
  return !fin(v) ? '' : a >= 1000 ? v.toFixed(1) : a >= 100 ? v.toFixed(2) : a >= 20 ? v.toFixed(3) : v.toFixed(5);
}

/** The price range the picture must hold: the day so far, the outer band, the levels (only those within 1.5x the band's reach). */
export function priceRange(d, replay = null) {
  const vals = [...(d.past?.H ?? []), ...(d.past?.L ?? []), d.price, d.open];
  for (const b of d.bands ?? []) vals.push(b.q[0], b.q[4]);
  if (replay) vals.push(...(replay.H ?? []), ...(replay.L ?? []));
  let lo = Math.min(...vals.filter(fin)), hi = Math.max(...vals.filter(fin));
  const reach = Math.max(hi - d.price, d.price - lo);
  for (const t of d.touch ?? []) if (Math.abs(t.level - d.price) <= 1.5 * reach) { lo = Math.min(lo, t.level); hi = Math.max(hi, t.level); }
  const pad = (hi - lo) * 0.08 || Math.abs(d.price) * 1e-4;
  return [lo - pad, hi + pad];
}

/** Where the real 22:00 close sits inside the cloud's close quantiles (5/25/50/75/95), as a percentile 0-100. */
export function closePercentile(closeQ, y) {
  const qs = [5, 25, 50, 75, 95];
  if (!closeQ?.length || !fin(y)) return null;
  if (y <= closeQ[0]) return y === closeQ[0] ? 5 : Math.max(0, 5 * (1 - (closeQ[0] - y) / ((closeQ[4] - closeQ[0]) || 1)));
  for (let i = 1; i < 5; i++) if (y <= closeQ[i]) return qs[i - 1] + (qs[i] - qs[i - 1]) * (y - closeQ[i - 1]) / ((closeQ[i] - closeQ[i - 1]) || 1);
  return Math.min(100, 95 + 5 * (y - closeQ[4]) / ((closeQ[4] - closeQ[0]) || 1));
}

/** Words for the picture (no direction; the touch shares carry the "being scored" caveat in the UI, not here). */
export function riverWords(d, asOf = null) {
  if (!d?.ok) return null;
  const name = d.inst, closeLo = d.close?.[0], closeHi = d.close?.[4];
  const hrs = Math.round((SLOTS - d.k) * SLOT_MIN / 60 * 10) / 10;
  const left = asOf ? `As the river stood at ${asOf}, with ${hrs} hours of the session to go.` : d.k >= SLOTS ? 'The session is over.' : `${hrs} hours of the London session are left.`;
  const band = fin(closeLo) && fin(closeHi) ? ` Nine in ten of the ${d.library?.used ?? 'past'} sessions like today would finish ${name} between ${fmtPrice(closeLo, d.price)} and ${fmtPrice(closeHi, d.price)}.` : '';
  return `${left}${band} It says how far, never which way.`;
}

/**
 * Draw the river. ctx = 2D context; box = { x, y, w, h } in canvas px; d = /api/multiverse/cloud answer.
 * opts: { C: { tx, tx2, acc, gold, up, dn, bg }, fade (0..1), reveal (0..1: the threads grow out of NOW), replay: { d: the full-day answer, p (0..1) } | null,
 *         font (px, default 11), compact, title (bool, default true) }
 */
export function drawRiver(ctx, box, d, opts = {}) {
  const C = { tx: 'white', tx2: 'gray', acc: 'steelblue', gold: 'goldenrod', up: 'seagreen', dn: 'indianred', ...(opts.C ?? {}) };   // callers pass the theme's colours (opts.C); these named ones are only a fallback
  const fade = opts.fade ?? 1, reveal = Math.max(0, Math.min(1, opts.reveal ?? 1)), fs = opts.font ?? 11, compact = !!opts.compact;
  const rp = opts.replay?.d?.ok ? opts.replay : null;
  ctx.save();
  if (!d?.ok) {
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = `${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d?.error ?? 'Reading the river...', box.x + box.w / 2, box.y + box.h / 2); ctx.restore(); return null;
  }
  const top = box.y + (opts.title === false ? fs * 1.6 : fs * 4.4), bot = box.y + box.h - fs * (compact ? 2.4 : 3.6);
  const left = box.x + (compact ? 6 : 10), right = box.x + box.w - (compact ? 64 : 92);
  const [p0, p1] = priceRange(d, rp ? rp.d.past : null);
  const X = slot => left + (slot / SLOTS) * (right - left), Y = p => bot - (p - p0) / (p1 - p0) * (bot - top);
  const k = d.k, xNow = X(k);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // hour grid
  ctx.font = `${fs}px ui-monospace,monospace`; ctx.lineWidth = 1;
  for (let h = 0; h <= 22; h += compact ? 6 : 2) {
    const x = X(h * 4); ctx.globalAlpha = fade * 0.14; ctx.strokeStyle = C.tx2; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    ctx.globalAlpha = fade * 0.7; ctx.fillStyle = C.tx2; ctx.textAlign = h === 0 ? 'left' : 'center'; ctx.fillText(`${String(h).padStart(2, '0')}:00`, x, bot + fs);
  }
  for (const [m, l] of [[32, 'LONDON'], [54, 'NEW YORK']]) { ctx.globalAlpha = fade * 0.45; ctx.fillStyle = C.tx2; ctx.textAlign = 'left'; ctx.fillText(l, X(m) + 3, top + fs * 0.6); }

  // bands (as polygons between the price now and each quarter-hour's quantiles)
  const bands = d.bands ?? [], vis = Math.max(1, Math.round(bands.length * reveal));
  const poly = (iLo, iHi, alpha) => {
    if (!bands.length) return;
    ctx.globalAlpha = fade * alpha; ctx.fillStyle = C.acc; ctx.beginPath(); ctx.moveTo(xNow, Y(d.price));
    for (let i = 0; i < vis; i++) ctx.lineTo(X(bands[i].slot), Y(bands[i].q[iHi]));
    for (let i = vis - 1; i >= 0; i--) ctx.lineTo(X(bands[i].slot), Y(bands[i].q[iLo]));
    ctx.closePath(); ctx.fill();
  };
  poly(0, 4, 0.10); poly(1, 3, 0.16);

  // the threads: additive glow
  const paths = d.paths ?? [];
  if (paths.length) {
    ctx.save(); ctx.beginPath(); ctx.rect(xNow, top - 2, right - xNow + 2, bot - top + 4); ctx.clip();   // tail sessions stay inside the plot
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = C.acc; ctx.lineWidth = compact ? 0.8 : 1;
    const a = Math.min(0.5, 6 / paths.length + 0.02);
    for (const p of paths) {
      const n = Math.max(1, Math.round(p.pts.length * reveal));
      ctx.globalAlpha = fade * a; ctx.beginPath(); ctx.moveTo(xNow, Y(d.price));
      for (let i = 0; i < n; i++) ctx.lineTo(X(k + i + 1), Y(p.pts[i]));
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.restore();
  }
  // band edges
  for (const [i, al] of [[0, 0.55], [4, 0.55], [1, 0.35], [3, 0.35]]) {
    if (!bands.length) break;
    ctx.globalAlpha = fade * al; ctx.strokeStyle = C.acc; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(xNow, Y(d.price));
    for (let j = 0; j < vis; j++) ctx.lineTo(X(bands[j].slot), Y(bands[j].q[i])); ctx.stroke();
  }

  // levels and their reach
  ctx.font = `${fs}px ui-monospace,monospace`;
  for (const t of d.touch ?? []) {
    if (t.level < p0 || t.level > p1) continue;
    const y = Y(t.level); ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = C.gold; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.gold; ctx.textAlign = 'right'; ctx.fillText(`${fmtPrice(t.level, d.price)} · reached from now in ${Math.round(t.p * 100)}% of sessions`, right - 4, y - fs * 0.75);
  }

  // the day so far (or, in replay, the real day drawn through the morning's river)
  const drawPath = (C_, upto, colour, w) => { if (!C_?.length || !fin(d.open)) return; ctx.globalAlpha = fade; ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(0), Y(d.open)); for (let i = 0; i < Math.min(upto, C_.length); i++) ctx.lineTo(X(i + 1), Y(C_[i])); ctx.stroke(); };
  drawPath(d.past?.C, k, C.tx, compact ? 1.6 : 2.2);
  let pct = null;
  if (rp) {
    const full = rp.d.past?.C ?? [], n = k + Math.round((full.length - k) * Math.max(0, Math.min(1, rp.p ?? 1)));
    ctx.globalAlpha = fade; ctx.strokeStyle = C.tx; ctx.lineWidth = compact ? 1.6 : 2.4; ctx.beginPath();
    if (full.length > k) { ctx.moveTo(xNow, Y(d.price)); for (let i = k; i < n; i++) ctx.lineTo(X(i + 1), Y(full[i])); }
    ctx.stroke();
    if (n > k && full[n - 1] != null) { ctx.fillStyle = C.tx; ctx.beginPath(); ctx.arc(X(n), Y(full[n - 1]), compact ? 3 : 4, 0, 6.2832); ctx.fill(); }
    if (rp.d.closed && n >= full.length && full.length) {
      pct = closePercentile(d.close, full[full.length - 1]);
      if (pct != null) { ctx.font = `600 ${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'right'; ctx.fillStyle = C.tx; ctx.fillText(`finished at the ${Math.round(pct)}th percentile of the ${hhmm(k)} river`, right, top + fs * 1.6); }
    }
  }
  // NOW
  ctx.globalAlpha = fade; ctx.strokeStyle = C.tx; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(xNow, top); ctx.lineTo(xNow, bot); ctx.stroke();
  ctx.font = `600 ${fs}px ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.fillStyle = C.tx; ctx.fillText(rp ? hhmm(k) : 'NOW', xNow, top - fs * 0.6);
  ctx.beginPath(); ctx.arc(xNow, Y(d.price), compact ? 3 : 4, 0, 6.2832); ctx.fill();

  // price axis: the 22:00 close band on the right
  if (d.close?.length === 5) {
    ctx.font = `${fs}px ui-monospace,monospace`; ctx.textAlign = 'left';
    for (const [i, lab] of [[4, '95%'], [0, '5%']]) { ctx.globalAlpha = fade * 0.85; ctx.fillStyle = C.acc; ctx.fillText(`${lab} ${fmtPrice(d.close[i], d.price)}`, right + 4, Y(d.close[i]) + (i === 4 ? -fs * 0.7 : fs * 0.7)); }
  }
  // title and key
  if (opts.title !== false) {
    ctx.globalAlpha = fade; ctx.textAlign = 'left'; ctx.fillStyle = C.tx; ctx.font = `600 ${fs + 3}px ui-monospace,monospace`;
    ctx.fillText(`${d.inst} · ${rp ? `the ${hhmm(k)} river and the real day` : 'the rest of today'}`, left, box.y + fs * 1.1);
    ctx.font = `${fs}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
    ctx.fillText(`${d.library?.used ?? '?'} past sessions · effective ${Math.round(d.ess ?? 0)} · ${d.tag && d.tag !== 'none' ? `${d.tag === 'us_t1' ? 'US tier-1 release day' : 'high-impact release day'} · ` : ''}${d.library?.dev ? 'DEV LIBRARY · ' : ''}being scored, not yet calibrated`, left, box.y + fs * 2.3);
  }
  if (!compact) { ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.font = `${fs - 1}px ui-monospace,monospace`; ctx.textAlign = 'left'; ctx.fillText(KEY, left, box.y + box.h - fs * 0.8); }
  ctx.restore();
  return { pct, X, Y };
}
