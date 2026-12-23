// node js/core/courtroom.test.mjs — The Courtroom (js/core/courtroom.js).
// The test that matters runs over EVERY entry in the Evidence Book: the court may not say a sentence the book does not hold, may not
// overturn a verdict, and may not hand the same sentence to two sides. No network, no clock.
import assert from 'node:assert/strict';
import { DESK_EVIDENCE, shownVerdict } from '../deskEvidence.js';
import * as C from './courtroom.js';

const problems = [];
const check = (name, fn) => { try { fn(); } catch (e) { problems.push(`${name}: ${e.message}`); } };
const SAYS = C.sayPatterns();
const whitelisted = say => SAYS.some(rx => rx.test(say));
const SPEAKERS = ['judge', 'prosecution', 'defence', 'clerk'];

// ── sentences ─────────────────────────────────────────────────────────────────
check('sentences are verbatim, ordered, unique, and keep brackets whole', () => {
  const t = 'NULL. Brier skill vs. sigma-only: k 0.5 +0.06% [-0.53, +0.76]; Holm p 1.0 on all three. Shorts -0.014R (n 1,121; halves +0.026 / -0.039). Halves flip sign.';
  const s = C.sentences(t);
  assert.deepEqual(s, ['NULL.', 'Brier skill vs. sigma-only: k 0.5 +0.06% [-0.53, +0.76];', 'Holm p 1.0 on all three.', 'Shorts -0.014R (n 1,121; halves +0.026 / -0.039).', 'Halves flip sign.']);
  let at = 0; for (const p of s) { const i = t.indexOf(p, at); assert.ok(i >= 0, `"${p}" is not in order`); at = i + p.length; }
  assert.deepEqual(C.sentences(''), []); assert.deepEqual(C.sentences(null), []);
  assert.deepEqual(C.sentences('Same. Same. Other.'), ['Same.', 'Other.']);
});

// ── the piles ─────────────────────────────────────────────────────────────────
check('the keyword rules are conservative', () => {
  assert.equal(C.sideOf('All seven registered gates fail.'), 'prosecution');
  assert.equal(C.sideOf('The lift is no better than the placebo.'), 'prosecution');
  assert.equal(C.sideOf('Net +0.054R [+0.007, +0.092], both halves positive (+0.046 / +0.061).'), 'defence');
  assert.equal(C.sideOf('PASS both arms.'), 'defence');
  assert.equal(C.sideOf('Above the shuffle 95th pct, gate met, but fails halves.'), 'record', 'both sides -> the record');
  assert.equal(C.sideOf('The zero control passed (-0.16pp).'), 'record', 'a control passing is not for the claim');
  assert.equal(C.sideOf('Holm over 18 cells (0/18 pass).'), 'record');
  assert.equal(C.sideOf('HL p90 is passed 17.1% on jump days vs 8.7% otherwise;'), 'record', 'price passing a line is not a test passing');
  assert.equal(C.sideOf('The interval is not statistically significant.'), 'prosecution', '"not significant" must not read as "significant"');
  assert.equal(C.sideOf('NULL.'), 'record'); assert.equal(C.sideOf('UNDERPOWERED.'), 'record'); assert.equal(C.sideOf('FAIL.'), 'record');
  assert.equal(C.sideOf('1,550 sessions, 2020 to 2026.'), 'record');
  assert.equal(C.sideOf('+1.35pp [-1.09, +4.16] on 659 real sites.'), 'prosecution', 'a signed interval that spans zero counts against');
  assert.equal(C.sideOf('Mean +6.70 [+3.64, +9.92] on 2,036 trades.'), 'defence', 'a signed interval clear of zero counts for');
  assert.equal(C.sideOf('Net -0.086R [-0.105, -0.065] on 2,990 trades.'), 'record', 'wholly below zero: the text cannot say which side');
  assert.equal(C.sideOf('Ext 1.019 [1.003, 1.036], halves 1.024 / 1.011.'), 'record', 'an unsigned (ratio) interval is not about zero');
  assert.equal(C.sideOf('FX +0.2 [+0.1, +0.3], indices -0.1 [-0.4, +0.2].'), 'record', 'mixed intervals: the record');
});

