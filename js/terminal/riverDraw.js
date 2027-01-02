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

import * as T from './riverTree.js';

export const SLOTS = 88, SLOT_MIN = 15;
export const KEY = 'threads = past days, the ones most like today drawn most often, from now to 22:00 London · darker band = half of them, lighter band = nine in ten · the bands are symmetric by design: how far, never which way';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const hhmm = slot => `${String(Math.floor(slot * SLOT_MIN / 60)).padStart(2, '0')}:${String(slot * SLOT_MIN % 60).padStart(2, '0')}`;

/** The longest of these that fits the width, or the shortest: on a phone the chart's title ran off the side (2 Jan 2027). */
export function fitText(ctx, options, width) { return options.find(t => (ctx.measureText?.(t)?.width ?? 0) <= width) ?? options.at(-1); }
/** 1st, 2nd, 3rd, 11th. */
const ordinal = v => { const n = Math.round(v), t = n % 100; return `${n}${t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`; };
/** Price formatting by magnitude (FX 5 places, JPY 3, indices/gold 1-2). */
export function fmtPrice(v, ref = v) {
  const a = Math.abs(ref);
  return !fin(v) ? '' : a >= 1000 ? v.toFixed(1) : a >= 100 ? v.toFixed(2) : a >= 20 ? v.toFixed(3) : v.toFixed(5);
}

/** Round price levels inside [lo, hi] for an axis: about `want` of them, a step of 1, 2 or 5 times a power of ten. Returns [] if the range is not a range. */
export function priceTicks(lo, hi, want = 5) {
  if (!fin(lo) || !fin(hi) || !(hi > lo) || !(want >= 1)) return [];
  const raw = (hi - lo) / want, mag = 10 ** Math.floor(Math.log10(raw)), n = raw / mag;
  const step = (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag, out = [];      // nearest of 1/2/5, not the next one up, so a range never collapses to two ticks
  for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + step * 1e-9 && out.length < 200; i++) out.push(i * step);
  return out;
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

// the river's last bar can sit a few minutes before the 22:00 London close, which left "0.3 hours of the London session are left" on screen all evening (site review 2026-12-28)
const sessionOver = (d, now) => { if (!d?.date) return false; const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map(x => [x.type, x.value])), today = `${p.year}-${p.month}-${p.day}`; return d.date < today || (d.date === today && +p.hour >= 22); };
/** Words for the picture (no direction; the touch shares carry the "being scored" caveat in the UI, not here). */
export function riverWords(d, asOf = null, now = Date.now()) {
  if (!d?.ok) return null;
  const name = d.inst, closeLo = d.close?.[0], closeHi = d.close?.[4];
  const hrs = Math.round((SLOTS - d.k) * SLOT_MIN / 60 * 10) / 10;
  if (d.lastSession && !asOf) asOf = `07:00 on ${d.date}`;
  const left = asOf ? `As the river stood at ${asOf}, with ${hrs} hours of the session to go.` : d.k >= SLOTS || sessionOver(d, now) ? 'The session is over.' : `${hrs} hours are left until 22:00 London, where this day ends.`;
  const weekend = d.lastSession ? 'Markets are closed: this is the last session, replayed. ' : '';
  const band = fin(closeLo) && fin(closeHi) ? ` Nine in ten of ${fin(d.library?.used) ? `the ${d.library.used.toLocaleString('en-GB')} past sessions held` : 'the past sessions held'}, each counted by how like today it was, would finish ${name} between ${fmtPrice(closeLo, d.price)} and ${fmtPrice(closeHi, d.price)}.` : '';
  return `${weekend}${left}${band} It says how far, never which way.`;
}

/** THE TAB'S ANSWER in plain words (owner, 2026-12-31): how much day is left and where days like this one finished. close = the 5/25/50/75/95 marks. Size only. */
export function riverPlain(d, now = Date.now(), { at = null } = {}) {
  const c = d?.ok ? d.close : null; if (!c || c.length !== 5 || !c.every(fin)) return null;
  const p = v => fmtPrice(v, d.price), hrs = Math.round((SLOTS - d.k) * SLOT_MIN / 60), half = (c[3] - c[1]) / 2 / d.price * 100;
  if (!at && !d.lastSession && (d.k >= SLOTS || sessionOver(d, now))) return `${d.inst}: today is over.`;
  // a finished session opens on what happened: where it closed inside the bands drawn that morning (panel review, 1 Jan 2027: "within 0.20% of here", where here was the 07:00 price, not the last one)
  const end = d.lastSession ? d.past?.C?.filter(fin).at(-1) : null;
  if (fin(end) && d.done > d.k) { const wd = /^\d{4}-\d{2}-\d{2}$/.test(d.date ?? '') ? new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) : 'The session', lo = end < c[2], out = end < c[0] || end > c[4], mid = end >= c[1] && end <= c[3];
    return `${wd} finished at ${p(end)}, ${out ? `${lo ? 'below' : 'above'} the nine-in-ten band: an unusually big day` : mid ? 'inside the middle half of days like it: an ordinary day' : `inside the nine-in-ten band, near its ${lo ? 'bottom' : 'top'}: a fairly big day`}. At the 07:00 price of ${p(d.price)}, nine in ten such days finished between ${p(c[0])} and ${p(c[4])}.`; }
  const lead = d.lastSession ? 'Markets are closed; this is the last session, replayed.' : at ? `As it stood at ${at}.` : `About ${hrs} hour${hrs === 1 ? '' : 's'} of the day left.`;
  return `${lead} Days like this one usually finish${d.lastSession || at ? 'ed' : ''} within about ${half.toFixed(2)}% of ${d.lastSession || at ? `the price then, ${p(d.price)}` : 'here'}: half of them between ${p(c[1])} and ${p(c[3])}, and nine in ten between ${p(c[0])} and ${p(c[4])}. A price outside those would make this an unusually big day.`;
}

/** The prices typed into the Levels box, in words: how many of the sessions reached each one from here. */
export function levelWords(d) {
  const T = d?.ok ? d.touch ?? [] : []; if (!T.length) return '';
  return `Your levels: ${T.map(t => `${fmtPrice(t.level, d.price)} was reached before 22:00 in ${Math.round(t.p * 100)}% of the sessions`).join('; ')}. These shares are still being scored against live days.`;
}

