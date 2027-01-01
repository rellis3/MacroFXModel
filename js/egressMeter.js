// Egress meter — where do the bytes that LEAVE this box go?
//
// Railway bills outbound bandwidth ($0.05/GB) and gives one number for the
// whole service; the 2026-09-15..17 window showed 392 GB in 2.6 days (~6 GB/h)
// against a projected $128 bill, with no way to see which endpoint or
// background job was responsible. This counts every byte in three buckets,
// since process boot, and GET /api/egress-audit reports them ranked:
//
//   http — every response body, by route template (after compression, so
//          it's the number the bill sees), split by client class so a bot
//          polling a fat endpoint shows up separately from a browser tab
//   kv   — every Cloudflare KV PUT body, by key (the KV REST API is outbound)
//   r2   — every R2 upload from server.js, by key prefix
//
// Persists across redeploys (this box redeploys several times a day, so a
// since-boot number alone never accumulated a useful picture): the ledger is
// loaded from KV key `egress_audit` at boot, flushed every FLUSH_MS and on
// SIGTERM, and carries per-label totals since `since` plus a per-UTC-day
// series (last 60 days) so the trend after a fix is visible, not just the
// total. Counting itself stays pure and synchronous -- no I/O on any
// request path; the flush is the only writer.

export const KV_KEY = 'egress_audit';
const FLUSH_MS = 5 * 60_000;
const DAYS_KEPT = 60;

// Bytes OUT are what Railway bills ($0.05/GB). Bytes IN are not billed, but on
// 2026-12-31 the service pulled ~100 GB/day of ingress and nothing in this repo
// could attribute a single byte of it: the job meter (/api/services) times jobs
// but never weighs them, and everything below counted only what left the box.
// The two totals stay APART so the egress cost projection keeps its meaning --
// folding ingress into it would quietly triple a number the owner reads as a bill.
//   r2in  -- every R2 GET (the M1 archive and its decoded snapshots live here)
//   fetch -- every outbound HTTP response body, by host + path prefix
const OUT_BUCKETS = ['http', 'kv', 'r2'];
const IN_BUCKETS  = ['r2in', 'fetch'];
const ALL_BUCKETS = [...OUT_BUCKETS, ...IN_BUCKETS];
export const INGRESS_BUCKETS = IN_BUCKETS;

const _buckets = Object.fromEntries(ALL_BUCKETS.map(b => [b, new Map()]));
const _zeroDay = () => Object.fromEntries(ALL_BUCKETS.map(b => [b, 0]));
const _days = new Map();                 // 'YYYY-MM-DD' -> per-bucket bytes
let _since = new Date().toISOString();
let _deploys = 1;
let _totalBytes = 0;                     // OUT only -- drives projected_usd_per_month
let _totalIn = 0;                        // IN only
let _bootAt = Date.now();
let _dirty = false;
let _fetchNoLength = 0;                  // responses with no content-length: coverage, not bytes (since boot)
let _fetchWrapped = false;
let _kv = null;                          // { get(key), put(key, value) } -- injected by server.js

function _today() { return new Date().toISOString().slice(0, 10); }

export function noteBytes(bucket, label, bytes) {
  if (!bytes || bytes <= 0) return;
  const m = _buckets[bucket];
  if (!m) return;
  const row = m.get(label) || { bytes: 0, count: 0 };
  row.bytes += bytes;
  row.count += 1;
  m.set(label, row);
  const d = _today();
  const day = _days.get(d) || _zeroDay();
  day[bucket] = (day[bucket] || 0) + bytes;
  _days.set(d, day);
  if (IN_BUCKETS.includes(bucket)) _totalIn += bytes; else _totalBytes += bytes;
  _dirty = true;
}

function _serialize() {
  const obj = m => Object.fromEntries([...m.entries()]);
  const days = [..._days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-DAYS_KEPT);
  return { since: _since, deploys: _deploys, total_bytes: _totalBytes, total_in_bytes: _totalIn,
           savedAt: new Date().toISOString(),
           buckets: Object.fromEntries(ALL_BUCKETS.map(b => [b, obj(_buckets[b])])),
           days: Object.fromEntries(days) };
}

function _restore(saved) {
  if (!saved || typeof saved !== 'object') return;
  _since = saved.since || _since;
  _deploys = (saved.deploys || 0) + 1;
  _totalBytes += saved.total_bytes || 0;
  _totalIn += saved.total_in_bytes || 0;          // absent in ledgers written before the ingress buckets existed
  // ADD the saved totals onto whatever this boot already counted (requests
  // served while the ledger was loading), never replace.
  for (const b of ALL_BUCKETS) {
    for (const [label, row] of Object.entries(saved.buckets?.[b] || {})) {
      const cur = _buckets[b].get(label) || { bytes: 0, count: 0 };
      _buckets[b].set(label, { bytes: cur.bytes + (row.bytes || 0), count: cur.count + (row.count || 0) });
    }
  }
  for (const [d, row] of Object.entries(saved.days || {})) {
    const cur = _days.get(d) || _zeroDay();
    for (const b of ALL_BUCKETS) cur[b] = (cur[b] || 0) + (row[b] || 0);
    _days.set(d, cur);
  }
  _dirty = true;
}

