/**
 * PARSE GUARD for the terminal's browser modules.
 *
 * Why this exists (2026-12-20): a batch of Options panels was committed with the Options tab's whole markup template
 * literal left unterminated, because the panel lines had been reordered and the line carrying the closing backtick was
 * no longer last. Every test passed. The unit tests read terminalTabs.js as TEXT (source guards: "is this id in the
 * markup", "is this call wired"), the guard suite reads hand-kept lists, and nothing anywhere compiled the file. The
 * Options tab would have been blank in the browser with a SyntaxError in the console.
 *
 * These modules cannot simply be imported here: they touch window/document at module scope. So the source is COMPILED
 * but never run - import and export lines are stripped and the rest is handed to the Function constructor, which parses
 * it and throws on a syntax error without executing a line of it.
 *
 *   node --test js/terminal/parse.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));

/** Every browser module in js/terminal: the .js files, minus the test and fixture files. */
function modules() {
  return fs.readdirSync(DIR)
    .filter(f => f.endsWith('.js'))
    .filter(f => !/\.(test|fixtures|before)\.(m?js)$/.test(f))
    .sort();
}

/**
 * Parse files without running them, as real ES modules (vm.SourceTextModule compiles, it does not resolve imports or run a line).
 * One child process for the whole list: one `node --check` per file was 445 Node starts in a row, 15 to 30 minutes of a push on a
 * busy laptop (2027-01-02). The list goes in on stdin, because 445 paths do not fit on a Windows command line.
 */
function parseErrors(files) {
  const code = "const vm = require('node:vm'), fs = require('node:fs'), out = [];"
    + " for (const f of JSON.parse(fs.readFileSync(0, 'utf8'))) { try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8'), { identifier: f }); } catch (e) { out.push([f, `${e.name}: ${e.message}`]); } }"
    + " console.log(JSON.stringify(out));";
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '-e', code], { encoding: 'utf8', input: JSON.stringify(files) });
  assert.equal(r.status, 0, `the parse check did not run: ${r.stderr}`);
  return JSON.parse(r.stdout).map(([f, e]) => `${path.basename(f)}: ${e}`);
}

test('every terminal module parses', () => {
  const files = modules().map(f => path.join(DIR, f)); assert.ok(files.length > 300, `found only ${files.length} modules`);
  const bad = parseErrors(files);
  assert.deepEqual(bad, [], `these modules do not parse:\n  ${bad.join('\n  ')}`);
});

test('the parse check catches a broken module', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parse-')), f = path.join(dir, 'broken.js');
  fs.writeFileSync(f, 'export const html = `<div>never closed;\n');
  assert.equal(parseErrors([f]).length, 1); fs.rmSync(dir, { recursive: true, force: true });
});

test('the Options tab markup template is closed', () => {
  // the specific shape of the 2026-12-20 break: panel lines are one contiguous run inside one template literal,
  // and exactly the LAST of them may carry the literal's terminator.
  const src = fs.readFileSync(path.join(DIR, 'terminalTabs.js'), 'utf8').split('\n');
  const idx = src.map((l, i) => (l.includes('data-surface="panel.opt.') ? i : -1)).filter(i => i >= 0);
  assert.ok(idx.length > 5, 'the Options panels were not found at all');
  assert.deepEqual(idx, Array.from({ length: idx.length }, (_, k) => idx[0] + k), 'the Options panel lines are not contiguous');
  const carriers = idx.filter(i => src[i].trimEnd().endsWith('`;'));
  assert.deepEqual(carriers, [idx[idx.length - 1]], 'the template terminator must be on the LAST panel line and nowhere else');
});
