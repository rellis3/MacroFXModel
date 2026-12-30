// js/core/macroBias.js: CORE BRAIN, layer 4. THE MACRO BIAS: which way the macro facts lean for each market this morning, and how much macro has driven that market lately.
// Owner, 2026-12-30: "Could it be used to help set bias in each market/fx each day?" then "Yes, build the macro bias", to a description the owner weighs, not a signal to trade.
//
// HOW A LEAN IS MADE. By a fixed rule, no model and no weights. Each KIND of fact has one vote, so one cause is never counted twice:
//   a currency pair   the facts the Pair page prints (js/terminal/pairStoryCore.js): rates (the pair's 2-year gap over a month, or rate futures where a yield is old), the last
//                     data surprise, the mood, and oil or copper for Canada and Australia
//   any other market  its home 2-year yield over a month, the dollar over the week, and risk mood. Each votes only when the market has had a steady link with it over the last
//                     63 sessions (core state-horizon, correlation 0.25 or more), in the direction of that link
//   up or down = more votes one way than the other; 'clear' when two or more agree and none disagree; mixed = votes cancel; none = no fact points either way.
// WHAT IT IS NOT. 46 related tests on file found macro agreement gives no proven edge on direction. So the card says what the facts say, and Record keeps the score of the lean
// itself (forge/MACRO_BIAS_FORWARD_PREREG.md). The rule is frozen: a change to it, or to a fact it reads, is a new VERSION and the count restarts.
// Pure: no fetch, no clock (now is passed in). Tested in js/core/macroBias.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { pairStory } from '../terminal/pairStoryCore.js';
import { evCcy } from './marketCcys.js';
import { changesFor } from './storyChange.js';

export const DATASET = 'macro-bias', VERSION = 'macro-bias-1', LINK = 0.25;
export const MARKETS = Object.freeze([
  ['EURUSD', 'EUR/USD'], ['GBPUSD', 'GBP/USD'], ['USDJPY', 'USD/JPY'], ['USDCHF', 'USD/CHF'], ['USDCAD', 'USD/CAD'], ['AUDUSD', 'AUD/USD'], ['NZDUSD', 'NZD/USD'],
  ['GOLD', 'Gold'], ['SPX500', 'S&P 500'], ['NQ', 'Nasdaq'], ['DE30', 'DAX'], ['UK100', 'FTSE 100'], ['WTI', 'WTI oil']]);
const HOME = { DE30: ['EUR', 'German'], UK100: ['GBP', 'UK'] }, CREDIT = new Set(['SPX500', 'NQ']);
const fin = v => typeof v === 'number' && Number.isFinite(v), pts = bp => `${(Math.abs(bp) / 100).toFixed(2)} points`, legsOf = m => (/^[A-Z]{6}$/.test(m) && !/\d/.test(m) ? [m.slice(0, 3), m.slice(3)] : null);

