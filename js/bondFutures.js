// js/bondFutures.js: BOND FUTURES in the place of OANDA's bond CFDs (owner yes, 2026-12-28).
//
// OANDA stopped printing its bond CFDs on 2026-12-04. Each was priced off an exchange future; the laptop pulls those futures from IB Gateway every 15 minutes
// (scripts/rates_line/refresh_bond_futures.py -> KV bond_fut_m15_v1: per root the most active contract's 15-minute bars over 60 days, the whole window each push,
// so a stored series is one contract with no roll seam). This module hands a reader the future's bars in the OANDA candle shape when it asks for the CFD.
//
// SAME INSTRUMENT, NOT THE SAME NUMBER. A CFD tracked its future bar for bar (US 2-year, 16 Nov to 4 Dec 2026: 15-minute changes 0.97 correlated, 363 of 363
// real moves the same sign) but sat a few ticks away from it and could follow another contract month, so LEVELS are the future's own. A reader of changes,
// ranges and co-movement reads on unchanged; one that compares today's level with a CFD level stored before 4 December would see a step that is not a move,
// which is why the whole requested window comes from the future (never the CFD's old bars spliced to the future's new ones).
//
// Pure: no fetch, no clock (now is passed in). Tested in js/bondFutures.test.mjs.

export const KV_KEY = 'bond_fut_m15_v1', KV_KEY_M5 = 'bond_fut_m5_v1';   // the second holds the same contracts at 5 minutes over the last 10 days
/** OANDA instrument -> futures root */
export const ROOT_OF = { USB02Y_USD: 'ZT', USB05Y_USD: 'ZF', USB10Y_USD: 'ZN', USB30Y_USD: 'ZB', DE10YB_EUR: 'FGBL', UK10YB_GBP: 'R' };
export const NAME_OF = { ZT: 'US 2-year note future', ZF: 'US 5-year note future', ZN: 'US 10-year note future', ZB: 'US 30-year bond future', FGBL: 'Bund future', FGBS: 'Schatz future', R: 'Long Gilt future' };
const STEP_MIN = { M15: 15, M30: 30, H1: 60, H2: 120, H4: 240 };
export const MAX_AGE_H = 96;   // a weekend plus a holiday: older than this the future is not handed over either

// the New York date a bar belongs to on OANDA's daily candles, which run 17:00 to 17:00 New York
const _ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
function nyDay(sec) {
  const p = Object.fromEntries(_ny.formatToParts(new Date(sec * 1000)).map(x => [x.type, x.value]));
  const d = new Date(`${p.year}-${p.month}-${p.day}T00:00:00Z`); if (+p.hour >= 17) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Can this instrument and granularity be served from the store? (M1 and M5 cannot: the store is 15-minute bars.) */
export const serves = (inst, gran) => !!ROOT_OF[inst] && (gran === 'D' || gran === 'M5' || !!STEP_MIN[gran]);
/** Which store a granularity is read from. */
export const storeKeyFor = gran => (gran === 'M5' ? KV_KEY_M5 : KV_KEY);

/** The store's newest bar for a root: { time (epoch s), contract } or null. */
export function newest(store, root) { const r = store?.roots?.[root], b = r?.bars?.at(-1); return b ? { time: b[0], contract: r.contract ?? null } : null; }

/**
 * The future's bars for an OANDA bond instrument, in the OANDA candle shape [{ time (epoch s, bar OPEN), open, high, low, close, volume }], ascending.
 * gran: M15 (as stored), M30 / H1 / H2 / H4 (UTC grid), D (17:00 New York days, `time` = the day's first bar). null when the instrument is not a bond,
 * the granularity is finer than the store, the root is not held, or its newest bar is older than MAX_AGE_H before `now`.
 */
export function barsFor(store, inst, gran, { fromMs = 0, toMs = Infinity, count = null, now = Date.now() } = {}) {
  if (!serves(inst, gran)) return null;
  const root = ROOT_OF[inst], rows = store?.roots?.[root]?.bars; if (!Array.isArray(rows) || !rows.length) return null;
  if (now - rows.at(-1)[0] * 1000 > MAX_AGE_H * 3600e3) return null;
  const from = fromMs / 1000, to = toMs / 1000, out = [];
  if (gran === 'M5' && store.granularity !== 'M5') return null;   // 5-minute bars come only from the 5-minute store
  if (gran === 'M15' || gran === 'M5') { for (const b of rows) if (b[0] >= from && b[0] <= to) out.push({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] ?? 0 }); }
  else {
    const key = gran === 'D' ? b => nyDay(b[0]) : (step => b => Math.floor(b[0] / step) * step)(STEP_MIN[gran] * 60);
    let cur = null, ck = null;
    for (const b of rows) {
      if (b[0] < from || b[0] > to) continue;
      const k = key(b);
      if (k !== ck) { if (cur) out.push(cur); ck = k; cur = { time: gran === 'D' ? b[0] : k, open: b[1], high: b[2], low: b[3], close: b[4], volume: b[5] ?? 0 }; }
      else { cur.high = Math.max(cur.high, b[2]); cur.low = Math.min(cur.low, b[3]); cur.close = b[4]; cur.volume += b[5] ?? 0; }
    }
    if (cur) out.push(cur);
  }
  const res = count ? out.slice(-count) : out;
  return res.length ? res : null;
}

