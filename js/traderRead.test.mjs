// Tests for js/traderRead.js.   node js/traderRead.test.mjs
import { crowdSvg } from './terminal/traderReadView.js';
import { zOf, followThrough, twoClocks, crowdedExposed, newsVsPrice, checklist, storyByWindow, moveRank, linkRanks, STORY_MIN } from './traderRead.js';
import { evaluateChain, CHAIN_NODES } from './macroChain.js';
let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };
const V = o => Object.fromEntries(Object.entries(o).map(([k, d]) => [k, { delta: d, last: 1 }]));

console.log('noise units');
{ ok('20-day move in units of the plain floor', Math.abs(zOf(V({ nq: 4 }), 'nq', 20) - 4 / CHAIN_NODES.nq.floor) < 1e-9);
  ok('1-day floor is scaled by √(1/20)', Math.abs(zOf(V({ nq: 1 }), 'nq', 1) - 1 / (CHAIN_NODES.nq.floor * Math.sqrt(1 / 20))) < 1e-9);
  ok('no data is null, not zero', zOf({}, 'nq', 1) === null && zOf(V({ nq: 1 }), 'nope', 1) === null); }

console.log('follow-through');
{ const big = 3 * CHAIN_NODES.nq.floor * Math.sqrt(1 / 20);
  const c = followThrough(V({ nq: -big, spx: -0.5, dxy: 0.01, usdjpy: 0.02, us2y: 0.3, us10y: 0.5 }), 1);
  ok('a big stock move nothing else follows is "contained", worded as an untested rule of thumb', c.verdict === 'contained' && /positioning/.test(c.line) && /untested/.test(c.line), c.line);
  // review 2026-11-27: on Thanksgiving the Nasdaq printed and FRED's yields did not; they cannot confirm or deny that session
  const D = (d, asOf) => ({ delta: d, last: 1, asOf });
  const hol = followThrough({ nq: D(-big, '2026-11-26'), usdjpy: D(0.02, '2026-11-26'), eurusd: D(0.01, '2026-11-26'), us2y: D(0.3, '2026-11-24'), us10y: D(0.5, '2026-11-24') }, 1);
  ok('only markets that printed on the lead stock move\'s day are compared', hol.of === 1 && /did not print on 2026-11-26/.test(hol.line), hol.line);
  const f = followThrough(V({ nq: -big, dxy: 0.5, usdjpy: -0.9, us2y: -6, us10y: -8 }), 1);
  ok('the dollar and yields both past their band is "followed"', f.verdict === 'followed' && f.moved === 2 && /US yields fell/.test(f.line), f.line);
  const one = followThrough(V({ nq: -big, dxy: 0.5, usdjpy: 0.9, eurusd: -0.9, us2y: 0.3, us10y: 0.5 }), 1); ok('the dollar against three currencies is one move, not three', one.verdict === 'partial' && one.moved === 1 && one.of === 2 && /the dollar rose, but US yields hardly moved/.test(one.line), one.line);
  ok('a small stock move is "quiet", nothing to test', followThrough(V({ nq: 0.1, dxy: 2 }), 1).verdict === 'quiet');
  ok('it is about size: the sign of the FX move does not matter', followThrough(V({ nq: big, dxy: -0.5, us2y: 6 }), 1).verdict === 'followed'); }

console.log('how unusual a move is');
{ const pts = Array.from({ length: 300 }, (_, i) => ({ date: `d${i}`, value: 100 + (i % 2 ? 1 : 0) * (1 + (i % 10) / 10) })), n = CHAIN_NODES.vix.unit === 'pct' ? CHAIN_NODES.nq : CHAIN_NODES.vix;
  const v = { pts, delta: 50, last: 1 };
  ok('a move bigger than every past one ranks 1, a zero move 0', moveRank(v, n, 1) === 1 && moveRank(v, n, 1, 0) === 0);
  ok('a short record is not ranked', moveRank({ pts: pts.slice(0, 20), delta: 50 }, n, 1) === null);
  const L = [{ id: 'x', a: { key: 'vix', delta: 50 }, b: { key: 'nq', delta: 0 } }];
  ok('a link is ranked on its quieter end', linkRanks(L, { vix: v, nq: v }, 1).x === 0 && !('x' in linkRanks(L, { vix: v }, 1)));
  const links = evaluateChain(V({ oil: 4 * CHAIN_NODES.oil.floor, bei: 3 * CHAIN_NODES.bei.floor }));
  ok('with series: an ordinary window has no story; without them the old rule stands', storyByWindow({ 20: links }, {}, { 20: {} }).byWin[20] === null);
  ok('the bar is set so an ordinary day has no story', STORY_MIN >= 0.9 && !!storyByWindow({ 20: links }).byWin[20]); }

