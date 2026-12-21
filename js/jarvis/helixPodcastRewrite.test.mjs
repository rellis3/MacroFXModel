import assert from 'node:assert/strict';
import { needsRewrite, rewriteFixes, rewritePrompt, acceptRewrite, problemScore, pickBetter } from './helixPodcastRewrite.js';
import { CHAPTERS } from './helixPodcastCore.js';

const ok = { verdict: 'match', misled: 'none', gap: '', fix: '' };
const L = (judged, lost = []) => ({ heard: { takeaway: 't', feeling: 'calm', lost }, judged });
const clean = { context: [], claims: { items: [], error: null }, listener: L(ok) };

// the triggers: missing context (rules or claims) or a listener who did not fully get it; lost terms alone, or a clean script, do not
assert.equal(needsRewrite(clean).go, false);
assert.equal(needsRewrite({ ...clean, listener: L(ok, [{ quote: 'random walk' }, { quote: 'out-of-sample' }, { quote: 'basis points' }]) }).go, false);
assert.equal(needsRewrite({ ...clean, context: [{ id: 'fund', topic: 'funding', missing: ['the plumbing read'] }] }).go, true);
assert.equal(needsRewrite({ ...clean, claims: { items: [{ severity: 'high', problem: 'missing-context', quote: 'x' }] } }).go, true);
assert.equal(needsRewrite({ ...clean, claims: { items: [{ severity: 'high', problem: 'unsupported', quote: 'x' }] } }).go, false);
assert.equal(needsRewrite({ ...clean, listener: L({ verdict: 'partial', misled: 'none', gap: 'g' }) }).go, true);
assert.equal(needsRewrite({ ...clean, listener: L({ verdict: 'match', misled: 'mild', gap: 'g' }) }).go, true);
assert.equal(needsRewrite({ ...clean, listener: { error: 'no model key' } }).go, false);

// the fixes are targeted: the context with its figures, each serious or medium claim at its quote, the listener's gap, each lost term
const bad = { context: [{ id: 'fund', topic: 'funding', missing: ['the plumbing read'] }],
  claims: { items: [{ severity: 'high', problem: 'missing-context', quote: '22 basis points of hiking', why: 'no horizon', fix: 'say by when' }, { severity: 'low', problem: 'other', quote: 'minor' }] },
  listener: L({ verdict: 'partial', misled: 'none', gap: 'did not see why it matters', fix: 'say why in one line' }, [{ quote: 'random walk', why: 'never explained' }]) };
const fx = rewriteFixes(bad, [{ id: 'fund', topic: 'funding', note: 'SOFR-IORB at 3 bp' }]);
assert.equal(fx.length, 4);
assert.match(fx[0], /funding.*plumbing read.*SOFR-IORB at 3 bp/);
assert.match(fx[1], /22 basis points of hiking.*Fix: say by when/);
assert.match(fx[2], /did not see why it matters.*Fix: say why in one line/);
assert.match(fx[3], /"random walk".*plain words/);
assert.ok(!fx.some(f => /minor/.test(f)), 'a low-severity claim is not a fix');

// a tiny pack and script: two voices, two chapters and the programme's own sign-off
const pack = { kind: 'daily', facts: [{ seg: 'intro', say: 'Gold rose 1.2 percent and the dollar fell 0.4 percent.' }], allow: [] };
const ch1 = CHAPTERS.intro, ch2 = Object.values(CHAPTERS).find(c => c !== CHAPTERS.intro && c !== CHAPTERS.signoff);
const orig = [
  { chapter: ch1, speaker: 'TOM', text: 'Gold rose 1.2 percent today, which is a decent day for it.' },
  { chapter: ch1, speaker: 'SOPHIE', text: 'And the dollar fell 0.4 percent, so the two moved apart as they often do.' },
  { chapter: ch2, speaker: 'TOM', text: 'Prices move like a random walk most days, so one day says little.' },
  { chapter: ch2, speaker: 'SOPHIE', text: 'Right, a single day is mostly noise, not a message about tomorrow.' },
  ...Array.from({ length: 12 }, (_, i) => ({ chapter: ch2, speaker: i % 2 ? 'TOM' : 'SOPHIE', text: `Line ${'abcdefghijkl'[i]} of plain talk about how markets move from one day to the next, and why that matters.` })),
  { chapter: CHAPTERS.signoff, speaker: 'TOM', text: 'That is all for today from the programme, thanks for listening.' }];
