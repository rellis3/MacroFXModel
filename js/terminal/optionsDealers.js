/**
 * The Options tab's DEALER panels, ported from OI Lab v2 (owner, 2026-12-20).
 *
 *   greekLayersHtml  OI Lab card 05d, "Greek context"      each Greek layer by strike, switchable
 *   hedgeFlowHtml    OI Lab card 05h, "Dealer hedge flow"  what dealers must trade on the way to each price
 *
 * Both run on the shared cores, not on a copy of their maths: js/greekLayers.js greekLayers() and hedgeFlow(), over the
 * legs js/oi.js oiBookLegs() builds from the stored book. OI Lab draws them at a fixed 1000px into #gkChart / #hfChart
 * with page globals; these take the book and a width and return a string in the terminal's own tokens.
 *
 * WHAT THESE MAY SAY. js/greekLayers.js GREEKS already carries the honest line per layer — gamma is "the only one with a
 * tested link to next-day range", charm is "untested as a signal" — and this file shows that text rather than inventing
 * its own. Two limits are added on top, from the Evidence Book:
 *   - that tested link is a RANGE statement on the EQUITY INDICES (gex-range-es validated, gex-range underpowered), it
 *     carries no direction, and it does not carry on FX. isIndex says which sentence a market gets.
 *   - the hedge-flow schedule is CONTEXT ONLY, and that is a tested result, not an open question. `hedge-flow` is banked
 *     NULL: the size of the schedule does not predict next-day range beyond the gamma sign ("no cell passes ... a tight
 *     null" on 4,501 FX days), and the Evidence Book's instruction is explicit — the card "stays context: no
 *     range-expectation line, no flow-asymmetry filter". So the panel reports the schedule and forecasts nothing from it.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsDealers.test.mjs.
 */
import { GREEKS, greekLayers, hedgeFlow } from '../greekLayers.js';
import { gammaShort, gammaEvidenceOf } from '../gammaWords.js';
import { GRID, bookStamp } from './optionsBook.js';
import { profileLineName } from '../optionLevels.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (p, spot = p) => (!fin(p) ? '–' : (+p).toFixed(!fin(spot) ? 2 : Math.abs(spot) >= 1000 ? 1 : Math.abs(spot) >= 100 ? 2 : Math.abs(spot) < 10 ? 4 : 2));
const empty = what => `<p class="muted" style="margin:0">${esc(what)}</p>`;
/** Big numbers as 1.2k / 3.4M, so a notional fits in a label. */
export function compact(v) {
  if (!fin(v)) return '–';
  const a = Math.abs(v), s = v < 0 ? '-' : '';
  if (a >= 1e9) return `${s}${(a / 1e9).toFixed(1)}bn`;
  if (a >= 1e6) return `${s}${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${s}${(a / 1e3).toFixed(1)}k`;
  return `${s}${a.toFixed(0)}`;
}

/** The layers offered in the picker, in the order OI Lab shows them: the flow Greeks first, then P&L, then the rest. */
export const LAYER_ORDER = ['gex', 'dex', 'vanna', 'charm', 'vex', 'tex', 'oi'];
export const LAYERS = LAYER_ORDER.map(k => GREEKS.find(g => g.key === k)).filter(Boolean);
export const DEFAULT_LAYERS = ['gex', 'dex', 'vanna', 'charm'];
/** Keep only layers that exist, never an empty set (an empty chart would just read as broken). */
export const cleanLayers = keys => {
  const k = (Array.isArray(keys) ? keys : []).filter(x => LAYERS.some(g => g.key === x));
  return k.length ? k : [...DEFAULT_LAYERS];
};

/** The one sentence about what a gamma reading is worth on THIS market. market = the terminal id: gold's own test is quoted on gold (2026-12-29: gold carried the FX sentence here and its own on the card above). */
export function gammaCaveat(isIndex, market = null) {
  if (market && !isIndex) return `On this market nothing is claimed from the gamma sign. ${gammaEvidenceOf(market).line} Every layer below is a description of the book.`;
  return isIndex
    ? 'Gamma is the only layer here with a tested link to anything: the size of the day, on the S&P 500 only. That is a RANGE statement and carries no direction.'
    : 'On this market nothing is claimed from the gamma sign: the range effect was tested on FX and did not carry. Every layer below is a description of the book.';
}

