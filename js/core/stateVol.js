// js/core/stateVol.js: CORE BRAIN, layer 3 (derived engines). State engine 11 of plans/STATE_ENGINES_SPEC.md: VOLATILITY AND OPTIONS.
//
// The question: what width is priced, where, when, and which way is it leaning? PER ITEM: one read per market. CONSOLIDATION ONLY, and READ ONLY:
// the owner's rule stands that nothing here changes the vol work. This file reads core vol-forecast and core oi and re-states their numbers as the
// five lenses of the course (lesson 13), each with its window and as-of:
//   where        open interest: call wall, put wall, max pain, gamma flip, and the dealer-gamma regime word the OI store already carries
//   how much     the forecast daily sigma the live lines use, the forecast high-low range, and the option-implied at-the-money vol and expected move
//   when         the implied-vol term-structure shape and days to expiry (OI store)
//   rich / cheap where today's forecast sigma sits among the last 252 (vol_pct, the forecaster's own percentile)
//   which way    the risk reversal about 3% either side of the price (OI store; stored as put vol minus call vol)
//
// NO STATE WORD IS ASSIGNED YET. The repo has no adopted word for a market's vol state (no page turns vol_pct into "high" or "low" by a rule), and
// this build adds no thresholds. WORDS is the reserved list; every item's state is null until the owner freezes cut-offs (a dated decision, before
// any outcome is looked at, as macro-regime did on 2026-12-07). `lenses` on each item says how many of the five are held.
// Pure: no fetch, no clock. Tested in js/core/stateVol.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { dayLinesOf } from './rangeLine.js';   // which daily range line the forecast was made with (switch OFF since it was built, 2026-12-23)
import { stateData } from './stateContract.js';

