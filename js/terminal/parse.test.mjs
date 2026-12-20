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
 * Parse one file without running it. `node --check` is a real ESM parser, so multi-line imports, dynamic import() and
 * import.meta all read correctly - a hand-rolled regex strip got those wrong and reported working files as broken.
 * The copy is given a .mjs name so node parses it as a module whatever this package's "type" is; imports are NOT
 * resolved by --check, so a missing path is not an error here.
 */
function parseError(file) {
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'parse-')), 'm.mjs');
  fs.copyFileSync(file, tmp);
  const r = spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' });
  fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  if (r.status === 0) return null;
  const line = String(r.stderr || '').split('\n').find(l => /SyntaxError|Error:/.test(l)) ?? String(r.stderr).trim().split('\n')[0];
  return line.trim();
}

test('every terminal module parses', () => {
  const bad = [];
  for (const f of modules()) {
    const e = parseError(path.join(DIR, f));
    if (e) bad.push(`${f}: ${e}`);
  }
  assert.deepEqual(bad, [], `these modules do not parse:\n  ${bad.join('\n  ')}`);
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
