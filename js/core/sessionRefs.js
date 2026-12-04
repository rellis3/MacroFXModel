// js/core/sessionRefs.js: CORE BRAIN, layer 1. Dataset: SESSION REFERENCES (per instrument, today's London day: the day open, the Asia range,
// the London and New York session highs and lows, the 08:00 London open, and yesterday's high / low / close and the week open).
//
// WHY THIS FILE EXISTS (2026-12-04, kanban "Session references"). A map of the live code found the same reference computed in many places with
// DIFFERENT definitions (about 7 Asia ranges: 00:00-06:00 or 00:00-07:00 London, 21:00-08:59 UTC, 22:00 UTC + 6h, wicks or 5-minute bodies;
// 4 "London opens": 07:00 UTC H1, 08:00 London M1, 08:00 London last M5 close, 07:00 London; prior day on the 17:00 New York day or the London day).
// Owner rule: a reader never changes meaning. So this dataset does not pick one: it holds each NAMED definition exactly as its live readers
// compute it (DEFS below, with who reads it), from one pull of the day's minute bars, and its compare checks the core against those readers.
// Readers switch to the core only for the definition they already use.
//
// Values come from the same functions the readers use: OANDA M1 mid, complete bars (js/volBacktestEngine.js fetchM1Range), the D1 bars at the
// default 17:00 New York alignment (fetchD1) through js/marketLive.js refLevels. Pure: the server hands in the bars; no fetch, no clock (now passed).
// Tested in js/core/sessionRefs.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { refLevels, sessionOf } from '../marketLive.js';

export const DATASET = 'session-refs', VERSION = 'core-sr-1';
// the instruments of the 07:00 digest's Asia read (server.js _DIGEST_INSTR_SYM), the first live reader compared
export const INSTRUMENTS = { EURUSD: 'EUR_USD', GBPUSD: 'GBP_USD', USDJPY: 'USD_JPY', AUDUSD: 'AUD_USD', USDCAD: 'USD_CAD', GOLD: 'XAU_USD', NQ: 'NAS100_USD', SPX500: 'SPX500_USD' };

/** The definitions held: id -> what it is and which live code reads it that way. */
export const DEFS = {
  dayOpen: { what: 'open of the first complete M1 bar at or after 00:00 London', readers: ['daily brief session_open (volBacktestEngine fetchSessionOpenLondon)', 'intraday-prob shadow', 'trade-plan shadow'] },
  asia0006: { what: 'Asia 00:00-06:00 London: M1 wick high / low, the session open and latest close (one pull from 00:00 London to min(06:00, now))', readers: ['07:00 Telegram digest and /api/asia-today (server.js _asiaRangeToday)'] },
  asia0007: { what: 'Asia by London wall hour 00:00-07:00: M1 wick high / low', readers: ['/api/market-live .sess.asia (js/marketLive.js)', 'level-scenario shadow Asia levels (js/levelReach.js)'] },
  london0712: { what: 'London by wall hour 07:00-12:00: M1 wick high / low', readers: ['/api/market-live .sess.london', 'level-scenario shadow London levels'] },
  ny12: { what: 'New York by London wall hour from 12:00 (after 21:00 counts as New York): M1 wick high / low', readers: ['/api/market-live .sess.ny'] },
  open0800: { what: 'open of the first M1 bar at or after 08:00 London, before 09:00', readers: ['desk score windowFor (js/deskScore.js)', 'desk update since-08:00 (js/deskUpdate.js)'] },
  prior: { what: 'yesterday on the 17:00 New York day (OANDA D, re-dated): high, low, close, and the week open', readers: ['/api/market-live .ref (js/marketLive.js refLevels)', 'daily brief prev_day (server.js _briefPrevDay)'] },
};
// held elsewhere on purpose, listed so the map is in one place: QMR's 21:00-08:59 UTC H1 overnight and 07:00 UTC H1 London open (server.js nqGate),
// levelsV2's 22:00 UTC + 6h body range, the TDE's first-bar + 6h body range, the ccy-strength 08:00 London last-M5 close.

