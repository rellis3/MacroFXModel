// js/core/routeGuard.test.mjs: EVERY ROUTE IS BUILT ON THE CORE (owner, 2026-12-04: "make sure every build we do in future follows this
// architecture ... so we get that one true analysis"; "Lego bricks ... plugged into an underlying architecture of data"). Run: node js/core/routeGuard.test.mjs
//
// Every GET /api route in server.js and js/*.js is registered on the core with its layer:
//   - a wrapped engine (js/core/engines.js ENGINES: path, layer, name, cadence) or a core dataset / global route (js/core/registry.js), or
//   - the catalogue (js/core/catalogue.js CATALOGUE: route -> layer 1-6, or 0 = ops, not analysis), where every route that predates the rule sits.
// A NEW route that is in neither fails here, with the fix in the message. A route deleted from the code must leave the catalogue too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATASETS, GLOBAL_ROUTES } from './registry.js';
import { ENGINES } from './engines.js';
import { CATALOGUE, catalogueCounts, catalogueMatcher } from './catalogue.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RX = /(?:\b(?:app|router)\.get\(\s*|_mbRoute\(\s*)'(\/api\/[^']+)'/g;
export function routesIn(src) { return [...src.matchAll(RX)].map(m => m[1]); }
const files = ['server.js', ...fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js') && !f.includes('.test.')).map(f => `js/${f}`)];
const routes = new Set(files.flatMap(f => routesIn(fs.readFileSync(path.join(root, f), 'utf8'))));
const registered = new Set([...GLOBAL_ROUTES, ...Object.values(ENGINES).map(e => e.path), ...Object.values(DATASETS).flatMap(d => Object.values(d.routes ?? {}))]);

const fresh = [...routes].filter(r => !registered.has(r) && !(r in CATALOGUE) && !r.startsWith('/api/core/')).sort();
assert.deepEqual(fresh, [], `New GET route(s) not built on the core: ${fresh.join(', ')}.\n` +
  'Fix: an analysis route goes in js/core/engines.js ENGINES (path, layer 1-6, name, cadence) so the core checks and serves it, or is built as a core ' +
  'dataset (js/core/registry.js DATASETS); a settings/status/admin route goes in js/core/catalogue.js with layer 0. Read layers below through the core, ' +
  'never raw stores (CLAUDE.md "Build on the core"; plans/CORE_BRAIN_ARCHITECTURE.md).');
const gone = Object.keys(CATALOGUE).filter(r => !routes.has(r)).sort();
assert.deepEqual(gone, [], `js/core/catalogue.js lists routes no longer in the code: ${gone.join(', ')}. Remove them.`);
// a route promoted to a wrapped engine leaves the catalogue, so each route has one home and one layer
const both = Object.keys(CATALOGUE).filter(r => registered.has(r)).sort();
assert.deepEqual(both, [], `These routes are wrapped engines and still in js/core/catalogue.js: ${both.join(', ')}. Remove them from the catalogue.`);
for (const [r, l] of Object.entries(CATALOGUE)) assert.ok(Number.isInteger(l) && l >= 0 && l <= 6, `catalogue layer for ${r} must be 0-6, got ${l}`);

// the tap's matcher: exact and param routes, ops never matched
const m = catalogueMatcher({ '/api/a/b': 3, '/api/x/:pair': 1, '/api/admin/y': 0 });
assert.equal(m('/api/a/b'), '/api/a/b');
assert.equal(m('/api/x/EURUSD'), '/api/x/:pair');
assert.equal(m('/api/x/EURUSD/more'), null);
assert.equal(m('/api/admin/y'), null);
assert.deepEqual(catalogueCounts({ a: 0, b: 3, c: 3 }), { 0: 1, 3: 2 });

const by = catalogueCounts();
console.log(`core route guard: ok (${routes.size} GET routes: ${Object.keys(ENGINES).length} wrapped engines, ${Object.keys(CATALOGUE).length} catalogued: ` +
  Object.entries(by).map(([l, n]) => `L${l} ${n}`).join(', ') + ')');