// ── THE HARD TEST: every entry in the book ────────────────────────────────────
let beats = 0, quotes = 0, exhibits = 0;
const tally = { prosecution: 0, defence: 0, record: 0 };
check(`all ${DESK_EVIDENCE.length} entries: verbatim quotes, the book's verdict, no sentence in two piles`, () => {
  assert.ok(DESK_EVIDENCE.length > 900, 'fixture check: the book should hold about 1,000 entries');
  const bad = [];
  for (const e of DESK_EVIDENCE) {
    const c = C.buildCase(e), sv = shownVerdict(e), fail = m => bad.push(`${e.id}: ${m}`);
    // the verdict is the shown verdict, always
    if (c.verdict.word !== sv.word || c.verdict.settled !== sv.settled || c.verdict.banked !== sv.banked) fail(`verdict ${c.verdict.word} is not the shown ${sv.word}`);
    if (!C.VERDICT_WORDS.includes(c.verdict.word)) fail(`unknown verdict word ${c.verdict.word}`);
    if (c.reasons !== e.use) fail('the reasons are not the use text');
    if (c.charge !== e.claim) fail('the charge is not the claim');
    // piles: every sentence from the result, once
    const all = [...c.piles.prosecution, ...c.piles.defence, ...c.piles.record];
    if (new Set(all).size !== all.length) fail('a sentence sits in two piles');
    for (const s of all) if (!e.result.includes(s)) fail(`pile sentence not in the result: "${s.slice(0, 60)}"`);
    if (all.length !== C.sentences(e.result).length) fail('a result sentence was dropped');
    for (const k of Object.keys(tally)) tally[k] += c.piles[k].length;
    // cross-examination: seven checks, each one of two words, each quote verbatim
    if (c.checks.length !== C.CHECKS.length) fail('a check is missing');
    for (const k of c.checks) {
      if (k.status !== C.ON_RECORD && k.status !== C.NOT_STATED) fail(`check ${k.id} has status "${k.status}"`);
      if ((k.status === C.ON_RECORD) !== (k.quote != null)) fail(`check ${k.id}: status and quote disagree`);
      if (k.quote != null && ![e.claim, e.result, e.use, e.doc].some(t => typeof t === 'string' && t.includes(k.quote))) fail(`check ${k.id} quotes text the entry does not hold`);
    }
    // the script
    const sc = C.script(c), own = [e.claim, e.result, e.use, e.doc].filter(t => typeof t === 'string');
    let verdictBeats = 0, voteAt = -1, verdictAt = -1, lastN = 0;
    sc.forEach((b, i) => {
      beats++;
      if (!SPEAKERS.includes(b.speaker)) fail(`beat ${i}: speaker "${b.speaker}"`);
      if (!whitelisted(b.say)) fail(`beat ${i}: "${b.say}" is not a fixed phrase`);
      if (b.text !== (b.quote ? `${b.say} ${b.quote}` : b.say)) fail(`beat ${i}: text is not say + quote`);
      if (b.quote != null) {
        quotes++;
        if (b.kind === 'audit-note') { if (b.quote !== sv.note) fail(`beat ${i}: the audit note is not the book's`); }
        else if (!own.some(t => t.includes(b.quote))) fail(`beat ${i}: quote is not in the entry: "${b.quote.slice(0, 60)}"`);
      }
      for (const x of [b.exhibit, ...(b.exhibits ?? [])].filter(Boolean)) {
        exhibits++;
        if (x.n !== ++lastN) fail(`beat ${i}: exhibit numbers are not 1, 2, 3 ...`);
        if (!e.result.includes(x.text)) fail(`beat ${i}: exhibit ${x.n} is not in the result`);
        if (!c.piles[x.side]?.includes(x.text)) fail(`beat ${i}: exhibit ${x.n} is not in the ${x.side} pile`);
        if (b.exhibit && b.speaker !== (x.side === 'record' ? 'clerk' : x.side)) fail(`beat ${i}: the ${b.speaker} read a ${x.side} exhibit`);
      }
      if (b.kind === 'vote') voteAt = i;
      if (b.kind === 'verdict') { verdictBeats++; verdictAt = i; if (b.say !== C.SAY.verdict(sv.word)) fail(`the gavel says "${b.say}", the book shows ${sv.word}`); if (b.speaker !== 'judge') fail('the verdict is not read by the judge'); }
    });
    if (lastN !== all.length) fail(`${all.length} sentences but ${lastN} exhibits`);
    if (verdictBeats !== 1) fail(`${verdictBeats} verdict beats`);
    if (!(voteAt >= 0 && voteAt < verdictAt)) fail('the vote does not come before the gavel');
    if (sc.slice(0, verdictAt).some(b => b.quote && e.use && b.quote === e.use)) fail('the reasons are read before the verdict');
  }
  assert.deepEqual(bad, [], `${bad.length} problems, first:\n  ${bad.slice(0, 12).join('\n  ')}`);
});

