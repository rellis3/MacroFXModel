/**
 * The Options tab's THROUGH-THE-DAY panel, ported from OI Lab v2 card 05g (owner, 2026-12-22).
 *
 * Two heat maps on one price axis: dealer gamma at each strike, and the hedge the CLOCK ALONE forces at each strike,
 * both stepped forward in 15-minute columns over the next 7.5 hours. Built from the stored CME book
 * (js/hedgingBooks.js cmeBookContracts) and js/gammaGreeks.js bsGamma / bsCharm - the same maths OI Lab uses, not a copy.
 *
 * WHAT THIS IS, AND IS NOT. Price and implied vol are HELD FIXED across the columns: the only thing that changes is time
 * to expiry. So the right-hand columns are not a forecast of the day - they are what the book becomes if nothing else
 * moves. That is arithmetic, and the panel says so rather than letting a heat map imply a prediction.
 *
 * What may be said about each half (js/greekLayers.js GREEKS carries the same words):
 *   gamma  the only layer with a tested link to anything, and that link is a RANGE statement on the EQUITY INDICES
 *          (gex-range-es validated, gex-range underpowered). It carries no direction and does not carry on FX.
 *   charm  "a steady hedging drift into the close and expiry. Untested as a signal." No claim is made from it.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsIntraday.test.mjs.
 */
import { bsGamma, bsCharm } from '../gammaGreeks.js';
import { gammaShort, gammaEvidenceOf } from '../gammaWords.js';
import { bookStamp } from './optionsBook.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (p, ref = p) => (!fin(p) ? '\u2013' : (+p).toFixed(!fin(ref) ? 2 : Math.abs(ref) >= 1000 ? 1 : Math.abs(ref) >= 100 ? 2 : Math.abs(ref) < 10 ? 4 : 2));
const empty = what => `<p class="muted" style="margin:0">${esc(what)}</p>`;

/** 15-minute columns, 7.5 hours ahead: the shape OI Lab uses. */
export const NT = 31, NP = 61;
const STEP = 15 / (60 * 24 * 365);          // a quarter hour, in years
const TFLOOR = 30 * 60e3 / (365 * 864e5);   // never let the clock reach zero

/**
 * Build the two surfaces. contracts is cmeBookContracts(...).contracts: [{ K, T, iv, oi, cp }].
 * Returns { spot, grid, gamma, charm } with gamma[col][row], or null when the book cannot carry it.
 */
export function buildSurface(contracts, { spot, refMove = null } = {}) {
  if (!Array.isArray(contracts) || !(spot > 0)) return null;
  const rm = fin(refMove) && refMove > 0 ? refMove : spot * 0.01;
  const half = Math.min(0.06, Math.max(0.012, 3 * rm / spot));
  const lo = spot * (1 - half), hi = spot * (1 + half);
  if (!(hi > lo)) return null;
  const grid = Array.from({ length: NP }, (_, i) => lo + (hi - lo) * i / (NP - 1));
  const used = contracts.filter(c => c && c.oi > 0 && c.iv > 0 && c.T > 0 && c.K >= lo && c.K <= hi && (c.cp === 'C' || c.cp === 'P'));
  if (!used.length) return null;
  const gamma = [], charm = [];
  for (let k = 0; k < NT; k++) {
    const gm = new Array(NP).fill(0), ch = new Array(NP).fill(0), dt = k * STEP;
    for (const c of used) {
      if (c.T - dt <= 0) continue;                                   // already expired by this column
      const row = Math.round((c.K - lo) / (hi - lo) * (NP - 1));
      const T = Math.max(TFLOOR, c.T - dt), sg = c.cp === 'C' ? 1 : -1;
      gm[row] += sg * c.oi * bsGamma(spot, c.K, T, c.iv) * spot * 0.01;
      ch[row] += -sg * c.oi * bsCharm(spot, c.K, T, c.iv) * STEP;
    }
    gamma.push(gm); charm.push(ch);
  }
  return { spot, grid, gamma, charm };
}

/** Net value within a narrow band around price, for one column. */
export function atPrice(surface, arr, k) {
  if (!surface?.grid || !arr?.[k]) return 0;
  const { spot, grid } = surface;
  let a = 0;
  grid.forEach((P, i) => { if (Math.abs(P - spot) <= spot * 0.004) a += arr[k][i]; });
  return a;
}

