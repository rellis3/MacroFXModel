// js/core/marketStats.js: CORE BRAIN, layer 3 (derived). Dataset: MARKET STATS, the stat-trader base rates and today's odds from here.
//
// WHY THIS FILE EXISTS (owner, 2026-12-12: "yeah add to the core"). The market-stats study (forge/MARKET_STATS_PREREG.md, A3 playbook; ledger id
// market-stats, CONTEXT) holds, for 34 markets, how often each session range (Asia, London / New York opening hour, yesterday, Globex, the cash hour
// and opening 15 minutes, the cash day's prior range) gets touched, what follows the first break, how far price goes against first, at what time,
// and 30-minute clock tables of what is still to come. Until now only the market-stats page read them, and it computed today's state in the browser.
// This module is the one calculation: the page, the day card and any system read today's state and its odds through /api/core/market-stats.
//
// WHAT IT IS AND IS NOT. Descriptive base rates with a random-walk benchmark beside every number (CONTEXT). No direction, no trade. The trade templates
// are carried for reference; 9 of 1,460 pass as edge candidates for a pre-registration, none is validated. A reader must show the random walk too.
//
// The live maths (zp, sessionize, adrOf, LSPEC, liveRange) are the page's own functions moved here unchanged (2026-12-12; the page's numbers proved
// identical on production bars before the switch, plans/MARKET_STATS_BOOK.md log). Pure: the server hands in the tables and bars, and the time.
// Tables: analysis/output/market-stats/web/<INST>.json (scripts/market-stats/playbook_summarise.py, rebuilt monthly). Tested in marketStats.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'market-stats', VERSION = 'core-ms-1';
export const WEB_DIR = 'analysis/output/market-stats/web';
export const TABLE_STALE_D = 45;   // rebuilt monthly: a table whose last session is over 45 days old is stale
export const BARS_STALE_MIN = 20;  // on an open market the newest 5-minute bar should be under 20 minutes old
export const STEP = 30;
export const DAYTAG = { L: 'DAY', U: 'RTH' };
export const USED_B = [[0, .4, '<0.4'], [.4, .6, '0.4-0.6'], [.6, .8, '0.6-0.8'], [.8, 1.0, '0.8-1.0'], [1.0, 1.3, '1.0-1.3'], [1.3, 99, '>=1.3']];
export const RANGE_NAMES = { ASIA: 'Asia range (00:00–06:00 London)', LON_IB: 'London opening hour (08:00–09:00)', NY_IB: 'New York opening hour (08:00–09:00 NY)',
  PD: "Yesterday's range", PRECASH: 'Pre-cash range (00:00–08:00 London)', CASH_IB: 'Cash opening hour (08:00–09:00 London)', CASH_PD: "Yesterday's cash range",
  GLOBEX: 'Overnight (Globex) range', RTH_IB: 'Cash opening hour (09:30–10:30 NY)', RTH_OR15: 'Opening 15 minutes (09:30–09:45 NY)', RTH_PD: "Yesterday's cash range (NY)" };
