// js/core/storyChange.js: WHAT WOULD CHANGE THE STORY (owner, 2026-12-30: "build what would change the story"). For each market of the macro bias: the coming releases and decisions that would move
// its lean, and to what. It is not a forecast of the release or of the price. It asks the macro bias's OWN rules (js/core/macroBias.js biasOf) the question again with one fact changed: the release
// comes in better, or worse, than forecast; the bank sounds tougher, or softer. So it can never disagree with what the page would say on the day if only that fact changed.
// An event that would leave the lean as it is under both answers is named as one that would not change it, never left to look important. Pure. Tested in storyChange.test.mjs.
import { evCcy } from './marketCcys.js';
import { polarityFor } from '../econSurprise.js';

export const AHEAD_D = 10, SHOCK_Z = 1.5;
const fin = v => typeof v === 'number' && Number.isFinite(v), legsOf = m => (/^[A-Z]{6}$/.test(m) ? [m.slice(0, 3), m.slice(3)] : null);
const BANK = /rate decision|interest rate|bank rate|cash rate|policy rate|overnight rate|refinancing|fomc|monetary policy|federal funds|rate statement/i;
// the print a group is named after, most watched first
const RANK = [BANK, /non-?farm (employment|payroll)/i, /^core cpi|^cpi|trimmed|median cpi/i, /employment change/i, /unemployment rate/i, /gdp/i, /retail sales/i, /pmi|ism/i];
const rank = e => { const i = RANK.findIndex(r => r.test(e)); return i < 0 ? 99 : i; };
const NAMES = [[/non-?farm/i, 'jobs report'], [/employment change|unemployment rate/i, 'jobs report'], [/cpi/i, 'inflation (CPI)'], [/ppi/i, 'producer prices'], [/gdp/i, 'growth (GDP)'], [/retail sales/i, 'retail sales'], [/ism manufacturing/i, 'ISM factory survey'], [/ism services/i, 'ISM services survey'], [BANK, 'rate decision']];
const WHO = { USD: 'US', EUR: 'Euro area', GBP: 'UK', JPY: 'Japan', CHF: 'Swiss', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand' };
export const nameOf = (event, ccy) => /minutes/i.test(event) ? `${ccy === 'USD' ? 'the Fed' : WHO[ccy] ?? ccy} minutes` : `${WHO[ccy] ?? ccy} ${NAMES.find(([r]) => r.test(event))?.[1] ?? event}`;

/** The tier-one events ahead for these currencies, one row per currency and minute, soonest first. */
export function eventsAhead(cal, ccys, now, days = AHEAD_D) {
  const by = new Map();
  for (const r of cal ?? []) { const c = evCcy(r); if (r.tier !== 1 || !fin(r.ms) || r.ms <= now || r.ms > now + days * 864e5 || r.kind === 'holiday' || !ccys.includes(c)) continue; const k = `${c}|${r.ms}`, h = by.get(k); if (!h || rank(r.event) < rank(h.event)) by.set(k, { ms: r.ms, ccy: c, event: r.event, bank: BANK.test(r.event), sure: r.certainty !== 'expected' }); }
  return [...by.values()].sort((a, b) => a.ms - b.ms);
}
const SAY = { up: 'leans up', down: 'leans down', mixed: 'is mixed', none: 'has no lean' };
export function words(from, to) {
  if (to.lean !== from.lean) return { moves: true, text: to.lean === 'mixed' ? 'turns mixed' : to.lean === 'none' ? 'has no lean left' : `turns to a lean ${to.lean}` };
  if (to.clear !== from.clear) return { moves: true, text: to.clear ? `still ${SAY[to.lean]}, with every fact agreeing` : `still ${SAY[to.lean]}, but the facts no longer all agree` };
  return { moves: false, text: `still ${SAY[to.lean]}` };
}
/**
 * One market. o = the bias's own inputs; ask(o2, rates) -> { lean, clear } reruns the bias rules, rates = null or { ccy, side } to set the rates fact instead of a data surprise.
 * -> { from, items: [{ ms, ccy, event, name, bank, sure, good, bad }], still: [names that would not change it] } ; items are the ones that would.
 */
export function changesFor(id, o, ask) {
  const legs = legsOf(id); if (!legs) return null;
  const now = o.now, from = ask(o, null), items = [], still = [];
  for (const e of eventsAhead(o.cal, legs, now)) {
    // minutes explain a decision already made: they do not turn a month of yields, so no flip is claimed for them
    if (/minutes/i.test(e.event)) { still.push(nameOf(e.event, e.ccy)); continue; }
    const to = side => (e.bank ? ask(o, { ccy: e.ccy, side }) : ask({ ...o, sz: { ...o.sz, data: { ...o.sz?.data, releases: [{ ccy: e.ccy, event: e.event, ms: now, actual: String(side * polarityFor(e.event).sign), estimate: '0', beat: side * polarityFor(e.event).sign > 0 ? 'above' : 'below', z: side * SHOCK_Z, zPit: side * SHOCK_Z }, ...(o.sz?.data?.releases ?? [])] } } }, null));
    const good = words(from, to(1)), bad = words(from, to(-1)), row = { ...e, name: nameOf(e.event, e.ccy), good, bad };
    if (good.moves || bad.moves) items.push(row); else still.push(row.name);
  }
  return { from, items, still: [...new Set(still)] };
}
