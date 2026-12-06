// js/core/cbDocs.js: the one door to the central banks' own pages (a logged drop-in for fetch).
import assert from 'node:assert/strict';
import { cbFetch, bankOf, pullStats, _resetStats } from './cbDocs.js';

_resetStats();
assert.equal(bankOf('https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm'), 'Fed');
assert.equal(bankOf('https://www.rbnz.govt.nz/feeds/news'), 'RBNZ');
assert.equal(bankOf('https://example.com/x'), 'other'); assert.equal(bankOf('not a url'), 'other');

const res = (status, body = 'x') => ({ status, ok: status < 400, text: async () => body });
const init = { headers: { 'User-Agent': 'UA' } };
let seen; const r = await cbFetch('https://www.ecb.europa.eu/press/pr/html/index.en.html?q=1', init, { fetchImpl: async (u, i) => { seen = [u, i]; return res(200, 'ok'); } });
assert.equal(seen[0], 'https://www.ecb.europa.eu/press/pr/html/index.en.html?q=1'); assert.equal(seen[1], init); assert.equal(await r.text(), 'ok');
const blocked = await cbFetch('https://www.rbnz.govt.nz/news', init, { fetchImpl: async () => res(403) });
assert.equal(blocked.status, 403);
const boom = new Error('timeout');
await assert.rejects(cbFetch('https://www.snb.ch/x', init, { fetchImpl: async () => { throw boom; } }), e => e === boom);
// globalThis.fetch is read at call time, so readers' tests that stub it keep working
const real = globalThis.fetch; globalThis.fetch = async () => res(200, 'stub');
try { assert.equal(await (await cbFetch('https://www.boj.or.jp/en/', init)).text(), 'stub'); } finally { globalThis.fetch = real; }

const s = pullStats();
assert.equal(s.pulls, 4); assert.equal(s.succeeded, 2); assert.equal(s.failed, 1); assert.equal(s.thrown, 1);
assert.equal(s.byBank.RBNZ.byStatus['403'], 1); assert.equal(s.byBank.SNB.lastStatus, 'error');
assert.ok(!JSON.stringify(s).includes('q=1'), 'query strings are never logged');
console.log('core cbDocs: ok');
