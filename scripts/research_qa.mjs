#!/usr/bin/env node
// Research QA over one study (research-protocol step 4.5): does the result say something that can be interpreted?
// It never judges whether the hypothesis is true.
//
//   node scripts/research_qa.mjs <slug> [--write] [--json]
//
// Reads forge/<STEM>_PREREG.md (or the `prereg` path in results.json), analysis/output/<slug>/results.json and RESULTS.md,
// and the git first-commit dates of both. Prints one line per outcome (PASS, UNDERPOWERED, MISALIGNED, MISSING_CONTROL,
// WRONG_TEST, NOT_REPLICATED; several may apply) with the numbers behind it, then the inputs it found.
// --json prints the object; --write saves analysis/output/<slug>/QA.json. Exit 0 always, except 2 when the slug has no
// results at all. A QA.json carrying MISALIGNED or WRONG_TEST blocks banking as validated (SKILL.md, step 4.5).
// Rules and parsers: js/researchQa.js (tested in js/researchQa.test.mjs).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runQa, formatQa } from '../js/researchQa.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const slug = args.find(a => !a.startsWith('--'));
if (!slug) { console.error('usage: node scripts/research_qa.mjs <slug> [--write] [--json]'); process.exit(2); }

const q = runQa(slug, { root: ROOT });
if (!q) { console.error(`no results for ${slug}: analysis/output/${slug}/results.json and RESULTS.md are both missing`); process.exit(2); }

if (args.includes('--json')) console.log(JSON.stringify(q, null, 2));
else console.log(formatQa(q));
if (args.includes('--write')) {
  const out = path.join(ROOT, 'analysis/output', slug, 'QA.json');
  writeFileSync(out, JSON.stringify(q, null, 2) + '\n', 'utf8');
  console.log(`wrote analysis/output/${slug}/QA.json`);
}