/** ── OI Lab 05g. */
export function surfaceDayHtml(contracts, D, { width = 900, isIndex = false, market = null, gamma = null, now = Date.now() } = {}) {
  if (!Array.isArray(contracts) || !contracts.length) return empty('No CME option book stored for this market, so the day cannot be stepped forward.');
  const S = buildSurface(contracts, { spot: D?.spot, refMove: D?.rm });
  if (!S) return empty('No contracts near price in this book.');

  const W = Math.max(640, width), H = 330, X0 = 70, T0 = 28, B0 = 290;
  const gap = 34, pw = (W - X0 - 14 - gap) / 2, X2 = X0 + pw + gap;
  const cw = pw / NT, rh = (B0 - T0) / NP;
  const mxG = Math.max(1e-12, ...S.gamma.flat().map(Math.abs));
  const mxC = Math.max(1e-12, ...S.charm.flat().map(Math.abs));
  const col = (v, m) => {
    const t = Math.sign(v) * Math.min(1, Math.abs(v) / m) ** 0.55;
    return t >= 0 ? `rgba(var(--uprgb),${t.toFixed(3)})` : `rgba(var(--dnrgb),${(-t).toFixed(3)})`;
  };
  const clockAt = k => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).format(now + k * 15 * 60_000);
  const ys = B0 - (S.spot - S.grid[0]) / (S.grid[NP - 1] - S.grid[0]) * (B0 - T0);
  const panel = (data, x0, m, title) => {
    let h = `<text x="${(x0 + pw / 2).toFixed(0)}" y="14" text-anchor="middle" fill="var(--tx2)" font-size="11">${esc(title)}</text>`
      + `<rect x="${x0.toFixed(1)}" y="${T0}" width="${pw.toFixed(1)}" height="${B0 - T0}" fill="var(--bg)"/>`;
    for (let k = 0; k < NT; k++) {
      for (let i = 0; i < NP; i++) {
        const v = data[k][i];
        if (Math.abs(v) < m * 0.02) continue;
        h += `<rect x="${(x0 + k * cw).toFixed(1)}" y="${(B0 - (i + 1) * rh).toFixed(1)}" width="${(cw + 0.6).toFixed(1)}" height="${(rh + 0.6).toFixed(1)}" fill="${col(v, m)}"/>`;
      }
    }
    for (let k = 0; k <= NT - 1; k += 8) h += `<text x="${(x0 + k * cw).toFixed(1)}" y="${B0 + 15}" text-anchor="middle" fill="var(--tx3)" font-size="10">${clockAt(k)}</text>`;
    h += `<line x1="${x0.toFixed(1)}" x2="${(x0 + pw).toFixed(1)}" y1="${ys.toFixed(1)}" y2="${ys.toFixed(1)}" stroke="var(--gold)" stroke-dasharray="4 4" opacity=".8"/>`;
    return h;
  };
  let h = panel(S.gamma, X0, mxG, 'Dealer gamma at each strike')
    + panel(S.charm, X2, mxC, 'Hedge forced by the clock alone');
  for (let i = 0; i <= 5; i++) {
    const P = S.grid[0] + (S.grid[NP - 1] - S.grid[0]) * i / 5;
    const yy = B0 - (P - S.grid[0]) / (S.grid[NP - 1] - S.grid[0]) * (B0 - T0);
    h += `<text x="${X0 - 6}" y="${(yy + 4).toFixed(1)}" text-anchor="end" fill="var(--tx3)" font-size="10.5">${px(P, S.spot)}</text>`;
  }

  const k3 = Math.min(12, NT - 1);
  const g0 = atPrice(S, S.gamma, 0), g3 = atPrice(S, S.gamma, k3);
  const c0 = atPrice(S, S.charm, 0), c3 = atPrice(S, S.charm, k3);
  const tile = (s, v, n) => `<div class="od-tile"><div class="s">${esc(s)}</div><div class="v">${esc(v)}</div><div class="s" style="letter-spacing:0;text-transform:none">${esc(n)}</div></div>`;
  const tiles = '<div class="od-tiles">'
    + tile('STRIKES WITHIN 0.4% OF THE PRICE', g0 > 0 ? 'long gamma' : 'short gamma', gamma?.state ? `those strikes only; the whole book is ${gammaShort(gamma)}` : 'those strikes only, not the whole book')
    + tile(`THE SAME STRIKES AT ${clockAt(k3)}`, g3 > 0 ? 'long gamma' : 'short gamma', Math.abs(g3) > Math.abs(g0) ? 'bigger as expiry nears' : 'smaller as contracts expire')
    + tile('HEDGE FORCED BY TIME, NOW', c0 > 0 ? 'dealers buy' : 'dealers sell', 'per 15 minutes, with price and vol held still')
    + tile(`HEDGE FORCED BY TIME, ${clockAt(k3)}`, c3 > 0 ? 'dealers buy' : 'dealers sell', Math.sign(c0) === Math.sign(c3) ? 'same side' : 'flips side')
    + '</div>';

  const gammaLine = isIndex
    ? 'Gamma is the only layer here with a tested link, and it is a RANGE statement on the equity indices that carries no direction.'
    : market ? `Nothing is claimed from the gamma sign on this market. ${gammaEvidenceOf(market).line}` : 'Nothing is claimed from the gamma sign on this market: the range effect was tested on FX and did not carry.';
  return tiles
    + `<svg class="ob-svg" viewBox="0 0 ${W} ${H + 24}" width="100%" role="img" aria-label="Dealer gamma and the decay-forced hedge at each strike through the day">${h}</svg>`
    + '<p class="ob-note muted"><b>Price and implied vol are held fixed across the columns</b>: only the clock moves, so the right-hand side is what this book '
    + 'becomes if nothing else changes, not a forecast of the day. Times are London, starting at the left edge now. Green is positive, red negative; the brightest colour is the largest value on that map. '
    + `${bookStamp(D)} ` + ' The right-hand map is charm, the hedge time alone forces, '
    + `which is <b>untested as a signal</b>. ${esc(gammaLine)}</p>`;
}
