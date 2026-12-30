// js/core/releaseBook.js: CORE BRAIN, layer 1 reader of THE RELEASE BOOK (owner, 2026-12-14: "across every asset ... so we know what a Canadian CPI release does,
// even if small"). The book (analysis/output/release-book/release_book.json, built by scripts/release-book/, forge/RELEASE_BOOK_PREREG.md, Evidence Book `release-book`,
// VALIDATED in sample 2016-01 to 2025-04) holds, for 329 release series x 34 markets: the first 30 minutes against an ordinary half hour, and which way each market went
// after beats and after misses, with a direction 'stated' only when n >= 8 each side, Fisher BH q <= 0.10 across all 2,207 tested cells, and the same sign in both halves.
// Moves are measured from the last close BEFORE the release minute: they describe how the print was priced, not a move anyone could join (post-release-momentum-pooled NULL).
//
// This file: load the book once, and answer "what does this release do" for one release. Pure apart from loadBook (one file read). Tested in js/core/releaseBook.test.mjs.

import { readFile } from 'node:fs/promises';

export const BOOK_PATH = new URL('../../analysis/output/release-book/release_book.json', import.meta.url);
let cache = null;
/** The book, read once per process (null when the file is missing). */
export async function loadBook() {
  if (cache) return cache;
  try { cache = indexBook(JSON.parse(await readFile(BOOK_PATH, 'utf8'))); } catch { cache = null; }
  return cache;
}

const key = (country, event) => `${String(country ?? '').toUpperCase()}|${String(event ?? '').trim().toLowerCase().replace(/\s*\((?:[a-z]{3,9}|q[1-4])\)\s*$/i, '')}`;
/** { built, window, cells: Map(key -> cells[]) , series: Map(key -> series) }. */
export function indexBook(book) {
  const cells = new Map(), series = new Map();
  for (const c of book?.cells ?? []) { const k = key(c.country, c.event); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c); }
  for (const s of book?.series ?? []) series.set(key(s.country, s.event), s);
  return { built: book?.built ?? null, window: book?.window ?? null, cells, series };
}

/** The book's country for a currency (the euro area is filed as EU). */
export const BOOK_COUNTRY = { USD: 'US', EUR: 'EU', GBP: 'GB', JPY: 'JP', AUD: 'AU', NZD: 'NZ', CAD: 'CA', CHF: 'CH' };
/** The markets a currency's release is read on, in order of preference. */
export const HOME = { USD: ['EURUSD', 'USDJPY', 'GOLD', 'NQ', 'SPX500'], EUR: ['EURUSD', 'DE30'], GBP: ['GBPUSD', 'UK100'], JPY: ['USDJPY'], AUD: ['AUDUSD'], NZD: ['NZDUSD'], CAD: ['USDCAD'], CHF: ['USDCHF'] };
export const NAME = { EURUSD: 'EUR/USD', USDJPY: 'USD/JPY', GBPUSD: 'GBP/USD', AUDUSD: 'AUD/USD', NZDUSD: 'NZD/USD', USDCAD: 'USD/CAD', USDCHF: 'USD/CHF', GOLD: 'gold', NQ: 'the Nasdaq', SPX500: 'the S&P 500',
  US30: 'the Dow', US2000: 'the Russell 2000', DE30: 'the DAX', UK100: 'the FTSE 100' };
export const nameOf = k => NAME[k] ?? (/^[A-Z]{6}$/.test(k) ? `${k.slice(0, 3)}/${k.slice(3)}` : k);

/**
 * What the book says for one release: { series, cells (home markets that have a cell), pick (the cell to speak), stated (every market with a stated direction) } or null.
 * The pick: a home market with a stated direction (lowest q), else the home market with the largest first half hour against usual.
 */
export function bookFor(B, { ccy, event, also = [] } = {}) {
  if (!B?.cells) return null;
  const country = BOOK_COUNTRY[ccy] ?? ccy;
  for (const ev of [event, ...(also ?? []).map(a => a?.event ?? a)].filter(Boolean)) {
    const all = B.cells.get(key(country, ev)); if (!all?.length) continue;
    const home = HOME[ccy] ?? [], cells = all.filter(c => home.includes(c.instrument));
    const stated = all.filter(c => c.direction === 'stated').sort((a, b) => (a.q ?? 1) - (b.q ?? 1));
    const homeStated = stated.filter(c => home.includes(c.instrument));
    const pick = homeStated[0] ?? [...(cells.length ? cells : all)].sort((a, b) => (b.size?.x30 ?? 0) - (a.size?.x30 ?? 0))[0] ?? null;
    return { event: ev, series: B.series.get(key(country, ev)) ?? null, cells, stated, pick };
  }
  return null;
}

