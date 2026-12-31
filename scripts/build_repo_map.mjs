#!/usr/bin/env node
// Builds REPO_MAP.md: what each top folder is for, how big it is, when it last changed, and which plan file is current.
// Generated from git, so it does not drift. Run: node scripts/build_repo_map.mjs  (add --check to print gaps only).
// A folder with no description is listed as such; nothing here fails a push.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', ['-c', 'core.quotepath=off', ...a], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });

// One line per folder. A folder's own README.md is used when it is not listed here.
const DESCRIPTIONS = {
  archive: 'Retired folders and files, kept for history (archive/README.md says what each was). Nothing live imports them',
  js: 'The live server\'s modules: core layers (js/core), terminal tabs (js/terminal), Helix (js/jarvis), engines, tests beside each file',
  analysis: 'Research outputs (analysis/output/<slug>/RESULTS.md, results.json, QA.json) and analysis tools (study.mjs)',
  scripts: 'Research scripts (scripts/<slug>/), build and check tools (prepush_check, run_tests, bank_result, check_live)',
  'theory-lab': 'Theory Lab lessons, micro decks and classes (education pages)',
  education: 'Lesson notes, intake from educators and C.OG, method lessons, podcast transcripts',
  forge: 'Preregistrations (forge/<STEM>_PREREG.md) and older study code',
  plans: 'Plans, specs and handoffs. plans/README.md says which file is current; plans/archive/ is history',
  'MD files': 'Long-form rules and reference (MD files/CLAUDE.md honesty rules, PREREG_TEMPLATE.md)',
  scratchpad: 'Session scratch work committed to the repo (some as recent as Dec); check before untracking',
  '.claude': 'Claude Code skills, agents and settings for this repo',
  '.github': 'CI workflow (Tests job)',
  '.githooks': 'pre-push guard (tests and the 00:00-01:15 London push window)',
  jarvis_broadcast: 'Helix recorder, podcast build (Chatterbox) and laptop scheduled tasks; the laptop runs a copy in C:\\Users\\relli\\JarvisBroadcast',
  desk: 'Desk run and desk analyst pipeline code',
  tests: 'Shared test fixtures and cross-module tests (tests/KNOWN_FAILING.json)',
  bot: 'Signal and bot runtime code',
  css: 'Shared site styles',
  docs: 'Documentation pages',
  logs: 'Committed log samples',
  backfill: 'One-off data backfill scripts',
  'backtest-data': 'Small committed datasets used by backtests',
  levelEngine: 'Level engine (reach, race, reaction) research code',
  pylego: 'Python research building blocks shared by studies',
  'cron-worker': 'Cloudflare cron worker',
  pine: 'TradingView Pine scripts',
  nt8_bridge: 'NinjaTrader 8 bridge code',
  research: 'Research hub assets',
  'desk-reference': 'Desk reference material',
  fedwatch: 'FedWatch-style rate probability code',
  backtestSystem: 'Generic backtest system code',
  Dax: 'DAX studies',
  Misc: 'Miscellaneous',
  '.vscode': 'Editor settings',
  volatilityExhaustion: 'Vol research record (README.md is the record the owner\'s 29 Dec vol reset points to)',
  vumanchuLab: 'VuManChu indicator study, July 2026 (descriptive map, FINDINGS.md)',
  VolRangeForecaster: 'Vol and range forecaster reference and old backtest data (May 2026)',
  'Dax Base IFO System': 'IFO-DAX strategy: lookahead, never tradable (Evidence Book dax-ifo-lookahead, NULL)',
  Trade_Decision_Engine: 'Trade decision service: zone entry to one call (ARCHITECTURE.md, FIT_FINDINGS.md)',
  volatility_bot: 'Volatility bot: per-line fade strategy on pylego (switched off, owner 2026-12-03)',
  oi_bot: 'OI bot engine (switched off unless the owner asks)',
  range_line_bot: 'Range line bot engine and London anchor tests (switched off)',
  DecisionEngine: 'Early decision engine design ("probabilistic permission engine")',
  portfolioBacktest: 'Portfolio backtest script, 2024 to 2026',
  Stephen: 'MT5 expert advisor files (DamirPA) shared by a contact',
  MacroEquityBot: 'Macro equity bot from a FRED signal (old)',
  GlobalLiquidity: 'Global liquidity backtest core (old)',
  RegimeV4: 'HMM regime bot V4 (old)',
  RegimeV7: 'HMM regime bot V7 (old)',
  YieldSpreadBot: 'Yield spread bot (old)',
  oi_vol_bot: 'OI vol bot (switched off)',
  DynAnchorBot: 'DynAnchor MT5 mean-reversion bot (old)',
  PatternBot: 'Pattern live bot (old)',
};

const files = git('ls-files', '-z').split('\0').filter(Boolean);
const top = new Map();
const rootFiles = [];
for (const f of files) {
  const i = f.indexOf('/');
  if (i < 0) { rootFiles.push(f); continue; }
  const d = f.slice(0, i);
  top.set(d, (top.get(d) || 0) + 1);
}

