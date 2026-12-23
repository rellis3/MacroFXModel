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
/** The used-ADR bucket and the third of the day's range price sits in: the two keys the DAY clock table is cut on.
 *  Pulled out of liveOf so the live card and a junction read them from ONE definition (core rule: one true calculation). */
export const usedBucket = used => (USED_B.find(b => used >= b[0] && used < b[1]) ?? USED_B[USED_B.length - 1])[2];
export const posZone = frac => (frac < 1 / 3 ? 'low' : frac > 2 / 3 ? 'high' : 'mid');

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

/**
 * A JUNCTION BASE RATE: of the past days that stood where this bundle of futures will stand, how often did price go on
 * to a new extreme, and how far — with the random walk beside each number.
 *
 * WHY (owner, 2026-12-14: "like flying the chain with info at each junction as to why price wont go that way ... volume
 * is >x at 10am which historically means price goes higher", then "keep it on how far, build the junction base rates").
 * The Multiverse tree already says WHERE the futures part company and which kernel feature separates the two sets of
 * days. What it could not say is how often days in that state actually went further, measured. This is that number, and
 * it comes from the DAY clock block of the market-stats table, which already carries a random-walk benchmark (a
 * 1-minute vol-clock shuffle) for every cell — so the annotation can never read as a claim without its control.
 *
 * IT SAYS HOW FAR, NEVER WHICH WAY. The owner's example asked for "price goes higher"; direction from path analogues is
 * banked null several times over and the cloud is mirror-symmetric by construction, so both sides are always reported
 * together and neither is a lean. A bundle sitting in the upper third of the day's range is a STATE, not a forecast.
 *
 * `minute` is the minute of the session (London frame: 00:00 = 0); it is rounded UP to the table's 30-minute step, the
 * same way the live card's tNext is, so a junction and the card read the same cell. `used` is the session range so far
 * over one ADR, `posFrac` where price sits in that range (0 = the low, 1 = the high).
 */
export function junctionOdds(table, { frame = 'L', minute, used, posFrac, unit = null } = {}) {
  const F = table?.frames?.[frame];
  if (!F?.clock || !fin(minute) || !fin(used) || !fin(posFrac)) return null;
  const from = Math.ceil(minute / STEP) * STEP, bucket = usedBucket(used), pos = posZone(Math.min(1, Math.max(0, posFrac)));
  const v = F.clock[`${DAYTAG[frame]}|${from}|${bucket}|${pos}`];
  if (!Array.isArray(v) || v.length < 6) return null;
  return { frame, from, fromLabel: tlab(frame, from), bucket, pos, used: +Number(used).toFixed(3), posFrac: +Number(posFrac).toFixed(3),
    n: v[0], newHigh: { p: v[1], rw: v[4] }, newLow: { p: v[2], rw: v[5] }, extADR: v[3], extPx: fin(unit) ? v[3] * unit : null };
}

/** Plain words for a junction base rate. Both sides, both random walks, the sample size, and a caveat when it is thin.
 *  The scale is named for what it is (2026-12-22): the day's range over the median of the last sessions' ranges (ADR: up to 20 sessions, about 13 on the bars held), the scale this pre-registered
 *  table is cut on. It is NOT the site's range-used figure (js/core/rangeUsed.js: range over the forecast's fitted median day) and is not changed to it:
 *  the calibration record (prereg market-stats-live-odds-calibration) scores these cells as they are. */
