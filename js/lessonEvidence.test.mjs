// Theory Lab lessons that cite the desk ledger.   node js/lessonEvidence.test.mjs
// A verdict box tagged data-evidence="<id>" is filled live from js/deskEvidence.js
// (via /theory-lab/desk-verdicts.json + theory-lab/assets/verdicts.js). This keeps
// the tags honest: every id must exist, every tag must record the ledger date it was
// written against, and every page with a tag must load the script that fills it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESK_EVIDENCE, lessonSafe } from './deskEvidence.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theory-lab', 'lessons');
const byId = new Map(DESK_EVIDENCE.map(e => [e.id, e]));
let failures = 0, tags = 0, stale = 0;
const ok = (n, c, e = '') => { if (!c) { console.log(`  ✗ FAIL ${n}${e ? '  ' + e : ''}`); failures++; } };

for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(dir, f), 'utf8');
  const found = [...html.matchAll(/<div class="(?:tl-verdict|sl-stamp) (\w+)"[^>]*data-evidence="([^"]+)"(?: data-evidence-date="([^"]*)")?/g)];
  if (!found.length) continue;
  ok(`${f} loads verdicts.js`, html.includes('../assets/verdicts.js'));
  for (const [, variant, id, date] of found) {
    tags++;
    const e = byId.get(id);
    ok(`${f}: ${id} exists in the ledger`, !!e);
    ok(`${f}: ${id} records the ledger date it was written against`, /^\d{4}-\d{2}-\d{2}$/.test(date || ''));
    // A changed verdict fails: the box's own words then say one thing and the live tag another (17 boxes had drifted by
    // 2026-12-27). Re-banking a verdict means rewriting the boxes that cite it, in the same change.
    ok(`${f}: ${id} box is written as "${variant}" but the ledger says "${e?.verdict}": rewrite the box and its date`, !e || e.verdict === variant);
    // Same verdict, newer run: not a failure (the page flags it itself), listed so the numbers get refreshed.
    if (e && e.verdict === variant && e.date > date) { stale++; console.log(`  ⚠ ${f}: ${id} re-run since written (${date} → ${e.date}), same verdict: refresh the numbers`); }
  }
  // A status badge may not deny what a desk box on the same page reports.
  const badge = (html.match(/<span class="tl-status[^>]*>[\s\S]*?<\/span>/) || [''])[0];
  ok(`${f}: status badge says "not built or tested" above a desk verdict box`, !/not built or tested/i.test(badge));
}
ok('at least one lesson cites the ledger', tags > 0);

// What the served page shows is lessonSafe(claim/result). The Theory Lab is the shareable
// zone, so no cited entry may leak an internal system name, a repo path or a commit hash.
const LEAK = /QMR|vote atlas|Fib Atlas|vol CLI|\bcog\b|confluence ?bot|memory project|\b(?:js|analysis|scripts|oi_research_book|cog-replication|cog|pylego|oi_recon|MD files|OI Data)\/|\.(?:js|mjs|py|md|csv)\b|\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/i;
const cited = new Set();
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.html')))
  for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/data-evidence="([^"]+)"/g)) cited.add(m[1]);
for (const id of cited) {
  const e = byId.get(id); if (!e) continue;
  const shown = lessonSafe(e.claim) + ' ' + lessonSafe(e.result);
  const hit = shown.match(LEAK) || shown.match(/\b[a-z]+[A-Z][A-Za-z]*\b|\b[a-z]+_[a-z_]+\b/); // + code identifiers (camelCase / snake_case)
  ok(`${id}: nothing internal reaches the lesson page`, !hit, hit ? `"${hit[0]}"` : '');
}
console.log(`  ${tags} tagged verdict boxes, ${stale} written against an older ledger entry`);
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
