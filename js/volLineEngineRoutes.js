// js/volLineEngineRoutes.js: the I/O half of the live vol line engine (logic: js/volLineEngine.js, pure, parity-tested against
// the research engine BE1; owner 2026-12-10 "build the live engine which sits and monitors moves as price closes into a line").
//
// tick() (server.js service volLineEngine, every 60 s while the FX week is open, 00:00-22:00 London):
//   - each market's M1 mid bars since 00:00 London (OANDA, complete bars only, fetched incrementally);
//   - the day's lines: the stored QLIKE CFD board (the lines the KLineChart draws; % of the 00:00 open), the Vol Forecast
//     daily sigma for the session (forecastState.latest, sigma_daily_pct), the US major releases of the day (the week calendar:
//     USD high impact, FOMC / NFP / CPI);
//   - the time-of-day profile: the variance shares of the last 252 sessions, built from OANDA M1 the first time (a few
//     sessions per tick, so boot stays light) and rolled forward each new session; R2 vol-line-engine/profile/<SYM>.json
//     (running sum) + vol-line-engine/shares/<SYM>/<date>.json (one session, to drop it 252 sessions later);
//   - every touch of a line becomes one log row with the engine's chance of a big move in the next hour and the old
//     control's (forecast + clock alone); the outcome is filled in 61 minutes later. R2 vol-line-engine/log/<session>.json.
// GET /api/vol-line-engine            today: per market the levels, the touches with their odds and outcomes, the state.
// GET /api/vol-line-engine?date=D     one stored session log (the forward scorer reads these).
// Vol distribution (js/volDistribution.js, C.OG's strip, parity-tested against the research A2/A3/C1 chain): per market the
//   rolling state is seeded once from the research (scripts/vol-term-structure/be3_seed_state.mjs --upload, through 2026-12-01)
//   in R2 vol-line-engine/dist/<SYM>.json and rolled forward one finished session at a time from OANDA M1 (sessions with
//   >= 50% of minutes; returns checked identical to the research grid). Each 5-minute mark of today: L|h (where each
//   horizon's vol sits in its last 252 sessions), G|pair (the gaps) and the speed percentiles. Finished sessions' marks in
//   vol-line-engine/dist-log/<date>.json. GET ?bars=SYM carries the session's marks for the chart.
// 2-hour checkpoints (book section 45): at 07:00, 07:30 ... 20:00 London the frozen BE1 checkpoint engine (cpRows) gives the
//   chance the next 2 h carry >= 1.5 x the clock's usual variance, with the old control (forecast + range + hour) as benchmark;
//   inputs: the Vol Forecast ladder's oh/ol/hl p50 (rescaled to the daily sigma, as the research's history) and today's
//   vol-distribution gap marks. Logged in the same session file (cp: [...]), outcome filled 2 h later; scored on its own.
// SIZE ONLY: the odds say how big the next hour is likely to be, never which way. No Telegram.
import { touchRows, cpRows, dayShares, minuteReturns, VLE } from './volLineEngine.js';
import { loadState, dumpState, LEVELS as VD_LEVELS, GAPS as VD_GAPS, SPEED_BASE as VD_SPEED_BASE } from './volDistribution.js';
import { qlikeTodayLevels } from './ladderV2ShadowRoutes.js';
import { qlikeParams } from './ladderV2Qlike.js';
import { oandaCandles } from './volStateRoutes.js';
import { londonParts } from './jarvis/jarvisLogic.js';
import { londonMidnightMs } from './qlikeLevelAlerts.js';
import { readFileSync } from 'node:fs';

// Core 4 (book section 40) + the section 48 markets (BE8 confirmed 10 of 10, live 2026-12-15; US30 = the research DOW)
export const VLE_MARKETS = ['GOLD', 'EURUSD', 'GBPUSD', 'NQ', 'USDJPY', 'AUDUSD', 'USDCAD', 'EURGBP', 'GBPJPY', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100',
  // section 51: the other 20 FX on the board (20 of 20 confirmed, live 2026-12-15)
  'AUDCAD', 'AUDCHF', 'AUDJPY', 'AUDNZD', 'CADCHF', 'CADJPY', 'CHFJPY', 'EURAUD', 'EURCAD', 'EURCHF', 'EURJPY', 'EURNZD', 'GBPAUD', 'GBPCAD', 'GBPCHF', 'GBPNZD', 'NZDCAD', 'NZDJPY', 'NZDUSD', 'USDCHF',
  // section 52: the six commodities (6 of 6 confirmed, live 2026-12-15; platinum and palladium odds run high, flagged on the page)
  'SILVER', 'COPPER', 'WTI', 'BRENT', 'PLATINUM', 'PALLADIUM'];
