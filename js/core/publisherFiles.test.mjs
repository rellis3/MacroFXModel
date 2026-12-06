// js/core/publisherFiles.js: the one door to the issuers' and researchers' data files.
import assert from 'node:assert/strict';
import { pubFetch, URLS, HOSTS } from './publisherFiles.js';

let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL', name); throw e; });
const resp = (body, status = 200) => ({ ok: status < 400, status, text: async () => body, arrayBuffer: async () => new TextEncoder().encode(body).buffer });

await ok('URLs are the exact addresses the readers used', () => {
  assert.equal(URLS.spdrGld, 'https://api.spdrgoldshares.com/api/v1/historical-archive?product=gld&exchange=NYSE&lang=en');
  assert.equal(URLS.isharesIau, 'https://www.ishares.com/us/products/239561/ishares-gold-trust-fund');
  assert.equal(URLS.gprDaily, 'https://www.matteoiacoviello.com/gpr_files/data_gpr_daily_recent.xls');
  for (const u of Object.values(URLS)) assert.ok(HOSTS.includes(new URL(typeof u === 'function' ? u('20261205000000') : u).host));
});

await ok('refuses a host that is not listed', async () => {
  await assert.rejects(pubFetch('https://example.com/x.xls'), /not a listed publisher file/);
});

await ok('no default headers; the reader label and status on failure', async () => {
  let seen;
  await pubFetch(URLS.gprDaily, { as: 'buffer', fetchImpl: async (u, init) => { seen = init; return resp('PK'); } });
  assert.ok(!('headers' in seen));
  await assert.rejects(pubFetch(URLS.gprDaily, { label: s => `GPR fetch failed (${s})`, fetchImpl: async () => resp('', 404) }), e => e.message === 'GPR fetch failed (404)' && e.status === 404);
  await assert.rejects(pubFetch(URLS.isharesIau, { label: 'HTTP', fetchImpl: async () => resp('', 403) }), e => e.message === 'HTTP 403');
});

console.log(`publisherFiles: ${n} passed`);
