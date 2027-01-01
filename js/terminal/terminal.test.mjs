// Pure logic behind the Desk Terminal's Chain, Changed and Pair tabs (js/terminal/*.js).
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ohlcAscending, fundingSpread, gapSeries, chainVals, chainLinks, chainSvg, chainSnapshot, termPremiumSplit, summariseChain, CHAIN_LAYOUT } from './chainBoard.js';
import { bookOf, diffBooks, stressChanges, chainFlips, whatChanged, recordSnap, previousSnap, stressSnapOf } from './whatChanged.js';
import { recordHtml } from './newsView.js';
import { PLACEBO } from '../newsImpact.js';
import { legsOf, isFx, pairLabel, oandaOf, mentions, researchFor, rowFor, crowdFor, rateGap } from './pairView.js';
import * as NV from './newsView.js';

// ── chain ──
const days = n => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 8, 1) + i * 864e5).toISOString().slice(0, 10));
const ramp = (n, a, b) => days(n).map((date, i) => ({ date, value: a + (b - a) * i / (n - 1) }));

test('ohlcAscending: newest-first strings become ascending numbers, dated one day on (OANDA stamps by the open)', () => {
  const s = ohlcAscending({ values: [{ datetime: '2026-11-02', close: '1.1191' }, { datetime: '2026-10-30', close: '1.1150' }, { datetime: 'x', close: '1' }] });
  assert.deepEqual(s, [{ date: '2026-10-31', value: 1.115 }, { date: '2026-11-03', value: 1.1191 }]);
});

test('fundingSpread: SOFR minus the floor in force, IOER before IORB', () => {
  const fred = { sofr: [{ date: 'a', value: 5 }, { date: 'b', value: 5.1 }, { date: 'c', value: 5.2 }], ioer: [{ date: 'a', value: 4.9 }], iorb: [{ date: 'c', value: 5.15 }] };
  assert.deepEqual(fundingSpread(fred).map(p => +p.value.toFixed(2)), [0.1, 0.2, 0.05]);
  assert.deepEqual(fundingSpread({}), []);
});

test('gapSeries: foreign minus Treasury on common dates only', () => {
  assert.deepEqual(gapSeries([{ date: 'a', value: 4 }, { date: 'z', value: 9 }], [{ date: 'a', value: 4.5 }]), [{ date: 'a', value: -0.5 }]);
});

test('chainVals + chainLinks: real yields up and gold down reads as the link holding; gold up reads broken', () => {
  const base = { fred: { tips: ramp(30, 2.0, 2.4), us10y: ramp(30, 4.0, 4.4), bei: ramp(30, 2.3, 2.3) }, ohlc: { gold: ramp(30, 4000, 3600) } };
  const v = chainVals(base, 20);
  assert.ok(v.real.delta > 8 && v.gold.delta < -3);
  const hold = chainLinks(base, 20).find(l => l.id === 'real-gold');
  assert.equal(hold.verdict, 'holding');
  const broke = chainLinks({ ...base, ohlc: { gold: ramp(30, 3600, 4000) } }, 20).find(l => l.id === 'real-gold');
  assert.equal(broke.verdict, 'broken');
  assert.equal(chainLinks({}, 20).every(l => l.verdict === 'unmeasured'), true);
});

test('chainVals live: live nodes override last prints; a node with no live price is last-print and its links are not judged live', () => {
  const inputs = { fred: { tips: ramp(30, 2.0, 2.4), hy: ramp(30, 3, 3.5) }, ohlc: { gold: ramp(30, 4000, 3600) }, live: { nodes: { gold: { delta: 2, last: 4100, basis: 'live' }, vix: { delta: 3, last: 22, basis: 'live' } } } };
  const v = chainVals(inputs, 'live');
  assert.equal(v.gold.basis, 'live'); assert.equal(v.gold.delta, 2);
  assert.equal(v.hy.basis, 'last-print');
  const links = chainLinks(inputs, 'live');
  assert.equal(links.find(l => l.id === 'vix-hy').verdict, 'notlive');
});