check('reopened entries are read as UNCONFIRMED, never as their banked word', () => {
  const reopened = DESK_EVIDENCE.filter(e => !shownVerdict(e).settled);
  assert.ok(reopened.length > 0, 'fixture check: the book should hold reopened entries');
  for (const e of reopened) {
    const c = C.buildCase(e), sc = C.script(c);
    assert.equal(c.verdict.word, 'UNCONFIRMED');
    assert.ok(sc.some(b => b.kind === 'audit-note' && b.quote === shownVerdict(e).note), `${e.id}: the audit note is not read`);
    assert.deepEqual(C.addVote({}, c, 'NULL'), {}, 'an unconfirmed case must not be scored');
  }
});

check('script() adds nothing and is repeatable', () => {
  const e = DESK_EVIDENCE.find(x => x.id === 'day-type-expansion-fx') ?? DESK_EVIDENCE[0];
  assert.deepEqual(C.script(C.buildCase(e)), C.script(C.buildCase(e)));
  const c = C.buildCase({ id: 'x', verdict: 'null', claim: 'A claim', result: '', use: '' });
  const sc = C.script(c);
  assert.ok(sc.some(b => b.say === C.SAY.prosNone) && sc.some(b => b.say === C.SAY.defNone) && sc.some(b => b.say === C.SAY.reasonsNone), 'an empty result must be said to be empty');
  assert.ok(sc.every(b => whitelisted(b.say)));
});

// ── the inquest ───────────────────────────────────────────────────────────────
// Fixture papers in the shape of GET /api/library/paper?id= (js/paperCatalog.js joinCatalog + pickNotes). The texts are test fixtures, not library content.
const paper = {
  id: 'ssrn:0000001', title: 'A fixture anomaly', authors: ['A. Author', 'B. Author'], year: 2011, venue: 'Fixture Journal', readFrom: 'full text',
  notes: { claim: 'A fixture signal predicts next-month currency returns.', mechanism: 'Slow-moving capital.', data: { market: 'G10 FX', period: '1990-2010', frequency: 'monthly' },
    method: 'Portfolio sorts. Results are gross of trading costs.', effect: 'A spread of 4% a year in sample.', outOfSample: 'no', costs: 'no',
    relevance: 'Related to the carry sleeve.', stance: 'sceptical', caveats: 'The effect weakened after publication. The sample ends in 2010, before the zero lower bound.', testHere: 'Sort the dollar pairs monthly.' },
};
const nullTest = DESK_EVIDENCE.find(e => shownVerdict(e).settled && e.verdict === 'null');
const validTest = DESK_EVIDENCE.find(e => shownVerdict(e).settled && e.verdict === 'validated');

