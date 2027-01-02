// node js/egressMeter.test.mjs — the ingress half of the meter (2027-01-01).
// The two properties worth pinning: ingress must NOT pollute the egress cost
// projection (the owner reads projected_usd_per_month as a bill), and a label
// must never carry a query string (FRED ?api_key=, Finnhub ?token= — this
// ledger is persisted to KV and served by /api/egress-audit).
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { noteBytes, noteR2Get, r2KeyLabel, fetchLabel, installFetchMeter, _resetFetchMeter, egressSnapshot, INGRESS_BUCKETS } from './egressMeter.js';

// ── labels ───────────────────────────────────────────────────────────────────
assert.equal(r2KeyLabel('m1-decoded/eurusd.bin'), 'm1-decoded/*');
assert.equal(r2KeyLabel('m1/gold_m1.parquet'), 'm1/*');
assert.equal(r2KeyLabel('top.json'), 'top.json');
assert.equal(r2KeyLabel(''), '(root)');

assert.equal(fetchLabel('https://api.stlouisfed.org/fred/series/observations?series_id=DGS10&api_key=SECRET'), 'api.stlouisfed.org/fred/series');
assert.equal(fetchLabel('https://finnhub.io/api/v1/calendar/economic?token=SECRET'), 'finnhub.io/api/v1');
assert.equal(fetchLabel('https://api-fxtrade.oanda.com/v3/instruments/EUR_USD/candles?count=500'), 'api-fxtrade.oanda.com/v3/instruments');
assert.equal(fetchLabel('https://example.com'), 'example.com');
assert.equal(fetchLabel('not a url'), '(unparsed)');
for (const u of ['https://a.com/x?api_key=SECRET', 'https://b.com/y?token=SECRET&z=1']) {
  assert.ok(!/SECRET|api_key|token/.test(fetchLabel(u)), `label must not leak credentials: ${fetchLabel(u)}`);
}

// ── ingress must not touch the egress bill ───────────────────────────────────
const before = egressSnapshot();
noteBytes('http', 'GET /api/test [node]', 1_000_000);       // out
noteR2Get('m1-decoded/eurusd.bin', 92_500_000);             // in
noteBytes('fetch', 'api-fxtrade.oanda.com/v3/instruments', 500_000);
const after = egressSnapshot();

assert.equal(Math.round((after.total_gb - before.total_gb) * 1e3), 1, 'egress total moved by the 1 MB http write only');
assert.equal(Math.round((after.ingress.total_gb - before.ingress.total_gb) * 1e3), 93, 'ingress total moved by 93 MB');
assert.ok(after.ingress.by_bucket_gb.r2in > 0 && after.ingress.by_bucket_gb.fetch > 0);
assert.deepEqual(Object.keys(after.ingress.by_bucket_gb).sort(), [...INGRESS_BUCKETS].sort());

// the ranked ingress list is what names the offender
const top = after.ingress.top.find(r => r.label === 'm1-decoded/*');
assert.ok(top && top.bucket === 'r2in' && top.mb >= 92, 'the big R2 prefix ranks in ingress.top');
assert.ok(!after.top.some(r => r.label === 'm1-decoded/*'), 'ingress rows must not appear in the egress ranking');
assert.ok(after.days.at(-1).in_gb > 0 && 'r2in_gb' in after.days.at(-1), 'the day series carries ingress');

// an unknown bucket is ignored rather than throwing
assert.doesNotThrow(() => noteBytes('nonsense', 'x', 10));

// ── fetch wrapper ────────────────────────────────────────────────────────────
const LEN = 2048;
const fake = { fetch: async (url) => ({ url: String(url), bodyUsed: false, headers: { get: (k) => (k === 'content-length' ? String(LEN) : null) } }) };
const orig = fake.fetch;
assert.equal(installFetchMeter(fake), true);
assert.notEqual(fake.fetch, orig, 'fetch was wrapped');
assert.equal(installFetchMeter(fake), false, 'wrapping is idempotent');

const res = await fake.fetch('https://api-fxtrade.oanda.com/v3/accounts/X/pricing?instruments=EUR_USD');
assert.equal(res.bodyUsed, false, 'the meter must not consume the body');
const oanda = egressSnapshot(200).ingress.top.find(r => r.label === 'api-fxtrade.oanda.com/v3/accounts');
assert.ok(oanda, 'counted under a query-free label');
assert.equal(oanda.bucket, 'fetch');
assert.equal(oanda.bytes, LEN, 'counted exactly content-length');

// a response with no content-length counts as coverage, not bytes
_resetFetchMeter(fake, orig);
const noLen = { fetch: async () => ({ headers: { get: () => null } }) };
installFetchMeter(noLen);
await noLen.fetch('https://example.com/stream');
const snap = egressSnapshot(200);
assert.ok(!snap.ingress.top.some(r => r.label === 'example.com/stream'), 'no content-length adds no bytes');
assert.equal(snap.ingress.unmetered_responses_since_boot, 1);

// a meter failure must never break the caller
_resetFetchMeter(noLen);
const hostile = { fetch: async () => ({ get headers() { throw new Error('boom'); } }) };
installFetchMeter(hostile);
assert.ok(await hostile.fetch('https://example.com/x'), 'caller still gets its response when metering throws');
_resetFetchMeter(hostile);

// ── wiring: every R2 GET must be metered, and the fetch meter must be installed ──
// Counting rather than listing: a new GetObjectCommand anywhere in these files
// turns this red until it is metered, which a hand-kept list would not.
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of ['js/r2Store.js', 'js/volBacktestM1Engine.js']) {
  const src = readFileSync(path.join(repo, f), 'utf8');
  const gets = (src.match(/new GetObjectCommand/g) || []).length;
  const noted = (src.match(/noteR2Get\(/g) || []).length;
  assert.ok(gets > 0, `${f} should still read from R2`);
  assert.equal(noted, gets, `${f}: ${gets} R2 GET(s) but ${noted} metered — every download must call noteR2Get`);
}
const server = readFileSync(path.join(repo, 'server.js'), 'utf8');
assert.match(server, /^installFetchMeter\(\);$/m, 'server.js must install the fetch meter at boot');
assert.ok(server.indexOf('installFetchMeter();') < server.indexOf('const app = express();'),
  'the fetch meter goes in before the app is built, so background jobs are covered');

console.log('egress meter check: ok (ingress separate from the bill, labels query-free, fetch wrapper safe)');
