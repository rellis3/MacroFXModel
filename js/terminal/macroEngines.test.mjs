// Macro engines board: the shaping (macroEnginesCore.js) and the drawing (macroEngines.js), on synthetic releases.
import test from 'node:test';
import assert from 'node:assert/strict';
import { familyOf, cadenceOf, buildMacroBoard, flattenAhead, FAMILIES, CCYS, unitOf, seriesCadence, ambiguousSeries, isStopped } from './macroEnginesCore.js';
import { cellHtml, drawerHtml, boardHtml, defaultPick, heat, sparkSvg } from './macroEngines.js';
globalThis.deskAccessState = { role: 'owner' };   // the owner sees the links to the main site (js/terminal/links.test.mjs covers the viewer)

const NOW = Date.UTC(2026, 10, 13, 12, 0, 0);
const D = n => NOW - n * 864e5;
// a series of past prints with consensus: raw surprise alternates +-0.1 so the scale is 0.1; the last print is the one under test
function series(country, event, lastActual, lastEstimate, { impact = 'High', ageDays = 3, n = 12, prev = '0.2%' } = {}) {
  const rows = [];
  for (let i = n; i >= 1; i--) rows.push({ country, event, impact, ms: D(ageDays + i * 30), estimate: '0.30%', prev, actual: i % 2 ? '0.40%' : '0.20%' });
  rows.push({ country, event, impact, ms: D(ageDays), estimate: lastEstimate, prev, actual: lastActual });
  return rows;
}

test('familyOf: headline releases per family; regional and unrelated titles do not match', () => {
  assert.deepEqual(familyOf('CPI y/y'), { family: 'cpi', rank: 1 });
  assert.equal(familyOf('CPI m/m').rank, 3);
  assert.equal(familyOf('Non-Farm Employment Change').family, 'labour');
  assert.equal(familyOf('Unemployment Rate').family, 'labour');
  assert.equal(familyOf('Flash Manufacturing PMI').family, 'pmi');
  assert.equal(familyOf('ISM Manufacturing PMI').family, 'pmi');
  assert.equal(familyOf('Advance GDP q/q').family, 'gdp');
  assert.equal(familyOf('Retail Sales m/m').family, 'retail');
  assert.equal(familyOf('Goods Trade Balance').family, 'trade');
  assert.equal(familyOf('GfK Consumer Confidence').family, 'confidence');
  // the euro area's regional releases are not the euro-area headline
  assert.equal(familyOf('German Retail Sales m/m'), null);
  assert.equal(familyOf('German Flash Manufacturing PMI'), null);
  assert.equal(familyOf('French Consumer Spending m/m'), null);
  // not one of the eight families
  assert.equal(familyOf('Unemployment Claims'), null);
  assert.equal(familyOf('Advance GDP Price Index q/q'), null);
  assert.equal(familyOf('Federal Funds Rate'), null);
});

test('cadenceOf: q/q and Tankan are quarterly, the rest monthly', () => {
  assert.equal(cadenceOf('GDP q/q'), 'quarterly');
  assert.equal(cadenceOf('CPI y/y'), 'monthly');
});

test('buildMacroBoard: a beat is stronger (green), sized by the release\'s own history; unemployment is inverted', () => {
  const rows = [
    ...series('US', 'CPI y/y', '0.90%', '0.30%'),                       // far above a 0.1 scale: big z, stronger
    ...series('US', 'Unemployment Rate', '4.2%', '4.0%'),                // above expectation but INVERTED: weaker
    ...series('GB', 'Retail Sales m/m', '0.10%', '0.30%'),               // below: weaker
  ];
  const b = buildMacroBoard({ rows, now: NOW });
  const cpi = b.cells.USD.cpi, lab = b.cells.USD.labour, ret = b.cells.GBP.retail;
  assert.equal(cpi.status, 'surprise'); assert.equal(cpi.strength, 1); assert.ok(cpi.z > 1.5, `z ${cpi.z}`);
  assert.equal(lab.strength, -1, 'a higher unemployment rate than expected is weaker');
  assert.ok(lab.z < 0);
  assert.equal(ret.strength, -1);
  assert.equal(cpi.prints.length, 6, 'last six prints');
  assert.equal(cpi.ageDays, 3);
  assert.equal(cpi.stale, false);
});

