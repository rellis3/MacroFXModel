// node js/core/yield2y.test.mjs
import assert from 'node:assert/strict';
import { coreStore, rowOf, compare, check } from './yield2y.js';
import { checkEnvelope } from './registry.js';

const now = Date.parse('2026-12-02T12:00:00Z');   // a Wednesday
const days = ['2026-11-20', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-30', '2026-12-01'];
const ser = vals => days.map((date, i) => ({ date, value: vals[i] }));
const usd = ser([4.60, 4.62, 4.63, 4.61, 4.61, 4.69, 4.74, 4.84]);
const store = { generatedAt: '2026-12-02T05:37:50.018Z', byCcy: {
  USD: { ok: true, source: 'FRED DGS2', url: 'u', points: usd, last: usd.at(-1), error: null, lastOkAt: '2026-12-02T05:37:50.018Z' },
  GBP: { ok: true, tenor: '2y', source: 'BoE GLC nominal spot 2y', points: ser([4.80, 4.81, 4.80, 4.75, 4.79, 4.85, 4.85, 4.86]) },
  AUD: { ok: true, source: 'RBA F2', points: [{ date: '2026-11-18', value: 4.8 }, { date: '2026-11-19', value: 4.7 }, { date: '2026-11-20', value: 4.7 }, { date: '2026-11-21', value: 4.6 }, { date: '2026-11-24', value: 4.58 }, { date: '2026-11-25', value: 4.586 }] },
  NZD: { ok: false, source: 'RBNZ B2', points: [], error: 'HTTP 403 (RBNZ firewall block page)' },
  JPY: { ok: true, source: 'MoF', points: [...ser([1.7, 1.7, 1.7, 1.7, 1.7, 1.76, 1.80, 1.81]), { date: '2026-12-03', value: 9 }] },   // a future-dated print is ignored
} };

// one row: level, 1-day and 5-business-day change (5 prints back), source
const u = rowOf('USD', usd, now, store.byCcy.USD);
assert.equal(u.level, 4.84);
assert.equal(u.date, '2026-12-01');
assert.equal(u.chg1dBp, 10);
assert.equal(u.chg5dBp, 21);          // 4.84 - 4.63 (2026-11-24 is the 6th from last)
assert.equal(u.from5dDate, '2026-11-24');
assert.equal(u.source.label, 'FRED DGS2');
assert.equal(u.stale, false);
assert.equal(rowOf('USD', usd.slice(0, 3), now).chg5dBp, null);   // too few prints: no change, with a reason
assert.match(rowOf('USD', usd.slice(0, 3), now).chg5dWhy, /only 3/);

const core = coreStore(store, now);
assert.deepEqual(checkEnvelope(core), []);
assert.equal(core.dataset, 'yield-2y');
assert.equal(core.asOf, '2026-12-01T00:00:00.000Z');
assert.equal(core.sources[0].id, 'yield2y_daily_v1');
assert.equal(core.data.ccys.GBP.tenor, '2y');
assert.equal(core.data.ccys.JPY.date, '2026-12-01');
assert.equal(core.data.ccys.NZD.ok, false);
assert.equal(core.data.ccys.NZD.level, null);
assert.equal(core.data.ccys.CHF.ok, false);                        // not in the store at all
assert.equal(core.data.ccys.AUD.stale, true);                      // 7 days old
assert.equal(core.stale, true);
assert.match(core.staleWhy, /AUD 2026-11-25/);
assert.ok(core.notes.some(n => /NZD: no 2y series held \(HTTP 403/.test(n)));
assert.equal(coreStore({ generatedAt: '2026-11-29T05:30:00Z', byCcy: { USD: store.byCcy.USD } }, now).stale, true);   // store missed rebuilds
assert.equal(coreStore({ generatedAt: '2026-12-02T05:30:00Z', byCcy: { USD: store.byCcy.USD } }, now).stale, false);
assert.equal(coreStore(null, now).ok, false);
assert.deepEqual(checkEnvelope(coreStore(null, now)), []);

// checks (levels compared in bp)
assert.equal(check('USD', 'level', 'w', 4.84, 4.86, { scale: 100 }).verdict, 'agree');
assert.equal(check('USD', 'level', 'w', 4.84, 4.90, { scale: 100 }).diff, 6);
assert.equal(check('USD', 'x', 'w', 10, null).verdict, 'old-missing');
assert.equal(check('USD', 'x', 'w', null, null), null);

const cmp = compare({ core, now,
  y2: { byCcy: store.byCcy, week: { USD: { ok: true, weekBp: 21, level: 4.84, date: '2026-12-01' } } },
  gy: { rows: [{ ccy: 'USD', y2: 4.84, asOf: '2026-12-01' }, { ccy: 'EUR', y2: 3.0, asOf: '2026-12-01' }, { ccy: 'GBP', y2: 4.86, asOf: '2026-12-01', note: '5y' }] },
  gys: { series: { USD: { y2: usd }, EUR: { y2: ser([3, 3, 3, 3, 3, 3, 3, 3]) } } },
  g10: { rows: [{ ccy: 'USD', short: { tenor: '2y', value: 4.74, date: '2026-11-30' } }, { ccy: 'NZD', short: null, note: 'no New Zealand yields' }] },
  yc: { byCcy: { USD: { latestShort: 4.68, shortDate: '2026-11-01' } } },
  rb: { tenors: [{ k: '2y', level: 4.84, asOf: '2026-12-01', chg1d: 10, chg5d: 19 }] } });
const get = (way, m, c = 'USD') => cmp.rows.find(r => r.way === way && r.measure === m && r.ccy === c);
assert.equal(get('y2-route', '5-day change').verdict, 'agree');
assert.equal(get('gy-board', 'level').verdict, 'agree');
assert.equal(get('gy-series', 'level, same date').diff, 0);
assert.equal(get('gy-series', '5-day change, same end date').other, 21);
assert.equal(get('g10-archive', 'level').diff, -10);
assert.match(get('g10-archive', 'level').note, /different dates/);
assert.equal(get('g10-archive', 'level', 'NZD'), undefined);       // neither side has a number: no row
assert.equal(get('yield-curve', 'level').verdict, 'differ');
assert.equal(get('rates-board', '5-day change').diff, -2);
assert.equal(get('rates-board', '1-day change').verdict, 'agree');
assert.equal(get('gy-series', 'level, same date', 'EUR'), undefined);   // the core holds no EUR print, so there is no date to match
assert.equal(get('gy-board', 'level', 'EUR').verdict, 'core-missing');
assert.equal(cmp.summary.checks, cmp.rows.length);
assert.equal(cmp.byWay['yield-curve'].differ, 1);
console.log('yield2y core: ok');

// the quant check (js/core/quality.js): every row stamped; an impossible level is withheld; a repeated date with two values is withheld; a big day only warns
{
  assert.ok(core.quality && ['pass', 'warn', 'fail'].includes(core.quality.status));
  assert.deepEqual(checkEnvelope(core), []);
  assert.equal(core.quality.byKey.USD, 'pass');
  const long = Array.from({ length: 40 }, (_, i) => ({ date: new Date(Date.parse('2026-10-01T00:00:00Z') + i * 864e5).toISOString().slice(0, 10), value: 4 + (i % 3) * 0.02 }))
    .filter(p => ![0, 6].includes(new Date(`${p.date}T00:00:00Z`).getUTCDay()));
  const n2 = Date.parse(long.at(-1).date + 'T12:00:00Z') + 864e5 * (new Date(long.at(-1).date + 'T00:00:00Z').getUTCDay() === 5 ? 3 : 1);
  const bad = coreStore({ generatedAt: new Date(n2 - 3600e3).toISOString(), byCcy: {
    USD: { ok: true, points: [...long.slice(0, -1), { date: long.at(-1).date, value: 450 }] },                                   // bp held as %
    EUR: { ok: true, points: [...long, { date: long.at(-1).date, value: 4.5 }] },                                                // same date, two values
    GBP: { ok: true, points: [...long.slice(0, -1), { date: long.at(-1).date, value: long.at(-2).value + 0.6 }] },              // +60bp in a day
    CAD: { ok: false, error: 'HTTP 500', points: long },
  } }, n2);
  assert.equal(bad.data.ccys.USD.ok, false); assert.equal(bad.data.ccys.USD.level, null); assert.match(bad.data.ccys.USD.withheld, /outside what is possible/);
  assert.equal(bad.data.ccys.EUR.level, null); assert.match(bad.data.ccys.EUR.withheld, /different values/);
  assert.equal(bad.quality.byKey.GBP, 'warn'); assert.ok(bad.data.ccys.GBP.level > 4.5);                                      // kept, flagged
  assert.ok(bad.quality.issues.some(x => x.key === 'GBP' && x.id === 'jump-1d'));
  assert.ok(bad.quality.issues.some(x => x.key === 'CAD' && x.id === 'fetch' && x.status === 'warn'));
  assert.equal(bad.quality.status, 'fail'); assert.equal(bad.quality.counts.fail, 2);
  console.log('yield2y quality: ok');
}