const pctS = p => `${Math.round(p * 1000) / 10}%`;
/** Plain words for the chosen line: what picked it and how much the lean is worth (each layer at its tested rate). */
export function chosenWords(d) {
  const ch = d?.chosen; if (!ch?.pts?.length) return null;
  const hName = { 3: '5-day rule', 5: '5-day rule', 20: '20-day rule' };
  // the 1-day bias engine's call is not named (2026-12-22, one bias on the site); the line is still chosen by the stored layers, which the forward test (prereg Q7) scores
  const parts = (ch.lean?.layers ?? []).filter(l => l.h !== 1).map(l => /LONG|SHORT/.test(l.view) && l.prob !== 0.5 ? `${hName[l.h] ?? `${l.h}-day`} ${l.view.replace('LEAN ', 'leans ').toLowerCase()} (right ${pctS(l.prob)} when tested)` : null).filter(Boolean);
  const lean = Math.abs(ch.pUp - 0.5) < 0.005 ? 'The line is chosen for its shape alone: when the day moves and how far, not which way.'
    : `The bands are symmetric; only the gold line carries a tilt, a very slight one from the tested layers (it is the odds of the whole set of paths, not of this one line): ${pctS(Math.max(ch.pUp, 1 - ch.pUp))} of the tilted paths end ${ch.pUp > 0.5 ? 'above' : 'below'} the price it starts from, against 50% with no tilt${parts.length ? `, from ${parts.map(p => p.replace(/ (?:leans )?(?:long|short)\b/i, '')).join('; ')}` : ''}. The site's call for the market is the bias system's, not this tilt.`;
  const end = ch.pts.at(-1);
  return `The gold line is one real past London session (${ch.date}${ch.mirror ? ', mirrored' : ''}), the most typical of all the paths${Math.abs(ch.pUp - 0.5) < 0.005 ? '' : ' once the layers have leaned them'}; it ends at ${fmtPrice(end, d.price)}.${ch.passed ? ` US market holidays and half days are passed over for this line; the plain pick, ${ch.passed}, was one, and the record scored every evening keeps the plain pick.` : ''}`
    + ` It is picked again as the day goes on, so another past day can take its place: read its shape, not its date. ${lean} Being scored every evening against a flat line${Math.abs(ch.pUp - 0.5) < 0.005 ? '' : ' and the untilted cloud'}.`;
}

/**
 * Draw the river. ctx = 2D context; box = { x, y, w, h } in canvas px; d = /api/multiverse/cloud answer.
 * opts: { C: { tx, tx2, acc, gold, up, dn, bg }, fade (0..1), reveal (0..1: the threads grow out of NOW), replay: { d: the full-day answer, p (0..1) } | null,
 *         font (px, default 11), gutter (px kept at the right for the prices), compact, title (bool, default true), place (default true: print the finishing percentile on the picture), chosen (default true: draw d.chosen), chosenReveal (0..1), collapse (0..1: dim the other paths) }
 */
