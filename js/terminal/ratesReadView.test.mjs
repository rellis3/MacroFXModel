// node js/terminal/ratesReadView.test.mjs
import assert from 'node:assert/strict';
import { panelHtml, pairRowsHtml, pairGap, ccyGapHtml, dShort, sg, shortWhy, inner } from './ratesReadView.js';
import { coreStore, CCYS } from '../core/ratesRead.js';

// the same dataset the page reads, built by the core module from a small fixture (no second calculation in the view)
const days = (end, n) => { const out = []; for (let t = Date.parse(`${end}T00:00:00Z`); out.length < n; t -= 864e5) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) out.unshift(new Date(t).toISOString().slice(0, 10)); } return out; };
const now = Date.parse('2026-12-22T22:30:00Z'), today = '2026-12-22', D = days(today, 50);
const mk = (base, k, dates) => dates.map((d, i) => ({ date: d, value: +(base + Math.sin(i * 1.7 + k) * 0.02).toFixed(4) }));
const series = { USD: mk(4.8, 1, D.slice(0, -1)), EUR: mk(2.97, 2, D.slice(0, -1)), JPY: mk(1.87, 4, D.slice(0, -1)), CHF: mk(0.4, 7, D.slice(0, -16)), GBP: [], CAD: [], AUD: [], NZD: [] };
series.JPY.at(-1).value = +(series.JPY.at(-2).value + 0.25).toFixed(4);   // an unusual day for the yen gap
const bank = (c, name, over = {}) => ({ ccy: c, bank: name, policy: 1, status: 'priced', source: { label: 'x', asOf: '2026-12-22T06:30:00Z' }, next: { date: '2027-01-27', stepBp: 22 }, m12: { bp: 57.1, date: '2027-11-17' }, notes: [], ...over });
const cb = { ok: true, asOf: '2026-12-22T06:30:00Z', data: { banks: { USD: bank('USD', 'Fed'), JPY: bank('JPY', 'BoJ', { next: { date: '2027-01-22', stepBp: 15.2 } }), NZD: { ccy: 'NZD', bank: 'RBNZ', status: 'calendar-only', next: { date: '2027-02-10', stepBp: null }, notes: ['no market pricing source'] } } } };
const y2 = { asOf: '2026-12-21T00:00:00Z', data: { ccys: Object.fromEntries(CCYS.map(c => [c, { source: { label: `${c} issuer` } }])) } };
const pol = { fetchedAt: '2026-12-22T21:00:00Z', rates: { USD: { rate: 4.125, asOf: '2026-12-22', source: 'Fed' }, JPY: { rate: 1.5, asOf: '2026-12-18', source: 'decision print 2026-12-18', fromDecision: '2026-12-18T03:00:00Z' } }, warnings: [] };
const snaps = [{ date: '2026-12-21', savedAt: '2026-12-21T22:00:00Z', banks: { USD: { policy: 1, nextDate: '2027-01-27', nextBp: 20.5, m12Bp: 61.1, asOf: '2026-12-21T06:30:00Z' } } }];
const env = coreStore({ yield2y: y2, series, cbPricing: cb, policyRates: pol, snaps }, now, today);

assert.equal(dShort('2026-12-18', 2026), '18 Dec'); assert.equal(dShort('2027-02-04', 2026), '4 Feb 27'); assert.equal(dShort(null), '');
assert.equal(sg(-3.14, 1), '−3.1'); assert.equal(sg(null), '–');
assert.equal(shortWhy('no snapshot from a previous day is stored yet: the comparison starts from the first stored day (two days are needed)'), 'no earlier day stored yet');

// loading and error states
assert.match(panelHtml(null), /Loading the rates read/);
assert.match(panelHtml({ ok: false, error: 'boom' }), /boom/);