/** What is held, for the status route and the health board: one row per root. */
export function status(store, now = Date.now()) {
  return Object.keys(NAME_OF).map(root => { const r = store?.roots?.[root], b = r?.bars ?? [];
    return { root, name: NAME_OF[root], stands_in_for: Object.entries(ROOT_OF).find(([, v]) => v === root)?.[0] ?? null, contract: r?.contract ?? null, bars: b.length,
      first: b.length ? new Date(b[0][0] * 1000).toISOString() : null, last: b.length ? new Date(b.at(-1)[0] * 1000).toISOString() : null,
      ageH: b.length ? Math.round((now - b.at(-1)[0] * 1000) / 36e5 * 10) / 10 : null, carried: !!r?.carried, error: store?.errors?.[root] ?? null }; });
}

/**
 * TODAY'S MOVE IN YIELDS, read from the futures (owner, 2026-12-30: "build the macro bias, then the bond futures"). The official yields are a day old at best, so nothing on the site
 * could say what German, UK or US yields were doing today. A future's percent move divided by PER_POINT is the yield's move.
 * PER_POINT was fitted on the store's own 60 days against the official daily yield (Oct to Dec 2026, spread of one over the spread of the other), each at the hour its yield is set.
 * Daily moves lined up 0.96 (US 2-year, 21:00 London), 0.97 (US 10-year, 20:00), 0.93 (German 2-year, 11:00), 0.91 (German 10-year, 11:00) and 0.91 (UK 10-year, 16:00), on 29 to 55 days.
 * So: a close estimate of a CHANGE, never a level. since = the last bar before 00:00 London. A root whose newest bar is over MOVE_AGE_H old, or with no bar today, is left out.
 */
export const PER_POINT = { ZT: 2.1, ZN: 6.4, FGBS: 2.1, FGBL: 9.2, R: 10.5 }, MOVE_AGE_H = 3;
const _ldn = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The last session's moves, for a day with none of its own: { day, today } where today is what movesToday said at that session's last bar. null when no bar is held. */
export function lastMoves(store) {
  const at = Math.max(0, ...Object.keys(PER_POINT).map(r => store?.roots?.[r]?.bars?.at(-1)?.[0] ?? 0)) * 1000; return at ? { day: _ldn.format(new Date(at)), today: movesToday(store, at) } : null;
}
export function movesToday(store, now = Date.now()) {
  const today = _ldn.format(new Date(now)), out = {};
  for (const [root, k] of Object.entries(PER_POINT)) {
    const b = store?.roots?.[root]?.bars, last = b?.at(-1); if (!last || now - last[0] * 1000 > MOVE_AGE_H * 3600e3 || _ldn.format(new Date(last[0] * 1000)) !== today) continue;
    let i = b.length - 1; while (i >= 0 && _ldn.format(new Date(b[i][0] * 1000)) === today) i--;
    const ref = b[i]; if (!ref || !(ref[4] > 0) || last[0] - ref[0] > 5 * 86400) continue;
    // the day's path, so a page can ask WHEN yields moved (js/core/reasonFit.js): the change since the last bar before midnight, one point a bar
    const day = b.slice(i), mv = x => Math.round(-Math.log(x[4] / ref[4]) * 1e4 / k * 10) / 10;
    out[root] = { bp: mv(last), at: (last[0] + 900) * 1000, since: (ref[0] + 900) * 1000, path: day.map(mv), pathT: day.map(x => (x[0] + 900) * 1000) };
  }
  return out;
}
