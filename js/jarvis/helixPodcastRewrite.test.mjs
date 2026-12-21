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
  { chapter: CHAPTERS.signoff, speaker: 'TOM', text: 'That is all for today from the programme, thanks for listening.' }];
const p = rewritePrompt(orig, pack, fx);
assert.match(p.system, /REVISING a finished script/);
assert.match(p.prompt, /WHAT TO FIX:\n1\. /);
assert.ok(!p.prompt.includes('thanks for listening'), 'the sign-off is the programme\'s, not sent');

const reply = segs => ({ text: JSON.stringify({ segments: segs }) });
const own = orig.slice(0, 4);
const better = [...own.slice(0, 2), { ...own[2], text: 'Prices move like a random walk most days, meaning each step is a coin toss nobody can call, so one day says little.' }, own[3]];
const a = acceptRewrite(orig, reply(better), pack);
assert.equal(a.ok, true, a.why);
assert.equal(a.segs.at(-1).chapter, CHAPTERS.signoff, 'the original sign-off is kept');
// refused: a number not in the pack, a number dropped, the chapters changed, a cut-off reply, no lines
assert.equal(acceptRewrite(orig, reply([{ ...own[0], text: 'Gold rose 3.7 percent today, a big day for it.' }, ...own.slice(1)]), pack).ok, false);
assert.match(acceptRewrite(orig, reply([{ ...own[0], text: 'Gold rose today, which is a decent day for it, really.' }, ...own.slice(1)]), pack).why, /numbers dropped/);
assert.equal(acceptRewrite(orig, reply(own.map(s => ({ ...s, chapter: ch1 }))), pack).why, 'the chapters changed');
assert.equal(acceptRewrite(orig, { text: JSON.stringify({ segments: better }), stop_reason: 'max_tokens' }, pack).ok, false);
assert.equal(acceptRewrite(orig, { text: 'sorry' }, pack).why, 'no lines');

// a stray banned word in one sentence (21 Dec: one "short" threw a whole rewrite away): that sentence is dropped, the rest of the rewrite is kept
const long = Array.from({ length: 14 }, (_, i) => ({ chapter: i < 7 ? ch1 : ch2, speaker: i % 2 ? 'SOPHIE' : 'TOM', text: i === 0 ? 'Gold rose 1.2 percent today, which is a decent day for it.' : i === 1 ? 'And the dollar fell 0.4 percent, so the two moved apart.' : `Line ${'abcdefghijkl'[i - 2]} of plain talk about how markets move from day to day.` }));
const longOrig = [...long, orig.at(-1)];
const stray = long.map((s, i) => (i === 5 ? { ...s, text: `${s.text} Traders went short in a hurry.` } : i === 9 ? { ...s, text: `${s.text} A random walk means each step is a coin toss.` } : s));
const rep = acceptRewrite(longOrig, reply(stray), pack);
assert.equal(rep.ok, true, rep.why);
assert.equal(rep.repaired.sentencesDropped, 1);
assert.ok(!rep.segs.some(s => /short/.test(s.text)) && rep.segs.some(s => /coin toss/.test(s.text)));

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
