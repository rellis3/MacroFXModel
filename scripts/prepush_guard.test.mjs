// node scripts/prepush_guard.test.mjs: what a push runs, and that a slow test cannot hold it while a failing one still stops it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { choose, run } from './prepush_guard.mjs';

const T = { 'js/a.test.mjs': "import './a.js'", 'js/usesA.test.mjs': "from './a.js'", 'js/mentions.test.mjs': "read('server.js')", 'js/lists.test.mjs': 'readdirSync(x)', 'js/deskStrip.test.mjs': '', 'js/aiRoutingLoad.test.mjs': "'./a.js'", 'archive/old.test.mjs': "'./a.js'" };
const pick = c => choose(c, Object.keys(T), t => T[t]);
assert.deepEqual(pick(['plans/x.md', 'analysis/output/y/results.json']), []);
assert.deepEqual(pick(['js/a.js']), ['js/a.test.mjs', 'js/deskStrip.test.mjs', 'js/usesA.test.mjs', 'js/lists.test.mjs']);
assert.ok(!pick(['server.js']).includes('js/mentions.test.mjs'), 'a server.js change runs every test that mentions it again');

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
fs.writeFileSync(path.join(cwd, 'bad.mjs'), "console.log('not ok 1'); process.exit(1)"); fs.writeFileSync(path.join(cwd, 'slow.mjs'), 'setInterval(() => {}, 1000)');
const t0 = Date.now(), r = await run(['bad.mjs', 'slow.mjs'], { cwd, budget: 15, workers: 2 });
assert.deepEqual(r.failed.map(f => f.t), ['bad.mjs']); assert.deepEqual(r.late, ['slow.mjs']); assert.ok(Date.now() - t0 < 60_000);
try { fs.rmSync(cwd, { recursive: true, force: true }); } catch { /* Windows may still hold it */ }
console.log('prepush guard: picks by what changed, a failure stops the push, a slow test does not');