// the day card's market names -> this dataset's (js/core/swingBook.js ASSETS vs the study's instruments)
export const ALIAS = { US500: 'SPX500', NAS100: 'NQ', DE40: 'DE30', XAUUSD: 'GOLD' };
export const instOf = asset => ALIAS[asset] ?? asset;
// OANDA symbols as the Ask agent or a bot may name them (EUR_USD, XAU_USD, NAS100_USD ...)
const OANDA_ALIAS = { XAU_USD: 'GOLD', NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000', DE30_EUR: 'DE30', UK100_GBP: 'UK100' };
/** Any market name (desk, day card or OANDA form) -> this dataset's name. */
export function instFromAny(raw) {
  const u = String(raw ?? '').trim().toUpperCase();
  if (OANDA_ALIAS[u]) return OANDA_ALIAS[u];
  const flat = u.replace(/[_/ ]/g, '');
  return ALIAS[flat] ?? ALIAS[u] ?? (flat === 'XAUUSD' ? 'GOLD' : flat);
}

export const QUALITY = [
  { id: 'table', what: 'a base-rate table is held for the market', fail: 'none (withheld)' },
  { id: 'table-age', what: 'the table’s last session within 45 days (monthly rebuild)', warn: 'older' },
  { id: 'bars', what: 'today’s 5-minute bars arrived', fail: 'none (no live state)' },
  { id: 'bars-age', what: 'the newest 5-minute bar under 20 minutes old while the market is open', warn: 'older (feed late, or the market shut)' },
  { id: 'prices', what: 'every range high at or above its low, every price finite', fail: 'one is not (withheld)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r4 = v => (fin(v) ? Math.round(v * 1e4) / 1e4 : null);

// ── the page's live maths, unchanged ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const FMT = {};
export function zp(tz, sec) {
  const f = (FMT[tz] ??= new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }));
  const p = Object.fromEntries(f.formatToParts(new Date(sec * 1000)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, wd: p.weekday };
}
// bars -> [[date, bars with m (frame minutes) and nym (NY minutes)]], the research's session rules (build_days in scripts/market-stats/run.py)
export function sessionize(bars, fr) {
  const S = new Map();
  for (const b of bars) {
    const p = fr === 'L' ? zp('Europe/London', b.time) : zp('America/New_York', b.time + 6 * 3600);
    if (p.min >= 1320 || p.wd === 'Sat' || p.wd === 'Sun') continue;
    const x = { ...b, m: p.min, nym: fr === 'L' ? zp('America/New_York', b.time).min : null };
    if (!S.has(p.date)) S.set(p.date, []);
    S.get(p.date).push(x);
  }
  return [...S.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
export function adrOf(sess, a, b, skipLast) {
  const v = [];
  for (const [, bs] of sess.slice(0, skipLast ? -1 : undefined)) {
    const xs = bs.filter(x => x.m >= a && x.m < b); if (xs.length < (b - a) / 30 * 0.6) continue;
    v.push((Math.max(...xs.map(x => x.high)) - Math.min(...xs.map(x => x.low))) / xs[0].open * 100);
  }
  return { adr: median(v.slice(-20)), n: Math.min(20, v.length) };
}
export const LSPEC = {
  L: [{ name: 'ASIA', build: [0, 360], ev: [360, 1320], po: 'pre' }, { name: 'LON_IB', build: [480, 540], ev: [540, 1320], po: 'pre', cls: ['FX', 'GOLD'] },
    { name: 'NY_IB', ny: true, ev: [null, 1320], po: 'pre', cls: ['FX', 'GOLD'] }, { name: 'PD', prev: [0, 1320], ev: [0, 1320], po: 'at' },
    { name: 'PRECASH', build: [0, 480], ev: [480, 990], po: 'at', cls: ['EUIDX'] }, { name: 'CASH_IB', build: [480, 540], ev: [540, 990], po: 'pre', cls: ['EUIDX'] },
    { name: 'CASH_PD', prev: [480, 990], ev: [480, 990], po: 'at', cls: ['EUIDX'] }],
  U: [{ name: 'GLOBEX', build: [0, 930], ev: [930, 1320], po: 'at' }, { name: 'RTH_IB', build: [930, 990], ev: [990, 1320], po: 'pre' },
    { name: 'RTH_OR15', build: [930, 945], ev: [945, 1320], po: 'pre' }, { name: 'RTH_PD', prev: [930, 1320], ev: [930, 1320], po: 'at' }],
};
const hi = xs => Math.max(...xs.map(x => x.high)), lo = xs => Math.min(...xs.map(x => x.low));
export function liveRange(sp, B, prev, nowMin) {
  let RH, RL, ev = [...sp.ev];
  if (sp.build || sp.ny) {
    let [a, b] = sp.build || [null, null];
    if (sp.ny) { const f = B.find(x => x.nym >= 480 && x.nym < 540); if (!f) return { status: 'later', note: 'builds 08:00–09:00 New York' }; a = f.m; b = a + 60; ev[0] = b; }
    const xs = B.filter(x => x.m >= a && x.m < b);
    if (!xs.length) return { status: 'later', note: `builds from ${a}` , a, b };
    RH = hi(xs); RL = lo(xs);
    if (nowMin < b) return { status: 'building', RH, RL, a, b };
  } else {
    const xs = (prev || []).filter(x => x.m >= sp.prev[0] && x.m < sp.prev[1]);
    if (!xs.length) return null;
    RH = hi(xs); RL = lo(xs);
  }
  const E = B.filter(x => x.m >= ev[0] && x.m < ev[1]);
  if (!E.length) return { status: 'waiting', RH, RL, ev };
  const pre = B.filter(x => x.m < ev[0]);
  const po = sp.po === 'pre' && pre.length ? pre[pre.length - 1].close : E[0].open;
  const hitH = x => (po < RH ? x.high >= RH : po > RH ? x.low <= RH : true), hitL = x => (po < RL ? x.high >= RL : po > RL ? x.low <= RL : true);
  const iH = E.findIndex(hitH), iL = E.findIndex(hitL);
  const pos = RL < po && po < RH ? 'in' : po >= RH ? 'above' : 'below';
  const last = E[E.length - 1], W = RH - RL, mid = (RH + RL) / 2;
  let state = null;
  if (pos === 'in') state = iH >= 0 && iL >= 0 ? 'both' : iH >= 0 ? 'high' : iL >= 0 ? 'low' : last.close >= mid ? 'none_up' : 'none_dn';
  const advH = iH >= 0 ? Math.max(0, po - lo(E.slice(0, iH + 1))) / W : null, advL = iL >= 0 ? Math.max(0, hi(E.slice(0, iL + 1)) - po) / W : null;
  const done = nowMin >= ev[1];
  return { status: done ? 'closed' : 'active', RH, RL, W, mid, po, pos, iH, iL, E, state, ev, advH, advL, eHi: hi(E), eLo: lo(E) };
}

// ── the odds lookups (the page's liveCard / day-card reads, as data) ──────────────────────────────────────────────────────────────────────────
/** clock time label for a frame minute (U frame minutes run from 18:00 New York) */
export const tlab = (fr, m) => { const t = fr === 'U' ? (m + 1080) % 1440 : m; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}${fr === 'U' ? ' NY' : ''}`; };
const rate = row => (row ? { p: row.rate, rw: row.null, n: row.n, last250: row.r250 ?? null, n250: row.n250 ?? null } : null);
const CLOCK_LABELS = { none_up: ['high later', 'low later'], none_dn: ['high later', 'low later'], high: ['low (other side) later', 'new high beyond today’s'], low: ['high (other side) later', 'new low beyond today’s'] };

/** One range's odds from its live state L (liveRange) and the frame table F. */
export function rangeOdds(name, fr, L, F, tNext, isToday) {
  const R = F.rates, Dd = F.dist, out = {};
  if (L.status === 'building') { out.touchEither = rate(R[`${name}|touch_either|in`]); out.otherAfterFirst = rate(R[`${name}|other_after_first|in`]); return out; }
  if (L.status !== 'active' && L.status !== 'closed') return out;
  if (L.pos !== 'in') {
    const k = L.pos === 'above' ? 'high' : 'low';
    out.backTo = { side: k, ...rate(R[`${name}|touch_${k}|${L.pos}`]) }; out.farSide = rate(R[`${name}|touch_both|${L.pos}`]);
    return out;
  }
  const v = F.clock[`${name}|${tNext}|${L.state}`];
  if (L.status === 'active' && isToday && L.state !== 'both' && v) {
    const lab = CLOCK_LABELS[L.state];
    out.clock = { from: tNext, fromLabel: tlab(fr, tNext), state: L.state, n: v[0], a: { what: lab[0], p: v[1], rw: v[3] }, b: { what: lab[1], p: v[2], rw: v[4] } };
  }
  if (L.state === 'high' || L.state === 'low') {
    const e2 = Dd[`${name}|other_after_first|in|ext_before_W_hit`], brk = L.state === 'high' ? L.RH : L.RL, sg = L.state === 'high' ? 1 : -1;
    if (e2) out.runPastBreak = { medianW: e2.q[1], p75W: e2.q[2], p90W: e2.q[3], p75Px: brk + sg * e2.q[2] * L.W, p90Px: brk + sg * e2.q[3] * L.W,
      soFarW: (L.state === 'high' ? L.eHi - L.RH : L.RL - L.eLo) / L.W };
  } else if (L.state && L.state.startsWith('none')) {
    out.againstFirst = {};
    for (const s of ['high', 'low']) { const a = Dd[`${name}|touch_${s}|in|adverse_W`]; if (a) out.againstFirst[s] = { medianW: a.q[1], p75W: a.q[2] }; }
  }
  return out;
}

const shape = L => { if (!L) return null; const { E, ...x } = L; if (E) { x.tHighMin = L.iH >= 0 ? E[L.iH].m : null; x.tLowMin = L.iL >= 0 ? E[L.iL].m : null; } return x; };

/** Today's state and odds for one market: the page's liveRefresh, as data. table = web/<INST>.json; bars5 / bars30 = /api/desk-bars bars. */
export function liveOf({ inst, cls, table, bars5, bars30, nowSec }) {
  if (!bars5?.length) return null;
  const P = table, lastBar = bars5[bars5.length - 1], px = lastBar.close;
  const frames = (P ? Object.keys(P.frames) : ['L']).sort((a, b) => (a === 'U' ? -1 : 1));
  const out = { inst, cls, px, lastBarTime: lastBar.time, lastBarForming: !!lastBar.forming, frames: {} };
  for (const fr of frames) {
    const F = P?.frames?.[fr], sess = sessionize(bars5, fr), s30 = sessionize(bars30 ?? [], fr);
    if (!sess.length) continue;
    const [date, B] = sess[sess.length - 1], prev = sess.length > 1 ? sess[sess.length - 2][1] : null;
    const isToday = date === (fr === 'L' ? zp('Europe/London', nowSec) : zp('America/New_York', nowSec + 6 * 3600)).date;
    const nowMin = isToday ? B[B.length - 1].m + 5 : 1320;
    const tNext = Math.ceil(nowMin / STEP) * STEP;
    const fo = { date, isToday, nowMin, tNext, tNextLabel: tlab(fr, tNext), day: null, ranges: [] };
    // day clock
    const [da, db] = fr === 'L' ? [0, 1320] : [930, 1320];
    const { adr, n: adrN } = adrOf(s30, da, db, s30.length && s30[s30.length - 1][0] === date);
    const DB = B.filter(x => x.m >= da && x.m < db);
    if (F && DB.length && adr) {
      const Hs = hi(DB), Ls = lo(DB), unit = adr / 100 * DB[0].open, used = (Hs - Ls) / unit;
      const bk = USED_B.find(b => used >= b[0] && used < b[1])[2], fr3 = Hs > Ls ? (px - Ls) / (Hs - Ls) : 0.5, pz = fr3 < 1 / 3 ? 'low' : fr3 > 2 / 3 ? 'high' : 'mid';
      const v = F.clock[`${DAYTAG[fr]}|${tNext}|${bk}|${pz}`];
      fo.day = { window: fr === 'U' ? 'US cash session (09:30–16:00 NY)' : 'London day (00:00–22:00)', high: Hs, low: Ls, open: DB[0].open, rangePct: (Hs - Ls) / DB[0].open * 100,
        adrPct: adr, adrN, unit, used, bucket: bk, posFrac: fr3, pos: pz, stillOpen: isToday && tNext < db,
        odds: v && isToday && tNext < db ? { from: tNext, fromLabel: tlab(fr, tNext), n: v[0], newHigh: { p: v[1], rw: v[4] }, newLow: { p: v[2], rw: v[5] },
          extADR: v[3], extPx: v[3] * unit, toAbove: Hs + v[3] * unit, toBelow: Ls - v[3] * unit } : null };
    }
    for (const sp of LSPEC[fr]) {
      if (sp.cls && !sp.cls.includes(cls)) continue;
      if (!F || !Object.keys(F.rates).some(k => k.startsWith(sp.name + '|'))) continue;
      const L = liveRange(sp, B, prev, nowMin);
      if (!L) continue;
      fo.ranges.push({ name: sp.name, label: RANGE_NAMES[sp.name] ?? sp.name, ...shape(L), odds: L.status === 'later' || L.status === 'waiting' ? {} : rangeOdds(sp.name, fr, L, F, tNext, isToday) });
    }
    out.frames[fr] = fo;
  }
  return out;
}

const P0 = x => (fin(x) ? `${Math.round(x * 100)}%` : '–');
/** Plain lines for a card or a system: the day's odds and the open ranges' odds, each with its random walk. */
export function linesOf(live, { max = 4 } = {}) {
  if (!live) return [];
  const out = [], dec = live.px >= 1000 ? 1 : live.px >= 100 ? 2 : live.px >= 10 ? 3 : 5, f = v => Number(v).toFixed(dec);
  for (const fr of ['U', 'L']) {
    const fo = live.frames[fr]; if (!fo) continue;
    const d = fo.day;
    if (d?.odds) out.push(`${fr === 'U' ? 'Cash session' : 'Day'} so far ${d.used.toFixed(2)}× ADR: new high after ${d.odds.fromLabel} ${P0(d.odds.newHigh.p)} (random walk ${P0(d.odds.newHigh.rw)}), new low ${P0(d.odds.newLow.p)} (rw ${P0(d.odds.newLow.rw)}), ${d.odds.n} days`);
    for (const r of fo.ranges) {
      const o = r.odds ?? {};
      if (o.clock) out.push(`${r.label}: ${o.clock.a.what} ${P0(o.clock.a.p)} (rw ${P0(o.clock.a.rw)}), ${o.clock.b.what} ${P0(o.clock.b.p)} (rw ${P0(o.clock.b.rw)}) from ${o.clock.fromLabel}`);
      else if (o.backTo && r.status === 'active') out.push(`${r.label}: opened ${r.pos}, back to the ${o.backTo.side} ${f(o.backTo.side === 'high' ? r.RH : r.RL)} on ${P0(o.backTo.p)} of such days (rw ${P0(o.backTo.rw)})`);
    }
  }
  return out.slice(0, max);
}

/** A table's own checks (held, age). */
export function tableQuality(inst, table, now = Date.now()) {
  const last = table ? Object.values(table.frames ?? {}).map(F => F.last).sort().at(-1) : null;
  const ageD = last ? Math.round((now - Date.parse(`${last}T00:00:00Z`)) / 864e5) : null;
  return Q.item([
    Q.rule('table', !!table, 'fail', `no base-rate table for ${inst}`),
    table ? Q.rule('table-age', ageD != null && ageD <= TABLE_STALE_D, 'warn', `table's last session ${last} (${ageD} days ago)`) : null,
  ]);
}

/** The core answer for one market: today's state and odds, with the quality checks in front. */
export function coreStore({ inst, cls, table, bars5, bars30, now = Date.now(), barsError = null }) {
  const nowSec = now / 1000, qi = tableQuality(inst, table, now);
  const live = table && bars5?.length ? liveOf({ inst, cls, table, bars5, bars30, nowSec }) : null;
  const lastT = bars5?.length ? bars5[bars5.length - 1].time : null, ageMin = lastT != null ? Math.round((nowSec - lastT - 300) / 60) : null;
  const openNow = live ? Object.values(live.frames).some(f => f.isToday && f.nowMin < 1320) : false;
  const bad = live ? Object.values(live.frames).flatMap(f => f.ranges).filter(r => r.RH != null && !(fin(r.RH) && fin(r.RL) && r.RH >= r.RL)) : [];
  const q = Q.extend(qi, [
    Q.rule('bars', !!bars5?.length, 'fail', barsError ? `no 5-minute bars: ${barsError}` : 'no 5-minute bars'),
    bars5?.length && openNow ? Q.rule('bars-age', ageMin <= BARS_STALE_MIN, 'warn', `newest 5-minute bar ${ageMin} minutes old`) : null,
    live ? Q.rule('prices', bad.length === 0, 'fail', `${bad.length} range(s) with a bad high/low`) : null,
  ]);
  const withheld = q.status === 'fail';
  const stale = !live || (openNow && ageMin > BARS_STALE_MIN);
  const tableLast = table ? Object.values(table.frames ?? {}).map(F => F.last).sort().at(-1) : null;
  return envelope(DATASET, { quality: Q.summarise({ [inst]: q }, { now }), ok: !withheld && !!live, version: VERSION, builtAt: new Date(now).toISOString(),
    asOf: lastT != null ? new Date((lastT + 300) * 1000).toISOString() : null, stale,
    staleWhy: !live ? (table ? 'no live bars' : 'no base-rate table') : stale ? `newest 5-minute bar ${ageMin} minutes old` : null,
    sources: [{ id: `market-stats/web/${inst}.json`, label: 'Base rates (scripts/market-stats/playbook.py, prereg A3), rebuilt monthly', asOf: tableLast ? `${tableLast}T22:00:00.000Z` : null, ageH: tableLast ? Math.round((now - Date.parse(`${tableLast}T22:00:00Z`)) / 36e5) : null },
      { id: `desk-bars/${inst}`, label: 'OANDA 5-minute (6 days) and 30-minute (20 days) mid bars, /api/desk-bars', asOf: lastT != null ? new Date(lastT * 1000).toISOString() : null, ageH: ageMin != null ? Math.round(ageMin / 6) / 10 : null }],
    data: withheld ? { inst, withheld: q.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ') } : { ...live, lines: linesOf(live) },
    notes: ['CONTEXT: descriptive base rates 2016-26 with the random walk (a 1-minute vol-clock shuffle) beside each; not a direction or a trade (ledger market-stats).',
      'Clock odds are for days that opened inside the range, from the next half-hour; grey them under 30 days. Trade templates: 9 of 1,460 are prereg candidates, none validated.'] });
}

/** The tables' summary (no bars): what is held, how old, the edge candidates. GET /api/core/market-stats without ?inst. */
export function indexStore({ index, tables, now = Date.now() }) {
  const items = {}, markets = {};
  for (const [inst, t] of Object.entries(tables)) {
    items[inst] = tableQuality(inst, t, now);
    markets[inst] = t ? { cls: t.cls, frames: Object.fromEntries(Object.entries(t.frames).map(([fr, F]) => [fr, { sessions: F.sessions, first: F.first, last: F.last, costPct: F.cost_pct, costSrc: F.cost_src,
      ranges: [...new Set(Object.keys(F.rates).map(k => k.split('|')[0]).filter(k => k !== 'CLAIM'))] }])) } : null;
  }
  const lasts = Object.values(markets).filter(Boolean).flatMap(m => Object.values(m.frames).map(f => f.last)).sort(), last = lasts.at(-1) ?? null;
  const quality = Q.summarise(items, { now }), ageD = last ? (now - Date.parse(`${last}T00:00:00Z`)) / 864e5 : null;
  return envelope(DATASET, { quality, ok: Object.values(markets).some(Boolean), version: VERSION, builtAt: new Date(now).toISOString(), asOf: last ? `${last}T22:00:00.000Z` : null,
    stale: ageD == null || ageD > TABLE_STALE_D, staleWhy: ageD == null ? 'no tables' : `tables end ${last}`,
    sources: [{ id: `${WEB_DIR}/index.json`, label: 'Market-stats playbook summary (scripts/market-stats/playbook_summarise.py)', asOf: last ? `${last}T22:00:00.000Z` : null, ageH: ageD != null ? Math.round(ageD * 24) : null }],
    data: { markets, nTemplates: index?.n_templates ?? null, negativeCount: index?.negative_count ?? null, calEnd: index?.cal_end ?? null, edgeCandidates: index?.edge_candidates ?? [],
      routes: { live: '/api/core/market-stats?inst=NQ', base: '/api/core/market-stats/base?inst=NQ&frame=U' } },
    notes: ['Per market: ?inst=<name> for today’s state and odds from here; /api/core/market-stats/base for the full base-rate table.', 'Edge candidates are pre-registration inputs, not results.'] });
}

/** One market's full base-rate table, enveloped (?frame= narrows it). */
export function baseStore({ inst, table, frame = null, now = Date.now() }) {
  const qi = tableQuality(inst, table, now), F = table ? (frame ? { [frame]: table.frames[frame] } : table.frames) : null;
  const last = table ? Object.values(table.frames).map(f => f.last).sort().at(-1) : null, ageD = last ? (now - Date.parse(`${last}T00:00:00Z`)) / 864e5 : null;
  return envelope(DATASET, { quality: Q.summarise({ [inst]: qi }, { now }), ok: !!table && (!frame || !!table.frames[frame]), version: VERSION, builtAt: new Date(now).toISOString(),
    asOf: last ? `${last}T22:00:00.000Z` : null, stale: ageD == null || ageD > TABLE_STALE_D, staleWhy: ageD == null ? 'no table' : `table ends ${last}`,
    sources: [{ id: `${WEB_DIR}/${inst}.json`, label: 'Base rates (prereg A3)', asOf: last ? `${last}T22:00:00.000Z` : null, ageH: ageD != null ? Math.round(ageD * 24) : null }],
    data: table ? { inst, cls: table.cls, seed: table.seed, frames: F,
      keys: { rates: 'RANGE|touch_<either|high|low|both>|<in|above|below|all>, RANGE|<other|mid|beyond_..>_after_first|in: { n, rate, null (random walk), r250, n250, h1, h2, dow[[rate,n] Mon..Fri], ev{any,CPI,NFP,FOMC,none: [rate,n]} }',
        clock: 'RANGE|<minute>|<none_up|none_dn|high|low>: [n, pA, pB, rwA, rwB]; DAY|RTH|<minute>|<used ADR bucket>|<low|mid|high>: [n, pNewHigh, pNewLow, extADR, rwHigh, rwLow]',
        dist: 'RANGE|touch_<side>|in|adverse_W and |time: { q[p25,p50,p75,p90], null_q }', trades: 'RANGE|<template>: net R after costs, CI, halves, flag' } } : null,
    notes: ['Minutes: frame L from 00:00 London; frame U from 18:00 New York (930 = 09:30 NY).'] });
}

/** A core answer cut down for the Ask agent: the lines, and each range's state and odds with its random walk (no bars, no tables). */
export function askView(env) {
  if (!env?.data?.frames) return { ok: false, why: env?.data?.withheld ?? env?.staleWhy ?? 'no live state' };
  const d = env.data, r4p = v => (fin(v) ? Math.round(v * 1000) / 1000 : v);
  const frames = {};
  for (const [fr, fo] of Object.entries(d.frames)) {
    frames[fr === 'U' ? 'US day (from 18:00 New York)' : 'London day'] = {
      session: fo.date, live: fo.isToday, nextHalfHour: fo.tNextLabel,
      day: fo.day ? { high: fo.day.high, low: fo.day.low, usedADR: r4p(fo.day.used), pos: fo.day.pos, odds: fo.day.odds ? { from: fo.day.odds.fromLabel, days: fo.day.odds.n,
        newHigh: fo.day.odds.newHigh, newLow: fo.day.odds.newLow, medianFurtherADR: r4p(fo.day.odds.extADR) } : null } : null,
      ranges: fo.ranges.map(r => ({ range: r.label, status: r.status, high: r.RH ?? null, low: r.RL ?? null, opened: r.pos ?? null, state: r.state ?? null,
        highTakenAt: r.tHighMin != null ? tlab(fr, r.tHighMin) : null, lowTakenAt: r.tLowMin != null ? tlab(fr, r.tLowMin) : null, odds: r.odds })),
    };
  }
  return { ok: true, inst: d.inst, price: d.px, asOf: env.asOf, stale: env.stale, lines: d.lines, frames,
    read: 'Base rates 2016-26 from the same state (p) beside the random walk (rw). p close to rw = ordinary volatility, nothing special about the level. History, not a forecast or a trade (CONTEXT).' };
}
