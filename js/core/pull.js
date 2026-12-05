// The one download routine behind every outside-data service in js/core (layer 0). A service file (officialStats.js,
// calendarSources.js, ...) holds only its source addresses and calls pull(); the fetching, sharing, caching and error text
// live here once.
//
//   pull(url, { as, timeoutMs, headers, label, maxAgeMs, cacheTag, fetchImpl })
//     as         'text' (default), 'json' or 'buffer'
//     label      the reader's own error text: `${label} ${status}`, or a function (status, url, body) => message.
//                Default `${host} HTTP ${status}`. The error carries .status.
//     maxAgeMs   serve a copy fetched within this many ms with the same cacheTag (default 0: always a fresh pull)
//     fetchImpl  a test's fake fetch; injected calls are never shared or cached
//   Identical requests in flight share one download.
//   stats()  pulls, shared, cached and failed counts, by host.

const _inflight = new Map(), _cache = new Map(), _stats = { pulls: 0, shared: 0, cached: 0, failed: 0, byHost: {} };
export const hostOf = url => { try { return new URL(url).host; } catch { return ''; } };

export async function pull(url, { as = 'text', timeoutMs = 30_000, headers, label, maxAgeMs = 0, cacheTag = '', fetchImpl } = {}) {
  const host = hostOf(url);
  const get = async f => {
    const r = await f(url, { ...(headers ? { headers } : {}), redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) {
      const body = typeof label === 'function' ? await r.text().catch(() => '') : '';
      const msg = typeof label === 'function' ? label(r.status, url, body) : `${label ?? `${host} HTTP`} ${r.status}`;
      throw Object.assign(new Error(msg), { status: r.status });
    }
    return as === 'json' ? r.json() : as === 'buffer' ? Buffer.from(await r.arrayBuffer()) : r.text();
  };
  if (fetchImpl) return get(fetchImpl);   // a test's fake: never shared
  const key = `${as} ${url}`;
  if (maxAgeMs > 0) { const hit = _cache.get(key); if (hit && hit.tag === cacheTag && Date.now() - hit.at < maxAgeMs) { _stats.cached++; return hit.v; } }
  if (_inflight.has(key)) { _stats.shared++; return _inflight.get(key); }
  _stats.pulls++; _stats.byHost[host] = (_stats.byHost[host] ?? 0) + 1;
  const p = get(fetch).then(v => { if (maxAgeMs > 0) _cache.set(key, { at: Date.now(), tag: cacheTag, v }); return v; },
    e => { _stats.failed++; throw e; }).finally(() => _inflight.delete(key));
  _inflight.set(key, p);
  return p;
}

export const stats = () => ({ ..._stats, byHost: { ..._stats.byHost }, cachedFiles: _cache.size });
export const _resetForTest = () => { _inflight.clear(); _cache.clear(); Object.assign(_stats, { pulls: 0, shared: 0, cached: 0, failed: 0, byHost: {} }); };