export function drawRiver(ctx, box, d, opts = {}) {
  const C = { tx: 'white', tx2: 'gray', acc: 'steelblue', gold: 'goldenrod', up: 'seagreen', dn: 'indianred', ...(opts.C ?? {}) };   // callers pass the theme's colours (opts.C); these named ones are only a fallback
  const fade = opts.fade ?? 1, reveal = Math.max(0, Math.min(1, opts.reveal ?? 1)), fs = opts.font ?? 11, compact = !!opts.compact;
  const rp = opts.replay?.d?.ok ? opts.replay : d?.lastSession ? { d, p: opts.replayP ?? 1 } : null;   // the weekend: the last session through its 07:00 river
  ctx.save();
  if (!d?.ok) {
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = `${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d?.error ?? 'Reading the river...', box.x + box.w / 2, box.y + box.h / 2); ctx.restore(); return null;
  }
  const top = box.y + (opts.title === false ? fs * 1.6 : fs * 4.4), bot = box.y + box.h - fs * (compact ? 2.4 : 3.6);
  const left = box.x + (compact ? 6 : 10), right = box.x + box.w - (opts.gutter ?? (compact ? 64 : 92));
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
  // the price axis (2026-12-29: the picture had prices only at the 5% and 95% marks): round levels across the plot, labelled at the far right of the gutter,
  // a label left out where it would sit on one of those two marks
  {
    const busy = d.close?.length === 5 ? [Y(d.close[4]) - fs * 0.7, Y(d.close[0]) + fs * 0.7] : []; if (opts.chosen !== false && d.chosen?.pts?.length) busy.push(Y(d.chosen.pts.at(-1)));
    for (const p of priceTicks(p0, p1, compact ? 4 : 6)) {
      const y = Y(p); if (y < top + 2 || y > bot - 2) continue;
      ctx.globalAlpha = fade * 0.1; ctx.strokeStyle = C.tx2; ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      if (busy.some(b => Math.abs(b - y) < fs * 1.1)) continue;
      ctx.globalAlpha = fade * 0.6; ctx.fillStyle = C.tx2; ctx.textAlign = 'right'; ctx.fillText(fmtPrice(p, d.price), box.x + box.w - 2, y);
    }
    ctx.textAlign = 'left';
  }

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

  // the threads. opts.tree (owner 2026-12-13, the branching-timeline look): bundle the equally weighted sample paths and
  // fork a bundle where its members stop agreeing, so trunk thickness = how many futures travel that way. riverTree.js.
  const paths = d.paths ?? [];
  if (paths.length && opts.tree) {
    const scale = bands.length ? Math.abs(bands.at(-1).q[4] - bands.at(-1).q[0]) / 3.29 : (p1 - p0) / 6;
    if (!d._tree || d._tree.n !== paths.length) d._tree = T.buildTree(paths, { scale, splitSd: 0.5, minLeaf: 5, maxDepth: 8 });
    const map = (s, v) => (fin(v) ? { x: X(k + 1 + s), y: Y(v) } : null);
    d._map = map;                                      // kept so a click can be turned back into a branch (riverView.js: tap a bough, ask why those sessions are in it)
    ctx.save(); ctx.beginPath(); ctx.rect(xNow, top - 2, right - xNow + 2, bot - top + 4); ctx.clip();
    const picked = Number.isInteger(opts.pick) && opts.pick >= 0 ? d._tree.branches[opts.pick] : null;
    const dim = (d.chosen && opts.chosen !== false ? 1 - 0.5 * Math.max(0, Math.min(1, opts.collapse ?? 1)) : 1) * (picked ? 0.22 : 1);
    T.drawTree(ctx, d._tree, map, { maxWidth: compact ? 6 : 10, alpha: fade * dim, reveal, origin: { x: xNow, y: Y(d.price) }, C: { fil: C.acc, glow: C.acc } });
    if (picked) {                                      // the bough being explained, drawn back over the dimmed tree
      const pts = [];
      for (let i = picked.s0; i <= picked.s1; i++) { const q = map(i, picked.y[i - picked.s0]); if (q) pts.push(q); }
      if (pts.length > 1) {
        ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = ctx.lineCap = 'round';
        for (const [lw, al] of [[compact ? 8 : 12, 0.18], [compact ? 2 : 3, 1]]) {
          ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
          ctx.strokeStyle = C.tx; ctx.lineWidth = lw; ctx.globalAlpha = fade * al; ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  } else if (paths.length) {
    ctx.save(); ctx.beginPath(); ctx.rect(xNow, top - 2, right - xNow + 2, bot - top + 4); ctx.clip();   // tail sessions stay inside the plot
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = C.acc; ctx.lineWidth = compact ? 0.8 : 1;
    const a = Math.min(0.5, 6 / paths.length + 0.02) * (d.chosen && opts.chosen !== false ? 1 - 0.55 * Math.max(0, Math.min(1, opts.collapse ?? 1)) : 1);   // the chosen line: the other worlds dim
    for (const p of paths) {
      const n = Math.max(1, Math.round(p.pts.length * reveal));
      ctx.globalAlpha = fade * a; ctx.beginPath(); ctx.moveTo(xNow, Y(d.price));
      for (let i = 0; i < n; i++) ctx.lineTo(X(k + i + 1), Y(p.pts[i]));
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.restore();
  }
  // the chosen line (phase 3): the runners-up faint, then the one path drawn through the river in gold
  const ch = opts.chosen !== false ? d.chosen : null;
  if (ch?.pts?.length) {
    const cr = Math.max(0, Math.min(1, opts.chosenReveal ?? 1)), line = (pts, upto) => { ctx.beginPath(); ctx.moveTo(xNow, Y(d.price)); for (let i = 0; i < upto; i++) ctx.lineTo(X(k + i + 1), Y(pts[i])); };
    ctx.save(); ctx.beginPath(); ctx.rect(xNow, top - 2, right - xNow + 2, bot - top + 4); ctx.clip();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = C.gold;
    for (const r of ch.runners ?? []) { ctx.globalAlpha = fade * 0.13 * cr; ctx.lineWidth = 1; line(r.pts, r.pts.length); ctx.stroke(); }
    const n = Math.max(1, Math.round(ch.pts.length * cr));
    for (const [al, lw] of [[0.10, compact ? 7 : 10], [0.22, compact ? 3.5 : 5], [0.95, compact ? 1.6 : 2.2]]) { ctx.globalAlpha = fade * al; ctx.lineWidth = lw; line(ch.pts, n); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    if (cr > 0) { const xe = X(k + n), ye = Y(ch.pts[n - 1]); ctx.globalAlpha = fade; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(xe, ye, compact ? 3 : 4, 0, 6.2832); ctx.fill(); }
    ctx.restore();
    if (cr >= 1) { ctx.globalAlpha = fade; ctx.font = `600 ${fs}px ui-monospace,monospace`; ctx.textAlign = 'left'; ctx.fillStyle = C.gold; const yT = Y(ch.pts.at(-1)), yB = [4, 0].map(i => (d.close?.length === 5 ? Y(d.close[i]) + (i === 4 ? -fs * 0.7 : fs * 0.7) : NaN)); ctx.fillText('EXAMPLE DAY', right + 4, yB.reduce((y, b) => (Math.abs(y - b) < fs * 1.1 ? b + (b < (top + bot) / 2 ? 1 : -1) * fs * 1.2 : y), yT)); }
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
      if (pct != null && opts.place !== false) { ctx.font = `600 ${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'right'; ctx.fillStyle = C.tx; ctx.fillText(fitText(ctx, [`finished at the ${ordinal(pct)} percentile of the ${hhmm(k)} river`, `finished at the ${ordinal(pct)} percentile`, `${ordinal(pct)} percentile`], right - left), right, top + fs * 1.6); }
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
    ctx.fillText(fitText(ctx, [`${d.inst} · ${rp ? `the ${hhmm(k)} river and the real day` : 'the rest of today'}`, `${d.inst} · ${rp ? `${hhmm(k)} and the real day` : 'rest of today'}`], box.x + box.w - left), left, box.y + fs * 1.1);
    ctx.font = `${fs}px ui-monospace,monospace`; ctx.fillStyle = C.tx2;
    const sub = [`${d.library?.used ?? '?'} past sessions`, `effective ${Math.round(d.ess ?? 0)}`, ...(d.tag && d.tag !== 'none' ? [d.tag === 'us_t1' ? 'US tier-1 release day' : 'high-impact release day'] : []), ...(d.library?.dev ? ['DEV LIBRARY'] : []), 'live record being scored, no verdict yet'];
    ctx.fillText(fitText(ctx, [sub.join(' · '), [sub[0], ...sub.slice(2, -1), 'no verdict yet'].join(' · '), 'no verdict yet'], box.x + box.w - left), left, box.y + fs * 2.3);
  }
  if (!compact) { ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.font = `${fs - 1}px ui-monospace,monospace`; ctx.textAlign = 'left'; ctx.fillText(KEY, left, box.y + box.h - fs * 0.8); }
  ctx.restore();
  return { pct, X, Y };
}

// ── the book river (phase 2): the whole open book's rest of today, in R ─────────────────────────────────────────────────
// under 1% two decimals: 0.29% and 0.19% both printed as "0%" (or 1% and 1%), so "one stop" and "two or more" read the same
const pctW = p => (p > 0 && p < 0.01 ? `${(p * 100).toFixed(2)}%` : p < 0.1 && p > 0 ? `${(p * 100).toFixed(1)}%` : `${Math.round(p * 100)}%`);
const fmtR = r => `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(Math.abs(r) < 10 ? 2 : 1)}R`;

