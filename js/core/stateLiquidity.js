// js/core/stateLiquidity.js: CORE BRAIN, layer 3 (derived engines). State engine 4 of plans/STATE_ENGINES_SPEC.md: LIQUIDITY AND FUNDING.
// (Not js/stateLiquidity.js, the Market State Engine's older liquidity layer: that file feeds the liquidity board this engine reads.)
//
// The question: is cash being added or drained, and is it reaching the banking system? CONSOLIDATION ONLY: no maths of its own.
//   the word     the macro regime's PLUMBING pillar state (EASY | NEUTRAL | TIGHT), its score and its trend, unchanged (js/core/macroRegime.js
//                plumbingPillar: cut-offs frozen 2026-12-07 before any outcome was looked at).
//   components   the plumbing pillar, the banking and offshore-dollar pillar, and the Treasury General Account's daily close (core tga).
//   inputs       each pillar's own input rows are passed through (net liquidity, RRP, reserves, SOFR, swap lines ...), with their as-of.
//
// A CONDITION, NOT A SIGNAL: net liquidity as a tailwind for equities is banked underpowered and funding stress null (EVIDENCE). The course
// this spec came from says the same: "It is a condition, not a signal."
// Pure: no fetch, no clock. Tested in js/core/stateLiquidity.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { stateData, lastChange } from './stateContract.js';

export const DATASET = 'state-liquidity', VERSION = 'state-liquidity-1';
export const WORDS = ['EASY', 'NEUTRAL', 'TIGHT'];
export const TRENDS = ['EASING', 'STEADY', 'TIGHTENING'];

export const QUALITY = [
  { id: 'source', what: 'the macro regime answered with its plumbing pillar held', fail: 'not held: no state' },
  { id: 'mirror', what: 'state and score equal the plumbing pillar\'s (this engine adds no maths)', fail: 'they differ' },
  { id: 'inherited', what: 'the macro regime\'s and the TGA store\'s own quality checks', warn: 'one warned or failed' },
];
export const EVIDENCE = [
  { id: 'net-liquidity-tailwind-spx', verdict: 'underpowered', note: 'net liquidity as a tailwind for the S&P 500' },
  { id: 'net-liquidity-tailwind-nq', verdict: 'underpowered', note: 'the same for the Nasdaq' },
  { id: 'macro-confluence-direction', verdict: 'underpowered', note: 'macro conditions agreeing, as a direction signal' },
  { id: 'funding-stress', verdict: 'underpowered', note: 'SOFR above its floor as a stress signal' },
  { id: 'bank-credit-dollar-dxy', verdict: 'underpowered', note: 'offshore dollar credit against the dollar' },
];
export const FALSIFIER = 'The word is wrong if the balance-sheet total and the cash in the banking system part ways and the pillar reads the wrong one: a run-off paid from the reverse-repo facility '
  + 'leaves reserves untouched, a Treasury cash build drains them with the total unchanged (the plumbing pillar\'s transmission note names which is happening). Weekly inputs can also be up to a week behind a daily move.';
const W_PILLAR = 'each input against its own history, as the liquidity board and funding read compute it; pillar cut-offs frozen 2026-12-07 (macro-regime RULES)';

const fin = Number.isFinite;
const pillarComp = (p, id, name) => (!p || p.held === false || !fin(p.score) || !p.asOf
  ? { id, name, held: false, why: p?.line ?? 'pillar not held', window: W_PILLAR, value: null, state: null, asOf: null, source: null }
  : { id, name, held: true, value: p.score, unit: '-2..+2 (+ = easier)', state: p.state ?? null, trend: p.trend ?? null, line: p.line ?? null, inputs: p.inputs ?? [], window: W_PILLAR, asOf: p.asOf, source: 'core macro-regime' });

