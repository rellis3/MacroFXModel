// Tests for js/evidenceWeek.js.   node --test js/evidenceWeek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { evidenceWeek, weekText, weekSay } from './evidenceWeek.js';
import { DESK_EVIDENCE } from './deskEvidence.js';

const E = [
  { id: 'a-null', verdict: 'null', date: '2026-12-10', domain: 'price', claim: 'Gold holds the overnight range on NFP days.', result: 'r', use: 'u' },
  { id: 'b-valid', verdict: 'validated', date: '2026-12-12', domain: 'volatility', claim: 'The cloud forecasts the rest of the range better than a clock', result: 'r', use: 'u', instruments: ['EURUSD'] },
  { id: 'c-old', verdict: 'validated', date: '2026-12-05', domain: 'price', claim: 'old', result: 'r', use: 'u' },
  { id: 'd-odd', verdict: 'mixed', date: '2026-12-12', domain: 'macro', claim: 'odd word', result: 'r', use: 'u' },
  { id: 'e-undated', verdict: 'null', claim: 'no date' },
];

test('the window is (until - days, until], newest first; a verdict outside the four words is context; counts and domains add up', () => {
  const w = evidenceWeek(E, { until: '2026-12-12', days: 7 });
  assert.equal(w.from, '2026-12-06'); assert.equal(w.to, '2026-12-12'); assert.equal(w.n, 3);
  assert.deepEqual(w.entries.map(e => e.id), ['b-valid', 'd-odd', 'a-null']);
  assert.deepEqual(w.counts, { validated: 1, null: 1, underpowered: 0, context: 1 }); assert.deepEqual(w.domains, { volatility: 1, macro: 1, price: 1 });
  assert.equal(evidenceWeek(E, { until: '2026-12-12', days: 8 }).n, 4, 'eight days reach the 5th');
  assert.match(w.text, /^3 studies banked 2026-12-06 to 2026-12-12: 1 validated, 1 null, 1 context\./); assert.match(w.text, /- a-null \[NULL\] Gold holds/);
  assert.equal(evidenceWeek(null, { until: '2026-12-12' }).n, 0); assert.match(weekText(evidenceWeek([], { until: '2026-12-12' })), /No study was banked between 2026-12-06 and 2026-12-12/);
});

test('for the ear: the count by verdict, one sentence per entry with the Evidence Book verdict word, a null said as a result', () => {
  const s = weekSay(evidenceWeek(E, { until: '2026-12-12' }), { max: 2 });
  assert.match(s[0], /^This week the desk banked 3 studies in its Evidence Book: 1 was validated, the registered gate held; 1 came back null, meaning tested and nothing found; 1 is context only/);
  assert.match(s[1], /^The desk tested whether the cloud forecasts the rest of the range better than a clock\. Verdict: validated: the registered gate held\./);
  assert.match(s[3], /1 more verdict is in the Research Log/); assert.match(s.at(-1), /A null is a result/);
  assert.doesNotMatch(s.join(' '), /has an edge|promising|real signal/i);
  assert.deepEqual(weekSay(evidenceWeek([], { until: '2026-12-12' })), ["The desk's Evidence Book banked no new study this week, so there is no new verdict to report."]);
});

test('the real Evidence Book: every entry in the last 60 days has a date, an id and a claim, and the week never throws', () => {
  const w = evidenceWeek(DESK_EVIDENCE, { until: '2026-12-13', days: 60 });
  assert.ok(w.n >= 10, `expected a busy two months, got ${w.n}`);
  for (const e of w.entries) { assert.ok(e.id && e.claim && /^\d{4}-\d{2}-\d{2}$/.test(e.date), e.id); assert.ok(['validated', 'null', 'underpowered', 'context'].includes(e.verdict)); }
  assert.ok(weekSay(w).length >= 3);
});
