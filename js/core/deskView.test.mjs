// node js/core/deskView.test.mjs — the screen behind a claim (js/core/deskView.js).
// The guard that matters: a highlight is only ever drawn where the analyst's own figure is literally present in the
// feed it cited. Nothing on this screen may be generated, paraphrased or guessed.
import assert from 'node:assert/strict';
import * as V from './deskView.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

// a payload shaped like the real global-read feed
const FEED = {
  ok: true, computed_at: '2026-12-15T06:40:00Z', headline: 'risk is being sold',
  axes: {
    risk: { score: -0.62, agree: '3/4', inputs: [{ id: 'vix', v: -1, text: 'VIX 24.6, 90th percentile of the year' }] },
    usd: { score: 0.93, agree: '2/2', inputs: [{ id: 'broad', v: 0.86, text: 'broad dollar +2.14% over 20d' }] },
    credit: { score: 0.49, agree: '1/2', inputs: [] },
    vol: { score: 0.43, agree: '2/3', inputs: [] },
    rates: { score: -0.06, agree: '1/3', inputs: [] },
  },
  series: { vix: [21.2, 22.8, 23.1, 24.6, 24.9, 25.1] },
  notes: ['the fear to yen chain is broken: VIX +3.9 against USD/JPY +1.0%'],
  rows: [{ ccy: 'USD', bias: 2, why: 'rates' }, { ccy: 'EUR', bias: -1, why: 'gap' }],
  big: { a: 1, b: 2, c: 3, d: 'x'.repeat(500) },
};
const CLAIM = 'Global-read labels the environment risk-off: risk axis score -0.62 (core risk state -1.25 on a -2..+2 scale, '
  + '3/4 inputs agreeing), USD axis +0.93, credit +0.49, vol +0.43, rates -0.06 across the S&P 500 and NAS100.';

// ── what counts as a quoted figure ───────────────────────────────────────────
check('an unsigned integer is a name or a count, never a reading', () => {
  const n = V.numbersIn(CLAIM);
  assert.ok(!n.includes('500'), 'the 500 in "S&P 500" is not a reading');
  assert.ok(!n.includes('100'), 'nor the 100 in NAS100');
  assert.ok(!n.includes('3'), 'nor the 3 in "3/4 inputs"');
  assert.ok(n.includes('-0.62') && n.includes('+0.93') && n.includes('-1.25'));
  assert.deepEqual(V.numbersIn('nothing here'), []);
  assert.ok(V.numbersIn('the year 2026 and a move of +25bp').includes('+25'));
  assert.ok(!V.numbersIn('the year 2026').includes('2026'));
});

check('the longest token is offered first, so -0.62 is matched before 0.6', () => {
  const n = V.numbersIn('a -0.62 and a 0.6');
  assert.ok(n.indexOf('-0.62') < n.indexOf('0.6'));
});

// ── THE HONESTY GUARD ────────────────────────────────────────────────────────
check('a figure is traced only where it is really in the feed', () => {
  const t = V.traceClaim(CLAIM, FEED);
  const by = Object.fromEntries(t.map(x => [x.token, x]));
  assert.equal(by['-0.62'].paths[0], 'axes.risk.score');
  assert.equal(by['+0.93'].paths[0], 'axes.usd.score');
  assert.equal(by['+0.49'].paths[0], 'axes.credit.score');
  assert.equal(by['-1.25'].found, false, 'a figure quoted from elsewhere must not be claimed as found');
  assert.deepEqual(by['-1.25'].paths, []);
  assert.deepEqual(by['-1.25'].inText, []);
});

check('the shortest path wins, so a real field beats a coincidence deep in the tree', () => {
  const data = { axes: { rates: { score: -0.06 } }, cards: { GOLD: { direction: { story: { agreement: -0.06 } } } } };
  const t = V.traceClaim('rates -0.06', data);
  assert.equal(t[0].paths[0], 'axes.rates.score');
  assert.ok(t[0].paths.includes('cards.GOLD.direction.story.agreement'), 'the coincidence is still recorded, just not first');
});

check('a figure written into the feed\'s own prose is found as prose, and marked as prose', () => {
  const t = V.traceClaim('the chain is broken: VIX +3.9 against USD/JPY +1.0%', FEED);
  const vix = t.find(x => x.token === '+3.9');
  assert.equal(vix.found, true);
  assert.equal(vix.asText, true, 'it is a sentence, not a field');
  assert.deepEqual(vix.paths, []);
  assert.match(vix.inText[0].text, /fear to yen chain is broken/);
  assert.equal(vix.inText[0].path, 'notes[0]');
});

check('a near miss in prose is not a match', () => {
  assert.deepEqual(V.findInStrings({ a: 'a move of 13.95 percent' }, '3.9'), [], '13.95 does not contain the figure 3.9');
  assert.equal(V.findInStrings({ a: 'up 3.9 today' }, '3.9').length, 1);
});