const h = panelHtml(env);
// one row per currency, in the fixed order, none dropped
assert.deepEqual([...h.matchAll(/data-ccy="([A-Z]{3})"/g)].map(m => m[1]), ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'NZD', 'CHF']);
// every number beside its date, as text
assert.match(h, /4\.\d\d%<\/span> <span class="rr-d">21 Dec<\/span>/, 'the 2y level with its date');
assert.match(h, /bp<\/span> <span class="rr-d">21 Dec<\/span>/, 'the gap with the common date');
assert.match(h, /<span class="rr-d">from 18 Dec<\/span>/, 'the 1-day change says from when');
assert.match(h, /4\.125%<\/span> <span class="rr-d">22 Dec<\/span>/, 'the policy rate with its date');
assert.match(h, /1\.5%<\/span> <span class="rr-d">18 Dec<\/span> <span class="rr-sub"[^>]*>decision print<\/span>/);
// 2026-12-29: a priced path is whole basis points everywhere (js/terminal/bpRound.js); the stored tenth is the hover
assert.match(h, /\+22bp<\/span> <span class="rr-d">for 27 Jan 27<\/span>/, 'priced, with the meeting date');
assert.match(h, /moved <span class="mono">\+1\.5 bp<\/span> .*since 21 Dec/, 'how the pricing moved, and since when');
assert.match(h, /as of 22 Dec 2026/); assert.match(h, /pricing 22 Dec 06:30 UTC/); assert.match(h, /previous snapshot 21 Dec/);
// a stale row is greyed AND its date is in the text (not hover only)
const chf = /<div class="rr-row rr-stale" data-ccy="CHF">.*?<\/div><\/div>/s.exec(h)?.[0] ?? '';
assert.match(chf, /monthly publisher · 30 Nov/); assert.match(chf, /0\.\d\d%/);
assert.match(h, /<div class="rr-row rr-stale" data-ccy="NZD">.*no 2y series held/s);
assert.doesNotMatch(/<div class="rr-row[^"]*" data-ccy="USD">/.exec(h)[0], /rr-stale/);
// the unusual move is highlighted and leads the sentences
assert.match(h, /rr-c rr-hot" data-l="Gap, 1-day change"/); assert.match(h, /rr-zbig/);
assert.match(h, /<li class="rr-mhot"><span class="chip gold">unusual<\/span> JPY 2-year gap to USD moved \+2\d\.\d bp/);
assert.ok(h.indexOf('What moved in rates') < h.indexOf('rr-grid'), 'the sentences sit above the table');
// no colour that reads as a direction, no advice
assert.doesNotMatch(h, /class="[^"]*\b(up|dn)\b/); assert.doesNotMatch(h, /bullish|bearish|should buy|should sell/i);
assert.match(h, /Description only/);
// a quiet day says so
const quiet = coreStore({ yield2y: y2, series: { ...series, JPY: mk(1.87, 4, D.slice(0, -1)) }, cbPricing: cb, policyRates: pol, snaps: [] }, now, today);
assert.match(panelHtml(quiet), /Nothing unusual in a day\./); assert.match(panelHtml(quiet), /no earlier snapshot stored yet/); assert.match(panelHtml(quiet), /moved: no earlier day stored yet/);

// the pair card: like for like, dated, flipped when asked the other way round
const pg = pairGap(env, 'USD', 'JPY'), inv = pairGap(env, 'JPY', 'USD');
assert.equal(pg.bp, env.data.pairs.USDJPY.bp); assert.equal(inv.bp, -pg.bp); assert.equal(inv.chg.d1.bp, -pg.chg.d1.bp); assert.equal(inv.chg.d1.z, -pg.chg.d1.z); assert.equal(inv.legs.a.ccy, 'JPY');
const pr = pairRowsHtml(env, 'USD', 'JPY');
assert.match(pr, /2-year gap, as of 21 Dec/); assert.match(pr, /USD 4\.\d\d% − JPY 2\.\d\d%/); assert.match(pr, /1d <span class="mono">−2\d\.\d<\/span>/); assert.match(pr, /5d /); assert.match(pr, /20d /);
assert.match(pairRowsHtml(env, 'EUR', 'CHF'), /stale · 30 Nov/);
assert.match(pairRowsHtml(env, 'NZD', 'USD'), /no 2y series held for NZD/);
assert.match(pairRowsHtml(null, 'EUR', 'USD'), /loading/);
assert.doesNotMatch(pr, /short leg|short-rate/i);
// the currency modal line
assert.match(ccyGapHtml(env, 'EUR'), /2-year yield <span class="mono">2\.\d\d%<\/span>, 21 Dec<br>2-year gap to USD, as of 21 Dec: <span class="mono">−18\d\.\d bp<\/span> <span class="muted">\(1d /);
assert.match(ccyGapHtml(env, 'CHF'), /rr-stale.*stale/); assert.match(ccyGapHtml(env, 'USD'), /2-year yield/); assert.equal(ccyGapHtml(env, 'XXX'), '');
assert.match(inner('panel.ov.ratesnight'), /Loading the rates read/, 'no fetch in node: the host shows loading');
console.log('ratesReadView: ok');

// 2027-01-02, panel review: the UK's two sources as a range, every priced row with the day of its prices, and no "moved" line where nothing new was priced
{
  const row = (ccy, pricing) => ({ ccy, bank: 'x', y2: { level: 4, date: '2026-12-31' }, gap: null, policy: { rate: 4 }, pricing }), none = { why: 'the pricing source has not updated since the 2027-01-01 snapshot', next: { chgBp: null, why: 'the pricing source has not updated since the 2027-01-01 snapshot' } };
  const ccys = Object.fromEntries(CCYS.map(c => [c, row(c, { nextBp: null })])); ccys.GBP = row('GBP', { nextBp: 26.6, nextMeeting: '2027-02-04', asOf: '2026-12-31', m12Bp: 64, alt: { nextBp: 13.5, asOf: '2026-12-17', curve: true }, moved: none }); ccys.USD = row('USD', { nextBp: 22, nextMeeting: '2027-01-27', asOf: '2026-12-31', carried: true, m12Bp: 69, moved: none });
  const h = panelHtml({ ok: true, asOf: '2027-01-02', data: { today: '2027-01-02', ccys, moves: [] }, sources: [] });
  assert.match(h, /\+14bp to \+27bp/); assert.match(h, /the Bank\u2019s curve 17 Dec/); assert.match(h, /futures 31 Dec/); assert.match(h, /prices of 31 Dec[^<]*, carried over/); assert.doesNotMatch(h, /source not updated/);
  console.log('ratesReadView: the UK range and the day of the prices: ok');
}
