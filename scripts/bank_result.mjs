#!/usr/bin/env node
// Draft the Evidence Book entry and POWER row for one study (research-protocol step 5).
//
//   node scripts/bank_result.mjs <slug> [--domain d] [--instruments A,B] [--write]
//
// Reads analysis/output/<slug>/results.json (+ RESULTS.md), the prereg (forge/<STEM>_PREREG.md or the results file's
// `prereg`), plans/RESEARCH_REGISTER.md and js/deskEvidence.js. Prints the entry block (for the TOP of DESK_EVIDENCE) and
// the POWER line, every guessed field marked `// CHECK: ...`. --write inserts both into js/deskEvidence.js and runs
// node js/deskEvidence.test.mjs; if that fails the file is restored (the attempt is kept in the OS temp dir).
// Refuses (exit 2) when the id is already banked, the verdict word is missing, the slug has no register row, Research QA has not run on it,
// or a mechanical QA outcome blocks the verdict it claims. A heuristic QA outcome is printed as a question, never a refusal.
// Pure draft builder: js/bankResult.js (tested in js/bankResult.test.mjs).
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDraft, insertIntoEvidence, formatDraft } from '../js/bankResult.js';
import { parseLooseJson, findPrereg, gitFirstAdd } from '../js/researchQa.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const slug = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--domain' && args[i - 1] !== '--instruments');
if (!slug) { console.error('usage: node scripts/bank_result.mjs <slug> [--domain d] [--instruments A,B] [--write]'); process.exit(2); }

const rel = p => path.join(ROOT, p);
const jsonRel = `analysis/output/${slug}/results.json`, mdRel = `analysis/output/${slug}/RESULTS.md`;
if (!existsSync(rel(jsonRel)) && !existsSync(rel(mdRel))) { console.error(`no results for ${slug}: ${jsonRel} and ${mdRel} are both missing`); process.exit(2); }
let results = null;
if (existsSync(rel(jsonRel))) { try { results = parseLooseJson(readFileSync(rel(jsonRel), 'utf8')); } catch (e) { console.error(`results.json did not parse: ${e.message}`); } }
const preregPath = findPrereg(slug, { root: ROOT, results });
const qaRel = `analysis/output/${slug}/QA.json`;   // the QA gate (2026-12-13): step 4.5 must have run, and nothing mechanical may stand against the verdict
const EVIDENCE = 'js/deskEvidence.js';
const d = buildDraft({
  slug, results, mdText: existsSync(rel(mdRel)) ? readFileSync(rel(mdRel), 'utf8') : null,
  preregText: preregPath ? readFileSync(rel(preregPath), 'utf8') : null, preregPath,
  resultsJsonPath: existsSync(rel(jsonRel)) ? jsonRel : null, resultsMdPath: existsSync(rel(mdRel)) ? mdRel : null,
  registerText: readFileSync(rel('plans/RESEARCH_REGISTER.md'), 'utf8'), evidenceSource: readFileSync(rel(EVIDENCE), 'utf8'),
  domain: flag('--domain'), instruments: flag('--instruments'), resultsFirstCommit: gitFirstAdd(existsSync(rel(jsonRel)) ? jsonRel : mdRel, ROOT),
  qa: existsSync(rel(qaRel)) ? readFileSync(rel(qaRel), 'utf8') : null,
});
console.log(formatDraft(d, slug));
if (!d.ok) process.exit(2);

if (args.includes('--write')) {
  const src = readFileSync(rel(EVIDENCE), 'utf8');
  const backup = path.join(os.tmpdir(), `deskEvidence.before-${slug}-${Date.now()}.js`);
  copyFileSync(rel(EVIDENCE), backup);
  writeFileSync(rel(EVIDENCE), insertIntoEvidence(src, d.text.entryBlock, d.text.powerLine), 'utf8');
  const t = spawnSync(process.execPath, ['js/deskEvidence.test.mjs'], { cwd: ROOT, encoding: 'utf8' });
  if (t.status === 0) {
    console.log(`\ninserted into ${EVIDENCE}; node js/deskEvidence.test.mjs passed. Review every // CHECK, then node scripts/build_trial_ledger.mjs.`);
  } else {
    const attempt = path.join(os.tmpdir(), `deskEvidence.attempt-${slug}-${Date.now()}.js`);
    copyFileSync(rel(EVIDENCE), attempt);
    writeFileSync(rel(EVIDENCE), src, 'utf8');
    console.log(`\nnode js/deskEvidence.test.mjs FAILED after the insert, so ${EVIDENCE} was restored. The attempt is at ${attempt}.\n${(t.stdout + t.stderr).split('\n').filter(l => /FAIL|✗|Error/.test(l)).slice(0, 10).join('\n')}`);
    process.exit(1);
  }
}