const PARAMS = JSON.parse(readFileSync(new URL('./volLineEngineParams.json', import.meta.url), 'utf8')).instruments;
const PFX = 'vol-line-engine';
const LATE_MS = 3 * 60e3, SUM_TTL = 10 * 60e3, BARS_CACHE = 6;
const DIST_PER_TICK = 2;
const BOARD_TTL = 30 * 60e3, CAL_TTL = 30 * 60e3, BUILD_PER_TICK = 6, KEEP = VLE.PROF_N;
export const VLE_NOTE = 'Chance that the next hour after a line touch is a big one (realised variance at least 1.5 x what this clock usually carries). Size only, never direction. Frozen research engine BE1 (book section 39), fitted to 2026-12-01; the benchmark is the same model with only the forecast, the range so far and the clock.';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const r6 = v => (fin(v) ? Math.round(v * 1e6) / 1e6 : null);
const p8 = v => (fin(v) ? +v.toPrecision(8) : null);
const hourOf = h => (h ? Object.fromEntries(Object.entries(h).map(([k, v]) => [k, p8(v)])) : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const SPEED_SHOW = Object.keys(VD_SPEED_BASE).map(bn => `${bn.includes('-') ? 'VG' : 'V'}|${bn}|1.0`);
/** One 5-minute mark of the vol distribution, compact: percentiles (0-1) of each level, gap and speed (lag 1 x h). */
export function distMark(v) {
  return { b: v.b, L: Object.fromEntries(VD_LEVELS.map(h => [h, r3(v.L[h])])), G: Object.fromEntries(VD_GAPS.map(p => [p, r3(v.G[p])])),
    V: v.VP ? Object.fromEntries(SPEED_SHOW.map(k => [k.replace('|1.0', ''), r3(v.VP[k])])) : null };
}
const isoOanda = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, '.000000000Z');

/** A London date's weekday sessions before `date` (newest last), skipping weekends: `n` of them. */
export function weekdaysBefore(date, n) {
  const out = [];
  const d = new Date(`${date}T12:00:00Z`);
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() - 1);
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) out.unshift(d.toISOString().slice(0, 10));
  }
  return out;
}

/** US major releases of a session as London minutes (the research's US majors: FOMC, NFP, CPI, any USD major). */
export function usMajorMinutes(events, midnightMs) {
  const out = new Set();
  for (const e of events ?? []) {
    const us = e.country === 'US' || e.currency === 'USD';
    if (!us || !fin(e.ms)) continue;
    const ev = String(e.event ?? '');
    const major = String(e.impact ?? '').toLowerCase() === 'high' || /Fed Interest Rate Decision|FOMC|Non.?Farm Payrolls/i.test(ev);
    if (!major || /ADP/i.test(ev)) continue;
    const m = Math.floor((e.ms - midnightMs) / 60e3);
    if (m >= 0 && m < VLE.NMIN + 60) out.add(m);
  }
  return [...out].sort((a, b) => a - b);
}

/** M1 bars [{t, o, h, l, c}] -> the session grid (London minutes 0-1319 from midnightMs). */
export function toGrid(bars, midnightMs) {
  const g = { open_: new Array(VLE.NMIN).fill(null), high: new Array(VLE.NMIN).fill(null), low: new Array(VLE.NMIN).fill(null), close: new Array(VLE.NMIN).fill(null) };
  for (const b of bars) {
    const m = Math.round((b.t * 1000 - midnightMs) / 60e3);
    if (m < 0 || m >= VLE.NMIN) continue;
    g.open_[m] = b.o; g.high[m] = b.h; g.low[m] = b.l; g.close[m] = b.c;
  }
  return g;
}

/** Which way within 4 h: what the base-rate odds said against what happened (live rows only, outcome known). */
export function whichTally(R) {
  const ok = R.filter(r => !r.late && !r.lateWhich && Array.isArray(r.pw) && r.pw.every(fin) && r.y240 >= 0);
  if (!ok.length) return { n: 0 };
  const said = [0, 1, 2].map(k => +(100 * ok.reduce((a, r) => a + r.pw[k], 0) / ok.length).toFixed(1));
  const happened = [0, 1, 2].map(k => +(100 * ok.filter(r => r.y240 === k).length / ok.length).toFixed(1));
  const top = ok.filter(r => r.pw.indexOf(Math.max(...r.pw)) === r.y240).length;
  // the chart's arrow: the more likely of through / rejected; scored on touches that ended one of the two
  const dec = ok.filter(r => r.y240 === 0 || r.y240 === 1), lean = r => (r.pw[0] >= r.pw[1] ? 0 : 1);
  const leanSaid = dec.length ? +(100 * dec.reduce((a, r) => a + Math.max(r.pw[0], r.pw[1]) / (r.pw[0] + r.pw[1]), 0) / dec.length).toFixed(1) : null;
  const leanRight = dec.length ? +(100 * dec.filter(r => lean(r) === r.y240).length / dec.length).toFixed(1) : null;
  return { n: ok.length, order: ['through', 'rejected', 'neither'], saidPct: said, happenedPct: happened, mostLikelyRightPct: +(100 * top / ok.length).toFixed(1),
    lean: { n: dec.length, saidPct: leanSaid, rightPct: leanRight } };
}

/** Scorecard of logged touches: per market and all, live rows with an outcome. Engine vs forecast + clock alone (log-loss lift,
 *  share of touches where the engine's odds sat nearer the outcome), and by odds band: forecast vs what happened. */
