/**
 * The Options tab's DAY AHEAD panel, ported from OI Lab v2 card 02 (owner, 2026-12-20).
 *
 * A forecast map, not a history chart: price up the side, time ahead across. The band is where the simulated paths put
 * price (the darker half, then three quarters). Each option level is drawn as a line ending at the typical time price
 * first reaches it. Built from /api/oi-reachability, which runs the path simulation server-side.
 *
 * WHAT THIS MAY SAY, and the one thing it must not.
 * The route returns a `calibrated` touch probability per level, and OI Lab draws it as bubble size. Two Evidence Book
 * facts bound what that may be called:
 *   - P(touch) CALIBRATION IS UNTESTED. The prereg that would have scored it (level-types-placebo) was registered and
 *     abandoned without being run: "P(touch) calibration and level shelf life remain untested."
 *   - the option levels themselves are NULL against shifted placebo lines on our own captures, on 3.5 years of gold and
 *     on 6 years of euro.
 * So this panel shows the number as REACHABILITY - how far the simulated paths get, which is a statement about the
 * distance and the volatility, not about the level - and never as a hit rate, a chance of holding, or a signal. The
 * cone is the simulation's own spread; the levels are drawn on top of it as a map.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsAhead.test.mjs.
 */

import { levelsOf, namedAt, bookWords } from '../optionLevels.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (p, ref = p) => (!fin(p) ? '–' : (+p).toFixed(!fin(ref) ? 2 : Math.abs(ref) >= 1000 ? 1 : Math.abs(ref) >= 100 ? 2 : Math.abs(ref) < 10 ? 4 : 2));

/** The horizons OI Lab offers, in the units the route takes. */
export const HORIZONS = [{ h: 12, label: 'next 1 h' }, { h: 48, label: 'next 4 h' }];
export const DEFAULT_H = 12;
export const pickHorizon = h => (HORIZONS.some(x => x.h === +h) ? +h : DEFAULT_H);
export function horizonPillsHtml(active = DEFAULT_H) {
  const a = pickHorizon(active);
  return `<div class="tt-pills" role="group" aria-label="How far ahead">${HORIZONS.map(x =>
    `<button type="button" data-ahead="${x.h}" aria-pressed="${x.h === a}">${esc(x.label)}</button>`).join('')}</div>`;
}

export const AHEAD_NOTE = 'The band is where the simulated paths put price, from this market\'s own volatility. '
  + 'A level\'s number is how often those paths REACH it, which is a statement about distance and volatility, not about the level: '
  + 'the option levels were null against placebo levels beside them. The number is corrected on this market\'s (or its class\'s) past, fitted on one stretch and checked on a later one; the live figures printed here have never been scored afterwards. '
  + 'Nothing here says price will stop, turn or hold anywhere.';

/** Levels at the same price are one level with both names (a strike that is call wall and put wall). */
export function mergeWalls(walls = []) {
  const by = new Map();
  for (const w of walls) {
    if (!fin(w?.price)) continue;
    // one level is one price to a part in ten thousand (2026-12-29: rounding to the half point folded every currency level into one, so EUR/USD drew none of them)
    const k = [...by.keys()].find(x => Math.abs(x / w.price - 1) < 2e-5) ?? w.price, g = by.get(k);
    if (!g) { by.set(k, { ...w, types: [w.type].filter(Boolean) }); continue; }
    if (w.type && !g.types.includes(w.type)) g.types.push(w.type);
    if ((w.calibrated ?? 0) > (g.calibrated ?? 0)) { g.calibrated = w.calibrated; g.medBarsToTouch = w.medBarsToTouch; }
  }
  return [...by.values()].sort((a, b) => b.price - a.price);
}

