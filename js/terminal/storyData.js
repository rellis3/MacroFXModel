// js/terminal/storyData.js: the one loader behind the world story on Today and the pair story on Pair (js/terminal/worldStoryCore.js, pairStoryCore.js), so both pages write from the
// same figures read at the same moment. Routes the site's own tabs already read; nothing here is posted and nothing can start a paid call. Slow figures are kept ten minutes, prices
// and headlines one. A route that does not answer leaves its last answer in place, or its sentence out.
import { fromCore, fresh } from './ccyStrengthRead.js';
import { economyLead } from './macroLeadCore.js';
import { withOfficial } from './worldStoryCore.js';
import { sessionNow } from './shutDay.js';

const PATHS = { rates: 'world-rates', priced: 'priced-vs-desk', risk: 'core/risk-state', stress: 'world-stress', yields: 'global-yields', cal: 'core/event-calendar', rr: 'core/rates-read', sz: 'core/surprise-z', cot: 'core/cot', live: 'market-live', news: 'desk-news', cs: 'core/ccy-strength', monitor: 'world-monitor', cbx: 'cb-expectations', official: 'official-news', bonds: 'bond-futures', bias: 'core/macro-bias', mb: 'macro-engines-board', split: 'core/move-split', lines: 'core/line-record', drivers: 'core/day-drivers', em: 'em-gauges' };
const FAST = new Set(['live', 'news', 'cs', 'split']), SLOW_MS = 10 * 60_000, FAST_MS = 60_000;
const S = { raw: {}, slowAt: 0, fastAt: 0, busy: null };
/** Ask for what is old. Resolves when it is in. */
export function loadStory({ now = Date.now(), fetcher = u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }) } = {}) {
  const slow = now - S.slowAt > SLOW_MS, fast = now - S.fastAt > FAST_MS; if (S.busy) return S.busy; if (!slow && !fast) return Promise.resolve(false);
  const ks = Object.keys(PATHS).filter(k => (FAST.has(k) ? fast : slow));
  S.busy = Promise.all(ks.map(async k => { try { const r = await fetcher(`/api/${PATHS[k]}${k === 'news' ? `?hours=${S.raw.live?.open === true ? 30 : 72}${/^\d{4}-\d{2}-\d{2}$/.test(S.raw.live?.date ?? '') ? `&day=${S.raw.live.date}` : ''}` : ''}`), j = r.ok ? await r.json() : null; if (j) S.raw[k] = j; } catch { /* kept as it was */ } }))
    .then(() => { if (slow) S.slowAt = now; if (fast) S.fastAt = now; try { globalThis.deskStoryLoaded?.(); } catch (e) { console.warn('story loaded', e); } return true; }).finally(() => { S.busy = null; });
  return S.busy;
}
/** Each economy's newest prints against forecasts, counted by the Economy tab's own rule, so a page that says why a currency moved and that tab cannot disagree (2026-12-31). */
const printsOf = (mb, now) => { try { return mb?.cells ? Object.fromEntries(economyLead({ mb, now }).rows.map(r => [r.ccy, { n: r.n, net: r.net, beat: r.beat, miss: r.miss }])) : {}; } catch { return {}; } };
if (typeof document !== 'undefined') Object.assign(globalThis, { deskStoryInputs: () => storyInputs(), deskStoryLoad: () => loadStory() });
/** The inputs both cores take, or null before the first answer. */
export function storyInputs(now = Date.now()) {
  return S.slowAt ? { ...inputsFrom(S.raw, now, fresh(now)), readAt: S.slowAt } : null;
}
/** The same from any set of raw answers: the server builds /api/core/ccy-why (js/core/ccyWhy.js) with it, so Helix and the letters work from what the pages work from. */
export function inputsFrom(r, now = Date.now(), board = null) {
  const strength = board ?? (r.cs ? fromCore(r.cs) : null), H = strength?.horizons ?? {}, of = h => Object.fromEntries((h?.available ? h.scores : []).map(s => [s.ccy, s.score]));
  // while the markets are shut the last session's yields go beside the last session's moves, when they are from the same day
  const B = r.bonds, held = B && !Object.keys(B.today ?? {}).length && B.last?.day && B.last.day === r.live?.date ? { ...B, today: B.last.today } : B;
  return { ...r, bonds: withOfficial(held, r.rr, sessionNow(r.live, now)), news: r.news?.items ?? [], cal: r.cal?.data?.rows ?? null, today: of(H.TODAY), dollar: of(H.TODAY).USD, day: of(H['1D']), week: of(H['1W']), h4: of(H['4H']), prints: printsOf(r.mb, now), now };
}
