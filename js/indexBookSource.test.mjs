// node js/indexBookSource.test.mjs: where the per-contract index option book comes from (Cboe, else the laptop's IBKR pull,
// else one plain line), the KV book's validation, and the wiring in server.js / the smile. No network: both readers are fakes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { IBKR_BOOK_KEYS, ibkrBook, chooseIndexBook, noBookLine, bookSourceLabel } from './indexBookSource.js';
import { smileSourceLine } from './smileChart.js';
import { smileSourceHtml } from './terminal/optionsView.js';

let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('✓', name); };
const NOW = Date.parse('2026-11-29T12:00:00Z');
const C = (o = {}) => ({ root: 'SPXW', exp: '2026-12-04', expMs: Date.parse('2026-12-04T20:00:00Z'), dte: 5, T: 0.014, cp: 'P', K: 5900, oi: 100, vol: 0, iv: 0.18, gamma: 0.001, delta: -0.3, ...o });
const cboeBook = { spot: 6000, asOfMs: NOW - 15 * 60e3, contracts: [C(), C({ cp: 'C', K: 6100, iv: 0.14 })] };
const kvBook = (ageH = 5, extra = {}) => ({ data: { spot: 6010, asOfMs: NOW - ageH * 3600e3, source: 'ibkr', data: 'live underlying, delayed-frozen options', contracts: [C(), C({ cp: 'C', K: 6100, oi: null })], ...extra } });
const fail403 = async s => { throw new Error(`Cboe ${s} 403`); };
let kvReads = [];
const kvOf = store => async k => { kvReads.push(k); return store[k] ?? null; };

await t('Cboe answers: source cboe, the KV is never read', async () => {
  kvReads = [];
  const hit = await chooseIndexBook({ sym: '_SPX', now: NOW, fetchCboe: async () => cboeBook, readKv: kvOf({ [IBKR_BOOK_KEYS._SPX]: kvBook() }) });
  assert.equal(hit.source, 'cboe'); assert.equal(hit.j, cboeBook); assert.equal(hit.cboeError, null); assert.equal(hit.at, NOW);
  assert.equal(Math.round(hit.ageH * 60), 15); assert.deepEqual(kvReads, []);
});

await t('Cboe 403 + a KV book: source ibkr with its age, the Cboe reason kept', async () => {
  kvReads = [];
  const hit = await chooseIndexBook({ sym: '_SPX', now: NOW, fetchCboe: fail403, readKv: kvOf({ [IBKR_BOOK_KEYS._SPX]: kvBook(5) }) });
  assert.equal(hit.source, 'ibkr'); assert.equal(hit.ageH, 5); assert.equal(hit.cboeError, 'Cboe _SPX 403');
  assert.deepEqual(kvReads, ['index_book_ibkr_spx_v1']);
  assert.equal(hit.j.spot, 6010); assert.equal(hit.j.contracts.length, 2); assert.equal(hit.j.contracts[1].oi, null);
  assert.equal(hit.j.data, 'live underlying, delayed-frozen options');
});

await t('Cboe empty / unparseable counts as a failure too, and the ETFs have their own keys', async () => {
  const hit = await chooseIndexBook({ sym: 'QQQ', now: NOW, fetchCboe: async () => null, readKv: kvOf({ index_book_ibkr_qqq_v1: kvBook(30).data }) });   // a bare (unwrapped) value reads the same
  assert.equal(hit.source, 'ibkr'); assert.equal(hit.ageH, 30); assert.match(hit.cboeError, /empty or unparseable/);
  assert.deepEqual(Object.keys(IBKR_BOOK_KEYS).sort(), ['IWM', 'QQQ', 'SPY', '_NDX', '_RUT', '_SPX']);
});

await t('neither: one plain-language line, no raw "Cboe _SPX 403"', async () => {
  for (const readKv of [kvOf({}), async () => { throw new Error('kv down'); }, kvOf({ index_book_ibkr_spx_v1: { data: { spot: 0, asOfMs: NOW, contracts: [] } } })]) {
    await assert.rejects(chooseIndexBook({ sym: '_SPX', now: NOW, fetchCboe: fail403, readKv }), e => {
      assert.equal(e.plain, true); assert.equal(e.cboeError, 'Cboe _SPX 403');
      assert.equal(e.message, 'No SPX option chain right now: Cboe refuses the server\'s request for its chain, and no IBKR pull from the laptop is stored yet (run scripts/ibkr/refresh_index_smile.py --push with TWS or IB Gateway open).');
      assert.doesNotMatch(e.message, /_SPX/); return true;
    });
  }
  assert.match(noBookLine('GLD', 'Cboe GLD 500'), /^No GLD option chain right now: the Cboe chain did not load, and there is no other source for it\.$/);
});

