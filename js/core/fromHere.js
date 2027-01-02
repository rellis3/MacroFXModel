// js/core/fromHere.js: CORE BRAIN, layer 3. WHAT USUALLY HAPPENS FROM HERE for one market (owner, 2026-12-30: "Yes, build the box"). It gathers, in one place, base rates this site has already
// measured and banked, each shown only when it applies to this market now, with its count and its weak spot. NOTHING IS WORKED OUT HERE:
//   release   the next big releases and how this market moved in the half hour after past ones (Evidence Book release-book; js/releaseImpact.js)
//   fed       the dollar in the five sessions after a Fed meeting (post-fomc-usd-drift)
//   crowd     a crowded position into a big release (positioning-into-release-direction; the macro bias's own note)
//   macro     whether this market's link with yields, the dollar and risk mood usually lasts (snr-state-drivers; core state-horizon)
// The chance of reaching the next level comes from the morning sheet, which the page already holds, so it is added by the view. A base rate says what happened before, never what to do.
// Pure: no fetch, no clock (now is passed in). Tested in fromHere.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { impactOf, countriesFor, marketName } from '../releaseImpact.js';
import { nameOf } from './storyChange.js';

export const DATASET = 'from-here', VERSION = 'from-here-1', AHEAD_D = 10, FED_SESSIONS = 5, MAX_REL = 3;
const D = 864e5, fin = v => typeof v === 'number' && Number.isFinite(v), CCY = { US: 'USD', EU: 'EUR', GB: 'GBP', JP: 'JPY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF' };
const usdSide = m => (/^[A-Z]{3}USD$/.test(m) ? -1 : /^USD[A-Z]{3}$/.test(m) ? 1 : 0);
const cap = s => s.replace(/^[a-z]/, c => c.toUpperCase());

/** The next big releases for this market: one row per country and minute, the print with a stated direction first, else the one that has moved it most. */
export function releases(book, rows, market, now) {
  const by = new Map();
  for (const r of rows ?? []) {
    if (r.tier !== 1 || (r.kind !== 'release' && r.kind !== 'decision') || r.numberless || !(r.ms > now && r.ms <= now + AHEAD_D * D) || !countriesFor(market).includes(r.country)) continue;
    const e = impactOf(book, r, market); if (!fin(e.times)) continue;
    const k = `${r.country}|${r.ms}`, h = by.get(k), score = x => (x.direction.length ? 100 : 0) + x.times;
    if (!h || score(e) > score(h)) by.set(k, { ...e, ccy: CCY[r.country] ?? null, name: nameOf(r.event, CCY[r.country] ?? r.country), sure: r.certainty !== 'expected' });
  }
  // more than fit: the ones that move this market most stay (the jobs report was the one cut when the soonest three were kept), still in date order
  return [...by.values()].sort((a, b) => b.times - a.times).slice(0, MAX_REL).sort((a, b) => a.ms - b.ms).map(e => ({ key: e.key, name: e.name, ms: e.ms, ccy: e.ccy ?? null, sure: e.sure, n: e.n, times: e.times, usual30Pct: e.usual30Pct, ordinary30Pct: e.ordinary30Pct, direction: e.direction }));
}
/** Weekdays from the day after a to b, inclusive. */
export function weekdays(a, b) { let n = 0; for (let t = Math.floor(a / D) + 1; t <= Math.floor(b / D); t++) if (![0, 6].includes(new Date(t * D).getUTCDay())) n++; return n; }
/** The dollar after a Fed meeting: only for a dollar pair, and only inside the five sessions after one. */
export function fed(meetings, market, now) {
  const side = usdSide(market); if (!side) return null;
  const us = (meetings ?? []).filter(m => m.cc === 'US' && fin(m.ms)).map(m => m.ms).sort((a, b) => a - b), last = us.filter(t => t <= now).at(-1) ?? null, next = us.find(t => t > now) ?? null;
  const gone = last == null ? null : weekdays(last, now), on = gone != null && gone <= FED_SESSIONS;
  return { on, last, next, session: on ? gone : null, n: 81, share: 65, meanPct: 0.26, since: 2016, side, text: `The dollar rose over the five sessions after 65% of 81 Fed meetings since 2016, by 0.26% on average, whatever the Fed did.${side < 0 ? ` For ${marketName(market)} a stronger dollar means lower.` : ` For ${marketName(market)} a stronger dollar means higher.`}`, weak: 'Weaker since 2022, and too few meetings since then to be sure it still holds.' };
}
export function macro(item) {
  if (!item?.state || item.stale || !item.lasts) return null; const t = item.ownThird; if (t !== 'high' && t !== 'low') return null;
  const byDollar = item.lead === 'dollar';   // the lead driver, by name: "macro" read as yields, and the rate panel beside it finds yields explain almost nothing (panel review, 1 Jan 2027)
  return { state: item.state, third: t, pct: Math.round(item.explainedPct), asOf: item.asOf, text: t === 'high' ? `${byDollar ? 'The dollar is driving this market more than it usually does; yields and the market mood add little.' : 'Yields, the dollar and the market mood are driving this market more than they usually do.'} Months like that were followed by another one 52% of the time, against 19% after a month when they hardly mattered.` : 'Macro is driving this market less than it usually does. After months like that, macro took over in the next month only 19% of the time.', weak: 'This says the link tends to last, never which way price goes.' };
}
export function build({ market, book, cal, meetings, horizon, bias, now }) {
  const row = bias?.data?.rows?.find(r => r.id === market), c = row?.crowd ?? null;
  return { market, name: cap(marketName(market)), releases: releases(book, cal?.data?.rows, market, now), days: AHEAD_D, bookTo: String(book?.window?.to ?? '').slice(0, 4) || null, fed: fed(meetings, market, now),
    crowd: c ? { text: c.text, ms: c.ms } : null, macro: macro(horizon?.data?.items?.find(i => i.id === market)), missing: [!book?.cells && 'the release history', !cal?.data && 'the calendar', !horizon?.data && 'the driver shares', !bias?.data && 'positioning'].filter(Boolean) };
}
export const QUALITY = [
  { id: 'held', what: 'the release history and the calendar answered', fail: 'neither answered: nothing can be said about the releases ahead' },
  { id: 'sources', what: 'every source answered', warn: 'one did not: its row is missing' },
];
export function coreStore(d, { now = Date.now() } = {}) {
  const held = !d.missing.includes('the release history') || !d.missing.includes('the calendar'), at = new Date(now).toISOString();
  const quality = Q.summarise({ [d.market]: Q.item([Q.rule('held', held, 'fail', 'neither the release history nor the calendar answered'), d.missing.length ? Q.rule('sources', false, 'warn', `did not answer: ${d.missing.join(', ')}`) : null]) }, { now });
  return envelope(DATASET, { ok: held, version: VERSION, builtAt: at, asOf: at, stale: false, staleWhy: null, sources: ['release-book', 'core/event-calendar', 'core/state-horizon', 'core/macro-bias'].map(id => ({ id, label: id, asOf: null, ageH: null })),
    notes: ['Base rates already measured and banked, gathered for one market. What happened before, never what to do.'], quality, data: d });
}