// Last change per top folder within 90 days, in one git pass.
const last = new Map();
let date = '';
for (const line of git('log', '--since=90.days', '--name-only', '--pretty=format:@%cs').split('\n')) {
  if (line.startsWith('@')) { date = line.slice(1); continue; }
  if (!line) continue;
  const i = line.indexOf('/');
  const d = i < 0 ? '(root)' : line.slice(0, i);
  if (!last.has(d)) last.set(d, date);
}

const readmeLine = d => {
  for (const n of ['README.md', 'readme.md']) {
    const p = join(ROOT, d, n);
    if (!existsSync(p)) continue;
    const l = readFileSync(p, 'utf8').split(/\r?\n/).map(s => s.replace(/^>\s*/, '').trim())
      .find(s => s && !s.startsWith('#') && !s.startsWith('---'));
    if (l) return l.replace(/\*\*/g, '').slice(0, 140) + (l.length > 140 ? '...' : '');
  }
  return null;
};

const today = new Date().toISOString().slice(0, 10);
const ageDays = d => d ? Math.round((Date.parse(today) - Date.parse(d)) / 864e5) : null;
const rows = [...top.entries()].sort((a, b) => b[1] - a[1]).map(([d, n]) => {
  const desc = DESCRIPTIONS[d] || readmeLine(d);
  const lc = last.get(d);
  return { d, n, desc, lc, age: ageDays(lc) };
});

// Plans: title of each, and whether plans/README.md names it.
const plansReadme = existsSync(join(ROOT, 'plans/README.md')) ? readFileSync(join(ROOT, 'plans/README.md'), 'utf8') : '';
const plans = files.filter(f => /^plans\/[^/]+\.md$/.test(f) && f !== 'plans/README.md');
const archived = files.filter(f => /^plans\/archive\/[^/]+\.md$/.test(f));
const unlisted = plans.filter(f => !plansReadme.includes(f.slice(6)));

const esc = s => String(s ?? '').replace(/\|/g, '\\|');
const out = [];
out.push('# Repo map', '');
out.push(`Generated by \`node scripts/build_repo_map.mjs\` on ${today} from git. Do not edit by hand: change the script's DESCRIPTIONS or a folder's README.md, then re-run.`, '');
out.push('## Start here', '');
out.push('1. `CLAUDE.md`: rules for every session (pushing, the guard, honesty).');
out.push('2. `plans/OWNER_DECISIONS.md`: the owner\'s standing decisions. They beat any plan, handoff or summary.');
out.push('3. `plans/README.md`: which plan file is current for each area; `plans/archive/` is history.');
out.push('4. `plans/CORE_BRAIN_ARCHITECTURE.md`: the layers every build reads through.');
out.push('5. `plans/RESEARCH_REGISTER.md` and `js/deskEvidence.js`: what has been tested, with verdicts.', '');
out.push(`## Folders (${rows.length}, ${files.length.toLocaleString('en-GB')} tracked files)`, '');
out.push('"Last change" is the newest commit touching the folder in the last 90 days; "quiet" means none.', '');
out.push('| Folder | Files | Last change | What it is |', '|---|---:|---|---|');
for (const r of rows) out.push(`| \`${esc(r.d)}\` | ${r.n} | ${r.lc || 'quiet'} | ${esc(r.desc || '(no description yet)')} |`);
out.push('');
const quiet = rows.filter(r => (!r.lc || r.age > 60) && r.d !== 'archive'); // archive/ is already retired
out.push(`## Folders with no change in 60 days (${quiet.length})`, '');
out.push('Candidates to review for archiving. Check imports, routes and guard tests before moving anything, and ask the owner first.', '');
out.push(quiet.map(r => `\`${r.d}\` (${r.n})`).join(', ') || 'none', '');
const ext = {};
for (const f of rootFiles) { const m = f.match(/\.([^.]+)$/); const e = m ? m[1] : '(none)'; ext[e] = (ext[e] || 0) + 1; }
out.push(`## Root folder (${rootFiles.length} files)`, '');
out.push(Object.entries(ext).sort((a, b) => b[1] - a[1]).map(([e, n]) => `${n} .${e}`).join(', ') + '. The .html files are site pages served at /<name>.html, so they stay at the root.', '');
out.push(`## Plans (${plans.length} current or reference, ${archived.length} archived)`, '');
if (unlisted.length) {
  out.push('Not yet listed in `plans/README.md` (add a row, or archive it):', '');
  for (const f of unlisted) out.push(`- \`${f}\``);
} else out.push('Every plan is listed in `plans/README.md`.');
out.push('');
const undescribed = rows.filter(r => !r.desc).map(r => r.d);
if (undescribed.length) out.push(`## Folders with no description (${undescribed.length})`, '', undescribed.map(d => `\`${d}\``).join(', '), '');

const text = out.join('\n');
if (process.argv.includes('--check')) {
  console.log(`unlisted plans: ${unlisted.length}${unlisted.length ? ' ' + unlisted.join(', ') : ''}`);
  console.log(`folders with no description: ${undescribed.length}${undescribed.length ? ' ' + undescribed.join(', ') : ''}`);
} else {
  writeFileSync(join(ROOT, 'REPO_MAP.md'), text);
  console.log(`REPO_MAP.md: ${rows.length} folders, ${plans.length} plans (${unlisted.length} unlisted), ${undescribed.length} folders undescribed`);
}
