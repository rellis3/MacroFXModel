// js/terminal/siteReviewFixes.test.mjs: the step-1 fixes of the 2026-12-27 site review (stop showing wrong things), one test per fault found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lastSessionDates, closeLabel } from './liveLayer.js';
import { titledImpact, statedMove } from '../newsImpact.js';
import { tidyHeadline } from './newsView.js';
import { checkText } from '../deskFactCheck.js';
import { fromCore, describe } from './ccyStrengthRead.js';
import { readHtml } from './optionsRead.js';

test('price tape on a closed market: the last stored session is looked for on the weekdays before now, newest first', () => {
  assert.deepEqual(lastSessionDates(Date.parse('2026-12-27T13:00:00Z')), ['2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22'], 'Sunday: Friday first (a holiday, no record), then Thursday');
  assert.deepEqual(lastSessionDates(Date.parse('2026-12-28T06:00:00Z'), 2), ['2026-12-25', '2026-12-24'], 'Monday before the live layer runs');
  assert.equal(closeLabel('2026-12-24'), 'THU 24 DEC');
});

test('news: a read that runs against the move the headline itself states is left out, and the row says why', () => {
  const oil = 'Oil slips as Trump eases Iran fears, but set for big annual gain - Reuters';
  assert.equal(statedMove(oil, 'OIL'), -1); assert.equal(statedMove(oil, 'USD'), 0);
  assert.deepEqual(titledImpact({ OIL: 1, EQUITIES: 1 }, oil), { EQUITIES: 1 });
  assert.deepEqual(titledImpact({ OIL: -1 }, oil), { OIL: -1 }, 'a read the headline agrees with stays');
  assert.equal(statedMove('Fed eases as inflation cools', 'USD'), 0, 'an institution acting is not a price move');
  assert.equal(statedMove('EUR/USD rises to a two-week high', 'USD'), 0, 'half of a pair states nothing for the currency alone');
  assert.equal(statedMove('Canadian dollar falls after jobs miss', 'USD'), 0); assert.equal(statedMove('Canadian dollar falls after jobs miss', 'CAD'), -1);
  assert.equal(statedMove('Gold prices rise on haven demand', 'GOLD'), 1);
  const h = tidyHeadline({ title: oil, read: { impact: { OIL: 1, EQUITIES: 1 } } });
  assert.deepEqual(h.read.opposed, ['OIL']);
  // 2026-12-29 (C10-056): an arrow also needs the market, or its stated reason, in the headline; this one never mentions shares, so that arrow is no longer drawn
  assert.deepEqual(h.read.impact, {});
});

test('commentary: a policy gap that is nobody\'s is dropped, also when the sentence\'s subject is the dollar', () => {
  const facts = { gaps: { EUR: { policy: [-137], y2: [-183.3, -19.2] }, AUD: { policy: [72] } } };
  const bad = checkText("The euro's two-year yield gap to the US moved 19.2bp against the euro over 20 days while the dollar holds a 71bp policy gap.", { market: 'EURUSD', facts });
  assert.equal(bad.failed.length, 1); assert.equal(bad.failed[0].rule, 'wrong-number'); assert.match(bad.failed[0].held, /137bp below the Fed/);
  for (const ok of ['The dollar holds a 137bp policy gap over the euro.', 'The dollar holds a 150bp policy gap.', 'The dollar holds a 125bp policy gap.'])
    assert.equal(checkText(ok, { market: 'EURUSD', facts }).failed.length, 0, ok);   // the Fed's range is 25bp wide: either bound is a fair reading
  assert.equal(checkText('The 72bp policy gap favours the Australian dollar.', { market: 'AUDUSD', facts }).failed.length, 0);
});

