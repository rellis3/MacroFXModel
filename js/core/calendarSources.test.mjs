// js/core/calendarSources.js (the one door to the calendars) and js/core/pull.js (the shared download routine).
import assert from 'node:assert/strict';
import { URLS, calFetch, ffWeek, nasdaqEconomic, finnhubEconomic } from './calendarSources.js';
import { pull, stats, _resetForTest } from './pull.js';

let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAIL', name); throw e; });
const resp = (body, status = 200) => ({ ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body), arrayBuffer: async () => new TextEncoder().encode(body).buffer });

await ok('URLs are the addresses the readers built', () => {
  assert.equal(URLS.ffWeek, 'https://nfs.faireconomy.media/ff_calendar_thisweek.json');
  assert.equal(URLS.nasdaqEconomic('2026-12-07'), 'https://api.nasdaq.com/api/calendar/economicevents?date=2026-12-07');
  assert.equal(URLS.nasdaqEarnings('2026-12-07'), 'https://api.nasdaq.com/api/calendar/earnings?date=2026-12-07');
  assert.equal(URLS.nasdaqEarningsSurprise('BRK.B'), 'https://api.nasdaq.com/api/company/BRK.B/earnings-surprise');
  assert.equal(URLS.finnhubEconomic('2026-12-01', '2026-12-05', 'K'), 'https://finnhub.io/api/v1/calendar/economic?from=2026-12-01&to=2026-12-05&token=K');
  assert.equal(URLS.finnhubEarnings('2026-12-01', '2026-12-05', 'K'), 'https://finnhub.io/api/v1/calendar/earnings?from=2026-12-01&to=2026-12-05&token=K');
});

await ok('refuses a host that is not a calendar', async () => {
  await assert.rejects(calFetch('https://example.com/x'), /not a calendar source/);
});

await ok('JSON back; an HTTP failure carries .status and never the URL (the Finnhub token)', async () => {
  assert.deepEqual(await ffWeek({ fetchImpl: async () => resp('[1,2]') }), [1, 2]);
  let seen; await nasdaqEconomic('2026-12-07', { fetchImpl: async (_u, init) => { seen = init.headers; return resp('{}'); } });
  assert.equal(seen['User-Agent'], 'Mozilla/5.0');
  await assert.rejects(finnhubEconomic('a', 'b', { key: 'SECRET', fetchImpl: async () => resp('', 403) }), e => e.status === 403 && !/SECRET/.test(e.message) && e.message === 'finnhub.io HTTP 403');
  await assert.rejects(finnhubEconomic('a', 'b', { key: 'SECRET', label: 'Finnhub HTTP', fetchImpl: async () => resp('', 429) }), e => e.message === 'Finnhub HTTP 429');
});

await ok('pull: in-flight sharing; nothing kept without maxAgeMs', async () => {
  _resetForTest();
  const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; await new Promise(r => setTimeout(r, 5)); return resp('x'); };
  try {
    const [a, b] = await Promise.all([pull('https://a.test/1'), pull('https://a.test/1')]);
    assert.equal(a, 'x'); assert.equal(b, 'x'); assert.equal(calls, 1);
    await pull('https://a.test/1'); assert.equal(calls, 2);
    assert.equal(stats().cachedFiles, 0);
    await pull('https://a.test/2', { maxAgeMs: 60_000 }); await pull('https://a.test/2', { maxAgeMs: 60_000 });
    assert.equal(calls, 3); assert.equal(stats().cached, 1); assert.equal(stats().cachedFiles, 1);
  } finally { globalThis.fetch = real; _resetForTest(); }
});

console.log(`calendarSources + pull: ${n} passed`);
{
  const { ffWeek } = await import('./calendarSources.js');
  const assert2 = (await import('node:assert/strict')).default;
  const { _resetForTest } = await import('./pull.js');
  _resetForTest(); const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = async () => { calls++; return { ok: true, status: 200, text: async () => '[{"title":"CPI"}]', json: async () => [{ title: 'CPI' }] }; };
  try {
    const a = await ffWeek({ headers: { 'User-Agent': 'A' } }), b = await ffWeek({ headers: { 'User-Agent': 'B' } });
    assert2.equal(calls, 1, 'one download serves both readers'); a[0].title = 'changed'; assert2.equal(b[0].title, 'CPI', 'each caller its own copy');
  } finally { globalThis.fetch = real; _resetForTest(); }
  console.log('ffWeek shared: ok');
}