export function junctionWords(j, { minN = 30, adrN = null } = {}) {
  const adr = `the median range of the last ${fin(adrN) ? `${adrN} ` : ''}sessions (ADR)`;
  if (!j) return '';
  const d = (a, b) => Math.round((a - b) * 100);
  const say = (lab, o) => `${lab} ${P0(o.p)} (random walk ${P0(o.rw)}, ${d(o.p, o.rw) >= 0 ? '+' : ''}${d(o.p, o.rw)}pp)`;
  const head = `On the ${j.n} past days that stood here at ${j.fromLabel} — ${j.bucket}\u00d7 ${adr} travelled, price in the ${j.pos === 'mid' ? 'middle' : `${j.pos} third`} of it — what followed: ${say('a new high', j.newHigh)}, ${say('a new low', j.newLow)}.`;
  const ext = fin(j.extADR) ? ` The typical push beyond the day's extreme was ${j.extADR.toFixed(2)}\u00d7 that ADR.` : '';
  const thin = j.n < minN ? ` Only ${j.n} days: too few to lean on.` : '';
  return `${head}${ext}${thin} How far, not which way: both sides are shown because the cloud is symmetric by construction.`;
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
      const bk = usedBucket(used), fr3 = Hs > Ls ? (px - Ls) / (Hs - Ls) : 0.5, pz = posZone(fr3);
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

// ── FORWARD RECORD: the prior-day break candidates (forge/MARKET_STATS_PD_BREAK_FORWARD_PREREG.md, owner yes 2026-12-12) ───────────────────────
// The trade rule is scripts/market-stats/playbook.py range_obs (BREAK branch) + sim, ported line for line; a session is recorded once its window
// has closed. Primary (amendment A1, 2026-12-13) = the four cells the backward check market-stats-prior-break kept (NQ x2, DE30 cash-day x2);
// power needs about 1,400 pooled trades (about 3 years), so UNDERPOWERED is the
// expected state for years; an early NULL is called at a yearly look when the CI is wholly below 0.
const R1 = (id, inst, frame, range, win, prev, t, s, primary, bt) => ({ id, inst, frame, range, win, prev, t, s, primary, bt });
export const FORWARD = {
  version: 'msf-1', start: '2026-12-14', r2Key: 'market-stats/forward_v1.json', seed: 20261212, needPooled: 1400, earlyMin: 250,
  prereg: 'forge/MARKET_STATS_PD_BREAK_FORWARD_PREREG.md',
  costPct: { NQ: 0.0068, US2000: 0.013, DE30: 0.007 },   // the backtest's round-trip estimates (scripts/market-stats/playbook.py COST_EST_PCT)
  rules: [
    R1('NQ|RTH_PD|BREAK_t1_s0.5', 'NQ', 'U', 'RTH_PD', [930, 1320], [930, 1320], 1, 0.5, true, { net: 0.064, ci: [0.011, 0.111], n: 1321 }),
    R1('US2000|RTH_PD|BREAK_t0.5_s0.25', 'US2000', 'U', 'RTH_PD', [930, 1320], [930, 1320], 0.5, 0.25, false, { net: 0.071, ci: [0.004, 0.132], n: 1461 }),
    R1('DE30|CASH_PD|BREAK_t0.5_s0.25', 'DE30', 'L', 'CASH_PD', [480, 990], [480, 990], 0.5, 0.25, true, { net: 0.107, ci: [0.032, 0.169], n: 1361 }),
    R1('NQ|RTH_PD|BREAK_t1_s1', 'NQ', 'U', 'RTH_PD', [930, 1320], [930, 1320], 1, 1, true, { net: 0.043, ci: [0.011, 0.071], n: 1321 }),
    R1('US2000|RTH_PD|BREAK_t0.5_s0.5', 'US2000', 'U', 'RTH_PD', [930, 1320], [930, 1320], 0.5, 0.5, false, { net: 0.046, ci: [0.004, 0.082], n: 1461 }),
    R1('DE30|CASH_PD|BREAK_t0.5_s0.5', 'DE30', 'L', 'CASH_PD', [480, 990], [480, 990], 0.5, 0.5, true, { net: 0.069, ci: [0.022, 0.108], n: 1361 }),
    R1('DE30|PD|BREAK_t0.5_s0.5', 'DE30', 'L', 'PD', [0, 1320], [0, 1320], 0.5, 0.5, false, { net: 0.042, ci: [0.000, 0.080], n: 1990 }),
  ],
};

/** M1 bars -> sessions exactly as scripts/market-stats/run.py build_days keeps them (weekday, minute < 1320; L >= 600 bars, U >= 300 bars from 09:30). */
export function sessionsM1(bars, fr) {
  const S = sessionize(bars, fr).filter(([, B]) => (fr === 'L' ? B.length >= 600 : B.filter(x => x.m >= 930).length >= 300));
  return S;
}

/** playbook.py sim: one trade from eval-slice index t. Returns { honest, opt, code } in R (1R = the stop distance), or null. */
export function simTrade(E, t, dir, entry, target, stop) {
  const risk = Math.abs(entry - stop); if (!(risk > 0)) return null;
  const rw = Math.abs(target - entry) / risk, X = E.slice(t);
  const sm = X.map(b => (dir > 0 ? b.low <= stop : b.high >= stop)), tm = X.map(b => (dir > 0 ? b.high >= target : b.low <= target));
  const first = (a, from = 0) => { const i = a.indexOf(true, from); return i < 0 ? Infinity : i; };
  const atClose = dir * (E[E.length - 1].close - entry) / risk;
  let honest, code = 0;
  { const s = first(sm), g = first(tm, 1);
    if (s < Infinity && s <= g) { honest = -1; code = -1; } else if (g < Infinity) { honest = rw; code = 1; } else honest = atClose; }
  let opt;
  { const g = first(tm), s = first(sm, 1);
    if (g < Infinity && g <= s) opt = rw; else if (s < Infinity) opt = -1; else opt = atClose; }
  return { honest, opt, code };
}

/** One rule on one completed session `date` of M1 mid bars (each may carry spreadPct). The record row: a trade, or why there was none. */
export function forwardSession(bars, rule, date, { costPct = FORWARD.costPct[rule.inst] } = {}) {
  const base = { date, rule: rule.id, inst: rule.inst, primary: rule.primary, version: FORWARD.version };
  const days = sessionsM1(bars, rule.frame), i = days.findIndex(([d]) => d === date);
  if (i < 0) return { ...base, status: 'no-session' };
  if (i < 1) return { ...base, status: 'no-prev-session' };
  const P = days[i - 1][1].filter(x => x.m >= rule.prev[0] && x.m < rule.prev[1]);
  if (P.length < 10) return { ...base, status: 'no-prev-range' };
  const RH = hi(P), RL = lo(P), W = RH - RL, E = days[i][1].filter(x => x.m >= rule.win[0] && x.m < rule.win[1]);
  if (!(W > 0) || E.length < 10) return { ...base, status: 'short-window' };
  const po = E[0].open, pos = RL < po && po < RH ? 'in' : po >= RH ? 'above' : 'below';
  const row = { ...base, prevDate: days[i - 1][0], RH, RL, po, pos };
  if (pos !== 'in') return { ...row, status: `opened-${pos}` };
  const tH = E.findIndex(x => x.high >= RH), tL = E.findIndex(x => x.low <= RL);   // po is strictly inside, so level_hit is high >= RH / low <= RL
  const I = v => (v < 0 ? Infinity : v);
  if (I(tH) === Infinity && I(tL) === Infinity) return { ...row, status: 'no-break' };
  if (tH === tL) return { ...row, status: 'both-sides-same-bar' };
  const up = I(tH) < I(tL), t = up ? tH : tL, brk = up ? RH : RL, sg = up ? 1 : -1;
  const entry = up ? Math.max(brk, E[t].open) : Math.min(brk, E[t].open), target = brk + sg * rule.t * W, stop = brk - sg * rule.s * W;
  const r = simTrade(E, t, sg, entry, target, stop); if (!r) return { ...row, status: 'zero-risk' };
  const costR = costPct / (Math.abs(entry - stop) / entry * 100);
  const sp = E[t].spreadPct ?? null;
  return { ...row, status: 'trade', side: up ? 'LONG' : 'SHORT', entryMin: E[t].m, entryTime: E[t].time, entry, target, stop, W,
    rHonest: r4(r.honest), rOpt: r4(r.opt), code: r.code, costR: r4(costR), netR: r4(r.honest - costR),
    spreadPctAtEntry: sp, liveCostR: sp != null ? r4(sp / (Math.abs(entry - stop) / entry * 100)) : null };
}

/** Merge new rows into the stored record (one row per date and rule; a later row for the same key replaces it). */
export function mergeForward(old, rows) {
  const m = new Map((old ?? []).map(r => [`${r.date}|${r.rule}`, r]));
  for (const r of rows) m.set(`${r.date}|${r.rule}`, r);
  return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.rule < b.rule ? -1 : 1));
}

