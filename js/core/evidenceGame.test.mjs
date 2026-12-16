// node js/core/evidenceGame.test.mjs — the Believe It or Bin It drill (js/core/evidenceGame.js).
// The test that matters is the redaction one: a card that states its own outcome is not a question. It runs over every entry in the book.
import assert from 'node:assert/strict';
import { DESK_EVIDENCE, shownVerdict, citable } from '../deskEvidence.js';
import * as G from './evidenceGame.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };

// ── the deck ──────────────────────────────────────────────────────────────────
const strict = G.deck(DESK_EVIDENCE);
const loose = G.deck(DESK_EVIDENCE, { loose: true });

check('the deck is big enough to play', () => {
  assert.ok(strict.length > 500, `only ${strict.length} playable cards`);
  assert.ok(loose.length > strict.length, 'loose should add the entries with no recorded power');
});

check('only settled verdicts are dealt', () => {
  assert.ok(strict.every(e => shownVerdict(e).settled), 'a reopened or unverified entry reached the deck');
  const reopened = DESK_EVIDENCE.filter(e => !shownVerdict(e).settled);
  assert.ok(reopened.length > 0, 'fixture check: the book should hold reopened entries');
  assert.ok(!strict.some(e => reopened.includes(e)));
});

check('the strict deck records a sample for every card', () => {
  assert.ok(strict.every(e => citable(e).power), 'a card with no recorded sample reached the strict deck');
});

// ── THE REDACTION GUARD ───────────────────────────────────────────────────────
check('no card leaks its own verdict', () => {
  const bad = [];
  for (const e of loose) {
    const c = G.card(e);
    const why = G.leaks(c);
    if (why.length) bad.push(`${e.id}: ${why.join(', ')}`);
  }
  assert.deepEqual(bad, [], `cards that state their own outcome:\n  ${bad.slice(0, 10).join('\n  ')}`);
});

check('no card carries the result, the use note or the power note', () => {
  const bad = [];
  for (const e of loose) {
    const json = JSON.stringify(G.card(e));
    if (e.result && json.includes(e.result.slice(0, 40))) bad.push(`${e.id}: result text`);
    if (e.use && json.includes(e.use.slice(0, 40))) bad.push(`${e.id}: use text`);
    const pw = citable(e).power;
    if (pw?.note && json.includes(String(pw.note).slice(0, 30))) bad.push(`${e.id}: power.note`);
    if (json.includes(`"verdict"`)) bad.push(`${e.id}: a verdict field`);
  }
  assert.deepEqual(bad, [], bad.slice(0, 10).join('; '));
});

check('the reveal does carry everything', () => {
  const e = strict.find(x => x.verdict === 'validated');
  const r = G.reveal(e);
  assert.equal(r.verdict, 'validated');
  assert.equal(r.result, e.result);
  assert.equal(r.use, e.use);
  assert.ok(r.tag.length > 0);
});

// ── the design card's two extractions ────────────────────────────────────────
check('periodOf reads a date range and nothing else', () => {
  assert.equal(G.periodOf({ result: 'Scored 2023-01-02 to 2026-08-21, point in time.' }), '2023-01-02 to 2026-08-21');
  assert.equal(G.periodOf({ result: 'Re-tested on bars 2016-01 to 2026-08-20 (2,497 sessions)' }), '2016-01 to 2026-08-20');
  assert.equal(G.periodOf({ result: 'nothing dated here' }), null);
  assert.equal(G.periodOf({ result: 'from 2026-08-21 to 1999' }), null, 'a backwards range is not a period');
});

check('barOf reads the pre-registered threshold', () => {
  assert.equal(G.barOf({ result: 'move +0.004 [-0.013, +0.019] against a 0.10 bar (MDE 0.025)' }), '0.10');
  assert.equal(G.barOf({ result: 'under the +0.10 ATR bar once the vol state is in' }), '+0.10 ATR', 'the bar keeps its units');
  assert.equal(G.barOf({ result: 'no threshold stated' }), null);
  assert.equal(G.barOf({ result: 'scored against the bar of 0.05 set in the prereg' }), '0.05');
});

check('most cards can state a sample and a period', () => {
  const withSample = strict.filter(e => G.card(e).sample).length;
  const withPeriod = strict.filter(e => G.card(e).period).length;
  assert.equal(withSample, strict.length, 'the strict deck should state a sample on every card');
  assert.ok(withPeriod / strict.length > 0.4, `only ${withPeriod}/${strict.length} cards state a period`);
});

// ── dealing ───────────────────────────────────────────────────────────────────
check('a date deals the same hand twice, and different dates differ', () => {
  const a = G.deal(strict, { seed: '2026-12-16', size: 8 }).map(c => c.id);
  const b = G.deal(strict, { seed: '2026-12-16', size: 8 }).map(c => c.id);
  const c = G.deal(strict, { seed: '2026-12-17', size: 8 }).map(c => c.id);
  assert.deepEqual(a, b, 'the same seed must deal the same hand');
  assert.notDeepEqual(a, c, 'a different day must deal a different hand');
  assert.equal(a.length, 8);
  assert.equal(new Set(a).size, 8, 'no card twice in a hand');
});

check('one hand never asks the same question twice', () => {
  for (const day of ['2026-12-16', '2026-12-17', '2026-12-18', '2027-01-04', '2027-03-11']) {
    const hand = G.deal(strict, { seed: day, size: 10 });
    const docs = hand.map(c => c.doc).filter(Boolean);
    assert.equal(new Set(docs).size, docs.length, `${day}: two cards off one prereg doc`);
  }
});

