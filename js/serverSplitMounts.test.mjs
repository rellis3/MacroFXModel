// js/serverSplitMounts.test.mjs: every module moved out of server.js by the split (plans/SERVER_SPLIT_PLAN.md) still
// mounts on its own and registers every route written in it, once each and in file order. The values server.js passes
// in are stand-ins here; this checks the move, not the routes' answers (those are checked live after each push).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MOVED = [
  ['researchBacktestRoutes', 'mountResearchBacktests'],
  ['rangeSpreadBacktestRoutes', 'mountRangeSpreadBacktests'],
  ['mveRoutes', 'mountMve'],
  ['forecastHarnessRoutes', 'mountForecastHarnesses'],
  ['factorBookRoutes', 'mountFactorBook'],
  ['tradeLabRoutes', 'mountTradeLab'],
  ['asiaRangeBacktestRoutes', 'mountAsiaRangeBacktests'],
  ['fadeResearchRoutes', 'mountFadeResearch'],
  ['qmrGoldJournalRoutes', 'mountQmrGoldJournal'],
  ['reversalResearchRoutes', 'mountReversalResearch'],
];
const stub = () => undefined;
const deps = new Proxy({}, { get: (_, k) => (k === '__dirname' ? root : k === 'state' ? {} : /^[A-Z_]+$/.test(String(k).replace(/^_/, '')) ? [] : stub) });

const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
for (const [mod, mount] of MOVED) {
  const text = fs.readFileSync(path.join(root, 'js', `${mod}.js`), 'utf8');
  const written = [...text.matchAll(/^\s*app\.(get|post|put|delete|patch|all)\(\s*(['"`])([^'"`]+)\2/gm)].map(m => `${m[1].toUpperCase()} ${m[3]}`);
  const seen = [];
  const reg = method => (p) => { seen.push(`${method} ${p}`); };
  const app = { get: reg('GET'), post: reg('POST'), put: reg('PUT'), delete: reg('DELETE'), patch: reg('PATCH'), all: reg('ALL') };
  const m = await import(`./${mod}.js`);
  assert.equal(typeof m[mount], 'function', `${mod} exports ${mount}`);
  m[mount](app, deps);
  assert.deepEqual(seen, written, `${mod}: every route mounts, in file order`);
  assert.ok(new RegExp(`^${mount}\\(app\\b`, 'm').test(server), `server.js calls ${mount}`);
  console.log(`  ${mod}: ${seen.length} routes`);
}
console.log(`serverSplitMounts: ${MOVED.length} moved modules mount`);
