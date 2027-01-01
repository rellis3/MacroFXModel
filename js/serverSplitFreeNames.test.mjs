// js/serverSplitFreeNames.test.mjs: every module the server.js split moved (js/serverSource.js SPLIT_MODULES) uses no
// name it neither declares, imports nor receives from server.js. The mount test only runs each module's top level; a
// missing name inside a route handler shows up only when that route is called (2027-01-01: two routes threw for an hour).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPLIT_MODULES } from './serverSource.js';
import { analyse } from '../scripts/server_split/freeNames.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const bad = [];
for (const f of SPLIT_MODULES) {
  const text = fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
  const L = text.split('\n');
  const a = L.findIndex(l => /^export function mount/.test(l));
  assert.ok(a >= 0, `${f}: no exported mount function`);
  const r = analyse(text, a + 2, L.length - 2);            // the body, without the function line and its closing brace
  const params = (/export function [\w$]+\(app(?:, \{([^}]*)\})?/.exec(L[a])[1] || '').split(',').map(s => s.trim()).filter(Boolean);
  const free = [...r.unknownReal, ...r.needDep.map(d => d.n)].filter(n => n !== 'app' && !params.includes(n));
  if (free.length) bad.push(`${f}: ${free.join(', ')}`);
}
// the check itself must see a name used only through the spread operator (the fault it was written for)
const probe = analyse('import { X } from "./x.js";\nfunction f() {\n  return [...X, ...Y];\n}\n', 3, 3);
assert.ok(probe.needImport.some(i => i.n === 'X') && probe.unknownReal.includes('Y'), 'spread uses are seen');
assert.deepEqual(bad, [], `moved modules use names they never get:\n  ${bad.join('\n  ')}`);
console.log(`serverSplitFreeNames: ${SPLIT_MODULES.length} moved modules, every name accounted for`);