/** The level's names, short enough for the edge of the drawing: the simulation's own type words where the list gave none. */
const shortType = types => { const t = [...new Set((types ?? []).map(x => ({ call_wall: 'call wall', put_wall: 'put wall', max_pain: 'max pain' }[x] ?? x)))].map(x => x.replace(/, main expiry \S+, /, ', main ').replace(", today's expiry", ' (ends today)').replace(', whole book', ', every expiry').replace(/^Another (call|put) wall/, 'smaller $1 wall')); const two = t.slice(0, 2).join(' + '); return two.length <= 30 ? two + (t.length > 2 ? ` +${t.length - 2}` : '') : t[0] + (t.length > 1 ? ` +${t.length - 1}` : ''); };
/** The vertical window: the wide band, with breathing room, centred on the anchor. */
export function priceWindow(anchor, steps = []) {
  if (!fin(anchor)) return null;
  // the wide band where it exists, else the inner one: a cone carrying only p50 must still draw
  let lo = anchor, hi = anchor;
  for (const s of steps) {
    for (const k of ['p75Dn', 'p50Dn']) if (fin(s?.[k])) lo = Math.min(lo, s[k]);
    for (const k of ['p75Up', 'p50Up']) if (fin(s?.[k])) hi = Math.max(hi, s[k]);
  }
  if (!(hi > lo)) return null;
  const hw = Math.max(hi - anchor, anchor - lo) * 1.7;
  let a = anchor - hw, b = anchor + hw;
  const pad = (b - a) * 0.06;
  return { lo: a - pad, hi: b + pad };
}