/** The votes for a market that is not a currency pair: each driver's own move, in the direction the market has lately gone with it. */
export function linkVotes(id, item, { rr, week, risk } = {}) {
  const out = [], L = Object.fromEntries((item?.components ?? []).filter(c => c.held).map(c => [c.id, c.corr])); if (!item?.state || item.stale) return out;
  const say = (k, move, text) => { const c = L[k]; if (!fin(c) || Math.abs(c) < LINK || !move) return; const s = Math.sign(c) * move; out.push({ k: k === 'yield' ? 'rates' : k === 'risk' ? 'mood' : k, side: s, text: `${text}, and it has lately ${c > 0 ? 'moved with' : 'moved against'} ${k === 'yield' || /spreads/.test(text) ? 'them' : 'it'}` }); };
  const [ccy, word] = HOME[id] ?? ['USD', 'US'], y = rr?.data?.ccys?.[ccy]?.y2, d = y?.chg?.d20?.bp;
  if (fin(d) && !(y.ageBd > 4)) say('yield', Math.abs(d) >= 5 ? Math.sign(d) : 0, `${word} 2-year yields have ${d > 0 ? 'risen' : 'fallen'} ${pts(d)} in about a month`);
  const u = week?.USD; if (fin(u)) say('dollar', Math.abs(u) >= 0.4 ? Math.sign(u) : 0, `the dollar is ${u > 0 ? 'stronger' : 'weaker'} over the week`);
  if (CREDIT.has(id)) { const c = risk?.data?.components?.credit?.chg20bp; if (fin(c)) say('risk', Math.abs(c) >= 5 ? Math.sign(c) : 0, `company borrowing spreads have ${c > 0 ? 'widened' : 'narrowed'} ${pts(c)} in 20 days`); }
  else { const rd = String(risk?.data?.direction ?? ''), m = rd.endsWith('-on') ? 1 : rd.endsWith('-off') ? -1 : 0; say('risk', m, `the mood in markets is ${risk?.data?.direction}`); }
  return out;
}
/** One vote for each kind of fact: the sign of what that kind says in total. */
export function tally(votes) {
  const by = new Map(); for (const v of votes) by.set(v.k, (by.get(v.k) ?? 0) + v.side);
  const s = [...by.values()].map(Math.sign), up = s.filter(x => x > 0).length, down = s.filter(x => x < 0).length, net = up - down;
  return { up, down, lean: !up && !down ? 'none' : net > 0 ? 'up' : net < 0 ? 'down' : 'mixed', clear: (up >= 2 && !down) || (down >= 2 && !up) };
}
/** How much macro has driven this market over the last 63 sessions, in words, and which driver did most of it. */
export function mattersOf(item) {
  if (!item?.state) return { word: 'not measured', pct: null, text: item?.why ? `Not measured: ${item.why}.` : 'Not measured.' };
  const pct = Math.round(item.explainedPct), lead = item.components.find(c => c.id === item.lead), y = item.components.find(c => c.id === 'yield'), nm = c => (c?.id === 'dollar' ? 'the dollar' : c?.id === 'risk' ? 'risk mood' : 'yields');
  const word = item.state === 'driver-led' ? 'a lot' : item.state === 'part-led' ? 'some' : 'little';
  const quiet = y?.held && Math.abs(y.corr) < LINK && item.state !== 'noise' ? ' Yields alone have had no steady link with it.' : '';
  return { word, pct, stale: !!item.stale, asOf: item.asOf, text: `${pct}% of its daily moves over ${item.n} sessions went with yields, the dollar and risk mood${lead ? `, mostly ${nm(lead)}` : ''}${item.stale ? ` (to ${item.asOf}, so out of date)` : ''}.${quiet}` };
}
const DECISION = /rate decision|interest rate|bank rate|cash rate|policy rate|overnight rate|refinancing|fomc statement|press conference|rate statement|monetary policy (statement|summary|assessment|report)|federal funds/i;
/** On a day with a top-tier release (not a rate decision, which the study left out), a leg in the top or bottom tenth of its own three years with the matching sign. The six pairs of the study only. */
const STUDIED = new Set(['EURUSD', 'GBPUSD', 'AUDUSD', 'USDJPY', 'USDCAD', 'USDCHF']);
export function crowdNote(id, { cot, cal, now }) {
  const legs = legsOf(id); if (!legs || !STUDIED.has(id)) return null;
  const day = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), ev = (cal ?? []).filter(r => r.tier === 1 && fin(r.ms) && r.ms > now && day(r.ms) === day(now) && r.kind !== 'holiday' && legs.includes(evCcy(r)));
  if (!ev.length || ev.some(r => r.kind === 'rate' || DECISION.test(r.event))) return null;
  const c = legs[0] === 'USD' ? legs[1] : legs[0], x = cot?.data?.markets?.[c]; if (!fin(x?.pct) || !fin(x?.net)) return null;
  const side = x.pct >= 90 && x.net > 0 ? 'long' : x.pct <= 10 && x.net < 0 ? 'short' : null; if (!side) return null;
  return { ccy: c, side, event: ev[0].event, ms: ev[0].ms, text: `Speculators are crowded ${side} ${c} into today's ${ev[0].event}. On days like this from 2018 to 2025 price drifted slightly against the crowd, by about 6% of a usual day: too small to trade.` };
}
/** One market's row. o = the story inputs (js/terminal/storyData.js shape) plus horizon (core state-horizon). */
export function biasOf(id, name, o) {
  const legs = legsOf(id), item = o.horizon?.data?.items?.find(i => i.id === id) ?? null;
  // today's bond moves explain today; the lean is about the weeks behind it, so they have no vote (and none is asked for: o.bonds is dropped)
  const s = legs ? pairStory({ ...o, inst: id, name, legs, news: [], official: null, bonds: null }) : null, votes = (s ? s.votes : linkVotes(id, item, o)).filter(v => v.side), t = tally(votes);
  return { id, name, lean: t.lean, clear: t.clear, for: votes.filter(v => v.side > 0).map(v => v.text), against: votes.filter(v => v.side < 0).map(v => v.text), votes: votes.map(({ k, side }) => ({ k, side })), neither: s ? s.both : [], matters: mattersOf(item), crowd: crowdNote(id, o) };
}
export const build = o => MARKETS.map(([id, name]) => biasOf(id, name, o));
/** What would change each lean (js/core/storyChange.js): the same rules asked again with one fact changed. Currency pairs only: the other markets' leans take no data surprise. */
export function changes(o) {
  const ask = (id, name) => (o2, rates) => { const b = biasOf(id, name, o2); if (!rates) return { lean: b.lean, clear: b.clear }; const t = tally([...b.votes.filter(v => v.k !== 'rates'), { k: 'rates', side: rates.ccy === id.slice(0, 3) ? rates.side : -rates.side }]); return { lean: t.lean, clear: t.clear }; };
  return Object.fromEntries(MARKETS.map(([id, name]) => [id, changesFor(id, o, ask(id, name))]).filter(([, c]) => c));
}