// ── pruning ──────────────────────────────────────────────────────────────────
check('focus keeps the quoted field and its siblings, and nothing else', () => {
  const f = V.focus(FEED, ['axes.risk.score']);
  assert.deepEqual(Object.keys(f), ['axes']);
  assert.deepEqual(Object.keys(f.axes).sort(), ['credit', 'rates', 'risk', 'usd', 'vol'], 'quoting one axis brings the others for comparison');
  assert.equal(f.axes.risk.score, -0.62);
  assert.equal(f.headline, undefined, 'the rest of a 58 KB feed stays off the screen');
});

check('a large sibling is marked rather than copied in', () => {
  const f = V.focus(FEED, ['big.a']);
  assert.equal(f.big.a, 1);
  assert.ok(typeof f.big.d === 'string' && f.big.d.length < 500 && f.big.d.endsWith('…'), 'a 500-character sibling is cut, not pasted whole');
});

check('a path that does not exist is skipped, not invented', () => {
  assert.deepEqual(V.focus(FEED, ['nope.not.here']), {});
  assert.deepEqual(V.focus(FEED, []), {});
});

// ── panels ───────────────────────────────────────────────────────────────────
check('sibling objects that each carry one number become bars, in the feed\'s own order', () => {
  const p = V.panels(V.focus(FEED, ['axes.risk.score']), new Set(['-0.62']));
  const bars = p.find(x => x.kind === 'bars');
  assert.ok(bars, 'expected a bars panel');
  assert.deepEqual(bars.items.map(i => i.key), ['risk', 'usd', 'credit', 'vol', 'rates']);
  assert.equal(bars.items[0].value, -0.62);
  assert.equal(bars.items[0].hot, true, 'the quoted one is marked');
  assert.equal(bars.items[1].hot, false, 'its neighbours are not');
  assert.equal(bars.items[0].path, 'axes.risk.score');
  assert.equal(bars.items[0].sub[0].text, 'VIX 24.6, 90th percentile of the year', 'the feed\'s own plain-English input travels with it');
});

check('an array of numbers becomes a series, an array of flat objects becomes rows', () => {
  const p = V.panels({ series: { vix: FEED.series.vix }, rows: FEED.rows });
  const s = p.find(x => x.kind === 'series');
  assert.equal(s.points.length, 6);
  assert.equal(s.title, 'vix');
  const r = p.find(x => x.kind === 'rows');
  assert.deepEqual(r.cols, ['ccy', 'bias', 'why']);
  assert.equal(r.items.length, 2);
  assert.equal(r.items[0].cells[0].v, 'USD');
});

check('anything else becomes a key-value list with the quoted value marked', () => {
  const p = V.panels({ level: 131.8, z: -0.65, trend: 'flat' }, new Set(['131.8']));
  const kv = p.find(x => x.kind === 'kv');
  assert.deepEqual(kv.items.map(i => i.key), ['level', 'z', 'trend']);
  assert.equal(kv.items[0].hot, true);
  assert.equal(kv.items[1].hot, false);
});

// ── resolving what the analyst cited ─────────────────────────────────────────
check('a feed cited with the row inside it resolves to the feed the pack holds', () => {
  const avail = ['desk-watch', 'risk-flags', 'global-read'];
  assert.deepEqual(V.resolveFeed('desk-watch watch-breadth-all-down', avail), { id: 'desk-watch', within: 'watch-breadth-all-down' });
  assert.deepEqual(V.resolveFeed('risk-flags', avail), { id: 'risk-flags', within: null });
  assert.deepEqual(V.resolveFeed('nothing-like-it', avail), { id: 'nothing-like-it', within: null });
});

check('a point can cite several feeds, separated any way it likes', () => {
  assert.deepEqual(V.citedFeeds({ evidence: 'fomc/latest; speech-drift' }), ['fomc/latest', 'speech-drift']);
  assert.deepEqual(V.citedFeeds({ evidence: 'a, b ; c' }), ['a', 'b', 'c']);
  assert.deepEqual(V.citedFeeds({}), []);
});

// ── the beat ─────────────────────────────────────────────────────────────────
check('the caption says what is being looked at and what was found, in the analyst\'s own words', () => {
  const s = V.scene({ point: { claim: CLAIM, evidence: 'global-read' }, feeds: { 'global-read': FEED } });
  assert.equal(s.caption.looking, 'global-read');
  assert.match(s.caption.found, /^risk axis score -0\.62/, 'the finding starts after the colon, not at "Global-read labels"');
  assert.ok(!s.caption.found.includes('Global-read labels'));
});