console.log('two clocks');
{ const s = V({ dxy: 0.5, gold: 2 }), l = V({ dxy: -2, gold: 5 });
  const t = twoClocks(s, 1, l, 20);
  ok('a market moving against its own monthly move past both bands is "opposed", and sorts first', t.rows[0].key === 'dxy' && t.rows[0].state === 'opposed' && t.opposed === 1);
  ok('the same way on both clocks is "aligned"', t.rows.find(r => r.key === 'gold').state === 'aligned');
  ok('the line names it', /Dollar/.test(t.line)); }

console.log('crowded and exposed');
{ const cot = { reportDate: '2026-11-03', instruments: { NQ: { crowd: 1, pct: 98, label: 'Crowded against the trend' }, EURUSD: { crowd: -1, pct: 0 }, GOLD: { crowd: 0, pct: 32 }, US30: { crowd: 0, pct: 59 } } };
  const big = 2 * CHAIN_NODES.nq.floor * Math.sqrt(1 / 20);
  const c = crowdedExposed(cot, V({ nq: -big, eurusd: -0.01 }), 1);
  ok('crowded long and falling past its band is "against" the crowd', c.rows.find(r => r.key === 'NQ').against === true && c.pressed === 1);
  ok('crowded rows sort first', c.rows[0].crowd !== 0 && c.rows[1].crowd !== 0);
  ok('an instrument with no chain node keeps its crowding but has no move', c.rows.find(r => r.key === 'US30').z === null);
  ok('the line never names a direction to trade', /says nothing about which way/.test(c.line));
  ok('no report says so', /not loaded/.test(crowdedExposed(null).line)); }

console.log('news against price');
{ const now = Date.parse('2026-11-11T12:00:00Z');
  const rec = [
    { event: 'Core CPI m/m', at: '2026-11-10T13:30:00Z', ms: Date.parse('2026-11-10T13:30:00Z'), surprise: { ok: true, z: 1.1, direction: 'above' }, markets: [{ id: 'eurusd', m30: 0.2, exp30: -0.1 }, { id: 'zt', m30: 0.05, exp30: -0.02 }] },
    { event: 'NFP', at: '2026-11-06T13:30:00Z', ms: Date.parse('2026-11-06T13:30:00Z'), surprise: { ok: true, z: -2, direction: 'below' }, markets: [{ id: 'eurusd', m30: 0.3, exp30: 0.2 }] },
    { event: 'small', ms: now - 3600e3, surprise: { ok: true, z: 0.4 }, markets: [{ id: 'eurusd', m30: 1, exp30: -1 }] },
    { event: 'old', ms: now - 40 * 864e5, surprise: { ok: true, z: 3 }, markets: [{ id: 'eurusd', m30: 1, exp30: -1 }] },
  ];
  const n = newsVsPrice(rec, { nowMs: now });
  ok('a clear surprise where price went the other way is "fought"', n.releases[0].call === 'price fought the news' && n.fought === 1);
  ok('one that moved as history says is "with"', n.releases[1].call === 'price went with the news');
  ok('small and old surprises are left out', n.releases.length === 2);
  ok('every market leaves a point for the chart', n.pts.length === 3);
  const one = (m30, exp30 = 0.4, e = 'CPI') => ({ event: e, ms: now - 3600e3, surprise: { ok: true, z: 2 }, markets: [{ id: 'eurusd', m30, exp30 }] });
  const quiet = newsVsPrice([one(0.02), one(0.05), one(0.01)], { nowMs: now });
  ok('three surprises that barely moved price are not "all moved price"', !/^All/.test(quiet.line) && /^0 of 3 .*3 barely moved it/.test(quiet.line) && quiet.followed === 0 && quiet.muted === 3);
  const mix = newsVsPrice([one(0.5), one(0.02), { ...one(0.5), markets: [{ id: 'a', m30: 1, exp30: 1 }, { id: 'b', m30: -1, exp30: 1 }] }], { nowMs: now });
  ok('the counts are stated', /^1 of 3 .*1 barely moved it and 1 moved some markets each way/.test(mix.line));
  ok('all of them following still says so', /^All 2 /.test(newsVsPrice([one(0.5), one(0.4)], { nowMs: now }).line)); }

