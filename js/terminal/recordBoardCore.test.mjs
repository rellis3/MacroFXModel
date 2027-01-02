import test from 'node:test'; import assert from 'node:assert/strict';
import { build, html, callsTableHtml, FEW, wordOf, day, callsRow, engineRow, sizeRow, rangeRow, volRow, newsRow, touchRow, releaseRow, deskRow, analystRow, bookRow, pendingLines, leadOf, WORDS, CSS, EMPTY_CALLS, emptyShut, emptyBarHtml, STUDIES, studiesHtml } from './recordBoardCore.js';
import { SURFACES } from './tabRegistry.js';
import { OV_SUBS } from './overviewSubtabs.js';

// answers shaped as the routes serve them (figures of 30 Dec 2026)
const CALLS = { ok: true, rules: { few: 60, full: 250 }, started: '2026-12-30', mornings: { recorded: 1, withCall: 0, noCall: 1 },
  horizons: { day: { mornings: 0, mean: null, verdict: { word: 'few' } }, five: { mornings: 0, mean: null, verdict: { word: 'few' } } }, history: { closed: 32, mean: -0.2, winShare: 0.44, open: 13, from: '2026-12-07', to: '2026-12-29' } };
const row = (key, grade, counted, on = false) => ({ key, grade, counted, on, closes: 'closes of 29 Dec' });
const PRESSURE = { ok: true, data: { n: 3, on: 0, to: '2026-12-29', rows: [row('a', 'validated: passed its pre-set test on past data', true), row('b', 'validated: passed its pre-set test on past data', true), row('c', 'validated: passed its pre-set test on past data', true), row('d', 'context only: not a validated signal', false), row('e', 'not established: too few cases to tell', false)] } };
const EXTRA = { coverage: { sessions: 60, asOf: '2026-12-29', per: [{ name: 'EURUSD', last: { hl50: { n: 60, cov: 40 }, hl75: { n: 60, cov: 71.7 } } }], pooled: { last: { hl50: { n: 600, cov: 42.67 }, hl75: { n: 600, cov: 67.17 } } } } };
const NEWS = { ok: true, label: 'description, not a signal', placebo: { from: '2026-11-16', to: '2026-12-11', m30: { with: 0.35 } }, overall: { m30: { n: 2600, withRate: 0.352 } } };
const TOUCH = { ok: true, data: { session: '2026-12-30', n: 12, evidence: 'passed a pre-set test on years it was not fitted to (vol research book, not the Evidence Book); its live record has not been read yet', markets: {} } };
const RELEASE = { ok: true, summaryText: 'ALL: 303 releases (27 live). 30 min: moved as expected 81% of 97, priced in 10% of 67 clear surprises; 4 h: as expected 70%, priced in 12%.\nNFP: 32 releases (0 live).' };
const DESK = { eligibleDays: 35, S: { mean: 0.0994, ci: { lo: -0.0934, hi: 0.2902 } }, placebo: { meanOfDayMeans: 0.0615 } };
const ANALYSTS = { ok: true, days: 35, from: '2026-11-04', to: '2026-12-29', analysts: { a: { status: 'no clear edge', decided: 100, hits: 51 }, b: { status: 'unproven', decided: 10, hits: 4 } } };
const BOOK = { ok: true, from: '2026-12-01', n: 137, counts: { validated: 12, null: 56, underpowered: 54, context: 15 } };
const ALL = { calls: CALLS, pressure: PRESSURE, lines: EXTRA.coverage, market: 'EURUSD', volName: 'EUR/USD', news: NEWS, touch: TOUCH, release: RELEASE, desk: DESK, analysts: ANALYSTS, book: BOOK, wk: { ok: false }, dfc: { record: { days: 0 } }, liveCalls: 0 };
const NOW = new Date('2026-12-30T12:00:00Z');