const inquestOk = (q, p, related) => {
  const noteStrings = Object.values(p?.notes ?? {}).filter(v => typeof v === 'string');
  const own = [...noteStrings, ...related.flatMap(e => [e.claim, e.result, e.use])];
  for (const c of q.causes) {
    assert.ok(C.CAUSES.some(k => k.id === c.id), `unknown cause ${c.id}`);
    assert.ok(c.exhibits.length > 0, `cause ${c.id} is stated without an exhibit`);
    for (const x of c.exhibits) {
      assert.ok(x.source === 'notes' || x.source === 'evidence');
      if (x.source === 'notes') assert.ok(noteStrings.some(t => t.includes(x.text)), `exhibit is not in the desk notes: "${x.text}"`);
      else assert.ok(related.some(e => e.id === x.id && (e.result.includes(x.text) || e.use.includes(x.text))), `exhibit is not in the related entry: "${x.text.slice(0, 50)}"`);
    }
  }
  const sc = C.script(q);
  for (const b of sc) {
    assert.ok(SPEAKERS.includes(b.speaker)); assert.ok(whitelisted(b.say), `"${b.say}" is not a fixed phrase`);
    if (b.quote != null) assert.ok(own.some(t => t.includes(b.quote)), `inquest quote is not from the notes or a related entry: "${b.quote.slice(0, 50)}"`);
    if (b.cause && b.exhibit) assert.ok(q.causes.find(c => c.id === b.cause).exhibits.some(x => x.text === b.exhibit.text));
  }
  assert.equal(sc.filter(b => b.kind === 'ruling').length, 1); assert.equal(sc.at(-1).kind, 'ruling');
  assert.equal(sc.at(-1).say, C.SAY.iRuling(C.RULINGS[q.ruling.id]));
  return sc;
};

check('an inquest with no desk test is open: a hypothesis, not a finding', () => {
  const q = C.buildInquest(paper, []);
  assert.equal(q.ruling.id, 'open'); assert.match(q.ruling.text, /^open: a hypothesis, not a finding\.$/); assert.equal(q.ruling.hypothesis, true);
  const ids = q.causes.map(c => c.id);
  assert.ok(ids.includes('arbitraged') && ids.includes('never-real') && ids.includes('costs') && ids.includes('regime'), `causes found: ${ids}`);
  assert.ok(!ids.includes('too-small'), 'no line supports "too small", so it must not be listed');
  inquestOk(q, paper, []);
});

check('no exhibit, no cause', () => {
  const bare = { id: 'p2', title: 'Bare', notes: { claim: 'Something predicts something. The effect weakened after publication.', effect: 'A coefficient of 0.3.', outOfSample: 'yes', costs: 'yes' } };
  const q = C.buildInquest(bare, []);
  assert.deepEqual(q.causes, [], 'the paper\'s own claim line must not be used as an exhibit against it');
  assert.ok(inquestOk(q, bare, []).some(b => b.say === C.SAY.iNoCause));
  const none = C.buildInquest({ id: 'p3', title: 'No notes', notes: null }, []);
  assert.equal(none.hasNotes, false); assert.deepEqual(none.causes, []); assert.equal(none.ruling.id, 'open');
  assert.ok(C.script(none).some(b => b.say === C.SAY.iNoNotes));
  assert.equal(C.buildInquest(null, null).ruling.id, 'open');
});

check('related desk tests are read with their shown verdict and never called a replication', () => {
  const q = C.buildInquest(paper, [nullTest]);
  assert.equal(q.ruling.id, 'supported'); assert.match(q.ruling.text, /not replicated this paper like for like/);
  assert.equal(q.related[0].word, shownVerdict(nullTest).word);
  const sc = inquestOk(q, paper, [nullTest]);
  assert.ok(sc.some(b => b.related === nullTest.id && b.quote === nullTest.claim));
  const bare = { id: 'p2', title: 'Bare', notes: { claim: 'Something predicts something.' } };
  const r = C.buildInquest(bare, [nullTest]);
  if (!r.causes.length) assert.equal(r.ruling.id, 'noCause');
  inquestOk(r, bare, [nullTest]);
  const a = C.buildInquest(paper, [validTest]);
  assert.equal(a.ruling.id, 'alive', 'a VALIDATED related test means the premise is not established');
  inquestOk(a, paper, [validTest]);
});