test('currency strength on a closed market names the day its window covers, never "today"', () => {
  const win = (to, extra = {}) => ({ available: true, from: '2026-12-24T00:00:00.000Z', to, unitPct: 0.15, noise: { floor: 0.06, basis: 'm5-bars' }, lead: { leader: null, laggard: 'JPY', gapTop: 0.06, gapBottom: 0.6 }, ...extra });
  const ccys = Object.fromEntries(['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'].map((c, i) => [c, { today: { score: 1 - i * 0.4, rank: i + 1 }, h1: { score: 0.5 - i * 0.1, rank: i + 1 } }]));
  const env = (closed, builtAt) => ({ ok: true, builtAt, asOf: '2026-12-24T22:00:00.000Z', data: { closed, windows: { today: win('2026-12-24T22:00:00.000Z'), h1: win('2026-12-24T22:00:00.000Z') }, ccys } });
  const sun = fromCore(env(true, '2026-12-27T14:00:00.000Z'));
  assert.equal(sun.horizons.TODAY.words, 'Thu 24 Dec, from 00:00 London to the last price'); assert.equal(sun.horizons['1H'].words, 'the last hour before the close on Thu 24 Dec');
  assert.match(describe(sun, 'TODAY'), /over Thu 24 Dec/); assert.doesNotMatch(describe(sun, 'TODAY'), /today/);
  const thu = fromCore(env(false, '2026-12-24T21:30:00.000Z'));
  assert.equal(thu.horizons.TODAY.words, 'today, since 00:00 London', 'an open market is unchanged'); assert.equal(thu.horizons.TODAY.day, null);
  assert.equal(fromCore(env(true, '2026-12-24T23:30:00.000Z')).horizons.TODAY.words, 'today, since 00:00 London', 'closed late on the same London day: still today');
});