/** inputs: { macroRegime: the core macro-regime envelope, tga: the core tga envelope, index } -> the state-liquidity envelope. */
export function coreStore({ macroRegime = null, tga = null, index = [] } = {}, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const pillars = macroRegime?.data?.pillars ?? [], pl = pillars.find(p => p.id === 'plumbing') ?? null, bk = pillars.find(p => p.id === 'banking') ?? null;
  const plumbing = pillarComp(pl, 'plumbing', 'Financial plumbing (SOFR, repo, RRP, reserves, TGA)'), banking = pillarComp(bk, 'banking', 'Banking and offshore dollars');
  const dc = tga?.data?.series?.dailyClose ?? null;
  const tgaComp = dc?.last && fin(dc.last.value) ? { id: 'tga', name: 'Treasury General Account (daily close)', held: true, value: dc.last.value, unit: '$bn', state: null, chg: dc.chg ?? null, prev: dc.prev ?? null,
    window: 'the latest daily close against the previous print', asOf: dc.last.date, source: 'core tga' }
    : { id: 'tga', name: 'Treasury General Account (daily close)', held: false, why: tga ? 'no daily close held' : 'core tga not held', window: 'latest daily close', value: null, state: null, asOf: null, source: null };
  const state = plumbing.held && WORDS.includes(plumbing.state) ? plumbing.state : null, score = plumbing.held ? plumbing.value : null;
  const data = stateData({ words: WORDS, state, score, scale: '-2..+2 (+ = easier)', components: [plumbing, banking, tgaComp], changed: lastChange(index, today, state),
    windows: { plumbing: W_PILLAR, banking: W_PILLAR, tga: tgaComp.window }, evidence: EVIDENCE, falsifier: FALSIFIER, construction: 'mixed',
    extra: { trend: plumbing.held ? plumbing.trend : null, line: plumbing.held ? plumbing.line : null,
      from: macroRegime ? { dataset: macroRegime.dataset, version: macroRegime.version, pillar: 'plumbing', state: pl?.state ?? null, score: pl?.score ?? null } : null,
      record: { trend: plumbing.held ? plumbing.trend : null, banking: banking.held ? banking.state : null } } });
  const inh = [['macro-regime', macroRegime], ['tga', tga]].filter(([, e]) => e?.quality && e.quality.status !== 'pass').map(([k, e]) => `${k} ${e.quality.status}`);
  const quality = Q.summarise({ state: Q.item([
    Q.rule('source', plumbing.held, 'fail', macroRegime ? `plumbing pillar not held (${pl?.line ?? 'missing'})` : 'core macro-regime not held'),
    plumbing.held ? Q.rule('mirror', data.state === (pl.state ?? null) && data.score === pl.score, 'fail', 'state or score differs from the plumbing pillar') : null,
    inh.length ? Q.rule('inherited', false, 'warn', inh.join('; ')) : null,
  ]) }, { now });
  const why = [!macroRegime ? 'core macro-regime not held' : !plumbing.held ? 'plumbing pillar not held' : null, macroRegime?.stale ? `macro-regime: ${macroRegime.staleWhy ?? 'stale'}` : null].filter(Boolean);
  return envelope(DATASET, { ok: plumbing.held, version: VERSION, builtAt: new Date(now).toISOString(), asOf: plumbing.asOf ?? macroRegime?.asOf ?? null, stale: why.length > 0, staleWhy: why.join('; ') || null,
    sources: [['macro-regime', macroRegime], ['tga', tga]].filter(([, e]) => e).map(([k, e]) => ({ id: `/api/core/${k}`, label: `Core ${k} (${e.version})`, asOf: e.asOf ?? null, ageH: null })),
    notes: ['A CONDITION, NOT A SIGNAL: net liquidity and funding stress did not pass as direction signals (evidence).',
      'No maths of its own: state, score and trend are the macro regime\'s plumbing pillar; the banking pillar and the TGA daily close sit beside it.',
      'Read alongside the plumbing pillar\'s transmission note (macro-regime): the balance-sheet total and the cash in the banking system are different things.'],
    quality, data });
}