function blockBoot(trades, seed, B = 2000, block = 20) {
  if (trades.length < 2) return null;
  const dates = [...new Set(trades.map(t => t.date))].sort(), byDate = new Map(dates.map(d => [d, []]));
  for (const t of trades) byDate.get(t.date).push(t.netR);
  let s = seed >>> 0; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const nb = Math.ceil(dates.length / block), means = [];
  for (let b = 0; b < B; b++) {
    let sum = 0, n = 0;
    for (let k = 0; k < nb; k++) { const st = Math.floor(rnd() * dates.length); for (let j = 0; j < block; j++) { for (const v of byDate.get(dates[(st + j) % dates.length])) { sum += v; n++; } } }
    if (n) means.push(sum / n);
  }
  means.sort((a, b) => a - b);
  return [r4(means[Math.floor(0.025 * means.length)]), r4(means[Math.floor(0.975 * means.length)])];
}

/** The record summarised against the prereg's criteria. */
export function forwardSummary(rows, { now = Date.now() } = {}) {
  const trades = (rows ?? []).filter(r => r.status === 'trade' && r.date >= FORWARD.start);
  const mean = a => (a.length ? r4(a.reduce((x, y) => x + y, 0) / a.length) : null);
  const per = FORWARD.rules.map(rule => {
    const t = trades.filter(x => x.rule === rule.id), sessions = (rows ?? []).filter(x => x.rule === rule.id && x.date >= FORWARD.start);
    return { rule: rule.id, primary: rule.primary, sessions: sessions.length, trades: t.length, meanNetR: mean(t.map(x => x.netR)), meanOptR: mean(t.map(x => x.rOpt - x.costR)),
      win: t.length ? r4(t.filter(x => x.code === 1).length / t.length) : null, loss: t.length ? r4(t.filter(x => x.code === -1).length / t.length) : null,
      ci: blockBoot(t, FORWARD.seed), backtest: rule.bt, liveSpreadMedianPct: (() => { const s = t.map(x => x.spreadPctAtEntry).filter(fin).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; })(),
      costPctEstimate: FORWARD.costPct[rule.inst] };
  });
  const prim = trades.filter(x => x.primary), ci = blockBoot(prim, FORWARD.seed), mn = mean(prim.map(x => x.netR));
  const markets = [...new Set(FORWARD.rules.filter(r => r.primary).map(r => r.inst))].map(inst => mean(prim.filter(x => x.inst === inst).map(x => x.netR)));
  let verdict = 'UNDERPOWERED', why = `${prim.length} of ${FORWARD.needPooled} pooled primary trades`;
  if (prim.length >= FORWARD.needPooled && ci) {
    if (ci[0] > 0 && markets.every(m => m > 0)) { verdict = 'VALIDATED'; why = 'CI above 0 and each market (NQ, DE30) above 0 at the powered count'; }
    else { verdict = 'NULL'; why = 'at the powered count the CI includes or is below 0, or a market is not above 0'; }
  } else if (prim.length >= FORWARD.earlyMin && ci && ci[1] < 0) { verdict = 'NULL (early: harm)'; why = 'CI wholly below 0 (judged only at the yearly look, 14 December)'; }
  return { start: FORWARD.start, version: FORWARD.version, prereg: FORWARD.prereg, primary: { trades: prim.length, meanNetR: mn, ci, perMarket: markets, need: FORWARD.needPooled },
    standing: { verdict, why, note: 'A standing read, not a banked verdict: verdicts are banked only at the yearly look per the prereg.' }, rules: per,
    lastDate: (rows ?? []).map(r => r.date).sort().at(-1) ?? null, builtAt: new Date(now).toISOString() };
}