export function scoreRows(rows, sessions = []) {
  const ll = (p, y) => -(y * Math.log(Math.min(Math.max(p, 1e-6), 1 - 1e-6)) + (1 - y) * Math.log(Math.min(Math.max(1 - p, 1e-6), 1 - 1e-6)));
  const BANDS = [[0, 0.2], [0.2, 0.35], [0.35, 0.5], [0.5, 0.65], [0.65, 1.01]];
  const one = R => {
    const ok = R.filter(r => !r.late && r.y >= 0 && fin(r.p) && fin(r.p_old));
    if (!ok.length) return { n: 0, late: R.filter(r => r.late).length, pending: R.filter(r => r.y === -1).length };
    const le = ok.reduce((a, r) => a + ll(r.p, r.y), 0), lo = ok.reduce((a, r) => a + ll(r.p_old, r.y), 0);
    return { n: ok.length, late: R.filter(r => r.late).length, pending: R.filter(r => r.y === -1).length,
      bigPct: +(100 * ok.filter(r => r.y === 1).length / ok.length).toFixed(1), meanOddsPct: +(100 * ok.reduce((a, r) => a + r.p, 0) / ok.length).toFixed(1),
      meanBasePct: +(100 * ok.reduce((a, r) => a + r.p_old, 0) / ok.length).toFixed(1),
      liftPct: +(100 * (1 - le / lo)).toFixed(2), nearerPct: +(100 * ok.filter(r => Math.abs(r.y - r.p) < Math.abs(r.y - r.p_old)).length / ok.length).toFixed(1),
      bands: BANDS.map(([a, b]) => { const B = ok.filter(r => r.p >= a && r.p < b); return { from: a, to: Math.min(b, 1), n: B.length, oddsPct: B.length ? +(100 * B.reduce((x, r) => x + r.p, 0) / B.length).toFixed(1) : null, bigPct: B.length ? +(100 * B.filter(r => r.y === 1).length / B.length).toFixed(1) : null }; }),
      ready: ok.length >= 500, which: whichTally(R) };
  };
  const markets = Object.fromEntries(VLE_MARKETS.map(s => [s, one(rows.filter(r => r.market === s))]));
  return { ok: true, sessions, from: sessions[0] ?? null, markets, all: one(rows), rule: 'live rows only (odds when the touch bar closed); read each market at 500 touches with outcomes. Lift = log-loss gain over forecast + clock alone; nearer = the engine odds sat closer to what happened.' };
}

