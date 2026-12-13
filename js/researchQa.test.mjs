// Research QA (js/researchQa.js): parsers and the six outcomes on small fixtures, plus a smoke run over real slugs.
// Run: node js/researchQa.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Q from './researchQa.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const codes = q => q.outcomes.map(o => o.code);

const PREREG = `# demo-study — does X move Y?

**Pre-registered 2026-11-01, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | \`demo-study\` |
| Data | EURUSD, GBPUSD and GOLD OANDA M1, window 2016-01-04 → 2026-08-21 (lockbox) |
| Seed | \`20261101\` |

## 1. The claim

A rise in X is followed by a wider Y over the next session. It comes from a desk habit.

## 4. Hypotheses

| # | Question | Expectation |
|---|---|---|
| a | THE GATE: mean > 0.05 sigma, both halves | Yes |

## 5. Power

| Cell | Planned n | Outcome SD | Design effect | **MDE** (80% power, the §6 α) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| main | 400 | 1.0 | 1 | 0.14 | 0.05 | UNDERPOWERED |
| S2 | 74 | 0.8 | 1 | ratio ≈ 1.30× | 1.3 | POWERED |

The minimum-n gate is at least 400 trades. The pass bar is +0.05 sigma.

## 6. Multiplicity

One scored cell. Holm not needed.

## 8. What each verdict changes

- **VALIDATED:** the page shows the Y width line.
- **NULL:** the page stops saying X widens Y.
- **UNDERPOWERED:** closed as untestable here.
`;

const MD = `# demo-study — results

Prereg: \`forge/DEMO_STUDY_PREREG.md\`. Run 2026-11-02, seed 20261101, B = 2000.

## Verdict: NULL

Mean +0.01 [-0.06, +0.08], n 412.

## Controls

Placebo (shifted dates) mean 0.00.
`;

const good = { id: 'demo-study', verdict: 'null', ranAt: '2026-11-02T10:00:00Z', seed: 20261101, B: 2000, prereg: 'forge/DEMO_STUDY_PREREG.md', bar: 0.05,
  cells: [{ name: 'main', n: 412, est: 0.01, lo: -0.12, hi: -0.02, mde: 0.04, verdict: 'null', halves: [0.01, 0.0] }], placebo: { mean: 0.0, lo: -0.05, hi: 0.05 } };
const pr = Q.parsePrereg(PREREG), md = Q.parseResultsMd(MD);
const base = { prereg: pr, preregAdd: { date: '2026-11-01T09:00:00Z', shallowRoot: false }, md, ranAt: good.ranAt, resultsAdd: { date: '2026-11-02T11:00:00Z', shallowRoot: false } };

test('prereg parser: header, sections, power table, bars, gate, instruments', () => {
  assert.equal(pr.registered, '2026-11-01');
  assert.match(pr.header['id / ledger id'], /demo-study/);
  assert.deepEqual(pr.powerTable.map(r => [r.name, r.n, r.mde, r.bar]), [['main', 400, 0.14, 0.05], ['S2', 74, 1.3, 1.3]]);
  assert.equal(pr.bars.gateN.value, 400);
  assert.equal(pr.bars.bar.value, 0.05);
  assert.deepEqual(pr.instruments.sort(), ['EURUSD', 'GBPUSD', 'GOLD']);
  assert.equal(pr.forward, false);
  assert.match(pr.changes, /stops saying/);
});

test('parseBars: "MDE (80% power" is not a number; prose bar and MDE are read with their connector', () => {
  const b = Q.parseBars('The MDE (80% power, two-sided 5%) is about 0.07R. The claimed effect is 0.14R. Pass bar: 0.05. We need at least 300 trades.');
  assert.equal(b.mde.value, 0.07); assert.equal(b.bar.value, 0.05); assert.equal(b.gateN.value, 300);
  assert.equal(Q.parseBars('bar, Q4 and the chart bar').bar, null);
});

test('loose JSON accepts NaN tokens; results walker finds blocks, controls, splits, dates', () => {
  const j = Q.parseLooseJson('{"a": NaN, "b": [1, NaN], "c": -Infinity, "n": 5}');
  assert.deepEqual(j, { a: null, b: [1, null], c: null, n: 5 });
  const blocks = Q.collectBlocks(good);
  assert.ok(blocks.find(b => b.path === 'cells.0' && b.n === 412 && b.lo === -0.12 && b.split));
  const sc = Q.scanResults({ ...good, primary: { window: ['2023-01-02', '2026-08-21'], ci: [1, 2], n: 3 }, data_end: '2026-12-03' });
  assert.deepEqual(sc.controls, ['placebo']); assert.ok(sc.splits.includes('halves'));
  assert.equal(sc.latest.date, '2026-12-03'); assert.equal(sc.B, 2000); assert.equal(sc.bar, 0.05);
});

