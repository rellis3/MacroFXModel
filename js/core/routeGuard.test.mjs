// js/core/routeGuard.test.mjs: EVERY NEW ANALYSIS ROUTE IS BUILT ON THE CORE (owner, 2026-12-04: "make sure every build we do in future follows this
// architecture ... so we get that one true analysis"). Run: node js/core/routeGuard.test.mjs
//
// Every GET /api route in server.js and js/*.js is either
//   - registered on the core: a wrapped engine (js/core/engines.js ENGINES, with its layer) or a core dataset / global route (js/core/registry.js), or
//   - one of the routes that existed when the rule started (js/core/routeBaseline.json), which are migrated onto the core one at a time.
// A NEW route that is neither fails here, with the fix in the message. The baseline only shrinks: a route deleted from the code must leave it too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATASETS, GLOBAL_ROUTES } from './registry.js';
import { ENGINES } from './engines.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RX = /(?:\b(?:app|router)\.get\(\s*|_mbRoute\(\s*)'(\/api\/[^']+)'/g;
export function routesIn(src) { return [...src.matchAll(RX)].map(m => m[1]); }
const files = ['server.js', ...fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js') && !f.includes('.test.')).map(f => `js/${f}`)];
const routes = new Set(files.flatMap(f => routesIn(fs.readFileSync(path.join(root, f), 'utf8'))));
const registered = new Set([...GLOBAL_ROUTES, ...Object.values(ENGINES).map(e => e.path), ...Object.values(DATASETS).flatMap(d => Object.values(d.routes ?? {}))]);
const baseline = new Set(JSON.parse(fs.readFileSync(path.join(root, 'js/core/routeBaseline.json'), 'utf8')).routes);

const fresh = [...routes].filter(r => !registered.has(r) && !baseline.has(r) && !r.startsWith('/api/core/')).sort();
assert.deepEqual(fresh, [], `New GET route(s) not built on the core: ${fresh.join(', ')}.\n` +
  'Fix: register each in js/core/engines.js ENGINES (path, layer 1-6, name, cadence) so the core checks and serves it, or build it as a core dataset ' +
  '(js/core/registry.js DATASETS). Read layers below through the core, never raw stores (CLAUDE.md "Build on the core"; plans/CORE_BRAIN_ARCHITECTURE.md).');
const gone = [...baseline].filter(r => !routes.has(r)).sort();
assert.deepEqual(gone, [], `js/core/routeBaseline.json lists routes no longer in the code: ${gone.join(', ')}. Remove them (the baseline only shrinks).`);
// a route that is now registered should leave the baseline too, so the baseline is exactly "not yet on the core"
const both = [...baseline].filter(r => registered.has(r)).sort();
assert.deepEqual(both, [], `These routes are registered on the core and still in js/core/routeBaseline.json: ${both.join(', ')}. Remove them from the baseline.`);
console.log(`core route guard: ok (${routes.size} GET routes: ${[...routes].filter(r => registered.has(r) || r.startsWith('/api/core/')).length} on the core, ${baseline.size} still to migrate)`);