/** The forward record enveloped (GET /api/core/market-stats/forward). */
export function forwardStore(rows, { now = Date.now(), lastRunAt = null } = {}) {
  const s = forwardSummary(rows, { now }), lastD = s.lastDate;
  const ageD = lastD ? (now - Date.parse(`${lastD}T22:00:00Z`)) / 864e5 : null;
  const q = Q.item([
    Q.rule('record', true, 'warn', ''),
    now > Date.parse(`${FORWARD.start}T23:30:00Z`) ? Q.rule('record-age', ageD != null && ageD <= 4, 'warn', lastD ? `last recorded session ${lastD}` : 'nothing recorded yet') : null,
  ]);
  return envelope(DATASET, { quality: Q.summarise({ forward: q }, { now }), ok: true, version: FORWARD.version, builtAt: new Date(now).toISOString(),
    asOf: lastD ? `${lastD}T22:00:00.000Z` : null, stale: ageD != null && ageD > 4, staleWhy: ageD != null && ageD > 4 ? `last recorded session ${lastD}` : null,
    sources: [{ id: FORWARD.r2Key, label: 'Forward record of the prior-day break rules (OANDA M1 mid + bid/ask at entry), written each weekday 22:30 London', asOf: lastRunAt, ageH: null }],
    data: { ...s, rows: (rows ?? []).slice(-300) },
    notes: ['Pre-registered forward test (forge/MARKET_STATS_PD_BREAK_FORWARD_PREREG.md). Honest fills, costs in. Power: about 1,400 pooled trades (about 4 years) for a verdict.',
      'The backtest numbers beside each rule are 2016-26 and were picked from 1,460 templates (selection): expect the forward mean to be lower.'] });
}