const p = rewritePrompt(orig, pack, fx);
assert.match(p.system, /EDITING a finished script/);
assert.match(p.prompt, /WHAT TO FIX:\n1\. /);
assert.match(p.prompt, /"n":2,/);
assert.ok(!p.prompt.includes('thanks for listening'), 'the sign-off is the programme\'s, not sent');

// the reply is line edits: changed lines and added lines; everything else stays as it was
const reply = (edits = [], add = []) => ({ text: JSON.stringify({ edits, add }) });
const a = acceptRewrite(orig, reply([{ n: 2, text: 'Prices move like a random walk most days, meaning each step is a coin toss nobody can call, so one day says little.' }],
  [{ after: 2, speaker: 'SOPHIE', text: 'So a random walk is just chance, step by step, with no memory of yesterday.' }]), pack);
assert.equal(a.ok, true, a.why);
assert.equal(a.applied, 2);
assert.equal(a.segs.length, orig.length + 1);
assert.equal(a.segs[0].text, orig[0].text, 'untouched lines stay word for word');
assert.match(a.segs[3].text, /no memory of yesterday/, 'the added line sits after line 2');
assert.equal(a.segs.at(-1).chapter, CHAPTERS.signoff, 'the original sign-off is kept');
// an edit that breaks a rule on its own is left out, the good edit in the same reply is kept
const mix = acceptRewrite(orig, reply([{ n: 0, text: 'Gold rose 3.7 percent today, a big day for it.' }, { n: 3, text: 'Right, a single day is mostly noise, not a message about tomorrow, just chance.' }],
  [{ after: 1, speaker: 'TOM', text: 'Traders went short in a hurry when that happened.' }]), pack);
assert.equal(mix.ok, true, mix.why);
assert.equal(mix.applied, 1);
assert.equal(mix.reverted.length, 2);
assert.equal(mix.segs[0].text, orig[0].text);
assert.ok(!mix.segs.some(s => /short/.test(s.text)));
// a changed line must keep its numbers; an unknown speaker or line is ignored
assert.equal(acceptRewrite(orig, reply([{ n: 0, text: 'Gold rose today, which is a decent day for it, really.' }]), pack).why, 'every edit broke a rule');
assert.equal(acceptRewrite(orig, reply([{ n: 99, text: 'Nothing here to change at all today.' }], [{ after: 0, speaker: 'NOBODY', text: 'Who is this person speaking now?' }]), pack).why, 'no edits');
// refused: a cut-off reply, no JSON, no edits
assert.equal(acceptRewrite(orig, { text: JSON.stringify({ edits: [] }), stop_reason: 'max_tokens' }, pack).ok, false);
assert.equal(acceptRewrite(orig, { text: 'sorry' }, pack).why, 'no edits');
assert.equal(acceptRewrite(orig, reply(), pack).why, 'no edits');
// too long: the edits may not grow the script past 130%
assert.match(acceptRewrite(orig, reply([], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ({ after: n, speaker: 'TOM', text: 'Here is a rambling aside about how markets work in general, which goes on for quite a while and adds a great many words to the script without saying much.' }))), pack).why, /length/);

// the comparison: lower grade wins; same grade, lower score wins; a tie or a check that did not run keeps the original
assert.equal(problemScore(clean), 0);
assert.ok(problemScore(bad) > problemScore({ ...bad, context: [] }));
assert.equal(pickBetter(bad, clean).pick, 'rewrite');
assert.equal(pickBetter(bad, bad).pick, 'original');
assert.equal(pickBetter(clean, bad).pick, 'original');
const amberA = { ...clean, listener: L({ verdict: 'partial', misled: 'none', gap: 'g' }, [{ quote: 'a' }, { quote: 'b' }]) };
const amberB = { ...clean, listener: L({ verdict: 'partial', misled: 'none', gap: 'g' }) };
assert.equal(pickBetter(amberA, amberB).pick, 'rewrite');
assert.equal(pickBetter(bad, { ...clean, listener: { error: 'judge failed' } }).pick, 'original');
assert.equal(pickBetter(bad, { ...clean, claims: { items: [], error: 'timeout' } }).why, 'a check did not run on the rewrite');