await t('ibkrBook drops bad rows and rejects a book with no spot, time or usable contract', () => {
  const b = ibkrBook(kvBook(1, { contracts: [C(), C({ iv: NaN }), C({ iv: 0 }), C({ cp: 'X' }), C({ K: -1 }), C({ T: 0 }), C({ iv: 9 }), null, C({ oi: -5 }), C({ dte: 'x' })] }));
  assert.equal(b.contracts.length, 2); assert.equal(b.contracts[1].oi, null); assert.equal(b.source, 'ibkr');
  assert.equal(ibkrBook(null), null); assert.equal(ibkrBook({ data: { spot: 6000, contracts: [C()] } }), null);
  assert.equal(ibkrBook({ data: { spot: 6000, asOfMs: NOW, contracts: [C({ iv: 0 })] } }), null);
});

await t('labels: the smile note and the Options tab chip say the source and the age', () => {
  assert.equal(bookSourceLabel('cboe'), 'Cboe delayed chain');
  assert.equal(bookSourceLabel('ibkr', 5.2), 'IBKR (laptop pull, 5h old)'); assert.equal(bookSourceLabel('ibkr', 75), 'IBKR (laptop pull, 3 days old)');
  assert.equal(bookSourceLabel('ibkr', 0.2), 'IBKR (laptop pull, under an hour old)'); assert.equal(bookSourceLabel('ibkr', null), 'IBKR (laptop pull, age unknown)');
  assert.equal(smileSourceLine({ source: 'ibkr', ageH: 5 }), 'Source: IBKR (laptop pull, 5h old), because Cboe did not serve its chain.');
  assert.equal(smileSourceLine({ source: 'cboe' }), 'Source: Cboe delayed chain.'); assert.equal(smileSourceLine({}), 'Source: Cboe delayed chain.');
  const ib = smileSourceHtml({ ok: true, source: 'ibkr', asOfMs: NOW - 5 * 3600e3, ageH: 5, cboeError: 'Cboe _SPX 403' }, { now: NOW });
  assert.match(ib, />IBKR</); assert.match(ib, /chain pulled 5h ago/); assert.match(ib, /data-age="ok"/);
  assert.match(smileSourceHtml({ ok: true, source: 'ibkr', ageH: 130 }, { now: NOW }), /data-age="bad"[^>]*>chain pulled 5 days ago · very stale/);
  assert.match(smileSourceHtml({ ok: true, source: 'cboe', asOfMs: NOW - 15 * 60e3 }, { now: NOW }), />Cboe<.*chain quoted 15 min ago/);
  assert.equal(smileSourceHtml({ ok: false }), '');
});

await t('wiring: server.js serves the book through chooseIndexBook and marks the route; the six keys are registered', () => {
  const server = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  assert.match(server, /import \{ chooseIndexBook as _chooseIndexBook, IBKR_BOOK_KEYS as _IBKR_BOOK_KEYS \} from '\.\/js\/indexBookSource\.js'/);
  const fn = server.slice(server.indexOf('async function _cboeBookFor('), server.indexOf("app.get('/api/cboe-contracts'"));
  assert.match(fn, /_chooseIndexBook\(\{ sym, now: Date\.now\(\), readKv: k => _kvJson\(k\)/);
  const route = server.slice(server.indexOf("app.get('/api/cboe-contracts'"), server.indexOf('// ── Dealer hedging, plain English'));
  assert.match(route, /source: hit\.source, ageH:/); assert.match(route, /plain: !!e\.plain/);
  const lap = server.match(/const _LAPTOP_FED = \[([^\]]+)\]/)[1];
  const kvjs = readFileSync(new URL('../kv.js', import.meta.url), 'utf8'), worker = readFileSync(new URL('../_worker.js', import.meta.url), 'utf8');
  const store = readFileSync(new URL('./storeRegistry.js', import.meta.url), 'utf8');
  for (const k of Object.values(IBKR_BOOK_KEYS)) {
    assert.ok(lap.includes(`'kv:${k}'`), `${k} in _LAPTOP_FED`);
    assert.ok(kvjs.includes(`'${k}'`), `${k} in kv.js`); assert.equal(worker.split(`'${k}'`).length - 1, 2, `${k} in both _worker.js lists`);
    assert.ok(store.includes(`  ${k}: R(`), `${k} in storeRegistry`);
  }
  const bat = readFileSync(new URL('../scripts/rates_line/run_cb_expectations.bat', import.meta.url), 'utf8');
  assert.match(bat, /refresh_index_smile\.py --push/);
});

console.log(`\n${n} passed`);
