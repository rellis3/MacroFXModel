// js/deskEvidencePlain.test.mjs: the Evidence Book's plain lines (js/deskEvidencePlain.js) stay safe to read out on the podcast.
// Fails on: a line for an id that no longer exists, a banned podcast word, a number the claim does not hold, an internal label, a bad length.
// A new entry with no line yet does NOT fail (the podcast falls back to the cleaned claim); it is listed so it can be added.
import assert from 'node:assert/strict';
import { DESK_EVIDENCE } from './deskEvidence.js';
import { EVIDENCE_PLAIN } from './deskEvidencePlain.js';
import { lint, numbersIn, matchNumber, allowedFrom, claimSay } from './jarvis/helixPodcastCore.js';

const byId = new Map(DESK_EVIDENCE.map(e => [e.id, e]));
const problems = [];
for (const [id, plain] of Object.entries(EVIDENCE_PLAIN)) {
  const e = byId.get(id);
  if (!e) { problems.push(`${id}: no Evidence Book entry has this id (renamed or removed? move or delete the line)`); continue; }
  const p = String(plain);
  if (p.length < 30 || p.length > 300) problems.push(`${id}: length ${p.length} (30 to 300)`);
  const l = lint(p); if (l.length) problems.push(`${id}: banned word ${l.map(x => `"${x.match}"`).join(', ')}`);
  // the claim's numbers read loosely too: shorthand like ±14bp, p80, 4h or 0.05R holds digits the podcast reader skips
  const base = allowedFrom({ facts: [{ say: e.claim }] });
  const loose = [...String(e.claim).matchAll(/\d+(?:\.\d+)?/g)].map(m => +m[0]);
  const allowed = { values: [...new Set([...base.values, ...loose])], times: base.times };
  const bad = numbersIn(p).filter(n => !matchNumber(n, allowed));
  if (bad.length) problems.push(`${id}: number not in the claim: ${bad.map(n => n.raw).join(', ')}`);
  if (/\.(?:js|md|py|json|csv)\b|\w_\w|\b[VEH]\d\b|\bp\d{2}\b/.test(p)) problems.push(`${id}: internal label in "${p.slice(0, 80)}"`);
  if (/\.\s*$/.test(p)) problems.push(`${id}: ends with a full stop (it is read inside a sentence)`);
}
assert.deepEqual(problems, [], `deskEvidencePlain.js:\n${problems.join('\n')}`);

// the podcast uses the line
const some = DESK_EVIDENCE.find(e => EVIDENCE_PLAIN[e.id]);
assert.equal(claimSay(some, 300), EVIDENCE_PLAIN[some.id].length <= 300 ? EVIDENCE_PLAIN[some.id].replace(/[.;:,]+$/, '') : claimSay(some, 300));

const missing = DESK_EVIDENCE.filter(e => !EVIDENCE_PLAIN[e.id]).map(e => e.id);
console.log(`deskEvidencePlain: ok (${Object.keys(EVIDENCE_PLAIN).length} lines${missing.length ? `; ${missing.length} entries have no plain line yet: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ', ...' : ''}` : ''})`);