/** ── OI Lab 02. R is /api/oi-reachability; ref is a price for the decimals (spot). */
export function dayAheadHtml(R, { ref = null, width = 860, horizon = DEFAULT_H, core = null } = {}) {
  if (!R?.ok) return `<p class="muted" style="margin:0">The day-ahead map is unavailable${R?.error ? `: ${esc(R.error)}` : ''}.</p>`;
  const steps = R.cone?.steps ?? [], anchor = R.anchor;
  const win = priceWindow(anchor, steps);
  if (!win || !steps.length) return '<p class="muted" style="margin:0">The path simulation returned no cone for this market.</p>';

  const W = Math.max(560, width), H = 380, L = 68, T = 20, B = 34, Rr = 250;
  const x1 = W - Rr, hm = R.horizonMin || 60;
  const X = m => L + Math.min(m, hm) / hm * (x1 - L);
  const Y = p => T + (win.hi - p) / (win.hi - win.lo) * (H - T - B);
  const tAt = i => (i + 1) * (hm / Math.max(steps.length, 1));
  const dp = ref ?? anchor;

  // the two bands, drawn widest first. Each starts at the price now and widens: along the top, then back along the bottom
  // (2026-12-29: the bottom edge was reversed twice and drawn left to right, which crossed the band over itself like a bow-tie, widest at "now")
  const band = (up, dn, fill, op) => {
    const top = steps.map((s, i) => `L${X(tAt(i)).toFixed(1)},${Y(s[up]).toFixed(1)}`).join('');
    const bot = steps.map((_, i) => `${X(tAt(steps.length - 1 - i)).toFixed(1)},${Y(steps[steps.length - 1 - i][dn]).toFixed(1)}`).join('L');
    return `<path d="${`M${X(0).toFixed(1)},${Y(anchor).toFixed(1)}`}${top}L${bot}Z" fill="${fill}" opacity="${op}"/>`;
  };
  let h = '';
  if (steps.every(s => fin(s.p75Up) && fin(s.p75Dn))) h += band('p75Up', 'p75Dn', 'var(--blue)', '.14');
  if (steps.every(s => fin(s.p50Up) && fin(s.p50Dn))) h += band('p50Up', 'p50Dn', 'var(--blue)', '.22');

  // price gridlines
  const raw = (win.hi - win.lo) / 6, pw = 10 ** Math.floor(Math.log10(raw || 1)), ff = (raw || 1) / pw;
  const st = (ff < 1.5 ? 1 : ff < 3.5 ? 2 : ff < 7.5 ? 5 : 10) * pw;
  for (let p = Math.ceil(win.lo / st) * st; p <= win.hi; p += st) {
    h += `<line x1="${L}" x2="${x1}" y1="${Y(p).toFixed(1)}" y2="${Y(p).toFixed(1)}" stroke="var(--line)"/>`
      + `<text x="${L - 7}" y="${(Y(p) + 4).toFixed(1)}" text-anchor="end" fill="var(--tx3)" font-size="10.5">${px(p, dp)}</text>`;
  }
  // now
  h += `<line x1="${L}" x2="${x1}" y1="${Y(anchor).toFixed(1)}" y2="${Y(anchor).toFixed(1)}" stroke="var(--gold)" stroke-dasharray="4 4"/>`
    + `<text x="${x1 + 6}" y="${(Y(anchor) + 4).toFixed(1)}" fill="var(--gold)" font-size="10.5">now ${px(anchor, dp)}</text>`;

  // the levels: a line to the typical time it is first reached, then a dot sized by reachability
  // every option level inside the drawn range, from the core's one list where it is given: the simulation prices only the main expiry's walls and max pain, so a level it did not
  // price is drawn faint with no number, and one no path reached says 0%
  const priced = mergeWalls(R.walls).filter(w => w.price >= win.lo && w.price <= win.hi);
  // the main expiry's two simple-count flips stay in the Levels list: drawn here they read as a second and third "gamma flip" beside the site's one (31 Dec 2026)
  const extra = mergeWalls(levelsOf(core).filter(l => !/oi_volume|oi_cluster|hvl|gamma_flip|gex_flip/.test(l.kind)).map(l => ({ price: l.price, type: `${namedAt(l, anchor).short}, ${bookWords(l.book, l)}` }))).filter(w => w.price >= win.lo && w.price <= win.hi);
  for (const e of extra) { const p = priced.find(w => Math.abs(w.price / e.price - 1) < 2e-4); if (p) p.types = e.types; else priced.push({ ...e, unpriced: true }); }
  const walls = priced.sort((a, b) => Math.abs(a.price - anchor) - Math.abs(b.price - anchor)).slice(0, 12).sort((a, b) => b.price - a.price);
  let lastY = -99; const nowY = Y(anchor);
  for (const w of walls) {
    const y = Y(w.price), c = Math.max(0, Math.min(1, w.calibrated ?? 0));
    const bars = fin(w.medBarsToTouch) ? w.medBarsToTouch : null;
    const xEnd = bars == null ? x1 : X(bars * (hm / Math.max(steps.length, 1)));
    const r = 3 + c * 5, clash = Math.abs(y - nowY) < 11 ? (y <= nowY ? nowY - 11 : nowY + 11) : y, ty = Math.max(clash, lastY + 11); lastY = ty;
    h += `<line x1="${L}" x2="${xEnd.toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--pur)" stroke-width="1" opacity="${(0.25 + c * 0.5).toFixed(2)}"/>`
      + `<circle cx="${xEnd.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="var(--pur2)" opacity="${(0.4 + c * 0.5).toFixed(2)}">`
      + `<title>${esc(`${px(w.price, dp)} · ${(w.types ?? []).join(' / ') || 'level'} · ${w.unpriced ? 'not priced by the simulation' : `${Math.round(c * 100)}% of simulated paths reach it`}${bars != null ? ` · typically after ${Math.round(bars * (hm / Math.max(steps.length, 1)))} min` : ''}`)}</title></circle>`
      + `<text x="${x1 + 6}" y="${(ty + 4).toFixed(1)}" fill="var(--tx2)" font-size="10.5">${px(w.price, dp)} <tspan fill="var(--tx3)">${w.unpriced ? '' : `${Math.round(c * 100)}% `}${esc(shortType(w.types))}</tspan></text>`;
  }
  // time axis
  for (const m of [0, hm / 2, hm]) h += `<text x="${X(m).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="var(--tx3)" font-size="10">${m === 0 ? 'now' : `+${Math.round(m)}m`}</text>`;

  const lab = HORIZONS.find(x => x.h === pickHorizon(horizon))?.label ?? '', end = steps.at(-1), at = fin(R.asOf) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).format(R.asOf) : null;
  const half = (u, d) => (fin(end?.[u]) && fin(end?.[d]) ? `${px(end[d], dp)} and ${px(end[u], dp)}` : null), h50 = half('p50Up', 'p50Dn'), h75 = half('p75Up', 'p75Dn');
  const nums = h50 || h75 ? `<p class="mono" style="margin:4px 0;font-size:12.5px">${globalThis.deskStoryInputs?.()?.live?.open === false ? 'The market is shut, so this is for when it opens again. ' : ''}${at ? `${globalThis.deskStoryInputs?.()?.live?.open === false ? `From the last candle, ${px(anchor, dp)}, ` : `From ${px(anchor, dp)} at ${at} London, `}` : ''}${esc(lab)}: ${[h50 ? `half the paths end between ${h50}` : null, h75 ? `three quarters between ${h75}` : null].filter(Boolean).join('; ')}.</p>` : '';
  return `${nums}<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Where the simulated paths put price over the ${esc(lab)}">${h}</svg>`
    + `<div class="ob-key"><span><i style="background:var(--blue);opacity:.22"></i>half the simulated paths</span><span><i style="background:var(--blue);opacity:.14"></i>three quarters</span><span><i style="background:var(--pur2)"></i>an option level, sized by how often paths reach it</span></div>`
    + `<p class="ob-note muted">${esc(AHEAD_NOTE)}</p>`;
}