// server.js calls this once with its kv module. Loads the ledger, then flushes
// on a timer and on shutdown. Never throws -- a KV hiccup just means this
// deploy's numbers start from the last flush.
export async function egressPersist(kvApi, { exitOnSignal = true } = {}) {
  _kv = kvApi;
  try {
    const raw = await _kv.get(KV_KEY);
    const saved = typeof raw === 'string' ? JSON.parse(raw) : raw;
    _restore(saved);
  } catch (e) { console.warn('[egress] ledger load failed, starting fresh:', e.message); }
  const flush = async () => {
    if (!_dirty || !_kv) return;
    _dirty = false;
    try { await _kv.put(KV_KEY, JSON.stringify(_serialize())); }
    catch (e) { _dirty = true; console.warn('[egress] ledger flush failed:', e.message); }
  };
  const timer = setInterval(flush, FLUSH_MS);
  timer.unref?.();
  // exitOnSignal: false when the host has its own shutdown handler (server.js) that calls the returned flush and decides
  // when to exit. Exiting here cut that handler short: the wait for an in-flight model call never happened.
  if (exitOnSignal) for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => { flush().finally(() => process.exit(0)); });
  return flush;
}

function _clientClass(ua = '') {
  if (/python-requests|python-urllib|aiohttp/i.test(ua)) return 'py';
  if (/node|undici|axios|got\//i.test(ua)) return 'node';
  if (/Mozilla/i.test(ua)) return 'browser';
  if (!ua) return 'none';
  return 'other';
}

// Express middleware. Register it BEFORE compression(): compression replaces
// res.write/res.end with its own and calls the previous ones with the
// compressed chunks, so counting at this layer sees the on-the-wire size.
export function egressMiddleware(req, res, next) {
  let sent = 0;
  const origWrite = res.write;
  const origEnd = res.end;
  res.write = function (chunk, ...rest) {
    if (chunk) sent += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk, typeof rest[0] === 'string' ? rest[0] : undefined);
    return origWrite.call(this, chunk, ...rest);
  };
  res.end = function (chunk, ...rest) {
    if (chunk && typeof chunk !== 'function') sent += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk, typeof rest[0] === 'string' ? rest[0] : undefined);
    return origEnd.call(this, chunk, ...rest);
  };
  res.on('finish', () => {
    // Route template where Express has one (app.get('/api/x/:pair')), else the
    // literal path with any query stripped -- static files and 404s land here.
    const tmpl = req.route?.path ? (req.baseUrl || '') + req.route.path : (req.path || req.url.split('?')[0]);
    noteBytes('http', `${req.method} ${tmpl} [${_clientClass(req.get('user-agent'))}]`, sent);
  });
  next();
}