/** Plain words for the book river. */
/** "7 Dec" from a trade's id ("2026-12-07-XAUUSD"): the day it was opened. */
export const openedOn = l => { const m = /^(\d{4}-\d{2}-\d{2})-/.exec(String(l?.id ?? '')); return m ? new Date(`${m[1]}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
/** The open-trades view in one plain line (2026-12-31): why a trade here can differ from today's call, and how far the lot could move today. */
export function bookPlain(b) {
  if (!b?.ok || !(b.q?.length === 5)) return null;
  return `${b.total} trades opened on earlier days are still held, so one here can point the other way to today's call on the same market. On nine in ten days like this one, all of them together would end between ${fmtR(b.q[0])} and ${fmtR(b.q[4])} by 22:00 (R = one trade's full stop distance).`;
}
export function bookWords(b) {
  if (!b?.ok) return null;
  const [lo, , , , hi] = b.q, [ilo, , , , ihi] = b.independent.q, cm = b.comovement;
  const together = cm == null ? '' : cm > 1.15 ? ` The trades move together: the book's range is ${cm.toFixed(1)} times what it would be if they moved independently, so they add to each other's risk rather than offset it.`
    : cm < 0.85 ? ` The trades partly offset each other: the book's range is ${cm.toFixed(1)} times what independent trades would give.` : ' The trades neither stack up nor offset much: the book is about as wide as independent trades would make it.';
  return `Every R here is at the trade's own size in the book: a half-size trade that gains one full stop distance counts as +0.50R. Nine in ten of ${b.n.toLocaleString('en-GB')} past sessions, each counted by how like today it was, end the book between ${fmtR(lo)} and ${fmtR(hi)} by 22:00 (independent trades: ${fmtR(ilo)} to ${fmtR(ihi)}).${together} ` +
    `At least one stop is reached in ${pctW(b.pAnyStop)} of them, two or more in ${pctW(b.pTwoStops)} (independent: ${pctW(b.independent.pAnyStop)} and ${pctW(b.independent.pTwoStops)}). ` +
    `${b.covered} of ${b.total} open trades are covered. These are trades opened on earlier days and still held, not today's calls: a market whose card reads FLAT or no call today can have a long or short here until its stop or its holding period ends. It says how wide, never which way.`;
}

/**
 * The book river: top, the book's rest-of-today outcome in R as a glowing histogram (shared dates), with the independent
 * version outlined over it; below, one row per trade: its stop odds today as a bar, its distance to the stop in sigma.
 * opts as drawRiver: { C, fade, reveal, font, compact }.
 */
export function drawBook(ctx, box, b, opts = {}) {
  const C = { tx: 'white', tx2: 'gray', acc: 'steelblue', gold: 'goldenrod', up: 'seagreen', dn: 'indianred', ...(opts.C ?? {}) };
  const fade = opts.fade ?? 1, reveal = Math.max(0, Math.min(1, opts.reveal ?? 1)), fs = opts.font ?? 11, compact = !!opts.compact, F = `${fs}px ui-monospace,monospace`;
  ctx.save(); ctx.textBaseline = 'middle';
  if (!b?.ok) { ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = `${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.fillText(b?.error ?? 'Reading the book...', box.x + box.w / 2, box.y + box.h / 2); ctx.restore(); return; }
  const legs = [...b.legs].sort((a, c) => c.pStop - a.pStop), rowH = fs * 1.9, nRows = Math.min(legs.length, Math.max(3, Math.floor((box.h * 0.48) / rowH)));
  const top = box.y + fs * 4.2, histH = box.h - (top - box.y) - nRows * rowH - fs * 6.6, left = box.x + (compact ? 6 : 10), right = box.x + box.w - (compact ? 6 : 10);
  const lo = b.hist?.lo ?? Math.min(...b.fine), hi = b.hist?.hi ?? Math.max(...b.fine), pad = (hi - lo) * 0.04 || 1, x0 = lo - pad, x1 = hi + pad;
  const X = r => left + (r - x0) / (x1 - x0) * (right - left), base = top + histH;
  // title
  ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = `600 ${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'left';
  ctx.fillText('THE SWING BOOK\'S OPEN TRADES · opened on earlier days, still held · the rest of today together', left, box.y + fs);
  ctx.font = F; ctx.fillStyle = C.tx2; ctx.fillText(`${b.covered} of ${b.total} trades · ${b.n.toLocaleString('en-GB')} shared past sessions · effective ${Math.round(b.ess)} · in R, each trade at its own size · being scored, not yet calibrated`, left, box.y + fs * 2.4);
  // the joint distribution: a lit curve over a soft fill; the independent one as a dashed gold line
  const sm = m => m.map((v, i) => 0.25 * (m[i - 1] ?? v) + 0.5 * v + 0.25 * (m[i + 1] ?? v));   // light smoothing: the bins carry sampling noise
  const H = b.hist ? { ...b.hist, joint: sm(b.hist.joint), independent: sm(b.hist.independent) } : null, curve = (mass, scale) => {
    const pts = mass.map((m, i) => [X(H.lo + (i + 0.5) / mass.length * (H.hi - H.lo)), base - m / scale * histH * reveal]);
    return [[X(H.lo), base], ...pts, [X(H.hi), base]];
  };
  const path = pts => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); } ctx.lineTo(...pts.at(-1)); };
  if (H) {
    const scale = Math.max(...H.joint, ...H.independent, 1e-9), pj = curve(H.joint, scale), pi = curve(H.independent, scale);
    const g = ctx.createLinearGradient(0, top, 0, base); g.addColorStop(0, C.acc); g.addColorStop(1, 'transparent');
    ctx.globalAlpha = fade * 0.45; ctx.fillStyle = g; path(pj); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (const [a, lw] of [[0.12, 9], [0.25, 4], [0.95, 1.6]]) { ctx.globalAlpha = fade * a; ctx.strokeStyle = C.acc; ctx.lineWidth = lw; path(pj); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]); path(pi); ctx.stroke(); ctx.setLineDash([]);
  }
  // axis, zero, the 5/95 marks
  ctx.globalAlpha = fade * 0.5; ctx.strokeStyle = C.tx2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, base + 0.5); ctx.lineTo(right, base + 0.5); ctx.stroke();
  if (x0 < 0 && x1 > 0) { ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = C.tx; ctx.beginPath(); ctx.moveTo(X(0), top - fs * 0.3); ctx.lineTo(X(0), base + 4); ctx.stroke(); ctx.fillStyle = C.tx; ctx.textAlign = 'left'; ctx.fillText('0 = the book now', X(0) + 5, top + fs * 0.2); }
  ctx.font = F;
  for (const [r, lab] of [[b.q[0], '5%'], [b.q[4], '95%']]) { ctx.globalAlpha = fade; ctx.strokeStyle = C.acc; ctx.beginPath(); ctx.moveTo(X(r), base - histH * 0.95); ctx.lineTo(X(r), base + 4); ctx.stroke(); ctx.fillStyle = C.acc; ctx.textAlign = 'center'; ctx.fillText(`${lab} ${fmtR(r)}`, X(r), base + fs * 1.1); }
  ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.textAlign = 'left';
  ctx.fillText(compact ? 'glow = together · dashed = independent' : 'glow = the trades on the same past dates (moving together)   dashed gold = the same trades drawn independently', left, base + fs * 2.4);
  // the legs: stop odds today
  let y = base + fs * 5.4;
  const nameW = compact ? fs * 7 : fs * 14, barX = left + nameW, barW = (right - barX) * (compact ? 0.55 : 0.6);
  ctx.globalAlpha = fade * 0.8; ctx.fillStyle = C.tx2; ctx.fillText('chance of reaching the stop before 22:00', barX, y - rowH * 0.55);
  for (const l of legs.slice(0, nRows)) {
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.textAlign = 'left'; ctx.fillText(`${l.side > 0 ? 'LONG' : 'SHORT'} ${l.inst}`.slice(0, compact ? 12 : 16), left, y); if (!compact && openedOn(l)) { ctx.fillStyle = C.tx2; ctx.fillText(openedOn(l), left + fs * 9, y); }
    ctx.globalAlpha = fade * 0.25; ctx.fillStyle = C.tx2; ctx.fillRect(barX, y - fs * 0.45, barW, fs * 0.9);
    ctx.globalAlpha = fade * 0.9; ctx.fillStyle = l.already ? C.tx2 : l.pStop >= 0.2 ? C.gold : C.acc; ctx.fillRect(barX, y - fs * 0.45, barW * Math.min(1, l.pStop) * reveal, fs * 0.9);
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.fillText(l.already ? 'already past its stop' : `${pctW(l.pStop)}  ·  stop ${l.toStopSigma.toFixed(1)} sigma away`, barX + barW + fs, y);
    y += rowH;
  }
  if (legs.length > nRows) { ctx.globalAlpha = fade * 0.7; ctx.fillStyle = C.tx2; ctx.fillText(`+ ${legs.length - nRows} more (lower stop odds)`, left, y); }
  ctx.restore();
}

