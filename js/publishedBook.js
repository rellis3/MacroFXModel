/**
 * js/publishedBook.js: the site's PUBLISHED calls as one book, for every panel that measures "the book" (risk, scenarios, exposure, warnings).
 *
 * WHY (terminal review, 2026-12-25): the site publishes the kept bias system's calls (/api/core/bias-call), but the risk, scenario and warning panels
 * still measured the desk run's own hidden paper book. On 25 December the calls were four stock indices up and three metals down, while "today's
 * cards as held" was eleven currency pairs. Everything here takes the published calls and nothing else.
 *
 * SIZE. The calls carry no size, so each counts as ONE EQUAL UNIT of risk (one usual day's move). These are not positions anyone holds.
 *
 * Pure: no fetch, no clock, no DOM. Tested in js/publishedBook.test.mjs.
 */
import { groupOf } from './deskPack.js';
import { exposureLegs } from './deskExposure.js';

/** Said on every panel built from this file. */
export const EQUAL_SIZE = 'the published calls, one equal unit each; not positions';
/** The score a call on small votes has to reach: RULES.callLow in js/core/swingBook.js (publishedBook.test.mjs fails if they part). */
export const CALL_LINE = 0.35;
const NEAR = 0.05;   // a score this close to the line is one small data change away from no call
const SIDE = { LONG: 1, SHORT: -1 };
const LEAN = { 1: 'bullish', '-1': 'bearish' };
const GROUP_WORD = { fx_majors: 'currency pairs', fx_crosses: 'currency pairs', indices: 'stock indices', metals: 'metals', energy: 'energy', ags: 'farm goods', crypto: 'crypto' };
const fin = Number.isFinite;
const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const ordinal = n => { const r = Math.round(n), t = r % 100; return `${r}${t >= 11 && t <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[r % 10] ?? 'th'}`; };
const dayMonth = iso => { const t = Date.parse(`${String(iso).slice(0, 10)}T12:00:00Z`); return fin(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : null; };

/** [[MARKET, row]] for the markets that carry a published call, by name. calls: { MARKET: { call, score, ... } } (bias-call rows or public cards). */
export const sidedCalls = calls => Object.entries(calls ?? {}).filter(([, c]) => SIDE[c?.call]).sort((a, b) => a[0].localeCompare(b[0]));
/** The published calls as cards for the risk and scenario engines: { MARKET: { rating, size: 1 } }. */
export const equalCards = calls => Object.fromEntries(sidedCalls(calls).map(([n, c]) => [n, { rating: c.call, size: 1 }]));
/** "GOLD:SHORT|NQ:LONG": changes when, and only when, the set of calls changes. */
export const callsKey = calls => sidedCalls(calls).map(([n, c]) => `${n}:${c.call}`).join('|');

/**
 * What the published calls add up to at one unit each.
 * { n, currencies: [{ key, net, names }], fx (calls that are currency pairs), groups: [{ key, net, n, names }] }. A dollar-priced metal or energy call counts
 * against the dollar (js/deskExposure.js); an index is not a currency position.
 */
export function publishedExposure(calls) {
  const rows = sidedCalls(calls), ccy = {}, grp = {};
  for (const [n, c] of rows) {
    const s = SIDE[c.call], g = GROUP_WORD[groupOf(n)] ?? 'other markets';
    for (const [k, sign] of exposureLegs(n)) { const x = (ccy[k] ??= { key: k, net: 0, names: [] }); x.net += s * sign; x.names.push(n); }
    const x = (grp[g] ??= { key: g, net: 0, n: 0, names: [] }); x.net += s; x.n++; x.names.push(n);
  }
  const byNet = (a, b) => Math.abs(b.net) - Math.abs(a.net) || a.key.localeCompare(b.key);
  return { n: rows.length, fx: rows.filter(([n]) => /^fx_/.test(groupOf(n) ?? '')).map(([n]) => n), currencies: Object.values(ccy).sort(byNet), groups: Object.values(grp).sort(byNet) };
}

/** "4 bullish on stock indices and 3 bearish on metals": the published calls in words. '' when there are none. */
export function callsInWords(calls) {
  const by = {};
  for (const [n, c] of sidedCalls(calls)) { const k = `${LEAN[SIDE[c.call]]} on ${GROUP_WORD[groupOf(n)] ?? 'other markets'}`; by[k] = (by[k] ?? 0) + 1; }
  return list(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`));
}

/**
 * What could go wrong with the published calls, by code: every line is arithmetic on the calls themselves or a core fact with its own date, so it can
 * never describe another book, name a wrong weekday or turn a sign round. core: the run's core facts ({ credit: { pct, oas, asOf } }), optional.
 * No calls, no lines. Sentences are used in the newsletter too, so they say bullish and bearish, never a position.
 */
/** Why the other markets carry no call, in words, and the few nearest to one: { text, near: [{ m, score }] } or null when the system did not answer. */
export function noCallReasons(calls, { nearest = 3 } = {}) {
  const all = Object.entries(calls ?? {}).filter(([, c]) => c?.call === 'FLAT' || c?.call === 'NO VIEW');
  if (!all.length || Object.values(calls).every(c => c.call === 'UNAVAILABLE')) return null;
  const flat = all.filter(([, c]) => c.call === 'FLAT'), below = flat.filter(([, c]) => fin(c.score) && Math.abs(c.score) < CALL_LINE), held = flat.filter(([, c]) => fin(c.score) && Math.abs(c.score) >= CALL_LINE);
  const none = all.length - below.length - held.length, parts = [];
  if (below.length) parts.push(`${below.length} score under the ${CALL_LINE} a call needs`);
  if (held.length) parts.push(`${held.length} score past ${CALL_LINE} and are still not called (${held.map(([m]) => m).slice(0, 4).join(', ')})`);
  if (none > 0) parts.push(`${none} are not covered by the bias system or have no score`);
  const near = below.sort((a, b) => Math.abs(b[1].score) - Math.abs(a[1].score)).slice(0, nearest).map(([m, c]) => ({ m, score: c.score }));
  return { text: parts.join('; '), near };
}
export function publishedWarnings(calls, { core = null } = {}) {
  const rows = sidedCalls(calls), out = [], n = rows.length;
  if (!n) return out;
  const clusters = {};
  for (const [m, c] of rows) { const g = GROUP_WORD[groupOf(m)] ?? 'other markets'; if (g !== 'currency pairs') (clusters[`${SIDE[c.call]}|${g}`] ??= []).push(m); }
  for (const [k, ms] of Object.entries(clusters).sort((a, b) => b[1].length - a[1].length)) {
    const [s, g] = k.split('|');
    if (ms.length >= 3) out.push(`${ms.length} of the ${n} calls are ${LEAN[s]} on ${g} (${list(ms)}). Markets of one kind tend to move together, so this is closer to one view than to ${ms.length}.`);
  }
  // currency pairs: three or more calls that lean the same way on one currency (metals and energy are not counted here: they are the lines above)
  const legs = {};
  for (const [m, c] of rows) if (GROUP_WORD[groupOf(m)] === 'currency pairs') for (const [ccy, sign] of exposureLegs(m)) (legs[`${SIDE[c.call] * sign}|${ccy}`] ??= []).push(m);
  for (const [k, ms] of Object.entries(legs).sort((a, b) => b[1].length - a[1].length)) {
    const [s, ccy] = k.split('|');
    if (ms.length >= 3) out.push(`${ms.length} currency-pair calls are all ${LEAN[s]} on ${ccy} (${list(ms)}), so one move in ${ccy} hits them together.`);
  }
  // one input carrying several calls: the layer that pushes each call hardest, on the call's own side
  const lead = {};
  for (const [m, c] of rows) { const l = (c.topLayers ?? []).filter(x => fin(x?.contribution) && Math.sign(x.contribution) === SIDE[c.call]).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))[0]; if (l?.name) (lead[l.name] ??= []).push(m); }
  const [name, ms] = Object.entries(lead).sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (ms?.length >= 3) out.push(`${name} is the largest input behind ${ms.length} of the ${n} calls (${list(ms)}). If it turns, they weaken together.`);
  const idx = rows.filter(([m, c]) => c.call === 'LONG' && groupOf(m) === 'indices').length, cr = core?.credit;
  // a HIGH percentile of the spread is a WIDE spread: lenders asking for more, not a calm market
  if (idx && fin(cr?.pct) && cr.pct >= 80) out.push(`The US high-yield credit spread is wide: the ${ordinal(cr.pct)} percentile of the past year${fin(cr.oas) ? `, ${cr.oas} basis points` : ''}${dayMonth(cr.asOf) ? ` on ${dayMonth(cr.asOf)}` : ''}. That sits against the ${idx === 1 ? 'bullish stock index call' : `${idx} bullish stock index calls`}.`);
  const near = rows.filter(([, c]) => fin(c.score) && c.evidence?.tag !== 'V' && c.tag !== 'V' && Math.abs(c.score) >= CALL_LINE && Math.abs(c.score) < CALL_LINE + NEAR);
  if (near.length) out.push(`${list(near.map(([m, c]) => `${m} (${c.score > 0 ? '+' : '−'}${Math.abs(c.score).toFixed(2)})`))} ${near.length === 1 ? 'is' : 'are'} only just past the ${CALL_LINE} score a call needs, so a small change in the data removes ${near.length === 1 ? 'it' : 'them'}.`);
  const old = rows.filter(([, c]) => c.stale).map(([m]) => m);
  if (old.length) out.push(`${list(old)} ${old.length === 1 ? 'rests' : 'rest'} on data that is out of date.`);
  if (!rows.some(([, c]) => (c.evidence?.tag ?? c.tag) === 'V')) out.push(`${n === 1 ? 'The one call does not rest' : `None of the ${n} calls rests`} on a validated rule: ${n === 1 ? 'it is an untested lean' : 'all are untested leans'}.`);
  return out;
}