// ── CALIBRATION RECORD: do the live odds come true? (forge/MARKET_STATS_LIVE_ODDS_CALIBRATION_PREREG.md, 2026-12-13) ─────────────────────────
// Every weekday after the sessions close, each market's day is replayed in half-hour steps on the same 5-minute bars the live route serves:
// at each step the state and the odds the core WOULD have shown (liveRange + the clock tables), and what then happened by the window's end.
// Kept as counts per market, range, side and 0.1 probability bucket (n, sum p, sum rw, sum hits, squared errors), plus a per-day line and the
// last three days' rows. The question is calibration (does 65% happen 65% of the time, and does it beat the random walk where they differ),
// a check on the engine, not an edge.
export const CALIBRATION = { version: 'msc-1', start: '2026-12-15', r2Key: 'market-stats/calibration_v1.json', bucket: 0.1, minRowsBucket: 200, minSessions: 60, tol: 0.05,
  prereg: 'forge/MARKET_STATS_LIVE_ODDS_CALIBRATION_PREREG.md' };

const maxHi = xs => (xs.length ? Math.max(...xs.map(x => x.high)) : -Infinity), minLo = xs => (xs.length ? Math.min(...xs.map(x => x.low)) : Infinity);
/** One market's completed session replayed at every half hour: rows { date, inst, fr, key, n, pA, rwA, yA, pB, rwB, yB }. */
export function calibrationSession({ inst, cls, table, bars5, bars30, date, fr }) {
  const F = table?.frames?.[fr]; if (!F) return [];
  const sess = sessionize(bars5, fr), i = sess.findIndex(([d]) => d === date); if (i < 0) return [];
  const B = sess[i][1], prev = i > 0 ? sess[i - 1][1] : null, rows = [];
  const push = (key, v, iA, iB, yA, yB) => rows.push({ date, inst, fr, key, n: v[0], pA: v[iA[0]], rwA: v[iA[1]], yA: yA ? 1 : 0, pB: v[iB[0]], rwB: v[iB[1]], yB: yB ? 1 : 0 });
  for (const sp of LSPEC[fr]) {
    if (sp.cls && !sp.cls.includes(cls)) continue;
    if (!Object.keys(F.rates).some(k => k.startsWith(sp.name + '|'))) continue;
    const L = liveRange(sp, B, prev, 1320);
    if (!L || L.status !== 'closed' || L.pos !== 'in') continue;
    const tHigh = L.iH >= 0 ? L.E[L.iH].m : null, tLow = L.iL >= 0 ? L.E[L.iL].m : null;
    for (let ts = Math.floor(L.ev[0] / STEP) * STEP + STEP; ts < L.ev[1]; ts += STEP) {
      const Lt = liveRange(sp, B.filter(x => x.m < ts), prev, ts);
      if (!Lt || Lt.status !== 'active' || Lt.pos !== 'in' || Lt.state === 'both' || !Lt.state) continue;
      const v = F.clock[`${sp.name}|${ts}|${Lt.state}`]; if (!v) continue;
      const highLater = tHigh != null && tHigh >= ts, lowLater = tLow != null && tLow >= ts;
      const before = L.E.filter(x => x.m < ts), after = L.E.filter(x => x.m >= ts);
      if (Lt.state === 'high') push(`${sp.name}|${ts}|high`, v, [1, 3], [2, 4], lowLater, maxHi(after) > maxHi(before));
      else if (Lt.state === 'low') push(`${sp.name}|${ts}|low`, v, [1, 3], [2, 4], highLater, minLo(after) < minLo(before));
      else push(`${sp.name}|${ts}|${Lt.state}`, v, [1, 3], [2, 4], highLater, lowLater);
    }
  }
  // the day clock, as the live route computes it (ADR from the 30-minute bars' last 20 sessions before today)
  const [da, db] = fr === 'L' ? [0, 1320] : [930, 1320], s30 = sessionize(bars30 ?? [], fr);
  const { adr } = adrOf(s30, da, db, s30.length && s30[s30.length - 1][0] === date);
  const DB = B.filter(x => x.m >= da && x.m < db);
  if (adr && DB.length >= 30) {
    const unit = adr / 100 * DB[0].open;
    for (let ts = da + STEP; ts < db; ts += STEP) {
      const before = DB.filter(x => x.m < ts), after = DB.filter(x => x.m >= ts); if (!before.length || !after.length) continue;
      const Hs = maxHi(before), Ls = minLo(before), px = before[before.length - 1].close, used = (Hs - Ls) / unit;
      const bk = usedBucket(used), fr3 = Hs > Ls ? (px - Ls) / (Hs - Ls) : 0.5, pz = posZone(fr3);
      const v = F.clock[`${DAYTAG[fr]}|${ts}|${bk}|${pz}`]; if (!v) continue;
      push(`${DAYTAG[fr]}|${ts}|${bk}|${pz}`, v, [1, 4], [2, 5], maxHi(after) > Hs, minLo(after) < Ls);
    }
  }
  return rows;
}