export function mountVolLineEngine(app, deps) {
  const { r2Get, r2Put, weekOpen = () => true, now = () => Date.now(), log = console,
    getBoard = () => qlikeTodayLevels('cfd'), getForecast = () => null, getEvents = async () => [],
    candles = (inst, q) => oandaCandles(inst, q) } = deps;
  let mem = { session: null, board: null, boardAt: 0, cal: null, calAt: 0, mk: {} };
  const prof = {};          // SYM -> { through, dates: [..], sum: number[], n } (sessions with shares, oldest first)
  let logRows = null, logDirty = false, busy = false, lastRun = null, sumCache = null;
  const barsCache = new Map();      // past sessions' bars for the chart (date|SYM -> bars), a few kept

  const loadProfile = async sym => {
    if (prof[sym]) return prof[sym];
    const j = await r2Get(`${PFX}/profile/${sym}.json`).catch(() => null);
    prof[sym] = j && Array.isArray(j.sum) && j.sum.length === VLE.NMIN ? j : { through: null, dates: [], sum: new Array(VLE.NMIN).fill(0), n: 0 };
    return prof[sym];
  };

  const sessionBars = async (inst, midnightMs, fromMs = midnightMs) => {
    const out = [];
    let from = fromMs;
    for (let k = 0; k < 3; k++) {
      const c = (await candles(inst, `granularity=M1&count=1500&from=${encodeURIComponent(isoOanda(from))}`)).filter(x => x.complete);
      const inDay = c.filter(x => x.t * 1000 < midnightMs + VLE.NMIN * 60e3);
      out.push(...inDay);
      if (c.length < 1500 || inDay.length < c.length) break;
      from = (c[c.length - 1].t + 60) * 1000;
    }
    return out;
  };

  /** Bring one market's profile up to the session before `session`: at most BUILD_PER_TICK sessions fetched per call. */
  const advanceProfile = async (sym, session) => {
    const P = await loadProfile(sym);
    const want = weekdaysBefore(session, KEEP + 12);              // more than 252: holidays drop out
    const todo = want.filter(d => (!P.through || d > P.through));
    if (!todo.length) return P;
    const inst = qlikeParams(sym, 'cfd')?.oanda;
    let changed = false;
    for (const d of todo.slice(0, BUILD_PER_TICK)) {
      const mid = londonMidnightMs(d);
      const bars = await sessionBars(inst, mid);
      const g = toGrid(bars, mid);
      const r = new Array(VLE.NMIN).fill(0), present = g.close.map(fin);
      let prev = null;
      for (let i = 0; i < VLE.NMIN; i++) { if (!present[i]) continue; r[i] = prev == null ? Math.log(g.close[i] / g.open_[i]) : Math.log(g.close[i] / prev); if (!Number.isFinite(r[i])) r[i] = 0; prev = g.close[i]; }
      const sh = dayShares(r, present);
      if (sh) {
        await r2Put(`${PFX}/shares/${sym}/${d}.json`, { date: d, shares: sh.map(v => +v.toPrecision(9)) });
        for (let i = 0; i < VLE.NMIN; i++) P.sum[i] += sh[i];
        P.dates.push(d); P.n++;
        while (P.dates.length > KEEP) {
          const old = P.dates.shift();
          const o = await r2Get(`${PFX}/shares/${sym}/${old}.json`).catch(() => null);
          if (!o?.shares) throw new Error(`profile ${sym}: shares for ${old} missing, rebuild`);
          for (let i = 0; i < VLE.NMIN; i++) P.sum[i] -= o.shares[i];
          P.n--;
        }
      }
      P.through = d; changed = true;
    }
    if (changed) await r2Put(`${PFX}/profile/${sym}.json`, { through: P.through, dates: P.dates, sum: P.sum, n: P.n, at: new Date(now()).toISOString() });
    return P;
  };

  // ---------------------------------------------------------------- vol distribution
  const dist = {};          // SYM -> { st, through, skipped: [], ctx, ctxDate, marks: [], lastB } | { missing: why }
  const loadDist = async sym => {
    if (dist[sym]) return dist[sym];
    const j = await r2Get(`${PFX}/dist/${sym}.json`).catch(() => null);
    dist[sym] = j?.v === 1 ? { st: loadState(j), through: j.through, skipped: j.skipped ?? [], ctx: null, ctxDate: null, marks: [], lastB: -1 }
      : { missing: 'no seed in R2 (be3_seed_state.mjs --upload)' };
    return dist[sym];
  };
  /** Roll one market's state through the finished sessions before `session` (at most DIST_PER_TICK per call). */
  const advanceDist = async (sym, session) => {
    const D = await loadDist(sym);
    if (D.missing) return D;
    const todo = weekdaysBefore(session, 30).filter(d => d > D.through);
    if (!todo.length) return D;
    const inst = qlikeParams(sym, 'cfd')?.oanda, logs = {};
    for (const d of todo.slice(0, DIST_PER_TICK)) {
      const mid = londonMidnightMs(d), bars = await sessionBars(inst, mid), g = toGrid(bars, mid);
      if (bars.length) await r2Put(`${PFX}/bars/${sym}/${d}.json`, { session: d, market: sym, bars: bars.map(b => [b.t, b.o, b.h, b.l, b.c]) });
      const { r, present } = minuteReturns(g.open_, g.close);
      const cov = present.filter(Boolean).length / VLE.NMIN;
      if (cov >= 0.5) {
        const ctx = D.ctxDate === d ? D.ctx : D.st.begin(d);
        logs[d] = D.st.end(ctx, { r, valid: true }).marks.map(distMark);
      } else D.skipped.push({ date: d, coverage: +cov.toFixed(3) });       // not a session (holiday, stub)
      D.through = d;
    }
    D.skipped = D.skipped.slice(-50);
    await r2Put(`${PFX}/dist/${sym}.json`, dumpState(D.st, { market: sym, through: D.through, skipped: D.skipped, at: new Date(now()).toISOString() }));
    for (const [d, marks] of Object.entries(logs)) {
      const o = (await r2Get(`${PFX}/dist-log/${d}.json`).catch(() => null)) ?? { session: d, markets: {} };
      o.markets[sym] = marks;
      await r2Put(`${PFX}/dist-log/${d}.json`, o);
    }
    return D;
  };
  /** Today's marks up to the last finished 5-minute window. */
  const markDist = (sym, session, g, lastM) => {
    const D = dist[sym];
    if (!D || D.missing || D.through < weekdaysBefore(session, 1)[0]) return;
    if (D.ctxDate !== session) { D.ctx = D.st.begin(session); D.ctxDate = session; D.marks = []; D.lastB = -1; }
    const b = Math.floor((lastM + 1) / 5) - 1;
    if (b < 0 || b <= D.lastB) return;
    const { r } = minuteReturns(g.open_, g.close);
    const raw = D.st.marksTo(D.ctx, r, b);
    D.marks = raw.map(distMark);
    D.G = raw.map(v => v.G);          // full precision, for the checkpoint engine
    D.lastB = b;
  };
  const distInfo = sym => {
    const D = dist[sym];
    if (!D) return null;
    if (D.missing) return { idle: D.missing };
    return { through: D.through, sessions: D.st.pool.length, last: D.marks[D.marks.length - 1] ?? null, skipped: D.skipped.slice(-5) };
  };

  /** Sessions with a stored touch log (newest last): the forward record, readable when the market is closed. */
  const storedSessions = async () => ((await (deps.r2List ?? (async () => []))(`${PFX}/log/`)) ?? [])
    .map(k => (typeof k === 'string' ? k : k.key)).map(k => k.match(/(\d{4}-\d{2}-\d{2})\.json$/)?.[1]).filter(Boolean).sort();
  /** A finished session's bars: R2 first, else OANDA (then stored). */
  const pastBars = async (sym, d) => {
    const j = await r2Get(`${PFX}/bars/${sym}/${d}.json`).catch(() => null);
    if (Array.isArray(j?.bars) && j.bars.length) return j.bars;
    const bars = (await sessionBars(qlikeParams(sym, 'cfd')?.oanda, londonMidnightMs(d))).map(b => [b.t, b.o, b.h, b.l, b.c]);
    const ended = now() > londonMidnightMs(d) + VLE.NMIN * 60e3 + 5 * 60e3;
    if (bars.length && ended) await r2Put(`${PFX}/bars/${sym}/${d}.json`, { session: d, market: sym, bars }).catch(() => {});
    return bars;
  };

  const profileRow = P => (P && P.n >= VLE.MIN_SESS ? P.sum.map(v => v / P.n) : null);

  const loadLog = async session => {
    if (logRows && logRows.session === session) return logRows;
    const j = await r2Get(`${PFX}/log/${session}.json`).catch(() => null);
    logRows = { session, rows: Array.isArray(j?.rows) ? j.rows : [], days: j?.days ?? {}, cp: Array.isArray(j?.cp) ? j.cp : [], ret: Array.isArray(j?.ret) ? j.ret : [] };
    return logRows;
  };

  async function tick(trigger = 'poll') {
    const t = now();
    if (busy) return { ok: false, why: 'already running' };
    if (!weekOpen(t)) {
      // week closed: roll the last sessions in (Friday's bars, vol strip and marks get stored), then idle
      busy = true;
      const rolled = {};
      try { for (const s of VLE_MARKETS) { try { const D = await advanceDist(s, londonParts(t).date); rolled[s] = D.missing ?? D.through; } catch (e) { rolled[s] = `error: ${e.message}`; } } }
      finally { busy = false; }
      lastRun = { at: new Date(t).toISOString(), trigger, idle: 'FX week closed', dist: rolled }; return lastRun;
    }
    busy = true;
    try {
      const lp = londonParts(t);
      if (!mem.board || t - mem.boardAt > BOARD_TTL) {
        const b = await getBoard().catch(e => { log.warn?.('[vol-line-engine] board', e.message); return null; });
        if (b?.ok && b.levels) { if (b.session !== mem.session) mem = { session: b.session, board: b, boardAt: t, cal: null, calAt: 0, mk: {} }; else { mem.board = b; mem.boardAt = t; } }
      }
      if (!mem.board) { lastRun = { at: new Date(t).toISOString(), trigger, idle: 'no QLIKE board yet' }; return lastRun; }
      const session = mem.session;
      // the profile builds outside the session too (evenings and the first boot)
      const built = {};
      for (const s of VLE_MARKETS) { try { const P = await advanceProfile(s, session); built[s] = P.n; } catch (e) { built[s] = `error: ${e.message}`; log.warn?.(`[vol-line-engine] profile ${s}: ${e.message}`); } }
      const rolled = {};
      for (const s of VLE_MARKETS) { try { const D = await advanceDist(s, session); rolled[s] = D.missing ?? D.through; } catch (e) { rolled[s] = `error: ${e.message}`; log.warn?.(`[vol-line-engine] dist ${s}: ${e.message}`); } }
      if (session !== lp.date || lp.mins >= 22 * 60 + 2) { lastRun = { at: new Date(t).toISOString(), trigger, idle: `outside the session (${session}, London ${lp.hm})`, profile: built, dist: rolled }; return lastRun; }
      const midnight = londonMidnightMs(session);
      if (!mem.cal || t - mem.calAt > CAL_TTL) { try { mem.cal = usMajorMinutes(await getEvents(), midnight); mem.calAt = t; } catch (e) { log.warn?.('[vol-line-engine] calendar', e.message); mem.cal = mem.cal ?? null; } }
      const fc = getForecast();
      const L = await loadLog(session);
      const seen = new Map(L.rows.map(r => [`${r.market}|${r.m}|${r.key}|${r.side}`, r])), seenRet = new Map(L.ret.map(r => [`${r.market}|${r.m}|${r.key}|${r.side}`, r]));
      const summary = {};
      for (const s of VLE_MARKETS) {
        const q = mem.board.levels[s], inst = qlikeParams(s, 'cfd')?.oanda, P = PARAMS[s];
        const mk = mem.mk[s] ?? (mem.mk[s] = { bars: [], lastT: null });
        try {
          const from = mk.lastT ? (mk.lastT + 60) * 1000 : midnight;
          const nb = await sessionBars(inst, midnight, from);
          if (nb.length) { mk.bars.push(...nb); mk.lastT = nb[nb.length - 1].t; }
        } catch (e) { summary[s] = { error: `bars: ${e.message}` }; continue; }
        const g = toGrid(mk.bars, midnight);
        const lastM0 = mk.lastT ? Math.round((mk.lastT * 1000 - midnight) / 60e3) : -1;
        try { markDist(s, session, g, lastM0); } catch (e) { log.warn?.(`[vol-line-engine] dist mark ${s}: ${e.message}`); }
        const sig = fc?.session_date === session ? fc?.instruments?.[s]?.ladder?.sigma_daily_pct : null;
        const lastM = mk.lastT ? Math.round((mk.lastT * 1000 - midnight) / 60e3) : -1;
        const open = g.open_[0] ?? mk.bars[0]?.o ?? null;
        const why = !q ? 'no QLIKE lines for this market' : !fin(sig) ? 'no Vol Forecast sigma for this session' : !fin(open) ? 'no 00:00 bar yet' : null;
        mk.state = { open, sig: fin(sig) ? sig / 100 : null, lastM, why, profileN: prof[s]?.n ?? 0 };
        if (why) { summary[s] = { idle: why }; continue; }
        const widths = {};
        for (const k of ['hl', 'cup', 'cdn']) for (const p of [50, 75, 90]) widths[`${k}_p${p}`] = q[`${k}_p${p}`] / 100;
        const day = { open, sig: sig / 100, widths, releases: mem.cal ?? [], profile: profileRow(prof[s]), ...g };
        const { rows, levels, pre } = touchRows(day, P, lastM);
        mk.levels = levels; mk.pre = pre;
        const meta = { open, sig: r6(sig / 100), widths, releases: mem.cal ?? [] };
        if (JSON.stringify(L.days[s]) !== JSON.stringify(meta)) { L.days[s] = meta; logDirty = true; }
        let added = 0, filled = 0;
        for (const r of rows) {
          const k = `${s}|${r.m}|${r.key}|${r.side}`, old = seen.get(k);
          if (!old) {
            const row = { market: s, m: r.m, time: new Date(midnight + r.m * 60e3).toISOString(), key: r.key, fam: r.fam, q: r.q, side: r.side, n: r.n,
              level: +r.level.toPrecision(8), p: r6(r.p), p_old: r6(r.p_old), y: r.y, f: Object.fromEntries(Object.entries(r.f).filter(([c]) => !c.startsWith('hr_')).map(([c, v]) => [c, r6(v)])),
              hour: hourOf(r.hour), thr: p8(r.thr), rej: p8(r.rej), pw: r.pw ? r.pw.map(r6) : null, y240: r.y240, m240: r.m240 ?? null, late: t - (midnight + (r.m + 1) * 60e3) > LATE_MS || r.p == null,
              inputs: { sig: r6(sig / 100), open, releases: mem.cal ?? null, profileN: prof[s]?.n ?? 0, lineset: 'live QLIKE CFD board' } };
            L.rows.push(row); seen.set(k, row); added++; logDirty = true;
          } else {
            // odds first available after the touch (profile warming, restart): shown, flagged late, never in the forward test
            if (old.p == null && r.p != null) { old.p = r6(r.p); old.late = true; logDirty = true; }
            if (old.y === -1 && r.y !== -1) { old.y = r.y; old.hour = hourOf(r.hour); filled++; logDirty = true; }
            if ((old.y240 == null || old.y240 === -1) && r.y240 !== -1) { old.y240 = r.y240; old.thr = old.thr ?? p8(r.thr); old.rej = old.rej ?? p8(r.rej); logDirty = true; }
            if (old.m240 == null && r.m240 != null) { old.m240 = r.m240; logDirty = true; }
            if (old.pw == null && r.pw) { old.pw = r.pw.map(r6); old.lateWhich = true; logDirty = true; }
            else if (!old.hour?.usual && r.hour?.usual) { old.hour = hourOf(r.hour); logDirty = true; }
          }
        }
        // return touches (book section 53): price back at a Close / Proj line from outside. Own fit, own log, own scorecard;
        // the touches above and their forward test are not changed. Through / rejected (section 54) by the way price travels.
        let retAdded = 0;
        if (P.ret) for (const r of touchRows(day, P.ret, lastM, { ret: true }).rows) {
          const k = `${s}|${r.m}|${r.key}|${r.side}`, old = seenRet.get(k);
          if (!old) {
            const row = { market: s, ret: 1, m: r.m, time: new Date(midnight + r.m * 60e3).toISOString(), key: r.key, fam: r.fam, q: r.q, side: r.side, n: r.n,
              level: p8(r.level), p: r6(r.p), p_old: r6(r.p_old), y: r.y, f: Object.fromEntries(Object.entries(r.f).filter(([c]) => !c.startsWith('hr_')).map(([c, v]) => [c, r6(v)])),
              hour: hourOf(r.hour), thr: p8(r.thr), rej: p8(r.rej), pw: r.pw ? r.pw.map(r6) : null, y240: r.y240, m240: r.m240 ?? null, late: t - (midnight + (r.m + 1) * 60e3) > LATE_MS || r.p == null };
            L.ret.push(row); seenRet.set(k, row); retAdded++; logDirty = true;
          } else {
            if (old.p == null && r.p != null) { old.p = r6(r.p); old.p_old = r6(r.p_old); old.late = true; logDirty = true; }
            if (old.y === -1 && r.y !== -1) { old.y = r.y; old.hour = hourOf(r.hour); logDirty = true; }
            else if (!old.hour?.usual && r.hour?.usual) { old.hour = hourOf(r.hour); logDirty = true; }
            if (old.thr == null) { old.thr = p8(r.thr); old.rej = p8(r.rej); logDirty = true; }
            if ((old.y240 == null || old.y240 === -1) && r.y240 !== old.y240) { old.y240 = r.y240; logDirty = true; }
            if (old.m240 == null && r.m240 != null) { old.m240 = r.m240; logDirty = true; }
            if (old.pw == null && r.pw) { old.pw = r.pw.map(r6); old.lateWhich = true; logDirty = true; }
          }
        }
        // 2-hour checkpoints: the Vol Forecast widths at the daily sigma (the research's history had used = daily)
        const Lf = fc?.session_date === session ? fc?.instruments?.[s]?.ladder : null;
        const sc = fin(Lf?.sigma_used_pct) && Lf.sigma_used_pct > 0 ? sig / Lf.sigma_used_pct : null;
        const cw = sc ? { oh_p50: Lf.oh?.p50 * sc / 100, ol_p50: Lf.ol?.p50 * sc / 100, hl_p50: Lf.hl?.p50 * sc / 100 } : null;
        const Dd = dist[s];
        const cpr = P.cp ? cpRows({ ...day, cw, G: Dd?.ctxDate === session ? Dd.G ?? [] : [] }, P.cp, lastM) : { rows: [] };
        mk.cpWhy = cpr.why ?? null;
        let cpAdded = 0;
        for (const r of cpr.rows) {
          const old = L.cp.find(x => x.market === s && x.m === r.m);
          if (!old) {
            L.cp.push({ market: s, m: r.m, time: new Date(midnight + r.m * 60e3).toISOString(), side: r.side, p0: p8(r.p0), p: r6(r.p), p_old: r6(r.p_old), y: r.y,
              usual: p8(r.usual), bigAt: p8(r.bigAt), real: p8(r.real), late: t - (midnight + r.m * 60e3) > LATE_MS || r.p == null,
              f: Object.fromEntries(Object.entries(r.f).filter(([c]) => !c.startsWith('q15_') && !c.startsWith('hr_')).map(([c, v]) => [c, r6(v)])),
              inputs: { sig: r6(sig / 100), cw: cw && Object.fromEntries(Object.entries(cw).map(([k, v]) => [k, r6(v)])), marks: Dd?.G?.length ?? 0 } });
            cpAdded++; logDirty = true;
          } else {
            if (old.p == null && r.p != null) { old.p = r6(r.p); old.p_old = r6(r.p_old); old.late = true; logDirty = true; }
            if (old.y === -1 && r.y !== -1) { old.y = r.y; old.real = p8(r.real); logDirty = true; }
            if (old.usual == null && r.usual != null) { old.usual = p8(r.usual); old.bigAt = p8(r.bigAt); logDirty = true; }
          }
        }
        summary[s] = { bars: mk.bars.length, lastM, touches: rows.length, added, filled, retAdded, checkpoints: cpr.rows.length, cpAdded, cpWhy: cpr.why ?? null };
      }
      if (logDirty) { await r2Put(`${PFX}/log/${session}.json`, { session, note: VLE_NOTE, days: L.days, rows: L.rows, cp: L.cp, ret: L.ret }); logDirty = false; sumCache = null; }
      lastRun = { at: new Date(t).toISOString(), trigger, session, markets: summary, profile: built, dist: rolled };
      return lastRun;
    } catch (e) { log.warn?.('[vol-line-engine]', e.message); lastRun = { at: new Date(t).toISOString(), trigger, error: e.message }; return lastRun; }
    finally { busy = false; }
  }

  app.get('/api/vol-line-engine', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const date = String(req.query.date ?? '');
      if (req.query.summary) return res.json(await summary());
      if (req.query.sessions) {
        const ds = await storedSessions(), out = [];
        for (const d of ds) {
          const j = d === mem.session ? await loadLog(d) : await r2Get(`${PFX}/log/${d}.json`).catch(() => null);
          const R = (j?.rows ?? []).filter(r => !r.late);
          out.push({ session: d, touches: j?.rows?.length ?? 0, live: R.length, big: R.filter(r => r.y === 1).length, scored: R.filter(r => r.y >= 0).length,
            which: whichTally(R).lean ?? null, markets: Object.fromEntries(VLE_MARKETS.map(s => [s, (j?.rows ?? []).filter(r => r.market === s).length])) });
        }
        return res.json({ ok: true, current: mem.session, sessions: out });
      }
      const bsym = String(req.query.bars ?? '').toUpperCase();
      if (bsym) {
        if (!VLE_MARKETS.includes(bsym)) return res.status(400).json({ ok: false, error: `bars: one of ${VLE_MARKETS.join(', ')}` });
        // no date: today while the engine has a session, else (market closed, after a restart) the latest stored session
        // (also 22:00-00:00, when the board has moved to tomorrow's session and it has no bars yet)
        const hasToday = mem.session && mem.mk[bsym]?.bars?.length;
        const d = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : hasToday ? mem.session : ((await storedSessions()).filter(x => !mem.session || x < mem.session).pop() ?? mem.session);
        if (!d) return res.json({ ok: false, error: 'no session stored yet' });
        let bars;
        if (d === mem.session && mem.mk[bsym]?.bars?.length) bars = mem.mk[bsym].bars.map(b => [b.t, b.o, b.h, b.l, b.c]);
        else {
          const key = `${d}|${bsym}`;
          if (!barsCache.has(key)) {
            barsCache.set(key, await pastBars(bsym, d));
            while (barsCache.size > BARS_CACHE) barsCache.delete(barsCache.keys().next().value);
          }
          bars = barsCache.get(key);
        }
        const Lg = d === mem.session ? await loadLog(d) : await r2Get(`${PFX}/log/${d}.json`).catch(() => null);
        const dmarks = d === mem.session && dist[bsym]?.ctxDate === d ? dist[bsym].marks
          : (await r2Get(`${PFX}/dist-log/${d}.json`).catch(() => null))?.markets?.[bsym] ?? null;
        // touches before 02:05 (never scored): from the day's lines and bars
        const dm = Lg?.days?.[bsym];
        let pre = d === mem.session ? mem.mk[bsym]?.pre ?? null : null;
        if (!pre && dm?.widths && fin(dm.open) && fin(dm.sig)) {
          const mid0 = londonMidnightMs(d), g0 = toGrid(bars.map(b => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4] })), mid0);
          pre = touchRows({ open: dm.open, sig: dm.sig, widths: dm.widths, releases: [], profile: null, ...g0 }, null, VLE.T0 - 1).pre;
        }
        // m240 (the minute the 4-hour race resolved, display only, added 2026-12-16): rows logged before it existed have
        // none, so recompute it for this session through the SAME touchRows engine - never a second copy of the race.
        const mine = L => (L ?? []).filter(r => r.market === bsym);
        let m240 = null;
        if (mine(Lg?.rows).concat(mine(Lg?.ret)).some(r => r.y240 >= 0 && r.m240 == null) && dm?.widths && fin(dm.open) && fin(dm.sig)) {
          const mid1 = londonMidnightMs(d), g1 = toGrid(bars.map(b => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4] })), mid1);
          const day1 = { open: dm.open, sig: dm.sig, widths: dm.widths, releases: dm.releases ?? [], profile: null, ...g1 };
          m240 = new Map();
          for (const [tag, opts] of [['in', {}], ['ret', { ret: true }]]) {
            try { for (const r of touchRows(day1, null, VLE.NMIN - 1, opts).rows) if (r.m240 != null) m240.set(`${tag}|${r.m}|${r.key}|${r.side}`, r.m240); }
            catch (e) { log.warn?.(`[vol-line-engine] m240 ${bsym} ${d}: ${e.message}`); }
          }
        }
        const withExit = (L, tag, drop) => mine(L).map(drop).map(r => (r.m240 == null && m240 ? { ...r, m240: m240.get(`${tag}|${r.m}|${r.key}|${r.side}`) ?? null } : r));
        return res.json({ ok: true, session: d, market: bsym, midnight: londonMidnightMs(d), day: dm ?? null, dist: dmarks, pre: pre ?? [],
          bars, live: d === mem.session, rows: withExit(Lg?.rows, 'in', ({ f, inputs, ...r }) => r),
          cp: (Lg?.cp ?? []).filter(r => r.market === bsym).map(({ f, inputs, ...r }) => r),
          ret: withExit(Lg?.ret, 'ret', ({ f, ...r }) => r), retGap: PARAMS[bsym]?.ret?.which?.gap_pp ?? null, note: VLE_NOTE });
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const j = date === mem.session ? await loadLog(date) : await r2Get(`${PFX}/log/${date}.json`).catch(() => null);
        return res.json({ ok: !!j, session: date, rows: j?.rows ?? [], ret: j?.ret ?? [], note: VLE_NOTE });
      }
      const L = mem.session ? await loadLog(mem.session) : { rows: [], ret: [] };
      const markets = Object.fromEntries(VLE_MARKETS.map(s => {
        const mk = mem.mk[s] ?? {}, P = PARAMS[s];
        return [s, { state: mk.state ?? null, last: mk.bars?.length ? mk.bars[mk.bars.length - 1].c : null, levels: mk.levels ?? null,
          rows: L.rows.filter(r => r.market === s).map(({ f, inputs, ...r }) => r),
          ret: (L.ret ?? []).filter(r => r.market === s).map(({ f, ...r }) => r),
          cp: (L.cp ?? []).filter(r => r.market === s).map(({ f, inputs, ...r }) => r), cpWhy: mk.cpWhy ?? null, frozenThrough: P?.frozen_through, profileSessions: prof[s]?.n ?? 0, dist: distInfo(s) }];
      }));
      res.json({ ok: true, session: mem.session, lastRun, markets, note: VLE_NOTE,
        rules: { touch: 'a minute bar reaches the line from inside (high for lines above, low for lines below); re-armed after 0.1 x the day sigma; rows 02:05-20:00 London',
          returnTouch: 'ret: price traded beyond a Close / Proj line by 0.1 x the day sigma, then comes back to it from outside; own frozen fits (book sections 53 and 54)',
          whichWay: 'thr / rej / y240 / pw on every touch are named by the way price is travelling: through (0) = it carries on to the next level first, rejected (1) = it turns back first, neither (2), within 4 h',
          bigMove: 'realised variance from the minute after the touch over 60 minutes >= 1.5 x sigma^2 x the clock share of that hour (last 252 sessions)',
          forecastKnown: 'when the touch bar closes; the touch bar itself is not read', releases: 'US majors (USD high impact, FOMC, NFP, CPI) from the week calendar' } });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  /** The forward scorecard over every stored session: live rows only (odds given when the touch bar closed), outcome known. */
  async function summary() {
    if (sumCache && now() - sumCache.at < SUM_TTL) return sumCache.body;
    const keys = (await (deps.r2List ?? (async () => []))(`${PFX}/log/`)).map(k => (typeof k === 'string' ? k : k.key)).filter(k => /\d{4}-\d{2}-\d{2}\.json$/.test(k)).sort();
    const all = [], cps = [], rets = [];
    for (const k of keys) {
      const j = k.endsWith(`${mem.session}.json`) && logRows ? logRows : await r2Get(k).catch(() => null);
      for (const r of j?.rows ?? []) all.push({ ...r, session: k.slice(-15, -5) });
      for (const r of j?.cp ?? []) cps.push({ ...r, session: k.slice(-15, -5) });
      for (const r of j?.ret ?? []) rets.push({ ...r, session: k.slice(-15, -5) });
    }
    body = scoreRows(all, keys.map(k => k.slice(-15, -5)));
    const c = scoreRows(cps, keys.map(k => k.slice(-15, -5)));
    body.checkpoints = { markets: c.markets, all: c.all, rule: 'live checkpoints only (odds when bar m-1 closed); outcome = next 2 h >= 1.5 x the clock-implied variance; benchmark forecast + range + hour. Read each market at 500 checkpoints.' };
    const q = scoreRows(rets);
    body.returns = { markets: q.markets, all: q.all, from: rets[0]?.session ?? null, rule: 'return touches (book section 53), live rows only; benchmark = forecast + range + hour fitted on return touches. Read each market at 500.' };
    sumCache = { at: now(), body };
    return body;
  }
  let body = null;

  return { tick, summary, state: () => ({ mem, prof, dist, lastRun }) };
}
