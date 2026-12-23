// node js/core/yield2y.test.mjs
import assert from 'node:assert/strict';
import { coreStore, rowOf } from './yield2y.js';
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

// readStore: the old _y2Read rule (JSON, no unwrap; any error is null)
{
  const { readStore } = await import('./yield2y.js');
  const assert2 = (await import('node:assert/strict')).default;
  assert2.deepEqual(await readStore({ get: async () => '{"data":{"a":1}}' }), { data: { a: 1 } });
  assert2.equal(await readStore({ get: async () => '{bad' }), null);
  assert2.equal(await readStore({ get: async () => { throw new Error('kv'); } }), null);
  assert2.equal(await readStore({ get: async () => null }), null);
  console.log('yield2y readStore: ok');
}

// core-y2-2 (2026-12-22): honest staleness (more than 2 business days = fail, withheld, the source named) and the change-based estimate
{
  const { coreStore: cs, estimateOf, FRESH_MAX_BD, QUALITY, VERSION } = await import('./yield2y.js');
  const { nowcastY2, businessDaysOld } = await import('./swingBook.js');
  const { proxyBars } = await import('../yield2y.js');
  assert.equal(FRESH_MAX_BD, 2); assert.equal(VERSION, 'core-y2-2'); assert.ok(QUALITY.some(q => q.id === 'fresh' && q.fail));
  const biz = (end, k) => { const out = []; for (let t = Date.parse(`${end}T00:00:00Z`); out.length < k; t -= 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) out.unshift(new Date(t).toISOString().slice(0, 10)); } return out; };
  const flat = (end, v = 3) => biz(end, 30).map((date, i) => ({ date, value: v + (i % 4) * 0.01 }));
  // the threshold, on Tuesday 2026-12-22 evening: Monday's print = 1 business day, Friday's = 2 (the most a next-day publisher shows), Thursday's = 3
  const t = Date.parse('2026-12-22T19:45:00Z');
  const th = cs({ generatedAt: '2026-12-22T18:31:00Z', byCcy: {
    USD: { ok: true, source: 'US Treasury', points: flat('2026-12-21') }, EUR: { ok: true, source: 'ECB', points: flat('2026-12-18') },
    GBP: { ok: true, source: 'BoE GLC nominal spot curve, 2y', points: flat('2026-12-17') },
    CHF: { ok: false, error: 'HTTP 500', source: 'SNB rendoeid', points: flat('2026-11-30') } } }, t);
  assert.equal(th.data.ccys.USD.ok, true); assert.equal(th.quality.byKey.USD, 'pass');
  assert.equal(th.data.ccys.EUR.ok, true); assert.equal(th.data.ccys.EUR.level, flat('2026-12-18').at(-1).value);   // 2 business days: held
  assert.equal(th.data.ccys.GBP.ok, false); assert.equal(th.data.ccys.GBP.level, null); assert.equal(th.data.ccys.GBP.chg5dBp, null); assert.equal(th.quality.byKey.GBP, 'fail');
  assert.match(th.data.ccys.GBP.withheld, /newest official print \(2026-12-17\) is 3 business days old, limit 2: BoE GLC nominal spot curve, 2y has published nothing newer/);
  assert.equal(th.data.ccys.GBP.date, '2026-12-17');                                                         // the date of the print it would not show stays visible
  assert.match(th.data.ccys.CHF.withheld, /16 business days old, limit 2: SNB rendoeid has published nothing newer, and the last fetch failed \(HTTP 500\)/);
  assert.ok(th.quality.issues.some(x => x.key === 'CHF' && x.id === 'fresh' && x.status === 'fail'));
  assert.equal(th.stale, true); assert.match(th.staleWhy, /withheld: GBP 2026-12-17 \(5d\), CHF 2026-11-30/);
  assert.ok(th.notes.some(n => /^GBP: withheld \(GBP 2y: the newest official print/.test(n)));
  assert.deepEqual(checkEnvelope(th), []);
  // weekends never count: Friday's print on Sunday and on Monday morning; Tuesday morning it is 2 (held), Wednesday 3 (withheld)
  const fri = { generatedAt: '2026-12-18T23:41:00Z', byCcy: { USD: { ok: true, source: 'US Treasury', points: flat('2026-12-18') } } };
  for (const [at, bd, ok] of [['2026-12-20T12:00:00Z', 0, true], ['2026-12-21T06:00:00Z', 1, true], ['2026-12-22T06:00:00Z', 2, true], ['2026-12-23T06:00:00Z', 3, false]]) {
    assert.equal(businessDaysOld('2026-12-18', at.slice(0, 10)), bd); assert.equal(cs(fri, Date.parse(at)).data.ccys.USD.ok, ok, at); }

  // the estimate: the official series a day behind, a same-day proxy at another level moving twice as far
  const days = biz('2026-12-22', 81), bund = days.map((date, i) => ({ date, value: 3.05 + 0.05 * Math.sin(i * 1.7) + 0.03 * Math.cos(i * 0.6) }));
  const ecb = bund.slice(0, -1).map(p => ({ date: p.date, value: Math.round((2.95 + 0.5 * (p.value - bund[0].value)) * 1e6) / 1e6 }));
  const proxy = { ok: true, source: 'Bundesbank 2y Bund term-structure point', series: 'BBK:BBSIS.ZST.R02XX', url: 'u', points: bund, last: bund.at(-1) };
  const st = { generatedAt: '2026-12-22T18:31:00Z', byCcy: { EUR: { ok: true, source: 'ECB YC SR_2Y (euro-area AAA)', points: ecb, proxy }, USD: { ok: true, source: 'US Treasury', points: flat('2026-12-21') } } };
  const e = cs(st, t), eur = e.data.ccys.EUR;
  assert.deepEqual(checkEnvelope(e), []);
  assert.equal(eur.ok, true); assert.equal(eur.date, '2026-12-21'); assert.equal(eur.level, ecb.at(-1).value);   // level and date stay the official print
  assert.equal(eur.estimate.estimated, true); assert.equal(eur.estimate.date, '2026-12-22'); assert.equal(eur.estimate.fromDate, '2026-12-21'); assert.equal(eur.estimate.fromLevel, ecb.at(-1).value);
  assert.deepEqual(eur.estimate.points.map(p => [p.date, p.estimated, p.source]), [['2026-12-22', true, proxy.source]]);
  assert.equal(eur.estimate.source, proxy.source); assert.equal(eur.estimate.series, 'BBK:BBSIS.ZST.R02XX'); assert.ok(Math.abs(eur.estimate.slope - 0.5) < 0.01); assert.ok(eur.estimate.r2 >= 0.99);
  const want = ecb.at(-1).value + 0.5 * (bund.at(-1).value - bund.at(-2).value);
  assert.ok(Math.abs(eur.estimate.level - want) < 2e-4); assert.ok(Math.abs(eur.estimate.level - bund.at(-1).value) > 0.05);   // the change, never the proxy's level
  assert.equal(eur.estimate.chgBp, Math.round((eur.estimate.level - ecb.at(-1).value) * 1000) / 10);
  assert.deepEqual(eur.newest, { date: '2026-12-22', estimated: true }); assert.deepEqual(e.data.ccys.USD.newest, { date: '2026-12-21', estimated: false }); assert.equal(e.data.ccys.USD.estimate, null);
  assert.match(eur.estimate.note, /^2y for EUR estimated from Bundesbank 2y Bund term-structure point change on 2026-12-22: /);
  assert.ok(e.notes.some(n => n.startsWith('2y for EUR estimated from Bundesbank')));
  assert.ok(e.sources.some(s => s.id === 'yield2y_daily_v1:EUR:proxy' && /estimate/.test(s.label) && s.asOf === '2026-12-22T00:00:00.000Z'));
  // one number: the swing book's own read of the same store at the next midnight
  const book = nowcastY2(ecb, proxyBars(bund), '2026-12-23');
  assert.equal(Math.round(book.est.at(-1).value * 1e4) / 1e4, eur.estimate.level); assert.equal(book.est.at(-1).est, true);
  // nothing to estimate once the official print is in; a short overlap or a dead proxy gives a reason, never a number
  const caught = estimateOf('EUR', [...ecb, { date: '2026-12-22', value: 2.97 }], proxy, t);
  assert.equal(caught.estimated, false); assert.deepEqual(caught.points, []); assert.match(caught.why, /as new as the proxy \(2026-12-22\)/);
  assert.match(estimateOf('EUR', ecb, { ...proxy, points: bund.slice(-20) }, t).why, /only \d+ overlapping days/);
  assert.match(estimateOf('EUR', ecb, { ...proxy, points: bund.slice(0, 70) }, t).why, /no bar after 2026-12-07/);
  assert.equal(estimateOf('EUR', ecb, null, t), null); assert.equal(estimateOf('EUR', ecb, { points: [] }, t), null);
  // a proxy never rescues a stale official series from the fresh check: judged on the official print
  const old = cs({ generatedAt: '2026-12-22T18:31:00Z', byCcy: { EUR: { ok: true, source: 'ECB YC SR_2Y (euro-area AAA)', points: ecb.slice(0, -2), proxy } } }, t).data.ccys.EUR;
  assert.equal(old.ok, false); assert.match(old.withheld, /3 business days old/); assert.equal(old.estimate.estimated, true); assert.equal(old.estimate.points.length, 3);
  console.log('yield2y fresh + estimate: ok');
}
