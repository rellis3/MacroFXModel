// js/core/ccyWhy.js: CORE BRAIN, layer 4. WHY EACH CURRENCY IS WHERE IT IS, worked out once.
// Owner, 2026-12-31: "do that everywhere, every page, every panel, every calculation, every asset, helix, letters analysis, a core system. So if its wrong in one place, its wrong
// everywhere and we can fix centrally and fix everywhere" (plans/OWNER_DECISIONS.md).
//
// The reason is js/terminal/worldStoryCore.js why() said by js/terminal/todayPlain.js plainWhy(), over the inputs js/terminal/storyData.js puts together. The Desk Terminal runs those
// same three functions in the page, over the same routes; this serves their answer to everything that is not a page: Helix, the podcast scripts, the letters and the videos, through
// js/jarvis/helixConsistency.js. A fix to a reason is a fix to one of those three, and it lands everywhere.
// The one difference: a page may add the day's headline to its sentence ("The news: ..."). It is left out here, because each writer has the news itself.
// It says what moved together today, by a fixed rule. It is not a forecast, and "because" means the usual link, not a proof.
// Pure: no fetch, no clock. Tested in ccyWhy.test.mjs, and against the pages in js/terminal/oneReason.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { why } from '../terminal/worldStoryCore.js';
import { plainWhy, displayFacts } from '../terminal/todayPlain.js';
import { inputsFrom } from '../terminal/storyData.js';

export const DATASET = 'ccy-why', VERSION = 'ccy-why-1', EIGHT = Object.freeze(['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD']);
/** What storyData.js reads that a reason can come from: its key -> the route. */
export const SOURCES = Object.freeze({ cs: 'core/ccy-strength', rr: 'core/rates-read', sz: 'core/surprise-z', risk: 'core/risk-state', live: 'market-live', bonds: 'bond-futures', cbx: 'cb-expectations', priced: 'priced-vs-desk', mb: 'macro-engines-board', cot: 'core/cot', news: 'desk-news', official: 'official-news' });
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** One currency's answer from the shared inputs, or null when its strength today is not held (never "it has barely moved" for a figure we do not have). */
export function answer(ccy, i) {
  if (!fin(i?.today?.[ccy])) return null;
  const x = { ...why(ccy, { ...i, today: i.today[ccy], week: i.week?.[ccy] }), head: null, heads: [] }, on = s => [...new Set(displayFacts(x).filter(f => f.side === s && f.fit !== false).map(f => f.k))];
  return { ccy, score: i.today[ccy], week: i.week?.[ccy] ?? null, dir: x.dir, move: x.move, text: plainWhy(x), helping: on(1), hurting: on(-1), hourHead: x.hour?.headId ? { id: x.hour.headId, from: x.hour.from, kind: x.hour.headKind, held: x.hour.headHeld } : null };
}
export const build = i => Object.fromEntries(EIGHT.map(c => [c, answer(c, i)]).filter(([, a]) => a));
export const QUALITY = [
  { id: 'strength', what: 'currency strength today is held', fail: 'no reason is given without the move it explains' },
  { id: 'sources', what: 'every source answered', warn: 'one did not: its facts are missing from the reasons' },
];
/** raw = { key: the route's own answer } for SOURCES. */
export function coreStore(raw, { now = Date.now() } = {}) {
  const i = inputsFrom(raw, now), rows = build(i), ok = Object.keys(rows).length > 0, miss = Object.entries(SOURCES).filter(([k]) => !raw[k]).map(([, p]) => p), at = new Date(now).toISOString();
  const quality = Q.summarise({ why: Q.item([Q.rule('strength', ok, 'fail', 'currency strength today did not answer'), miss.length ? Q.rule('sources', false, 'warn', `did not answer: ${miss.join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { ok, version: VERSION, builtAt: at, asOf: raw.cs?.asOf ?? at, stale: !!raw.cs?.stale, staleWhy: raw.cs?.staleWhy ?? null, sources: Object.values(SOURCES).map(p => ({ id: `/api/${p}`, label: p, asOf: null, ageH: null })),
    notes: ['Why each currency is where it is today, by a fixed rule: the usual links, not a proof and not a forecast.'], quality, data: { at, missing: miss, rows } });
}