test('RESULTS.md parser: verdict heading, run date, B, controls section; a Verdict table column when there is no heading', () => {
  assert.deepEqual(md.verdictWords, ['NULL']); assert.equal(md.run, '2026-11-02'); assert.equal(md.B, 2000); assert.equal(md.controlsSection, 'Controls');
  const t = Q.parseResultsMd('# x\n\n| Check | Verdict | Number |\n|---|---|---|\n| Q1 | **FAIL** | 71% |\n| Q2 | PASS | ok |\n');
  assert.deepEqual(t.verdictWords, ['FAIL', 'PASS']); assert.equal(t.verdictSource, 'table');
});

test('verdict word: results.json first, then a verdicts map, then RESULTS.md', () => {
  assert.equal(Q.verdictWordOf({ verdict: 'NULL' }, null).word, 'null');
  assert.equal(Q.verdictWordOf({ verdicts: { a: 'VALIDATED', b: 'UNDERPOWERED' } }, null).word, 'validated');
  assert.equal(Q.verdictWordOf({ verdicts: { a: 'FAIL' } }, null).word, null);
  assert.equal(Q.verdictWordOf({}, md).word, 'null');
  assert.equal(Q.verdictWordOf({}, null).source, 'absent');
});

test('PASS when nothing fires', () => {
  const q = Q.qaRules({ ...base, results: good });
  assert.deepEqual(codes(q), ['PASS']); assert.equal(q.verdictWord.word, 'null'); assert.equal(q.bar, 0.05);
});

test('UNDERPOWERED: null cell whose CI includes the bar, MDE above the bar, n below the registered gate', () => {
  const r = { ...good, cells: [{ name: 'main', n: 308, est: 0.01, lo: -0.06, hi: 0.08, mde: 0.09, verdict: 'null' }] };
  const q = Q.qaRules({ ...base, results: r });
  const u = q.outcomes.filter(o => o.code === 'UNDERPOWERED');
  assert.equal(u.length, 3);
  assert.deepEqual(u[0].numbers, { lo: -0.06, hi: 0.08, bar: 0.05, n: 308 });
  assert.deepEqual(u[1].numbers, { mde: 0.09, bar: 0.05, n: 308 });
  assert.deepEqual(u[2].numbers, { n: 308, gate: 400 });
});

test('UNDERPOWERED: "bar not found" is said, not guessed', () => {
  const noBar = Q.parsePrereg(PREREG.replace(/\| Pass bar \|/, '| x |').replace(/The pass bar is \+0\.05 sigma\./, ''));
  const { bar, ...rest } = good;
  const q = Q.qaRules({ ...base, prereg: noBar, results: { ...rest, cells: [{ name: 'main', n: 412, est: 0.01, lo: -0.06, hi: 0.08, verdict: 'null' }] } });
  assert.equal(q.bar, null); assert.ok(q.notes.some(n => /bar not found/.test(n)));
  assert.ok(!codes(q).includes('UNDERPOWERED'));
});

test('MISALIGNED: results before the prereg commit; scored data past the lockbox; prereg missing', () => {
  const early = Q.qaRules({ ...base, results: good, ranAt: '2026-10-30T10:00:00Z' });
  assert.ok(early.outcomes.some(o => o.code === 'MISALIGNED' && /before the prereg/.test(o.detail) && o.numbers.ranAt === '2026-10-30T10:00:00Z'));
  const late = Q.qaRules({ ...base, results: { ...good, data_end: '2026-12-03' } });
  assert.ok(late.outcomes.some(o => o.code === 'MISALIGNED' && o.numbers.latest === '2026-12-03' && o.numbers.lockbox === Q.LOCKBOX_END));
  const fwd = Q.qaRules({ ...base, prereg: Q.parsePrereg(PREREG.replace('(lockbox)', 'then a forward record from 2026-08-22')), results: { ...good, data_end: '2026-12-03' } });
  assert.ok(!codes(fwd).includes('MISALIGNED') && fwd.notes.some(n => /forward/.test(n)));
  const none = Q.qaRules({ ...base, prereg: null, preregAdd: null, results: good });
  assert.ok(none.outcomes.some(o => o.code === 'MISALIGNED' && /prereg missing/.test(o.detail)));
  // a shallow-clone root commit is not a real add date: the header date is used instead
  const shallow = Q.qaRules({ ...base, preregAdd: { date: '2026-12-10T22:24:18Z', shallowRoot: true }, results: good });
  assert.ok(!codes(shallow).includes('MISALIGNED') && shallow.notes.some(n => /shallow/.test(n)));
});