test('a verdict word is shown only when the evidence line opens with it, and is never made up from a number', () => {
  assert.equal(wordOf('validated: passed its pre-set test on past data'), 'VALIDATED'); assert.equal(wordOf('context only: not a validated signal'), 'CONTEXT');
  assert.equal(wordOf('Underpowered. Big days are followed by'), 'UNDERPOWERED'); assert.equal(wordOf('NULL: nothing found'), 'NULL');
  assert.equal(wordOf('not established: too few cases to tell'), null); assert.equal(wordOf('passed a pre-set test on years it was not fitted to'), null); assert.equal(wordOf(''), null);
  const v = build(ALL);
  for (const r of v.rows) assert.ok(r.word === null || WORDS.includes(r.word), r.id);
  // only the bigger-day signals carry a word here; the calls, the news read, the range lines and the desk's own side have none, whatever their numbers
  assert.deepEqual(v.rows.filter(r => r.word).map(r => r.id), ['size']);
  // a strong-looking number does not earn a word
  const hot = build({ ...ALL, news: { ...NEWS, overall: { m30: { n: 2600, withRate: 0.9 } } }, desk: { ...DESK, S: { mean: 2, ci: { lo: 1, hi: 3 } } } });
  assert.equal(hot.rows.find(r => r.id === 'news').word, null); assert.equal(hot.rows.find(r => r.id === 'desk').word, null);
});

