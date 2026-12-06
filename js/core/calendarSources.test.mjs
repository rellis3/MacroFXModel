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