/** The layer picker, in the terminal's pill style. */
export function pickerHtml(active = DEFAULT_LAYERS) {
  const on = new Set(cleanLayers(active));
  return `<div class="tt-pills od-pick" role="group" aria-label="Greek layers">${LAYERS.map(g =>
    `<button type="button" data-glayer="${g.key}" aria-pressed="${on.has(g.key)}" title="${esc(g.text)}">${esc(g.label)}</button>`).join('')}</div>`;
}

/**
 * ── OI Lab 05d: the chosen Greek layers by strike, one column each, bars left/right of a zero line.
 * legsBook is js/oi.js oiBookLegs(entry): { legs, spot, mult, flat }.
 */
export function greekLayersHtml(legsBook, D, { keys = DEFAULT_LAYERS, maxDte = Infinity, width = 760, isIndex = false, size = null, market = null } = {}) {
  if (!legsBook?.legs?.length || !D?.spot) return empty('No per-expiry book stored for this market, so the Greek layers cannot be built.');
  const act = cleanLayers(keys).map(k => LAYERS.find(g => g.key === k));
  // the same bands as Gamma by price level (one grid, so one band has one centre on both)
  const lo = D.spot - GRID.span * D.rm, hi = D.spot + GRID.span * D.rm;
  if (!(hi > lo)) return empty('No usable price range in this book.');
  let G = null;
  try { G = greekLayers(legsBook.legs, legsBook.spot ?? D.spot, { mult: size?.mult ?? legsBook.mult ?? 1, maxDte, lo, hi, flatSigma: legsBook.flat ?? 0.2 }); } catch { /* reported below */ }
  if (!G?.rows?.length) return empty('No strikes near price in this book.');

  const NB = GRID.nb, bw = (hi - lo) / NB;
  const bands = Array.from({ length: NB }, () => ({}));
  for (const r of G.rows) {
    const i = Math.min(NB - 1, Math.max(0, Math.floor((r.strike - lo) / bw)));
    for (const g of act) bands[i][g.key] = (bands[i][g.key] || 0) + (r[g.key] || 0);
  }
  const W = Math.max(560, width), L = 92, R = 14, T = 34, rowH = 15, H = T + NB * rowH + 12;
  const cw = (W - L - R) / act.length;
  const mx = Object.fromEntries(act.map(g => [g.key, Math.max(...bands.map(b => Math.abs(b[g.key] || 0))) || 1]));

  let h = act.map((g, j) => `<text x="${(L + j * cw + cw / 2).toFixed(0)}" y="${T - 18}" text-anchor="middle" fill="var(--tx2)" font-size="11" font-weight="600">${esc(g.label)}</text>`
    + `<line x1="${(L + j * cw + cw / 2).toFixed(1)}" x2="${(L + j * cw + cw / 2).toFixed(1)}" y1="${T - 8}" y2="${H - 10}" stroke="var(--line2)"/>`).join('');
  for (let r = 0; r < NB; r++) {
    const b = NB - 1 - r, y = T + r * rowH, mid = lo + (b + 0.5) * bw;
    const hasSpot = D.spot >= lo + b * bw && D.spot < lo + (b + 1) * bw;
    const any = act.some(g => bands[b][g.key]);
    if (hasSpot) h += `<rect x="0" y="${y}" width="${W}" height="${rowH}" fill="rgba(var(--goldrgb),.08)"/>`;
    if (any || hasSpot) h += `<text x="${L - 8}" y="${y + rowH * 0.72}" text-anchor="end" fill="${hasSpot ? 'var(--gold)' : 'var(--tx3)'}" font-size="10.5">${px(mid, D.spot)}</text>`;
    act.forEach((g, j) => {
      const v = bands[b][g.key] || 0; if (!v) return;
      const cx = L + j * cw + cw / 2, half = cw / 2 * 0.86, w = Math.min(1, Math.abs(v) / mx[g.key]) * half;
      h += `<rect x="${(v >= 0 ? cx : cx - w).toFixed(1)}" y="${y + 3}" width="${w.toFixed(1)}" height="${rowH - 6}" rx="2" fill="${v >= 0 ? 'var(--up)' : 'var(--dn)'}" opacity=".82">`
        + `<title>${esc(`${px(mid, D.spot)} · ${g.label} ${v >= 0 ? 'positive' : 'negative'} (${compact(v)})`)}</title></rect>`;
    });
  }
  // units and scale, layer by layer: the longest bar is the only scale the drawing has
  const UNIT = { gex: `${size?.cur ?? 'money'} of hedging for a move of 1.00 in price`, dex: `${size?.cur ?? 'notional'} of delta held`, oi: 'contracts, calls minus puts' };
  const sum = g => bands.reduce((a, b) => a + (b[g.key] || 0), 0), top = g => bands.reduce((a, b, i) => (Math.abs(b[g.key] || 0) > Math.abs(bands[a][g.key] || 0) ? i : a), 0);
  const legend = act.map(g => { const i = top(g), big = bands[i][g.key] || 0; return `<p class="od-l"><b>${esc(g.label)}</b> — ${esc(g.text)} <span class="muted">Longest bar: ${compact(Math.abs(big))}${UNIT[g.key] ? ` (${esc(UNIT[g.key])})` : ' (model units: compare the bars, not the figure)'} at ${px(lo + (i + 0.5) * bw, D.spot)}, ${big >= 0 ? 'positive' : 'negative'}; all bands here add to ${sum(g) >= 0 ? 'positive' : 'negative'} ${compact(Math.abs(sum(g)))}.</span></p>`; }).join('');
  return `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Greek layers by strike">${h}</svg>`
    + `<div class="od-legend">${legend}</div>`
    + `<p class="ob-note muted">${bookStamp(D)} ${esc(gammaCaveat(isIndex, market))}</p>`;
}