// ── the valley (Helix 3D, jarvisViewRiver3D.js): how densely the past sessions pass each price at each quarter-hour ────────
/**
 * Density of the paths across price at every future slot: rows = slots k+1..88, columns = nz price cells over [p0, p1].
 * A Gaussian kernel per path point (Silverman width, at least 1.5 cells), each row scaled so its total is 1; `peak` = the largest cell overall.
 * Pure (no DOM), so the 3D view and its test share it.
 */
export function densityGrid(d, nz = 64, range = null) {
  const paths = d?.paths ?? []; if (!paths.length) return null;
  const [p0, p1] = range ?? priceRange(d), span = p1 - p0 || 1, rows = [], bw = 1.5;
  const nSlot = paths[0].pts.length;
  let peak = 0;
  for (let s = 0; s < nSlot; s++) {
    const row = new Float64Array(nz), cs = paths.map(p => (p.pts[s] - p0) / span * (nz - 1));
    const mu = cs.reduce((a, x) => a + x, 0) / cs.length, sd = Math.sqrt(cs.reduce((a, x) => a + (x - mu) ** 2, 0) / cs.length);
    const h = Math.max(bw, 1.06 * sd * cs.length ** -0.2);              // Silverman's rule: smooth hills, not sampling grain
    for (const c of cs) {
      const lo = Math.max(0, Math.floor(c - 3 * h)), hi = Math.min(nz - 1, Math.ceil(c + 3 * h));
      for (let j = lo; j <= hi; j++) row[j] += Math.exp(-0.5 * ((j - c) / h) ** 2);
    }
    let tot = 0; for (const v of row) tot += v;
    if (tot > 0) for (let j = 0; j < nz; j++) { row[j] /= tot; if (row[j] > peak) peak = row[j]; }
    rows.push(row);
  }
  return { rows, nz, p0, p1, k: d.k, peak };
}

