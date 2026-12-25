import test from 'node:test';
import assert from 'node:assert/strict';
import { TIC_PLACES, holdersModel, stressModel, stressTone, flowReadout, flowHero, flowCard, FLAT_BN, DEAR_BP, SQUEEZE_BP } from './moneyGlobeFlows.js';
import { buildTicHolders } from '../helixData.js';
import { parseTicMfh } from '../g10FreeCapture.js';

const TABLE = [
  { date: '2025-09-01', JAPAN: 1100, CHINA_MAINLAND: 800, UNITED_KINGDOM: 700, CAYMAN_ISLANDS: 400, TOTAL: 8600, FOREIGN_OFFICIAL: 3900 },
  { date: '2026-08-01', JAPAN: 1150, CHINA_MAINLAND: 720, UNITED_KINGDOM: 880, CAYMAN_ISLANDS: 430, TOTAL: 9100 },
  { date: '2026-09-01', JAPAN: 1160, CHINA_MAINLAND: 700, UNITED_KINGDOM: 900, CAYMAN_ISLANDS: 403, NARNIA: 50, ALL_OTHER: 480, TOTAL: 9200, FOREIGN_OFFICIAL: 4000 },
];
test('the server builder: latest month, the same month a year before, totals kept out of the country list', () => {
  const b = buildTicHolders(TABLE);
  assert.equal(b.ok, true); assert.equal(b.asOf, '2026-09'); assert.equal(b.prev, '2025-09'); assert.equal(b.totalBn, 9200); assert.equal(b.officialBn, 4000);
  assert.deepEqual(b.holders.map(h => [h.key, h.usdBn, h.chgBn]), [['JAPAN', 1160, 60], ['UNITED_KINGDOM', 900, 200], ['CHINA_MAINLAND', 700, -100], ['CAYMAN_ISLANDS', 403, 3], ['NARNIA', 50, null]]);
  assert.match(b.note, /not flows/);
  const one = buildTicHolders([TABLE[2]]); assert.equal(one.prev, null); assert.equal(one.holders[0].chgBn, null);
  assert.equal(buildTicHolders([]).ok, false); assert.equal(buildTicHolders(null).ok, false); assert.equal(buildTicHolders([{ date: '2026-09-01', TOTAL: 9 }]).ok, false);
});
test('every key the TIC parser can write for a placed country is spelled the way this table spells it', () => {
  const txt = ['Country\t2026-09\t2025-09', 'Japan\t1160.0\t1100.0', 'China, Mainland\t700.0\t800.0', 'United Kingdom\t900.0\t700.0', 'Cayman Islands\t403.0\t400.0', 'Korea, South\t130.0\t120.0', 'Hong Kong\t250.0\t240.0', 'United Arab Emirates\t80\t70', 'Saudi Arabia\t130\t140', 'Grand Total\t9200.0\t8600.0'].join('\n');
  const rows = parseTicMfh(txt), keys = Object.keys(rows.at(-1)).filter(k => k !== 'date' && k !== 'TOTAL');
  for (const k of keys) assert.ok(TIC_PLACES[k], `the parser wrote "${k}", which the globe cannot place`);
  assert.equal(holdersModel(buildTicHolders(rows)).holders.length, keys.length);
});
test('holders: placed, sized against the biggest, coloured by the 12-month change, custody centres marked, the unplaced counted in others', () => {
  const m = holdersModel(buildTicHolders(TABLE));
  assert.equal(m.ok, true); assert.deepEqual(m.holders.map(h => [h.name, h.dir, h.custody]), [['Japan', 'add', false], ['United Kingdom', 'add', true], ['China', 'cut', false], ['Cayman Islands', 'flat', true]]);
  assert.equal(m.holders[0].share, 1); assert.ok(m.holders[0].w > m.holders[3].w); assert.ok(Math.abs(m.holders[1].lat - 51.5) < 0.01);
  assert.equal(m.placedBn, 3163); assert.equal(m.othersBn, 6037); assert.equal(m.biggest.name, 'Japan'); assert.equal(m.biggestAdd.name, 'United Kingdom'); assert.equal(m.biggestCut.name, 'China');
  assert.ok(FLAT_BN > 3, 'a +$3bn change is little changed');
  assert.equal(holdersModel({ ok: false, error: 'R2 not configured' }).ok, false); assert.match(holdersModel({ ok: false, error: 'R2 not configured' }).why, /R2 not configured/);
  assert.equal(holdersModel({ ok: true, holders: [{ key: 'NARNIA', usdBn: 5 }] }).ok, false); assert.equal(holdersModel(null).ok, false);
  assert.equal(holdersModel(buildTicHolders([TABLE[2]])).holders[0].dir, 'none');
});
test('dollar stress: the bands match the Macro board\'s, the dearest route first, a positive basis is no cost', () => {
  assert.equal(stressTone(-10), 'normal'); assert.equal(stressTone(DEAR_BP), 'dear'); assert.equal(stressTone(SQUEEZE_BP), 'squeeze'); assert.equal(stressTone(null), 'none');
  const m = stressModel({ ok: true, asOf: '2026-12-21T10:00:00Z', ageH: 12.4, state: 'dollars dear', rows: [{ ccy: 'EUR', basis: -12.3, chg5d: -2 }, { ccy: 'JPY', basis: -41, chg5d: -9 }, { ccy: 'GBP', basis: 4 }, { ccy: 'CHF', basis: null }, { ccy: 'ZAR', basis: -99 }] });
  assert.equal(m.ok, true); assert.deepEqual(m.routes.map(r => [r.ccy, r.tone]), [['JPY', 'dear'], ['EUR', 'normal'], ['GBP', 'normal']]); assert.equal(m.worst.ccy, 'JPY');
  assert.equal(m.routes[2].share, 0); assert.ok(m.routes[0].w > m.routes[1].w); assert.equal(m.routes[0].place, 'Tokyo');
  assert.equal(stressModel({ ok: false, error: 'no futures pull yet' }).ok, false); assert.match(stressModel({ error: 'no futures pull yet' }).why, /no futures pull yet/); assert.equal(stressModel(null).ok, false);
});
test('readout, headline and card for each mode say what the data is, and say so when it is missing', () => {
  const hm = holdersModel(buildTicHolders(TABLE)), sm = stressModel({ ok: true, ageH: 60, state: 'normal', rows: [{ ccy: 'EUR', basis: -12.3, chg5d: -2 }] });
  const r = flowReadout('holders', hm, sm); assert.match(r.title, /WHO FUNDS AMERICA · 2026-09/); assert.ok(r.lines.some(l => /\$9\.20tn of US Treasuries held abroad/.test(l[0]))); assert.ok(r.lines.some(l => /holdings, not flows/.test(l[0])));
  assert.ok(r.lines.some(l => /cut most: China −\$100bn/.test(l[0])));
  const s = flowReadout('stress', hm, sm); assert.ok(s.lines.some(l => /EUR −12bp · −2bp in 5 days$/.test(l[0]))); assert.ok(s.lines.some(l => /pulled 3 days ago/.test(l[0])));
  assert.match(flowReadout('holders', { ok: false, why: 'x' }).lines[0][0], /x/); assert.match(flowReadout('stress', null, { ok: false, why: 'y' }).lines[0][0], /y/);
  assert.deepEqual(flowHero('holders', hm), { value: '$9.20tn', label: 'US Treasuries held abroad, 2026-09' }); assert.deepEqual(flowHero('stress', null, sm), { value: '−12bp', label: 'the most negative route into dollars: EUR, expected rate moves included' });
  assert.equal(flowHero('holders', { ok: false }), null); assert.equal(flowHero('rates'), null);
  const c = flowCard('holder', 'UNITED_KINGDOM', hm, sm); assert.match(c.title, /UNITED KINGDOM · HOLDER · CUSTODY CENTRE/); assert.equal(c.tone, 'up'); assert.ok(c.lines.some(l => l[1] === '+$200bn'));
  assert.match(c.foot, /custody centre/); assert.match(flowCard('holder', 'JAPAN', hm, sm).foot, /not flows/);
  assert.match(flowCard('route', 'EUR', hm, sm).title, /EUR · DOLLAR FUNDING ROUTE/); assert.match(flowCard('route', 'EUR', hm, sm).foot, /not a flow/); assert.equal(flowCard('holder', 'NOPE', hm, sm), null); assert.equal(flowCard('route', 'JPY', hm, sm), null);
});
