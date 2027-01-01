// js/core/stateCatalyst.js: CORE BRAIN, layer 3 (derived engines). State engine 10 of plans/STATE_ENGINES_SPEC.md: SURPRISE AND THE CALENDAR.
//
// The question: what is due, how much does it matter, and how big was the last gap to consensus? CONSOLIDATION ONLY: no maths of its own.
//   the word     the catalysts dataset's own test for its "Today:" line (js/core/catalysts.js): a central-bank decision today = decision-today;
//                else a high-impact release today = release-today; else quiet. The same test per currency gives each item its word.
//   components   today's high-impact events, the next 5 and 20 sessions (counts from catalysts), and per currency the next decision with what is
//                priced, plus the currency's data-surprise score (core surprise-z, sigma of its own history).
// "The same surprise read by regime" (spec) is not here: it needs engine 9 (macro regime) in the contract first.
//
// EVENT RISK AND SIZE, NEVER DIRECTION: the size of a surprise maps to the size of the move (validated, pooled); its direction is not adopted.
// Pure: no fetch, no clock. Tested in js/core/stateCatalyst.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';
import { stateData, lastChange } from './stateContract.js';

export const DATASET = 'state-catalyst', VERSION = 'state-catalyst-1';
export const WORDS = ['decision-today', 'release-today', 'quiet'];
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];

export const QUALITY = [
  { id: 'source', what: 'the catalysts dataset answered', fail: 'not held: no state' },
  { id: 'mirror', what: 'the word agrees with the catalysts headline (a "no high-impact catalyst" day is quiet, and only that)', fail: 'they disagree' },
  { id: 'inherited', what: 'the catalysts and surprise-z quality checks', warn: 'one warned or failed' },
];
export const EVIDENCE = [
  { id: 'surprise-size-pooled-fx', verdict: 'validated', note: 'surprise size maps to move size, FX pooled (size, not direction)' },
  { id: 'event-impact-map', verdict: 'validated', note: 'which releases move which markets' },
  { id: 'surprise-size', verdict: 'underpowered', note: 'the same per single series' },
  { id: 'event-layer', verdict: 'null', note: 'an event layer on the vol ladder' },
];
export const FALSIFIER = 'The word is wrong if the week calendar is missing an event (an unscheduled decision, a rescheduled release: see catalysts "unscheduled") '
  + 'or carries a stale time. "quiet" means nothing high-impact is SCHEDULED today; it says nothing about headlines.';
const W_TODAY = 'today, the London calendar day', W_Z = 'surprises in sigma of each series\' own history (core surprise-z scale), recent prints';

const fin = Number.isFinite;
const wordOf = (meeting, high) => (meeting ? 'decision-today' : high > 0 ? 'release-today' : 'quiet');

