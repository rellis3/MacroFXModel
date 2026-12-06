// js/core/cboe.js: the one door to Cboe.
import assert from 'node:assert/strict';
import { cboeFetch, dailyCsv, chain, URLS, CHAIN_HEADERS, stats, _resetForTest } from './cboe.js';

let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL', name); throw e; });
const resp = (body, status = 200) => ({ ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body) });

await ok('URLs are the exact addresses the readers built', () => {
  assert.equal(URLS.daily('VIX3M'), 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX3M_History.csv');
  assert.equal(URLS.chain('_SPX'), 'https://cdn.cboe.com/api/global/delayed_quotes/options/_SPX.json');
});

await ok('refuses a host that is not Cboe', async () => {
  await assert.rejects(cboeFetch('https://example.com/x.csv'), /not a Cboe source/);
});

await ok('daily CSV: text, the reader label, no default headers', async () => {
  let seen;
  const f = async (url, init) => { seen = { url, init }; return resp('DATE,CLOSE\n01/02/2026,15'); };
  assert.equal(await dailyCsv('VIX', { fetchImpl: f, timeoutMs: 25_000 }), 'DATE,CLOSE\n01/02/2026,15');
  assert.equal(seen.url, URLS.daily('VIX')); assert.equal(seen.init.headers, undefined); assert.ok(seen.init.signal);
  await assert.rejects(dailyCsv('VIX', { fetchImpl: async () => resp('', 403), label: 'CBOE VIX HTTP' }), e => e.message === 'CBOE VIX HTTP 403' && e.status === 403);
});

await ok('timeoutMs 0 sends no signal (a reader that never set a timeout)', async () => {
  let init; await dailyCsv('VIX', { fetchImpl: async (_u, i) => { init = i; return resp('x'); }, timeoutMs: 0 });
  assert.equal(init.signal, undefined);
});

await ok('chain: JSON with the chain headers', async () => {
  let init; const j = await chain('_NDX', { fetchImpl: async (_u, i) => { init = i; return resp('{"data":{"options":[]}}'); } });
  assert.deepEqual(j, { data: { options: [] } }); assert.deepEqual(init.headers, CHAIN_HEADERS);
});

await ok('two readers of the same file at once share one download', async () => {
  _resetForTest();
  const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; await new Promise(r => setTimeout(r, 5)); return resp('A'); };
  try {
    const [a, b] = await Promise.all([dailyCsv('VIX'), dailyCsv('VIX', { headers: { 'User-Agent': 'Mozilla/5.0' } })]);
    assert.equal(a, 'A'); assert.equal(b, 'A'); assert.equal(calls, 1); assert.equal(stats().shared, 1);
  } finally { globalThis.fetch = real; _resetForTest(); }
});

console.log(`cboe: ${n} passed`);