/**
 * ── OI Lab 05h: the hedge-flow schedule. flow(P) is what dealers must trade on the way to P;
 * positive means they BUY into it, negative means they SELL into it.
 * size = { mult, cur } (js/oi.js oiMoneySize): what one future really holds and the currency the amounts are in.
 */
export function hedgeFlowHtml(legsBook, D, { maxDte = Infinity, width = 760, isIndex = false, gamma = null, size = null, market = null } = {}) {
  if (!legsBook?.legs?.length || !D?.spot) return empty('No per-expiry book stored for this market, so the hedge flow cannot be built.');
  const lo = D.spot - 2 * D.rm, hi = D.spot + 2 * D.rm;
  if (!(hi > lo)) return empty('No usable price range in this book.');
  let F = null;
  try { F = hedgeFlow(legsBook.legs, legsBook.spot ?? D.spot, { mult: size?.mult ?? legsBook.mult ?? 1, maxDte, lo, hi, n: 111, flatSigma: legsBook.flat ?? 0.2 }); } catch { /* reported below */ }
  if (!F?.points?.length) return empty('The hedge-flow schedule could not be built from this book.');

  const W = Math.max(560, width), L = 64, R = 108, T = 16, B = 30, H = 300;
  const fl = F.points.map(p => p.flow), mx = Math.max(...fl.map(Math.abs)) || 1;
  const x = p => L + (p - lo) / (hi - lo) * (W - L - R);
  const y = v => T + (1 - (v / mx + 1) / 2) * (H - T - B);
  const path = F.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.price).toFixed(1)},${y(p.flow).toFixed(1)}`).join('');
  // shade the half dealers must BUY into and the half they must SELL into
  const zero = y(0);
  let h = `<rect x="${L}" y="${T}" width="${W - L - R}" height="${zero - T}" fill="var(--up)" opacity=".05"/>`
    + `<rect x="${L}" y="${zero}" width="${W - L - R}" height="${H - B - zero}" fill="var(--dn)" opacity=".05"/>`
    + `<line x1="${L}" x2="${W - R}" y1="${zero}" y2="${zero}" stroke="var(--line2)"/>`
    + `<path d="${path}" fill="none" stroke="var(--pur2)" stroke-width="2"/>`
    + `<line x1="${x(D.spot).toFixed(1)}" x2="${x(D.spot).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--gold)" stroke-dasharray="4 4"/>`
    + `<text x="${x(D.spot).toFixed(1)}" y="${H - B + 14}" text-anchor="middle" fill="var(--gold)" font-size="10.5">price ${px(D.spot, D.spot)}</text>`
    // the scale: the top and bottom of the drawing, in the money the tiles are in
    + `<text x="${L - 6}" y="${T + 10}" text-anchor="end" fill="var(--tx3)" font-size="10">${compact(mx)}</text><text x="${L - 6}" y="${(zero + 3).toFixed(1)}" text-anchor="end" fill="var(--tx3)" font-size="10">0</text><text x="${L - 6}" y="${H - B}" text-anchor="end" fill="var(--tx3)" font-size="10">${compact(mx)}</text>${size?.cur ? `<text x="${L - 6}" y="${T + 24}" text-anchor="end" fill="var(--tx3)" font-size="10">${esc(size.cur)}</text>` : ''}`
    + `<text x="${W - R + 8}" y="${T + 12}" fill="var(--up)" font-size="10.5">dealers BUY</text>`
    + `<text x="${W - R + 8}" y="${H - B - 4}" fill="var(--dn)" font-size="10.5">dealers SELL</text>`;
  for (const t of (F.turns ?? []).slice(0, 4)) {
    if (!fin(t) || t < lo || t > hi) continue;
    h += `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--pur)" stroke-dasharray="2 5" opacity=".8"/>`
      + `<text x="${x(t).toFixed(1)}" y="${T + 11}" text-anchor="middle" fill="var(--pur2)" font-size="10">${px(t, D.spot)}</text>`;
  }
  // the site's headline flip on the same axis, so this schedule's own turning prices are read against it
  const sw = gamma?.state && fin(gamma.switchPrice) ? gamma.switchPrice : null;
  if (sw != null && sw >= lo && sw <= hi) h += `<line x1="${x(sw).toFixed(1)}" x2="${x(sw).toFixed(1)}" y1="${T + 16}" y2="${H - B}" stroke="var(--pur2)" stroke-width="1.5"/><text x="${x(sw).toFixed(1)}" y="${T + 26}" text-anchor="middle" fill="var(--pur2)" font-size="10" font-weight="600">★ whole-book sign change ${px(sw, D.spot)}</text>`;
  for (const p of [lo, hi]) h += `<text x="${x(p).toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--tx3)" font-size="10">${px(p, D.spot)}</text>`;

  const up = F.at(Math.min(hi, D.spot + D.rm)), dn = F.at(Math.max(lo, D.spot - D.rm));
  const amt = v => `${v >= 0 ? 'BUY' : 'SELL'} ${size?.cur ? `${size.cur} ` : ''}${compact(Math.abs(v))}`;
  const tiles = `<div class="od-tiles">`
    + `<div class="od-tile"><div class="s">IF PRICE WERE ${px(Math.min(hi, D.spot + D.rm), D.spot)} NOW</div><div class="v" style="color:${up.flow >= 0 ? 'var(--up)' : 'var(--dn)'}">${amt(up.flow)}</div></div>`
    + `<div class="od-tile"><div class="s">IF PRICE WERE ${px(Math.max(lo, D.spot - D.rm), D.spot)} NOW</div><div class="v" style="color:${dn.flow >= 0 ? 'var(--up)' : 'var(--dn)'}">${amt(dn.flow)}</div></div>`
    + `<div class="od-tile"><div class="s">DEALERS, NOW</div><div class="v">${esc(gammaShort(gamma))}</div></div>`
    + `<div class="od-tile"><div class="s" title="The headline flip of the site: every expiry together, re-priced at each level">GAMMA SIGN CHANGE, WHOLE BOOK</div><div class="v">${sw != null ? px(sw, D.spot) : 'none'}</div></div>`
    + `<div class="od-tile"><div class="s" title="The prices at which this money schedule itself changes from buying to selling, or back. Not the gamma state's sign change.">THIS SCHEDULE TURNS AT</div><div class="v">${(F.turns ?? []).length ? esc((F.turns).slice(0, 2).map(t => px(t, D.spot)).join(' · ')) : 'none in range'}</div></div>`
    + `</div>`;
  return tiles
    + `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="What dealers must trade on the way to each price">${h}</svg>`
    + `<p class="ob-note muted">Money dealers are modelled as having to trade on the way to each price${size?.cur ? `, in ${size.cur}` : ''}, from the book re-priced there as if price moved at once. ${bookStamp(D)}${/^(JPY|CAD|CHF)$/.test(size?.cur ?? '') ? ` Buy and sell are in dollars against the ${size.cur}: the CME future is quoted the other way up, so a buy here is a sale of the future.` : ''} Purple dashes mark where the direction of that trading changes; the solid purple line is the site's headline flip, the whole-book gamma sign change, a different sum. ${esc(gammaCaveat(isIndex, market))} <b>The size of this schedule was tested as a predictor of next-day range and came back null</b> (4,501 FX days, no cell passing), so it is context and nothing here is a range expectation.</p>`;
}