{ // the last good ForexFactory week (2026-12-09): saved to the store on a good pull, handed back after a restart, never when too old; the shared calendar
  // serves it only with nothing cached, reports the pull as failed and names the copy's age
  const A = (await import('node:assert/strict')).default;
  const C = await import('./calendarSources.js'), E = await import('../econCalendar.js'), { _resetForTest } = await import('./pull.js');
  const mem = new Map(), store = { get: async k => mem.get(k) ?? null, put: async (k, v) => { mem.set(k, v); } };
  const rows = [{ title: 'CPI y/y', country: 'USD', date: '2026-12-10T08:30:00-05:00', impact: 'High', forecast: '2.9%', previous: '3.0%' }];
  const real = globalThis.fetch; _resetForTest(); C._resetFfLastGood(); C.setFfStore(store); E._resetCache();
  try {
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => rows, text: async () => JSON.stringify(rows) });
    A.deepEqual(await C.ffWeek(), rows); await new Promise(r => setTimeout(r, 0));
    const saved = JSON.parse(mem.get(C.FF_LAST_GOOD_KEY)); A.deepEqual(saved.rows, rows);
    C._resetFfLastGood(); C.setFfStore(store);                       // a restart: nothing in memory, the store still holds it
    const lg = await C.ffWeekLastGood(saved.savedAt + 3600e3); A.deepEqual(lg.rows, rows); A.equal(lg.savedAt, saved.savedAt);
    A.equal(await C.ffWeekLastGood(saved.savedAt + C.FF_LAST_GOOD_MAX_MS + 1), null);
    _resetForTest(); globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({}), text: async () => '' });
    // 40 min on: past the shared calendar's 30-minute cache, so it pulls (refused) and falls back to the saved file
    const r = await E.fetchWeekEvents({ now: saved.savedAt + 40 * 60e3 });
    A.equal(r.ok, false); A.equal(r.stale, true); A.equal(r.events.length, 1); A.equal(r.events[0].impact, 'high'); A.match(r.error, /last good ForexFactory file, saved .* \(40 min old\)/);
    A.equal(JSON.parse(mem.get(C.FF_LAST_GOOD_KEY)).savedAt, saved.savedAt, 'the saved copy is not rewritten by a failed pull');
  } finally { globalThis.fetch = real; _resetForTest(); C._resetFfLastGood(); E._resetCache(); }
  console.log('ffWeek last good: ok');
}

{ // BACK-OFF (2026-12-12): a refusal waits at least the host's Retry-After, doubling per refusal in a row; the wait is kept in the store so a
  // restart honours it; a success clears it
  const A = (await import('node:assert/strict')).default;
  const C = await import('./calendarSources.js'), { _resetForTest } = await import('./pull.js');
  const M = 60_000;
  A.equal(C.ffBackoffMs({ status: 429 }, 0), 20 * M); A.equal(C.ffBackoffMs({ status: 429 }, 1), 40 * M); A.equal(C.ffBackoffMs({ status: 403 }, 2), 80 * M);
  A.equal(C.ffBackoffMs({ status: 429 }, 9), C.FF_MAX_BACKOFF_MS, 'capped');
  A.equal(C.ffBackoffMs({ message: 'timeout' }, 0), 5 * M); A.equal(C.ffBackoffMs({ status: 500 }, 1), 10 * M);
  A.equal(C.ffBackoffMs({ status: 429, retryAfter: '3600' }, 0), 60 * M, 'Retry-After longer than the base wins');
  A.equal(C.ffBackoffMs({ status: 429, retryAfter: '30' }, 0), 20 * M, 'a short Retry-After does not shorten the base');
  A.equal(C.retryAfterMs('Sat, 12 Dec 2026 08:00:00 GMT', Date.parse('2026-12-12T07:00:00Z')), 60 * M);
  A.equal(C.retryAfterMs('junk'), 0);

  const mem = new Map(), store = { get: async k => mem.get(k) ?? null, put: async (k, v) => { mem.set(k, v); } };
  const realFetch = globalThis.fetch, realNow = Date.now; let t = Date.parse('2026-12-09T12:00:00Z'), calls = 0, answer = 429, retryAfter = '3600';
  Date.now = () => t;
  globalThis.fetch = async () => { calls++; return { ok: answer < 400, status: answer, headers: { get: k => (k === 'retry-after' && answer === 429 ? retryAfter : null) },
    json: async () => [{ title: 'CPI', country: 'USD', date: '2026-12-10T08:30:00-05:00', impact: 'High' }], text: async () => '' }; };
  _resetForTest(); C._resetFfLastGood(); C.setFfStore(store);
  try {
    await A.rejects(C.ffWeek(), e => e.status === 429 && !e.backoff); A.equal(calls, 1);
    A.equal(C.ffBackoff().until, t + 60 * M); A.equal(C.ffBackoff().fails, 1);
    await new Promise(r => setTimeout(r, 0)); A.ok(mem.has(C.FF_BACKOFF_KEY), 'the wait is kept in the store');
    t += 30 * M;
    await A.rejects(C.ffWeek(), e => e.status === 429 && e.backoff && /backing off, next try in 30 min/.test(e.message)); A.equal(calls, 1, 'no pull while backing off');
    C._resetFfLastGood(); C.setFfStore(store);                                   // a restart: memory empty, the store holds the wait
    await A.rejects(C.ffWeek(), e => e.backoff); A.equal(calls, 1, 'a restart honours the wait');
    t += 31 * M; retryAfter = null;
    await A.rejects(C.ffWeek(), e => e.status === 429 && !e.backoff); A.equal(calls, 2);
    A.equal(C.ffBackoff().until, t + 40 * M, 'second refusal in a row: 40 min'); A.equal(C.ffBackoff().fails, 2);
    t += 41 * M; answer = 200;
    A.equal((await C.ffWeek()).length, 1); A.equal(calls, 3);
    A.deepEqual(C.ffBackoff(), { until: 0, fails: 0, status: null }, 'a success clears it');
    await new Promise(r => setTimeout(r, 0)); A.equal(JSON.parse(mem.get(C.FF_BACKOFF_KEY)).until, 0);
    // concurrent callers share one download
    _resetForTest(); calls = 0;
    const many = await Promise.all([1, 2, 3, 4, 5].map(() => C.ffWeek())); A.equal(calls, 1); A.equal(many.length, 5);
  } finally { globalThis.fetch = realFetch; Date.now = realNow; _resetForTest(); C._resetFfLastGood(); }
  console.log('ffWeek back-off: ok');
}
