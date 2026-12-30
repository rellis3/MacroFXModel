// "Are these calls any good?": what the card says at nothing, a few and many scored mornings, and that its history line is the swing book's own figures.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { recordHtml, lineText, countLine, wordOf } from './callRecordView.js';
import { recordStore, weekdayAfter } from '../core/shownCalls.js';
import { callRecordChecks } from '../jarvis/morningPanelsCheck.js';
const trades = [{ status: 'closed', entryDate: '2026-12-07', exitDate: '2026-12-29' }, { status: 'open', entryDate: '2026-12-20' }], stats = { all: { n: 32, meanSigma: -0.2, hit: 0.44 }, watch: { n: 20, meanSigma: 0.21, hit: 0.45 } };
const row = p => ({ EURUSD: { sigmaPct: 0.5, bid: p - 0.0001, ask: p + 0.0001, finL: -0.03, finS: 0.01 } });
const reads = n => { let d = '2027-01-04'; const out = []; for (let i = 0; i < n; i++) { const c = i % 2 ? 'LONG' : 'FLAT'; out.push({ date: d, am: { at: `${d}T08:01:00Z`, shown: { ok: true, engine: 'e1', calls: { EURUSD: { c, t: '-' } } }, rows: row(1.1) }, pm: { rows: row(1.101) } }); d = weekdayAfter(d, 1); } return { out, today: d }; };
const store = n => { const r = reads(n); return recordStore(r.out, { today: r.today, now: Date.parse('2027-03-01T12:00:00Z'), trades, stats }); };
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('nothing scored yet: the card says so, prints no average, and the past is history', () => {
  const r = recordStore([], { today: '2026-12-30', now: 0, trades, stats }), t = text(recordHtml(r));
  assert.match(t, /too few to judge/); assert.match(t, /nothing scored yet/); assert.match(t, /0 of 60 scored mornings/); assert.match(countLine(r), /Nothing before it is counted/);
  assert.match(t, /History, not part of the count/); assert.match(t, /32 closed, 44% won, average −0\.20 of a usual day's move before costs/); assert.match(lineText(r), /No call has been scored after costs yet/);
});
test('a few mornings: the average shows with its count, still too few, and mornings without a call are counted', () => {
  const r = store(20), t = text(recordHtml(r)); assert.equal(wordOf(r), 'few');
  assert.match(countLine(r), /^20 mornings kept since 4 Jan 2027: 10 with a call, 10 with none\./); assert.match(t, /Too few to judge: 10 of 60 scored mornings/); assert.match(t, /Won after costs 10 of 10/); assert.doesNotMatch(t, /Likely range/);
});
test('the worse word wins when the two horizons differ, and too few beats good', () => {
  const w = (a, b) => wordOf({ horizons: { day: { verdict: { word: a } }, five: { verdict: { word: b } } } });
  assert.equal(w('good', 'bad'), 'bad'); assert.equal(w('good', 'few'), 'few'); assert.equal(w('good', 'null'), 'null'); assert.equal(w('good', 'good'), 'good');
});
test('no answer is not an empty record, and no colour of profit or advice is used', () => {
  assert.match(recordHtml(null), /did not answer/); assert.match(recordHtml(undefined), /Loading/);
  assert.doesNotMatch(recordHtml(store(40)), /class="[^"]*\b(up|dn|green|red)\b/); assert.doesNotMatch(text(recordHtml(store(40))), /\b(buy|sell) now|you should/i);
});
test('the live check holds the history line to the swing book', () => {
  const rec = store(4), book = { trades, stats }; assert.deepEqual(callRecordChecks({ rec, book }).same.map(x => x.items[0].value === x.items[1].value), [true, true]);
  assert.equal(callRecordChecks({ rec, book: { trades: [{ status: 'closed', exitDate: '2026-12-30' }], stats } }).same.length, 0);
});
test('the overnight strip does not style the bare .on that marks an open session in the header', () => {
  const css = fs.readFileSync(new URL('./morning-panels.css', import.meta.url), 'utf8'); assert.doesNotMatch(css, /(^|[\s}])\.on[\s{]/m);
});