test('buildMacroBoard: more UK claimants than expected is weaker, flipped once (econSurprise inverts it since 2026-12-05; a second flip here showed it as stronger)', () => {
  const b = buildMacroBoard({ rows: series('GB', 'Claimant Count Change', '44.2K', '7.9K'), now: NOW });
  const lab = b.cells.GBP.labour;
  assert.equal(lab.strength, -1, 'more claimants than expected is a weaker labour market');
  assert.ok(lab.z == null || lab.z < 0, `z ${lab.z}`);
});

test('buildMacroBoard: no feed, no consensus (vs prior), engine only, stale and discontinued are all distinguished', () => {
  const noCons = [{ country: 'CH', event: 'CPI m/m', impact: 'High', ms: D(5), estimate: null, prev: '0.1%', actual: '0.3%' }];
  const stale = series('AU', 'GDP q/q', '0.6%', '0.5%', { ageDays: 200 });
  const scorecard = {
    ranked: [{ ccy: 'JPY', composite: 0.2, factorsScored: 3, factorsTotal: 6, dims: { laborMarket: -0.4 }, asOf: { laborMarket: '2026-09-30' }, ageDays: { laborMarket: 44 }, stale: [] },
             { ccy: 'NZD', composite: -0.1, factorsScored: 2, factorsTotal: 6, dims: { cpi: null }, asOf: {}, ageDays: {}, stale: [] }],
    discontinued: { cpi: { NZD: 'series stopped 2021' } },
  };
  const b = buildMacroBoard({ rows: [...noCons, ...stale], scorecard, now: NOW });
  assert.equal(b.cells.CHF.cpi.status, 'prior'); assert.equal(b.cells.CHF.cpi.basis, 'prior'); assert.equal(b.cells.CHF.cpi.strength, 1);
  assert.equal(b.cells.AUD.gdp.stale, true, 'a quarterly release 200 days old is past its cadence');
  assert.equal(b.cells.JPY.labour.status, 'engine'); assert.equal(b.cells.JPY.labour.engine.score, -0.4);
  assert.equal(b.cells.NZD.cpi.engine.discontinued, 'series stopped 2021');
  assert.equal(b.cells.CAD.cpi.status, 'none');
  assert.equal(b.composite.JPY.composite, 0.2);
  assert.ok(b.coverage.CAD.missing.includes('Inflation'));
  assert.equal(b.coverage.AUD.stale[0], 'Growth');
});

test('buildMacroBoard: the most recent print is the cell; flash and final are one family; the headline wins a near tie', () => {
  const rows = [
    ...series('EU', 'CPI Flash Estimate y/y', '2.2%', '2.0%', { ageDays: 14 }),
    ...series('EU', 'Final CPI y/y', '2.2%', '2.2%', { ageDays: 2 }),
    ...series('EU', 'German Prelim CPI m/m', '0.5%', '0.2%', { ageDays: 1 }),
  ];
  const b = buildMacroBoard({ rows, now: NOW });
  assert.equal(b.cells.EUR.cpi.event, 'Final CPI y/y');
  assert.ok(b.cells.EUR.cpi.also.some(a => /Flash/.test(a.event)));
  assert.ok(!b.cells.EUR.cpi.also.some(a => /German/.test(a.event)), 'regional prints are not pulled in');
});

test('buildMacroBoard: next release comes from the calendar, by currency and family', () => {
  const ahead = flattenAhead([{ date: '2026-11-17', events: [{ ms: NOW + 4 * 864e5, country: 'GB', event: 'CPI y/y' }] }], [{ ms: NOW + 2 * 864e5, country: 'US', event: 'Retail Sales m/m' }, { ms: NOW - 864e5, country: 'US', event: 'CPI y/y' }]);
  const b = buildMacroBoard({ rows: [], ahead, now: NOW });
  assert.equal(b.cells.GBP.cpi.next.event, 'CPI y/y');
  assert.equal(b.cells.USD.retail.next.event, 'Retail Sales m/m');
  assert.equal(b.cells.USD.cpi.next, undefined, 'a release already past is not next');
});

test('buildMacroBoard: an empty store builds an all-"no feed" board without throwing', () => {
  const b = buildMacroBoard({});
  assert.equal(CCYS.every(c => FAMILIES.every(f => b.cells[c][f.key].status === 'none')), true);
});

