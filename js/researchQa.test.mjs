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
  assert.deepEqual(u[0].numbers, { lo: -0.06, hi: 0.08, bar: 0.05, n: 308, mde: 0.09 });
  assert.deepEqual(u[1].numbers, { mde: 0.09, bar: 0.05, n: 308, hi: 0.08 });
  assert.deepEqual(u[2].numbers, { n: 308, gate: 400 });

  // The MDE is what the design COULD have found; the realised interval is what it DID find. When the CI's upper bound is below the
  // bar the useful effect is ruled out, so power is not the story however the MDE came out (dbp-without-v1, read by hand 2026-12-13).
  const ruled = Q.qaRules({ ...base, results: { ...good, cells: [{ name: 'main', n: 7677, est: -0.012, lo: -0.047, hi: 0.026, mde: 0.0526, verdict: 'null' }] } });
  assert.ok(!codes(ruled).includes('UNDERPOWERED'), 'a CI that excludes the bar is stronger evidence than the MDE');
  assert.ok(ruled.notes.some(n => /the useful effect IS ruled out; power not flagged/.test(n)));
  // and when the interval does NOT rule the bar out, the line says whether the prereg's own power rule was met, so the reader can see which standard is in play
  const grey = Q.qaRules({ ...base, results: { ...good, cells: [{ name: 'A60', n: 1203, est: 0.092, lo: 0.028, hi: 0.163, bar: 0.15, mde: 0.14, verdict: 'null' }] } }).outcomes.find(o => o.code === 'UNDERPOWERED');
  assert.match(grey.detail, /the prereg's own power rule \(MDE 0\.14 below the bar\) was met/);
  assert.match(grey.detail, /RULE OUT the bar or only fail to reach it is the standard to settle/);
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

test('authority: a mechanical outcome blocks only the verdict words it names; a heuristic one asks and never blocks', () => {
  assert.equal(Q.AUTHORITY_OF('MISALIGNED'), 'blocks'); assert.equal(Q.AUTHORITY_OF('UNDERPOWERED'), 'blocks'); assert.equal(Q.AUTHORITY_OF('WRONG_TEST'), 'blocks');
  assert.equal(Q.AUTHORITY_OF('MISSING_CONTROL'), 'asks'); assert.equal(Q.AUTHORITY_OF('NOT_REPLICATED'), 'asks'); assert.equal(Q.AUTHORITY_OF('PASS'), 'none');
  assert.deepEqual(Q.BLOCKS.UNDERPOWERED, ['validated', 'null'], 'a study may still be banked AS underpowered: that verdict says what happened');
  assert.deepEqual(Q.BLOCKS.MISSING_CONTROL, []);
  const q = Q.qaRules({ ...base, md: { ...md, controlsSection: null, controlMentions: 0 }, results: { id: 'demo-study', verdict: 'null', ranAt: good.ranAt, seed: 1, B: 2000, bar: 0.05, cells: [{ name: 'main', n: 412, est: 0.01, lo: -0.06, hi: 0.08, verdict: 'null' }] } });
  const by = c => q.outcomes.find(o => o.code === c);
  assert.equal(by('UNDERPOWERED').kind, 'mechanical'); assert.deepEqual(by('UNDERPOWERED').blocks, ['validated', 'null']);
  assert.equal(by('MISSING_CONTROL').kind, 'heuristic'); assert.deepEqual(by('MISSING_CONTROL').blocks, []);
  assert.match(Q.formatQa({ id: 'x', verdictWord: 'null', outcomes: q.outcomes, notes: [], inputs: {} }), /BLOCKS\s+UNDERPOWERED/);
  assert.match(Q.formatQa({ id: 'x', verdictWord: 'null', outcomes: q.outcomes, notes: [], inputs: {} }), /asks\s+MISSING_CONTROL/);
  assert.match(Q.formatQa({ id: 'x', verdictWord: 'underpowered', outcomes: q.outcomes, notes: [], inputs: {} }), /noted\s+UNDERPOWERED/, 'banking it as underpowered is not blocked');
  assert.match(Q.formatQa({ id: 'x', verdictWord: 'underpowered', outcomes: q.outcomes, notes: [], inputs: {} }), /nothing blocks the bank/);
});

test('a prereg exempts itself from a check with a reason: the outcome is still reported, carries the reason and stops blocking', () => {
  const ex = Q.parseQaExemptions('**QA exemption:** LOCKBOX — owner rule: this study tracks live data past the cut on purpose');
  assert.deepEqual(ex.exemptions, [{ code: 'MISALIGNED', reason: 'owner rule: this study tracks live data past the cut on purpose' }]);
  assert.deepEqual(Q.parseQaExemptions('- QA exemptions: CONTROL - the benchmark is the clock itself, named in §4; REPLICATION - one market only, said in §6').exemptions.map(e => e.code), ['MISSING_CONTROL', 'NOT_REPLICATED']);
  assert.deepEqual(Q.parseQaExemptions('QA exemption: MISALIGNED').bad, ['MISALIGNED (no reason given)'], 'a bare code is refused: a reason is the point');
  assert.deepEqual(Q.parseQaExemptions('QA exemption: BANANA - because I say so').bad, ['BANANA']);
  assert.deepEqual(Q.parseQaExemptions('nothing here'), { exemptions: [], bad: [] });
  const prereg = Q.parsePrereg(`${PREREG}\n\n**QA exemption:** LOCKBOX — owner rule "analysis shows all data" (2026-12)\n`);
  assert.deepEqual(prereg.qaExemptions, [{ code: 'MISALIGNED', reason: 'owner rule "analysis shows all data" (2026-12)' }]);
  const q = Q.qaRules({ ...base, prereg, results: { ...good, data_end: '2026-12-03' } });
  const m = q.outcomes.find(o => o.code === 'MISALIGNED');
  assert.ok(m, 'the fact is still reported: hiding it would read as if the check never fired');
  assert.deepEqual(m.blocks, []); assert.match(m.exemption, /analysis shows all data/);
  assert.ok(q.notes.some(n => /MISALIGNED is exempted by the prereg/.test(n)));
  assert.match(Q.formatQa({ id: 'x', verdictWord: 'null', outcomes: q.outcomes, notes: q.notes, inputs: {} }), /exempt\s+MISALIGNED/);
  const bad = Q.qaRules({ ...base, prereg: Q.parsePrereg(`${PREREG}\n\nQA exemption: BANANA - no such code\n`), results: good });
  assert.ok(bad.notes.some(n => /cannot read: BANANA/.test(n)));
});

test('PASS never reads as a tick', () => {
  const q = Q.qaRules({ ...base, results: good });
  assert.deepEqual(codes(q), ['PASS']);
  assert.match(q.outcomes[0].detail, /NOT that the result is sound/);
});

// The sweep of 2026-12-13 (plans/RESEARCH_QA_SWEEP.md) ran the pass over 386 studies and a sample of what it stopped was read by
// hand. Six classes of fire turned out to be the pass misreading the files, not a fault in the study. Each is pinned here.
test('what the back-catalogue sweep found the pass reading wrongly', () => {
  // 1. The data rules ask for end='2026-08-22' and London dates <= 2026-08-21, so a scored end of exactly 2026-08-22 is the bound itself.
  const edge = Q.qaRules({ ...base, results: { ...good, data_end: '2026-08-22' } });
  assert.ok(!codes(edge).includes('MISALIGNED'), 'the exclusive end is not data past the cut');
  assert.ok(edge.notes.some(n => /exclusive end/.test(n)));

  // 2. A date under a coverage key is how far a DATA FILE reaches, at any depth, and says nothing about what was scored.
  const cov = Q.qaRules({ ...base, results: { ...good, events_covered_to: '2026-11-11', cells: [{ name: 'main', coverage: { NG: ['2004-01-05', '2026-12-04'] }, n: 400, est: 0.01, lo: -0.02, hi: 0.04, verdict: 'null' }] } });
  assert.ok(!codes(cov).includes('MISALIGNED'), 'events_covered_to and cells.N.coverage.* are not scored dates');

  // 3. A prereg that registers a holdout of post-cut sessions has registered scoring past the lockbox (the one-shot evaluation).
  const hold = Q.parsePrereg(PREREG.replace('| Data |', '| Holdout | London sessions **2026-08-24 → 2026-11-18** |\n| Data |'));
  assert.equal(hold.forward, true);
  assert.ok(!codes(Q.qaRules({ ...base, prereg: hold, results: { ...good, data_end: '2026-11-18' } })).includes('MISALIGNED'));
  const ends = Q.parsePrereg(PREREG.replace('| Data |', '| Note | Ends at the lockbox |\n| Data |'));
  assert.equal(ends.forward, false, '"ends at the lockbox" must not read as a registered holdout');

  // 4. With a pass bar of zero, a null whose CI contains zero is the verdict, not a contradiction.
  const zero = Q.qaRules({ ...base, results: { ...good, bar: 0, cells: [{ name: 'main', n: 400, est: 0.01, lo: -0.11, hi: 0.13, verdict: 'NULL' }] } });
  assert.ok(!codes(zero).includes('UNDERPOWERED'));
  assert.ok(zero.notes.some(n => /pass bar is 0/.test(n)));

  // 5. A prereg carries a date and a run a timestamp: under a day apart they cannot be ordered.
  const sameDay = Q.qaRules({ ...base, preregAdd: { date: '2026-11-02T18:00:00Z', shallowRoot: false }, ranAt: '2026-11-02T10:00:00Z' });
  assert.ok(!codes(sameDay).includes('MISALIGNED'));
  assert.ok(sameDay.notes.some(n => /cannot be ordered/.test(n)));
  const realOrder = Q.qaRules({ ...base, preregAdd: { date: '2026-11-05T09:00:00Z', shallowRoot: false }, ranAt: '2026-11-02T10:00:00Z' });
  assert.ok(codes(realOrder).includes('MISALIGNED'), 'three days early still blocks');

  // 6. When the prereg's gate registers the ESTIMATE against the bar, a CI that reaches below the bar asks a question, it does not break the rule.
  const estGate = Q.parsePrereg(PREREG.replace('## 4.', '## 4. Gate\n\nTHE GATE (per cell): (c1) Holm p < 0.05; (c2) estimate ≥ the pass bar; (c3) positive in both halves\n\n## 4x.'));
  const strong = { ...good, verdict: 'validated', cells: [{ name: 'main', n: 408, est: 0.104, lo: 0.0735, hi: 0.1338, bar: 0.085, mde: 0.054, verdict: 'validated' }] };
  const asked = Q.qaRules({ ...base, prereg: estGate, results: strong }).outcomes.find(o => o.code === 'WRONG_TEST');
  assert.ok(asked, 'the fact is still reported'); assert.deepEqual(asked.blocks, []); assert.match(asked.detail, /registered the ESTIMATE/);
  const noGate = Q.qaRules({ ...base, results: strong }).outcomes.find(o => o.code === 'WRONG_TEST' && /CI includes the pass bar/.test(o.detail));
  assert.ok(noGate && noGate.blocks.length, 'with no such rule registered, the CI reaching below the bar still blocks');
});
