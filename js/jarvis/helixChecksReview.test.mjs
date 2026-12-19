import assert from 'node:assert/strict';
import { gradeCheck, alertText, weekReview } from './helixChecksReview.js';

const ok = { verdict: 'match', misled: 'none', gap: '', fix: '' };
const L = (judged, lost = []) => ({ heard: { takeaway: 't', feeling: 'calm', lost }, judged });
const clean = { context: [], claims: { items: [], error: null }, listener: L(ok) };

// green: every check ran and found nothing
assert.deepEqual(gradeCheck(clean), { grade: 'green', reasons: [] });
// red: a number without its context, a serious claim, or the listener got the wrong message
assert.equal(gradeCheck({ ...clean, context: [{ topic: 'funding' }] }).grade, 'red');
assert.equal(gradeCheck({ ...clean, claims: { items: [{ severity: 'high', problem: 'unsupported' }] } }).grade, 'red');
assert.equal(gradeCheck({ ...clean, listener: L({ verdict: 'partial', misled: 'serious', gap: 'heard a crisis' }) }).grade, 'red');
assert.match(gradeCheck({ ...clean, listener: L({ verdict: 'mismatch', misled: 'mild', gap: 'heard a crisis' }) }).reasons[0], /wrong message: heard a crisis/);
// amber: partly understood, a medium claim, a check that did not run, a learner lost on three terms (not a desk reader)
assert.equal(gradeCheck({ ...clean, listener: L({ verdict: 'partial', misled: 'mild' }) }).grade, 'amber');
assert.equal(gradeCheck({ ...clean, claims: { items: [{ severity: 'medium', problem: 'missing context' }] } }).grade, 'amber');
assert.equal(gradeCheck({ ...clean, claims: null }).grade, 'amber');
assert.equal(gradeCheck({ ...clean, listener: { error: 'no key' } }).grade, 'amber');
const lost3 = L(ok, [{ quote: 'gamma flip' }, { quote: 'put wall' }, { quote: 'IORB' }]);
assert.equal(gradeCheck({ ...clean, listener: lost3 }).grade, 'amber');
assert.equal(gradeCheck({ ...clean, listener: lost3 }, { audience: 'desk' }).grade, 'green');

// the alert: red only, escaped, says nothing was stopped
assert.equal(alertText({ id: 'a', what: 'x', grade: 'amber', reasons: ['r'] }), null);
const t = alertText({ id: '2026-12-21-podcast-daily', what: 'podcast <daily>', grade: 'red', reasons: ['the listener got the wrong message'] });
assert.match(t, /podcast &lt;daily&gt;/); assert.match(t, /nothing was stopped/);

// the week: counts, the terms learners got lost on more than once, claim problems, fixes
const wk = weekReview([
  { id: '2026-12-15-podcast-daily', date: '2026-12-15', kind: 'podcast-daily', what: 'podcast daily', audience: 'learner', rec: { ...clean, listener: L({ verdict: 'partial', misled: 'mild', fix: 'explain the put wall' }, [{ quote: 'Put wall.' }, { quote: 'IORB' }]) } },
  { id: '2026-12-16-podcast-daily', date: '2026-12-16', kind: 'podcast-daily', what: 'podcast daily', audience: 'learner', rec: { ...clean, listener: L(ok, [{ quote: 'put wall' }]) } },
  { id: '2026-12-16-story', date: '2026-12-16', kind: 'story', what: 'the morning story', audience: 'desk', rec: { ...clean, claims: { items: [{ severity: 'high', problem: 'missing context' }] }, listener: L(ok, [{ quote: 'put wall' }]) } },
], { from: '2026-12-15', to: '2026-12-21' });
assert.deepEqual(wk.counts, { red: 1, amber: 1, green: 1 });
assert.equal(wk.jargon[0].term.toLowerCase().replace('.', ''), 'put wall'); assert.equal(wk.jargon[0].n, 2, 'the desk reader is not counted');
assert.equal(wk.claims[0].problem, 'missing context'); assert.equal(wk.claims[0].high, 1);
assert.deepEqual(wk.fixes, [{ id: '2026-12-15-podcast-daily', fix: 'explain the put wall' }]);
assert.match(wk.text, /3 checked: 1 red, 1 amber, 1 green/); assert.match(wk.text, /Learners lost on, more than once:<\/b> Put wall\. \(2\)/);
assert.match(wk.md, /\| 2026-12-16 \| the morning story \| desk \| red \|/);
assert.match(weekReview([]).text, /Nothing was checked this week/);
console.log('helixChecksReview: ok');
