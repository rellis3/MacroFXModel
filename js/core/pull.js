// The one download routine behind every outside-data service in js/core (layer 0). A service file (officialStats.js,
// calendarSources.js, ...) holds only its source addresses and calls pull(); the fetching, sharing, caching and error text
// live here once.
//
//   pull(url, { as, timeoutMs, headers, method, body, label, maxAgeMs, cacheTag, fetchImpl })
//     as         'text' (default), 'json', 'buffer' or 'page' ({ text, url }: url is the address after any redirect)
//     timeoutMs  default 30 s; 0 means no timeout (a reader that never set one)
//     method, body  for a source asked by POST (BLS, StatCan): a body alone means POST. Shared in flight only with the same
//                method and body, never cached. Left out, the request is the plain GET it always was
//     label      the reader's own error text: `${label} ${status}`, or a function (status, url, body) => message.
//                Default `${host} HTTP ${status}`. The error carries .status (and .retryAfter, the Retry-After header, when sent).
//     maxAgeMs   serve a copy fetched within this many ms with the same cacheTag (default 0: always a fresh pull)
//     fetchImpl  a test's fake fetch; injected calls are never shared or cached
//   Identical requests in flight share one download.
//   stats()  pulls, shared, cached and failed counts, by host.

const _inflight = new Map(), _cache = new Map(), _stats = { pulls: 0, shared: 0, cached: 0, failed: 0, byHost: {} };
export const hostOf = url => { try { return new URL(url).host; } catch { return ''; } };

export async function pull(url, { as = 'text', timeoutMs = 30_000, headers, method, body, label, maxAgeMs = 0, cacheTag = '', fetchImpl } = {}) {
  const host = hostOf(url), verb = method ?? (body != null ? 'POST' : undefined);
  const get = async f => {
    const r = await f(url, { ...(verb ? { method: verb } : {}), ...(headers ? { headers } : {}), ...(body != null ? { body } : {}), redirect: 'follow',
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}) });
    if (!r.ok) {
      const body = typeof label === 'function' ? await r.text().catch(() => '') : '';
      const msg = typeof label === 'function' ? label(r.status, url, body) : `${label ?? `${host} HTTP`} ${r.status}`;
      const retryAfter = r.headers?.get?.('retry-after') ?? null;   // a refusing host's own wait (seconds or a date), for a reader that backs off
      throw Object.assign(new Error(msg), { status: r.status, ...(retryAfter != null ? { retryAfter } : {}) });
    }
    return as === 'json' ? r.json() : as === 'buffer' ? Buffer.from(await r.arrayBuffer()) : as === 'page' ? { text: await r.text(), url: r.url } : r.text();
  };
  if (fetchImpl) return get(fetchImpl);   // a test's fake: never shared
  const plain = !verb && body == null, key = plain ? `${as} ${url}` : `${as} ${verb ?? 'GET'} ${url} ${body ?? ''}`;   // a POST is shared only with the same body
  if (maxAgeMs > 0 && plain) { const hit = _cache.get(key); if (hit && hit.tag === cacheTag && Date.now() - hit.at < maxAgeMs) { _stats.cached++; return hit.v; } }
  if (_inflight.has(key)) { _stats.shared++; return _inflight.get(key); }
  _stats.pulls++; _stats.byHost[host] = (_stats.byHost[host] ?? 0) + 1;
  const p = get(fetch).then(v => { if (maxAgeMs > 0 && plain) _cache.set(key, { at: Date.now(), tag: cacheTag, v }); return v; },
    e => { _stats.failed++; throw e; }).finally(() => _inflight.delete(key));
  _inflight.set(key, p);
  return p;
}

export const stats = () => ({ ..._stats, byHost: { ..._stats.byHost }, cachedFiles: _cache.size });
export const _resetForTest = () => { _inflight.clear(); _cache.clear(); Object.assign(_stats, { pulls: 0, shared: 0, cached: 0, failed: 0, byHost: {} }); };