test('each row prints the route\'s own numbers, with since, how many and the result', () => {
  const c = callsRow(CALLS, NOW); assert.equal(c.state, 'too few to judge'); assert.match(c.count, /1 morning kept, 0 scored \(60 needed for a word, 250 for a verdict\)/); assert.equal(c.result, 'nothing scored yet'); assert.match(c.tag, /experimental, unproven/);
  const e = engineRow(CALLS); assert.match(e.result, /44% won, average \u22120\.20 of a usual day's move, before costs/); assert.match(e.count, /32 closed, 13 still open/); assert.equal(e.state, 'history, not part of the count');
  const s = sizeRow(PRESSURE); assert.equal(s.word, 'VALIDATED'); assert.equal(s.result, '0 of 3 on now'); assert.match(s.count, /3 counted rules, 2 shown as background/); assert.equal(s.detail, '3 validated, 1 context, 1 not established');
  const g = rangeRow(EXTRA.coverage); assert.match(g.result, /inside the 75% line on 67% of days \(75% promised\), inside the 50% line on 43% \(50% promised\)/); assert.match(g.count, /^600 market-days/); assert.equal(g.word, null);
  const v = volRow(EXTRA.coverage, 'EUR/USD', 'EURUSD'); assert.equal(v.name, 'The range lines on EUR/USD'); assert.match(v.result, /past the median day on 60% of days \(50% expected\) and past the 75% line on 28% \(25% expected\)/); assert.match(v.count, /60 days/); assert.equal(v.state, 'within what luck gives'); assert.equal(volRow(EXTRA.coverage, 'Sugar', 'SUGAR'), null);
  const n = newsRow(NEWS); assert.match(n.result, /moved with the read 35% of the time; shuffled reads did 35%/); assert.equal(n.state, 'description, not a signal'); assert.match(n.short, /35% of the time against 35% by chance, the same/);
  const t = touchRow(TOUCH); assert.equal(t.word, null); assert.match(t.state, /^passed a pre-set test on years it was not fitted to \(vol research book, not the Evidence Book\)$/);
  const r = releaseRow(RELEASE); assert.equal(r.count, '303 releases, 27 measured live'); assert.match(r.result, /^30 min: moved as expected 81% of 97/); assert.ok(!/NFP/.test(r.result));
  const d = deskRow(DESK); assert.match(d.result, /mean day \+0\.10 u, likely \u22120\.09 to \+0\.29; chance alone gave \+0\.06/); assert.equal(d.state, 'no measured skill yet');
  const a = analystRow(ANALYSTS); assert.match(a.result, /50% right across 2 analysts; 1 no clear edge, 1 unproven/); assert.equal(a.state, 'interim, not judged');
  const b = bookRow(BOOK); assert.equal(b.result, '12 validated, 56 null, 54 underpowered, 15 context'); assert.equal(b.count, '137 studies');
});

test('a result from a handful of mornings is not printed (one morning read "+0.21 after costs" on 1 Jan 2027)', () => {
  const few = callsRow({ ...CALLS, horizons: { day: { mornings: 1, mean: 0.21, verdict: { word: 'few' } }, five: { mornings: 0, mean: null, verdict: { word: 'few' } } } }); assert.equal(few.result, '1 morning scored: too few to show a result'); assert.equal(few.few, true);
  const enough = callsRow({ ...CALLS, horizons: { day: { mornings: FEW, mean: 0.21, verdict: { word: 'few' } }, five: { mornings: 0, mean: null, verdict: { word: 'few' } } } }); assert.match(enough.result, /\+0\.21/);
});

test('the calls in one table: what each rests on, that none is tested, how many are one view, and no word that makes one look proven', () => {
  const c = (score, layers, x = {}) => ({ call: 'SHORT', score, tag: 'U', topLayers: layers, ...x }), L = (name, contribution) => ({ name, contribution });
  const h = callsTableHtml({ cards: { NQ: c(-0.37, [L('Rates and policy', -0.16), L('Data surprises', 0.1)], { watchOnly: true }), SPX500: c(-0.39, [L('Risk and credit', -0.1)]), US30: c(-0.43, [L('Price action', -0.11)]), SILVER: c(-0.42, [L('Price action', -0.25)]), EURUSD: { call: 'FLAT', score: 0.1 } }, live: { SILVER: { chgPct: 4.57 }, NQ: { chgPct: -1.19 } }, when: 'Thursday' });
  assert.match(h, /4 calls\. 3 of them are one view: stock indices lower\. None rests on a rule that has passed a test\./); assert.match(h, /<td>rates and policy<\/td>/, 'an input that argues against the call is not what it rests on'); assert.match(h, /untested, watch only/); assert.match(h, /only just past 0\.35/);
  assert.match(h, /\+4\.6%<small>went against it/); assert.match(h, /<th>Thursday<\/th>/); assert.ok(h.indexOf('US30') < h.indexOf('NQ')); assert.doesNotMatch(h.replace(/<[^>]+>/g, ' '), /\b(strongest|best|edge|buy|sell|entry|target)\b/i); assert.equal(callsTableHtml({ cards: { EURUSD: { call: 'FLAT' } } }), '');
});

test('a mixed set of counted rules is not given one word', () => {
  const mix = sizeRow({ ok: true, data: { n: 2, on: 1, rows: [row('a', 'validated: x', true, true), row('b', 'underpowered: y', true)] } });
  assert.equal(mix.word, null); assert.equal(mix.state, 'mixed: see each rule'); assert.equal(mix.detail, '1 validated, 1 underpowered');
});

test('a read that failed, or was refused to the desk login, leaves no row', () => {
  for (const f of [callsRow, engineRow, sizeRow, rangeRow, volRow, newsRow, touchRow, releaseRow, deskRow, analystRow, bookRow]) { assert.equal(f(null), null); assert.equal(f({ ok: false, error: 'owner only' }), null); }
  const v = build({ pressure: PRESSURE, liveCalls: null }); assert.deepEqual(v.rows.map(r => r.id), ['size']); assert.equal(v.lead.call, null);
  assert.equal(build({}).ok, false); assert.match(html(build({})), /did not answer/); assert.match(html(undefined), /Loading the records/);
});

test('the first lines say in plain words which records have earned trust, before the table', () => {
  const v = build(ALL), L = v.lead;
  assert.equal(L.head, '1 of the 10 records here has passed a test set in advance: the bigger-day signals (3 rules, size only).');
  assert.equal(L.so, 'So far the site has earned trust on how big a day may be, not on which way.'); assert.equal(L.call, 'No market carries a call today.');
  assert.deepEqual(L.not.map(x => x.key), ['calls', 'engine', 'range', 'news', 'desk']);
  // the Evidence Book is the source of the words, not one of the site's reads: it is not counted
  assert.equal(v.rows.at(-1).id, 'book');
  const none = leadOf(build({ ...ALL, pressure: null }).rows, { liveCalls: 2 });
  assert.match(none.head, /^None of the 9 records here has passed a test set in advance yet\.$/); assert.match(none.so, /read every panel as a description/); assert.equal(none.call, 'Right now 2 markets carry a call: experimental, unproven. The morning book below was written earlier and can differ.');
  const h = html(v, { market: 'EUR/USD' });
  assert.equal(L.plain, 'This site has earned trust on how big a day may be, not on which way. No market carries a call now.'); assert.match(leadOf(v.rows, { liveCalls: 5 }).plain, /The 5 calls now are untested\.$/);
  assert.ok(h.indexOf(L.plain) > 0 && h.indexOf(L.plain) < h.indexOf('rb-t"'), 'the sentence comes before the table');
  assert.match(h, /Were the reads right\?/); assert.match(h, /data-rb-go="group:today"/); assert.match(h, /Pair: EUR\/USD/);
});

test('nothing on the board reads as a trade instruction, a signal or an edge, and no code name or route is printed', () => {
  // "no clear edge" is the analyst scorecard's own status word for an analyst: it says there is none
  const h = html(build(ALL), { market: 'EUR/USD' }).replace(/<[^>]+>/g, ' ').replace(/no clear edge/g, '');
  for (const bad of [/\bentry\b/i, /\bstop loss\b/i, /\btarget\b/i, /\bbuy\b/i, /\bsell\b/i, /promising/i, /\bedge\b/i, /\/api\//, /prereg/i, /forge\//, /\.md\b/]) assert.doesNotMatch(h, bad);
  assert.match(h, /Nothing here is a trade instruction/); assert.match(h, /experimental, unproven/);
});

test('the reads with no record say so (owner, 30 Dec decision 6)', () => {
  assert.deepEqual(pendingLines({ wk: { ok: false }, dfc: { record: { days: 0 } } }), ['This week (the weekly strategist): no week view has been written, so there is nothing to score.', 'The day\'s shape: nothing is scored yet.']);
  assert.match(pendingLines({ dfc: { record: { days: 3 } } })[0], /3 days scored so far, too few for a word/); assert.deepEqual(pendingLines({}), []);
  assert.match(html(build(ALL)), /Both stay folded until they have one/);
});

test('dates read as "30 Dec"; another year carries its year', () => {
  assert.equal(day('2026-12-30', NOW), '30 Dec'); assert.equal(day('2025-04-11T12:15:00Z', NOW), '11 Apr 2025'); assert.equal(day('nope', NOW), '');
});

test('the empty call panels fold to one line only when the live count is zero, and the reader\'s choice is kept', () => {
  assert.equal(emptyShut('overview', 0, {}), true); assert.equal(emptyShut('overview', 0, { overview: 'open' }), false);
  assert.equal(emptyShut('overview', 2, {}), false); assert.equal(emptyShut('overview', null, {}), false, 'never folded on a guess');
  assert.match(emptyBarHtml('overview', true), /aria-expanded="false"/); assert.match(emptyBarHtml('ana', false), /aria-expanded="true"/); assert.match(emptyBarHtml('charts', true), /No market carries a call today/);
  const ids = new Set(SURFACES.map(s => s.id)); for (const id of Object.values(EMPTY_CALLS).flat()) assert.ok(ids.has(id), id);
});

test('the records table is a registered panel of the Calls section, and Evidence week keeps its own surface', () => {
  const ids = new Set(SURFACES.map(s => s.id)); assert.ok(ids.has('panel.ov.records'));
  assert.equal(OV_SUBS.find(s => s.id === 'desk').blocks[0], 'panel.ov.records');
  const ev = STUDIES.find(s => s.id === 'evidence'); assert.equal(ev.surface, 'panel.insight.evidence'); assert.ok(ids.has(ev.surface));
  assert.match(studiesHtml(), /data-surface="panel\.insight\.evidence"/); assert.doesNotMatch(studiesHtml(id => id !== 'panel.insight.evidence'), /Evidence week/);
});

test('the styles use theme tokens only', () => { assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b/i); assert.doesNotMatch(CSS, /rgba?\(\s*\d/); });