check('seen cards are dealt last', () => {
  // a fixture with one prereg doc each, so the hand is not trimmed by the same-question rule
  const all = Array.from({ length: 40 }, (_, i) => ({ id: `f${i}`, domain: 'macro', claim: `claim number ${i} about a thing`, doc: `forge/F${i}.md`, verdict: 'null' }));
  const seen = all.slice(0, 35).map(c => c.id);
  const hand = G.deal(all, { seed: 'x', size: 5, seen });
  assert.equal(hand.length, 5);
  assert.ok(hand.every(c => !seen.includes(c.id)), 'an unseen card was available and a seen one was dealt');
  const spill = G.deal(all, { seed: 'x', size: 8, seen });
  assert.equal(spill.length, 8, 'once the unseen run out, seen cards fill the hand');
});

check('the domain filter holds', () => {
  const hand = G.deal(strict, { seed: 'y', size: 6, domain: 'volatility' });
  assert.ok(hand.length > 0 && hand.every(c => c.domain === 'volatility'));
});

check('exclude drops a card', () => {
  const first = G.deal(strict, { seed: 'z', size: 1 })[0];
  const next = G.deal(strict, { seed: 'z', size: 1, exclude: [first.id] })[0];
  assert.notEqual(first.id, next.id);
});

// ── scoring ───────────────────────────────────────────────────────────────────
check('the Brier score is proper', () => {
  const shrug = G.scoreCall({ verdict: 'null', pick: 'null', confidence: 25 });
  assert.equal(shrug.brier, 0.75, 'four-way uniform must score 0.75');
  const sure = G.scoreCall({ verdict: 'null', pick: 'null', confidence: 99 });
  const sureWrong = G.scoreCall({ verdict: 'null', pick: 'validated', confidence: 99 });
  const hedgedWrong = G.scoreCall({ verdict: 'null', pick: 'validated', confidence: 30 });
  assert.ok(sure.brier < 0.01, 'a confident right call should score near zero');
  assert.ok(sureWrong.brier > 1.9, 'a confident wrong call should score near the maximum');
  assert.ok(sureWrong.brier > hedgedWrong.brier, 'confidence must cost something when wrong');
  assert.ok(sure.brier < shrug.brier, 'and must pay when right');
  assert.equal(sure.correct, true);
  assert.equal(sureWrong.correct, false);
});

check('confidence is clamped to the band the page offers', () => {
  assert.equal(G.scoreCall({ verdict: 'null', pick: 'null', confidence: 5 }).confidence, 25);
  assert.equal(G.scoreCall({ verdict: 'null', pick: 'null', confidence: 500 }).confidence, 99);
});

// ── the record ────────────────────────────────────────────────────────────────
check('the tally reads accuracy, calibration, streak and the misses', () => {
  const calls = [
    { id: 'a', domain: 'macro', verdict: 'null', pick: 'null', confidence: 80 },
    { id: 'b', domain: 'macro', verdict: 'validated', pick: 'null', confidence: 90 },
    { id: 'c', domain: 'price', verdict: 'context', pick: 'context', confidence: 60 },
    { id: 'd', domain: 'price', verdict: 'underpowered', pick: 'underpowered', confidence: 50 },
  ];
  const t = G.tally(calls, { base: { commonest: 'null', alwaysSame: 0.36 } });
  assert.equal(t.n, 4);
  assert.equal(t.hits, 3);
  assert.equal(t.accuracy, 0.75);
  assert.equal(t.streak, 2, 'the run of correct calls at the end');
  assert.equal(t.bestStreak, 2);
  assert.equal(t.byDomain.macro.n, 2);
  assert.equal(t.byDomain.macro.hit, 1);
  assert.equal(t.confusion['validated>null'], 1, 'the miss is recorded as true>picked');
  assert.equal(t.benchmark.word, 'null');
  assert.equal(t.edge, +(0.75 - 0.36).toFixed(4));
  const band = t.bands.find(b => b.lo === 85);
  assert.equal(band.n, 1);
  assert.equal(band.hit, 0, 'the 90% call was wrong, so that band hit 0');
});

check('the tally ignores malformed calls and an empty record', () => {
  const t = G.tally([{ id: 'x', verdict: 'nonsense', pick: 'null' }, null]);
  assert.equal(t.n, 0);
  assert.equal(t.accuracy, null);
  assert.equal(t.brier, null);
});

// ── the benchmark ─────────────────────────────────────────────────────────────
check('base rates name the word that scores most by saying it every time', () => {
  const b = G.baseRates(strict);
  assert.equal(b.n, strict.length);
  const sum = G.VERDICT_IDS.reduce((a, v) => a + b.share[v], 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, 'the shares must sum to 1');
  assert.ok(G.VERDICT_IDS.includes(b.commonest));
  assert.ok(b.alwaysSame > 0.2 && b.alwaysSame < 0.6, `implausible benchmark ${b.alwaysSame}`);
});

// ── report ────────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`evidence game: ${problems.length} FAILED`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
const b = G.baseRates(strict);
console.log(`evidence game: ok (${strict.length} playable of ${DESK_EVIDENCE.length} banked; ` +
  `benchmark "${b.commonest}" every time = ${(b.alwaysSame * 100).toFixed(0)}%; no card leaks its verdict)`);
