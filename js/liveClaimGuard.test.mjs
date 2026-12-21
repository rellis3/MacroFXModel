// Live surfaces must not assert what the ledger has tested and rejected.
//   node js/liveClaimGuard.test.mjs
//
// Why this exists (2026-12-17). js/lessonEvidence.test.mjs keeps the THEORY LAB
// honest: every verdict box there cites a real id in js/deskEvidence.js. Nothing
// did the same for the surfaces the desk actually reads — today.html, the Helix
// bundle, the terminal, the risk cards, the scan tooltips, the alert text. So a
// caption could contradict a banked verdict indefinitely and no test complained.
//
// It had. `credit-leads-equities` was banked NULL on 2026-10-19 (22 years of
// Moody's spreads, 1-20 sessions, direction AND vol; its `use` field says in
// terms "Never write that credit 'moves first'"), and five live surfaces still
// said credit leads equities — a risk-card caption in js/render.js, a tooltip in
// today.html, two scan descriptions in js/marketScan.js, the credit regime alert
// in server.js and a strategy-book blurb in hub.html. Two OTHER places on the
// same pages stated the null correctly, so the repo was arguing with itself. An
// outside course asserting the same folklore is what surfaced it.
//
// The rule: if a live surface uses one of the phrases below, the SAME LINE must
// also carry a refutation marker (the evidence id, or wording that says it does
// not lead / is not proven / is untested). Quoting the folklore in order to
// correct it is fine and is what several lines now do. Asserting it is not.
//
// Adding to BANNED is cheap and is the point: when a study comes back null and
// its `use` field says "never write X", add X here so no page can drift back.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESK_EVIDENCE } from './deskEvidence.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const byId = new Map(DESK_EVIDENCE.map(e => [e.id, e]));

// Claims a live surface may not assert. `verdicts` is the set of ledger verdicts
// that make the claim unsayable; if the id is ever re-tested to something else,
// this test fails loudly and tells you to revisit the wording, which is correct:
// a validated claim SHOULD be allowed back on the page.
const BANNED = [
  {
    id: 'credit-leads-equities',
    verdicts: ['null', 'underpowered'],
    pattern: /credit\s+(?:markets\s+|spreads\s+)?(?:typically\s+|often\s+|usually\s+)?leads?\s+(?:equit|stock|share)|credit\s+leads\s+equity|(?:lenders|credit)\s+(?:vote|move|react|see)[a-z]*\s+(?:here\s+)?(?:first|before)\s+(?:equit|shareholder|stock)|credit\s+moves?\s+first/i,
    why: 'credit-leads-equities is banked null: credit and equities move in the same window, neither first.',
  },
  {
    id: 'move-leads-vix',
    verdicts: ['null', 'underpowered'],
    // "MOVE leads VIX", "rate vol moves first", "bond vol precedes equity vol".
    // Not matched: naming the March 2023 episode, which the pages may still
    // describe as one episode so long as the line also refutes the general rule.
    // Case-SENSITIVE on the index names. An earlier /i version matched the
    // ordinary word "move" in "does one market's daily move lead another's",
    // which is the lead-lag grid's own description and asserts nothing about
    // MOVE or VIX. The index is always written MOVE; the claim is always about
    // VIX. Lower-case "move" is left alone.
    pattern: new RegExp([
      String.raw`\bMOVE\s+(?:[Ii]ndex\s+)?(?:often\s+|usually\s+|typically\s+|tends?\s+to\s+)?(?:leads?|led|precedes?|preceded|spikes?\s+before|spiked\s+before)\b`,
      String.raw`\b[Rr]ate\s+vol(?:atility)?\s+(?:often\s+|usually\s+|typically\s+|tends?\s+to\s+)?(?:leads?|led|precedes?|moves?\s+first|moved\s+first)\b`,
      String.raw`\b[Bb]ond\s+vol(?:atility)?\s+(?:often\s+|usually\s+|typically\s+|tends?\s+to\s+)?(?:leads?|led|precedes?|moves?\s+first)\b`,
      String.raw`\bleads?\s+(?:the\s+)?VIX\b`,
    ].join('|')),
    why: 'move-leads-vix is banked null (0 of 12 cells, 2002-2026 daily): bond vol and equity vol move together at +0.241, and the reverse direction is if anything stronger.',
  },
];

const SKIP_DIRS = new Set([
  'node_modules', '.git', 'cog', 'theory-lab', 'analysis', 'forge', 'education',
  'scripts', 'archive', 'scratchpad', 'test', 'tests', 'docs', 'plans', 'MD files',
  'desk-reference', 'backtest-data', 'logs', 'pine', 'safety',
]);
// The ledger itself, the study harness and this guard quote the claim by design.
// deskEvidencePlain.js restates each ledger claim for the podcast, which reads it as "the desk tested the claim that ..." with its grade: a claim, not an assertion
const SKIP_FILES = new Set(['deskEvidence.js', 'deskEvidencePlain.js', 'liveClaimGuard.test.mjs']);

// Wording that shows the line is refuting the claim rather than making it.
const REFUTES = /banked null|: null|\bnull\b|does not lead|did not lead|not a lead|no(?:t)? lead|same window|not before it|untested|not proven|not supported|reopened|moves? together/i;

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    let st;
    try { st = fs.statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (/\.(?:js|mjs|html)$/.test(name) && !/\.test\.(?:mjs|js)$/.test(name) && !SKIP_FILES.has(name)) out.push(p);
  }
  return out;
}

let failures = 0, checked = 0, refuted = 0;
const ok = (n, c, e = '') => { if (!c) { console.log(`  ✗ FAIL ${n}${e ? '\n      ' + e : ''}`); failures++; } };

// The ledger must still say what this guard assumes it says.
for (const b of BANNED) {
  const e = byId.get(b.id);
  ok(`ledger has ${b.id}`, !!e, `no entry with that id in js/deskEvidence.js`);
  if (e) {
    ok(`${b.id} verdict is one of [${b.verdicts}]`, b.verdicts.includes(e.verdict),
      `ledger now says "${e.verdict}". If it was re-tested and holds, loosen or drop this BANNED entry and let the pages say it again.`);
  }
}

for (const file of walk(root)) {
  const rel = path.relative(root, file);
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
  const lines = text.split('\n');
  for (const b of BANNED) {
    if (!b.pattern.test(text)) continue;
    lines.forEach((line, i) => {
      b.pattern.lastIndex = 0;
      if (!b.pattern.test(line)) return;
      checked++;
      if (REFUTES.test(line)) { refuted++; return; }
      ok(`${rel}:${i + 1} asserts "${b.id}"`, false,
        `${line.trim().slice(0, 150)}\n      → ${b.why}\n      → Either reword it, or state the verdict on the same line.`);
    });
  }
}

console.log(`\nlive claim guard: ${checked} matching line(s), ${refuted} refuting the claim, ${failures} failure(s)`);
if (failures) { console.log('\nA live surface asserts something the ledger has tested and rejected.'); process.exit(1); }
console.log('✓ no live surface contradicts a banked verdict');