export const QUALITY = [
  { id: 'bars', what: 'the day has minute bars (a market day)', warn: 'none (closed or the pull failed)' },
  { id: 'order', what: 'every high at or above its low, every price finite and positive', fail: 'one is not (withheld)' },
  { id: 'nest', what: 'Asia 00:00-06:00 sits inside Asia 00:00-07:00 (same bars, one hour shorter)', warn: 'it does not (the two pulls disagree)' },
  { id: 'prior', what: 'yesterday is within 4 days of today', warn: 'older (a long holiday, or the D pull is stale)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const hl = bars => { if (!bars?.length) return null; let hi = -Infinity, lo = Infinity; for (const b of bars) { if (b.high > hi) hi = b.high; if (b.low < lo) lo = b.low; } return hi > -Infinity && lo < Infinity ? { high: hi, low: lo } : null; };

/**
 * One instrument's references. m1: complete M1 bars { time (s), open, high, low, close } from 00:00 London to now; asiaBars: the separate
 * 00:00 London -> min(06:00, now) pull exactly as the digest makes it (null when it is not yet 00:30); d1: fetchD1 bars; date: London date.
 */
export function refsOf({ m1 = [], asiaBars = null, d1 = null, date, midSec, nowSec }) {
  const out = { date, partial: {} };
  out.dayOpen = m1.length ? m1[0].open : null;
  // asia0006: the digest's own arithmetic (server.js _asiaRangeToday), copied unchanged; atr and the band stay with the digest
  if (asiaBars?.length) {
    const h = hl(asiaBars); const open = asiaBars[0].open, last = asiaBars[asiaBars.length - 1].close;
    out.asia0006 = h ? { high: h.high, low: h.low, open, last, netPct: open > 0 ? 100 * (last - open) / open : null, rangePct: open > 0 ? 100 * (h.high - h.low) / open : null } : null;
  } else out.asia0006 = null;
  out.partial.asia0006 = nowSec < midSec + 6 * 3600;
  const bySess = { asia: [], london: [], ny: [] };
  for (const b of m1) bySess[sessionOf(b.time * 1000)].push(b);
  out.asia0007 = hl(bySess.asia); out.partial.asia0007 = nowSec < midSec + 7 * 3600;
  out.london0712 = hl(bySess.london); out.partial.london0712 = nowSec < midSec + 12 * 3600;
  out.ny12 = hl(bySess.ny); out.partial.ny12 = true;
  const o8 = m1.find(b => b.time >= midSec + 8 * 3600 && b.time < midSec + 9 * 3600);
  out.open0800 = o8 ? o8.open : null;
  out.prior = d1 ? refLevels(d1, date) : null;
  return out;
}

export function qualityOf(r, now = Date.now()) {
  const prices = [r.dayOpen, r.open0800, r.asia0006?.high, r.asia0006?.low, r.asia0007?.high, r.asia0007?.low, r.london0712?.high, r.london0712?.low, r.ny12?.high, r.ny12?.low,
    r.prior?.pdh, r.prior?.pdl, r.prior?.pdc].filter(v => v != null);
  const pairs = [r.asia0006, r.asia0007, r.london0712, r.ny12].filter(Boolean);
  const badOrder = pairs.filter(p => !(p.high >= p.low)).length + (r.prior && !(r.prior.pdh >= r.prior.pdl) ? 1 : 0);
  const badPx = prices.filter(v => !fin(v) || v <= 0).length;
  const a6 = r.asia0006, a7 = r.asia0007;
  const priorAgeD = r.prior?.pdDate ? (Date.parse(`${r.date}T12:00:00Z`) - Date.parse(`${r.prior.pdDate}T12:00:00Z`)) / 864e5 : null;
  return Q.item([
    Q.rule('bars', r.dayOpen != null, 'warn', 'no minute bars today'),
    Q.rule('order', badOrder === 0 && badPx === 0, 'fail', `${badOrder} high below its low, ${badPx} prices not finite and positive`),
    a6 && a7 ? Q.rule('nest', a6.high <= a7.high && a6.low >= a7.low, 'warn', `Asia 00-06 ${a6.low}-${a6.high} outside Asia 00-07 ${a7.low}-${a7.high}`) : null,
    priorAgeD != null ? Q.rule('prior', priorAgeD <= 4, 'warn', `yesterday is ${r.prior.pdDate}, ${priorAgeD} days back`) : null,
  ]);
}

/** The core store from { byInst: { NAME: refsOf input } } built by the server, plus pull errors. */
export function coreStore({ byInst = {}, errors = {}, date, midSec } = {}, now = Date.now()) {
  const instruments = {}, qItems = {};
  for (const [name, input] of Object.entries(byInst)) {
    const r = refsOf({ ...input, date, midSec, nowSec: Math.floor(now / 1000) }), qi = qualityOf(r, now); qItems[name] = qi;
    instruments[name] = qi.status === 'fail' ? { date, withheld: qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : r;
  }
  const any = Object.values(instruments).some(r => r.dayOpen != null);
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: Object.keys(instruments).length > 0, version: VERSION, builtAt: new Date(now).toISOString(),
    asOf: midSec ? new Date(midSec * 1000).toISOString() : null, stale: !any, staleWhy: any ? null : 'no minute bars today (market closed, or the pulls failed)',
    sources: [{ id: 'oanda-m1', label: 'OANDA M1 mid, complete bars, 00:00 London to now (js/volBacktestEngine.js fetchM1Range); Asia 00-06 pulled exactly as the digest does' },
      { id: 'oanda-d1', label: 'OANDA D at 17:00 New York (fetchD1), through js/marketLive.js refLevels' }],
    data: { date, defs: DEFS, instruments, errors },
    notes: ['Each reference is a named definition copied from its live readers (defs[*].readers); the dataset does not choose between them. partial = the session has not ended yet.'] });
}

/**
 * Compare against the live readers: /api/asia-today (the digest's Asia 00-06 high / low, exact), /api/market-live markets[*].ref (yesterday and
 * the week open, exact) and markets[*].sess (Asia / London / New York, served in u from its open: compared after converting the core prices to
 * the same u, to its 2 decimals). market-live's open is the book card's forecast open where it has one, so only its session sizes are compared.
 */
export function compare(core, { asiaToday = null, marketLive = null } = {}, now = Date.now()) {
  const rows = [], add = (ccy, measure, way, a, b, tol = 0) => rows.push({ ccy, measure, way, core: a ?? null, other: b ?? null,
    diff: fin(a) && fin(b) ? +(a - b).toFixed(8) : null, verdict: a == null || b == null ? 'missing' : Math.abs(a - b) <= tol + 1e-12 ? 'agree' : 'differ' });
  for (const [name, r] of Object.entries(core?.data?.instruments ?? {})) {
    if (r.withheld) continue;
    const at = asiaToday?.instruments?.[name];
    if (at && r.asia0006) { add(name, 'asia 00-06 high', 'asia-today', r.asia0006.high, at.high); add(name, 'asia 00-06 low', 'asia-today', r.asia0006.low, at.low); }
    const m = marketLive?.markets?.[name];
    if (m?.ref && r.prior) for (const k of ['pdh', 'pdl', 'pdc', 'wo']) add(name, `prior ${k}`, 'market-live', r.prior[k], m.ref[k]);
    if (m?.sess && fin(m.open) && fin(m.u) && m.u > 0) {
      const U = p => (fin(p) ? +((p - m.open) / m.u).toFixed(2) : null);
      for (const [s, k] of [['asia', 'asia0007'], ['london', 'london0712'], ['ny', 'ny12']]) {
        if (!m.sess[s] || !r[k]) continue;
        add(name, `${s} high (u)`, 'market-live', U(r[k].high), m.sess[s].hiU, 0.011); add(name, `${s} low (u)`, 'market-live', U(r[k].low), m.sess[s].loU, 0.011);
      }
    }
  }
  const byWay = {};
  for (const r of rows) { const w = (byWay[r.way] ??= { agree: 0, differ: 0, missing: 0 }); w[r.verdict]++; }
  const agree = rows.filter(r => r.verdict === 'agree').length, differ = rows.filter(r => r.verdict === 'differ').length;
  return { dataset: DATASET, version: VERSION, builtAt: new Date(now).toISOString(), rows, byWay,
    ways: { 'asia-today': '/api/asia-today (server.js _asiaRangeToday: the 07:00 digest Asia)', 'market-live': '/api/market-live (js/marketLive.js: sessions by London wall hour, live ticks included; yesterday via refLevels)' },
    summary: { checks: rows.length, agree, differ, missing: rows.length - agree - differ } };
}