console.log('stories and the checklist');
{ const vals = V({ real: -30, nq: -6, gold: -8, dxy: -1, us10y: -30, bei: 1, oil: 1 });
  const links = evaluateChain(vals, undefined, undefined, 20);
  const s = storyByWindow({ 20: links, 1: evaluateChain(V({ real: -1, nq: 2 }), undefined, undefined, 1) });
  ok('a story per window', !!s.byWin[20]);
  const cl = checklist({ idea: s.byWin[20], links, ft: { verdict: 'contained' }, clocks: { opposed: 2 }, crowd: { rows: [{}], crowded: 1, pressed: 0 }, news: { fought: 0 }, events: [], nowMs: 0 });
  ok('eight questions, each with a state', cl.length === 8 && cl.every(q => ['ok', 'watch', 'broken', 'none', 'info'].includes(q.state)));
  ok('no follow-through flags the price-reaction question', cl.find(q => q.n === 5).state === 'watch');
  ok('the horizon question carries its own answer, not the two-clocks count', cl.find(q => q.n === 7).tag === '20-session view' && cl.find(q => q.n === 7).state === 'info');
  ok('the headline is the story link itself, not the ends of the extended path', /^\S/.test(s.byWin[20].headline) && s.byWin[20].steps.length >= 2 && s.byWin[20].headline.split(' to ').length === 2);
  ok('no idea, no checklist', checklist({}).length === 0);
  const q = (o, n) => checklist({ idea: s.byWin[20], links, nowMs: 0, ...o }).find(x => x.n === n);
  ok('question 5 with nothing measured says no data, not "price reacting"', q({}, 5).state === 'none' && q({ ft: { verdict: 'none' }, news: newsVsPrice([]) }, 5).state === 'none' && q({ ft: { verdict: 'quiet' } }, 5).state === 'none');
  ok('question 5 with surprises that moved nothing is a watch', q({ news: { fought: 0, followed: 0, releases: [{}] } }, 5).state === 'watch');
  ok('question 5 passes when others followed', q({ ft: { verdict: 'followed' } }, 5).state === 'ok');
  ok('question 4 does not say "holds" while something is crowded', q({ crowd: { rows: [{}], crowded: 1, pressed: 0 } }, 4).state === 'info');
  ok('question 6 without a calendar is no data; a loaded empty one is clear', q({ events: null }, 6).state === 'none' && q({ events: [] }, 6).state === 'ok'); }

console.log('the crowd gauge');
{ const svg = crowdSvg(crowdedExposed({ instruments: { SPX500: { pct: 99, share: -6.66, crowd: 0 } } }, V({ spx: 1 }), 1).rows);
  ok('a net short at the top of its history is not drawn at a "long" end', !/→ long/.test(svg) && /highest/.test(svg) && /−6\.7%/.test(svg) && /net short 6\.7%/.test(svg)); }

// 2026-12-29: the Fed broad dollar's 24 Dec move was drawn under "on the last close (28 Dec)" and gave "1 pulling apart (Dollar)"
console.log('each market carries its own date');
{ const A = (d, asOf) => ({ delta: d, last: 1, asOf });
  const ft = followThrough({ nq: A(-3, '2026-12-28'), dxy: A(-0.3, '2026-12-24'), eurusd: A(-0.3, '2026-12-28'), usdjpy: A(0.5, '2026-12-28') }, 1);
  const dx = ft.rows.find(r => r.key === 'dxy'), eu = ft.rows.find(r => r.key === 'eurusd');
  ok('a market that did not print on the lead day is marked and dated', dx.offDay === true && dx.asOf === '2026-12-24' && eu.offDay === false && ft.day === '2026-12-28');
  const s = { dxy: A(-0.9, '2026-12-24'), nq: A(-3, '2026-12-28') }, l = { dxy: A(5, '2026-12-24'), nq: A(9, '2026-12-28') };
  const before = twoClocks(s, 1, l, 20), after = twoClocks(s, 1, l, 20, undefined, { day: '2026-12-28' });
  ok('without a day the old read stands', before.opposed === 2);
  ok('with the day, the off-day market is left out of the count and named', after.opposed === 1 && after.offDay === 1 && after.rows.find(r => r.key === 'dxy').state === 'offday' && /Dollar.*did not print on 2026-12-28/.test(after.line), after.line);
  ok('the live window is not filtered', twoClocks(s, 'live', l, 20, undefined, { day: '2026-12-28' }).offDay === 0); }

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