/** The part kept in the 08:00 read, in the shape js/core/shownCalls.js scores: a lean up is scored as a long, down as a short, mixed and none as no position. */
export function freeze(env, now) {
  const rows = env?.ok ? env.data?.now : null, ok = Array.isArray(rows) && rows.length > 0;
  return { at: new Date(now).toISOString(), ok, version: VERSION, engine: VERSION, ...(ok ? {} : { why: 'the macro facts did not load' }), rows: rows ?? [],
    calls: ok ? Object.fromEntries(rows.map(r => [r.id, { c: r.lean === 'up' ? 'LONG' : r.lean === 'down' ? 'SHORT' : 'FLAT', t: r.clear ? 'clear' : '-' }])) : {} };
}
export const QUALITY = [
  { id: 'held', what: 'the rates and data facts behind the leans answered', fail: 'neither answered: no lean is given' },
  { id: 'sources', what: 'every source answered', warn: 'one did not: its facts are missing from the leans' },
];
/** o = the inputs; frozen = this London day's frozen read (freeze's answer) or null. data.rows is what a page draws: the frozen rows once they exist, today's working rows until then. */
export function coreStore(o, { frozen = null, now = Date.now(), date } = {}) {
  const need = { rr: 'the 2-year yields', sz: 'the data surprises', risk: 'the risk state', horizon: 'the driver shares', cot: 'positioning', cbx: 'rate futures', live: 'live prices' }, miss = Object.keys(need).filter(k => !o[k]), ok = !!(o.rr?.data && o.sz?.data);
  const live = ok ? build({ ...o, now }) : [], fz = frozen?.ok && frozen.version === VERSION ? frozen : null, rows = fz ? fz.rows : live;
  const changed = fz ? live.filter(r => { const f = fz.rows.find(x => x.id === r.id); return f && f.lean !== r.lean; }).map(r => ({ id: r.id, name: r.name, was: fz.rows.find(x => x.id === r.id).lean, now: r.lean })) : [];
  const quality = Q.summarise({ bias: Q.item([Q.rule('held', ok, 'fail', 'the rates or data facts did not answer'), miss.length ? Q.rule('sources', false, 'warn', `did not answer: ${miss.map(k => need[k]).join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { ok: ok || !!fz, version: VERSION, builtAt: new Date(now).toISOString(), asOf: fz ? fz.at : new Date(now).toISOString(), stale: false, staleWhy: null,
    sources: ['core/rates-read', 'core/surprise-z', 'core/risk-state', 'core/state-horizon', 'core/cot', 'core/event-calendar', 'core/ccy-strength', 'cb-expectations', 'market-live'].map(id => ({ id: `/api/${id}`, label: id, asOf: null, ageH: null })),
    notes: ['Which way the macro facts lean, not a forecast. Past tests found no proven edge in macro facts agreeing.'], quality, data: { date, frozenAt: fz?.at ?? null, missing: miss.map(k => need[k]), rows, now: live, changed, ahead: ok ? changes({ ...o, now }) : {} } });
}