check('inquests over real related entries stay verbatim (every 9th entry as the related test)', () => {
  for (let i = 0; i < DESK_EVIDENCE.length; i += 9) { const rel = DESK_EVIDENCE.slice(i, i + 3); inquestOk(C.buildInquest(paper, rel), paper, rel); }
});

// ── docket, random, votes ─────────────────────────────────────────────────────
check('the docket filters by words, domain and shown verdict', () => {
  const all = C.docket(DESK_EVIDENCE);
  assert.equal(all.length, DESK_EVIDENCE.filter(e => e.id && e.claim).length);
  assert.ok(all.every((r, i) => i === 0 || String(all[i - 1].date) >= String(r.date)), 'newest first');
  for (const d of C.DOMAINS) assert.ok(C.docket(DESK_EVIDENCE, { domain: d }).every(r => r.domain === d));
  assert.ok(DESK_EVIDENCE.every(e => C.DOMAINS.includes(e.domain)), 'a domain is missing from DOMAINS');
  const unc = C.docket(DESK_EVIDENCE, { verdict: 'UNCONFIRMED' });
  assert.equal(unc.length, DESK_EVIDENCE.filter(e => !shownVerdict(e).settled).length);
  assert.ok(C.docket(DESK_EVIDENCE, { verdict: 'NULL' }).every(r => r.settled && r.word === 'NULL'), 'a reopened null must not be listed as NULL');
  const g = C.docket(DESK_EVIDENCE, { q: 'gold magnet' });
  assert.ok(g.length > 0 && g.every(r => /gold/i.test(`${r.id} ${r.claim} ${r.instruments}`)));
  assert.deepEqual(C.docket(DESK_EVIDENCE, { q: 'zzzz-not-a-word' }), []);
});

check('the random case is seeded', () => {
  const rows = C.docket(DESK_EVIDENCE);
  assert.equal(C.pickRandom(rows, 42).id, C.pickRandom(rows, 42).id);
  assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(s => C.pickRandom(rows, s).id)).size > 4);
  assert.equal(C.pickRandom([], 1), null);
  const r = C.rng(5); for (let i = 0; i < 200; i++) { const x = r(); assert.ok(x >= 0 && x < 1); }
});

check('votes: agreement rate and its n', () => {
  const a = C.buildCase(nullTest), b = C.buildCase(validTest);
  let v = C.addVote({}, a, 'null'); v = C.addVote(v, b, 'NULL');
  assert.deepEqual(C.agreement(v), { n: 2, agree: 1, rate: 0.5, small: true });
  v = C.addVote(v, b, 'VALIDATED'); assert.equal(C.agreement(v).agree, 2); assert.equal(C.agreement(v).n, 2, 'a second vote on a case replaces the first');
  assert.deepEqual(C.addVote(v, a, 'UNCONFIRMED'), v, 'UNCONFIRMED is not a vote');
  assert.deepEqual(C.agreement({}), { n: 0, agree: 0, rate: null, small: true }); assert.equal(C.agreement(null).n, 0);
  assert.equal(C.agreement({ x: 'junk', y: { vote: 'NULL', word: 'NULL' } }).n, 1);
});

if (problems.length) { console.error(problems.join('\n\n')); process.exit(1); }
console.log(`courtroom: ${DESK_EVIDENCE.length} cases, ${beats} beats, ${quotes} verbatim quotes, ${exhibits} exhibits (prosecution ${tally.prosecution}, defence ${tally.defence}, record ${tally.record}): ok`);
