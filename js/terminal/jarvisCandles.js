// js/terminal/jarvisCandles.js: the pure half of Jarvis's CANDLES view: every desk market's session candle so far today, standing in a 3D field, with the DESK'S CALL over each.
// A candle is drawn in units of the market's own usual open-to-close move (forecast.oc_median), so a big move in a quiet market and a big move in a wild one stand level. Green above the floor,
// red hanging below it: what is up and what is down is visible at a glance. The call is a chevron above the candle. DESCRIPTION ONLY: the candle is what has happened.
// ONE VOICE (owner, 2026-11-29: "Jarvis should only show the direction of the desk"): the only direction on the board is the desk book's current card (the morning desk run's card with the
// session updates applied: js/terminal/callOfRecord.js currentCards / callOf, the same call the Desk Terminal shows). Since 2026-12-22 /api/desk-run serves the PUBLIC book, so that
// call is the kept bias system's (js/deskPublic.js): callOf reads it, and the desk's session updates never change it. 2026-12-22 (owner: one bias on the site): the bias engine's
// "agrees / disagrees" evidence line was removed; no row carries an engine read.
import { MARKET_KEYS } from './jarvisMarkets.js';
import './callOfRecord.js';

const INDICES = ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100'], METALS = ['GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM'], OTHER = ['WTI', 'BRENT', 'NATGAS', 'SOYBEAN', 'WHEAT', 'CORN', 'SUGAR', 'BTCUSD'];
const MAJORS = MARKET_KEYS.slice(0, 7), CROSSES = MARKET_KEYS.filter(k => !MAJORS.includes(k) && !INDICES.includes(k) && !METALS.includes(k) && !OTHER.includes(k));
/** The field's rows, front to back. */
export const ROWS = [['FX MAJORS', MAJORS], ['FX CROSSES', CROSSES.slice(0, Math.ceil(CROSSES.length / 2))], ['', CROSSES.slice(Math.ceil(CROSSES.length / 2))], ['INDICES', INDICES], ['METALS', METALS], ['ENERGY, FARM, CRYPTO', OTHER]];
export const CAP = 3;                         // a candle is clipped at three times the market's usual move
const clip = v => Math.max(-CAP, Math.min(CAP, v));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const COR = () => globalThis.callOfRecord;

/**
 * The desk's call per market, exactly as the Desk Terminal shows it: the book's current card (the morning card with the session updates applied, later slots win).
 * run = /api/desk-run (full; or ?summary=1, ratings only), upd = /api/desk-update ({ date, slots, live }). Returns { date, calls: { INST: callOf() } }.
 * No book = no calls: nothing else stands in for the desk.
 */
export function deskCalls(run, upd = null) {
  const head = run?.head; if (!run || run.ok === false || !head || head.ok === false) return { date: null, calls: {} };
  // the ratings-only summary of the PUBLIC run (run.publicVersion, js/deskPublic.js) carries the kept system's call as the rating; a summary without that mark is not read
  const book = head.book?.instruments ?? (head.ratings && run.publicVersion ? Object.fromEntries(Object.entries(head.ratings).map(([k, r]) => [k, { rating: r, call: r === 'REVIEW' ? 'UNAVAILABLE' : r, label: r }])) : null);
  if (!book) return { date: run.date ?? null, calls: {} };
  const same = !!upd && upd.ok !== false && (!upd.date || !run.date || upd.date === run.date), live = same ? (upd.live?.instruments ?? upd.live ?? null) : null;
  const R = COR(), cards = R.currentCards(book, live, same ? upd.slots : null), calls = {};
  for (const [k, c] of Object.entries(cards)) { const x = R.callOf(k, c ?? null); if (x) calls[k] = x; }
  return { date: run.date ?? null, calls };
}

/**
 * One candle per market the feed holds. vol = /api/vol-forecast/live `instruments`; desk = deskCalls().calls (THE direction).
 * Units = multiples of the market's usual open-to-close move. call: +1 long / -1 short / 0 flat / null = no card.
 */
