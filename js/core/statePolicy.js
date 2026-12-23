// js/core/statePolicy.js: CORE BRAIN, layer 3 (derived engines). State engine 3 of plans/STATE_ENGINES_SPEC.md: POLICY AND ITS PRICING.
//
// The question: what is priced for each central bank, and where is the gap? It has no single answer, so the engine is PER ITEM: one state per
// currency. CONSOLIDATION ONLY (owner 2026-12-21: "build the next four consolidation engines"): no maths of its own.
//   the word     what the next meeting prices, by the catalysts dataset's own rule (js/core/catalysts.js meetingRead, RULES: 75% of a 25bp step or
//                more = priced to move, 25% or less = priced to hold, between = live). The same call, the same cut-offs.
//   components   the next meeting and the 12-month path (core cb-pricing), the tone of the latest statement (core cb-language), the 2-year yield
//                (core yield-2y). Each number is the dataset's own, with its window and as-of.
//   gapVsUsd     12-month priced path minus the dollar's, bp: a subtraction of two cb-pricing numbers, nothing fitted.
// NOT built yet (spec, "new components"): the dots against the priced path, and where the effective rate sits in its corridor.
//
// DESCRIPTION ONLY. What is priced is not a forecast, and it was tested as a direction signal without passing (verdicts in EVIDENCE).
// Pure: no fetch, no clock (now is passed in). Tested in js/core/statePolicy.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { stateData, lastItemChange } from './stateContract.js';
import { meetingRead, RULES as CAT_RULES } from './catalysts.js';

export const DATASET = 'state-policy', VERSION = 'state-policy-1';
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
export const WORDS = ['priced-to-hike', 'live-hike', 'priced-to-hold', 'live-cut', 'priced-to-cut'];

export const QUALITY = [
  { id: 'pricing', what: 'core cb-pricing answered', fail: 'not held: no state for any bank' },
  { id: 'coverage', what: 'at least 4 banks have a priced next meeting', warn: 'fewer' },
  { id: 'inherited', what: 'the quality checks of cb-pricing, cb-language and yield-2y', warn: 'one of them warned or failed (its numbers are withheld there, so they are null here)' },
];
export const EVIDENCE = [
  { id: 'cb-tone-direction', verdict: 'null', note: 'statement tone as a direction signal' },
  { id: 'policy-direction-at-lines', verdict: 'null', note: 'policy direction at the vol lines' },
  { id: 'cb-meeting-drift-own', verdict: 'null', note: 'drift into a bank\'s own meeting' },
  { id: 'g10-2y-gap-l20h5', verdict: 'null', note: '2-year gap momentum, 20-day look, 5-day hold' },
  { id: 'rates-follow-through-regimes', verdict: 'context', note: 'rates follow-through by regime' },
];
export const FALSIFIER = 'The word is wrong if the meeting strip it is read from is stale or thin (see each item\'s as-of and cb-pricing status), or if a decision lands between builds. '
  + 'It says what the market prices, never what the bank will do: a "priced to hold" bank that moves is a surprise, not an error of this engine.';
const W_NEXT = `the next scheduled meeting; cut-offs ${CAT_RULES.firm * 100}% and ${CAT_RULES.none * 100}% of a ${CAT_RULES.stepBp}bp step (catalysts RULES)`;

const fin = Number.isFinite;
/** The word for one bank's next meeting: catalysts' meetingRead, restated as one of WORDS. null when nothing is priced for it. */
export function pricedWord(next, ccy) {
  const r = meetingRead(next, ccy);
  if (!r) return { word: null, read: null };
  const dir = r.stepBp >= 0 ? 'hike' : 'cut';
  return { word: /^priced to hold/.test(r.priced) ? 'priced-to-hold' : /^priced to/.test(r.priced) ? `priced-to-${dir}` : `live-${dir}`, read: r };
}
const miss = (id, name, why, window) => ({ id, name, held: false, why, window, value: null, state: null, asOf: null, source: null });

