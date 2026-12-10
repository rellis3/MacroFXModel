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
// SIZE ONLY: the odds say how big the next hour is likely to be, never which way. No Telegram.
import { touchRows, dayShares, VLE } from './volLineEngine.js';
import { qlikeTodayLevels } from './ladderV2ShadowRoutes.js';
import { qlikeParams } from './ladderV2Qlike.js';
import { oandaCandles } from './volStateRoutes.js';
import { londonParts } from './jarvis/jarvisLogic.js';
import { londonMidnightMs } from './qlikeLevelAlerts.js';
import { readFileSync } from 'node:fs';

export const VLE_MARKETS = ['GOLD', 'EURUSD', 'GBPUSD', 'NQ'];
const PARAMS = JSON.parse(readFileSync(new URL('./volLineEngineParams.json', import.meta.url), 'utf8')).instruments;
const PFX = 'vol-line-engine';
const BOARD_TTL = 30 * 60e3, CAL_TTL = 30 * 60e3, BUILD_PER_TICK = 6, KEEP = VLE.PROF_N;
export const VLE_NOTE = 'Chance that the next hour after a line touch is a big one (realised variance at least 1.5 x what this clock usually carries). Size only, never direction. Frozen research engine BE1 (book section 39), fitted to 2026-12-01; the benchmark is the same model with only the forecast, the range so far and the clock.';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const r6 = v => (fin(v) ? Math.round(v * 1e6) / 1e6 : null);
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