function _rank(m, limit, total = _totalBytes) {
  return [...m.entries()]
    .map(([label, r]) => ({ label, bytes: r.bytes, count: r.count, avg_kb: +(r.bytes / r.count / 1024).toFixed(1) }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, limit)
    .map(r => ({ ...r, mb: +(r.bytes / 1e6).toFixed(2), share_pct: +((100 * r.bytes) / Math.max(1, total)).toFixed(1) }));
}

export function egressSnapshot(limit = 40) {
  const hours = Math.max(1 / 60, (Date.now() - Date.parse(_since)) / 3_600_000);
  const sum = m => [...m.values()].reduce((a, r) => a + r.bytes, 0);
  const gbPerDay = (_totalBytes / 1e9) * (24 / hours);
  const days = [..._days.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-14)
    .map(([d, r]) => ({ day: d, gb: +(((r.http || 0) + (r.kv || 0) + (r.r2 || 0)) / 1e9).toFixed(3),
                        http_gb: +((r.http || 0) / 1e9).toFixed(3), kv_gb: +((r.kv || 0) / 1e9).toFixed(3), r2_gb: +((r.r2 || 0) / 1e9).toFixed(3),
                        in_gb: +(((r.r2in || 0) + (r.fetch || 0)) / 1e9).toFixed(3),
                        r2in_gb: +((r.r2in || 0) / 1e9).toFixed(3), fetch_gb: +((r.fetch || 0) / 1e9).toFixed(3) }));
  const inGbPerDay = (_totalIn / 1e9) * (24 / hours);
  return {
    since: _since,
    deploys: _deploys,
    this_boot: new Date(_bootAt).toISOString(),
    hours: +hours.toFixed(2),
    days,
    total_gb: +(_totalBytes / 1e9).toFixed(3),
    projected_gb_per_day: +gbPerDay.toFixed(2),
    projected_usd_per_month: +(gbPerDay * 30 * 0.05).toFixed(2),
    by_bucket_gb: { http: +(sum(_buckets.http) / 1e9).toFixed(3), kv: +(sum(_buckets.kv) / 1e9).toFixed(3), r2: +(sum(_buckets.r2) / 1e9).toFixed(3) },
    top: [
      ..._rank(_buckets.http, limit, _totalBytes).map(r => ({ bucket: 'http', ...r })),
      ..._rank(_buckets.kv, limit, _totalBytes).map(r => ({ bucket: 'kv', ...r })),
      ..._rank(_buckets.r2, limit, _totalBytes).map(r => ({ bucket: 'r2', ...r })),
    ].sort((a, b) => b.bytes - a.bytes).slice(0, limit),
    // Bytes IN. Not billed, but this is the half nobody could see: sort `ingress.top`
    // by bytes and the job that is re-pulling an archive names itself.
    ingress: {
      total_gb: +(_totalIn / 1e9).toFixed(3),
      projected_gb_per_day: +inGbPerDay.toFixed(2),
      by_bucket_gb: Object.fromEntries(IN_BUCKETS.map(b => [b, +(sum(_buckets[b]) / 1e9).toFixed(3)])),
      top: IN_BUCKETS.flatMap(b => _rank(_buckets[b], limit, _totalIn).map(r => ({ bucket: b, ...r })))
        .sort((a, b) => b.bytes - a.bytes).slice(0, limit),
      unmetered_responses_since_boot: _fetchNoLength,
    },
    note: 'Bytes leaving this process (http/kv/r2) and entering it (r2in/fetch). Python loops (refresh_m1 R2 uploads: ~26 x ~25MB per market hour until throttled) are not visible here. A fetch response without content-length is counted in ingress.unmetered_responses, not in the bytes.',
  };
}

// ── Ingress collectors ───────────────────────────────────────────────────────
// Two sources cover essentially all of it: R2 GETs (the M1 archive and its
// decoded snapshots, tens of MB a call) and outbound HTTP (OANDA, FRED, Yahoo,
// Finnhub, RSS). Both label by a COARSE key -- a key prefix or host + two path
// segments -- so the ledger stays small and a per-instrument path cannot blow
// the map up to thousands of rows.

/** 'm1-decoded/eurusd.bin' -> 'm1-decoded/*' : one row per prefix, not per object. */
export function r2KeyLabel(key = '') {
  const k = String(key);
  return k.includes('/') ? k.replace(/\/[^/]+$/, '/*') : (k || '(root)');
}

/** Count one R2 download. `bytes` is resp.ContentLength (exact, free, already in the reply). */
export function noteR2Get(key, bytes) { noteBytes('r2in', r2KeyLabel(key), bytes); }

/**
 * Host + first two path segments. The QUERY IS ALWAYS DROPPED: FRED (?api_key=),
 * Finnhub (?token=) and others carry credentials there, and this ledger is
 * persisted to KV and served by /api/egress-audit. Never put a raw URL in a label.
 */
export function fetchLabel(url) {
  try {
    const raw = typeof url === 'string' ? url : (url?.url ?? String(url));
    const u = new URL(raw);
    const seg = u.pathname.split('/').filter(Boolean).slice(0, 2).join('/');
    return seg ? `${u.host}/${seg}` : u.host;
  } catch { return '(unparsed)'; }
}

/**
 * Wrap global fetch so every response body counts towards ingress. Idempotent,
 * and deliberately forgiving: metering must never change what a caller sees, so
 * the body is NOT read (content-length only -- reading it would consume the
 * stream) and every failure inside the meter is swallowed. Responses with no
 * content-length (chunked) are counted as coverage, not as bytes.
 */
export function installFetchMeter(target = globalThis) {
  if (_fetchWrapped || typeof target?.fetch !== 'function') return false;
  const orig = target.fetch;
  target.fetch = async function meteredFetch(input, init) {
    const res = await orig.call(this, input, init);
    try {
      const len = Number(res?.headers?.get?.('content-length'));
      if (Number.isFinite(len) && len > 0) noteBytes('fetch', fetchLabel(input), len);
      else _fetchNoLength += 1;
    } catch { /* never break a caller */ }
    return res;
  };
  _fetchWrapped = true;
  return true;
}

/** Tests only: undo installFetchMeter and reset the coverage counter. */
export function _resetFetchMeter(target = globalThis, orig = null) {
  if (orig) target.fetch = orig;
  _fetchWrapped = false; _fetchNoLength = 0;
}