// ── the scorecard: the prereg's five checks as one picture (GET /api/multiverse/scorecard) ─────────────────────────────────
/** Each check's state, from the scorecard reply. Pure: the view, the Helix report and the test share it. state: PASS FAIL WAIT DEV LIVE */
export function scorecardGates(s) {
  const g = (state, line) => ({ state, line });
  const dev = r => (r?.dev || r?.devFile);
  const out = {};
  const re = s?.realism;
  out.q1 = !re ? g('WAIT', 'not run on the real libraries yet') : g(dev(re) ? 'DEV' : re.gate?.pass ? 'PASS' : 'FAIL',
    `${Math.round((re.gate?.auc_share ?? 0) * 100)}% of markets fool the detector (AUC < 0.60), ${Math.round((re.gate?.acf_share ?? 0) * 100)}% keep volatility clustering (need 80% each)`);
  const or = s?.oracle;
  out.q2 = !or?.gate ? g('WAIT', 'not run yet') : g(dev(or) ? 'DEV' : or.gate.passed ? 'PASS' : 'FAIL',
    `clean study false alarms ${pct1(or.gate.clean_fp)} (need 2-9%), leaky study caught ${pct1(or.gate.leaky_fp)} of the time (need > 50%), true effect ${or.gate.recovered ? 'recovered' : 'not recovered'}`);
  const md = s?.mde?.pooled?.crps_range;
  out.a2 = !md ? g('WAIT', 'the noise floor must be recorded before Q4 is scored') : g(dev(s.mde) ? 'DEV' : 'LIVE',
    `two near-identical clocks differ by ${sk(md.skill)} (95% ${sk(md.ci[0])} to ${sk(md.ci[1])}): the smallest skill this test can see`);
  const wf = s?.walkforward;
  const cov = wf?.coverage90_pooled;
  out.q3 = cov == null ? g('WAIT', 'not scored yet') : g(dev(wf) ? 'DEV' : cov >= 0.87 && cov <= 0.93 ? 'PASS' : 'FAIL',
    `the 90% band held the close ${pct1(cov)} of the time (need 87-93%)`);
  const p = wf?.pooled?.crps_range;
  const q4ok = p && p.skill >= 0.01 && p.ci[0] > 0 && p.share_inst_positive >= 2 / 3 && p.half1 > 0 && p.half2 > 0;
  out.q4 = !p ? g('WAIT', 'not scored yet') : g(dev(wf) ? 'DEV' : q4ok ? 'PASS' : 'FAIL',
    `${sk(p.skill)} better than the clock on the range still to come (95% ${sk(p.ci[0])} to ${sk(p.ci[1])}), positive on ${Math.round(p.share_inst_positive * 100)}% of markets (need +1%, CI above 0, two thirds, both halves)`);
  const days = s?.forward?.days ?? [], need = s?.need ?? 60;
  const fr = days.filter(d => Number.isFinite(d.skillRange));
  const mean = fr.length ? fr.reduce((a, d) => a + d.skillRange, 0) / fr.length : null;
  out.q5 = !fr.length ? g('WAIT', `no scored sessions yet (verdict after ${need})`) : g(fr.length >= need ? 'LIVE' : 'WAIT',
    `${fr.length} of ${need} sessions scored; average skill so far ${sk(mean)} (not a verdict until ${need})`);
  return out;
}
const pct1 = v => (Number.isFinite(v) ? `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%` : '?');
const sk = v => (Number.isFinite(v) ? `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)}%` : '?');

/** Plain words: one line per check. */
export function scorecardWords(s) {
  const G = scorecardGates(s), name = { q1: 'Q1 realism', q2: 'Q2 oracle', a2: 'A2 noise floor', q3: 'Q3 coverage', q4: 'Q4 skill', q5: 'Q5 forward' };
  return Object.entries(G).map(([k, v]) => `${name[k]}: ${v.state === 'WAIT' ? 'waiting' : v.state === 'DEV' ? 'dev data only' : v.state === 'LIVE' ? 'recorded' : v.state}. ${v.line}.`).join(' ') + ' In plain words: AUC is how often a detector can tell made-up paths from real ones, 0.50 = it cannot; a skill of +1% = 1% less error than simply using the time of day; the oracle check plants a known effect and a known leak to see that the test finds the first and catches the second.';
}

/**
 * The scorecard: six panels (Q1 realism dots, Q2 oracle bars, A2 noise floor, Q3 PIT histogram, Q4 skill per market with the
 * pooled interval, Q5 the forward record as a running line), each with a state chip. opts: { C, fade, reveal, font, compact }.
 */