/** inputs: { catalysts: the core catalysts envelope, surpriseZ: the core surprise-z envelope, index } -> the state-catalyst envelope. */
export function coreStore({ catalysts = null, surpriseZ = null, index = [], ahead = [] } = {}, now = Date.now(), today = new Date(now).toISOString().slice(0, 10)) {
  const c = catalysts?.data ?? null, asOf = catalysts?.asOf ?? catalysts?.builtAt ?? null, held = !!c && catalysts.ok !== false && !!asOf;
  const events = c?.events ?? [], meetings = c?.meetings ?? [];
  const d1 = events.filter(x => x.window === 'd1' && x.impact === 'high'), m1 = meetings.filter(x => x.window === 'd1');
  const state = held ? wordOf(m1.length > 0, d1.length) : null;
  // the catalysts' calendar is this week's file; releases after it come from the core event calendar (`ahead` = its rows), which the Calendar page shows. Without them a Friday said "0 big events in
  // the next 5 sessions" with US payrolls a week away (1 Jan 2027). Counts only: today's word, which is stored and scored, still reads the catalysts alone
  const ld = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), from = c?.calendarTo ?? '', far = (ahead ?? []).filter(x => fin(x.ms) && x.impact === 'high' && x.kind !== 'cb-decision' && !/rate decision|official bank rate|cash rate|funds rate|policy rate|refinancing rate/i.test(x.event ?? '') && ld(x.ms) > from && ld(x.ms) > today);
  const more = (w, ccy = null) => far.filter(x => ld(x.ms) <= (c?.sessions?.[w] ?? '') && (!ccy || x.ccy === ccy)), held20 = far.length ? ld(Math.max(...far.map(x => x.ms))) : c?.calendarTo;
  const count = w => ({ high: more(w).length + events.filter(x => (w === 'd5' ? x.window !== 'd20' : true) && x.impact === 'high').length, decisions: meetings.filter(x => (w === 'd5' ? x.window !== 'd20' : true)).length });
  const miss = (id, name, window) => ({ id, name, held: false, why: 'catalysts not held', window, value: null, state: null, asOf: null, source: null });
  const components = held ? [
    { id: 'today', name: 'High-impact events today', held: true, value: d1.length, unit: 'events', state, decisions: m1.map(m => ({ ccy: m.ccy, bank: m.bank, priced: m.priced, surprise: m.surprise })),
      events: d1.slice(0, 8).map(x => ({ at: x.at, ccy: x.ccy, event: x.event, kind: x.kind, consensus: x.consensus ?? null, surpriseSize: x.surpriseSize ?? null })), window: W_TODAY, asOf, source: 'core catalysts' },
    { id: 'next5', name: 'Next 5 sessions', held: true, value: count('d5').high, unit: 'high-impact events', state: null, decisions: count('d5').decisions, window: `today to ${c.sessions?.d5 ?? 'the 5th session'}`, asOf, source: 'core catalysts' },
    { id: 'next20', name: 'Next 20 sessions', held: true, value: count('d20').high, unit: 'high-impact events', state: null, decisions: count('d20').decisions,
      window: `today to ${c.sessions?.d20 ?? 'the 20th session'}; the calendar is held to ${held20 ?? 'n/a'}, so releases past that are not listed yet`, asOf, source: 'core catalysts' },
  ] : [miss('today', 'High-impact events today', W_TODAY), miss('next5', 'Next 5 sessions', 'next 5 sessions'), miss('next20', 'Next 20 sessions', 'next 20 sessions')];
  const sz = surpriseZ?.data?.ccys ?? {};
  const items = held ? CCYS.map(ccy => {
    const b = c.byCcy?.[ccy] ?? {}, t = b.d1 ?? {}, z = sz[ccy] ?? null, mt = b.d20?.meeting ?? b.d5?.meeting ?? null;
    return { id: ccy, name: ccy, state: wordOf(!!t.meeting, t.high ?? 0), components: [
      { id: 'today', name: 'High-impact today', held: true, value: t.high ?? 0, unit: 'events', state: null, top: t.top ?? [], window: W_TODAY, asOf, source: 'core catalysts' },
      { id: 'next5', name: 'High-impact, next 5 sessions', held: true, value: (b.d5?.high ?? 0) + more('d5', ccy).length, unit: 'events', state: null, top: [...(b.d5?.top ?? []), ...more('d5', ccy).map(x => `${ld(x.ms).slice(5)} ${x.event}`)].slice(0, 6), window: 'next 5 sessions', asOf, source: 'core catalysts' },
      mt ? { id: 'decision', name: 'Next decision in the window', held: true, value: mt.stepBp ?? null, unit: 'bp priced', state: null, date: mt.date, priced: mt.priced, surprise: mt.surprise, window: 'the next 20 sessions', asOf, source: 'core catalysts (cb-pricing)' }
        : { id: 'decision', name: 'Next decision in the window', held: false, why: 'no decision in the next 20 sessions', window: 'the next 20 sessions', value: null, state: null, asOf: null, source: null },
      z && fin(z.score) && (z.lastPrint ?? surpriseZ.asOf) ? { id: 'surprise', name: 'Data surprise score', held: true, value: z.score, unit: 'sigma', state: null, n: z.n ?? null, status: z.status ?? null, window: W_Z, asOf: z.lastPrint ?? surpriseZ.asOf, source: 'core surprise-z' }
        : { id: 'surprise', name: 'Data surprise score', held: false, why: z ? `not scored (${z.status ?? 'none'})` : 'core surprise-z not held', window: W_Z, value: null, state: null, asOf: null, source: null },
    ] };
  }) : [];
  const quietLine = /no high-impact catalyst/.test(String(c?.headline ?? ''));
  const inh = [['catalysts', catalysts], ['surprise-z', surpriseZ]].filter(([, e]) => e?.quality && e.quality.status !== 'pass').map(([k, e]) => `${k} ${e.quality.status}`);
  const quality = Q.summarise({ state: Q.item([
    Q.rule('source', held, 'fail', 'core catalysts not held'),
    held && c.headline ? Q.rule('mirror', (state === 'quiet') === quietLine, 'fail', `word ${state} against the catalysts line "${String(c.headline).slice(0, 60)}"`) : null,
    inh.length ? Q.rule('inherited', false, 'warn', inh.join('; ')) : null,
  ]) }, { now });
  const data = stateData({ words: WORDS, state, components, changed: lastChange(index, today, state), items, itemWords: WORDS,
    windows: { today: W_TODAY, next5: 'next 5 sessions', next20: 'next 20 sessions', surprise: W_Z }, evidence: EVIDENCE, falsifier: FALSIFIER, construction: 'macro-data',
    extra: { headline: c?.headline ?? null, today: c?.today ?? today, notBuilt: ['the same surprise read by regime (needs the macro-regime engine)'], record: { high: d1.length, decisions: m1.length } } });
  return envelope(DATASET, { ok: held, version: VERSION, builtAt: new Date(now).toISOString(), asOf: held ? asOf : null, stale: !held || !!catalysts.stale, staleWhy: !held ? 'core catalysts not held' : catalysts.staleWhy ?? null,
    sources: [['catalysts', catalysts], ['surprise-z', surpriseZ]].filter(([, e]) => e).map(([k, e]) => ({ id: `/api/core/${k}`, label: `Core ${k} (${e.version})`, asOf: e.asOf ?? null, ageH: null })),
    notes: ['EVENT RISK AND SIZE, NEVER DIRECTION. Surprise size maps to move size (validated, pooled); direction is not adopted.',
      'No maths of its own: the word is the catalysts dataset\'s own test for its "Today:" line; counts, decisions and surprise scores are their datasets\' numbers.',
      '"quiet" means nothing high-impact is scheduled today in the calendar held.'],
    quality, data });
}
