// Shared data loader for the swing-book replay and the noise-stop study (scripts/swing-noise-stop/run.mjs), moved out of replay.mjs unchanged
// (2026-12-11) so both read identical data. See replay.mjs for the data notes.
import fs from 'node:fs'; import path from 'node:path';
import { coreStore } from '../../js/core/swingBook.js';
// The engine version these studies ran on (swing-noise-stop, swing-book-net-bench: core-swingbook-3). SWING_BOOK_VERSION replays another one.
const VERSION = process.env.SWING_BOOK_VERSION ?? 'core-swingbook-3';

export function load(DIR) {
  const J = f => JSON.parse(fs.readFileSync(path.join(DIR, f)));
  const yahoo = f => { const r = J(f).chart.result[0], tz = r.meta.exchangeTimezoneName, q = r.indicators.quote[0];
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz }); const m = new Map();
    r.timestamp.forEach((t, i) => { const o = q.open[i]; if (o > 0) m.set(fmt.format(new Date(t * 1e3)), { o, h: q.high[i] ?? o, l: q.low[i] ?? o }); });
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, v]) => ({ date, ...v })); };
  // bar dated D: close = next session's open (the midnight price that ends D); high/low of D
  const toBars = rows => rows.slice(0, -1).map((r, i) => ({ date: r.date, o: r.o, h: Math.max(r.h, r.o), l: Math.min(r.l, r.o), c: rows[i + 1].o, complete: true }));
  const px = J('prices.json'), bars = {};
  for (const [p, s] of Object.entries(px)) bars[`${p.slice(0, 3)}_${p.slice(3)}`] = toBars(s.filter(x => [1, 2, 3, 4, 5].includes(new Date(x.d + 'T12:00:00Z').getUTCDay())).map(x => ({ date: x.d, o: x.o, h: x.o, l: x.o })));
  bars.USD_SEK = toBars(yahoo('fx_USDSEK.json')); bars.USD_CHF = toBars(yahoo('fx_USDCHF.json'));
  // FXHL=1 (fault fix 2026-12-12): the FX bars above carry high = low = open (prices.json holds midnight opens only), so intraday stop
  // touches were never seen. With FXHL=1 every FX pair that has <dataDir>/fxhl/<PAIR>.json (OANDA London-midnight daily mid, Sunday stub
  // folded into Monday; scripts/swing-noise-stop/fetch_fx_hl.mjs) uses those full bars instead, as the live book does.
  if (process.env.FXHL) for (const k of Object.keys(bars).filter(x => /^[A-Z]{3}_[A-Z]{3}$/.test(x))) {
    const f = path.join(DIR, 'fxhl', k.replace('_', '') + '.json'); if (!fs.existsSync(f)) continue;
    bars[k] = J(path.join('fxhl', k.replace('_', '') + '.json')).map(r => ({ date: r.date, o: r.o, h: r.h, l: r.l, c: r.c, complete: true }));
  }
  const FUT = { SPX500_USD: 'ES', NAS100_USD: 'NQ', US30_USD: 'YM', US2000_USD: 'RTY', JP225_USD: 'NIY', XAU_USD: 'GC', XAG_USD: 'SI', XPT_USD: 'PL', WTICO_USD: 'CL', BCO_USD: 'BZ', NATGAS_USD: 'NG', XCU_USD: 'HG' };
  for (const [s, f] of Object.entries(FUT)) bars[s] = toBars(yahoo(`fut/${f}.json`));
  const y2 = J('y2.json');
  const fred = id => fs.readFileSync(path.join(DIR, 'drv', `${id}.csv`), 'utf8').trim().split('\n').slice(1).map(l => l.split(',')).filter(([, v]) => v && v !== '.').map(([date, v]) => ({ date, value: +v }));
  const vix = yahoo('drv/y_VIX.json').map(r => ({ date: r.date, value: r.o }));
  const has = id => fs.existsSync(path.join(DIR, 'drv', `${id}.csv`));
  const series = { us2y: y2.USD, bei: fred('T10YIE'), tips: fred('DFII10'), hy: has('BAMLH0A0HYM2') ? fred('BAMLH0A0HYM2') : [], vix,
    vix3m: has('VXVCLS') ? fred('VXVCLS') : [], vxn: has('VXNCLS') ? fred('VXNCLS') : [] };   // v2 inputs (COT, surprises, calendar: no history here, so absent)
  const minus = (d, k) => new Date(Date.parse(d + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
  const tail = (arr, d, n = 420) => { const a = arr.filter(x => x.date < d); return a.slice(-n); };
  return { bars, y2, series, minus, tail };
}

/** One midnight: the engine read for `today` on the data a London-midnight issue would hold (FRED cut at D-2; bars and 2y dated before D). */
export function night(D, today, prev = null) {
  const { bars, y2, series, minus, tail } = D, cut = minus(today, 1);   // FRED: dated <= D-2 means < D-1
  const b = Object.fromEntries(Object.entries(bars).map(([k, v]) => [k, tail(v, today, 340)]));
  const s = Object.fromEntries(Object.entries(series).map(([k, v]) => [k, tail(v, cut)]));
  const y = Object.fromEntries(Object.entries(y2).map(([k, v]) => [k, tail(v, today)]));
  return { env: coreStore({ swingBias: null, y2: y, bars: b, series: s, prev }, { now: Date.parse(today + 'T00:10:00Z'), today, version: VERSION }), bars: b };
}