export function drawScorecard(ctx, box, s, opts = {}) {
  const C = { tx: 'white', tx2: 'gray', acc: 'steelblue', gold: 'goldenrod', up: 'seagreen', dn: 'indianred', ...(opts.C ?? {}) };
  const fade = opts.fade ?? 1, reveal = Math.max(0, Math.min(1, opts.reveal ?? 1)), fs = opts.font ?? 11, compact = !!opts.compact, F = `${fs}px ui-monospace,monospace`;
  ctx.save(); ctx.textBaseline = 'middle';
  if (!s?.ok) { ctx.globalAlpha = fade; ctx.fillStyle = C.tx2; ctx.font = `${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.fillText(s?.error ?? 'Reading the scorecard...', box.x + box.w / 2, box.y + box.h / 2); ctx.restore(); return; }
  const G = scorecardGates(s), chipC = { PASS: C.up, FAIL: C.dn, WAIT: C.tx2, DEV: C.gold, LIVE: C.acc };
  ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = `600 ${fs + 2}px ui-monospace,monospace`; ctx.textAlign = 'left';
  ctx.fillText('THE SCORECARD · is the multiverse honest?', box.x + 10, box.y + fs);
  ctx.font = F; ctx.fillStyle = C.tx2; ctx.fillText('five checks written down before any result · green pass · red fail · grey waiting', box.x + 10, box.y + fs * 2.4);
  const cols = compact ? 2 : 3, rows = Math.ceil(6 / cols), top = box.y + fs * 3.6, gap = fs, pw = (box.w - 20 - gap * (cols - 1)) / cols, ph = (box.h - (top - box.y) - gap * (rows - 1) - 4) / rows;
  const panels = [['q1', 'Q1 · does it look like real markets?'], ['q2', 'Q2 · does the lie detector work?'], ['a2', 'A2 · the noise floor'],
    ['q3', 'Q3 · is the 90% band right 90% of the time?'], ['q4', 'Q4 · better than a plain clock?'], ['q5', 'Q5 · the live record']];
  panels.forEach(([k, title], i) => {
    const px = box.x + 10 + (i % cols) * (pw + gap), py = top + Math.floor(i / cols) * (ph + gap), st = G[k];
    ctx.globalAlpha = fade * 0.07; ctx.fillStyle = C.tx; ctx.fillRect(px, py, pw, ph);
    ctx.globalAlpha = fade * 0.9; ctx.fillStyle = chipC[st.state]; ctx.fillRect(px, py, 3, ph);
    ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.font = `600 ${fs}px ui-monospace,monospace`; ctx.textAlign = 'left'; ctx.fillText(title, px + 10, py + fs);
    const chip = st.state === 'WAIT' ? 'WAITING' : st.state === 'LIVE' ? 'RECORDED' : st.state === 'DEV' ? 'DEV ONLY' : st.state;
    ctx.font = `700 ${fs}px ui-monospace,monospace`; const cw = ctx.measureText(chip).width + 12;
    ctx.globalAlpha = fade * 0.2; ctx.fillStyle = chipC[st.state]; ctx.fillRect(px + pw - cw - 6, py + fs * 0.25, cw, fs * 1.5);
    ctx.globalAlpha = fade; ctx.fillStyle = chipC[st.state]; ctx.textAlign = 'center'; ctx.fillText(chip, px + pw - cw / 2 - 6, py + fs);
    const plot = { x: px + 12, y: py + fs * 2.3, w: pw - 24, h: ph - fs * 6.8 };
    ctx.font = F; ctx.textAlign = 'left';
    PANEL[k](ctx, plot, s, { C, fade, reveal, fs });
    wrap(ctx, st.line, px + 10, py + ph - fs * 2.4, pw - 20, fs * 1.2, 2, C.tx2, fade);
  });
  ctx.restore();
}

function wrap(ctx, text, x, y, w, lh, maxLines, color, fade) {
  const words = String(text).split(' '); let line = '', n = 0;
  ctx.fillStyle = color; ctx.globalAlpha = fade * 0.9; ctx.textAlign = 'left';
  for (let i = 0; i < words.length; i++) {
    const t = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(t).width > w && line) { if (n === maxLines - 1) { ctx.fillText(`${line}…`, x, y + n * lh); return; } ctx.fillText(line, x, y + n * lh); n++; line = words[i]; } else line = t;
  }
  if (line) ctx.fillText(line, x, y + n * lh);
}
const empty = (ctx, b, C, fade, msg = 'waiting for the run') => { ctx.globalAlpha = fade * 0.6; ctx.fillStyle = C.tx2; ctx.textAlign = 'center'; ctx.fillText(msg, b.x + b.w / 2, b.y + b.h / 2); ctx.textAlign = 'left'; };
const hline = (ctx, b, y, color, fade, dash = [4, 4], lab = null) => { ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke(); ctx.setLineDash([]); if (lab) { ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.fillText(lab, b.x + b.w, y - 7); ctx.textAlign = 'left'; } };
const glowDot = (ctx, x, y, r, color, fade) => { ctx.globalCompositeOperation = 'lighter'; for (const [a, rr] of [[0.15, r * 2.6], [0.35, r * 1.6], [1, r]]) { ctx.globalAlpha = fade * a; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); } ctx.globalCompositeOperation = 'source-over'; };

const PANEL = {
  // Q1: every market's detector AUC as a dot on 0.4..0.8, the 0.60 line; dot colour = ACF inside the band
  q1(ctx, b, s, { C, fade, reveal, fs }) {
    const ins = Object.entries(s.realism?.insts ?? {}); if (!ins.length) return empty(ctx, b, C, fade);
    const X = a => b.x + (Math.min(0.8, Math.max(0.4, a)) - 0.4) / 0.4 * b.w;
    ctx.globalAlpha = fade * 0.12; ctx.fillStyle = C.dn; ctx.fillRect(X(0.6), b.y, b.x + b.w - X(0.6), b.h);
    ctx.globalAlpha = fade * 0.8; ctx.strokeStyle = C.dn; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(0.6), b.y); ctx.lineTo(X(0.6), b.y + b.h); ctx.stroke(); ctx.setLineDash([]);
    ins.sort((a, c) => a[1].auc - c[1].auc).forEach(([name, v], i) => {
      const y = b.y + 6 + (i + 0.5) / ins.length * (b.h - 12) * reveal;
      glowDot(ctx, X(v.auc), y, Math.max(2, Math.min(4, b.h / ins.length / 2.5)), v.acf_inside ? C.acc : C.gold, fade);
    });
    ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.textAlign = 'left'; ctx.fillText('0.40 fools it', b.x, b.y + b.h + fs * 0.9);
    ctx.textAlign = 'right'; ctx.fillText('caught 0.80', b.x + b.w, b.y + b.h + fs * 0.9); ctx.textAlign = 'center'; ctx.fillStyle = C.dn; ctx.fillText('0.60', X(0.6), b.y + b.h + fs * 0.9); ctx.textAlign = 'left';
  },
  // Q2: false-alarm and catch rates as bars: clean at 0, half and full effect; leaky at 0; the 2-9% band
  q2(ctx, b, s, { C, fade, reveal, fs }) {
    const r = s.oracle?.results; if (!r?.clean) return empty(ctx, b, C, fade);
    const ks = Object.keys(r.clean).sort((a, c) => +a - +c);
    const bars = [...ks.map((k, i) => [i === 0 ? 'clean: none' : `clean: ${+k * 100}%`, r.clean[k].reject_rate, i === 0 ? 'fp' : 'pow']), ['leaky', r.leaky?.['0.0']?.reject_rate ?? null, 'leak']];
    const bw = b.w / bars.length, Y = v => b.y + b.h - v * b.h;
    ctx.globalAlpha = fade * 0.15; ctx.fillStyle = C.up; ctx.fillRect(b.x, Y(0.09), b.w, Y(0.02) - Y(0.09));
    hline(ctx, b, Y(0.05), C.tx2, fade, [2, 3]);
    bars.forEach(([lab, v, kind], i) => {
      if (v == null) return;
      const x = b.x + i * bw + bw * 0.18, w = bw * 0.64, col = kind === 'fp' ? (v >= 0.02 && v <= 0.09 ? C.up : C.dn) : kind === 'leak' ? (v > 0.5 ? C.up : C.dn) : C.acc;
      ctx.globalAlpha = fade * 0.85; ctx.fillStyle = col; ctx.fillRect(x, Y(v * reveal), w, b.y + b.h - Y(v * reveal));
      ctx.globalAlpha = fade; ctx.fillStyle = C.tx; ctx.textAlign = 'center'; ctx.fillText(`${Math.round(v * 100)}%`, x + w / 2, Math.max(b.y + fs * 0.6, Math.min(Y(v) - fs * 0.7, b.y + b.h - fs * 0.7)));
      ctx.fillStyle = C.tx2; ctx.fillText(lab.length * fs * 0.62 > bw ? lab.split(':')[0] : lab, x + w / 2, b.y + b.h + fs * 0.9);
    });
    ctx.textAlign = 'left';
  },
  // A2: the clock-vs-clock interval drawn on a skill axis: the band any real skill must clear
  a2(ctx, b, s, { C, fade, fs }) {
    const md = s.mde?.pooled?.crps_range; if (!md) return empty(ctx, b, C, fade, 'recorded before Q4 is scored');
    const lim = Math.max(0.03, Math.abs(md.ci[0]) * 1.6, Math.abs(md.ci[1]) * 1.6), X = v => b.x + (v + lim) / (2 * lim) * b.w, y = b.y + b.h * 0.5;
    ctx.globalAlpha = fade * 0.25; ctx.fillStyle = C.gold; ctx.fillRect(X(md.ci[0]), b.y + b.h * 0.2, X(md.ci[1]) - X(md.ci[0]), b.h * 0.6);
    ctx.globalAlpha = fade * 0.6; ctx.strokeStyle = C.tx2; ctx.beginPath(); ctx.moveTo(X(0), b.y); ctx.lineTo(X(0), b.y + b.h); ctx.stroke();
    glowDot(ctx, X(md.skill), y, 4, C.gold, fade);
    ctx.globalAlpha = fade * 0.8; ctx.fillStyle = C.tx2; ctx.textAlign = 'center'; ctx.fillText(sk(-lim), X(-lim) + fs * 2, b.y + b.h + fs * 0.9); ctx.fillText('0', X(0), b.y + b.h + fs * 0.9); ctx.fillText(sk(lim), X(lim) - fs * 2, b.y + b.h + fs * 0.9);
    ctx.fillStyle = C.gold; ctx.fillText('noise', X(md.skill), b.y + b.h * 0.12); ctx.textAlign = 'left';
  },
  // Q3: the PIT histogram (flat = honest); bars over a dashed uniform line; tails tall = band too narrow
  q3(ctx, b, s, { C, fade, reveal, fs }) {
    const h = s.walkforward?.pit_hist; if (!h?.length) return empty(ctx, b, C, fade);
    const tot = h.reduce((a, v) => a + v, 0) || 1, mx = Math.max(...h.map(v => v / tot), 0.15), bw = b.w / h.length, Y = v => b.y + b.h - v / mx * b.h * 0.92;
    h.forEach((v, i) => { const f = v / tot; ctx.globalAlpha = fade * 0.8; ctx.fillStyle = Math.abs(f - 0.1) > 0.02 ? C.gold : C.acc; ctx.fillRect(b.x + i * bw + 1, Y(f * reveal), bw - 2, b.y + b.h - Y(f * reveal)); });
    hline(ctx, b, Y(0.1), C.tx, fade, [4, 4], 'flat = honest');
    ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.fillText('where the close landed in the cloud: low', b.x, b.y + b.h + fs * 0.9); ctx.textAlign = 'right'; ctx.fillText('high', b.x + b.w, b.y + b.h + fs * 0.9); ctx.textAlign = 'left';
  },
  // Q4: skill per market as bars round zero, the +1% bar, the pooled interval as a lit band
  q4(ctx, b, s, { C, fade, reveal, fs }) {
    const pi = Object.entries(s.walkforward?.per_inst ?? {}).map(([k, v]) => [k, v.crps_range]).filter(([, v]) => Number.isFinite(v)).sort((a, c) => c[1] - a[1]);
    const p = s.walkforward?.pooled?.crps_range; if (!pi.length || !p) return empty(ctx, b, C, fade);
    const lim = Math.max(0.03, ...pi.map(([, v]) => Math.abs(v))) * 1.1, Y = v => b.y + b.h / 2 - v / lim * b.h / 2, bw = b.w / pi.length;
    ctx.globalAlpha = fade * 0.18; ctx.fillStyle = C.acc; ctx.fillRect(b.x, Y(p.ci[1]), b.w, Y(p.ci[0]) - Y(p.ci[1]));
    hline(ctx, b, Y(0.01), C.up, fade, [4, 4], '+1% needed'); hline(ctx, b, Y(0), C.tx2, fade, []);
    pi.forEach(([k, v], i) => { const y0 = Y(0), y1 = Y(v * reveal); ctx.globalAlpha = fade * 0.85; ctx.fillStyle = v > 0 ? C.up : C.dn; ctx.fillRect(b.x + i * bw + 0.5, Math.min(y0, y1), Math.max(1, bw - 1), Math.abs(y1 - y0)); });
    ctx.globalAlpha = fade; ctx.fillStyle = C.acc; ctx.textAlign = 'left'; ctx.fillText(`pooled ${sk(p.skill)}`, b.x + 2, Y(p.ci[1]) - fs * 0.6);
    ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.fillText(`${pi[0][0]} best`, b.x, b.y + b.h + fs * 0.9); ctx.textAlign = 'right'; ctx.fillText(`${pi.at(-1)[0]} worst`, b.x + b.w, b.y + b.h + fs * 0.9); ctx.textAlign = 'left';
  },
  // Q5: each scored session's skill as a dot, the running average as a lit line, the 60-session finish line
  q5(ctx, b, s, { C, fade, reveal, fs }) {
    const days = (s.forward?.days ?? []).filter(d => Number.isFinite(d.skillRange)), need = s.need ?? 60;
    if (!days.length) return empty(ctx, b, C, fade, `first score after 22:00 · verdict after ${need} sessions`);
    const n = Math.max(need, days.length), lim = Math.max(0.1, ...days.map(d => Math.abs(d.skillRange))) * 1.1, X = i => b.x + (i + 0.5) / n * b.w, Y = v => b.y + b.h / 2 - v / lim * b.h / 2;
    hline(ctx, b, Y(0), C.tx2, fade, []);
    ctx.globalAlpha = fade * 0.5; ctx.strokeStyle = C.tx2; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(X(need - 1), b.y); ctx.lineTo(X(need - 1), b.y + b.h); ctx.stroke(); ctx.setLineDash([]);
    const m = Math.ceil(days.length * reveal); let run = 0; const pts = [];
    for (let i = 0; i < m; i++) { const v = days[i].skillRange; run += v; pts.push([X(i), Y(run / (i + 1))]); ctx.globalAlpha = fade * 0.55; ctx.fillStyle = v > 0 ? C.up : C.dn; ctx.beginPath(); ctx.arc(X(i), Y(v), 2, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter';
    for (const [a, lw] of [[0.15, 6], [0.9, 1.6]]) { ctx.globalAlpha = fade * a; ctx.strokeStyle = C.acc; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 1;
    ctx.globalAlpha = fade * 0.75; ctx.fillStyle = C.tx2; ctx.fillText('dots = each day · line = running average', b.x, b.y + b.h + fs * 0.9); ctx.textAlign = 'right'; ctx.fillText(`${need}`, X(need - 1), b.y + b.h + fs * 0.9); ctx.textAlign = 'left';
  },
};