check('a beat reports how much of the claim it could stand behind', () => {
  const s = V.scene({ point: { claim: CLAIM, evidence: 'global-read' }, feeds: { 'global-read': FEED } });
  assert.equal(s.located, s.quoted - 1, 'all but the one figure quoted from another feed');
  assert.deepEqual(s.unlocated, ['-1.25']);
  assert.equal(s.feeds[0].located, true);
  assert.equal(s.feeds[0].showing, 'what was quoted, with its neighbours');
});

check('a cited feed the pack does not hold is said to be missing, not skipped', () => {
  const s = V.scene({ point: { claim: 'a +1.50 reading', evidence: 'global-read; gone-feed' }, feeds: { 'global-read': FEED } });
  const miss = s.feeds.find(f => f.missing);
  assert.ok(miss);
  assert.equal(miss.feed, 'gone-feed');
  assert.deepEqual(miss.panels, []);
});

check('one feed cited twice under two row names is one screen', () => {
  const s = V.scene({ point: { claim: 'risk -0.62', evidence: 'global-read axes; global-read headline' }, feeds: { 'global-read': FEED } });
  assert.equal(s.feeds.length, 1);
});

check('when nothing can be located the top of the feed is shown, and labelled as that', () => {
  const s = V.scene({ point: { claim: 'a reading of +99.99', evidence: 'global-read' }, feeds: { 'global-read': FEED } });
  assert.equal(s.feeds[0].located, false);
  assert.match(s.feeds[0].showing, /none of the quoted figures are in it/);
  assert.ok(s.feeds[0].panels.length > 0, 'a real reading beats a blank screen');
});

if (problems.length) {
  console.error(`desk view: ${problems.length} FAILED`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}

// ── a figure traced into a LIST keeps the other records in that list ─────────
// (2026-12-16: `flags[2].value` used to rebuild as an object keyed "2", which panels() drew nothing from — a blank
//  monitor in the sim, which reads as missing data when the figure was actually found.)
{
  const feed = { asOf: '2026-12-15', flags: [
    { name: 'breadth', state: 'quiet', value: 2 },
    { name: 'vol', state: 'quiet', value: 11 },
    { name: 'credit', state: 'active', value: 25 },
    { name: 'funding', state: 'quiet', value: 4 },
  ] };
  const point = { claim: 'Credit is the one active stress flag: HY OAS +25bp over 5 daily prints.', evidence: 'risk-flags' };
  const sc = V.scene({ point, feeds: { 'risk-flags': feed } });
  const f = sc.feeds[0];
  assert.equal(f.located, true, 'the +25 is in the feed');
  assert.ok(f.panels.length >= 1, 'and it now draws something');
  const rows = f.panels.find(p => p.kind === 'rows');
  assert.ok(rows, 'a record in a list becomes a rows panel');
  assert.equal(rows.items.length, 4, 'all four flags, so the quoted one has company');
  const hot = rows.items.flatMap(r => r.cells).filter(c => c.hot);
  assert.equal(hot.length, 1);
  assert.equal(hot[0].v, 25, 'and only the quoted cell is marked');
}

// a list that really is a series still draws as one
{
  const feed = { hist: [{ d: '2026-12-10', v: 3.1 }, { d: '2026-12-11', v: 3.3 }, { d: '2026-12-12', v: 3.6 }, { d: '2026-12-13', v: 3.8 }] };
  const sc = V.scene({ point: { claim: 'HY OAS reached 3.8%.', evidence: 'credit-board' }, feeds: { 'credit-board': feed } });
  assert.ok(sc.feeds[0].panels.some(p => p.kind === 'series'), 'dated records are still a line');
}

// ── a figure written into the feed's own prose gets its own panel ────────────
// (2026-12-16: eleven of the world act's thirty-nine live screens came up blank because the figure was in a
//  sentence, not a field — the trace found it, nothing drew it.)
{
  const feed = { items: [{ title: 'Oracle beats: EPS 2.04 against 1.9322 expected (+5.58%)' }, { title: 'Canada November CPI 2.4% y/y vs 2.6% expected' }] };
  const sc = V.scene({ point: { claim: 'Overnight: Canada CPI printed 2.4% against 2.6% expected.', evidence: 'desk-news' }, feeds: { 'desk-news': feed } });
  const f = sc.feeds[0];
  assert.equal(f.located, false, 'not a field anywhere');
  const q = f.panels.find(p => p.kind === 'quotes');
  assert.ok(q, 'but the sentence it is in is drawn');
  assert.equal(q.items[0].path, 'items[1].title');
  assert.ok(q.items[0].text.includes('2.4%'));
  assert.equal(q.items[0].token, '2.4');
  assert.equal(f.panels[0].kind, 'quotes', 'and it leads the screen');
}

console.log('desk view: ok (a figure is highlighted only where it is really in the feed the analyst cited; prose matches are marked as prose and drawn as the sentence they sit in; a record in a list keeps the list; only dated records draw as a line)');