const bucketOf = p => Math.min(9, Math.floor(p / CALIBRATION.bucket + 1e-9));
/** Fold rows into the aggregate store { version, cells { inst|range|side|bucket: [n, sp, srw, sy, se, serw] }, days { date: [rows, se, serw] }, recent[] }. */
export function foldCalibration(store, rows, { keepRecentDays = 3 } = {}) {
  const S = store?.version === CALIBRATION.version ? store : { version: CALIBRATION.version, cells: {}, days: {}, recent: [] };
  for (const r of rows) {
    const range = r.key.split('|')[0];
    for (const [side, p, rw, y] of [['A', r.pA, r.rwA, r.yA], ['B', r.pB, r.rwB, r.yB]]) {
      if (!fin(p) || !fin(rw)) continue;
      const k = `${r.inst}|${range}|${side}|${bucketOf(p)}`, c = (S.cells[k] ??= [0, 0, 0, 0, 0, 0]);
      c[0]++; c[1] += p; c[2] += rw; c[3] += y; c[4] += (p - y) ** 2; c[5] += (rw - y) ** 2;
      const d = (S.days[r.date] ??= [0, 0, 0]); d[0]++; d[1] += (p - y) ** 2; d[2] += (rw - y) ** 2;
    }
  }
  const dates = [...new Set([...S.recent.map(r => r.date), ...rows.map(r => r.date)])].sort().slice(-keepRecentDays);
  S.recent = [...S.recent.filter(r => dates.includes(r.date) && !rows.some(x => x.date === r.date && x.inst === r.inst)), ...rows.filter(r => dates.includes(r.date))];
  return S;
}

