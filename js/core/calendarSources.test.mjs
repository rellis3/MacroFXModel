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
    const r = await E.fetchWeekEvents({ now: saved.savedAt + 600e3 });
    A.equal(r.ok, false); A.equal(r.events.length, 1); A.equal(r.events[0].impact, 'high'); A.match(r.error, /last good ForexFactory file, saved .* \(10 min old\)/);
    A.equal(mem.size, 1);
  } finally { globalThis.fetch = real; _resetForTest(); C._resetFfLastGood(); E._resetCache(); }
  console.log('ffWeek last good: ok');
}