const share = (k, n) => `${k} times out of ${n}`;
/** The words for one release from the book: { size, cases: [{ case, n, up, down, m30, unit, text }], lines, market } (empty when the book has nothing). */
export function bookLines(hit, { beatWord = 'above forecast', missWord = 'below forecast' } = {}) {
  const out = { size: null, cases: [], lines: [], market: null };
  const p = hit?.pick; if (!p) return out;
  const mk = nameOf(p.instrument), since = String(hit.series?.first ?? '').slice(0, 4);
  out.market = p.instrument;
  if (p.size?.x30 > 0) out.size = { key: p.instrument, x30: p.size.x30, n: p.n };
  if (p.size?.x30 >= 1.3) out.lines.push(`Its first half hour has run about ${p.size.x30} times an ordinary half hour in ${mk} (${p.n} releases${since ? ` since ${since}` : ''}).`);
  else if (p.size?.x30 > 0) out.lines.push(`Its first half hour has been about the size of an ordinary half hour in ${mk} (${p.n} releases${since ? ` since ${since}` : ''}): it rarely moves much.`);
  if (p.direction === 'stated') {
    for (const [k, s, w] of [['hot', p.beat, beatWord], ['cold', p.miss, missWord]]) {
      if (!(s?.n > 0)) continue;
      const up = s.up >= s.down, kk = Math.max(s.up, s.down);
      out.cases.push({ case: k, n: s.n, up: s.up, down: s.down, m30: s.m30, unit: 'bp', text: `After a print ${w}, ${mk} ${up ? 'rose' : 'fell'} in the first 30 minutes ${share(kk, s.n)}.` });
    }
    out.lines.push(...out.cases.map(c => c.text));
    const also = hit.stated.filter(c => c.instrument !== p.instrument).slice(0, 3).map(c => nameOf(c.instrument));
    if (also.length) out.lines.push(`It has also moved ${also.join(', ').replace(/, ([^,]*)$/, ' and $1')} consistently.`);
  } else if (p.tested) {
    out.lines.push(`Beats and misses have not moved ${mk} a consistent way in the first half hour (${p.beat?.n ?? 0} beats, ${p.miss?.n ?? 0} misses on file).`);
  } else {
    out.lines.push(`Too few beats and misses against a forecast are on file to say which way it has moved ${mk}.`);
  }
  return out;
}

// ── HOW MUCH THE HOME CURRENCY USUALLY MOVES (2026-12-30, register row release-home-moves, scripts/release-book/home_moves.py) ──
// The same prints and the same measure as the book, on the home currency's main pair only: the size after 30 minutes and by 21:00 London, for every print and split by above,
// in line with and below forecast. Size first; the direction is a count with its interval. It ends where the book ends (April 2025).
export const HOME_PATH = new URL('../../analysis/output/release-book/home_moves.json', import.meta.url);
let homeCache = null;
export function indexHome(doc) { return { window: doc?.window ?? null, by: new Map((doc?.series ?? []).map(s => [key(s.country, s.event), s])) }; }
/** The home-pair sizes, read once per process (null when the file is missing). */
export async function loadHomeMoves() { if (homeCache) return homeCache; try { homeCache = indexHome(JSON.parse(await readFile(HOME_PATH, 'utf8'))); } catch { homeCache = null; } return homeCache; }
const sizeOf = x => (x ? [x.med, x.lo, x.hi] : null), upOf = x => (x?.ci ? [x.rose, x.of, ...x.ci] : null);
/** For the calendar's rows: { window, series: { id: entry }, rows: { rowKey: id } }, each series once. A row whose release the study never measured is simply absent. */
export function homeMovesFor(H, B, rows) {
  const out = { window: H?.window ?? null, series: {}, rows: {} }; if (!H) return out;
  for (const r of rows ?? []) {
    if (!r.key) continue;
    const k = [r.ratedAs, r.event].filter(Boolean).map(n => key(r.country, n)).find(x => H.by.has(x)); if (!k) continue;
    // the Fed minutes carry no figure (2026-12-30, home_moves_minutes.py): a row without a number passes only when its series was measured without forecasts
    if ((r.numberless || !['release', 'decision'].includes(r.kind)) && H.by.get(k).noForecast !== H.by.get(k).n) continue;
    out.rows[r.key] = k; if (out.series[k]) continue;
    const s = H.by.get(k), c = x => ({ n: x.n, m30: sizeOf(x.m30), close: sizeOf(x.close), nClose: x.close?.n ?? 0, up30: upOf(x.m30), upClose: upOf(x.close) });
    out.series[k] = { pair: s.pair, ccy: s.ccy, n: s.n, first: s.first, last: s.last, ord30: s.ord30, ordClose: s.ordClose, all: c(s.all), above: c(s.above), inline: c(s.inline), below: c(s.below), with: s.with,
      stated: B?.cells?.get(k)?.find(x => x.instrument === s.pair)?.direction === 'stated' };
  }
  return out;
}
