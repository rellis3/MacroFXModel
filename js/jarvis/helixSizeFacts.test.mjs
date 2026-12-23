// node js/jarvis/helixSizeFacts.test.mjs: Helix's core facts carry the reads the terminal shows (owner 2026-12-23), and nothing when there is nothing to say.
import assert from 'node:assert/strict';
import { coreFacts, factLines, factsPrompt, jobsFacts } from './helixConsistency.js';
const now = Date.parse('2026-12-06T07:00:00Z');
const size = { ok: true, stale: false, data: { line: 'Bigger-day signals: 0 of 3 on (closes of 4 Dec)', words: 'No tested reason to expect more than the usual range.', on: 0, n: 3 } };
const nqRates = { ok: true, stale: false, data: { line: "Rates explain 6% of Nasdaq's moves over 120 days (to 4 Dec): not trading on rates right now", sharePct: 6, date: '2026-12-04' } };
const jobs = { ok: true, countries: { US: [{ at: '2026-12-04T13:30:00.000Z', ccy: 'USD', score: -0.27, text: 'US jobs report: weaker than expected (-0.27), mixed.' }], AU: [{ at: '2026-11-13T00:30:00.000Z', ccy: 'AUD', score: 0.2, text: 'Australia jobs report: stronger.' }] } };
const f = coreFacts({ date: '2026-12-06', size, nqRates, jobs, now }), L = factLines(f).join('\n'), P = factsPrompt(f, { published: true });
for (const t of [L, P]) { assert.match(t, /0 of 3 on \(closes of 4 Dec\)/); assert.match(t, /Rates explain 6%/); assert.match(t, /weaker than expected \(-0\.27\), mixed\. Printed 4 December/); assert.ok(!/Australia/.test(t), 'a report older than three days is not news'); }
assert.match(P, /never which way/); assert.match(P, /no other index/); assert.match(P, /not what markets do next/); assert.ok(!/\b(?:buy|sell|go long|go short)\b/i.test(P));
assert.deepEqual(jobsFacts(jobs, now + 4 * 864e5), []); assert.deepEqual(jobsFacts(jobs), [], 'no clock, no claim that it is recent'); assert.deepEqual(jobsFacts(null, now), []);
// nothing given: the facts are exactly what they were
assert.deepEqual(Object.keys(coreFacts({ date: 'd' })), ['v', 'date', 'risk', 'credit', 'ranges', 'rates', 'grades']); assert.equal(coreFacts({ nqRates: { ...nqRates, stale: true } }).nqRates, undefined, 'an old read is not quoted');
console.log('helix size facts: ok');
