// js/core/web.test.mjs: the generic download door passes the request and the Response through unchanged and logs each pull without the query.
import assert from 'node:assert/strict';
import { webFetch, pullStats, _resetStats } from './web.js';

_resetStats();
const seen = [];
const ok = async (u, i) => { seen.push([u, i]); return { status: 200, ok: true, tag: 'same' }; };
const r = await webFetch('https://feeds.example.org/rss?token=SECRET', { headers: { a: 1 } }, { group: 'news', fetchImpl: ok });
assert.equal(r.tag, 'same');                                                      // fetch's own Response
assert.deepEqual(seen[0], ['https://feeds.example.org/rss?token=SECRET', { headers: { a: 1 } }]);   // the same request
await webFetch('https://x.test/a', undefined, { group: 'news', fetchImpl: async () => ({ status: 503 }) });
await assert.rejects(webFetch('https://y.test/b', undefined, { fetchImpl: async () => { throw new Error('boom'); } }), /boom/);
const s = pullStats();
assert.equal(s.pulls, 3); assert.equal(s.succeeded, 1); assert.equal(s.failed, 1); assert.equal(s.thrown, 1);
assert.equal(s.byGroup.news.pulls, 2); assert.equal(s.byGroup.other.pulls, 1);
assert.ok(!JSON.stringify(s).includes('SECRET'), 'query strings are never logged');
console.log('web door ok');