test('Options, The read: its grid has a class of its own (it shared .or-grid with OI Replay, whose four-column grid squeezed every second card to a strip)', () => {
  const html = readHtml([{ n: 1, q: 'q', value: 'v', words: 'w', verdict: 'CONTEXT' }], {});
  assert.match(html, /class="oprd-grid"/); assert.doesNotMatch(html, /class="or-grid"/);
  const css = readFileSync(new URL('./terminal-tabs.css', import.meta.url), 'utf8');
  assert.match(css, /\.oprd-grid\{display:grid/); assert.doesNotMatch(css, /\.or-grid\{/);
});

test('header: the chip says CLOSED, not LIVE, while the markets are shut; the ask button no longer covers the boards', () => {
  const clock = readFileSync(new URL('./asofClock.js', import.meta.url), 'utf8');
  assert.match(clock, /dataset\?\.market === 'closed'/); assert.match(clock, /past \? 'PAST' : shut \? 'CLOSED' : 'LIVE'/); assert.match(clock, /'marketstate'/);
  const page = readFileSync(new URL('../../desk-terminal.html', import.meta.url), 'utf8');
  assert.match(page, /\.fab#askbtn\{width:48px;height:48px/); assert.match(page, /html\[data-role="owner"\] \.wrap\{padding-right:76px\}/);
});

// ── step 2, one answer per number ──
import { withNewer } from '../stateRoutes.js';
test('VIX, one answer: the state document keeps the stored copy\'s newer closes when it takes the deep archive (Chain and regime board said 15.7 beside the core\'s 14.82)', () => {
  const deep = [{ date: '2026-12-22', value: 17.35 }, { date: '2026-12-23', value: 15.68 }], stored = [{ date: '2026-12-24', value: 14.82 }, { date: '2026-12-23', value: 15.68 }];
  assert.deepEqual(withNewer(deep, stored).at(-1), { date: '2026-12-24', value: 14.82 }); assert.equal(withNewer(deep, stored).length, 3, 'no print of the archive is changed or repeated');
  assert.equal(withNewer(deep, []), deep); assert.equal(withNewer(deep, undefined), deep); assert.equal(withNewer(deep, [{ date: '2026-12-20', value: 1 }]), deep, 'an older stored print adds nothing');
});
test('VIX, one answer: an archive far behind the stored copy is not joined across the hole', () => {
  const deep = [{ date: '2023-03-01', value: 20 }];
  assert.equal(withNewer(deep, [{ date: '2026-12-24', value: 14.82 }]), deep);
  assert.equal(withNewer(deep, [{ date: '2023-03-06', value: 19 }]).length, 2, 'a weekend or a holiday gap still joins');
});

test('US yields: the Treasury curve columns cover the daily tenors FRED republishes late, and a newer print joins only when both agree on the last shared day', async () => {
  const { TREASURY_PAR, TREASURY_REAL, SERIES, withNewerCloses } = await import('../core/macroSeries.js');
  for (const k of [...Object.keys(TREASURY_PAR), ...Object.keys(TREASURY_REAL)]) assert.ok(SERIES[k], `${k} is a core macro series`);
  const fred = [{ date: '2026-12-21', value: 5.01 }, { date: '2026-12-22', value: 5.02 }];
  const ust = [{ date: '2026-12-22', value: 5.02 }, { date: '2026-12-23', value: 5.03 }, { date: '2026-12-24', value: 5.04 }];
  assert.deepEqual(withNewerCloses(fred, ust, { before: '2026-12-27', tol: 0.011 }).at(-1), { date: '2026-12-24', value: 5.04 });
  assert.equal(withNewerCloses(fred, ust.map(p => ({ ...p, value: p.value + 0.05 })), { before: '2026-12-27', tol: 0.011 }), fred);
});

test('stale rule: a daily row is stale past 4 finished trading days, and a bank-holiday weekend does not count', async () => {
  const { sessionsBehind, staleDaily, STALE_SESSIONS } = await import('../marketCalendars.js');
  assert.equal(STALE_SESSIONS, 4);
  assert.equal(sessionsBehind('2026-12-24', '2026-12-27'), 0);          // Thursday's close read on the Sunday after Christmas
  assert.equal(sessionsBehind('2026-12-24', '2026-12-29'), 1);          // 28 Dec has finished
  assert.equal(sessionsBehind('2026-12-18', '2026-12-27'), 4);
  assert.equal(staleDaily('2026-12-18', '2026-12-27'), false);
  assert.equal(staleDaily('2026-12-17', '2026-12-27'), true);
  assert.equal(staleDaily('2026-12-31', '2027-01-04'), false);          // New Year's Day and the weekend are not trading days
  assert.equal(sessionsBehind('', '2026-12-27'), null);
  assert.equal(staleDaily(null, '2026-12-27'), false);
});

test('state document: expire() makes the next read build again, so a newer print is not held back by the 10-minute copy', async () => {
  const { createStateRoutes } = await import('../stateRoutes.js');
  const r = createStateRoutes({ kv: { get: async () => null }, port: 1, fetchD1: async () => [] });
  assert.equal(typeof r.expire, 'function'); r.expire(); assert.equal(r.peek(), null);
});

test('state document: an expire() that lands while a build is running is honoured (the build read its inputs before the newer print)', async () => {
  const { createStateRoutes } = await import('../stateRoutes.js');
  const mk = () => createStateRoutes({ kv: { get: async () => null }, port: 1, fetchD1: async () => [] });
  const a = mk(), pa = a.get(); await pa; assert.ok(a.peek(), 'a build nobody expired is kept');
  const b = mk(), pb = b.get(); b.expire(); const doc = await pb;
  assert.ok(doc, 'the request that started the build still gets its document'); assert.equal(b.peek(), null, 'but it is not kept as fresh');
});

test('headline words: one word each for credit, liquidity and growth, the other readings listed as named parts; nothing when a source is missing', async () => {
  const { headlineWords, headlineWordsHtml } = await import('./plumbingView.js');
  const { creditCycle } = await import('../statePlaybook.js');
  const rb = { frames: [{ id: 'credit', state: 'Repair (wide but tightening)', why: 'HY -22bp over 20d, level at the 92nd percentile of its 36-month range' }],
    quadrant: { name: 'Stagflation', growth: 'down', why: 'growth below trend (GDPNow 0.8%), inflation at or above the 2.5% line (core CPI nowcast 2.9% annualised)' } };
  const fr = { plumbing: { steps: [{ id: 'amount', state: 'flat' }, { id: 'fed', state: 'adding' }, { id: 'through', state: 'firm', text: 'SOFR less IORB: +4bp on 23 Dec. More.' }, { id: 'tap', state: 'unused' }, { id: 'offshore', state: 'dear' }] } };
  const h = headlineWords({ rb, fr });
  assert.equal(h.credit.word, 'easing'); assert.match(h.credit.parts[1].says, /^Repair: spreads wide but narrowing/);
  assert.equal(h.liquidity.word, 'overnight cash: firm'); assert.equal(h.liquidity.parts.length, 4);
  assert.equal(h.growth.word, 'below trend'); assert.match(h.growth.parts[1].says, /^Stagflation/);
  assert.equal(headlineWords({ rb: { frames: [{ id: 'credit', state: 'Stress (wide and widening)', why: 'HY +40bp over 20d' }] } }).credit.word, 'stress building');
  assert.deepEqual(headlineWords({}), { credit: null, liquidity: null, growth: null });
  assert.equal(headlineWordsHtml(['growth'], {}), '');
  assert.match(headlineWordsHtml(['credit', 'liquidity'], { rb, fr }), /Made of:/);
  // every state the regime stack can give its credit frame is one the strip reads
  for (const [pct, d20] of [[10, -5], [10, 5], [90, 5], [90, -5]]) {
    const f = creditCycle({ tiers: [{ readings: [{ key: 'hy', last: 3.5, d20, pctile: { pct, spanDays: 1092 } }] }] });
    if (f.state) assert.ok(headlineWords({ rb: { frames: [f] } }).credit, f.state);
  }
});

test('desk commentary: a wrong policy gap is caught from the core policy rates when the run held no policy-rates feed', async () => {
  const { checkText } = await import('../deskFactCheck.js');
  const t = "The euro's two-year yield gap to the US moved 19.2bp against the euro over 20 days while the dollar holds a 71bp policy gap.";
  const core = { rates: { ccys: { USD: { policy: 4.125 }, EUR: { policy: 2.75 }, AUD: { policy: 4.85 } } } };
  const r = checkText(t, { market: 'EURUSD', facts: { core } });
  assert.equal(r.text, ''); assert.equal(r.failed[0].rule, 'wrong-number');
  assert.equal(checkText('The euro sits on a 137bp policy gap to the dollar.', { market: 'EURUSD', facts: { core } }).failed.length, 0);
  assert.equal(checkText(t, { market: 'EURUSD', facts: null }).failed.length, 0);      // nothing held: nothing judged
});

test('chain: a link with an end more than 4 trading days old is not judged; within 4 it is judged as before', async () => {
  const { evaluateChain, CHAIN_LINKS, CHAIN_NODES } = await import('../macroChain.js');
  const l = CHAIN_LINKS.find(x => CHAIN_NODES[x.from]?.unit === 'bp' && CHAIN_NODES[x.to]?.unit === 'bp') ?? CHAIN_LINKS[0];
  const v = asOf => ({ [l.from]: { delta: 30, last: 4, asOf }, [l.to]: { delta: 30, last: 5, asOf } });
  const fresh = evaluateChain(v('2026-12-24'), [l], CHAIN_NODES, 20, { today: '2026-12-27' })[0];
  const edge = evaluateChain(v('2026-12-18'), [l], CHAIN_NODES, 20, { today: '2026-12-27' })[0];
  const old = evaluateChain(v('2026-12-17'), [l], CHAIN_NODES, 20, { today: '2026-12-27' })[0];
  assert.notEqual(fresh.verdict, 'unmeasured'); assert.equal(edge.verdict, fresh.verdict);
  assert.equal(old.verdict, 'unmeasured'); assert.match(old.read, /5 trading days ago/); assert.match(old.punch, /stale/);
  assert.equal(evaluateChain(v('2026-12-17'), [l], CHAIN_NODES, 20)[0].verdict, fresh.verdict);      // no date given: nothing ruled out
});

test('country table: one unit per column, each figure dated, a stand-in or a non-headline measure named, a missing figure a dash', async () => {
  const { countryRows, countryTableHtml } = await import('./ccyMacroStrip.js');
  const st = { rows: [{ ccy: 'USD', economy: 'United States', growth: { gdpQoq: 1.05, gdpQuarter: '2026-07-01' } }, { ccy: 'EUR', economy: 'Euro area', growth: { gdpQoq: 0.12, gdpQuarter: '2026-07-01' } }, { ccy: 'CAD', economy: 'Canada', growth: {} }] };
  const ms = Date.parse('2026-12-10T13:30:00Z');
  const mb = { cells: { USD: { cpi: { actual: '3.7%', event: 'CPI y/y', ms }, labour: { actual: '-6K', event: 'Non-Farm Employment Change', ms }, pmi: { actual: '52.2', event: 'S&P Global Manufacturing PMI', ms } },
    EUR: { cpi: { actual: '3.7%', event: 'Final CPI y/y', ms }, labour: { actual: '6.6%', event: 'Unemployment Rate', ms } }, CAD: { pmi: { actual: '55.8', event: 'Ivey PMI', ms }, cpi: { stopped: true, actual: '2.4%' } } } };
  const lab = { byCcy: { USD: { dims: { unemploymentTrend: { latestLevel: 4, latestDate: '2026-11-01' } } } } };
  const [us, eu, ca] = countryRows({ st, lab, mb });
  assert.equal(us.gdp.v, 1.05); assert.equal(us.gdp.tag, null); assert.equal(eu.gdp.tag, null);      // the euro row is the euro area's own series now, not Germany's
  assert.equal(us.unemp.v, 4); assert.equal(eu.unemp.v, 6.6);                    // the US calendar cell is payrolls, so the labour store's rate is used
  assert.equal(us.cpi.tag, null); assert.equal(eu.cpi.tag, null); assert.equal(ca.cpi, null); assert.equal(ca.gdp, null);
  assert.equal(us.pmi.tag, null); assert.equal(ca.pmi.tag, 'Ivey PMI');
  const h = countryTableHtml({ st, lab, mb });
  assert.match(h, /not annualised/); assert.match(h, /Q3 26/); assert.doesNotMatch(h, /Germany/); assert.match(h, /title="not held">–/);
  assert.equal(countryTableHtml({}), '');
  // an old figure says its age on the page (1 Jan 2027: Australia's and New Zealand's wages were for April to June, with a newer figure out that the source does not give us)
  const old = countryTableHtml({ st: { rows: [{ ccy: 'AUD', economy: 'Australia' }] }, el: { ccys: { AUD: { wageGrowth: { value: 1.7, date: '2026-04-01', cadence: 'quarterly', release: { missed: 1 } } } } } });
  assert.match(old, /manufacturing · Q2 26 · <b[^>]*>1 quarter behind<\/b>/); assert.match(old, /an old figure: a newer one has been published/); assert.doesNotMatch(h, /behind<\/b>/);
});

test('line charts carry a scale: the highest and lowest value with their unit in a left gutter, dates under the line when given', async () => {
  const { glowLine, scaleNum } = await import('./boardViz.js');
  const texts = s => (s.match(/<text[^>]*>[^<]*<\/text>/g) ?? []).map(t => t.replace(/<[^>]+>/g, ''));
  assert.deepEqual(texts(glowLine([4.46, 4.9, 5.21, 5.04], { unit: '%', from: 'Dec 25', to: '24 Dec' })), ['5.21%', '4.46%', 'Dec 25', '24 Dec']);
  assert.deepEqual(texts(glowLine([142, 184, 158], { unit: 'bp' })), ['184bp', '142bp'], 'whole numbers keep no decimals');
  assert.deepEqual(texts(glowLine([14.2, 18.4, 15.8])), ['18.40', '14.20']);
  assert.deepEqual(texts(glowLine([2.5, 2.5, 2.5])), ['2.50'], 'a flat series has one figure');
  assert.deepEqual(texts(glowLine([1, 2, 3], { h: 40 })), [], 'a strip too short for figures stays a bare line');
  assert.deepEqual(texts(glowLine([1, 2, 3], { scale: false })), []);
  // the figures are right-aligned in the gutter and the line starts to the right of them
  const g = glowLine([4.46, 4.9, 5.21, 5.04], { unit: '%' }), gx = +/<text x="([\d.]+)"/.exec(g)[1], startX = +/ d="M([\d.]+),/.exec(g)[1];
  assert.ok(startX > gx, `line starts at ${startX}, figures end at ${gx}`);
  assert.deepEqual([scaleNum(20259.8, 400), scaleNum(125.88, 3.1), scaleNum(399.8, 250, ' pts'), scaleNum(63.5, 11.8)], ['20,260', '125.88', '400 pts', '63.5']);
});

test('yield and policy-rate charts label their axis in percent', () => {
  for (const f of ['ratesBoardView.js', 'boePathView.js', 'fedPathYieldsViz.js']) assert.match(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), /\$\{v\.toFixed\(2\)\}%<\/text>/, f);
});

test('country table: core inflation and wages come from the core levels, each tagged when it is not the like-for-like measure', async () => {
  const { countryRows, countryTableHtml } = await import('./ccyMacroStrip.js');
  const st = { rows: [{ ccy: 'USD', economy: 'United States' }, { ccy: 'CAD', economy: 'Canada' }, { ccy: 'JPY', economy: 'Japan' }, { ccy: 'EUR', economy: 'Euro area' }] };
  const el = { ccys: {
    USD: { cpiCore: { value: 2.93, date: '2026-11-01', cadence: 'monthly' }, wageGrowth: { value: 2.97, date: '2026-11-01', cadence: 'monthly' } },
    CAD: { cpiCore: { value: 1.9, date: '2026-11-01', cadence: 'monthly', source: 'CPI less food, energy and indirect taxes, Canada, y/y (Bank of Canada)', differs: 'also leaves out indirect taxes (the Bank of Canada’s CPI-XFET)' }, wageGrowth: { value: -1.9, date: '2026-06-01', cadence: 'monthly' } },
    EUR: { wageGrowth: { value: 3.4, date: '2026-07-01', cadence: 'quarterly', source: 'Eurostat labour cost index, wages and salaries, euro area, y/y' } }, JPY: {} } };
  const by = Object.fromEntries(countryRows({ st, el }).map(r => [r.ccy, r]));
  assert.deepEqual([by.USD.core.v, by.USD.core.tag, by.USD.wages.tag], [2.93, null, null]);
  assert.deepEqual([by.CAD.core.tag, by.CAD.wages.tag, by.CAD.wages.v], ['also less indirect taxes', 'manufacturing', -1.9]);
  assert.deepEqual([by.EUR.wages.tag, by.EUR.wages.quarter, by.EUR.core], [null, true, null]);
  assert.equal(by.JPY.core, null);
  const h = countryTableHtml({ st, el });
  assert.match(h, /Core inflation/); assert.match(h, /Wages/); assert.match(h, /manufacturing · Jun 26/); assert.match(h, /Q3 26/);
  assert.equal(countryRows({ st }).find(r => r.ccy === 'USD').core, null, 'without the levels feed the columns are dashes');
});

test('country table: where the calendar prints another measure and the core holds the office\'s all-items figure, the office\'s figure is the headline (Japan)', async () => {
  const { countryRows } = await import('./ccyMacroStrip.js');
  const st = { rows: [{ ccy: 'JPY', economy: 'Japan' }, { ccy: 'AUD', economy: 'Australia' }] };
  const mb = { cells: { JPY: { cpi: { event: 'National Core CPI', actual: '2.6%', ms: Date.UTC(2026, 11, 17) } }, AUD: { cpi: { event: 'Monthly CPI Indicator', actual: '4.9%', ms: Date.UTC(2026, 10, 25) } } } };
  const el = { ccys: { JPY: { cpiHeadline: { value: 2.6, date: '2026-11-01', cadence: 'monthly', source: 'CPI all items, Japan, y/y (Statistics Bureau, e-Stat)' } }, AUD: { cpiHeadline: { value: 4.9, date: '2026-11-25', source: 'ABS monthly CPI indicator y/y (calendar prints)' } } } };
  const by = Object.fromEntries(countryRows({ st, mb, el }).map(r => [r.ccy, r]));
  assert.deepEqual([by.JPY.cpi.v, by.JPY.cpi.tag, by.JPY.cpi.date], [2.6, null, '2026-11-01']); assert.match(by.JPY.cpi.src, /e-Stat/);
  assert.equal(by.AUD.cpi.tag, 'Monthly CPI Indicator', 'a calendar print that IS the level the core holds stays as printed, with its name');
  assert.equal(countryRows({ st, mb }).find(r => r.ccy === 'JPY').cpi.tag, 'National Core CPI');
});