/** inputs: the three core envelopes and the saved days' index -> the state-policy envelope. */
export function coreStore({ cbPricing = null, cbLanguage = null, yield2y = null, index = [] } = {}, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const banks = cbPricing?.data?.banks ?? {}, lang = Object.values(cbLanguage?.data?.banks ?? {}), y2 = yield2y?.data?.ccys ?? {};
  const usd12 = fin(banks.USD?.m12?.bp) ? banks.USD.m12.bp : null;
  const items = CCYS.map(ccy => {
    const b = banks[ccy] ?? null, { word, read } = pricedWord(b?.next, ccy), asOf = b?.source?.asOf ?? cbPricing?.asOf ?? null;
    const l = lang.find(x => x?.ccy === ccy) ?? null, st = l?.statement ?? null, y = y2[ccy] ?? null;
    const components = [
      read && asOf ? { id: 'next', name: 'Next meeting', held: true, value: read.stepBp, unit: 'bp priced', state: word, date: read.date, probOf25: read.probOf25, read: read.priced, surprise: read.surprise, window: W_NEXT, asOf, source: 'core cb-pricing' }
        : miss('next', 'Next meeting', b ? 'no priced next meeting' : 'bank not in cb-pricing', W_NEXT),
      fin(b?.m12?.bp) && asOf ? { id: 'path12m', name: '12-month priced path', held: true, value: b.m12.bp, unit: 'bp', state: null, m3: b.m3?.bp ?? null, m6: b.m6?.bp ?? null, w1Bp: b.m12.w1Bp ?? null,
        window: 'cumulative to the meeting nearest 12 months out; w1Bp is the change over 1 week', asOf, source: 'core cb-pricing' } : miss('path12m', '12-month priced path', 'not held', 'cumulative to 12 months'),
      st && fin(st.score) && (st.publishedAt ?? st.meetingDate) ? { id: 'tone', name: 'Statement tone', held: true, value: st.score, unit: '-1 dovish .. +1 hawkish', state: null, stance: st.stance ?? null, change: l.change?.delta ?? null,
        window: 'the latest policy statement; change is against the prior statement', asOf: st.publishedAt ?? st.meetingDate, source: 'core cb-language' } : miss('tone', 'Statement tone', l ? `no scored statement (${l.status ?? 'none'})` : 'bank not in cb-language', 'the latest policy statement'),
      y && fin(y.level) && y.date ? { id: 'y2', name: '2-year yield', held: true, value: y.level, unit: '%', state: null, chg1dBp: y.chg1dBp ?? null, chg5dBp: y.chg5dBp ?? null,
        window: 'latest official close; changes over 1 and 5 trading days', asOf: y.date, source: 'core yield-2y' } : miss('y2', '2-year yield', 'not held', 'latest official close'),
    ];
    return { id: ccy, name: b?.bank ?? ccy, state: word, score: read?.probOf25 ?? null, policy: b?.policy ?? null, changed: lastItemChange(index, today, ccy, word),
      gapVsUsd12mBp: ccy !== 'USD' && fin(b?.m12?.bp) && usd12 != null ? Math.round((b.m12.bp - usd12) * 10) / 10 : null, components };
  });
  const priced = items.filter(i => i.state != null).length;
  const inh = [['cb-pricing', cbPricing], ['cb-language', cbLanguage], ['yield-2y', yield2y]].filter(([, e]) => e?.quality && e.quality.status !== 'pass').map(([k, e]) => `${k} ${e.quality.status}`);
  const quality = Q.summarise({ state: Q.item([
    Q.rule('pricing', !!cbPricing && cbPricing.ok !== false, 'fail', 'core cb-pricing not held'),
    Q.rule('coverage', priced >= 4, 'warn', `${priced} of ${CCYS.length} banks have a priced next meeting`),
    inh.length ? Q.rule('inherited', false, 'warn', inh.join('; ')) : null,
  ]) }, { now });
  const stale = [['cb-pricing', cbPricing], ['cb-language', cbLanguage], ['yield-2y', yield2y]].filter(([, e]) => !e || e.stale).map(([k, e]) => (e ? `${k}: ${e.staleWhy ?? 'stale'}` : `${k} not held`));
  const data = stateData({ words: WORDS, state: null, scope: 'per-item', items, itemWords: WORDS, components: [],
    windows: { next: W_NEXT, path12m: 'cumulative to 12 months; w1Bp over 1 week', tone: 'latest statement against the prior one', y2: '1 and 5 trading days' },
    evidence: EVIDENCE, falsifier: FALSIFIER, construction: 'market-prices',
    extra: { headline: `${priced} of ${CCYS.length} banks priced: ${WORDS.map(w => { const n = items.filter(i => i.state === w).map(i => i.id); return n.length ? `${w.replace(/-/g, ' ')} ${n.join(', ')}` : null; }).filter(Boolean).join('; ') || 'nothing priced'}`,
      notBuilt: ['dots against the priced path (policy gap)', 'the corridor: effective rate against IORB and ON RRP'] } });
  return envelope(DATASET, { ok: !!cbPricing && cbPricing.ok !== false, version: VERSION, builtAt: new Date(now).toISOString(), asOf: cbPricing?.asOf ?? null, stale: stale.length > 0, staleWhy: stale.join('; ') || null,
    sources: [['cb-pricing', cbPricing], ['cb-language', cbLanguage], ['yield-2y', yield2y]].filter(([, e]) => e).map(([k, e]) => ({ id: `/api/core/${k}`, label: `Core ${k} (${e.version})`, asOf: e.asOf ?? null, ageH: null })),
    notes: ['WHAT IS PRICED, NOT A FORECAST. Tone and the priced path were tested as direction signals and did not pass (evidence).',
      'No maths of its own: the word is the catalysts dataset\'s meetingRead on core cb-pricing; every number is its dataset\'s own. gapVsUsd12mBp is one subtraction.',
      'Per item: there is no single policy state, so the headline state is null and each bank carries its own.'],
    quality, data });
}