test('chainSvg: one chip per laid-out node, one group per drawn link, hide-quiet hides quiet links', () => {
  const inputs = { fred: { tips: ramp(30, 2.0, 2.4) }, ohlc: { gold: ramp(30, 4000, 3600) } };
  const links = chainLinks(inputs, 20);
  const svg = chainSvg(links, { win: 20 });
  assert.equal((svg.match(/data-node="/g) ?? []).length, Object.keys(CHAIN_LAYOUT).length);
  assert.equal((svg.match(/data-link="/g) ?? []).length, links.length);
  assert.match(svg, /data-link="real-gold"[^>]*>/);
  assert.match(svg, /class="cg-e hold[^"]*" data-link="real-gold"/);
  const judged = links.filter(l => l.verdict === 'holding' || l.verdict === 'broken').length;
  assert.equal((chainSvg(links, { showQuiet: false }).match(/data-link="/g) ?? []).length, judged);
  assert.equal(chainSvg([], {}), '');
  assert.doesNotMatch(svg, /undefined|NaN/);
});

test('chainSnapshot: carries the chain text, a window and a free-of-NaN asset list', () => {
  const inputs = { fred: { tips: ramp(30, 2.0, 2.4) }, ohlc: { gold: ramp(30, 4000, 3600) } };
  const links = chainLinks(inputs, 20), s = chainSnapshot({ links, vals: chainVals(inputs, 20), win: 20, events: [{ impact: 'High', ms: Date.now() + 3600e3, country: 'US', event: 'CPI' }] });
  assert.equal(s.window, 20); assert.match(s.chain, /HOLDING/); assert.match(s.assets, /Gold/); assert.match(s.events, /US CPI -- in 1h/);
  assert.equal(summariseChain(links, 20).holding >= 1, true);
});

test('termPremiumSplit: path = fitted minus term premium; none on live', () => {
  const fred = { tp10: ramp(30, 0.5, 0.7), fy10: ramp(30, 4.0, 4.5) };
  const s = termPremiumSplit(fred, 20);
  assert.ok(Math.abs(s.tp + s.path - s.fitted) < 1e-9);
  assert.equal(termPremiumSplit(fred, 'live'), null);
});

// ── what changed ──
const run = (date, { tone = 'risk_off', conv = 'low', biases = {}, cards = {} } = {}) => ({ date, finishedAt: `${date}T07:00:00Z`, head: { ok: true, book: { global: { tone }, currencies: {}, instruments: cards } }, debate: { global: { view: { conviction: conv } }, currency: { view: { currencies: Object.fromEntries(Object.entries(biases).map(([k, b]) => [k, { bias: b }])), ranking: Object.keys(biases) } } } });

test('bookOf: null without a head book; biases from the currency debate', () => {
  assert.equal(bookOf({ head: { ok: false } }), null);
  const b = bookOf(run('2026-11-04', { biases: { USD: 1 }, cards: { EURUSD: { rating: 'SHORT', size: 0.2, conviction: 'low' } } }));
  assert.equal(b.biases.USD, 1); assert.equal(b.cards.EURUSD.dir, -1);
});

test('diffBooks: a flipped sized card outranks a one-notch bias move; added, removed and resized are named', () => {
  const prev = bookOf(run('2026-11-03', { tone: 'risk_on', biases: { USD: 1, EUR: -1 }, cards: { EURUSD: { rating: 'SHORT', size: 0.3 }, GOLD: { rating: 'LONG', size: 0.2 }, NQ: { rating: 'LONG', size: 0.2, conviction: 'low' } } }));
  const cur = bookOf(run('2026-11-04', { tone: 'risk_off', biases: { USD: 2, EUR: -1 }, cards: { EURUSD: { rating: 'LONG', size: 0.3 }, USDJPY: { rating: 'SHORT', size: 0.25 }, NQ: { rating: 'LONG', size: 0.5, conviction: 'high' } } }));
  const d = diffBooks(prev, cur), by = k => d.find(x => x.key === k);
  assert.equal(by('EURUSD').change, 'flipped');
  assert.equal(by('GOLD').change, 'removed');
  assert.equal(by('USDJPY').change, 'added');
  assert.equal(by('NQ').change, 'resized'); assert.match(by('NQ').title, /size 0.2 → 0.5/);
  assert.equal(by('tone').weight, 6);
  assert.ok(by('EURUSD').weight > by('USD').weight);
  assert.equal(diffBooks(null, cur).length, 0);
});

test('stressChanges: only tiles that changed colour, weighted by how far', () => {
  const a = { overall: 'watch', tiles: [{ id: 'credit', label: 'Credit', level: 'ok' }, { id: 'em', label: 'EM', level: 'ok' }] };
  const b = { overall: 'stress', tiles: [{ id: 'credit', label: 'Credit', level: 'stress' }, { id: 'em', label: 'EM', level: 'ok' }] };
  const c = stressChanges(a, b);
  assert.deepEqual(c.map(x => x.key).sort(), ['credit', 'overall']);
  assert.equal(c.find(x => x.key === 'credit').weight, 4);
  assert.deepEqual(stressChanges(null, b), []);
});

test('chainFlips: last event per link in the window; links touching the book weigh more', () => {
  const log = [
    { id: 'chain-real-gold', event: 'started', at: '2026-11-03T10:00:00Z', label: 'Chain link broken: real yields → gold' },
    { id: 'chain-real-gold', event: 'cleared', at: '2026-11-03T12:00:00Z', label: 'Chain link broken: real yields → gold' },
    { id: 'chain-real-gold', event: 'started', at: '2026-11-03T15:00:00Z', label: 'Chain link broken: real yields → gold' },
    { id: 'chain-vix-hy', event: 'cleared', at: '2026-11-03T15:00:00Z', label: 'Chain link broken: fear → credit' },
    { id: 'chain-oil-bei', event: 'started', at: '2026-10-01T15:00:00Z' },
    { id: 'gauge-x', event: 'started', at: '2026-11-03T15:00:00Z' },
  ];
  const f = chainFlips(log, Date.parse('2026-11-02T00:00:00Z'), Infinity, ['GOLD']);
  assert.equal(f.length, 2);
  const g = f.find(x => x.key === 'real-gold');
  assert.equal(g.change, 'broke'); assert.equal(g.weight, 3.5); assert.match(g.title, /^real yields → gold: holding → broken/);
  assert.equal(f.find(x => x.key === 'vix-hy').change, 'healed');
});

test('whatChanged: ranked, summarised, and the window starts at the previous book', () => {
  const prevRun = run('2026-11-03', { biases: { USD: 1 }, cards: { EURUSD: { rating: 'SHORT', size: 0.3 } } });
  const curRun = run('2026-11-04', { biases: { USD: 0 }, cards: { EURUSD: { rating: 'LONG', size: 0.3 } } });
  const r = whatChanged({ prevRun, curRun, watchLog: [{ id: 'chain-dxy-gold', event: 'started', at: '2026-11-03T08:00:00Z' }, { id: 'chain-dxy-btc', event: 'started', at: '2026-11-02T08:00:00Z' }] });
  assert.equal(r.items[0].key, 'EURUSD');
  assert.deepEqual(r.summary, { book: 2, stress: 0, chain: 1 });
  assert.equal(r.prevDate, '2026-11-03');
  for (let i = 1; i < r.items.length; i++) assert.ok(r.items[i - 1].weight >= r.items[i].weight);
});

test('recordSnap / previousSnap: first look of the day wins, old days roll off, previous is strictly earlier', () => {
  let s = recordSnap({}, '2026-11-03', { overall: 'watch' });
  s = recordSnap(s, '2026-11-04', { overall: 'stress' });
  s = recordSnap(s, '2026-11-04', { overall: 'ok' });
  assert.equal(s['2026-11-04'].overall, 'stress');
  assert.equal(previousSnap(s, '2026-11-04').date, '2026-11-03');
  assert.equal(previousSnap(s, '2026-11-03'), null);
  let big = {}; for (let i = 1; i <= 20; i++) big = recordSnap(big, `2026-10-${String(i).padStart(2, '0')}`, { i }, 14);
  assert.equal(Object.keys(big).length, 14); assert.ok(!big['2026-10-01']);
  assert.equal(stressSnapOf({ ok: false }), null);
  assert.deepEqual(stressSnapOf({ ok: true, overall: 'ok', tiles: [{ id: 'a', label: 'A', level: 'ok', detail: 'd', extra: 1 }] }).tiles[0], { id: 'a', label: 'A', level: 'ok', detail: 'd' });
});

// ── per pair ──
test('legsOf / isFx / labels', () => {
  assert.deepEqual(legsOf('EURUSD'), ['EUR', 'USD']);
  assert.deepEqual(legsOf('GOLD'), [null, 'USD']);
  assert.equal(legsOf('FOO'), null);
  assert.deepEqual(legsOf('EURNOK'), ['EUR', 'NOK']); assert.deepEqual(legsOf('USDSEK'), ['USD', 'SEK']); assert.equal(oandaOf('USDNOK'), 'USD_NOK');   // prereg A13
  assert.equal(mentions('the krone and the euro', 'EURNOK', { loose: true }), true);
  assert.equal(isFx('USDJPY'), true); assert.equal(isFx('NQ'), false);
  assert.equal(pairLabel('GBPJPY'), 'GBP/JPY'); assert.equal(oandaOf('EURUSD'), 'EUR_USD'); assert.equal(oandaOf('GOLD'), 'XAU_USD'); assert.equal(oandaOf('NQ'), null);
});

test('mentions: FX spellings, whole words for assets, loose currency words only when asked', () => {
  assert.equal(mentions('Carry in EUR/USD after the ECB', 'EURUSD'), true);
  assert.equal(mentions('eurusd momentum', 'EURUSD'), true);
  assert.equal(mentions('EUR-USD and GBP_USD', 'GBPUSD'), true);
  assert.equal(mentions('Yahoo EURUSD=X closes', 'EURUSD'), true);
  assert.equal(mentions('EURUSDT stablecoin', 'EURUSD'), false);
  assert.equal(mentions('the euro against the dollar', 'EURUSD'), false);
  assert.equal(mentions('the euro against the dollar', 'EURUSD', { loose: true }), true);
  assert.equal(mentions('Gold and real yields', 'GOLD'), true);
  assert.equal(mentions('goldman sachs', 'GOLD'), false);
  assert.equal(mentions('', 'GOLD'), false);
});

test('researchFor: proposals by text or universe, papers by text, newest first', () => {
  const library = [{ id: 'a', title: 'Yen carry crash', lastSeen: '2026-11-01', rules: { universe: ['USDJPY'] } }, { id: 'b', title: 'USD/JPY skew', lastSeen: '2026-11-03' }, { id: 'c', title: 'Gold', lastSeen: '2026-11-04' }];
  const papers = [{ title: 'Carry trades and USDJPY', year: 2019 }, { title: 'Momentum', year: 2024 }];
  const r = researchFor('USDJPY', { library, papers });
  assert.deepEqual(r.proposals.map(p => p.id), ['b', 'a']);
  assert.equal(r.papers.length, 1);
});

test('the Pair page calls the page\'s own functions, not a module function of the same name', () => {
  const read = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r/g, '');
  const names = s => new Set([...s.matchAll(/^(?:export )?(?:async )?(?:function\s*\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
  const page = names(read('../../desk-terminal.html')), tabs = read('./terminalTabs.js');
  assert.ok(page.has('readHtml'));
  assert.deepEqual([...names(tabs)].filter(n => page.has(n)), [], 'a module function with a page function\'s name hides it');
  assert.ok(!/crowdFor\(D\.book/.test(tabs), 'the retail book is D.retail; D.book holds the desk\'s cards');
});
test('the news record shows the rate at unrelated times beside the hit rate', () => {
  const c = (n, w) => ({ n, with: w, against: n - w, none: 0 });
  const html = recordHtml({ label: 'description, not a signal', method: 'm', placebo: PLACEBO, overall: { key: 'all', m5: c(2492, 887), m30: c(2466, 883) }, bySource: [{ key: 'Small', m5: c(20, 16), m30: c(20, 16) }] });
  assert.match(html, /<td class="n">36%<\/td><td class="n muted">35%<\/td>/);
  assert.ok(!/80%/.test(html), 'twenty headlines get no percentage');
  assert.match(html, /same clock time on days that had nothing to do with them/);
});
test('rowFor / crowdFor / rateGap', () => {
  assert.equal(rowFor([{ pair: 'EUR/USD', x: 1 }, { inst: 'GOLD', x: 2 }], 'EURUSD').x, 1);
  assert.equal(rowFor([{ inst: 'GOLD', x: 2 }], 'GOLD').x, 2);
  assert.equal(rowFor(null, 'GOLD'), null);
  assert.deepEqual(crowdFor({ instruments: { EUR_USD: { latest: [1794602400000, 1.1, 62.3], change24h: { delta: -1 } } } }, 'EURUSD'), { long: 62.3, d24: -1, at: 1794602400000 });
  const g = rateGap('EURUSD', { rd: { byCcy: { EUR: { latestRate: 2.27, z: -0.08 }, USD: { latestRate: 4.3, z: 0.5 } } }, ry: { byCcy: { EUR: { latestReal: -0.28 }, USD: { latestReal: 1.1 } } }, policy: { EUR: { rate: 2.5 }, USD: { rate: 4 } } });
  assert.equal(g.short, -2.03); assert.equal(g.real, -1.38); assert.equal(g.policy, -1.5); assert.equal(g.y10, null);
  assert.equal(rateGap('GOLD', {}), null);
});

// ── transmission statistics (js/terminal/chainStatsView.js) and expectations vs reality (js/terminal/reactionPanel.js) ──
import { linkStatsHtml, breakingHtml, lagBars } from './chainStatsView.js';
import { reactionsHtml } from './reactionPanel.js';

test('chain stats view: the tap-card block, the breaking-down list, always labelled context not signal', () => {
  const lags = Array.from({ length: 11 }, (_, i) => ({ lag: i - 5, r: i === 5 ? -0.4 : i === 7 ? 0.2 : 0.01, n: 500 }));
  const s = { ok: true, n: 500, asOf: '2026-11-03', corr: { 20: { now: -0.1, then: -0.5, avg2y: -0.4 }, 60: { now: -0.05, then: -0.4, avg2y: -0.45 }, 120: { now: -0.3, then: -0.4, avg2y: -0.42 } },
    trend: 'breaking down', trendDelta: -0.35, textbookSign: 'holds on average', leadLag: { lags, band: 0.126, n: 500, text: 'the upstream end leads by 2 days' },
    divergence: { 20: { win: 20, fromMove: 25, toMove: 1.2, implied: -3, z: 2.3 } }, z: 2.3, line: 'Real yield up 25bp in 20 days, but Gold rose 1.2% where the usual link implies -3.0%: 2.3σ away from the usual link.' };
  const html = linkStatsHtml(s);
  assert.match(html, /Transmission statistics/); assert.match(html, /breaking down/); assert.match(html, /context, not a signal/); assert.match(html, /2\.3σ away/); assert.match(html, /not a forecast/);
  assert.equal((lagBars(lags, 0.126).match(/<rect/g) ?? []).length, 11);
  assert.match(lagBars(lags, 0.126), /var\(--gold\)/, 'the lag clearing the band is marked');
  assert.match(linkStatsHtml({ ok: false, why: 'no daily history for Funding' }), /no daily history/);
  assert.equal(linkStatsHtml(null), '');
  const b = breakingHtml({ ok: true, day: '2026-11-04', note: 'Context, not a signal.', breaking: [{ id: 'real-gold', short: 'real yields → gold', trend: 'breaking down', corr60: -0.05, then60: -0.4, avg60: -0.45 }], divergences: [{ id: 'real-gold', z: 2.6, win: 20, line: 'x <y>', alert: true }] });
  assert.match(b, /Links tracking the textbook less than before/);   // 2026-12-30: "fading" stood over a correlation that had grown, the wrong way; 2026-12-29: named apart from the chain's own "broken" (a different measure)
  assert.match(b, /data-act="link" data-id="real-gold"/); assert.match(b, /x &lt;y&gt;/); assert.match(b, /Moved apart by more than usual/); assert.match(b, /only days on which both ends printed/);
  assert.equal(breakingHtml(null), '');
});

test('reactions panel: live and study rows, labels, the family table and the note', () => {
  const p = { ok: true, studyN: 150, note: 'History with its count, not a forecast.', recent: [
    { source: 'live', ms: Date.UTC(2026, 10, 6, 13, 30), country: 'US', event: 'CPI m/m', surprise: { diffText: '+0.1pp', z: 1.2 }, label30: 'overreaction', regime: { tone: 'normal', stress: 'watch' }, markets: [{ id: 'zt', label: 'US 2y note', unit: '%', m30: -0.3, exp30: -0.1 }] },
    { source: 'study', ms: Date.UTC(2026, 9, 3, 12, 30), family: 'NFP', event: 'Non-farm payrolls', surprise: { diff: -68000 }, label30: 'opposite', label240: 'in line', markets: [{ id: 'zt', label: 'US 2y note', m30: 0.06, m240: -0.1, exp240: -0.11 }] }],
    summary: [{ family: 'ALL', regime: 'all', n: 151, live: 1, m30: { expected: 0.67, nDirectional: 27, pricedIn: 0.17, nClear: 23, labels: { 'in line': 80, overreaction: 10 } }, m240: { expected: 0.64, pricedIn: 0.26 } },
      { family: 'ALL', regime: 'calm', n: 60, m30: { expected: 0.7, pricedIn: 0.1 }, m240: {} }] };
  const html = reactionsHtml(p);
  assert.match(html, /Expectations vs reality/); assert.match(html, /overreaction/); assert.match(html, /US 2y note <b class="mono">-0\.30%<\/b> <span class="muted mono">vs -0\.10<\/span>/);
  assert.match(html, />live</); assert.match(html, />study</); assert.match(html, /-68000/); assert.match(html, /All families/); assert.match(html, /<b>calm<\/b> 60 releases/);
  assert.match(html, /not a forecast/);
  assert.equal(reactionsHtml({ ok: false }), '');
  // 2026-12-29: one row per release minute, and a decision judged on size only never reads "in line" beside a missed consensus
  const ms = Date.UTC(2026, 11, 17, 12), mk = [{ id: 'gbpusd', label: 'GBP/USD', m30: -0.29, usual30: 0.18, label30: 'in line', sizeOnly30: true }];
  const boe = reactionsHtml({ ok: true, recent: [{ source: 'study', ms, country: 'GB', family: 'BOE', event: 'BoE rate decision', surprise: { ok: false }, label30: 'in line', markets: mk },
    { source: 'live', ms: ms + 9e6, country: 'AU', event: 'Unemployment Rate', surprise: { ok: true, diffText: '-0.1pp' }, regime: { vix: 23.77, tone: 'normal', stress: 'watch' }, markets: [] }, { source: 'study', ms: ms + 9e6, country: 'AU', family: 'AUJOBS', event: 'Australia jobs report', surprise: { ok: true, diff: 0.13 }, label30: 'in line', markets: [] }],
    summary: [{ family: 'BOE', regime: 'all', n: 22, m30: { nDirectional: 0, nClear: 0, labels: {} }, m240: {} }] }, undefined, { printOf: () => ({ ok: true, diffText: '-0.25pp', actual: '4.00%', estimate: '4.25%' }) });
  // 2027-01-01: "inside the usual range" stood over moves 1.6 and 2 times the usual one; the label is now the multiple itself
  assert.match(boe, /GBP\/USD 1\.6 times its usual move/); assert.doesNotMatch(boe, /inside the usual range/); assert.match(boe, /-0\.25pp <span class="muted">\(4\.00% vs 4\.25%\)/); assert.match(boe, /Bank of England decisions/); assert.match(boe, /size only/); assert.match(boe, /world stress watch/);
  assert.equal((boe.match(/Australia jobs report|Unemployment Rate/g) ?? []).length, 1);
});

// ── what drives a card (the modal's explainer) ──
import { channels, cardDrivers } from './cardExplain.js';
test('cardDrivers: points on the market, its legs and risk appetite, signed onto the market; stale feeds named', () => {
  assert.deepEqual(channels('EURUSD').map(c => `${c.key}${c.sign > 0 ? '+' : '-'}`), ['EURUSD+', 'EUR+', 'USD-']);
  assert.deepEqual(channels('GOLD').map(c => c.key), ['GOLD', 'USD']);
  assert.deepEqual(channels('NQ').map(c => c.key), ['NQ', 'RISK']);
  const run = { date: '2026-11-04', packBuiltAt: '2026-11-04T06:42:00Z', finishedAt: '2026-11-04T07:13:00Z',
    head: { book: { instruments: { EURUSD: { rating: 'SHORT', conviction: 'low', levels: { open: 1.1 }, plan: { invalidation: 'Close above 1.1234' } } } } },
    dataQuality: { gaps: [{ id: 'credit-stress', skill: 'credit_funding', status: 'stale', ageH: 102.7 }, { id: 'world-rates', skill: 'rates_cb', status: 'stale', ageH: 1542 }] },
    analysts: {
      rates_cb: { ok: true, layer: 'currency', report: { confidence: 'high', points: [{ claim: 'Fed hawkish', evidence: 'fomc-latest', impact: { USD: 2 } }, { claim: 'ECB on hold', evidence: 'world-rates', impact: { EUR: 1 } }] } },
      credit_funding: { ok: true, layer: 'global', report: { points: [{ claim: 'Funding stress', evidence: 'credit-stress', impact: { RISK: -1 } }] } },
      cot_positioning: { ok: true, report: { points: [{ claim: 'EUR shorts crowded', evidence: 'cot-state', impact: { EUR: -1, GBP: 1 } }] } },
      failed: { ok: false },
    } };
  const x = cardDrivers(run, 'EURUSD');
  assert.equal(x.dir, -1); assert.deepEqual(x.analysts.map(a => a.id), ['rates_cb', 'cot_positioning'], 'RISK does not move an FX pair; failed analysts are skipped');
  const rc = x.analysts[0];
  assert.equal(rc.net, -1, 'USD +2 pushes EURUSD down 2, EUR +1 up 1'); assert.equal(rc.forN, 1); assert.equal(rc.againstN, 1);
  assert.deepEqual(rc.points.find(p => p.evidence === 'world-rates').staleFeeds, ['world-rates (stale, 1542h)']);
  assert.equal(x.forPush, 3); assert.equal(x.againstPush, 1);
  assert.deepEqual(x.data.gaps.map(g => g.id), ['world-rates'], 'only the gaps of the analysts that moved it');
  assert.equal(x.data.linesFor, '2026-11-04'); assert.equal(x.invalidation, 'Close above 1.1234');
  assert.equal(cardDrivers({}, 'EURUSD').analysts.length, 0);
});

// ── memory in prices (js/terminal/autocorrView.js) ──
import * as ACV from './autocorrView.js';
test('autocorrelation view: board, pair card, bars, always description not a signal', () => {
  const lag = (r, sig = false) => Array.from({ length: 10 }, (_, i) => ({ lag: i + 1, r: i ? 0.01 : r, se: 0.02, sig: !i && sig }));
  const row = (id, word, r1) => ({ id, ok: true, n: 3290, from: '2014-01-02', to: '2026-08-21', ret: lag(r1, word === 'reverts'), vol: lag(0.2), bandRetZ: 2.81, bandAbs: 0.049, volLags: 10,
    vr: { 5: { vr: 0.86, z: -1.9, p: 0.06 }, 20: { vr: 0.79, z: -1.4, p: 0.15 } }, halves: [{ acf1: -0.11 }, { acf1: -0.09 }], recent: { acf1: 0.12 }, reading: { word, line: `${id} line <x>` } });
  const d = { ok: true, label: 'Description, not a signal.', summary: { markets: 2, trends: 0, reverts: 1, unstable: 0, noMemory: 1 }, rows: [row('NQ', 'reverts', -0.097), row('EURUSD', 'no memory', 0.001), { id: 'BAD', ok: false, reading: { word: 'no data', line: 'short' } }], errors: { US30: 'HTTP 500' } };
  const b = ACV.boardHtml(d);
  assert.match(b, /Memory in prices/); assert.match(b, /data-pair="NQ"/); assert.doesNotMatch(b, /data-pair="BAD"/); assert.match(b, /not a signal/); assert.match(b, /Not loaded: US30/);
  assert.match(b, /NQ line &lt;x&gt;/); assert.match(b, /1 revert/);
  assert.match(b, /<details class="card scroll"><summary[^>]*><b>\d+<\/b> markets/, 'folded by default behind its one-line result (review 2026-11-27)'); assert.doesNotMatch(b, /<details[^>]* open/);
  assert.match(ACV.lagBars(d.rows[0], 'ret'), /var\(--gold\)/, 'a lag clearing its band is gold');
  assert.equal((ACV.lagBars(d.rows[0], 'vol').match(/<rect/g) ?? []).length, 10);
  assert.match(ACV.pairCard(d, 'nq'), /reverts/); assert.match(ACV.pairCard(d, 'nq'), /quick test/);
  assert.match(ACV.pairCard(d, 'GBPUSD'), /not on the autocorrelation board/);
  assert.match(ACV.boardHtml({ ok: false, error: 'boom' }), /boom/); assert.equal(ACV.boardHtml(null), ''); assert.equal(ACV.pairCard(null, 'NQ'), '');
});

// ── who leads whom (js/terminal/leadLagView.js) ──
import * as LLV from './leadLagView.js';
// 2026-12-29: a failed pair reads "did not pass", never "near miss" (review B03-097)
test('lead-lag view: leads, near misses, grid, pair card; same day is not a lead', () => {
  const x = (lead, follow, o = {}) => ({ lead, follow, k: 1, r: 0.06, z: 4, p: 0.001, n: 3000, sameDay: 0.5, halves: [0.05, 0.07], lags: [0.06, 0, 0, 0, 0], survivedBH: true, halvesAgree: true, isLead: true, ...o });
  const L = x('AUDUSD', 'NZDUSD'), N = x('GOLD', 'EURUSD', { r: -0.03, p: 0.4, survivedBH: false, isLead: false, halves: [0.01, -0.05] });
  const d = { ok: true, ids: ['AUDUSD', 'NZDUSD', 'GOLD', 'EURUSD'], labels: {}, tested: 12, lags: 5, from: '2014-07-10', to: '2026-08-21', leads: [L], near: [N], leadKeys: ['AUDUSD>NZDUSD'],
    matrix: { AUDUSD: { NZDUSD: 0.06, GOLD: 0, EURUSD: 0.01 }, NZDUSD: { AUDUSD: 0.01 }, GOLD: { EURUSD: -0.03 }, EURUSD: {} }, byMarket: { NZDUSD: { ledBy: [L], leads: [] } }, label: 'Description, not a signal.', errors: {} };
  const g = LLV.gridHtml(d);
  assert.match(g, /Who leads whom/); assert.match(g, /1 lead<\/b>/); assert.match(g, /data-pair="NZDUSD"/); assert.match(g, /did not pass/); assert.doesNotMatch(g, /near miss/i); assert.match(g, /not a lead/); assert.match(g, /not a signal/);
  assert.match(LLV.heatGrid(d), /outline:2px solid var\(--gold\)/); assert.equal((LLV.heatGrid(d).match(/<tr>/g) ?? []).length, 5);
  assert.match(LLV.pairCard(d, 'nzdusd'), /AUDUSD today → NZDUSD 1 day later/); assert.match(LLV.pairCard(d, 'USDJPY'), /not on the lead-lag grid/);
  assert.match(LLV.gridHtml({ ...d, leads: [], leadKeys: [] }), /No market reliably leads another/);
  assert.equal(LLV.gridHtml(null), ''); assert.match(LLV.gridHtml({ ok: false, error: 'x' }), /x/);
});

// ── the Options tab (js/terminal/optionsView.js) ──
import './loadFail.js';
import * as OPV from './optionsView.js';
test('options view: gauges read against own history, lines carry evidence words, dealers, VIX, path, pair card', () => {
  const hist = { markets: { 'EUR/USD': Array.from({ length: 60 }, (_, i) => ({ date: `2026-08-${String(i % 28 + 1).padStart(2, '0')}`, pc: 1 + i / 100, calls: 1000 + i, puts: 1500 + 2 * i })) },
    vix: { vix: Array.from({ length: 30 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, value: 15 + i / 3 })), vix3m: Array.from({ length: 30 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, value: 20 })) } };
  const st = OPV.pcStats(hist.markets['EUR/USD']); assert.equal(st.pct, 100); assert.equal(OPV.pcRead(st).word, 'puts much heavier than usual');
  assert.equal(OPV.pcRead(OPV.pcStats([{ pc: 1 }])).word, 'short history');
  // review 2026-11-27: the card printed today's ratio beside the reading of an older row; the reading is now of the number printed
  assert.equal(OPV.pcRead(OPV.pcStats(hist.markets['EUR/USD'], 1.0)).word, 'calls much heavier than usual');
  assert.equal(OPV.pcStats(hist.markets['EUR/USD'], 1.0).pct, 0); assert.equal(OPV.pcStats(hist.markets['EUR/USD'], 9).pct, 100);
  const oi = { ok: true, pairs: [{ pair: 'EUR/USD', spot: 1.1234, pcRatio: 1.59, gamma: { state: 'short', price: 1.1234, switchPrice: 1.13, bookOI: { calls: 40000, puts: 60000, expiries: 9 }, bookDay: '2026-11-04', capturedAt: 1793861100000, priceAt: 1793870000000 }, totalCallOI: 1061, totalPutOI: 36010, dte: 2, callWall: 1.1258, putWall: 1.1233, maxPain: 1.1383,
    levels: [{ price: 1.1383, type: 'max_pain', distPips: 149 }, { price: 1.1258, type: 'call_wall', tier: 'moderate', distPips: 24, touchPct: 41 }, { price: 1.1183, type: 'put_wall', distPips: -51, touchPct: 8 }] }] };
  const pos = OPV.positioningHtml(oi, hist);
  assert.match(pos, /data-pair="EURUSD"/); assert.match(pos, /more puts than calls are open in <b>1<\/b> of 1 markets/); assert.match(pos, /UNTESTED/); assert.match(pos, /no natural 50\/50/);
  assert.match(pos, />1\.50 </, 'the whole book, not the main expiry'); assert.match(pos, /60,000 puts · 40,000 calls, 9 expiries/); assert.match(pos, /CME settlement 4 Nov/); assert.match(pos, /main expiry, 2d: 36,010 puts · 1,061 calls/); assert.match(pos, /history: 0 of 20/);
  assert.doesNotMatch(pos, /heavier|lean to|speculation|class="(up|dn)"/, 'no direction implied');
  const thinB = OPV.gaugeCard({ pair: 'GBP/USD', pcRatio: 33.9, gamma: { bookOI: { calls: 400, puts: 36000, expiries: 2 } } }, []); assert.match(thinB, /too few for a ratio/); assert.doesNotMatch(thinB, /90\.00/);
  const grown = OPV.gaugeCard(oi.pairs[0], Array.from({ length: 25 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, pc: 9, bookCalls: 40000 + i, bookPuts: 40000 }))); assert.match(grown, /higher than 100% of the last 25 settlements/);
  assert.match(OPV.gaugeSvg(1), /<line x1="75"/, 'needle drawn'); assert.doesNotMatch(OPV.gaugeSvg(null), /stroke-width="3"/, "no needle without data");
  const lad = OPV.ladderHtml(oi.pairs[0]);
  assert.match(lad, /Price now/); assert.match(lad, /Max pain/); assert.match(lad, /41%/); assert.match(lad, /NULL/);
  assert.ok(lad.indexOf('Call wall') < lad.indexOf('Price now') && lad.indexOf('Put wall') > lad.indexOf('Price now'), 'above the price, then below');
  const dl = OPV.dealersHtml({ data: { markets: { NAS100_USD: { key: 'NAS100_USD', gamma: { state: 'short', price: 28470, switchPrice: 29222, hedge1pct: { up: 9797, down: -13481 } } } } } });
  assert.match(dl, /dealers short gamma/); assert.match(dl, /data-pair="NQ"/); assert.match(dl, /sell 13,481/); assert.match(dl, /TOO FEW DATA/); assert.match(lad, /dealers estimated short gamma at 1\.1234/);
  const vx = OPV.vixHtml(hist); assert.match(vx, /VIX 3-month/); assert.match(vx, /backwardation: fear is NOW/);
  const sm = { ok: true, instruments: ['GOLD', 'NQ'], series: Array.from({ length: 70 }, (_, i) => [new Date(Date.UTC(2026, 7, 1) + i * 864e5).toISOString().slice(0, 10), 4000 + i]), livePrice: { price: 4070 },
    expiries: [{ expiry: '2026-11-24', date: '2026-11-24', dte: 21, zones: [{ px: 4200, oi: 12000, call: 9000, put: 3000 }, { px: 3900, oi: 6000, call: 100, put: 5900 }] }],
    paths: [{ name: 'Bounce first', prob: 0.45, points: [{ date: '2026-10-09', px: 4069 }, { date: '2026-11-19', px: 4275 }] }], pull: { summary: 'leans up' } };
  sm.state = { date: '2026-10-08', close: 4069, sigmaDailyPct: 1.5 }; sm.expiries.push({ expiry: '2026-12-29', dte: 56, totalOI: 3000, zones: [{ px: 3950, oi: 3000, call: 100, put: 2900 }] }); sm.expiries[0].totalOI = 18000;
  const walk = OPV.expiryMarks(sm.expiries, { close: 4070, anchor: 'strike', includeThin: true, vol: OPV.walkVol(sm), date: '2026-10-08' });
  assert.equal(walk.points.length, 2); assert.equal(walk.points[0].px, 4200); assert.ok(Math.abs(walk.points[1].movePct - (3950 / 4070 - 1) * 100) < 1e-9, 'measured from today\'s price, not from the expiry before');
  const ph = OPV.pathHtml(sm, 'GOLD', { walk, anchor: 'strike' });
  assert.doesNotMatch(ph, /opt-walk-spark|The walk:|▲|▼/, 'the marks are not joined into a route'); assert.match(ph, /2 expiries: the strongest strike is above price in 1 \(18,000 contracts open\) and below it in 1 \(3,000\)/); assert.match(ph, /Close of 8 Oct/); assert.match(ph, />21d</); assert.match(ph, />56d</); assert.match(ph, /24 Nov/);
  assert.match(ph, /strongest strike/); assert.match(ph, /NULL/); assert.match(ph, /<option value="GOLD" selected>Gold</); assert.match(ph, /The path · Gold</);   /* 2026-12-28: the path card names the market in words, not by its id ("The path · SPX500") */ assert.match(ph, />4,200</); assert.match(ph, />3,950</);
  assert.match(OPV.pathHtml(sm, 'GOLD', { walk, anchor: 'gammaCentre' }), /UNDERPOWERED/);
  // sources (owner 2026-11-06): a selector for gold, every row and dot labelled, the as-of lines and the honesty line
  assert.match(ph, /id="opt-path-src"/); assert.match(ph, /GLD \(Cboe\)/); assert.match(ph, /opt-walk-src[^>]*>CME</);
  assert.match(ph, /More expiries fill the picture; they do not make it a signal\./);
  assert.doesNotMatch(ph, /data-wopt="volOv"/, 'no volume overlay on the CME source');
  assert.doesNotMatch(OPV.pathHtml({ ...sm, instruments: ['EURUSD'] }, 'EURUSD', { walk, anchor: 'strike' }), /opt-path-src/, 'FX has no Cboe book');
  const smc = { ...sm, expiries: sm.expiries.map((e, i) => ({ ...e, source: i ? 'cme' : 'cboe', sourceLabel: i ? 'CME' : 'GLD', volCentre: { px: 4150, volume: 900 } })),
    pathSource: { selected: 'combined', cboe: { label: 'GLD', ratio: 10.92, xauSpot: 4073, spot: 373, ozPerContract: 9.16, xauAt: 'OANDA at the quote time' },
      asOf: [{ label: 'CME', oi: 'OI as of 2026-11-06 (nightly CME capture)' }, { label: 'GLD', oi: 'OI as of 2026-11-05 (prior day, OCC)', greeks: 'greeks as of 19:04 UTC (15-min delayed)' }] } };
  const wc = OPV.zoneWalk(smc.expiries, OPV.walkOptsFor(smc, 'strike', { ...OPV.WALK_OPTS_DEFAULT, volOv: true }));
  const pc = OPV.pathHtml(smc, 'GOLD', { walk: wc, anchor: 'strike', o: { ...OPV.WALK_OPTS_DEFAULT, volOv: true } });
  assert.match(pc, /<option value="combined" selected>/); assert.match(pc, /OI as of 2026-11-05 \(prior day, OCC\)/); assert.match(pc, /greeks as of 19:04 UTC \(15-min delayed\)/);
  assert.match(pc, /src-cboe/, 'Cboe dot drawn as a diamond'); assert.match(pc, /opt-walk-src[^>]*>GLD</); assert.match(pc, /data-wopt="volOv" checked/);
  assert.match(pc, /opt-walk-vol/); assert.match(pc, /descriptive, untested/); assert.match(pc, /strikes × 10\.920/);
  assert.equal(OPV.walkOptsFor(sm, 'strike').maxDte, 200, 'the path reads out to the 200-day horizon');
  assert.match(OPV.pairCard('EURUSD', { oi, hist }), /puts per call/); assert.match(OPV.pairCard('NZDUSD', { oi, hist }), /No listed options book/);
  assert.equal(OPV.idOf('XAU/USD'), 'GOLD'); assert.equal(OPV.idOf('SPX500_USD'), 'SPX500');
  // one state, positional words, the evidence beside it; a failed read says so
  const core = { data: { markets: { 'EUR/USD': { key: 'EUR/USD', gamma: oi.pairs[0].gamma } } } }, pcEur = OPV.pairCard('EURUSD', { oi, hist, core });
  assert.match(pcEur, /Dealers estimated short gamma at 1\.1234/); assert.match(pcEur, /NO EFFECT FOUND/); assert.doesNotMatch(pcEur, /calms|speeds/);
  assert.match(OPV.pairCard('EURUSD', { oi: { ok: false, error: 'HTTP 500' }, hist, core: null }), /could not load/);
});

// ── news (js/terminal/newsView.js) ──
const NOW = Date.UTC(2026, 10, 5, 13, 0);
const NEWS = [
  { id: 'a', title: 'BoE hikes to 4% <b>', link: 'https://www.fxstreet.com/news/boe', ms: NOW - 30 * 60e3, source: 'FXStreet', sources: ['FXStreet', 'Reuters'], touches: ['GBP'], topic: 'central bank', tier: 2,
    read: { tier: 1, impact: { GBP: 2 }, why: 'GBP strength' }, pairs: [{ inst: 'GBPUSD', dir: 2, card: 'SHORT', stance: 'against' }, { inst: 'GBPAUD', dir: 2, card: 'LONG', stance: 'supports' }, { inst: 'EURGBP', dir: -2, card: null, stance: null }],
    react: { m5: { label: 'with', units: 0.9, n: 3 }, m30: { label: 'against', units: -0.7, n: 3 } } },
  { id: 'b', title: 'Gold miners rally', link: 'javascript:alert(1)', ms: NOW - 2 * 3600e3, source: 'Yahoo', touches: ['GOLD'], topic: 'other', tier: 3 },
  { id: 'c', title: 'US payrolls beat', link: 'https://example.com/nfp?a=1&b=2', ms: NOW - 8 * 3600e3, source: 'ForexLive', touches: ['USD'], tier: 1, read: { tier: 1, impact: { USD: 1, EQUITIES: -1 } } },
  { id: 'd', title: 'Oil slips on supply', link: 'https://e.com/oil', ms: NOW - 26 * 3600e3, source: 'MarketWatch', touches: ['OIL'], tier: 2, read: { tier: 2, impact: { OIL: -1 } } },
  { id: 'a', title: 'duplicate of a', ms: NOW - 31 * 60e3, tier: 1 },
];

test('newsView.filterNews: tier, keys, book, search; newest first, de-duplicated', () => {
  assert.deepEqual(NV.filterNews(NEWS).map(h => h.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(NV.filterNews(NEWS, { tier: 1 }).map(h => h.id), ['a', 'c'], 'the read tier wins over the feed tier');
  assert.deepEqual(NV.filterNews(NEWS, { tier: 2 }).map(h => h.id), ['a', 'c', 'd']);
  assert.deepEqual(NV.filterNews(NEWS, { keys: ['USD'] }).map(h => h.id), ['c']);
  assert.deepEqual(NV.filterNews(NEWS, { keys: ['EQUITIES'] }).map(h => h.id), ['c'], 'an impact key counts like a touch');
  assert.deepEqual(NV.filterNews(NEWS, { keys: ['GOLD', 'OIL'] }).map(h => h.id), ['b', 'd']);
  assert.deepEqual(NV.filterNews(NEWS, { onlyBook: true }).map(h => h.id), ['a']);
  assert.deepEqual(NV.filterNews(NEWS, { q: 'reuters boe' }).map(h => h.id), ['a'], 'every word, across title and sources');
  assert.deepEqual(NV.filterNews(NEWS, { q: 'GBP strength' }).map(h => h.id), ['a'], 'the read is searched too');
  assert.deepEqual(NV.filterNews([], {}), []); assert.deepEqual(NV.filterNews(null), []);
});

test('newsView.topStories: tier 1 in the last 24 hours (a quiet wire ran 6 h with none, review 2026-11-27)', () => {
  assert.deepEqual(NV.topStories(NEWS, NOW).map(h => h.id), ['a', 'c']);
  assert.deepEqual(NV.topStories(NEWS, NOW, { hours: 6 }).map(h => h.id), ['a']);
  assert.match(NV.topStripHtml([], NOW), /No tier-1 headlines in the last 24 hours/);
  assert.match(NV.topStripHtml(NEWS, NOW), /tier 1, last 24 h/);
});

// review 2026-11-27: the wire fanned an INR story to the dollar, scored previews, and the book note contradicted its arrows
test('newsView.tidyHeadline: the read cut to the currencies the title names, the book + 3 markets, no verdict on a preview', () => {
  const inr = NV.tidyHeadline({ id: 'i', title: 'India swaps price in outsized RBI rate hike - Reuters', ms: NOW, tier: 2, read: { tier: 2, impact: { USD: -1 } }, pairs: [{ inst: 'EURUSD', dir: 1, card: 'SHORT', stance: 'against' }, { inst: 'USDJPY', dir: -1, card: 'LONG', stance: 'against' }] });
  assert.deepEqual(inr.read.impact, {}); assert.deepEqual(inr.pairs, [], 'a rupee story is not a dollar move'); assert.deepEqual(inr.read.dropped, ['USD']);
  // 2026-12-29: reworded in plain words (issue C10-059, 'USD READ DROPPED' read like a log line)
  // 2026-12-30: this pinned the chip "no arrow for USD: the headline does not mention it". The owner took the arrows off the News tab (right 35% of the time, the
  // same as chance), so no arrow chip and no "no arrow for" chip is drawn; the read is still cut the same way (the asserts above).
  assert.equal(NV.NEWS_ARROWS, false); assert.doesNotMatch(NV.rowHtml(inr, { now: NOW }), /no arrow for|[\u2191\u2193]/);
  const cad = NV.tidyHeadline({ id: 'k', title: 'Canadian Dollar draws support from BoC rate hike bets', ms: NOW, tier: 2, read: { tier: 2, impact: { CAD: 1, USD: -1 } }, pairs: [{ inst: 'USDCAD', dir: -2, card: 'LONG', stance: 'against' }, { inst: 'EURUSD', dir: 1, card: 'SHORT', stance: 'against' }] });
  assert.deepEqual(cad.read.impact, { CAD: 1 });
  assert.deepEqual(cad.pairs.map(p => [p.inst, p.dir, p.stance]).slice(0, 1), [['USDCAD', -1, 'against']]);
  assert.ok(!cad.pairs.some(p => p.inst === 'EURUSD'), 'the USD fan-out is gone');
  assert.equal(cad.pairs.filter(p => !p.card).length, 3, 'markets without a card: at most 3');
  const risk = NV.tidyHeadline({ title: 'Stocks slide as risk-off grips markets', ms: NOW, read: { impact: { JPY: 1, EQUITIES: -1 } } });
  assert.deepEqual(risk.read.impact, { JPY: 1, EQUITIES: -1 }, 'a title naming no currency keeps its read');
  const pre = NV.tidyHeadline({ title: 'EUR/USD Weekly Forecast: Eurozone inflation and US jobs to set tone', ms: NOW, read: { impact: { EUR: 1 } }, react: { m5: { label: 'with', units: 1 } } });
  assert.equal(pre.preview, true); assert.equal(pre.react, null);
  // 2026-12-30: no "moved with / against the read" mark on the News tab; the reaction chips are still built when asked for (the record window's scoring is unchanged)
  assert.match(NV.reactionHtml(pre, { arrows: true }), /preview: no reaction scored/); assert.equal(NV.reactionHtml(pre), '');
  assert.equal(NV.tidyHeadline({ title: 'Euro: Scope for short-term rebound as ECB stays cautious – MUFG', ms: NOW }).preview, true, 'a bank-research note');
  assert.equal(NV.tidyHeadline({ title: 'ECB holds rates at 2.5%', ms: NOW }).preview, false);
  const many = { pairs: Array.from({ length: 9 }, (_, i) => ({ inst: `P${i}`, dir: 1 })) };
  assert.match(NV.marketChips(many), /\+3 more markets/);
});

test('newsView.dedupeNews: near-identical stories from one source within 4 h fold into the newest', () => {
  const xs = NV.dedupeNews([
    { id: 1, title: 'Japanese Yen softens after soft Tokyo core CPI inflation data', ms: NOW, source: 'FXStreet' },
    { id: 2, title: 'Japanese Yen softens after soft Tokyo core CPI inflation figures', ms: NOW - 3600e3, source: 'FXStreet' },
    { id: 3, title: 'Japanese Yen softens after soft Tokyo core CPI inflation figures', ms: NOW - 3600e3, source: 'Reuters' },
    { id: 4, title: 'Japanese Yen softens after soft Tokyo core CPI inflation data', ms: NOW - 6 * 3600e3, source: 'FXStreet' },
  ]);
  assert.deepEqual(xs.map(h => h.id), [1, 3, 4]); assert.equal(xs[0].similar.length, 1);
  assert.match(NV.rowHtml(xs[0], { now: NOW }), /1 near-identical story folded in/);
});

test('newsView.printFor: the calendar print a headline is about, with actual against consensus', () => {
  const P = [
    { ms: NOW - 9 * 3600e3, country: 'Japan', event: 'Tokyo Core CPI', actual: 2.9, consensus: 3, raw: { actual: '2.9%', consensus: '3.0%' }, released: true },
    { ms: NOW - 9 * 3600e3, country: 'Japan', event: 'CPI Tokyo Ex Food & Energy', actual: 2.3, consensus: null, raw: { actual: '2.3%', consensus: ' ' }, released: true },
    { ms: NOW - 9 * 3600e3, country: 'Spain', event: 'Spanish CPI', actual: 4.1, consensus: 4.7, raw: { actual: '4.1%', consensus: '4.7%' }, released: true },
  ];
  const hot = { title: 'Japanese Yen nears weekly lows despite hot Tokyo inflation figures', ms: NOW };
  assert.equal(NV.printFor(hot, P).event, 'Tokyo Core CPI', 'the row with a consensus');
  assert.match(NV.printChip(NV.printFor(hot, P)), /print: Tokyo Core CPI 2\.9% vs 3\.0% expected · below expected/);
  assert.equal(NV.printFor({ title: 'Euro slips after German CPI', ms: NOW }, P), null, 'a place word must match: Spanish is not German');
  assert.equal(NV.printFor({ title: 'Yen slides on BoJ talk', ms: NOW }, P), null, 'no release kind named');
  assert.equal(NV.printFor({ ...hot, ms: NOW - 20 * 3600e3 }, P), null, 'a headline before the print');
  assert.equal(NV.printFor({ title: 'USD/JPY Weekly Forecast: Tokyo CPI in focus', ms: NOW }, P), null, 'a preview is about a print to come');
  assert.match(NV.rowHtml({ ...hot, read: { why: 'Hot Tokyo inflation fails to lift yen; soft CPI read.' } }, { now: NOW, printed: P }), /read contradicts itself/);
});

test('newsView.bookNoteHtml: the book line comes from the arrows and the cards; the model note only when it agrees', () => {
  const pairs = [{ inst: 'USDJPY', dir: 1, card: 'LONG', stance: 'supports' }, { inst: 'GBPJPY', dir: 1, card: 'SHORT', stance: 'against' }, { inst: 'EURJPY', dir: 1, card: null, stance: null }];
  const b = note => NV.bookNoteHtml({ pairs, read: { book: note } });
  assert.match(b(''), /The book: supports USDJPY long; against GBPJPY short/);
  assert.doesNotMatch(b('Against the USDJPY long'), /Against the USDJPY/, 'contradicts the arrows: dropped');
  assert.match(b('Supports the USDJPY long'), /Supports the USDJPY long/);
  assert.match(b('Supports USDJPY long; against the GBP/JPY short'), /· Supports USDJPY/);
  assert.doesNotMatch(b('Supports USDJPY long and JPY-cross shorts'), /JPY-cross/, 'a group claim cannot be checked');
  assert.doesNotMatch(b('supports the USD short side'), /USD short side/, 'names no market with a card');
  assert.doesNotMatch(b('Hot Tokyo inflation supports USDJPY long on a soft CPI read'), /Hot Tokyo/);
  assert.equal(NV.bookNoteHtml({ pairs: [{ inst: 'EURJPY', dir: 1 }], read: { book: 'x' } }), '');
});

test('newsView.marketNews: pairs[] first, else base/quote from the read; indices, gold and oil by asset key', () => {
  const g = NV.marketNews(NEWS, 'GBPUSD');
  assert.deepEqual(g.map(x => [x.h.id, x.dir, x.stance]), [['a', 2, 'against'], ['c', -1, null]], 'a USD headline bears on GBPUSD through its quote');
  const eu = NV.marketNews(NEWS, 'EURUSD', { rating: 'LONG' });
  assert.deepEqual(eu.map(x => [x.h.id, x.dir, x.stance]), [['c', -1, 'against']], 'USD up = EURUSD down, against a long card');
  assert.deepEqual(NV.marketNews(NEWS, 'NQ', { rating: 'SHORT' }).map(x => [x.h.id, x.dir, x.stance]), [['c', -1, 'supports']]);
  assert.deepEqual(NV.marketNews(NEWS, 'WTI').map(x => x.h.id), ['d']);
  assert.deepEqual(NV.marketNews(NEWS, 'GOLD').map(x => x.h.id), [], 'tier-3 gold chatter is left out of the card');
  assert.deepEqual(NV.marketNews(NEWS, 'GOLD', { tier: 3 }).map(x => [x.h.id, x.dir]), [['b', 0]]);
  assert.equal(NV.marketNews(NEWS, 'GBPJPY', { n: 5 }).length, 1);
  // a pair's card keeps only headlines that name one of its own keys: the read's fan-out of a CAD story to every USD pair stays off (review 2026-11-27)
  const cad = [{ id: 'k', title: 'Canadian Dollar draws support from BoC rate hike bets', ms: NOW, tier: 2, touches: ['CAD', 'USD'], read: { tier: 2, impact: { CAD: 1, USD: -1 } } }];
  assert.deepEqual(NV.marketNews(cad, 'USDCAD').map(x => x.h.id), ['k']);
  assert.deepEqual(NV.marketNews(cad, 'USDCHF').map(x => x.h.id), [], 'a CAD story is not USDCHF news');
  assert.deepEqual(NV.newsKeysFor('EURUSD'), ['EUR', 'USD']); assert.deepEqual(NV.newsKeysFor('SPX500'), ['EQUITIES']); assert.deepEqual(NV.newsKeysFor('COPPER'), []);
});

test('newsView HTML: escaped, links only http(s) with target=_blank rel=noopener, arrows, stances, reaction', () => {
  const html = NV.listHtml(NV.filterNews(NEWS), { now: NOW });
  assert.match(html, /BoE hikes to 4% &lt;b&gt;/); assert.doesNotMatch(html, /4% <b>/);
  assert.doesNotMatch(html, /javascript:/i, 'a non-http link is never rendered');
  assert.match(html, /href="https:\/\/example\.com\/nfp\?a=1&amp;b=2" target="_blank" rel="noopener"/);
  const links = html.match(/<a [^>]*>/g); assert.ok(links.length >= 3); for (const a of links) assert.match(a, /target="_blank" rel="noopener"/);
  // 2026-12-30 (owner, 29 and 30 Dec): this pinned "GBP ↑↑", "GBPUSD ↑↑ against your card" and "5m: moved with the read". Headlines carry no arrow and no
  // moved-with mark now: the currencies they name stay as plain chips, and each market is a link to its Pair page.
  assert.match(html, />GBP<\/span>/); assert.match(html, />USD<\/span>/); assert.match(html, />Equities<\/span>/); assert.doesNotMatch(html, /[\u2191\u2193]/);
  assert.match(html, /data-nt-pair="GBPUSD"/); assert.match(html, /data-nt-pair="GBPAUD"/); assert.doesNotMatch(html, /your card|moved with the read|moved against the read/);
  assert.match(NV.reactionHtml(NEWS[0], { arrows: true }), /5m: moved with the read/);
  assert.match(html, />12:30</, 'London time'); assert.match(html, />Wed 11:00</, 'an earlier day carries its weekday');
  assert.match(html, /FXStreet, Reuters/);
  assert.match(NV.listHtml([], {}), /No headlines match/);
  assert.equal(NV.safeHref(' https://a.b/c '), 'https://a.b/c'); assert.equal(NV.safeHref('data:text/html,x'), null); assert.equal(NV.safeHref('//evil.com'), null); assert.equal(NV.safeHref('https://a.b/"onmouseover=x'), null);
});

test('newsView.pairCard / latestLine / filtersHtml', () => {
  const c = NV.pairCard(NEWS, 'GBPUSD', { rating: 'SHORT', now: NOW, name: 'GBP/USD' });
  // 2026-12-30 (owner, 29 and 30 Dec: no arrows on headlines): this card pinned "GBPUSD ↑↑" and "against your card"; it now keeps the headline and the currencies it names
  assert.match(c, /Latest news for GBP\/USD/); assert.doesNotMatch(c, /[↑↓▲▼]/); assert.doesNotMatch(c, /your card/); assert.match(c, /<span class="chip"[^>]*>GBP<\/span>/); assert.match(c, /No direction is shown/); assert.match(c, /data-news-more="GBPUSD"/);
  assert.match(c, /href="https:\/\/www\.fxstreet\.com\/news\/boe" target="_blank" rel="noopener"/);
  assert.match(NV.pairCard(NEWS, 'COPPER', { now: NOW }), /no read key/);
  assert.match(NV.pairCard([], 'EURUSD', { now: NOW }), /No tier-1\/2 headlines/);
  // 2026-12-30 (owner, 29 and 30 Dec: no arrows on headlines): the Assets card's line pinned "headline implies: GBP ↑↑ → GBPAUD ↑↑", "supports / against your card",
  // "card is flat" and "price has gone the other way today". It now says which of the market's currencies the newest headline names, then the (escaped) title.
  const ll = NV.latestLine(NEWS, 'GBPAUD', 'LONG');
  assert.match(ll, /latest headline[^<]*, names GBP:<\/span>/); assert.doesNotMatch(ll, /[↑↓▲▼]|your card|implies/);
  assert.match(ll, /<div class="nt-latest-h">BoE hikes to 4% &lt;b&gt;<\/div>/);
  assert.equal(NV.latestLine(NEWS, 'GBPAUD', 'SHORT'), ll); assert.equal(NV.latestLine(NEWS, 'GBPAUD', 'FLAT'), ll);
  assert.equal(NV.latestLine(NEWS, 'COPPER'), '');
  // with no arrow there is nothing for price to have gone against
  assert.doesNotMatch(NV.latestLine(NEWS, 'GBPAUD', 'FLAT', -0.8), /other way/);
  const f = NV.filtersHtml({ tier: 1, keys: ['EUR', 'USD'], market: 'EURUSD', onlyBook: true, q: '"x"' });
  assert.match(f, /data-nt-tier="1" aria-pressed="true"/); assert.match(f, /data-nt-key="EUR" aria-pressed="true"/); assert.match(f, /data-nt-key="GBP" aria-pressed="false"/);
  assert.match(f, /data-nt-book checked/); assert.match(f, /value="&quot;x&quot;"/); assert.match(f, /EURUSD/);
  for (const k of ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'EQUITIES', 'GOLD', 'OIL']) assert.match(f, new RegExp(`data-nt-key="${k}"`));
});

// ── Options tab review (27 Nov 2026): expired books, merged rows, ITM walls, units, repeats and rolls, dealers, VIX ──
test('option lines: today\'s expired book dropped, lines at one price merged, ITM walls named, dollars for gold', () => {
  const row = { pair: 'XAU/USD', spot: 3652.3, savedAt: '27/11/2026, 06:45:31', levels: [
    { price: 3873.5, type: 'call_wall', tier: 'strong', dte: 61, distPips: 2212 }, { price: 3873.5, type: 'oi_cluster', dte: 61, distPips: 2212 },
    { price: 3573.5, type: 'call_wall', tier: 'strong', dte: 61, distPips: -788 }, { price: 3573.5, type: 'put_wall', dte: 61, distPips: -788 },
    { price: 3673.5, type: 'call_wall', tier: 'strong', dte: 1, distPips: 212, touchPct: 52 }] };
  const legs = [{ dte: 1, code: 'OG4X6', oi: 16000 }, { dte: 61, code: 'OGG7', oi: 154000 }];
  const before = OPV.lineRows(row, { now: Date.parse('2026-11-27T12:00:00Z'), legs }), after = OPV.lineRows(row, { now: Date.parse('2026-11-27T19:00:00Z'), legs });
  assert.equal(before.rows.length, 3); assert.equal(after.rows.length, 2, 'the 27 Nov weekly is gone after 12:30 Chicago'); assert.equal(after.gone, 1);
  const g = after.rows.find(x => x.price === 3573.5);
  assert.deepEqual(g.items.map(i => i.label), ['Call OI below price', 'Put wall']); assert.equal(g.items[0].dte, 60);
  const html = OPV.ladderHtml(row, { now: Date.parse('2026-11-27T19:00:00Z'), legs });
  // 2026-12-30: the note stands all the next night too, so it says "has stopped trading" where it said "stopped trading today"
  assert.match(html, /\$ away/); assert.match(html, /\+\$221\.20/); assert.match(html, /\(ITM\)/); assert.match(html, /27 Nov\) has stopped trading/);
  assert.equal(OPV.distUnit('SPX500_USD'), 'pts'); assert.equal(OPV.distUnit('EUR/USD'), 'pips');
});
test('calls against puts: a repeated (unsettled) day is dropped, a roll is flagged, the front is the nearest real book', () => {
  const h = Array.from({ length: 30 }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, pc: 0.3 + i / 1000, calls: 300000 + i, puts: 100000 }));
  h.push({ date: '2026-11-25', pc: 0.56, calls: 96000, puts: 54000 }, { date: '2026-11-26', pc: 0.5614, calls: 99858, puts: 56063 }, { date: '2026-11-27', pc: 0.5614, calls: 99858, puts: 56063 });
  const st = OPV.pcStats(h);
  assert.equal(st.n, 32, 'the repeat is not a reading'); assert.equal(st.repeat, true); assert.equal(st.roll?.date, '2026-11-25');
  assert.equal(OPV.pcRead(st).word, 'after the roll: not comparable yet');
  const card = OPV.gaugeCard({ pair: 'XAU/USD', pcRatio: 0.56 }, h, { front: { dte: 31, code: 'OGF7' } });
  assert.match(card, /nearest expiry with a tenth of the book: 31d/); assert.match(card, /whole book not read/); assert.doesNotMatch(card, /0\.56/);
  const f = OPV.frontOf([{ dte: 1, code: 'OG4X6', oi: 16000 }, { dte: 8, code: 'OG1Z6', oi: 7500 }, { dte: 32, code: 'OGF7', oi: 150000 }, { dte: 61, code: 'OGG7', oi: 154000 }],
    { now: Date.parse('2026-11-27T19:00:00Z'), pair: 'XAU/USD', capture: '2026-11-27' });
  assert.equal(f.code, 'OGF7'); assert.equal(f.dte, 31);
});
test('dealer gamma: every core market shown once, the unread ones with why, the tested statement on the S&P only', () => {
  const g = (state, extra = {}) => ({ state, price: 100, switchPrice: 99, bookDay: '2026-11-26', capturedAt: Date.parse('2026-11-27T06:45:00Z'), priceAt: Date.parse('2026-11-27T19:40:00Z'), hedge1pct: { up: -10, down: 8 }, ...extra });
  const core = { data: { markets: { SPX500_USD: { key: 'SPX500_USD', gamma: g('long') }, NAS100_USD: { key: 'NAS100_USD', gamma: g('short', { changedSinceCapture: true, atCapture: 'long' }) }, US30_USD: { key: 'US30_USD', gamma: { state: null, why: 'the captured book has fewer than two expiries' } } } } };
  const html = OPV.dealersHtml(core);
  assert.equal((html.match(/data-gamma="(long|short)"/g) ?? []).length, 2); assert.equal((html.match(/wider high-to-low range/g) ?? []).length, 1);
  assert.match(html, /No gamma read: the captured book has fewer than two expiries/); assert.match(html, /It read long gamma at the capture price/); assert.match(html, /captured 27 Nov 06:45; price read 27 Nov 19:40/); assert.match(html, /2 of 3 markets/);
  assert.equal((html.match(/not published/g) ?? []).length, 1, 'the dealer assumption is said once'); assert.doesNotMatch(html, /calms|speeds|PIN|BREAKOUT/);
  assert.match(OPV.dealersHtml({ ok: false, error: 'x' }), /could not load/);
});
test('VIX: holidays dropped, ratio on the last date both have', () => {
  const h = { vix: { vix: [{ date: '2026-11-24', value: 26.36 }, { date: '2026-11-25', value: 28.29 }, { date: '2026-11-26', value: 26.8 }], vix3m: [{ date: '2026-11-24', value: 25.47 }, { date: '2026-11-25', value: 26.29 }] } };
  const html = OPV.vixHtml(h);
  assert.match(html, />28\.29</, 'the Thanksgiving print is gone'); assert.match(html, />1\.08</); assert.doesNotMatch(html, />1\.02</);
});
test('path: expiries dated from their codes, today\'s expired book dropped, days from today', () => {
  const sm = { ok: true, oanda: 'SPX500_USD', expiries: [{ expiry: '2026-11-26', code: 'EW4X6', date: '2026-11-27', dte: 0 }, { expiry: '2026-12-01', code: 'EWX6', date: '2026-11-27', dte: 4 }, { expiry: '2026-12-18', code: 'E3CZ6', date: '2026-11-27', dte: 20 }] };
  const f = OPV.freshExpiries(sm, { now: Date.parse('2026-11-27T22:00:00Z') });
  assert.deepEqual(f.expiries.map(e => [e.expiry, e.dte]), [['2026-11-30', 3], ['2026-12-16', 19]]); assert.deepEqual(f.gone, ['2026-11-27']);
});
test('market picker: listed only with data, named, and the panels that cover it', () => {
  const cov = OPV.marketCoverage({ terrain: ['CORN', 'GOLD'], lines: ['GOLD'], skew: [OPV.SKEW_TO_ID.ES] });
  assert.deepEqual(OPV.optionMarkets([...cov.keys()]), ['GOLD', 'SPX500', 'CORN']);
  assert.equal(OPV.NAME[OPV.idOf('CORN_USD')], 'Corn'); assert.equal(OPV.NAME[OPV.idOf('XPT/USD')], 'Platinum');
  assert.match(OPV.coverageLine('CORN', cov), /Corn is covered by: terrain\. Not covered/);
});
// review 2026-11-27: the lead-lag card folds its near misses; the Assets grid folds behind its one-line result
test('lead-lag view: a lead that passed is shown, near misses fold away, the Assets grid is folded', () => {
  const x = (lead, follow, isLead) => ({ lead, follow, k: 1, r: 0.04, sameDay: 0.1, isLead, survivedBH: false, halves: [0.03, 0.05], p: 0.01 });
  const d = { ok: true, tested: 90, lags: 5, ids: ['NQ', 'GOLD'], from: '2016-01-01', to: '2026-11-01', leads: [x('NQ', 'GOLD', true)], near: [x('GOLD', 'NQ', false)], labels: {},
    byMarket: { GOLD: { ledBy: [x('NQ', 'GOLD', true), x('WTI', 'GOLD', false), x('SPX500', 'GOLD', false)], leads: [x('GOLD', 'NQ', false)] } } };
  const c = LLV.pairCard(d, 'GOLD');
  assert.match(c, /NQ today → GOLD/); assert.match(c, /<details><summary class="muted">2 near misses \(did not pass the correction\)<\/summary>/);
  assert.match(c, /none that passed<\/div><details><summary class="muted">1 near miss /);
  const g = LLV.gridHtml(d);
  assert.match(g, /<details class="card"><summary[^>]*><b>90<\/b> leader → follower pairs/); assert.match(g, /<\/details>$/);
});

test('whatChanged on the published view: the published currency read, no desk conviction beside the core tone, small call moves said, links that came back out', () => {
  const pc = (call, score) => ({ call, rating: call === 'NO VIEW' ? 'FLAT' : call, score, grade: 'untested lean' });
  const r = (date, tone, pub, draft, cards, from) => { const x = run(date, { tone, conv: 'high', biases: draft, cards }); x.head.book.currencies = Object.fromEntries(Object.entries(pub).map(([k, b]) => [k, { bias: b }])); if (from) x.head.book.global.toneFrom = from; return x; };
  // the manager's draft moved EUR; the published read did not
  const a = r('2026-12-23', 'risk_off', { EUR: -1 }, { EUR: -1 }, { DE30: pc('FLAT', 0.33), GOLD: pc('FLAT', -0.1) }), b = r('2026-12-24', 'mixed', { EUR: -1 }, { EUR: 1 }, { DE30: pc('FLAT', 0.34), GOLD: pc('FLAT', -0.1) }, 'core risk state');
  const w = whatChanged({ prevRun: a, curRun: b, curCards: { DE30: pc('LONG', 0.36), GOLD: pc('SHORT', -0.6) } });
  assert.equal(w.items.filter(x => x.kind === 'bias').length, 0); assert.equal(w.items.filter(x => x.kind === 'tone').length, 0, 'a change of source is not a change of tone');
  assert.deepEqual(w.items.map(x => x.key), ['GOLD', 'DE30'], 'the live calls, the one that hardly moved last');
  assert.match(w.items[1].detail, /score \+0\.33 → \+0\.36, a small move over the 0\.35 line/); assert.doesNotMatch(w.items[0].detail, /small move/);
  const log = [['cleared', '01'], ['started', '02']].map(([event, h]) => ({ id: 'chain-dxy-gold', event, at: `2026-12-24T${h}:00:00Z` }));
  assert.equal(chainFlips(log, Date.parse('2026-12-24T00:00:00Z')).length, 0, 'broken, came back, broke again: no change');
  assert.deepEqual(stressChanges({ overall: 'calm', tiles: [] }, { overall: 'watch', tiles: [] }).map(x => x.dir), [1]);
});

// ── site review 2026-12-28: option levels each say which book they are read from ──
test('options: two flips in one table are named by their sum; a far max pain says so; an old index chain says why and since when', () => {
  const row = { pair: 'XAU/USD', spot: 3596.9, savedAt: '28/12/2026, 06:45:53', gamma: { state: 'short', price: 3596.9, switchPrice: 3660.7 }, levels: [
    { price: 3646.8, type: 'gex_flip', dte: 29, distPips: 499 }, { price: 3607, type: 'gamma_flip', dte: 29, distPips: 101 }, { price: 3586.6, type: 'put_wall', dte: 29, distPips: -103 }] };
  const lad = OPV.ladderHtml(row, { now: Date.UTC(2026, 11, 28, 12) });
  assert.match(lad, />Gamma flip</); assert.match(lad, />Gamma flip, simple count</);   // 2026-12-29: the site's one set of level names (js/optionLevels.js)
  assert.ok(lad.replace(/&quot;/g, '"').replace(/&#39;/g, "'").includes(OPV.FLIP_NOTE), 'the note that tells the two flips apart is on the card');
  assert.match(OPV.FLIP_NOTE, /headline one is the whole book/); assert.match(OPV.FLIP_NOTE, /works each strike out once at today's price/); assert.match(OPV.FLIP_NOTE, /add the whole net gamma up again/);
  // 2026-12-29: the table reads the core's one level list; the headline levels are on it however far away, and distances carry the day's size
  const m = { key: 'XAU/USD', spot: 3596.9, expiry: 'OGG7', dte: 29, savedAt: '2026-12-28T06:45:53Z', gamma: { state: 'short', price: 3596.9, switchPrice: 3660.7 }, levels: [
    { kind: 'gamma_switch', book: 'whole', price: 3660.7, headline: true }, { kind: 'max_pain', book: 'main', code: 'OGG7', dte: 29, price: 3817, headline: true }, ...[3601, 3602, 3603, 3604, 3605, 3606].map(p => ({ kind: 'oi_cluster', book: 'main', code: 'OGG7', dte: 29, price: p })), { kind: 'put_wall', book: 'main', code: 'OGG7', dte: 29, price: 3586.6, headline: true }] };
  const cl = OPV.ladderHtml(row, { now: Date.UTC(2026, 11, 28, 12), core: m, sigma: 40 });
  assert.match(cl, /3817\.0/); assert.match(cl, /Gamma flip<\/b><\/span> <span[^>]*>whole book/); assert.match(cl, /main expiry OGG7, 29d/); assert.equal((cl.match(/>HEADLINE</g) ?? []).length, 3); assert.match(cl, /-0\.26σ/); assert.doesNotMatch(cl, /NOT SHOWN/);
  const eur = { spot: 1.066895, maxPain: 1.11653, expiry: 'EUUF7', dte: 11, expectedMove: { pct: 0.935 } };
  assert.equal(OPV.maxPainFar(eur), 'Max pain is 4.7% above the price, well outside the ±0.94% the options price to that expiry. It is the strike of the main expiry EUUF7 (11d) at which the fewest contracts pay out, and open interest left at strikes the price has moved away from can put it this far off. It is not a target.');
  assert.equal(OPV.maxPainFar({ ...eur, maxPain: 1.0715 }), ''); assert.equal(OPV.maxPainFar({ spot: 1 }), ''); assert.equal(OPV.maxPainFar(null), '');
  const core = { data: { markets: { 'EUR/USD': { key: 'EUR/USD', ...eur, callWall: 1.07153, putWall: 1.06903 } } } };
  assert.match(OPV.pairCard('EURUSD', { oi: { pairs: [] }, core }), /max pain 1\.1165.*Max pain is 4\.7% above the price/s);
  const now = Date.UTC(2026, 11, 28, 23, 55), sm = OPV.smileSourceHtml({ ok: true, source: 'ibkr', asOfMs: 1798094874755, ageH: 113.1, cboeError: 'Cboe _SPX 403' }, { now });
  assert.match(sm, /data-smile-why[^>]*>Cboe refused its option chain \(error 403\), so this smile is the laptop&#39;s own IBKR pull of 24 Dec,? 06:47 London, the last time that pull ran\. It is 5 days old: read the shape, not the levels, and expect its vols to differ from the skew table/);
  assert.doesNotMatch(OPV.smileSourceHtml({ ok: true, source: 'cboe', asOfMs: now, ageH: 0.2 }, { now }), /data-smile-why/);
  assert.match(OPV.gammaChip('GOLD'), /title="The range test on gold was too uncertain to call: positioning only\. Evidence Book: gex-range-gold\."/);
});

// ── Deep dive wording and the 10-year gap (site review 2026-12-29) ──
test('deep dive: the 10-year gap is the board\'s, UTC hours are put on London time, stored titles are cleaned', async () => {
  const { gap10For, londonHours, resText } = await import('./deepWords.js');
  const rows = [{ ccy: 'EUR', gap10ToUs: -167, gap10AsOf: '2026-12-29' }, { ccy: 'JPY', gap10ToUs: -227.5, gap10AsOf: '2026-12-25' }];
  assert.deepEqual(gap10For(rows, 'USD', 'JPY'), { ok: true, bp: 227.5, date: '2026-12-25' });
  assert.deepEqual(gap10For(rows, 'EUR', 'JPY'), { ok: true, bp: 60.5, date: '2026-12-25' });
  assert.deepEqual(gap10For(rows, 'CHF', 'USD'), { ok: false, miss: ['CHF'] });
  assert.equal(londonHours('reverts more in the 20–22 UTC hour.', Date.parse('2026-12-29T12:00:00Z')), 'reverts more in the 20:00 to 22:00 London hours.');
  assert.equal(londonHours('the 20–22 UTC hour', Date.parse('2026-07-01T12:00:00Z')), 'the 21:00 to 23:00 London hours');
  assert.equal(resText('The Deflated Alpha Series&nbsp;'), 'The Deflated Alpha Series'); assert.equal(resText('Refined (building on flow-fix-window-stop-pool-fade)'), 'Refined');
});
test('autocorrelation: a 60-day figure is set against what chance gives', () => {
  assert.match(ACV.recentWords({ recent: { acf1: -0.39, days: 60 } }), /beyond what chance usually gives.*partly reversed/); assert.match(ACV.recentWords({ recent: { acf1: -0.11, days: 60 } }), /inside what chance gives/); assert.equal(ACV.recentWords({}), '');
});