/** The record against the prereg: reliability per bucket (pooled), Brier vs the random walk, the gap test, standing. */
export function calibrationSummary(S, { now = Date.now() } = {}) {
  const cells = Object.entries(S?.cells ?? {}), days = Object.entries(S?.days ?? {}).filter(([d]) => d >= CALIBRATION.start);
  const sessions = days.length, n = days.reduce((a, [, d]) => a + d[0], 0);
  const brierP = n ? days.reduce((a, [, d]) => a + d[1], 0) / n : null, brierRW = n ? days.reduce((a, [, d]) => a + d[2], 0) / n : null;
  const buckets = Array.from({ length: 10 }, (_, b) => ({ bucket: `${(b / 10).toFixed(1)}-${((b + 1) / 10).toFixed(1)}`, n: 0, meanP: 0, meanRW: 0, hit: 0 }));
  for (const [k, c] of cells) { const b = +k.split('|')[3], B = buckets[b]; B.n += c[0]; B.meanP += c[1]; B.meanRW += c[2]; B.hit += c[3]; }
  for (const B of buckets) { if (B.n) { B.meanP = r4(B.meanP / B.n); B.meanRW = r4(B.meanRW / B.n); B.hit = r4(B.hit / B.n); B.gap = r4(B.hit - B.meanP); } else { B.meanP = B.meanRW = B.hit = B.gap = null; } }
  const big = buckets.filter(B => B.n >= CALIBRATION.minRowsBucket), off = big.filter(B => Math.abs(B.gap) > CALIBRATION.tol);
  const perMarket = {};
  for (const [k, c] of cells) { const inst = k.split('|')[0], m = (perMarket[inst] ??= [0, 0, 0]); m[0] += c[0]; m[1] += c[4]; m[2] += c[5]; }
  const markets = Object.fromEntries(Object.entries(perMarket).map(([i, m]) => [i, { n: m[0], brierP: r4(m[1] / m[0]), brierRW: r4(m[2] / m[0]) }]));
  let verdict = 'UNDERPOWERED', why = `${sessions} of ${CALIBRATION.minSessions} sessions`;
  if (sessions >= CALIBRATION.minSessions && big.length) {
    if (!off.length && brierP <= brierRW) { verdict = 'VALIDATED'; why = 'every bucket with 200+ rows within 5 points; Brier at or below the random walk'; }
    else { verdict = 'NULL'; why = off.length ? `${off.length} bucket(s) off by more than 5 points: ${off.map(B => `${B.bucket} ${B.gap > 0 ? '+' : ''}${Math.round(B.gap * 100)}`).join(', ')}` : 'Brier worse than the random walk'; }
  }
  return { version: CALIBRATION.version, start: CALIBRATION.start, prereg: CALIBRATION.prereg, sessions, rows: n, brierP: r4(brierP), brierRW: r4(brierRW), buckets, markets,
    standing: { verdict, why, note: 'A standing read; the verdict is banked at the first look with 60 sessions, then quarterly (prereg).' }, builtAt: new Date(now).toISOString() };
}

export function calibrationStore(S, { now = Date.now(), lastRunAt = null } = {}) {
  const s = calibrationSummary(S, { now }), lastD = Object.keys(S?.days ?? {}).sort().at(-1) ?? null;
  const ageD = lastD ? (now - Date.parse(`${lastD}T22:00:00Z`)) / 864e5 : null;
  const q = Q.item([now > Date.parse(`${CALIBRATION.start}T23:30:00Z`) ? Q.rule('record-age', ageD != null && ageD <= 4, 'warn', lastD ? `last recorded session ${lastD}` : 'nothing recorded yet') : null]);
  return envelope(DATASET, { quality: Q.summarise({ calibration: q }, { now }), ok: true, version: CALIBRATION.version, builtAt: new Date(now).toISOString(),
    asOf: lastD ? `${lastD}T22:00:00.000Z` : null, stale: ageD != null && ageD > 4, staleWhy: ageD != null && ageD > 4 ? `last recorded session ${lastD}` : null,
    sources: [{ id: CALIBRATION.r2Key, label: 'Calibration record of the live odds (the served 5-minute state at each half hour vs what followed), each weekday after the close', asOf: lastRunAt, ageH: null }],
    data: { ...s, recent: (S?.recent ?? []).slice(-400) },
    notes: ['Pre-registered calibration check of the live odds (forge/MARKET_STATS_LIVE_ODDS_CALIBRATION_PREREG.md): does p happen p of the time, and does it beat the random walk where the two differ. Not an edge test.',
      'Rows within a day are correlated (many ranges, many half-hours): judged by sessions, not rows.'] });
}
