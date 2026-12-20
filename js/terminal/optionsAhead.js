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
  + 'the option levels were null against placebo levels beside them, and whether these reach numbers are well calibrated has never been scored. '
  + 'Nothing here says price will stop, turn or hold anywhere.';

/** Levels at the same price are one level with both names (a strike that is call wall and put wall). */
export function mergeWalls(walls = []) {
  const by = new Map();
  for (const w of walls) {
    if (!fin(w?.price)) continue;
    const k = Math.round(w.price * 2) / 2, g = by.get(k);
    if (!g) { by.set(k, { ...w, types: [w.type].filter(Boolean) }); continue; }
    if (w.type && !g.types.includes(w.type)) g.types.push(w.type);
    if ((w.calibrated ?? 0) > (g.calibrated ?? 0)) { g.calibrated = w.calibrated; g.medBarsToTouch = w.medBarsToTouch; }
  }
  return [...by.values()].sort((a, b) => b.price - a.price);
}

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
export function dayAheadHtml(R, { ref = null, width = 860, horizon = DEFAULT_H } = {}) {
  if (!R?.ok) return `<p class="muted" style="margin:0">The day-ahead map is unavailable${R?.error ? `: ${esc(R.error)}` : ''}.</p>`;
  const steps = R.cone?.steps ?? [], anchor = R.anchor;
  const win = priceWindow(anchor, steps);
  if (!win || !steps.length) return '<p class="muted" style="margin:0">The path simulation returned no cone for this market.</p>';

  const W = Math.max(560, width), H = 380, L = 68, T = 20, B = 34, Rr = 150;
  const x1 = W - Rr, hm = R.horizonMin || 60;
  const X = m => L + Math.min(m, hm) / hm * (x1 - L);
  const Y = p => T + (win.hi - p) / (win.hi - win.lo) * (H - T - B);
  const tAt = i => (i + 1) * (hm / Math.max(steps.length, 1));
  const dp = ref ?? anchor;

  // the two bands, drawn widest first
  const band = (up, dn, fill, op) => {
    const top = steps.map((s, i) => `${i ? 'L' : 'M'}${X(tAt(i)).toFixed(1)},${Y(s[up]).toFixed(1)}`).join('');
    const bot = steps.map((s, i) => `${X(tAt(steps.length - 1 - i)).toFixed(1)},${Y(s[dn]).toFixed(1)}`).reverse().join('L');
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
  const walls = mergeWalls(R.walls).filter(w => (w.calibrated ?? 0) >= 0.03 && w.price >= win.lo && w.price <= win.hi).slice(0, 10);
  for (const w of walls) {
    const y = Y(w.price), c = Math.max(0, Math.min(1, w.calibrated ?? 0));
    const bars = fin(w.medBarsToTouch) ? w.medBarsToTouch : null;
    const xEnd = bars == null ? x1 : X(bars * (hm / Math.max(steps.length, 1)));
    const r = 3 + c * 5;
    h += `<line x1="${L}" x2="${xEnd.toFixed(1)}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--pur)" stroke-width="1" opacity="${(0.25 + c * 0.5).toFixed(2)}"/>`
      + `<circle cx="${xEnd.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="var(--pur2)" opacity="${(0.4 + c * 0.5).toFixed(2)}">`
      + `<title>${esc(`${px(w.price, dp)} · ${(w.types ?? []).join(' / ') || 'level'} · ${Math.round(c * 100)}% of simulated paths reach it${bars != null ? ` · typically after ${Math.round(bars * (hm / Math.max(steps.length, 1)))} min` : ''}`)}</title></circle>`
      + `<text x="${x1 + 6}" y="${(y + 4).toFixed(1)}" fill="var(--tx2)" font-size="10.5">${px(w.price, dp)} <tspan fill="var(--tx3)">${Math.round(c * 100)}%</tspan></text>`;
  }
  // time axis
  for (const m of [0, hm / 2, hm]) h += `<text x="${X(m).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="var(--tx3)" font-size="10">${m === 0 ? 'now' : `+${Math.round(m)}m`}</text>`;

  const lab = HORIZONS.find(x => x.h === pickHorizon(horizon))?.label ?? '';
  return `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Where the simulated paths put price over the ${esc(lab)}">${h}</svg>`
    + `<div class="ob-key"><span><i style="background:var(--blue);opacity:.22"></i>half the simulated paths</span><span><i style="background:var(--blue);opacity:.14"></i>three quarters</span><span><i style="background:var(--pur2)"></i>an option level, sized by how often paths reach it</span></div>`
    + `<p class="ob-note muted">${esc(AHEAD_NOTE)}</p>`;
}
