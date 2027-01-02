#!/usr/bin/env node
// scripts/prepush_guard.mjs: the tests run before a push to main (.githooks/pre-push calls it). About a minute, never more than BUDGET.
//
// Owner, 2027-01-02: "We are being crippled by tests of 4 hours for a tiny change - find out why that's happening and stop it now." The causes:
//   1. the same tests ran two or three times per push (git's hook, the Claude hook, and by hand first)   -> a pass is remembered for those exact files
//   2. one slow test held the push for as long as it took (445 Node starts in a row; 1,500 made-up days) -> a time limit, then GitHub's run has it
//   3. any change to server.js ran every test that mentions server.js                                    -> only tests of what changed, plus the list guards
//   4. about eight shell processes per test, seconds each on a busy laptop                              -> one Node process starts the tests itself
// A test that FAILS still stops the push. One that is merely slow does not: GitHub runs every test in the repo on every push (.github/workflows/tests.yml).
//
//   node scripts/prepush_guard.mjs [<from-sha> <to-sha>]      no shas: origin/main...HEAD plus the working tree
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUDGET = 90;   // seconds of testing, all told
// Always first when a site file changed: what must never reach the live site (the desk's private material, a broken route list, a page that will not load).
const FIRST = ['js/deskStrip.test.mjs', 'js/theoryLabClassGate.test.mjs', 'js/core/routeGuard.test.mjs', 'js/browserModuleGraph.contract.test.mjs'];
const NAMED = ['js/scoreDisplay.test.mjs', 'js/infoMap.test.mjs', 'js/deskSnapshot.test.mjs', 'js/serviceFlags.test.mjs', 'js/commandHub.test.mjs', 'js/terminal/tabRegistry.test.mjs', 'js/feedCoverage.test.mjs', 'js/deskEvidence.test.mjs', 'js/dataFeeds.test.mjs'];
// not guards, and they fail on this PC for local reasons only (CI passes them): a timing test and CRLF fixtures
const LOCAL_ONLY = new Set(['js/paperCatalog.test.mjs', 'js/systemExports.test.mjs', 'js/aiRoutingLoad.test.mjs']);
const SKIP_DIR = /(^|\/)(node_modules|scratchpad|output|archive)\//, IS_TEST = /\.test\.m?js$/, SITE = /\.(m?js|html|css)$|^theory-lab\/.*\.json$/;

/** Which tests a push runs, in order. `read(file)` gives a tracked test's text. */
export function choose(changed, tests, read) {
  changed = changed.filter(f => !SKIP_DIR.test(f)); tests = tests.filter(t => !SKIP_DIR.test(t));
  const have = new Set(tests), out = [], add = t => { if (have.has(t) && !LOCAL_ONLY.has(t) && !out.includes(t)) out.push(t); };
  if (!changed.some(f => SITE.test(f))) return out;   // notes, data and results: nothing here to test
  for (const f of changed) { if (IS_TEST.test(f)) add(f); else if (/\.m?js$/.test(f)) { const b = f.replace(/\.m?js$/, ''); add(b + '.test.mjs'); add(b + '.test.js'); } }
  FIRST.forEach(add);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = changed.filter(f => /\.(m?js|html)$/.test(f) && !IS_TEST.test(f) && f !== 'server.js').map(f => esc(path.posix.basename(f)));
  const uses = names.length ? new RegExp(`[/'"](?:${names.join('|')})['"]`) : null, text = new Map(tests.map(t => [t, read(t)]));
  if (uses) for (const t of tests) if (uses.test(text.get(t))) add(t);
  NAMED.forEach(add);
  for (const t of tests) if (/readdirSync|ls-files/.test(text.get(t))) add(t);   // a list check: a change in another file is what turns it red
  return out;
}

function kill(child) {   // the test and anything it started
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' }); else child.kill('SIGKILL');
}

/** Runs the tests, `workers` at a time, until they are done or `budget` seconds have gone. */
export async function run(tests, { cwd, budget = BUDGET, workers = Math.max(2, Math.min(8, os.cpus().length)) }) {
  const end = Date.now() + budget * 1000, failed = [], late = []; let next = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < tests.length) {
      const t = tests[next++], left = end - Date.now(); if (left <= 0) { late.push(t); continue; }
      await new Promise(done => {
        let out = '', over = false; const c = spawn(process.execPath, [t], { cwd, stdio: ['ignore', 'pipe', 'pipe'] }), timer = setTimeout(() => { over = true; kill(c); }, left);
        for (const s of [c.stdout, c.stderr]) s.on('data', d => { out = (out + d).slice(-400_000); });
        c.on('close', code => { clearTimeout(timer); if (over) late.push(t); else if (code !== 0) failed.push({ t, why: out.split(/\r?\n/).filter(l => /FAIL|✖|not ok|AssertionError|problems| {2}- /.test(l)).slice(0, 15) }); done(); });
      });
    }
  }));
  return { failed, late };
}

async function main([from, to]) {
  const git = (...a) => { const r = spawnSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }); return r.status === 0 ? r.stdout : ''; }, lines = s => s.split('\n').map(x => x.trim()).filter(Boolean);
  const t0 = Date.now(), cwd = git('rev-parse', '--show-toplevel').trim(); process.chdir(cwd);
  const real = s => /^[0-9a-f]{40}$/.test(s ?? '') && !/^0+$/.test(s) && git('cat-file', '-t', s).trim() === 'commit';
  const changed = [...new Set(real(from) && real(to) ? lines(git('diff', '--name-only', '--diff-filter=ACMR', from, to))
    : [...lines(git('diff', '--name-only', '--diff-filter=ACMR', 'origin/main...HEAD')), ...lines(git('diff', '--name-only', '--diff-filter=ACMR', 'HEAD'))])];
  const tests = choose(changed, lines(git('ls-files', '*.test.mjs', '*.test.js')), t => { try { return fs.readFileSync(t, 'utf8'); } catch { return ''; } }).filter(t => fs.existsSync(t));
  if (!tests.length) { console.log('[pre-push] no site code in this push: nothing to test'); return 0; }

  // a pass is good for exactly these files and these tests: the committed tree, any uncommitted edits, and the list of tests
  const key = crypto.createHash('sha256').update([git('rev-parse', 'HEAD^{tree}'), git('diff', 'HEAD'), ...tests].join('\0')).digest('hex');
  const stamp = path.join(path.resolve(cwd, git('rev-parse', '--git-common-dir').trim()), 'prepush-passed.txt');
  const passed = fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').split('\n').filter(Boolean) : [];
  if (passed.includes(key)) { console.log(`[pre-push] these exact files already passed these ${tests.length} tests: not run again`); return 0; }

  console.log(`[pre-push] ${tests.length} tests for ${changed.length} changed file(s), ${BUDGET} seconds at most ...`);
  const { failed, late } = await run(tests, { cwd });
  for (const f of failed) console.log(`\n[pre-push] FAILED: ${f.t}\n${f.why.join('\n')}`);
  if (late.length) console.log(`[pre-push] out of time, left to GitHub's run after the push (${late.length}): ${late.join(' ')}`);
  if (failed.length) { console.log('\n[pre-push] main would go red in CI. Fix the named test: a hand-kept list (one line) or a test pinned to wording you changed (update it with a dated comment). Never --no-verify.'); return 1; }
  try { fs.writeFileSync(stamp, [...passed, key].slice(-50).join('\n') + '\n'); } catch { /* only saves time */ }
  console.log(`[pre-push] passed: ${tests.length - late.length} of ${tests.length} tests in ${Math.round((Date.now() - t0) / 1000)} s`);
  return 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(await main(process.argv.slice(2)));