/**
 * ── OI Lab 05c, "Dealer hedging map", folded into the hedge-flow panel rather than shipped as a second card.
 *
 * 05c and 05h answer the same question through the same book: what the dealers must trade as price moves. The only
 * thing 05c adds is a VOL dimension - js/hedgingScenario.js hedgingScenario() re-prices the book at several implied-vol
 * shifts and reports where zero gamma sits in each. A separate panel would have been a near-duplicate of the flow
 * curve, so that dimension lives here instead: the curve at today's vol, the same curve at the other shifts behind it,
 * and where the gamma flip moves as vol changes.
 *
 * Same limits as the rest of the panel. The flip moving is arithmetic from the book, not a forecast of anything.
 */
export function volShiftHtml(sc, D, { width = 760 } = {}) {
  if (!sc?.curves?.length || !sc.grid?.length) return '';
  const W = Math.max(560, width), L = 64, R = 96, T = 14, B = 28, H = 230;
  const g = sc.grid, lo = g[0], hi = g[g.length - 1];
  if (!(hi > lo)) return '';
  const all = sc.curves.flatMap(c => c.hedge ?? []).filter(fin);
  const mx = Math.max(...all.map(Math.abs)) || 1;
  const x = p => L + (p - lo) / (hi - lo) * (W - L - R);
  const y = v => T + (1 - (v / mx + 1) / 2) * (H - T - B);
  const dp2 = p => px(p, D?.spot ?? p);

  const line = c => {
    const now = c.dv === 0;
    const d = (c.hedge ?? []).map((v, i) => `${i ? 'L' : 'M'}${x(g[i]).toFixed(1)},${y(v).toFixed(1)}`).join('');
    return `<path d="${d}" fill="none" stroke="${now ? 'var(--pur2)' : 'var(--blue)'}" stroke-width="${now ? 2 : 1}" opacity="${now ? 1 : 0.42}"${now ? '' : ' stroke-dasharray="3 4"'}/>`;
  };
  let h = `<line x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--line2)"/>`
    + sc.curves.map(line).join('');
  if (fin(D?.spot)) h += `<line x1="${x(D.spot).toFixed(1)}" x2="${x(D.spot).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--gold)" stroke-dasharray="4 4"/>`;
  h += `<text x="${L - 6}" y="${T + 10}" text-anchor="end" fill="var(--tx3)" font-size="10">${compact(mx)}</text><text x="${L - 6}" y="${(y(0) + 3).toFixed(1)}" text-anchor="end" fill="var(--tx3)" font-size="10">0</text><text x="${L - 6}" y="${H - B}" text-anchor="end" fill="var(--tx3)" font-size="10">-${compact(mx)}</text>`;
  for (const p of [lo, hi]) h += `<text x="${x(p).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="var(--tx3)" font-size="10">${dp2(p)}</text>`;

  const rows = sc.curves.map(c => {
    const z = (c.zeroGamma ?? []).map(q => (fin(q) ? q : q?.price)).filter(fin);   // hedgingScenario returns { price, dir, distPct } per crossing, nearest first
    return `<tr><td>${c.dv === 0 ? 'today\u2019s vol' : `${c.dv > 0 ? '+' : ''}${c.dv} vol pts`}</td>`
      + `<td>${z.length ? esc(z.slice(0, 2).map(dp2).join(' · ')) : '<span class="muted">none in range</span>'}</td></tr>`;
  }).join('');

  return `<div class="od-shift"><div class="lbl">If implied vol moves</div>`
    + `<svg class="ob-svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="The hedge requirement at several implied-vol shifts">${h}</svg>`
    + `<table class="ob-t od-ztab"><thead><tr><th>Implied vol</th><th title="Where the hedge of the expiries inside 45 days changes sign, re-priced at this vol. Not the whole-book gamma sign change in the line above, which adds every expiry together.">Sign change, expiries inside 45 days</th></tr></thead><tbody>${rows}</tbody></table>`
    + `<p class="ob-note muted">Solid is today\u2019s vol; the dashed lines are the same book re-priced at the other shifts, for the expiries inside 45 days, counted in futures contracts on the left edge; where the lines lie on top of each other, a change in vol changes the hedge very little. These prices are where the hedge of those expiries alone changes sign, so the "today’s vol" row is a different sum from the whole-book sign change named above (every expiry together) and the two can sit on opposite sides of the price. Where it sits is arithmetic from the book, not a forecast of where vol or price will go.</p></div>`;
}