export function candleRows(vol = {}, desk = {}) {
  const out = [];
  for (const k of MARKET_KEYS) {
    const v = vol[k]; if (!v) continue;
    const oc = num(v.oc), oh = num(v.oh), ol = num(v.ol), noise = num(v.forecast?.oc_median);
    if (oc == null || oh == null || ol == null || !(noise > 0)) continue;
    const c = desk?.[k] ?? null, call = c ? c.dir : null, ratio = oc / noise;
    out.push({ key: k, oc, oh, ol, noise, body: clip(ratio), hi: clip(Math.max(oh, oc, 0) / noise), lo: clip(Math.min(-ol, oc, 0) / noise), ratio, tone: Math.abs(ratio) < 0.5 ? 'quiet' : ratio > 0 ? 'up' : 'dn',
      call, haveCall: c != null && call != null, rating: c?.rating ?? null, size: c?.size ?? null, conviction: c?.conviction ?? null, grade: c?.grade ?? null, callSrc: c?.source ?? null, since: c?.since ?? null, was: c?.was ?? null, why: c?.why ?? '',
      // ONE RANGE FIGURE (owner 2026-12-22): the forecast median day range is the ladder's hl_p50 (core vol-forecast), the object the terminal's cards use. The older
      // band (hl_median) is used only when the feed carries no ladder figure, and is then marked so the ranges scene leaves the market out.
      hl: num(v.hl), range: num(v.forecast?.hl_p50) ?? num(v.forecast?.hl_median), range75: num(v.forecast?.hl_p50) != null ? num(v.forecast?.hl_p75) : num(v.forecast?.hl_75), rangeSrc: num(v.forecast?.hl_p50) != null ? 'hl_p50' : 'hl_median' });
  }
  return out;
}

/** The desk's call on a row in words: "long 0.4", "short", "flat", "no card" (callOfRecord.callWord). */
export const callWord = r => COR().callWord(r?.haveCall ? { dir: r.call, size: r.size } : null);

/** The street grid: each row is centred, markets 0.19 apart, rows 0.45 apart, the first row at the front. Returns { key: { x, z, row } }. */
export function candleLayout(keys) {
  const have = new Set(keys), out = {};
  ROWS.forEach(([, ks], ri) => { const row = ks.filter(k => have.has(k)); row.forEach((k, i) => { out[k] = { x: (i - (row.length - 1) / 2) * 0.19, z: (ri - (ROWS.length - 1) / 2) * 0.45, row: ri }; }); });
  return out;
}

/** The 3D box of a candle's body (base on the floor, rising for green, hanging for red) and its wick's two ends. Heights are in world units (0.3 per usual move). */
export function candleBox(c, pos, w = 0.065, k = 0.3) {
  const y0 = 0, y1 = c.body * k, a = Math.min(y0, y1), b = Math.max(y0, y1), x0 = pos.x - w, x1 = pos.x + w, z0 = pos.z - w, z1 = pos.z + w;
  return { pts: [[x0, a, z0], [x1, a, z0], [x1, a, z1], [x0, a, z1], [x0, b, z0], [x1, b, z0], [x1, b, z1], [x0, b, z1]], faces: { top: [4, 5, 6, 7], sides: [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]] }, wick: [[pos.x, c.lo * k, pos.z], [pos.x, c.hi * k, pos.z]], tip: [pos.x, Math.max(b, c.hi * k), pos.z] };
}

/**
 * The board's tally: the day's up / down / quiet candles; the DESK's calls over the markets with a card (long / short / flat; updated = changed at a session update).
 */
export function boardSummary(rows) {
  const s = { n: rows.length, up: 0, dn: 0, quiet: 0, long: 0, short: 0, flat: 0, haveCall: 0, updated: 0 };
  for (const r of rows) {
    if (r.tone === 'up') s.up++; else if (r.tone === 'dn') s.dn++; else s.quiet++;
    if (r.haveCall) { s.haveCall++; if (r.call > 0) s.long++; else if (r.call < 0) s.short++; else if (r.call === 0) s.flat++; if (r.callSrc === 'session update') s.updated++; }
  }
  return s;
}
/** "desk long 3, short 2, flat 9": the one direction tally every Jarvis view shows; '' without a book. */
export const deskTally = bd => (bd?.haveCall ? `calls long ${bd.long}, short ${bd.short}, flat ${bd.flat}` : '');

/** The movers, biggest first by size against the usual move. */
export const topMovers = (rows, n = 5) => [...rows].filter(r => r.tone !== 'quiet').sort((a, b) => Math.abs(b.ratio) - Math.abs(a.ratio)).slice(0, n);