test('MISSING_CONTROL: no control block and no Controls section or mention', () => {
  const { placebo, ...noCtl } = good;
  const q = Q.qaRules({ ...base, md: Q.parseResultsMd(MD.replace(/## Controls[\s\S]*$/, '')), results: noCtl });
  assert.ok(codes(q).includes('MISSING_CONTROL'));
  assert.ok(!codes(Q.qaRules({ ...base, results: noCtl })).includes('MISSING_CONTROL'), 'the RESULTS.md Controls section is enough');
});

test('WRONG_TEST: bad or absent verdict word, no seed, CI without B, validated cell whose CI includes 0 or the bar', () => {
  const q1 = Q.qaRules({ ...base, md: null, results: { ...good, verdict: 'MIXED' } });
  assert.ok(q1.outcomes.some(o => o.code === 'WRONG_TEST' && /"MIXED"/.test(o.detail)));
  const { seed, B, ...bare } = good;
  const q2 = Q.qaRules({ ...base, md: null, results: bare });
  assert.equal(q2.outcomes.filter(o => o.code === 'WRONG_TEST').length, 2);
  const q3 = Q.qaRules({ ...base, results: { ...good, verdict: 'validated', cells: [{ name: 'main', n: 412, est: 0.03, lo: -0.01, hi: 0.07, mde: 0.04, verdict: 'validated', halves: [1, 1] }] } });
  assert.ok(q3.outcomes.some(o => o.code === 'WRONG_TEST' && /includes 0/.test(o.detail)));
  const q4 = Q.qaRules({ ...base, results: { ...good, verdict: 'validated', cells: [{ name: 'main', n: 412, est: 0.06, lo: 0.02, hi: 0.1, mde: 0.04, verdict: 'validated', halves: [1, 1] }] } });
  assert.ok(q4.outcomes.some(o => o.code === 'WRONG_TEST' && /includes the pass bar/.test(o.detail) && o.numbers.bar === 0.05));
  // a cell without its own mde or bar is not compared to a bar on another scale (surprise-size-pooled: gamma vs an uplift bar)
  const q5 = Q.qaRules({ ...base, results: { ...good, verdict: 'validated', cells: [{ name: 'main', n: 412, est: 0.06, lo: 0.02, hi: 0.1, verdict: 'validated', halves: [1, 1] }] } });
  assert.ok(!q5.outcomes.some(o => o.code === 'WRONG_TEST'));
});

test('NOT_REPLICATED: validated with a single period only', () => {
  const r = { ...good, verdict: 'validated', cells: [{ name: 'main', n: 412, est: 0.1, lo: 0.06, hi: 0.14, mde: 0.04, verdict: 'validated' }] };
  const q = Q.qaRules({ ...base, md: Q.parseResultsMd(MD.replace('NULL', 'VALIDATED')), results: r });
  assert.ok(codes(q).includes('NOT_REPLICATED'));
  assert.ok(!codes(Q.qaRules({ ...base, md: Q.parseResultsMd(MD.replace('NULL', 'VALIDATED') + '\nBoth halves positive.\n'), results: r })).includes('NOT_REPLICATED'));
});

test('findPrereg: by stem, by the results prereg path, and null for an unknown slug', () => {
  assert.equal(Q.findPrereg('swing-noise-stop', { root }), 'forge/SWING_NOISE_STOP_PREREG.md');
  assert.equal(Q.findPrereg('zzz-not-a-study', { root, results: { prereg: 'forge/RIVER_STOPS_PREREG.md' } }), 'forge/RIVER_STOPS_PREREG.md');
  assert.equal(Q.findPrereg('zzz-not-a-study', { root }), null);
});

test('smoke: runQa over three real slugs does not throw and returns outcomes with inputs', () => {
  for (const slug of ['swing-noise-stop', 'gold-night-range-breakout', 'surprise-size-pooled']) {
    const q = Q.runQa(slug, { root });
    assert.ok(q && q.id === slug && q.outcomes.length >= 1 && q.inputs.prereg, slug);
    assert.ok(q.outcomes.every(o => ['PASS', 'UNDERPOWERED', 'MISALIGNED', 'MISSING_CONTROL', 'WRONG_TEST', 'NOT_REPLICATED'].includes(o.code)));
    assert.equal(typeof Q.formatQa(q), 'string');
  }
  assert.equal(Q.runQa('zzz-not-a-study', { root }), null);
});
