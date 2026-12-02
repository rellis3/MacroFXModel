// node js/core/registry.test.mjs: the core brain contract stays in step with the code (js/core/registry.js; plans/CORE_BRAIN_ARCHITECTURE.md).
// If this fails, the message names what to add: a new js/core module or /api/core route goes into DATASETS, and every dataset key goes into the
// tracker table on plans/CORE_BRAIN_ARCHITECTURE.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYERS, STATUS, DATASETS, ENVELOPE, envelope, checkEnvelope } from './registry.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const problems = [];

// every dataset: a known layer and status; registered modules exist
const layerNs = new Set(LAYERS.map(l => l.n));
for (const [k, d] of Object.entries(DATASETS)) {
  if (!layerNs.has(d.layer)) problems.push(`${k}: layer ${d.layer} is not in LAYERS`);
  if (!STATUS[d.status]) problems.push(`${k}: status ${d.status} is not in STATUS`);
  if (d.module && !fs.existsSync(path.join(root, d.module))) problems.push(`${k}: module ${d.module} does not exist`);
  if (d.status !== 'planned' && (!d.module || !d.routes?.core)) problems.push(`${k}: a ${d.status} dataset needs module and routes.core`);
}

// every core module is registered
const modules = new Set(Object.values(DATASETS).map(d => d.module).filter(Boolean));
for (const f of fs.readdirSync(here).filter(f => f.endsWith('.js') && f !== 'registry.js')) {
  if (!modules.has(`js/core/${f}`)) problems.push(`js/core/${f} is not a module of any dataset in js/core/registry.js DATASETS`);
}

// every registered route is served, and every /api/core route is registered
const server = read('server.js'), served = new Set([...server.matchAll(/app\.get\('(\/api\/core\/[^']+)'/g)].map(m => m[1]));
const registered = new Set(['/api/core/registry', ...Object.values(DATASETS).flatMap(d => Object.values(d.routes ?? {}))]);
for (const r of registered) if (!served.has(r)) problems.push(`${r} is registered but server.js does not serve it`);
for (const r of served) if (!registered.has(r)) problems.push(`${r} is served but not registered in js/core/registry.js`);

// the tracker names every dataset
const tracker = read('plans/CORE_BRAIN_ARCHITECTURE.md');
for (const k of Object.keys(DATASETS)) if (!tracker.includes(`\`${k}\``)) problems.push(`plans/CORE_BRAIN_ARCHITECTURE.md does not mention \`${k}\` in its tracker`);

assert.deepEqual(problems, [], `core registry out of step:\n  - ${problems.join('\n  - ')}`);

// the envelope helper fills every field and the checker accepts it; a broken one is caught
const e = envelope('cb-pricing', { version: 'v', builtAt: new Date().toISOString(), sources: [{ id: 'x' }], data: {} });
assert.deepEqual(checkEnvelope(e), []);
assert.deepEqual(Object.keys(ENVELOPE).filter(k => !(k in e)), []);
assert.ok(checkEnvelope({ ...e, layer: 3 }).some(p => /layer/.test(p)));
assert.ok(checkEnvelope({ ...e, stale: 'no' }).some(p => /stale/.test(p)));
assert.throws(() => envelope('nope', {}), /not in js\/core\/registry/);
console.log('core registry: ok');