export const DATASET = 'state-vol', VERSION = 'state-vol-1';
export const WORDS = ['low', 'normal', 'high'];   // reserved: not assigned by this version
export const LENSES = ['where', 'howMuch', 'when', 'richCheap', 'whichWay'];
/** vol-forecast key -> the same market's key with separators dropped, as the OI store names it. */
export const OI_ALIAS = { GOLD: 'XAUUSD', NQ: 'NAS100USD', SPX: 'SPX500USD', ES: 'SPX500USD', SILVER: 'XAGUSD', WTI: 'WTICOUSD', BRENT: 'BCOUSD' };
const norm = k => String(k ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const QUALITY = [
  { id: 'source', what: 'core vol-forecast answered with instruments', fail: 'not held: no items' },
  { id: 'options', what: 'core oi answered (the where, when and which-way lenses)', warn: 'not held: those lenses are missing for every market' },
  { id: 'inherited', what: 'the vol-forecast and oi quality checks', warn: 'one warned or failed' },
];
export const EVIDENCE = [
  { id: 'iv-forecast', verdict: 'validated', note: 'the forecast of range (size, not direction)' },
  { id: 'iv-over-rv-wider', verdict: 'validated', note: 'implied over realised: a wider range, not a direction' },
  { id: 'gex-range-es', verdict: 'validated', note: 'dealer gamma and next-day range, S&P futures' },
  { id: 'oi-max-pain', verdict: 'null', note: 'max pain as a magnet' },
  { id: 'skew-fade', verdict: 'null', note: 'fading skew extremes' },
  { id: 'risk-reversal-confirm', verdict: 'underpowered', note: 'risk reversal as confirmation' },
];
export const FALSIFIER = 'A lens is wrong when its source is: the OI lenses come from the last exchange settlement (see each as-of; up to a day old, more over a weekend), and implied vol is a price for a width, '
  + 'not a forecast of one. The percentile is against the last 252 daily values only: a different lookback would place the same number elsewhere.';
const W = {
  where: 'the latest exchange settlement of the front expiry (OI store)',
  howMuch: 'one session ahead: the forecast daily sigma and high-low range; implied numbers to the front expiry',
  when: 'the implied-vol term structure at the latest settlement',
  richCheap: 'share of the last 252 daily forecast sigmas below today\'s (the forecaster\'s vol_pct)',
  // 2026-12-29: the words said 25-delta, calls minus puts; the number held is the stored book's put vol minus call vol about 3% either side of the price (js/ivMetrics.js), and it is unchanged
  whichWay: 'risk reversal of the main expiry at the latest settlement: put vol minus call vol, about 3% either side of the price (screens show the other sign, calls minus puts: js/optionLevels.js rrSite)',
};

const fin = Number.isFinite;
const miss = (id, name, why) => ({ id, name, held: false, why, window: W[id], value: null, state: null, asOf: null, source: null });

/** inputs: { volForecast: the core vol-forecast envelope, oi: the core oi envelope } -> the state-vol envelope. */
export function coreStore({ volForecast = null, oi = null } = {}, now = Date.now()) {
  const inst = volForecast?.data?.instruments ?? {}, fcAsOf = volForecast?.asOf ?? null, held = !!volForecast && volForecast.ok !== false && Object.keys(inst).length > 0 && !!fcAsOf;
  const oiBy = new Map(Object.values(oi?.data?.markets ?? {}).map(m => [norm(m.key ?? m.pair), m]));
  const items = held ? Object.entries(inst).map(([key, v]) => {
    const o = oiBy.get(OI_ALIAS[key] ?? norm(key)) ?? null, oAs = o?.oiAsOf ?? null, noOi = oi ? 'market not in the OI store' : 'core oi not held';
    const components = [
      o && oAs && [o.callWall, o.putWall, o.maxPain].some(fin) ? { id: 'where', name: 'Where: open interest', held: true, value: fin(o.maxPain) ? o.maxPain : null, unit: 'max pain (price)', state: o.regime ?? null,
        callWall: o.callWall ?? null, putWall: o.putWall ?? null, gammaFlip: o.gammaFlip ?? null, spot: o.spot ?? null, pcRatio: o.pcRatio ?? null, window: W.where, asOf: oAs, source: 'core oi' } : miss('where', 'Where: open interest', noOi),
      fin(v.ladder?.sigma_used_pct ?? v.ladder?.sigma_daily_pct) ? { id: 'howMuch', name: 'How much: the priced width', held: true, value: v.ladder.sigma_used_pct ?? v.ladder.sigma_daily_pct, unit: '% of price, daily sigma', state: null,
        hlMedian: dayLinesOf(v).hl50 ?? null, hl75: dayLinesOf(v).hl75 ?? null, volAnnual: v.vol_annual ?? null, eventTag: v.ladder?.event_tag ?? null, atmIV: o?.atmIV ?? null, expectedMove: o?.expectedMove ?? null, window: W.howMuch, asOf: fcAsOf, source: 'core vol-forecast (+ core oi for the implied numbers)' }
        : miss('howMuch', 'How much: the priced width', 'no forecast sigma for this market'),
      o && oAs && o.termShape != null ? { id: 'when', name: 'When: term structure', held: true, value: fin(o.dte) ? o.dte : null, unit: 'days to expiry', state: null, shape: o.termShape, window: W.when, asOf: oAs, source: 'core oi' } : miss('when', 'When: term structure', o ? 'no term-structure shape held' : noOi),
      fin(v.vol_pct) ? { id: 'richCheap', name: 'Rich or cheap: against its own year', held: true, value: v.vol_pct, unit: 'percentile', state: null, volOfVol: v.vol_vov ?? null, window: W.richCheap, asOf: fcAsOf, source: 'core vol-forecast' } : miss('richCheap', 'Rich or cheap: against its own year', 'no percentile held'),
      o && oAs && fin(o.riskReversal) ? { id: 'whichWay', name: 'Which way: skew', held: true, value: o.riskReversal, unit: 'vol points (put vol minus call vol: + = puts dearer)', state: null, window: W.whichWay, asOf: oAs, source: 'core oi' } : miss('whichWay', 'Which way: skew', o ? 'no risk reversal held' : noOi),
    ];
    return { id: key, name: key, state: null, lenses: components.filter(c => c.held).length, optionsHeld: !!o, components };
  }) : [];
  const inh = [['vol-forecast', volForecast], ['oi', oi]].filter(([, e]) => e?.quality && e.quality.status !== 'pass').map(([k, e]) => `${k} ${e.quality.status}`);
  const quality = Q.summarise({ state: Q.item([
    Q.rule('source', held, 'fail', 'core vol-forecast not held'),
    Q.rule('options', !!oi && oi.ok !== false, 'warn', 'core oi not held'),
    inh.length ? Q.rule('inherited', false, 'warn', inh.join('; ')) : null,
  ]) }, { now });
  const withOi = items.filter(i => i.optionsHeld).length;
  const data = stateData({ words: WORDS, state: null, scope: 'per-item', items, itemWords: WORDS, components: [], windows: W, evidence: EVIDENCE, falsifier: FALSIFIER, construction: 'market-prices',
    extra: { session: volForecast?.data?.sessionDate ?? null, headline: held ? `${items.length} markets; ${withOi} with options lenses; no state word assigned (cut-offs not frozen)` : null,
      wordsAssigned: false, notBuilt: ['a state word per market (needs frozen cut-offs: owner decision)', 'vol cones beyond the 252-day percentile', 'the five lenses as an agreement count'] } });
  const why = [!held ? 'core vol-forecast not held' : null, volForecast?.stale ? `vol-forecast: ${volForecast.staleWhy ?? 'stale'}` : null].filter(Boolean);
  return envelope(DATASET, { ok: held, version: VERSION, builtAt: new Date(now).toISOString(), asOf: held ? fcAsOf : null, stale: why.length > 0, staleWhy: why.join('; ') || null,
    sources: [['vol-forecast', volForecast], ['oi', oi]].filter(([, e]) => e).map(([k, e]) => ({ id: `/api/core/${k}`, label: `Core ${k} (${e.version})`, asOf: e.asOf ?? null, ageH: null })),
    notes: ['READ ONLY: nothing here changes the vol forecast, the ladder or the OI book. Size and structure, never direction.',
      'No state word is assigned: the repo has no adopted rule that turns a vol percentile into a word, and this version adds none.',
      'Implied vol is the width the market charges for, not a forecast of it.'],
    quality, data });
}