export function mountVolLineEngine(app, deps) {
  const { r2Get, r2Put, weekOpen = () => true, now = () => Date.now(), log = console,
    getBoard = () => qlikeTodayLevels('cfd'), getForecast = () => null, getEvents = async () => [],
    candles = (inst, q) => oandaCandles(inst, q) } = deps;
  let mem = { session: null, board: null, boardAt: 0, cal: null, calAt: 0, mk: {} };
  const prof = {};          // SYM -> { through, dates: [..], sum: number[], n } (sessions with shares, oldest first)
  let logRows = null, logDirty = false, busy = false, lastRun = null;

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

  const profileRow = P => (P && P.n >= VLE.MIN_SESS ? P.sum.map(v => v / P.n) : null);

  const loadLog = async session => {
    if (logRows && logRows.session === session) return logRows;
    const j = await r2Get(`${PFX}/log/${session}.json`).catch(() => null);
    logRows = { session, rows: Array.isArray(j?.rows) ? j.rows : [] };
    return logRows;
  };

  async function tick(trigger = 'poll') {
    const t = now();
    if (busy) return { ok: false, why: 'already running' };
    if (!weekOpen(t)) { lastRun = { at: new Date(t).toISOString(), trigger, idle: 'FX week closed' }; return lastRun; }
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
      if (session !== lp.date || lp.mins >= 22 * 60 + 2) { lastRun = { at: new Date(t).toISOString(), trigger, idle: `outside the session (${session}, London ${lp.hm})`, profile: built }; return lastRun; }
      const midnight = londonMidnightMs(session);
      if (!mem.cal || t - mem.calAt > CAL_TTL) { try { mem.cal = usMajorMinutes(await getEvents(), midnight); mem.calAt = t; } catch (e) { log.warn?.('[vol-line-engine] calendar', e.message); mem.cal = mem.cal ?? null; } }
      const fc = getForecast();
      const L = await loadLog(session);
      const seen = new Map(L.rows.map(r => [`${r.market}|${r.m}|${r.key}|${r.side}`, r]));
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
        const sig = fc?.session_date === session ? fc?.instruments?.[s]?.ladder?.sigma_daily_pct : null;
        const lastM = mk.lastT ? Math.round((mk.lastT * 1000 - midnight) / 60e3) : -1;
        const open = g.open_[0] ?? mk.bars[0]?.o ?? null;
        const why = !q ? 'no QLIKE lines for this market' : !fin(sig) ? 'no Vol Forecast sigma for this session' : !fin(open) ? 'no 00:00 bar yet' : null;
        mk.state = { open, sig: fin(sig) ? sig / 100 : null, lastM, why, profileN: prof[s]?.n ?? 0 };
        if (why) { summary[s] = { idle: why }; continue; }
        const widths = {};
        for (const k of ['hl', 'cup', 'cdn']) for (const p of [50, 75, 90]) widths[`${k}_p${p}`] = q[`${k}_p${p}`] / 100;
        const day = { open, sig: sig / 100, widths, releases: mem.cal ?? [], profile: profileRow(prof[s]), ...g };
        const { rows, levels } = touchRows(day, P, lastM);
        mk.levels = levels;
        let added = 0, filled = 0;
        for (const r of rows) {
          const k = `${s}|${r.m}|${r.key}|${r.side}`, old = seen.get(k);
          if (!old) {
            const row = { market: s, m: r.m, time: new Date(midnight + r.m * 60e3).toISOString(), key: r.key, fam: r.fam, q: r.q, side: r.side, n: r.n,
              level: +r.level.toPrecision(8), p: r6(r.p), p_old: r6(r.p_old), y: r.y, f: Object.fromEntries(Object.entries(r.f).filter(([c]) => !c.startsWith('hr_')).map(([c, v]) => [c, r6(v)])),
              inputs: { sig: r6(sig / 100), open, releases: mem.cal ?? null, profileN: prof[s]?.n ?? 0, lineset: 'live QLIKE CFD board' } };
            L.rows.push(row); seen.set(k, row); added++; logDirty = true;
          } else if (old.y === -1 && r.y !== -1) { old.y = r.y; filled++; logDirty = true; }
        }
        summary[s] = { bars: mk.bars.length, lastM, touches: rows.length, added, filled };
      }
      if (logDirty) { await r2Put(`${PFX}/log/${session}.json`, { session, note: VLE_NOTE, rows: L.rows }); logDirty = false; }
      lastRun = { at: new Date(t).toISOString(), trigger, session, markets: summary, profile: built };
      return lastRun;
    } catch (e) { log.warn?.('[vol-line-engine]', e.message); lastRun = { at: new Date(t).toISOString(), trigger, error: e.message }; return lastRun; }
    finally { busy = false; }
  }

  app.get('/api/vol-line-engine', async (req, res) => {
    try {
      res.set('Cache-Control', 'no-store');
      const date = String(req.query.date ?? '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const j = date === mem.session ? await loadLog(date) : await r2Get(`${PFX}/log/${date}.json`).catch(() => null);
        return res.json({ ok: !!j, session: date, rows: j?.rows ?? [], note: VLE_NOTE });
      }
      const L = mem.session ? await loadLog(mem.session) : { rows: [] };
      const markets = Object.fromEntries(VLE_MARKETS.map(s => {
        const mk = mem.mk[s] ?? {}, P = PARAMS[s];
        return [s, { state: mk.state ?? null, last: mk.bars?.length ? mk.bars[mk.bars.length - 1].c : null, levels: mk.levels ?? null,
          rows: L.rows.filter(r => r.market === s).map(({ f, inputs, ...r }) => r), frozenThrough: P?.frozen_through, profileSessions: prof[s]?.n ?? 0 }];
      }));
      res.json({ ok: true, session: mem.session, lastRun, markets, note: VLE_NOTE,
        rules: { touch: 'a minute bar reaches the line from inside (high for lines above, low for lines below); re-armed after 0.1 x the day sigma; rows 02:05-20:00 London',
          bigMove: 'realised variance from the minute after the touch over 60 minutes >= 1.5 x sigma^2 x the clock share of that hour (last 252 sessions)',
          forecastKnown: 'when the touch bar closes; the touch bar itself is not read', releases: 'US majors (USD high impact, FOMC, NFP, CPI) from the week calendar' } });
    } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  return { tick, state: () => ({ mem, prof, lastRun }) };
}