test('render: heat is green for stronger, red for weaker, none for inline or unknown, and grows with |z|', () => {
  assert.match(heat({ strength: 1, z: 2 }), /--uprgb/);
  assert.match(heat({ strength: -1, z: 2 }), /--dnrgb/);
  assert.equal(heat({ strength: 0, z: 0 }), 'transparent');
  assert.equal(heat({ strength: null }), 'transparent');
  const a = s => +/,([\d.]+)\)$/.exec(s)[1];
  assert.ok(a(heat({ strength: 1, z: 3 })) > a(heat({ strength: 1, z: 0.5 })));
  assert.ok(a(heat({ strength: 1, z: 99 })) <= 0.5, 'capped');
});

test('render: cells say what they are; no-feed cells say so; stale cells are dimmed; escaped', () => {
  const rows = [...series('US', 'CPI y/y', '0.90%', '0.30%'), ...series('AU', 'GDP q/q', '0.6%', '0.5%', { ageDays: 200 })];
  const b = buildMacroBoard({ rows, now: NOW });
  const f = k => FAMILIES.find(x => x.key === k);
  const ok = cellHtml('USD', f('cpi'), b.cells.USD.cpi);
  assert.match(ok, /0\.90%/); assert.match(ok, /▲/); assert.match(ok, /z beyond \+3/); assert.match(ok, /rgba\(var\(--uprgb\)/);
  assert.match(cellHtml('AUD', f('gdp'), b.cells.AUD.gdp), /me-stale/);
  assert.match(cellHtml('CAD', f('cpi'), b.cells.CAD.cpi), /no feed/);
  assert.doesNotMatch(cellHtml('USD', f('cpi'), { ...b.cells.USD.cpi, event: '<b>x</b>' }), /<b>x<\/b>/);
});

test('render: the board has a row per currency and a column per family, the composite, the coverage note, an open drawer and no direction claim', () => {
  const rows = [...series('US', 'CPI y/y', '0.90%', '0.30%'), ...series('GB', 'Retail Sales m/m', '0.10%', '0.30%')];
  const scorecard = { ranked: [{ ccy: 'USD', composite: 0.31, factorsScored: 5, factorsTotal: 6, dims: {}, asOf: {}, ageDays: {}, stale: [] }], discontinued: {} };
  const b = { ok: true, ...buildMacroBoard({ rows, scorecard, ahead: [], now: NOW }) };
  const html = boardHtml(b, undefined, { tag: 'VALIDATED', result: 'size widens range' });
  assert.equal((html.match(/<tr><td class="n me-ccy"/g) ?? []).length, 8);
  for (const f of FAMILIES) assert.ok(html.includes(`>${f.label}</th>`), f.label);
  assert.match(html, /\+0\.31/); assert.match(html, /Coverage:/); assert.match(html, /context, not a signal/);
  assert.match(html, /id="me-drawer"/); assert.doesNotMatch(html, /last 6 prints/);
  assert.match(html, /it says nothing about which way a market moves/);
  assert.equal(boardHtml({ ok: false }), '');
});

test('render: the drawer lists the prints, the engine reading and the engine page; defaultPick takes the biggest fresh surprise', () => {
  const rows = [...series('US', 'CPI y/y', '0.90%', '0.30%'), ...series('GB', 'Retail Sales m/m', '0.35%', '0.30%')];
  const scorecard = { ranked: [{ ccy: 'USD', composite: 0.1, factorsScored: 4, factorsTotal: 6, dims: { cpi: 0.5 }, asOf: { cpi: '2026-10-10' }, ageDays: { cpi: 34 }, stale: [] }], discontinued: {} };
  const b = { ok: true, ...buildMacroBoard({ rows, scorecard, now: NOW }) };
  assert.deepEqual(defaultPick(b), { ccy: 'USD', fam: 'cpi' });
  const d = drawerHtml(b, 'USD', 'cpi');
  assert.match(d, /Engine reading/); assert.match(d, /\+0\.50/); assert.match(d, /href="cpi\.html"/); assert.match(d, /Expected/);
  assert.match(drawerHtml(b, 'CAD', 'cpi'), /no feed/);
  assert.match(sparkSvg([{ value: 1 }, { value: 3 }, { value: 2 }]), /<svg/);
  assert.equal(sparkSvg([{ value: 1 }]), '');
});

test('buildMacroBoard: z is shown only when it agrees with the beat or miss; an in-line print carries no z', () => {
  // history that usually beats by 0.1, so an in-line print is "below usual" (negative z) while strength is 0
  const rows = [];
  for (let i = 12; i >= 1; i--) rows.push({ country: 'CH', event: 'GDP q/q', impact: 'High', ms: D(3 + i * 90), estimate: '0.30%', prev: '0.2%', actual: i % 3 ? '0.40%' : '0.50%' });
  rows.push({ country: 'CH', event: 'GDP q/q', impact: 'High', ms: D(3), estimate: '0.30%', prev: '0.2%', actual: '0.30%' });
  const c = buildMacroBoard({ rows, now: NOW }).cells.CHF.gdp;
  assert.equal(c.strength, 0); assert.equal(c.z, null);
  assert.match(cellHtml('CHF', FAMILIES.find(f => f.key === 'gdp'), c), /=/);
  assert.equal(heat(c), 'transparent');
});

// ── review 2026-11-27: the live calendar's titles, the freshness guard, units ──
test('familyOf: the Nasdaq titles that carry the live prints map to their families', () => {
  assert.equal(familyOf('HCOB Eurozone Manufacturing PMI').family, 'pmi');
  assert.equal(familyOf('S&P Global Manufacturing PMI').family, 'pmi');
  assert.deepEqual(familyOf('Monthly CPI Indicator'), { family: 'cpi', rank: 1 });
  assert.deepEqual(familyOf('National CPI'), { family: 'cpi', rank: 1 });
  assert.equal(familyOf('Tokyo Core CPI').family, 'cpi');
  assert.equal(familyOf('Retail Sales').family, 'retail');
  assert.equal(familyOf('PPI Output').family, 'ppi');
  assert.equal(familyOf('Monthly GDP 3m/3m Change').family, 'gdp');
  assert.equal(familyOf('Household Confidence').family, 'confidence');
  assert.equal(familyOf('HCOB Germany Manufacturing PMI'), null, 'a member state is not the euro-area headline');
});
test('unitOf and seriesCadence: the unit from the title, the cadence from the gaps between prints', () => {
  assert.equal(unitOf('CPI m/m'), 'm/m'); assert.equal(unitOf('Final CPI y/y'), 'y/y'); assert.equal(unitOf('Monthly CPI Indicator'), 'y/y'); assert.equal(unitOf('Ivey PMI'), '');
  const q = [0, 91, 182, 273].map(d => NOW - d * 864e5), m = [0, 30, 61, 92].map(d => NOW - d * 864e5);
  assert.equal(seriesCadence('Retail Sales', q), 'quarterly'); assert.equal(seriesCadence('Retail Sales', m), 'monthly');
  assert.equal(seriesCadence('GDP', [NOW]), 'quarterly', 'one print: the title rule, and a bare GDP is quarterly');
  assert.equal(seriesCadence('Flash GDP y/y', ['2026-01-30', '2026-02-13', '2026-03-06', '2026-04-30', '2026-05-13', '2026-07-30', '2026-08-14'].map(Date.parse)), 'quarterly', 'several estimates a quarter are still a quarterly release');
  assert.ok(ambiguousSeries([{ ms: NOW, actual: '-1.5%' }, { ms: NOW, actual: '0.8%' }]), 'two values on one release day under one title');
  assert.ok(!ambiguousSeries([{ ms: NOW, actual: '1.3%' }, { ms: NOW - 864e5, actual: '1.3%' }]));
});
test('buildMacroBoard: a dead ForexFactory series gives way to the live Nasdaq one; a print past twice its cadence is "feed stopped", never current', () => {
  const rows = [
    ...series('EU', 'Flash Manufacturing PMI', '48.7', '48.0', { ageDays: 613 }),                       // ForexFactory, no actual since 2025
    ...series('EU', 'HCOB Eurozone Manufacturing PMI', '52.9', '52.7', { ageDays: 4 }),                  // Nasdaq, this week
    ...series('FR', 'PPI', '8.2%', '1.0%', { ageDays: 1 }),                                             // France under a generic title: not the EUR cell
    ...series('US', 'ISM Manufacturing PMI', '49.0', '49.5', { ageDays: 605 }),                          // proprietary, stopped reaching the store
    { country: 'CA', event: 'Retail Sales', impact: 'High', ms: D(7), estimate: null, prev: null, actual: '-1.5%' },
    { country: 'CA', event: 'Retail Sales', impact: 'High', ms: D(7), estimate: null, prev: null, actual: '0.8%' },
    ...series('CA', 'Core Retail Sales', '1.0%', '0.7%', { ageDays: 7 }),
  ];
  const b = buildMacroBoard({ rows, now: NOW });
  assert.equal(b.cells.EUR.pmi.event, 'HCOB Eurozone Manufacturing PMI'); assert.equal(b.cells.EUR.pmi.stopped, false);
  assert.equal(b.cells.EUR.ppi.status, 'none', 'the French PPI is not the euro-area PPI');
  assert.equal(b.cells.USD.pmi.stopped, true); assert.deepEqual(b.coverage.USD.stopped, ['PMI / ISM']);
  assert.equal(b.cells.CAD.retail.event, 'Core Retail Sales', 'the ambiguous same-day "Retail Sales" pair is not used');
  const f = FAMILIES.find(x => x.key === 'pmi'), html = cellHtml('USD', f, b.cells.USD.pmi);
  assert.match(html, /feed stopped/); assert.doesNotMatch(html, />49\.0</, 'the old print is not the face of the cell');
  assert.equal(defaultPick(b)?.ccy === 'USD' && defaultPick(b)?.fam === 'pmi', false);
  assert.ok(isStopped({ ageDays: 612, cadence: 'monthly' }), 'a board served before the flag existed is still guarded');
  assert.ok(!isStopped({ ageDays: 73, cadence: 'quarterly' }));
  assert.match(drawerHtml(b, 'EUR', 'pmi'), /newest first/);
  assert.match(drawerHtml(b, 'EUR', 'pmi'), /20\d\d</, 'the drawer dates carry the year');
});

test('official prints: a release the calendar stopped carrying is filled from the statistics office, against the prior print, and says so', async () => {
  const { officialPrintRows, buildMacroBoard } = await import('./macroEnginesCore.js');
  const now = Date.UTC(2026, 11, 28), D = (y, m, d) => Date.UTC(y, m - 1, d);
  const store = [
    { country: 'AU', event: 'PPI q/q', ms: D(2026, 5, 1), actual: '0.4%', estimate: '0.5%', prev: '0.6%' },
    { country: 'NZ', event: 'CPI y/y', ms: D(2026, 7, 20), actual: '4.1%', estimate: '4.0%', prev: '3.9%' },
    { country: 'AU', event: 'Retail Sales m/m', ms: D(2026, 12, 20), actual: '0.3%', estimate: '0.2%', prev: '0.1%' },
  ];
  const points = {
    'ppi.AUD.headline': [['2025-10-01', 100], ['2026-01-01', 100.4], ['2026-04-01', 101.2], ['2026-07-01', 101.5]],
    'cpi.NZD.headline': [['2026-01-01', 3.9], ['2026-04-01', 4.1], ['2026-07-01', 3.71]],
    'retail.AUD.headline': [['2026-08-01', 100], ['2026-09-01', 101], ['2026-10-01', 102]],
  };
  const off = officialPrintRows(points, store, { now });
  // only the periods that ended after the calendar's own newest print; a release the calendar still carries gets none
  assert.deepEqual(off.map(r => [r.country, r.event, r.actual, r.prev, r.official.period]), [['AU', 'PPI q/q', '0.8%', '0.4%', 'Q2 2026'], ['AU', 'PPI q/q', '0.3%', '0.8%', 'Q3 2026'], ['NZ', 'CPI y/y', '3.7%', '4.1%', 'Q3 2026']]);
  assert.ok(off.every(r => r.estimate === null && r.ms <= now));
  assert.equal(new Date(off.at(-1).ms).toISOString().slice(0, 10), '2026-09-30', 'dated the end of its period, never before it');
  const cell = buildMacroBoard({ rows: [...store, ...off], now }).cells;
  assert.deepEqual([cell.AUD.ppi.status, cell.AUD.ppi.actual, cell.AUD.ppi.basis, cell.AUD.ppi.stopped, cell.AUD.ppi.official.period], ['prior', '0.3%', 'prior', false, 'Q3 2026']);
  assert.equal(cell.AUD.ppi.strength, -1, '0.3% against a prior 0.8%: lower than the prior print');
  assert.equal(cell.AUD.retail.official, undefined);
  assert.deepEqual(officialPrintRows({}, store, { now }), []);
});

test('a release is scored once, at its first estimate, and the newest figure is still the one shown', async () => {
  const { scoredPrint, periodFor, servicesCell } = await import('./macroEnginesCore.js'), T = d => Date.parse(`${d}T10:00:00Z`);
  const eu = { family: 'cpi', event: 'Final CPI y/y', ms: T('2026-12-17'), actual: '3.7%', estimate: '3.7%', z: null, strength: 0, basis: 'consensus', also: [{ event: 'Core CPI Flash Estimate y/y', ms: T('2026-12-01'), actual: '2.4%', estimate: '2.6%', z: -1.35 }, { event: 'CPI Flash Estimate y/y', ms: T('2026-12-01'), actual: '3.7%', estimate: '3.8%', z: -0.67 }] };
  const s = scoredPrint(eu); assert.deepEqual([s.event, s.strength, s.z, s.firstEstimate], ['CPI Flash Estimate y/y', -1, -0.67, true]);
  const us = { family: 'gdp', event: 'Final GDP q/q', ms: T('2026-12-23'), actual: '4.3%', estimate: '4.3%', strength: 0, basis: 'consensus', also: [{ event: 'Prelim GDP q/q', ms: T('2026-11-25'), actual: '4.3%', estimate: '3.5%', z: 5.4 }, { event: 'Advance GDP q/q', ms: T('2026-10-29'), actual: '3.4%', estimate: '3.2%', z: 0.34 }] };
  assert.equal(scoredPrint(us).event, 'Advance GDP q/q'); assert.equal(scoredPrint({ ...eu, also: [] }).strength, 0, 'no first estimate held: the cell stands'); assert.equal(scoredPrint({ ...eu, ms: T('2027-02-17') }).strength, 0, 'another month\'s flash is not this one\'s');
  const h = cellHtml('EUR', FAMILIES.find(f => f.key === 'cpi'), { ...eu, status: 'surprise', cadence: 'monthly', unit: 'y/y' }); assert.match(h, /3\.7%/); assert.match(h, /▼/); assert.match(h, /first estimate/);
  // the period a print is for, by each office's own timetable
  const P = (c, f, e, d) => { const x = periodFor(c, f, e, T(d)); return `${x.date}${x.quarter ? ' q' : ''}${x.span ? ` ${x.span}` : ''}`; };
  assert.equal(P('USD', 'cpi', 'CPI y/y', '2026-12-10'), '2026-11-01'); assert.equal(P('EUR', 'labour', 'Unemployment Rate', '2027-01-07'), '2026-11-01'); assert.equal(P('EUR', 'labour', 'Unemployment Rate', '2026-12-02'), '2026-10-01'); assert.equal(P('GBP', 'labour', 'Unemployment Rate', '2026-12-15'), '2026-10-01 3');
  assert.equal(P('JPY', 'labour', 'Unemployment Rate', '2026-10-01'), '2026-08-01'); assert.equal(P('NZD', 'labour', 'Unemployment Rate', '2026-11-03'), '2026-07-01 q'); assert.equal(P('USD', 'pmi', 'S&P Global Manufacturing PMI', '2026-12-16'), '2026-12-01'); assert.equal(P('USD', 'pmi', 'ISM Manufacturing PMI', '2027-01-04'), '2026-12-01'); assert.equal(P('USD', 'gdp', 'Final GDP q/q', '2026-12-23'), '2026-07-01 q'); assert.equal(P('CAD', 'gdp', 'GDP m/m', '2026-12-23'), '2026-10-01');
  const v = servicesCell({ also: [{ event: 'Flash Services PMI', ms: T('2025-06-23'), actual: '50' }, { event: 'S&P Global Services PMI', ms: T('2026-12-16'), actual: '51.7', estimate: '54.5', z: -3.19 }] }, T('2027-01-01')); assert.deepEqual([v.actual, v.strength, v.ageDays], ['51.7', -1, 16]); assert.equal(servicesCell({ also: [] }), null);
});
