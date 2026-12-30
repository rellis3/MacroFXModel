// js/terminal/storyData.js: the one loader behind the world story on Today and the pair story on Pair (js/terminal/worldStoryCore.js, pairStoryCore.js), so both pages write from the
// same figures read at the same moment. Routes the site's own tabs already read; nothing here is posted and nothing can start a paid call. Slow figures are kept ten minutes, prices
// and headlines one. A route that does not answer leaves its last answer in place, or its sentence out.
import { fromCore } from './ccyStrengthRead.js';

const PATHS = { rates: 'world-rates', priced: 'priced-vs-desk', risk: 'core/risk-state', stress: 'world-stress', yields: 'global-yields', cal: 'core/event-calendar', rr: 'core/rates-read', sz: 'core/surprise-z', cot: 'core/cot', live: 'market-live', news: 'desk-news', cs: 'core/ccy-strength', monitor: 'world-monitor', cbx: 'cb-expectations', official: 'official-news', bonds: 'bond-futures', bias: 'core/macro-bias' };
const FAST = new Set(['live', 'news', 'cs']), SLOW_MS = 10 * 60_000, FAST_MS = 60_000;
const S = { raw: {}, slowAt: 0, fastAt: 0, busy: null };
/** Ask for what is old. Resolves when it is in. */
export function loadStory({ now = Date.now(), fetcher = u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }) } = {}) {
  const slow = now - S.slowAt > SLOW_MS, fast = now - S.fastAt > FAST_MS; if (S.busy) return S.busy; if (!slow && !fast) return Promise.resolve(false);
  const ks = Object.keys(PATHS).filter(k => (FAST.has(k) ? fast : slow));
  S.busy = Promise.all(ks.map(async k => { try { const r = await fetcher(`/api/${PATHS[k]}`), j = r.ok ? await r.json() : null; if (j) S.raw[k] = j; } catch { /* kept as it was */ } }))
    .then(() => { if (slow) S.slowAt = now; if (fast) S.fastAt = now; return true; }).finally(() => { S.busy = null; });
  return S.busy;
}
/** The inputs both cores take, or null before the first answer. */
export function storyInputs(now = Date.now()) {
  const r = S.raw; if (!S.slowAt) return null;
  const strength = r.cs ? fromCore(r.cs) : null, H = strength?.horizons ?? {}, of = h => Object.fromEntries((h?.available ? h.scores : []).map(s => [s.ccy, s.score]));
  return { ...r, news: r.news?.items ?? [], cal: r.cal?.data?.rows ?? null, today: of(H.TODAY), day: of(H['1D']), week: of(H['1W']), readAt: S.slowAt, now };
}
