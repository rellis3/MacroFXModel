// js/researchBacktestRoutes.test.mjs: the research backtest routes moved out of server.js (2027-01-01) still mount,
// all 31 of them in the old order, and the one route that needs no data answers.
import assert from 'node:assert/strict';
import { mountResearchBacktests } from './researchBacktestRoutes.js';

const routes = [], handlers = new Map();
const reg = method => (path, ...fns) => { routes.push(`${method} ${path}`); handlers.set(`${method} ${path}`, fns[fns.length - 1]); };
const app = { get: reg('GET'), post: reg('POST'), put: reg('PUT'), delete: reg('DELETE') };
mountResearchBacktests(app, { fetchFredSeries: async () => [], forwardFillAlign: () => [] });

assert.equal(routes.length, 31, 'all 31 routes mount');
assert.equal(routes[0], 'POST /api/trend-ema-ab/run', 'first route unchanged');
assert.equal(routes[routes.length - 1], 'GET /api/strategy-lab/specs', 'last route unchanged');
assert.equal(new Set(routes).size, routes.length, 'no route twice');

let body = null;
handlers.get('GET /api/strategy-lab/specs')({}, { json: b => { body = b; } });
assert.equal(body.ok, true);
assert.ok(Array.isArray(body.specs) && body.specs.length > 0, 'spec catalogue served');
assert.ok(body.specs.every(s => s.name && s.defaults), 'each spec has a name and defaults');

let status = null, missing = null;
handlers.get('GET /api/rank-ic/status/:jobId')({ params: { jobId: 'nope' } }, { status(c) { status = c; return this; }, json(b) { missing = b; } });
assert.equal(status, 404);
assert.equal(missing.ok, false);
console.log('researchBacktestRoutes: 31 routes mount in order; specs and a missing job answer');