console.log('helixPodcastRewrite: ok');

// ── the term bank (2026-12-21): what a learner got lost on, the bank's explanation in the fix, and what the bank does not cover yet ──
import { termsIn, glossEntry, glossAllow, claimSay, TEACH, GLOSSARY, lint as lintText, dialoguePrompt as dPrompt } from './helixPodcastCore.js';
import { lostTerms } from './helixPodcastRewrite.js';
const test = (name, fn) => { try { fn(); } catch (e) { console.error(`FAIL ${name}`); throw e; } };

test('term bank: the 21 Dec lost lines find their terms; every teaching line passes the lint', () => {
  assert.deepEqual(termsIn('futures have about 22 basis points of hiking priced for that one'), ['basis point', 'rate futures']);
  assert.deepEqual(termsIn('net bet itself is only about 2 percent of open interest'), ['open interest']);
  assert.deepEqual(termsIn('a Nasdaq momentum system that had got through an earlier screen'), ['momentum', 'screen']);
  assert.ok(termsIn('graded CONTEXT in the Evidence Book').includes('Evidence Book grade'));
  assert.deepEqual(termsIn('the usual inputs'), []);
  for (const [k, v] of Object.entries(TEACH)) { assert.ok(GLOSSARY[k], k); for (const x of [v.like, v.ask]) if (x) assert.deepEqual(lintText(x), [], `${k}: ${x}`); }
  for (const [k, v] of Object.entries(GLOSSARY)) for (const x of [v.plain, v.why]) assert.deepEqual(lintText(x), [], k);
  const g = glossEntry('basis point'); assert.match(g.like, /25 basis points/); assert.match(glossAllow(g), /4\.25/);
});

test('term bank: a lost term the bank covers gets its explanation in the rewrite fix', () => {
  const fixes = rewriteFixes({ listener: { heard: { lost: [{ quote: 'about 2 percent of open interest', why: 'big or not?' }, { quote: 'the usual inputs', why: '' }] } } });
  assert.match(fixes[0], /Use this: "open interest" is the total number of futures contracts.*everyday comparison: two numbers answer two questions/);
  assert.ok(!/Use this/.test(fixes[1]));
});

test('term bank: lostTerms splits known terms to re-teach from terms the bank lacks', () => {
  const checks = { listener: { heard: { lost: [{ quote: '22 basis points of hiking', why: 'how?' }, { quote: 'the usual inputs', why: 'which?' }, { quote: 'open interest', why: '' }] } } };
  const r = lostTerms(checks, ['basis point', 'the VIX']);
  assert.deepEqual(r.relearn, ['basis point']);
  assert.deepEqual(r.missed, [{ quote: 'the usual inputs', why: 'which?' }]);
  assert.deepEqual(lostTerms({}, []), { relearn: [], missed: [] });
});

test('claimSay: the plain line when there is one, else the shorthand taken out', () => {
  assert.equal(claimSay({ plain: 'A plain line.', claim: 'x (y)' }), 'A plain line');
  assert.equal(claimSay({ claim: 'Owner brief, Phase D for Nasdaq-100: decomposed drivers (2y, real, slope) add value beyond momentum/vol/VIX, after costs' }), 'decomposed drivers add value beyond momentum, vol and VIX, after costs');
  assert.equal(claimSay({ claim: 'The plain 9/20 EMA cross (owner 2026-12-19, a note): it works' }), 'The plain 9/20 EMA cross: it works');
  assert.ok(claimSay({ claim: 'a, '.repeat(200) }, 100).length <= 100);
});

test('prompt: glossary lines carry the comparison and the question; teaching moments capped at 3', () => {
  const pack = { kind: 'daily', plan: ['intro', 'signoff'], dayWords: 'Monday 21 December', facts: [], glossary: [glossEntry('open interest')], known: ['basis point'] };
  const pr = dPrompt(pack).prompt;
  assert.match(pr, /- open interest: .*Everyday comparison: two numbers.*A learner might ask: "So is that a big bet or not\?"/);
  assert.match(pr, /TEACHING MOMENTS: pick at most 3/);
  assert.match(pr, /basis point: one hundredth of a percentage point/);
});
