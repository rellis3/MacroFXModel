// js/jarvis/helixConsistency.js: ONE CONSISTENCY CHECK BEFORE ANYTHING IS PUBLISHED (owner, 2026-12-22: "Analysis on Helix and the desk terminal should be
// the same. Helix is the brain of all my analysis and anywhere it's used it's the same").
//
// THE RULE: HELIX NEVER CALCULATES ITS OWN NUMBER OR CHOOSES ITS OWN WORD FOR A QUANTITY THE CORE HOLDS. IT QUOTES THE CORE, WITH THE DATE.
//
// What went wrong on one morning (22 Dec 2026), each now a check here:
//   risk word    the desk book said "risk-on tilt" at 06:51, the Letter said "Risk-off, led by gold down and the havens up" at 07:01, and the core's risk
//                state read neutral. Every Helix text now takes the word, the score and the date from the core risk-state dataset (riskFact).
//   credit       four labels and two unstated windows in one run. One sentence from the core credit board (js/jarvis/helixStoryCore.js creditFact).
//   ranges       the Letter's "typical range" was a different forecast object from the terminal's. Now the vol forecast's median day range, hl_p50,
//                through the core vol-forecast dataset (rangeFacts), named "forecast median day range" with its date.
//   rates        a policy rate or a 2-year figure that is not the core rates-read's.
//   conviction   "a high-conviction edge" said of a market whose kept call is graded "untested lean" (the public book's grade per market, gradeFacts).
//   cause        a move said to have happened ON or AFTER an event, or any other causal verb (helixStoryCore storyLineClaims).
// Added 2026-12-23 ("finish the single analysis across desk and helix"):
//   strength     the strongest or weakest currency TODAY is the core board's named end (js/core/ccyStrength.js: named only past the window's noise floor), or nobody.
//   yields       the US 10-year yield and the 2s10s slope are the core rates-read's (data.us), as the 2-year already was.
//   gamma        dealer hedging said to damp, amplify or pin a price: tested null outside the S&P 500 (Evidence Book gamma-regime-trades, gamma-regime-trades-fx, gamma-real-iv;
//                gex-range-es is the S&P's own, and even there only "has coincided with quieter days").
//   internal     an analyst id or feed name printed to a reader (js/deskPlain.js plainNames), and an instruction to the reader (deskPlain.js blocked).
//
// coreFacts() gathers the day's facts from the core envelopes; factsPrompt() is the block a writer is given; contradictions() checks a text;
// correct() applies the deterministic corrections (the core's risk sentence, credit sentence, range figure, rate figure) and removes what cannot be
// corrected. The story build treats a contradiction as a refusal reason; the desk newsletter is corrected and still sent (it is never blocked).
// Pure: no fetch, no clock. Browser-safe (the broadcast's tone and ranges scenes import riskFact and rangeFacts). Tested in helixConsistency.test.mjs.
import { storyLineClaims, eventCause, maskHeadlines, maskPositioning, creditFact, quotesLine, CREDIT_TRIGGER, dayWords, GAMMA_EFFECT } from './helixStoryCore.js';
import { plainNames, blocked } from '../deskPlain.js';
import { FEED_LABEL } from '../feedLabels.js';
import { closedMarkets, boardClosed, sessionBefore } from '../marketCalendars.js';

export const CONSISTENCY_VERSION = 2;   // 2 (2026-12-23): currency strength, the US 10-year and the 2s10s slope, gamma effects, internal names, instructions; correctParts and correctHtml
const fin = Number.isFinite;
const num = v => (v == null || v === '' ? NaN : Number(v));
const sq = s => String(s ?? '').replace(/\s+/g, ' ').trim();
/** Sentences of a text (the Editor's splitter: a stop, a space, then a capital, a digit or a quote). */
export const sentencesOf = t => sq(t).split(/(?<=[.!?])\s+(?=[A-Z0-9"'‘“(£$€¥])/).map(s => s.trim()).filter(Boolean);
const dpOf = raw => (String(raw).split('.')[1] ?? '').length;
/** A written figure agrees with the core's when the core's rounds to it at the precision it was written with. */
export const agrees = (raw, core) => fin(core) && Math.abs(Math.abs(Number(raw)) - Math.abs(core)) <= 0.5 * 10 ** -dpOf(raw) + 1e-9;
const fmt = (v, dp) => Math.abs(v).toFixed(dp);

// ───────────────────────── the day's core facts ─────────────────────────
// The word is the core's own (its `direction`; the state-risk engine's `state` is the same word by construction: js/core/stateRisk.js). It is printed, never
// decided here: js/core/stateWords.test.mjs fails any file but the engine that writes a risk state word itself.
/**
 * The core's risk answer from the /api/core/risk-state envelope: { word, score, closes (the date of the newest close behind it), issued, stale, staleWhy, line }.
 * word is null when the core withholds its direction (a failed quality check): Helix then says no risk word at all. null when there is no envelope.
 */
export function riskFact(env) {
  const d = env?.data; if (!d || typeof d !== 'object' || env.ok === false) return null;
  const said = d.direction ?? d.state, word = typeof said === 'string' && /^[a-z][a-z-]{2,20}$/.test(said) ? said : null, score = fin(num(d.score)) ? num(d.score) : null;
  // the date of the closes behind it: the VIX close when held (a US cash close), else the newest driver's (00:00 UTC is the end of the day before)
  const ts = Object.values(d.components ?? {}).map(c => Date.parse(c?.asOf ?? '')).filter(fin), vx = Date.parse(d.components?.vixLevel?.asOf ?? '');
  const closes = fin(vx) ? new Date(vx - 60_000).toISOString().slice(0, 10) : ts.length ? new Date(Math.max(...ts) - 60_000).toISOString().slice(0, 10) : null;
  const sc = score == null ? '' : `, score ${score === 0 ? '0.00' : `${score > 0 ? 'plus' : 'minus'} ${Math.abs(score).toFixed(2)}`} on a scale of minus 2 to plus 2`;
  const when = closes ? ` (closes of ${dayWords(closes)})` : d.issue?.date ? ` (issued ${dayWords(d.issue.date)})` : '';
  const line = word ? `Core risk state: ${word}${sc}${when}.${env.stale ? ' That read is flagged stale.' : ''}` : null;
  const vl = num(d.components?.vixLevel?.level), vix = fin(vl) && vl > 0 && fin(vx) ? { level: vl, date: new Date(vx - 60_000).toISOString().slice(0, 10) } : null;      // the one VIX figure, with its close (2026-12-24)
  return { word, score, closes, vix, issued: d.issue?.date ?? null, stale: !!env.stale, staleWhy: env.staleWhy ?? null, alarm: d.alarm?.level ?? null, line };
}
const LEG = { equities: 'equities', havens: 'the haven currencies', commodityFx: 'the commodity currencies', gold: 'gold' };
/**
 * TODAY'S LIVE SESSION COLOUR, named as that and never given a risk word: the live tape's legs (js/marketLive.js: each in typical daily moves since the
 * open). "today so far equities are down 1.2 typical moves and gold is down 0.6". '' when no leg has moved half a typical move.
 */
export function liveColour(legs, { min = 0.5, max = 2 } = {}) {
  const xs = Object.entries(legs ?? {}).filter(([k, v]) => LEG[k] && fin(v) && Math.abs(v) >= min).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, max);
  if (!xs.length) return '';
  const one = ([k, v]) => `${LEG[k]} ${k === 'gold' ? 'is' : 'are'} ${v > 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(1)} typical moves`;
  return `today so far ${xs.map(one).join(' and ')}`;
}
/** The tone sentence every Helix output says: the core's word with its date, then (named) the live session colour when there is any. */
export function toneSentence(risk, legs = null) {
  const live = liveColour(legs), cap = s => s[0].toUpperCase() + s.slice(1);
  if (!risk?.line) return live ? `The core risk state is not available. ${cap(live)}, measured since the open.` : '';
  return live ? `${risk.line} ${cap(live)}, measured since the open.` : risk.line;
}

/**
 * The forecast's median day range per market from the /api/core/vol-forecast envelope: { date (the session it is for), stale, rows: { KEY: { p50, p75 } } }.
 * p50 is hl_p50, the fitted ladder's median high-to-low range in % of price: the object the terminal's cards, the daily read and the session tracker use.
 * A market with no hl_p50 is left out (never filled from another forecast).
 */
const CRYPTO_KEY = /^(?:BTC|ETH|SOL|XRP|LTC|BCH)/;
/* 2026-12-30 (owner: the size of day is the QLIKE per-line median, and since 22 Dec Helix says what the terminal says): ql = the QLIKE board ({ session, levels: { KEY: { hl_p50,
 * hl_p75 } } }). Where it is for the forecast's own session and holds the market, its median replaces the fitted ladder's, exactly as core range used does (js/core/rangeUsed.js),
 * so the Letter never prints one day size beside a share of another. No board, or another session's: the fitted median, as before. */
export function rangeFacts(env, ql = null) {
  const d = env?.data ?? null; if (!d?.instruments || env.ok === false) return null;
  const rows = {};
  for (const [k, v] of Object.entries(d.instruments)) if (fin(v?.hl_p50) && v.hl_p50 > 0) rows[k] = { p50: v.hl_p50, p75: fin(v.hl_p75) ? v.hl_p75 : null };
  const Q = ql?.session && ql.session === d.sessionDate ? ql.levels ?? {} : {};
  for (const k of Object.keys(rows)) { const q = Q[k.toUpperCase()]; if (fin(q?.hl_p50) && q.hl_p50 > 0) rows[k] = { p50: Math.round(q.hl_p50 * 100) / 100, p75: fin(q.hl_p75) ? Math.round(q.hl_p75 * 100) / 100 : null }; }
  // which line the forecast was made with, only when it was stamped (js/core/rangeLine.js; the switch is off since it was built): the markets left on the older one
  for (const k of Object.keys(closedMarkets(d.sessionDate))) delete rows[k];      // no session, no day range (2026-12-24: "the DAX 1.19 percent" on a day Frankfurt was shut)
  if (boardClosed(d.sessionDate)) for (const k of Object.keys(rows)) if (!CRYPTO_KEY.test(k)) delete rows[k];      // 25 December and 1 January: nothing but crypto has a day range
  const st = Object.entries(d.instruments).filter(([k, v]) => rows[k] && v.range_line), older = st.filter(([, v]) => v.range_line.id !== 'chosen').map(([k]) => k);
  return { date: d.sessionDate ?? null, stale: !!env.stale, rows, ...(st.length ? { line: { id: 'chosen', older } } : {}) };
}

const POLICY_RANGE = /target range/i;
/** Policy rates, 2-year yields and 2-year gaps to the dollar from the /api/core/rates-read envelope: { asOf, stale, ccys: { USD: { bank, policy, policyAsOf, band, y2, y2Date, gap, gapDate } } }. */
export function ratesFacts(env) {
  const C = env?.data?.ccys; if (!C || env.ok === false) return null;
  const ccys = {};
  for (const [k, c] of Object.entries(C)) {
    const o = { bank: c?.bank ?? null, policy: fin(c?.policy?.rate) ? c.policy.rate : null, policyAsOf: c?.policy?.asOf ?? null, band: POLICY_RANGE.test(c?.policy?.source ?? '') ? 0.125 : 0,
      y2: fin(c?.y2?.level) && !c.y2.stale ? c.y2.level : null, y2Date: c?.y2?.date ?? null, ...chgOf('y2', c?.y2), ...pricedOf(c?.pricing), gap: c?.gap?.ok !== false && fin(c?.gap?.bp) ? c.gap.bp : null, gapDate: c?.gap?.date ?? null, ...(c?.gap?.ok !== false ? chgOf('gap', c?.gap) : {}) };
    if (o.policy != null || o.y2 != null) ccys[k] = o;
  }
  const u = env.data.us ?? null, t = u?.y10?.stale ? null : u?.y10, s = u?.s2s10?.stale ? null : u?.s2s10;
  const us = { ...(fin(t?.level) ? { y10: t.level, y10Date: t.date, ...chgOf('y10', t) } : {}), ...(fin(s?.bp) ? { slope: s.bp, slopeDate: s.date, ...chgOf('slope', s), slopePct: s.pct ?? null, slopeN: s.n ?? null } : {}) };
  return { asOf: env.asOf ?? null, stale: !!env.stale, ccys, ...(Object.keys(us).length ? { us } : {}) };
}
// the change over 1, 5 and 20 observations (basis points) as extra fields: { y2C1, y2C5, y2C20 }; absent when the core holds none
const chgOf = (k, x) => ({ ...(fin(x?.chg?.d1?.bp) ? { [`${k}C1`]: x.chg.d1.bp } : {}), ...(fin(x?.chg?.d5?.bp) ? { [`${k}C5`]: x.chg.d5.bp } : {}), ...(fin(x?.chg?.d20?.bp) ? { [`${k}C20`]: x.chg.d20.bp } : {}) });
const pricedOf = p => (p?.status === 'priced' && (fin(p.nextBp) || fin(p.m12Bp)) ? { priced: { next: p.nextMeeting ?? null, nextBp: p.nextBp ?? null, m12Bp: p.m12Bp ?? null, m12Date: p.m12Date ?? null, asOf: String(p.asOf ?? '').slice(0, 10) || null } } : {});
const moved = v => (!fin(v) ? '' : Math.abs(v) < 0.05 ? 'unchanged' : `${v > 0 ? 'up' : 'down'} ${Math.abs(Math.round(v * 10) / 10)} basis points`);
/** The US yields as one core sentence: the 2-year, the 10-year and the 2s10s slope, each with its date and its change over 20 sessions. '' when the core holds none. */
export function yieldsLine(rates) {
  const U = rates?.ccys?.USD, u = rates?.us, t = [];
  if (U?.y2 != null) t.push(`the US 2-year yield is ${U.y2} percent on ${dayWords(U.y2Date)}${fin(U.y2C20) ? `, ${moved(U.y2C20)} over 20 sessions` : ''}`);
  if (fin(u?.y10)) t.push(`the 10-year is ${u.y10} percent on ${dayWords(u.y10Date)}${fin(u.y10C20) ? `, ${moved(u.y10C20)} over 20 sessions` : ''}`);
  if (fin(u?.slope)) t.push(`the 2-year to 10-year slope is ${u.slope} basis points on ${dayWords(u.slopeDate)}${fin(u.slopePct) ? `, the ${ord(u.slopePct)} percentile of the last ${u.slopeN} sessions` : ''}`);
  return t.length ? `${t.join('; ').replace(/^./, c => c.toUpperCase())}.` : '';
}
const ord = n => { const v = Math.round(n), m = v % 100; return `${v}${[11, 12, 13].includes(m) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[v % 10] ?? 'th'}`; };
const CCY_THE = { USD: 'the US dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CHF: 'the Swiss franc', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar' };
const UK_HM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });      // one formatter at load
/**
 * Currency strength from the /api/core/ccy-strength envelope: the TODAY window (since 00:00 London, the core's headline window). leader and laggard are the core's own
 * named ends: null when the gap to the next currency is inside the window's noise floor, and then nobody is named ("no clear leader").
 * { at (HH:MM London), stale, leader, laggard, rows: [{ ccy, score, pct }] strongest first, line }. null when the window is not available.
 */
export function strengthFact(env) {
  const w = env?.ok ? env.data?.windows?.today : null; if (!w?.available) return null;
  const rows = Object.entries(env.data.ccys ?? {}).map(([ccy, c]) => ({ ccy, score: c?.today?.score, pct: c?.today?.pct ?? null })).filter(x => fin(x.score)).sort((a, b) => b.score - a.score);
  if (rows.length < 4) return null;
  const leader = w.lead?.leader ?? null, laggard = w.lead?.laggard ?? null, to = Date.parse(w.to ?? ''), at = fin(to) ? UK_HM.format(new Date(to)) : null;
  const ends = leader && laggard ? `the strongest is ${CCY_THE[leader] ?? leader} and the weakest ${CCY_THE[laggard] ?? laggard}` : leader ? `the strongest is ${CCY_THE[leader] ?? leader}, with no clear weakest` : laggard ? `no clear leader, and the weakest is ${CCY_THE[laggard] ?? laggard}` : 'no clear leader and no clear weakest: the gaps at both ends are inside ordinary noise';
  return { at, stale: !!env.stale, leader, laggard, rows, line: `Currency strength since midnight London${at ? ` (at ${at})` : ''}: ${ends}.` };
}

/** The evidence grade per market from the public book (js/deskPublic.js): { asOf, available, anyValidated, grades: { MARKET: 'V' | 'U' | '-' } }. The call itself is left out: published text never states it. */
export function gradeFacts(book) {
  const I = book?.instruments; if (!I || typeof I !== 'object') return null;
  const grades = {};
  for (const [k, c] of Object.entries(I)) if (['V', 'U', '-'].includes(c?.tag)) grades[k] = c.tag;
  if (!Object.keys(grades).length) return null;
  return { asOf: book.call?.asOf ?? null, available: book.call?.available !== false, anyValidated: Object.values(grades).includes('V'), grades };
}
/** The same from a /api/core/bias-call envelope (for a text written when no public book is held). */
export function gradeFactsFromCalls(env) {
  const calls = env?.data?.calls; if (!calls || env.ok === false) return null;
  return gradeFacts({ instruments: Object.fromEntries(Object.entries(calls).map(([k, r]) => [k, { tag: r?.evidence?.tag }])), call: { asOf: env.asOf ?? null, available: true } });
}

/**
 * The day's core facts. Each input is the core's own answer (an envelope, the credit board, the public book); a missing one leaves its fact null and its
 * check is then skipped. Returns { v, date, risk, credit, ranges, rates, grades, strength?, size?, nqRates?, jobs? }.
 */
export function coreFacts({ date = null, risk = null, credit = null, vf = null, rates = null, ccy = null, book = null, biasCall = null, size = null, nqRates = null, jobs = null, oi = null, dailyRead = null, qlike = null, why = null, now = null } = {}) {
  const wy = whyFacts(why);
  const ivrv = ivrvFacts(dailyRead);
  const flips = flipFacts(oi);
  const sz = size?.ok && size.data?.line ? { line: `${size.data.line}. ${size.data.words}`, on: size.data.on, n: size.data.n, stale: !!size.stale } : null;
  const st = strengthFact(ccy);
  const nq = nqRates?.ok && !nqRates.stale && nqRates.data?.line ? { line: `${nqRates.data.line}.`, sharePct: nqRates.data.sharePct, date: nqRates.data.date } : null, jb = jobsFacts(jobs, now);
  const shut = boardClosed(date), closed = shut ? {} : closedMarkets(date), last = shut ? WDAYS[new Date(`${sessionBefore(date)}T12:00:00Z`).getUTCDay()] : null;
  return { v: CONSISTENCY_VERSION, date, ...(Object.keys(closed).length ? { closed } : {}), ...(shut ? { boardClosed: { ...shut, lastDay: last[0].toUpperCase() + last.slice(1) } } : {}), risk: riskFact(risk), credit: creditFact(credit), ranges: rangeFacts(vf, qlike), rates: ratesFacts(rates), grades: gradeFacts(book) ?? gradeFactsFromCalls(biasCall),
    ...(st && !shut ? { strength: st } : {}), ...(wy && !shut ? { why: wy } : {}), ...(flips ? { flips } : {}), ...(ivrv ? { ivrv } : {}), ...(sz ? { size: sz } : {}), ...(nq ? { nqRates: nq } : {}), ...(jb.length ? { jobs: jb } : {}) };
}
/**
 * Why each currency is where it is, from the /api/core/ccy-why envelope (js/core/ccyWhy.js): the sentence the Desk Terminal prints for it. { at (HH:MM London), rows: { USD: sentence } };
 * null when it is old or not held. Owner 2026-12-31: the reason is worked out once and said the same everywhere.
 */
export function whyFacts(env) {
  if (!env?.ok || env.stale) return null; const rows = Object.fromEntries(Object.entries(env.data?.rows ?? {}).filter(([, r]) => r?.text).map(([c, r]) => [c, r.text])), at = Date.parse(env.data?.at ?? '');
  return Object.keys(rows).length ? { at: fin(at) ? UK_HM.format(new Date(at)) : null, rows } : null;
}
const FLIP_PAIR = { NQ: 'NAS100_USD', SPX500: 'SPX500_USD', US2000: 'US2000_USD', US30: 'US30_USD', GOLD: 'XAU/USD', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY', AUDUSD: 'AUD/USD', USDCAD: 'USD/CAD', USDCHF: 'USD/CHF' };
/** The price where each market's one gamma read switches side (/api/core/oi, js/gammaState.js): { NQ: 27381, ... }; null when none is held. */
export function flipFacts(env) {
  const M = env?.ok === false ? null : env?.data?.markets, out = {}; if (!M) return null;
  for (const [k, p] of Object.entries(FLIP_PAIR)) if (fin(M[p]?.gamma?.switchPrice)) out[k] = M[p].gamma.switchPrice;
  return Object.keys(out).length ? out : null;
}
/**
 * What options charge against what the market has done, one figure per market (/api/daily-read: implied vol over the last 20 daily closes' realised vol):
 * { asOf, rows: { USDJPY: { ratio: 1.606, iv, rv, rich } } }; null when none is held.
 */
export function ivrvFacts(d) {
  const day = Object.keys(d?.days ?? {}).sort().at(-1), rows = {};
  for (const r of d?.days?.[day]?.setup?.rows ?? []) if (r?.sym && fin(r.ivrv) && r.ivrv > 0 && fin(r.iv)) rows[r.sym] = { ratio: r.ivrv, iv: r.iv, rv: r.iv / r.ivrv, rich: !!r.rich, source: r.ivSource ?? null };
  return Object.keys(rows).length ? { asOf: day, rows } : null;
}
const ivrvLine = V => `Implied volatility against realised (the last 20 daily closes): ${Object.entries(V.rows).map(([k, x]) => `${k} ${x.ratio.toFixed(2)} times${x.rich ? ' (rich)' : ''}`).join(', ')}.`;
export const JOBS_DAYS = 3;
/** The employment reports that printed in the last three days, from /api/jobs-read ({ countries: { US: [{ at, text, score, word, ccy }] } }): [{ ccy, date, line }], newest first. [] without a clock. */
export function jobsFacts(payload, now = null) {
  if (!payload?.countries || !fin(now)) return [];
  return Object.values(payload.countries).map(l => l?.[0]).filter(r => r?.text && now - Date.parse(r.at) >= 0 && now - Date.parse(r.at) <= JOBS_DAYS * 864e5)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(r => ({ ccy: r.ccy ?? r.country, date: String(r.at).slice(0, 10), score: r.score, line: `${sq(r.text)} Printed ${dayWords(r.at)}.` }));
}

// what is priced, said: "; priced: plus 22 basis points at the 2027-01-27 meeting, plus 57.1 basis points by 2027-11-17 (futures as of 2026-12-21)". '' when none
const sgnBp = v => `${v > 0 ? 'plus ' : v < 0 ? 'minus ' : ''}${Math.abs(v)} basis points`;
const pricedWords = c => (c.priced ? `; priced: ${[fin(c.priced.nextBp) && c.priced.next ? `${sgnBp(c.priced.nextBp)} at the ${c.priced.next} meeting` : '', fin(c.priced.m12Bp) && c.priced.m12Date ? `${sgnBp(c.priced.m12Bp)} by ${c.priced.m12Date}` : ''].filter(Boolean).join(', ')}${c.priced.asOf ? ` (futures as of ${c.priced.asOf})` : ''}` : '');
/** The VIX as the core risk state holds it, with its close. '' when it holds none. */
export const vixFactLine = facts => (facts?.risk?.vix ? `The VIX closed at ${facts.risk.vix.level} on ${dayWords(facts.risk.vix.date)}.` : '');
const closedLines = facts => (facts?.boardClosed ? [facts.boardClosed.line] : [...new Set(Object.values(facts?.closed ?? {}).map(c => c.line))]);
const GRADE_WORD = { V: 'validated rule', U: 'untested lean', '-': 'no view' };
/** The facts as plain lines (for a fact base whose numbers a writer may quote): the risk sentence, the credit sentence, the range sentence, a rates line per currency. */
export function factLines(facts) {
  if (!facts) return [];
  const R = Object.entries(facts.rates?.ccys ?? {}).map(([k, c]) => `${k}: policy rate ${c.policy ?? 'n/a'} percent${c.policyAsOf ? ` as of ${c.policyAsOf}` : ''}${c.y2 != null ? `; 2-year yield ${c.y2} percent on ${c.y2Date}` : ''}${c.gap != null ? `; 2-year gap to the dollar ${c.gap} basis points on ${c.gapDate}` : ''}${pricedWords(c)}.`);
  return [facts.risk?.line, vixFactLine(facts), ...closedLines(facts), facts.credit?.line, rangeLine(facts.ranges), ...R, ...(facts.rates?.us ? [yieldsLine(facts.rates)] : []), facts.strength?.line, ...Object.values(facts.why?.rows ?? {}), facts.size?.line, facts.nqRates?.line, ...(facts.jobs ?? []).map(j => j.line)].filter(Boolean);
}
/** Markets a writer is most likely to name, for the range line in a prompt. */
export const PROMPT_RANGE_KEYS = ['NQ', 'SPX500', 'GOLD', 'EURUSD', 'USDJPY', 'GBPUSD', 'BRENT', 'WTI', 'BTCUSD', 'DE30'];
/** The range sentence for a set of markets: "Forecast median day range (the vol forecast for 22 December), high to low: NQ 2.79 percent, ...". '' when none. */
export function rangeLine(ranges, keys = PROMPT_RANGE_KEYS, name = k => k) {
  const xs = keys.filter(k => ranges?.rows?.[k]).map(k => `${name(k)} ${ranges.rows[k].p50} percent`);
  const old = ranges?.line ? keys.filter(k => ranges.rows[k] && ranges.line.older.includes(k)).map(k => name(k)) : [];
  return xs.length ? `Forecast median day range${ranges.date ? ` (the vol forecast for ${dayWords(ranges.date)}${ranges.line ? ', chosen line' : ''})` : ''}, high to low: ${xs.join(', ')}.${old.length ? ` (${old.join(', ')}: older export line.)` : ''}` : '';
}
/**
 * The block a writer (the story, the Letter's Editor, the desk newsletter) is given. The words and figures here are the core's: the writer quotes them or
 * leaves the topic out. published: true leaves the call out (published text never states it) and gives only the grade.
 */
export function factsPrompt(facts, { published = true } = {}) {
  if (!facts) return '';
  const L = [];
  if (facts.risk?.line) L.push(`- Risk: the only risk word you may use is the core's. Say it as: "${facts.risk.line}" Never call the market risk-on or risk-off unless that sentence does. Today's session colour, if you want it, is said separately and named as today so far ("today so far equities are down 1.2 typical moves"), never as a risk word.`);
  else if (facts.risk) L.push('- Risk: the core withholds its risk state this morning. Do not call the market risk-on, risk-off or neutral.');
  if (facts.risk?.vix) L.push(`- VIX: "${vixFactLine(facts)}" No other VIX level for the latest close, and always with its date.`);
  if (facts.boardClosed) L.push(`- MARKETS ARE CLOSED TODAY: ${facts.boardClosed.line} There is no session to describe: give no market a move, range, opening or forecast for today, this morning or so far. Every price and move is ${facts.boardClosed.lastDay}'s and is said as ${facts.boardClosed.lastDay}'s ("gold closed ${facts.boardClosed.lastDay} up 0.4 percent"). Say near the start that it is ${facts.boardClosed.name} and the markets are shut. A scheduled economic release may still be named. Never write that EVERY figure is ${facts.boardClosed.lastDay}'s: prices are, but a dollar index, a credit spread, a funding rate or a positioning report keeps its own date.`);
  else for (const l of closedLines(facts)) L.push(`- Closed today: ${l} Give that market no range, move or opening for today.`);
  if (facts.credit?.line) L.push(`- Credit: either do not mention credit, or include this sentence word for word and add no description of your own (no "tight", "wide", "widening", "improving"): "${facts.credit.line}"`);
  const rl = rangeLine(facts.ranges); if (rl) L.push(`- Ranges: a day's expected high-to-low range is the forecast median day range, with its date, and no other figure. ${rl}`);
  const R = Object.entries(facts.rates?.ccys ?? {});
  if (R.length) L.push(`- Rates (core rates-read${facts.rates.stale ? ', flagged stale' : ''}): ${R.map(([k, c]) => `${k}${c.policy != null ? ` policy rate ${c.policy}%${c.policyAsOf ? ` (${c.policyAsOf})` : ''}` : ''}${c.y2 != null ? `, 2-year ${c.y2}%${c.y2Date ? ` (${c.y2Date})` : ''}` : ''}${c.gap != null ? `, 2-year gap to USD ${c.gap} bp${c.gapDate ? ` (${c.gapDate})` : ''}` : ''}${pricedWords(c).replace(/^;/, ',')}`).join('; ')}. A policy rate, a 2-year yield, a 2-year gap or what is priced is said as written here, with its date, or left out.`);
  if (facts.rates?.us) L.push(`- US yields and the curve (no other figure for these): ${yieldsLine(facts.rates)} The percentile is of the window named and no longer one.`);
  if (facts.strength?.line) L.push(`- Currency strength today: "${facts.strength.line}" Name a strongest or a weakest currency for today only as this does; where it names none, say there is no clear leader or leave it out.`);
  if (facts.why) L.push(`- Why each currency is where it is today${facts.why.at ? ` (at ${facts.why.at} London)` : ''}, as the site says it: ${Object.values(facts.why.rows).map(t => `"${t}"`).join(' ')} If you give a reason for a currency's move today, give this one, in these words or shorter. Where it says there is no clear reason or trigger, say that. Never swap in another reason, turn a background pull into today's cause, or drop what stands against the move.`);
  if (L.length) L.push('- Dealer gamma: say where positions sit, never what hedging does to price (damps, amplifies, pins, holds): tested, and it is null outside the S&P 500; on the S&P 500 the honest form is that long gamma has coincided with quieter days.');
  if (facts.ivrv) L.push(`- Options against movement: "${ivrvLine(facts.ivrv)}" No other figure is "times realised": a ratio to the day's forecast is another quantity and is left out.`);
  if (facts.flips) L.push(`- Gamma flips (where the modelled sign changes; no other figure): ${Object.entries(facts.flips).map(([k, v]) => `${k} ${v >= 1000 ? Math.round(v).toLocaleString('en-GB') : v >= 100 ? v.toFixed(2) : v.toFixed(4)}`).join(', ')}.`);
  if (facts.size?.line) L.push(`- Bigger-day signals (tested, size only, never which way): "${facts.size.line}"${facts.size.stale ? ' The closes are old: say so or leave it out.' : ''} Say how many are on, with the date of the closes, or leave the topic out; none on is not a forecast of a quiet day.`);
  if (facts.nqRates?.line) L.push(`- Rates and the Nasdaq (context, never tested as a signal; the Nasdaq only, no other index): "${facts.nqRates.line}" Do not explain a Nasdaq move by rates against this line.`);
  for (const j of facts.jobs ?? []) L.push(`- Jobs report, ${j.ccy} (printed ${j.date}): "${j.line}" The score runs from -1, weaker than forecast, to +1, stronger: it describes the report as a whole, not what markets do next. If the report is mentioned, say it as this read does, mixed parts included.`);
  if (L.length) L.push('- Timing is not a cause: never write that a market moved "on" or "after" an event, or that an event pushed, lifted or weighed on it. Say what moved, and what printed in the same window ("oil rose; the tanker headline printed at 10:35, in the same window").');
  const G = Object.entries(facts.grades?.grades ?? {});
  if (G.length) {
    const by = t => G.filter(([, g]) => g === t).map(([k]) => k);
    L.push(`- Evidence grade per market (the site's one bias system${facts.grades.asOf ? `, as of ${String(facts.grades.asOf).slice(0, 10)}` : ''}): validated rule: ${by('V').join(', ') || 'none'}; untested lean: ${by('U').join(', ') || 'none'}; no view: every other market. ${published ? 'Never state the call itself. ' : ''}Never attach conviction or edge words ("high-conviction", "strong conviction", "a clear edge", "a proven signal", "high confidence") to a market that is not graded validated rule.`);
  }
  return L.length ? `CORE FACTS (the site's own numbers and words; quote them, never restate them in your own figures or labels):\n${L.join('\n')}` : '';
}

// ───────────────────────── naming: markets, currencies, banks ─────────────────────────
const CCY_RX = [['AUD', /\b(?:australian dollars?|aussie|AUD)\b/gi], ['NZD', /\b(?:new zealand dollars?|kiwi|NZD)\b/gi], ['CAD', /\b(?:canadian dollars?|loonie|CAD)\b/gi],
  ['CHF', /\b(?:swiss francs?|francs?|swissie|CHF)\b/gi], ['JPY', /\b(?:yen|JPY)\b/gi], ['GBP', /\b(?:sterling|pounds?|GBP)\b/gi], ['EUR', /\b(?:euros?|EUR)\b/gi], ['USD', /\b(?:US dollars?|dollars?|greenback|USD)\b/gi]];
const MARKET_RX = { NQ: /\b(?:nasdaq|NQ|NAS100)\b/i, SPX500: /\b(?:S&P(?: 500)?|S and P(?: 500)?|SPX(?:500)?)\b|\bS&P\b/i, US30: /\b(?:the dow|dow jones|US30)\b/i, US2000: /\b(?:russell|US2000)\b/i, DE30: /\b(?:DAX|DE30)\b/i, UK100: /\b(?:FTSE|UK100)\b/i,
  GOLD: /\b(?:gold|XAU(?:USD)?)\b/i, SILVER: /\bsilver\b/i, PLATINUM: /\bplatinum\b/i, COPPER: /\bcopper\b/i, PALLADIUM: /\bpalladium\b/i, WTI: /\b(?:WTI|crude|oil)\b/i, BRENT: /\b(?:brent|crude|oil)\b/i,
  NATGAS: /\bnatural gas\b/i, BTCUSD: /\b(?:bitcoin|BTC)\b/i };
const G10 = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD', 'NOK', 'SEK'];
const INDEX_WORD = /\b(?:equit(?:y|ies)|stocks?|ind(?:ex|ices|exes))\b/i, INDEX_KEYS = ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100'];
/** The currencies a sentence names (longer names first, so "Australian dollar" is not also the US dollar). */
export function currenciesIn(s) {
  let t = String(s ?? ''); const out = [];
  for (const [c, re] of CCY_RX) { re.lastIndex = 0; if (re.test(t)) { out.push(c); re.lastIndex = 0; t = t.replace(re, m => ' '.repeat(m.length)); } }
  return out;
}
/** The book markets a sentence names: by name, by pair code, by a currency (every pair holding it) or by "equities" (the indices). keys = the book's markets. */
export function marketsIn(s, keys) {
  const t = String(s ?? ''), K = new Set(keys ?? []), out = new Set();
  for (const [k, re] of Object.entries(MARKET_RX)) if (K.has(k) && re.test(t)) out.add(k);
  for (const m of t.matchAll(/\b([A-Z]{3})\s?\/?\s?([A-Z]{3})\b/g)) if (G10.includes(m[1]) && G10.includes(m[2]) && K.has(m[1] + m[2])) out.add(m[1] + m[2]);
  for (const c of currenciesIn(t)) for (const k of K) if (/^[A-Z]{6}$/.test(k) && (k.startsWith(c) || k.endsWith(c)) && G10.includes(k.slice(0, 3)) && G10.includes(k.slice(3))) out.add(k);
  if (INDEX_WORD.test(t)) for (const k of INDEX_KEYS) if (K.has(k)) out.add(k);
  return [...out];
}
const BANK_RX = [['USD', /\b(?:the Fed|Fed(?:eral Reserve)?(?:'s)?|FOMC|fed funds)\b/], ['EUR', /\b(?:ECB|European Central Bank)\b/], ['GBP', /\b(?:BoE|Bank of England|MPC)\b/], ['JPY', /\b(?:BoJ|BOJ|Bank of Japan)\b/],
  ['CHF', /\b(?:SNB|Swiss National Bank)\b/], ['CAD', /\b(?:BoC|Bank of Canada)\b/], ['AUD', /\b(?:RBA|Reserve Bank of Australia)\b/], ['NZD', /\b(?:RBNZ|Reserve Bank of New Zealand)\b/]];
const Y2_RX = [['USD', /\b(?:US|U\.S\.|American|Treasury|Treasuries|dollar|USD)\b/], ['EUR', /\b(?:German|Germany|Bund|Schatz|euro(?:-area| area|zone)?|EUR)\b/i], ['GBP', /\b(?:UK|British|gilts?|sterling|GBP)\b/], ['JPY', /\b(?:Japan(?:ese)?|JGB|yen|JPY)\b/],
  ['CHF', /\b(?:Swiss|CHF)\b/], ['CAD', /\b(?:Canad(?:a|ian)|CAD)\b/], ['AUD', /\b(?:Australia(?:n)?|AUD)\b/], ['NZD', /\b(?:New Zealand|NZD)\b/]];
/** The last name of `list` found in `s` before index `at` (the nearest subject), or null. */
const nearest = (list, s, at) => { let best = null, pos = -1; for (const [c, re] of list) { const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`); for (const m of s.slice(0, at).matchAll(g)) if (m.index > pos) { pos = m.index; best = c; } } return best; };

// ───────────────────────── the checks, one sentence at a time ─────────────────────────
const RISK_RX = /\brisk[-_ ]?(on|off)\b/gi;
// not a statement of the market's state: the other side's case, a factor, a kind of currency, a scenario
const RISK_NOUN = /^[-\s]*(?:factor|case|facts|side|argument|counter\w*|camp|scenario|bets?|bucket|basket|exposure|trades?|currenc\w+|assets?|legs?|share|flags?|barometers?|days?|episodes?|ranking|advocates?|voice|(?:is |at |of )?[-+−]?\d)/i;
const RISK_NEG = /\b(?:not|no|never|neither|nor|without|rather than|instead of|isn't|is not|wasn't|nothing)\s+(?:\w+\s+){0,3}$/i;
// the two sides set against each other ("a risk-on against risk-off debate", "one for risk-on and one for risk-off"): a contrast, not a state
const RISK_BOTH = /\brisk[-_ ]on\b.{0,30}\b(?:against|or|and|versus|vs\.?|to|nor)\b.{0,30}\brisk[-_ ]off\b|\brisk[-_ ]off\b.{0,30}\b(?:against|or|and|versus|vs\.?|to|nor)\b.{0,30}\brisk[-_ ]on\b/i;
const RISK_IF = /\b(?:would|if|could|were to|removes?|until|unless|flips?)\b/i;
// the desk's own ruling, printed as commentary beside the core's word, and what a risk-off market is like in general, are not statements of today's state
const RISK_OWN = /\bdesk's own ruling, (?:as )?commentary\b/i, RISK_GENERAL = /\bin\s+(?:a\s+)?risk[-_ ]o(?:n|ff)\s+(?:the|markets?|conditions?|phases?|times?|regimes?|mode)\b/i;
function riskIssues(s, facts) {
  if (!facts.risk || quotesLine(s, facts.risk.line) || RISK_BOTH.test(s) || RISK_OWN.test(s) || RISK_GENERAL.test(s)) return [];
  const out = [];
  for (const m of s.matchAll(RISK_RX)) {
    const word = `risk-${m[1].toLowerCase()}`;
    if (word === facts.risk.word) continue;
    if (RISK_NOUN.test(s.slice(m.index + m[0].length)) || RISK_NEG.test(s.slice(0, m.index))) continue;
    if (RISK_IF.test(s) && /^\s+(?:turn|shift|swing|signal|break|move|day|reaction)\b/i.test(s.slice(m.index + m[0].length))) continue;      // "a risk-off turn would change the read": a condition, not the state
    out.push({ kind: 'risk-word', found: word, core: facts.risk.word ?? 'withheld', fix: 'risk-line' }); break;
  }
  return out;
}
const CREDIT_LABEL = /\b(?:tight(?:er|ening|ened)?|wide(?:r|ning|ned)?|widening|narrow(?:er|ing|ed)?|improv(?:ing|ed|es)|calm|stress(?:ed)?|elevated|compressed|blow(?:n|ing)? out|easing|eased|percentile|\d+(?:\.\d+)?\s*(?:bp|basis points?))\b/i;
/**
 * SPOKEN DIALOGUE (looseCredit): two presenters talking cannot read the core sentence out word for word, so a rewording is allowed when every figure in it is the core's
 * (level, percentile, change, its 20 sessions, the stress line) and no word says the opposite of the core (a spread "wider" when it narrowed; "tight" above its median).
 */
function creditAgrees(s0, c) {
  // only the clause about credit is judged ("credit spreads -6bp, the VIX -9.6"), and a sentence that explains what credit does, with no figure, states nothing about today
  const s = s0.split(/[,;]| and /).filter(x => CREDIT_TRIGGER.test(x)).join(' ; ') || s0;
  if (!/\d/.test(s) && /\b(?:how|usually|when|measures?|what)\b/i.test(s0)) return true;
  const own = [c.oas, c.oas / 100, c.pct, Math.abs(c.chg), 20, c.stressBp, 1], ns = [...s.replace(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}:\d{2}\b|\b\d+[- ](?:year|month)\b/gi, ' ').matchAll(/\d+(?:\.\d+)?/g)].map(m => m[0]);
  // the macro chain's link ("high-yield credit spreads up 5 basis points over the week") is a change over its own stated window, another quantity than the 20-session one
  if (/\b(?:over the (?:last |past )?(?:week|session|day)|since the last close)\b/i.test(s) && !/\bpercentile\b/i.test(s)) return true;
  if (ns.some(n => !own.some(v => agrees(n, v)))) return false;
  if (/\b(?:wider(?! than)|widen(?:ed|ing|s)?|blow(?:n|ing)? out)\b/i.test(s) && c.chg < 0) return false;
  if (/\b(?:tighter|tighten(?:ed|ing|s)?|narrow(?:er|ed|ing|s)?|improv\w+|eas(?:ed|ing|es))\b/i.test(s) && c.chg > 0) return false;
  if (/\b(?:tight|calm)\b/i.test(s) && c.pct > 50) return false;
  return !(/\bstress(?:ed)?\b/i.test(s) && !/\bstress line\b|\bnot\b|\bbelow\b|\bshort of\b/i.test(s) && c.oas < c.stressBp);
}
function creditIssues(s, facts, st) {
  if (!facts.credit || !CREDIT_TRIGGER.test(s) || quotesLine(s, facts.credit.line)) return [];
  if (st.looseCredit && creditAgrees(s, facts.credit)) return [];
  if (/\b(?:stress|warning) flags?\b/i.test(s) && !/\b(?:bp|basis points?|percentile)\b/i.test(s)) return [];      // the core's own alarm flags, read out by name ("credit widening fast")
  // once the line is in the text, another sentence may refer to credit ("that spread"), but not describe or measure it again
  if (st.creditQuoted && !CREDIT_LABEL.test(s)) return [];
  return [{ kind: 'credit', found: 'credit described without the core line', core: facts.credit.line, fix: 'credit-line' }];
}

const RANGE_ALIAS = { NQ: 'nasdaq(?: 100)?|NQ', SPX500: 'S&P(?: 500)?|S and P(?: 500)?|SPX500', GOLD: 'gold', EURUSD: 'the euro against the dollar|euro[- ]dollar|EUR/?USD', USDJPY: 'the dollar against the yen|dollar[- ]yen|USD/?JPY',
  GBPUSD: '(?:the pound|sterling) against the dollar|sterling[- ]dollar|GBP/?USD|cable', BRENT: 'brent(?: crude)?', WTI: 'W ?T ?I(?: crude)?|US crude', BTCUSD: 'bitcoin', DE30: '(?:the )?DAX',
  USDCAD: 'USD/?CAD|dollar[- ]canada', AUDUSD: 'AUD/?USD|aussie[- ]dollar', USDCHF: 'USD/?CHF|dollar[- ]swiss', NZDUSD: 'NZD/?USD|kiwi[- ]dollar', UK100: 'FTSE(?: 100)?', US30: 'the dow', SILVER: 'silver' };
const FORECAST_CUE = /\b(?:typical|forecast|expected|usual|median|vol model|range model|range forecast)\b/i, RANGE_WORD = /\b(?:range|ranges|span|high[- ]to[- ]low)\b/i;
// a range that HAPPENED (the Range Book's "2.14%, 1.04 times its median") is not the forecast: skipped unless the sentence also names the forecast
const REALISED_CUE = /\b(?:yesterday(?:'s)?|travelled|traded|so far|last (?:session|week|night)|realised|this week|times its)\b/i, STRONG_CUE = /\b(?:typical|forecast|expected|usual|vol model|range model)\b/i;
// the plain-words way of saying the same figure (2026-12-31: "a normal day for gold is about 9.9 percent" passed unchecked). Only where the sentence equates the two; "more than a normal day" is a move
const NORMAL_DAY = /\bnormal (?:daily range|day['\u2019]s range|day (?:for|in|on)\b[^.;\d]{0,40}\b(?:is|covers|runs|means|spans))\b/i;
const PCT = '(\\d+(?:\\.\\d+)?)\\s*(?:%|percent)';
// a list of moves sized in normal days ("Bitcoin +6.8% (1.4x a normal day)") is the record of a day, even when it explains the unit as the forecast median
const MOVES_LIST = /(?:×|\bx\b|\btimes)\s*(?:a|its|the)?\s*(?:normal|usual|typical|ordinary) day|\bfull day:/i;
function rangeIssues(s, facts) {
  // a week's or a month's usual range is another quantity ("a typical week on the Nasdaq is 5.1 percent high to low")
  const R = facts.ranges?.rows; if (!R || MOVES_LIST.test(s) || (/\b(?:weeks?|weekly|months?|monthly)\b/i.test(s) && !/\b(?:day range|median day|daily|today)\b/i.test(s)) || (!NORMAL_DAY.test(s) && (!RANGE_WORD.test(s) || !FORECAST_CUE.test(s))) || (REALISED_CUE.test(s) && !STRONG_CUE.test(s))) return [];
  const out = [], big = /\b(?:one day in four|1 in 4|big[- ]day|75th|a quarter of days)\b/i.test(s);
  // which way round the sentence is written: "Nasdaq about 2.9%, gold about 2.9%" or "2.9% for the Nasdaq, 2.2% for the S&P" (two or more of the second form)
  const numberFirst = Object.values(RANGE_ALIAS).filter(a => new RegExp(`${PCT}\\s+(?:on|for)\\s+(?:the\\s+)?(?:${a})\\b`, 'i').test(s)).length >= 2;
  for (const [k, alias] of Object.entries(RANGE_ALIAS)) {
    const row = R[k]; if (!row) continue;
    // "<market> about 2.9%" (the forecast figure follows the name), and "runs past 3.6% on <market>" (the one-day-in-four figure precedes it)
    const after = new RegExp(`\\b(?:${alias})\\b(?:'s)?[^.;%\\d]{0,40}?${PCT}(?!\\s+of\\b)`, 'i').exec(s), before = new RegExp(`${PCT}\\s+(?:on|for)\\s+(?:the\\s+)?(?:${alias})\\b`, 'i').exec(s);
    for (const [m, isBefore] of (numberFirst ? [[before, true]] : [[after, false], ...(big ? [[before, true]] : [])])) {
      if (!m) continue;
      const upTo = m[0].slice(0, m[0].lastIndexOf(m[1]));
      if (/[+−▲▼-]\s*$/.test(upTo) || (!isBefore && /\b(?:fell|falls?|rose|rises?|gain(?:ed|s)?|lost|dropp?(?:ed|s)?|climb(?:ed|s)?|slid|slides?|jump(?:ed|s)?|moved|up|down|higher|lower)\b/i.test(upTo))) continue;      // a signed figure, or one after a move verb, is a move, not a range
      const raw = m[1], want = isBefore && big && !numberFirst ? row.p75 : row.p50, alt = big ? row.p75 : null;
      if (!fin(want) || agrees(raw, want) || (alt != null && agrees(raw, alt))) continue;
      out.push({ kind: 'range', market: k, found: `${raw}%`, core: `${want}% (forecast median day range${isBefore && big ? ', one day in four' : ''}${facts.ranges.date ? `, forecast for ${facts.ranges.date}` : ''})`, fix: 'number', raw, to: fmt(want, Math.max(1, dpOf(raw))), at: m.index + m[0].lastIndexOf(raw) });
    }
  }
  return out;
}

// a figure given with its own, different date ("the 2-year was 4.81% on 18 December") is a dated record, not a contradiction of the newer one the core holds
const DATED = /\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b|\b\d{4}-(\d{2})-(\d{2})\b/gi, MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** true when every calendar date in the sentence is more than `days` before the core's own date ("the BoC raised to 2.5% on 28 Oct"): an older decision, said with its date. */
function olderDate(s, coreDate, days = 10) {
  const c = Date.parse(`${String(coreDate ?? '').slice(0, 10)}T12:00:00Z`); if (!fin(c)) return false;
  const y = new Date(c).getUTCFullYear(), ds = [...s.matchAll(DATED)].map(m => { const mm = m[3] ? +m[3] : MON3.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, dd = +(m[3] ? m[4] : m[1]); let t = Date.UTC(y, mm - 1, dd, 12); if (t - c > 183 * 864e5) t = Date.UTC(y - 1, mm - 1, dd, 12); return t; });
  return ds.length > 0 && ds.every(t => c - t > days * 864e5);
}
const PAST_CUE = /\b(?:a (?:week|month|year) ago|(?:last|previous) (?:week|month|year)|was then|back in|started (?:the week|at)|(?:up|down|rose|fell|climbed|slipped) from)\b/i;
const WDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], WDAY_RX = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi;
function otherDate(s, coreDate) {
  const want = /^\d{4}-(\d{2})-(\d{2})/.exec(String(coreDate ?? '')); if (!want) return false;
  const wd = [...s.matchAll(WDAY_RX)].map(m => m[1].toLowerCase()); if (wd.length && !wd.includes(WDAYS[new Date(`${String(coreDate).slice(0, 10)}T12:00:00Z`).getUTCDay()])) return true;
  const ds = [...s.matchAll(DATED)].map(m => (m[3] ? `${m[3]}-${m[4]}` : `${String(MON3.indexOf(m[2].slice(0, 3).toLowerCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`));
  return ds.length > 0 && !ds.includes(`${want[1]}-${want[2]}`);
}
/** A dollar policy-rate gap claimed over ALL the other majors ("a rate gap of 138 to 413 basis points over the other majors"), held against the core's policy rates.
 * 1 Jan 2027: the Aussie rate was above the Fed's and sterling's 13 bp under it, so neither "over the other majors" nor the range was right. */
const GAP_ALL = /\b(?:a |the )?(?:policy[- ]|interest[- ])?rate (?:gap|advantage|edge|premium) of (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) (?:basis points|bp) over (?:all |every )?(?:of )?(?:the )?other majors\b/i;
const MAJORS7 = ['EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
function gapAllIssues(s, C) {
  const m = GAP_ALL.exec(s); if (!m || !/\b(?:dollar|USD|Fed|US)\b/.test(s) || !fin(C.USD?.policy) || !MAJORS7.every(c => fin(C[c]?.policy))) return [];
  const g = MAJORS7.map(c => [c, Math.round((C.USD.policy - C[c].policy) * 1000) / 10]), over = g.filter(x => x[1] > 0), rest = g.filter(x => x[1] <= 0).map(x => CCY_THE[x[0]] ?? x[0]); if (over.length < 2) return [];
  const lo = Math.min(...over.map(x => x[1])), hi = Math.max(...over.map(x => x[1]));
  if (!rest.length && Math.abs(lo - m[1]) <= 1 && Math.abs(hi - m[2]) <= 1) return [];
  const N = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][over.length], to = `a policy rate ${Math.round(lo)} to ${Math.round(hi)} basis points above ${rest.length ? `${N} of the seven other majors (not ${rest.join(' or ')})` : 'all seven other majors'}`;
  return [{ kind: 'policy-rate', market: 'USD', found: m[0], core: to, fix: 'number', raw: m[0], to, at: m.index }];
}
const ODDS = /\b(?:chance|probabilit\w+|odds|priced|pricing|likelihood|percentile)\b/i;
function ratesIssues(s, facts) {
  const C = facts.rates?.ccys; if (!C) return [];
  const out = gapAllIssues(s, C), seen = new Set();
  const push = (kind, ccy, raw, core, at, date) => { const key = `${kind}|${ccy}|${raw}`; if (seen.has(key)) return; seen.add(key); out.push({ kind, market: ccy, found: raw, core: `${core}${kind === 'gap-2y' || kind === 'curve' ? ' bp' : '%'}${date ? ` (${date})` : ''}`, fix: 'number', raw, to: fmt(core, kind === 'gap-2y' || kind === 'curve' ? Math.min(1, dpOf(String(core))) : Math.max(dpOf(raw), Math.min(3, dpOf(String(core))))), at }); };
  // a policy rate: "<bank> ... rate is|at|to 4.125%", "<bank> hiked|cut|held ... to|at 1.5%"
  const POL = new RegExp(`\\b(?:(?:policy|bank|cash|deposit|funds|target) rate|fed funds|target range|rates?|hik\\w+|rais\\w+|cut\\w*|lower\\w+|held|kept|left)\\b(?:[^.%]|\\.(?=\\d)){0,45}?\\b(?:is|are|at|to|of)\\s+(?:about |around |roughly )?${PCT}`, 'gi');
  for (const m of s.matchAll(POL)) {
    const ccy = nearest(BANK_RX, s, m.index + 1) ?? nearest(BANK_RX, s, m.index + m[0].length); if (!ccy || !C[ccy] || C[ccy].policy == null) continue;
    const raw = m[1], v = Number(raw), c = C[ccy], seg = s.slice(Math.max(0, m.index - 40), m.index + m[0].length + 25);
    if (v > 15 || ODDS.test(seg) || Math.abs(v - c.policy) > 3 || olderDate(m[0] + s.slice(m.index + m[0].length, m.index + m[0].length + 24), c.policyAsOf)) continue;
    if (ccy === 'EUR' && agrees(raw, c.policy + 0.15)) continue;      // the calendar prints the ECB's refinancing rate, the deposit rate plus its 15 bp corridor (js/policyRates.js)
    if (agrees(raw, c.policy) || (c.band && (agrees(raw, c.policy - c.band) || agrees(raw, c.policy + c.band)))) continue;
    push('policy-rate', ccy, raw, c.policy, m.index + m[0].lastIndexOf(raw), c.policyAsOf);
  }
  // a 2-year yield level: "<country> two-year yield is|at 4.81%" and "4.81% two-year yield"
  const TWO = '(?:two[- ]year|2[- ]year|2y)';
  for (const re of [new RegExp(`\\b${TWO}\\b(?:[^.%]|\\.(?=\\d)){0,30}?\\b(?:is|at|of|sits at|stands at|yields?)\\s+(?:about |around |roughly )?${PCT}`, 'gi'), new RegExp(`${PCT}\\s+${TWO}\\b`, 'gi')]) {
    for (const m of s.matchAll(re)) {
      const ccy = nearest(Y2_RX, s, m.index + m[0].length) ?? nearest(BANK_RX, s, m.index); if (!ccy || C[ccy]?.y2 == null) continue;
      const raw = m[1], seg = s.slice(Math.max(0, m.index - 25), m.index + m[0].length + 20);
      if (/\b(?:gap|spread|moved|rose|fell|up|down|by)\b[^.]{0,12}$/i.test(s.slice(0, m.index + m[0].lastIndexOf(raw))) || ODDS.test(seg) || Math.abs(Number(raw) - C[ccy].y2) > 3) continue;
      if (!agrees(raw, C[ccy].y2) && !otherDate(s, C[ccy].y2Date) && !PAST_CUE.test(s)) push('yield-2y', ccy, raw, C[ccy].y2, m.index + m[0].lastIndexOf(raw), C[ccy].y2Date);
    }
  }
  // a 2-year gap level in basis points: "<currency> two-year gap ... is|at|to -184 basis points"
  const GAP = new RegExp(`\\b${TWO}\\b[^.]{0,25}?\\bgap\\b(?:[^.]|\\.(?=\\d)){0,40}?\\b(?:is|at|of|to|sits at|stands at)\\s+(?:about |around |roughly )?(?:minus |[-−+])?(\\d+(?:\\.\\d+)?)\\s*(?:bp|basis points?)`, 'gi');
  for (const m of s.matchAll(GAP)) {
    const ccy = currenciesIn(s.slice(0, m.index + m[0].length)).find(c => c !== 'USD' && C[c]?.gap != null); if (!ccy) continue;
    const raw = m[1]; if (!agrees(raw, C[ccy].gap) && !otherDate(s, C[ccy].gapDate) && !PAST_CUE.test(s) && Math.abs(Number(raw) - Math.abs(C[ccy].gap)) < 150) push('gap-2y', ccy, raw, Math.abs(C[ccy].gap), m.index + m[0].lastIndexOf(raw), C[ccy].gapDate);
  }
  // the US 10-year yield level ("the US 10-year yield is|at 5.02%"): the only 10-year the core holds daily, so any other country's is not checked, and a real yield is another quantity
  const U = facts.rates.us;
  if (fin(U?.y10) && !/\breal\b|\bTIPS\b|\bbreakeven|\bterm premium\b/i.test(s)) {
    const TEN = '(?:ten[- ]year|10[- ]year|10y)';
    for (const m of s.matchAll(new RegExp(`\\b${TEN}\\b(?:[^.%]|\\.(?=\\d)){0,30}?\\b(?:is|at|of|sits at|stands at)\\s+(?:about |around |roughly )?${PCT}`, 'gi'))) {
      const before = s.slice(0, m.index + m[0].length), ccy = nearest(Y2_RX, before, before.length); if (ccy && ccy !== 'USD') continue;
      const raw = m[1], at = m.index + m[0].lastIndexOf(raw);
      if (/\b(?:gap|spread|moved|rose|fell|up|down|by)\b[^.]{0,12}$/i.test(s.slice(0, at)) || ODDS.test(m[0]) || Math.abs(Number(raw) - U.y10) > 3 || otherDate(s, U.y10Date) || PAST_CUE.test(s)) continue;
      if (!agrees(raw, U.y10)) push('yield-10y', 'USD', raw, U.y10, at, U.y10Date);
    }
  }
  // the US 2s10s slope in basis points ("the 2s10s curve is|at 16bp", "the two-to-ten year spread is 16 basis points")
  if (fin(U?.slope) && !/\bVIX\b|\bGerman|\bBund|\bgilt|\bJGB/i.test(s)) {
    for (const m of s.matchAll(/(?:\b2s10s\b|\btwo[- ]to[- ]ten\b|\b2(?:-year|y)? ?(?:to|-|\/) ?10(?:[- ]year|y)?\b)(?:[^.]|\.(?=\d)){0,45}?\b(?:is|at|of|to)\s+(?:about |around |roughly )?((?:minus |[-−+])?)(\d+(?:\.\d+)?)\s*(?:bp|basis points?)/gi)) {
      const raw = m[2], v = Number(raw) * (/minus|[-−]/.test(m[1]) ? -1 : 1), at = m.index + m[0].lastIndexOf(raw);
      if (/\b(?:by|up|down|moved|change|steeper|flatter)\b[^.]{0,14}$/i.test(s.slice(0, at)) || Math.abs(v - U.slope) > 150 || otherDate(s, U.slopeDate) || PAST_CUE.test(s)) continue;
      if (!agrees(raw, U.slope)) push('curve', 'USD', raw, U.slope, at, U.slopeDate);
    }
  }
  return out;
}

// THE STRONGEST AND WEAKEST CURRENCY TODAY are the core board's named ends or nobody. A claim about another window (the week, the month, four hours), a scorecard or the
// desk's own ranking is another quantity and is not checked. One end named wrongly takes the core sentence.
const OTHER_WINDOW = /\b(?:week|weekly|month|monthly|year|hours?|hourly|since the (?:London )?open|yesterday|overnight|session of|1W|4H|scorecards?|desk(?:'s)? (?:read|bias|view|ranking)|bias|positioning|speculators?|yield|rate|carry|data|growth|inflation|over the last day|into the close)\b/i;
const CCY_ANY = '(?:the )?(?:US dollar|dollar|greenback|euro|yen|pound|sterling|Swiss franc|franc|Australian dollar|Aussie|New Zealand dollar|kiwi|Canadian dollar|loonie|USD|EUR|JPY|GBP|CHF|AUD|NZD|CAD)';
const STRONG_RX = [[new RegExp(`\\b(${CCY_ANY})\\b (?:is|was|remains|sits as|stands as|as) (?:today's |the day's |the )?(?:clear(?:ly)? )?(?:strongest|firmest|best[- ]performing|top)\\b`, 'i'), 1], [new RegExp(`\\b(?:strongest|firmest)(?: (?:G10 |major )?(?:currency|major))?(?: (?:today|so far|on the board))*(?:,| is| was|:)+ (${CCY_ANY})\\b`, 'i'), 1],
  [new RegExp(`\\b(${CCY_ANY})\\b (?:leads?|tops?|is leading|is top of) (?:the )?(?:G10|majors|currenc(?:y|ies)|board|pack|field|G8)\\b`, 'i'), 1],
  [new RegExp(`\\b(${CCY_ANY})\\b (?:is|was|remains|as) (?:today's |the day's |the )?(?:clear(?:ly)? )?(?:weakest|softest|worst[- ]performing)\\b`, 'i'), -1], [new RegExp(`\\b(?:weakest|softest)(?: (?:G10 |major )?(?:currency|major))?(?: (?:today|so far|on the board))*(?:,| is| was|:)+ (${CCY_ANY})\\b`, 'i'), -1], [new RegExp(`, (?:and )?the weakest (${CCY_ANY})\\b`, 'i'), -1],
  [new RegExp(`(?:,|\\band) (${CCY_ANY}) (?:the )?(?:weakest|softest)\\b`, 'i'), -1], [new RegExp(`(?:,|\\band) (${CCY_ANY}) (?:the )?(?:strongest|firmest)\\b`, 'i'), 1]];
const CCY_BEFORE = new RegExp(`\\b${CCY_ANY}\\s+(?:(?:is|was|remains|stands|sits)\\s+)?(?:as\\s+)?(?:(?:today's|the day's|the)\\s+)?(?:clear(?:ly)?\\s+)?$`, 'i');
function strengthIssues(s, facts) {
  // the core's own sentence carries the time it was read: an earlier reading of it is dated, not wrong (the board moves through the day)
  const F = facts.strength; if (!F || F.stale || OTHER_WINDOW.test(s) || quotesLine(s, F.line) || /\bcurrency strength since midnight London \(at \d\d:\d\d\)/i.test(s)) return [];
  for (const [re, side] of STRONG_RX) {
    const m = re.exec(s), c = m ? currenciesIn(m[1])[0] : null; if (!c) continue;
    // "the Australian dollar is strongest, the yen weakest": the end belongs to the currency BEFORE it, not the one after the comma (2026-12-24: a correct story was refused)
    if (/^(?:strong|firm|weak|soft)/i.test(m[0]) && CCY_BEFORE.test(s.slice(0, m.index))) continue;
    const want = side > 0 ? F.leader : F.laggard; if (c === want) continue;
    return [{ kind: 'strength', market: c, found: `${c} named the ${side > 0 ? 'strongest' : 'weakest'} today`, core: F.line, fix: 'strength-line' }];
  }
  return [];
}

// THE VIX is one number: the close the core risk state holds (2026-12-24: 17.35 from one feed and 15.7 from another on one morning). A dated older close, a threshold and
// another VIX tenor are not checked.
function vixIssues(s, facts) {
  const V = facts.risk?.vix; if (!V || otherDate(s, V.date) || PAST_CUE.test(s) || /\b(?:yesterday|average|percentile|futures)\b/i.test(s)) return [];
  const m = /\bVIX\b(?! ?\d|-)(?:[^.;:]|\.(?=\d)){0,60}?\b(?:is|at|to|of|near|around)\s+(?:about |around |near )?(\d{1,2}(?:\.\d+)?)(?![\d%]|\s*(?:percent|points?|sessions?|days?|months?|December|January))/i.exec(s); if (!m) return [];
  if (/\b(?:above|below|over|under|by|if|would|reach(?:es)?)\b/i.test(m[0]) || agrees(m[1], V.level)) return [];
  // a what-if is not a reading (1 Jan 2027: "a dollar move of 2% or the VIX moving to 30 is the most painful standard scenario" was overwritten with the day's 17.7)
  if (/\b(?:scenarios?|stress[- ]tests?|what[- ]if|shocks?)\b/i.test(s) || /\bVIX\b (?:moving|rising|jumping|spiking|going|climbing|falling|dropping) (?:back )?to\b/i.test(m[0]) || /\b(?:if|should|were) (?:the )?$/i.test(s.slice(0, m.index))) return [];
  return [{ kind: 'vix', found: `VIX ${m[1]}`, core: vixFactLine(facts), fix: 'number', at: m.index + m[0].lastIndexOf(m[1]), raw: m[1], to: String(V.level) }];
}
// THE GAMMA FLIP is the core's one switch price (2026-12-24: 27,821 in the text, 27,381 in the levels table). The words round the figure ("just above") go with it, so the sentence does.
function flipIssues(s, facts) {
  if (!facts.flips || !/\b(?:gamma|dealers?)\b/i.test(s)) return [];
  const keys = Object.keys(facts.flips), whole = marketsIn(s, keys), out = [];
  // "gamma flip at 27,529", and (25 December 2026) "with the sign flipping at 27,347.5", "flips at 7,269.7", "the sign changes at 161.59"
  for (const m of s.matchAll(/\b(?:gamma flip|flip(?:s|ped|ping)?|sign (?:changes|changing))\b(?:(?!\bwalls?\b|\bbetween\b|\bflip)[^.;\d]){0,30}?(\d[\d,]*(?:\.\d+)?)(?!\d|\s*(?:%|percent|times|days?|sessions?|points?|expir))/gi)) {
    // two markets in one sentence: the one named last before the figure, clause by clause
    const near = whole.length > 1 ? s.slice(0, m.index).split(/,\s|\band\b/).reverse().map(c => marketsIn(c, keys)).find(k => k.length) ?? [] : whole;
    const v = Number(m[1].replace(/,/g, '')), k = near.length === 1 ? near[0] : null; if (!k || !(v > 0)) continue;
    const off = Math.abs(v / facts.flips[k] - 1); if (off <= 0.003 || off > 0.25) continue;      // far away it is another number, not this price
    out.push({ kind: 'flip', market: k, found: `gamma flip ${m[1]}`, core: `the ${k} gamma flip is ${facts.flips[k]}`, fix: null });
  }
  return out.slice(0, 1);
}
// OPTIONS AGAINST REALISED is one figure per market (25 December 2026: 1.472 "times realised" in the story, 1.11 in the Letter's own table; the desk's reading was 1.606).
function ivrvIssues(s, facts) {
  if (!facts.ivrv || !/\bimplied|\boptions?\b/i.test(s) || !/\brealised|\brealized/i.test(s)) return [];
  const m = /(\d+(?:\.\d+)?)\s*(?:times|×|x)\s+(?:(?:its|the|their|recent|recently)\s+)*(?:realised|realized)/i.exec(s), k = m ? marketsIn(s, Object.keys(facts.ivrv.rows)) : []; if (k.length !== 1) return [];
  const want = facts.ivrv.rows[k[0]].ratio; if (agrees(m[1], want)) return [];
  return [{ kind: 'ivrv', market: k[0], found: `${m[1]} times realised`, core: `${k[0]} implied is ${want.toFixed(2)} times realised`, fix: 'number', at: m.index, raw: m[1], to: want.toFixed(Math.min(2, dpOf(m[1]))) }];
}
// A MARKET THAT IS SHUT TODAY has no opening, range or move today (2026-12-24: "European trading has barely begun" and a DAX range with Frankfurt closed).
const TODAY_CUE = /\b(?:today|this morning|this afternoon|this evening|so far|session|barely begun|open(?:s|ed|ing)?|forecast|day range|typical day|trading)\b/i, SHUT = /\b(?:closed|shut|holiday|no trading)\b/i;
const LIVE_CUE = /\b(?:so far(?: today)?|this (?:morning|afternoon|evening)|today|overnight|barely begun|since midnight)\b/i, LIVE_MOVE = new RegExp(`\\b(?:is|are|has|have) (?:up|down|barely moving|risen|fallen|climbed|slipped|gained|lost|moved|jumped|dropped)\\b|\\b(?:rose|fell|climbed|slipped|gained|dropped|jumped|traded|trading|opened|moving|move|range|session)\\b`, 'i');
function closedIssues(s, facts) {
  if (facts.boardClosed) {      // everything is shut: a named market said to move today
    if (!LIVE_CUE.test(s) || !LIVE_MOVE.test(s) || SHUT.test(s) || /\byesterday\b/i.test(s) || otherDate(s, facts.date)) return [];
    const k = marketsIn(s, [...Object.keys(MARKET_RX), 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD']).filter(x => !CRYPTO_KEY.test(x))[0];
    return k ? [{ kind: 'closed', market: k, found: 'a market that is shut today written up as trading', core: facts.boardClosed.line, fix: null }] : [];
  }
  const C = facts.closed; if (!C || !TODAY_CUE.test(s) || SHUT.test(s) || /\byesterday\b/i.test(s) || otherDate(s, facts.date)) return [];
  const k = marketsIn(s, Object.keys(C))[0]; return k ? [{ kind: 'closed', market: k, found: 'a market that is shut today written up as trading', core: C[k].line, fix: null }] : [];
}

// DEALER GAMMA SAID TO MOVE, DAMP OR PIN A PRICE. Tested on this desk: null in currencies (gamma-real-iv, gamma-regime-trades-fx) and as a trade regime (gamma-regime-trades);
// on the Nasdaq underpowered (gex-range); the S&P 500 alone replicated a range relation (gex-range-es). So the claim is removed unless it is about the S&P 500 and nothing else.
const GAMMA_MORE = /\b(?:gamma|dealers?(?:'s?)? hedging|hedging flows?)\b[^.;]*\b(?:suppress\w*|mut(?:es?|ed|ing)|absorb\w*|holds? (?:the )?price|keeps? (?:the )?(?:price|market)|magnets?|accelerat\w*|fuels?|drags? price)\b/i;
const GAMMA_NOT = /\b(?:no|not|never|nothing|without|null|untested|did ?n[o']t|does ?n[o']t|says? nothing|textbook|in theory|tests? (?:found|showed)|as much as usual)\b/i;
function gammaIssues(s) {
  if (!(GAMMA_EFFECT.test(s) || GAMMA_MORE.test(s)) || GAMMA_NOT.test(s)) return [];
  const named = marketsIn(s, Object.keys(MARKET_RX).concat(['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD']));
  if (named.length === 1 && named[0] === 'SPX500') return [];
  return [{ kind: 'gamma', found: 'dealer hedging said to move, damp or pin a price', core: 'where positions sit is a fact; the effect on price is tested null outside the S&P 500', fix: null }];
}

// WORDS THAT ARE OURS, NOT THE READER'S: an analyst id or a feed path in the text (corrected to its plain name, js/deskPlain.js), and a sentence that tells the reader what to
// do (removed). Hyphenated feed names that are ordinary English ("fair-value", "real-yield") count only inside a citation bracket.
const FEED_PATH = Object.keys(FEED_LABEL).filter(k => k.includes('/')), CITE = /[[(]\s*([a-z][a-z0-9_/-]*(?:\s*[,;/]\s*[a-z][a-z0-9_/-]*)*)\s*[\])]/g;
const internalName = s => /\b[a-z]+(?:_[a-z0-9]+)+\b|\bexpectP75\b|\bhlP50\b/.test(s) || FEED_PATH.some(k => new RegExp(`(?<![\\w/-])${k.replace(/[/-]/g, '\\$&')}(?![\\w/-])`).test(s))
  || [...s.matchAll(CITE)].some(m => m[1].split(/[,;]/).every(x => FEED_LABEL[x.trim()] && /[/-]/.test(x)));
// the disclaimer's own words, and the size key under the desk's cards, are not instructions
const NOT_INSTR = /\b(?:not (?:investment|financial) advice|offer or solicitation|recommendation|is a normal position|not (?:a |an )?(?:call|instruction))\b/i;
function readerIssues(s) {
  if (blocked(s) === 'instruction' && !NOT_INSTR.test(s)) return [{ kind: 'instruction', found: 'tells the reader what to do', core: 'published text describes, it never instructs', fix: null }];
  if (!internalName(s)) return [];
  const named = plainNames(s), to = /^[a-z]/.test(s) && named ? s[0] + named.slice(1) : named; return to && to !== s ? [{ kind: 'internal-name', found: 'an internal name', core: to.slice(0, 160), fix: 'sentence', to }] : [];
}

/** Words that claim strength of evidence. "Low conviction" understates, so it is not one; a bare "edge" ("the dollar's rate edge") is an advantage in a number, not a claim. */
export const CONVICTION_RX = /\b(?:high(?:est)?[- ]conviction|strong(?:est)?[- ]conviction|medium[- ]conviction|firm[- ]conviction|conviction (?:call|trade|view|long|short|idea)|(?:clear|proven|measured|tested|validated|reliable|real|statistical|durable|strong) edge|(?:has|have|with|carries) an edge|high[- ]confidence|validated (?:signal|rule|call|setup)|proven (?:signal|rule|setup)|reliable signal)\b/i;
function convictionIssues(s, facts) {
  const G = facts.grades?.grades; if (!G) return [];
  const m = CONVICTION_RX.exec(s); if (!m) return [];
  const pre = s.slice(0, m.index);
  if (/\b(?:no|not|none|neither|nor|without|lacks?|never|isn't|is not|nothing like)\b[^.;:]{0,60}$/i.test(pre) || /\blow[- ]$/i.test(pre)) return [];      // "no measured edge" is the grade's own wording
  if (/\buntested lean\b/i.test(s)) return [];      // the key to the grades ("a validated rule, or an untested lean with no measured edge")
  // "validated rule" said of a market graded V is the book's own wording
  const named = marketsIn(s, Object.keys(G));
  if (named.length ? named.some(k => G[k] === 'V') : facts.grades.anyValidated) return [];
  const worst = named.length ? named.slice(0, 4).map(k => `${k} is ${GRADE_WORD[G[k]] ?? 'ungraded'}`).join(', ') : 'no market is graded validated rule today';
  return [{ kind: 'conviction', found: m[0], core: worst, fix: null }];
}
// THE PUBLISHED CALLS (2026-12-23: the evening edition reviewed the desk's paper book, "GBP/AUD long" on a day the site said SHORT). facts.calls = { MARKET: 'LONG' | 'SHORT' | 'FLAT' |
// 'NO VIEW' } of the public book, set only for a text that may state a call (the desk's own issues). A side given to a market that is not the site's is taken out. Other people's
// positions (maskPositioning), gamma, "long-term" and a sentence that says it is about the desk's own book are not calls.
const CALL_NAME = { ...Object.fromEntries(Object.entries(MARKET_RX).filter(([k]) => !['WTI', 'BRENT'].includes(k)).map(([k, r]) => [k, r.source])), WTI: '\\b(?:WTI|US crude)\\b', BRENT: '\\bbrent\\b' };
const SIDE = '(?:strong[ _])?(long|short)\\b(?![- ]?(?:of\\b|by\\b|term|dated|end\\b|gamma|interest|cover|squeeze|rate|run|haul|lived|way|time|ago|before|after|enough))';
const callRx = new Map(), rxOf = k => { if (!callRx.has(k)) { const n = `(?:${CALL_NAME[k] ?? (/^[A-Z]{6}$/.test(k) ? `\\b${k.slice(0, 3)}\\s?/?\\s?${k.slice(3)}\\b` : `\\b${k}\\b`)})`; callRx.set(k, [new RegExp(`${n}(?:'s)?\\s*(?:\\(|:|·|,)?\\s*(?:(?:card|call|lean|view)s?\\s*)?(?:(?:is|was|stays|stayed|remains|as|at|carried|had)\\s+)?(?:a\\s+|an\\s+|the\\s+)?${SIDE}`, 'i'), new RegExp(`\\b(long|short)\\s+(?:(?:card|call|lean|view|idea|position)s?\\s+)?(?:(?:on|in|for)\\s+)?(?:the\\s+)?${n}`, 'i')]); } return callRx.get(k); };
const NOT_A_CALL = /\b(?:paper book|desk's own|would (?:be|have)|if\b)/i, LEG_CARDS = /\b(USD|EUR|GBP|JPY|CHF|AUD|NZD|CAD|dollar|euro|sterling|yen|franc)[- ](long|short)(?:\s+(?:FX|pair|currency))*\s+(?:cards?|calls?|leans?|book)\b/i;
function callIssues(s0, facts) {
  const C = facts.calls; if (!C || NOT_A_CALL.test(s0) || !/\b(?:long|short)\b/i.test(s0)) return [];
  const s = maskPositioning(s0);
  for (const [k, call] of Object.entries(C)) for (const re of rxOf(k)) { const m = s.match(re); if (m && m[1].toUpperCase() !== call) return [{ kind: 'call', found: `${k} ${m[1].toLowerCase()}`, core: `${k} ${call}`, fix: null }]; }
  const L = s.match(LEG_CARDS);
  if (L) { const c = currenciesIn(L[1])[0] ?? L[1].toUpperCase(), want = L[2].toLowerCase() === 'long' ? 1 : -1;
    if (!Object.entries(C).some(([k, v]) => /^[A-Z]{6}$/.test(k) && (v === 'LONG' || v === 'SHORT') && (k.startsWith(c) ? 1 : k.endsWith(c) ? -1 : 0) * (v === 'LONG' ? 1 : -1) === want)) return [{ kind: 'call', found: L[0], core: `no published call is ${L[2].toLowerCase()} ${c}`, fix: null }]; }
  return [];
}
/** The published calls of a public book as facts.calls. */
export const callFacts = book => (book?.call?.available ? Object.fromEntries(Object.entries(book.instruments ?? {}).filter(([, c]) => ['LONG', 'SHORT', 'FLAT', 'NO VIEW'].includes(c?.call)).map(([k, c]) => [k, c.call])) : null);
const causeIssues = (s, strict) => ((strict ? storyLineClaims(s) === 'cause' : eventCause(maskHeadlines(s))) ? [{ kind: 'cause', found: 'a move said to be caused by an event', core: 'timing is not a tested cause: say what moved and what printed in the same window', fix: null }] : []);

/** Every contradiction in one sentence. st carries what the whole text has already said (the credit line quoted). */
export function sentenceIssues(s, facts, st = {}) {
  return [...riskIssues(s, facts), ...creditIssues(s, facts, st), ...rangeIssues(s, facts), ...ratesIssues(s, facts), ...strengthIssues(s, facts), ...vixIssues(s, facts), ...closedIssues(s, facts), ...flipIssues(s, facts), ...ivrvIssues(s, facts), ...gammaIssues(s), ...convictionIssues(s, facts), ...callIssues(s, facts), ...readerIssues(s), ...causeIssues(s, !!st.strictCause)].filter(x => !st.skip?.includes(x.kind));
}

/**
 * The contradictions between a Helix text and the day's core facts: [{ kind, where, sentence, found, core }]. `parts` = a string or [[where, text]].
 * Kinds: risk-word, credit, range, policy-rate, yield-2y, gap-2y, yield-10y, curve, strength, gamma, conviction, internal-name, instruction, cause. skip = kinds not checked.
 * cause: every text is checked for the news read as a cause ("<moved> on|after <event>", "attacks pressure crude lower", "softness tied to ..."). strictCause adds
 * the story's whole verb list (pushed, drove, sent, because of ...): right for the spoken story, too wide for a text that is allowed to explain a mechanism.
 */
export function contradictions(parts, facts, { strictCause = false, skip = null, looseCredit = false } = {}) {
  if (!facts) return [];
  const P = typeof parts === 'string' ? [['text', parts]] : (parts ?? []).filter(p => p && sq(p[1])), all = P.map(p => p[1]).join(' ');
  const st = { creditQuoted: !!facts.credit && quotesLine(all, facts.credit.line), strictCause, skip, looseCredit }, out = [];
  for (const [where, text] of P) for (const s of sentencesOf(text)) for (const x of sentenceIssues(s, facts, st)) out.push({ kind: x.kind, where, sentence: s.slice(0, 240), found: x.found, core: x.core, ...(x.market ? { market: x.market } : {}) });
  return out;
}
/** A contradiction as one line ("risk-word in subject: says risk-on, the core says neutral"). */
export const issueLine = x => `${x.kind} in ${x.where}: "${String(x.sentence).slice(0, 110)}" (${x.kind === 'risk-word' ? `says ${x.found}, the core says ${x.core}` : x.kind === 'conviction' ? `"${x.found}", but ${x.core}` : x.kind === 'credit' ? 'credit without the core line' : x.kind === 'cause' ? 'a cause asserted' : x.kind === 'strength' ? `${x.found}; the core: ${x.core}` : ['gamma', 'instruction', 'internal-name'].includes(x.kind) ? x.found : `${x.found} is not the core's ${x.core}`})`;
/** Contradictions as a refusal reason for a writer's retry: what was wrong and the core's own words to use. '' when none. */
export function refusalReason(list) {
  if (!list?.length) return '';
  return `contradicts the core: ${list.slice(0, 5).map(x => (x.kind === 'risk-word' ? `"${x.sentence.slice(0, 90)}" uses ${x.found}; the core risk state is ${x.core}` : x.kind === 'credit' ? `"${x.sentence.slice(0, 90)}" describes credit without the core line (quote it word for word or drop credit): ${x.core}` : x.kind === 'conviction' ? `"${x.sentence.slice(0, 90)}" says "${x.found}" but ${x.core}` : x.kind === 'cause' ? `"${x.sentence.slice(0, 90)}" asserts a cause (say what moved and what printed in the same window)` : `"${x.sentence.slice(0, 90)}" gives ${x.found} where the core holds ${x.core}`)).join(' | ')}`;
}

// ───────────────────────── the deterministic corrections ─────────────────────────
const PHRASE_RX = /\b(?:(?:a|an|the)\s+)?(?:(?:low|medium|high|thin|mild|modest)[- ]conviction\s+)?risk[-_ ]?o(?:n|ff)(?:\s+(?:tilt|ruling|tone|lean|backdrop|mood|read))?\b/i;
/**
 * One text corrected: where the core has the answer the sentence takes it (the risk sentence and the credit sentence once each, a range or rate figure in
 * place); a sentence that still contradicts is removed. short: true (a subject or headline) swaps the risk phrase in place instead of the whole sentence.
 * st is shared across the parts of one document. Returns { text, corrected: [{ kind, from, to }], removed: [{ kind, sentence }] }. An untouched text is returned as it was given.
 */
export function correctText(text, facts, st = {}, { short = false } = {}) {
  const corrected = [], removed = [], out = []; let touched = false, cut = null;
  for (const s0 of sentencesOf(text)) {
    // "Those are the desk's untested reads ..." points at the sentence just removed: without it the line points at nothing (1 Jan 2027), so it goes too
    if (cut && /^(?:Those|These) (?:are|were)\b/.test(s0)) { removed.push({ kind: cut, sentence: s0 }); continue; }
    cut = null;
    let s = s0, drop = null; const mark = corrected.length;
    for (let pass = 0; pass < 4 && !drop; pass++) {
      const xs = sentenceIssues(s, facts, st); if (!xs.length) break;
      const x = xs[0];
      if (x.fix === 'number') { const t = s.slice(0, x.at) + x.to + s.slice(x.at + x.raw.length); corrected.push({ kind: x.kind, from: s, to: t }); s = t; }
      else if (x.fix === 'sentence' && x.to !== s) { corrected.push({ kind: x.kind, from: s, to: x.to }); s = x.to; }
      else if (x.fix === 'strength-line' && !short && !st.strengthSaid) { st.strengthSaid = true; corrected.push({ kind: x.kind, from: s, to: facts.strength.line }); s = facts.strength.line; }
      else if (x.fix === 'risk-line' && short && facts.risk?.word && PHRASE_RX.test(s)) { const t = s.replace(PHRASE_RX, `core risk state ${facts.risk.word}`).replace(/^./, c => c.toUpperCase()); corrected.push({ kind: x.kind, from: s, to: t }); s = t; }
      else if (x.fix === 'risk-line' && facts.risk?.line && !st.riskSaid) { st.riskSaid = true; corrected.push({ kind: x.kind, from: s, to: facts.risk.line }); s = facts.risk.line; }
      else if (x.fix === 'credit-line' && !st.creditQuoted) { st.creditQuoted = true; corrected.push({ kind: x.kind, from: s, to: facts.credit.line }); s = facts.credit.line; }
      else drop = x;
    }
    if (!drop && sentenceIssues(s, facts, st).length) drop = sentenceIssues(s, facts, st)[0];
    if (drop) { corrected.length = mark; removed.push({ kind: drop.kind, sentence: s0 }); touched = true; cut = drop.kind; continue; }      // a sentence that is removed was not corrected
    if (s !== s0) touched = true;
    if (facts.risk?.line && quotesLine(s, facts.risk.line)) st.riskSaid = true;
    out.push(s);
  }
  return { text: touched ? out.join(' ') : String(text ?? ''), corrected, removed };
}

/**
 * Any list of texts corrected the same way, sharing one state (the risk, credit and strength sentences go in once across the whole programme). texts = [[where, text, { short? }]].
 * Returns { texts (in order; '' = everything in it contradicted), found, corrected, removed, remaining, changed }. fill = false: a contradiction whose fix is a whole core
 * sentence is REMOVED instead of replaced (a line of dialogue cannot turn into the core's sentence in another voice).
 */
export function correctParts(texts, facts, { skip = null, strictCause = false, fill = true, looseCredit = false } = {}) {
  const P = (texts ?? []).map(([w, t, o]) => [w, String(t ?? ''), o ?? {}]);
  if (!facts) return { texts: P.map(p => p[1]), found: [], corrected: [], removed: [], remaining: [], changed: false };
  const found = contradictions(P, facts, { skip, strictCause, looseCredit }), all = P.map(p => p[1]).join(' ');
  if (!found.length) return { texts: P.map(p => p[1]), found, corrected: [], removed: [], remaining: [], changed: false };
  const st = { skip, strictCause, looseCredit, creditQuoted: !fill || (!!facts.credit && quotesLine(all, facts.credit.line)), riskSaid: !fill || (!!facts.risk?.line && quotesLine(all, facts.risk.line)), strengthSaid: !fill || (!!facts.strength && quotesLine(all, facts.strength.line)) };
  const corrected = [], removed = [], out = P.map(([where, t, o]) => { if (!sq(t)) return t; const r = correctText(t, facts, st, o); r.corrected.forEach(c => corrected.push({ where, ...c })); r.removed.forEach(c => removed.push({ where, ...c })); return r.text; });
  const remaining = contradictions(P.map((p, i) => [p[0], out[i]]), facts, { skip, strictCause, looseCredit });
  return { texts: out, found, corrected, removed, remaining, changed: true };
}
/**
 * Every sentence in a model's JSON reply corrected in place of the writer's own (an evening issue, a session update, the brief, the weekly Editor's fields): strings of four
 * words or more, wherever they sit; keys, codes and one-word values are left alone. A headline, title or subject takes the core's word in place (short), a body takes the
 * core's sentence. drop = keys never touched. Returns { value (a corrected copy), ...correctParts' record }.
 */
export function correctFields(obj, facts, { skip = null, strictCause = false, fill = true, drop = [] } = {}) {
  const at = [], D = new Set(drop);
  const walk = (v, path, set) => {
    if (typeof v === 'string') { if (sq(v).split(' ').length >= 4) at.push([path, v, set]); }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, y => { v[i] = y; }));
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (!D.has(k)) walk(v[k], path ? `${path}.${k}` : k, y => { v[k] = y; });
  };
  const value = obj == null ? obj : JSON.parse(JSON.stringify(obj)); walk(value, '', () => {});
  const r = correctParts(at.map(([p, t]) => [p, t, { short: /(?:^|\.)(?:headline|title|subject)$/.test(p) }]), facts, { skip, strictCause, fill });
  if (r.changed) at.forEach(([, t, set], i) => { if (r.texts[i] !== t) set(r.texts[i]); });
  const { texts, ...rest } = r;
  return { value, ...rest };
}
/** Every kind that compares a text with TODAY'S core: right for a text about today, wrong for one that quotes an earlier day's words ("on Monday the story was ..."). */
export const LIVE_KINDS = ['risk-word', 'credit', 'range', 'policy-rate', 'yield-2y', 'gap-2y', 'yield-10y', 'curve', 'strength', 'conviction', 'vix', 'closed', 'flip'];
/**
 * A FINISHED PODCAST SCRIPT. segments = [{ speaker, text, chapter }]. A figure is corrected in place; any other contradicting sentence is taken out of the line (a presenter
 * never turns into the core's sentence mid-conversation), and a line left empty goes. past = chapters that quote earlier days (checked only for what never depends on the day).
 * Causes are counted, not removed: the claims check reads them, and cutting them would break the exchange. Returns { segments, ...the record, causes }.
 */
export function correctScript(segments, facts, { past = [], skip = [] } = {}) {
  const S = segments ?? [], isPast = s => past.includes(s?.chapter), opt = { fill: false, looseCredit: true };
  const run = (pick, sk) => { const ix = S.map((s, i) => i).filter(i => pick(S[i])); return { ix, r: correctParts(ix.map(i => [`line ${i + 1} (${S[i].speaker})`, S[i].text]), facts, { ...opt, skip: sk }) }; };
  const now = run(s => !isPast(s), ['cause', ...skip]), old = run(isPast, ['cause', ...LIVE_KINDS, ...skip]), text = S.map(s => s.text);
  for (const { ix, r } of [now, old]) ix.forEach((i, k) => { text[i] = r.texts[k]; });
  const join = k => [...now.r[k], ...old.r[k]], causes = facts ? contradictions(S.map((s, i) => [`line ${i + 1}`, s.text]), facts, { skip: ['instruction', 'internal-name', 'gamma', ...LIVE_KINDS] }).length : 0;
  return { segments: S.map((s, i) => (text[i] === s.text ? s : { ...s, text: text[i] })).filter(s => sq(s.text)), found: join('found'), corrected: join('corrected'), removed: join('removed'), remaining: join('remaining'), changed: now.r.changed || old.r.changed, causes };
}
/**
 * The week programmes' rates and credit block with the core's answers in it: the US 2-year, 10-year and 2s10s with their own dates and five-session changes (the core
 * rates-read), and the one credit sentence. Until 2026-12-23 these were /api/weekmap's. What the core does not serve (the VIX, the other G10 moves over the week) is kept.
 */
export function weekRatesFromCore(rates, facts) {
  const U = facts?.rates?.ccys?.USD, u = facts?.rates?.us, c = facts?.credit; if (!U && !u && !c) return rates;
  return { ...(rates ?? {}), us2y: U?.y2 != null ? { value: U.y2, chgBp: U.y2C5 ?? null, date: U.y2Date } : null, us10y: fin(u?.y10) ? { value: u.y10, chgBp: u.y10C5 ?? null, date: u.y10Date } : null,
    s2s10: fin(u?.slope) ? { bp: u.slope, chgBp: u.slopeC5 ?? null, date: u.slopeDate, pct: u.slopePct, n: u.slopeN } : null, hy: c ? { bp: c.oas, chgBp: null, date: c.asOf, line: c.line } : null, core: true };
}
/**
 * THE PROGRAMME'S OWN WORDS, just before they are spoken (js/terminal/jarvisModBroadcast.js plan(): the morning, evening, special and both week programmes): each item's text
 * corrected from the day's core facts. The scenes read the core themselves, so this normally changes nothing; it is the last word when one has drifted. A scene or lead
 * left with nothing to say is dropped; the opening, the chapter cards and the sign-off always stay. P is changed in place and returned; P.consistency is the record.
 */
export function correctPlan(P, facts, { skip = null } = {}) {
  if (!facts || !Array.isArray(P?.items)) return P;
  const ix = P.items.map((x, i) => i).filter(i => typeof P.items[i]?.text === 'string' && P.items[i].text), r = correctParts(ix.map(i => [`${P.items[i].kind} ${P.items[i].scene?.id ?? P.items[i].title ?? ''}`.trim(), P.items[i].text]), facts, { skip });
  P.consistency = consistencyRecord(r);
  if (!r.changed) return P;
  ix.forEach((i, k) => { P.items[i] = { ...P.items[i], text: r.texts[k] }; });
  P.items = P.items.filter((x, i) => !(ix.includes(i) && !sq(x.text) && ['scene', 'lead'].includes(x.kind)));
  return P;
}
/** The owner's line for a corrected programme ('' when nothing was found). what = "Helix podcast 2026-12-27 weekly"; done = what happened to it. */
export function correctionNote(r, what, done = 'It went out.') {
  if (!r?.found?.length) return '';
  const cut = (t, n) => (sq(t).length > n ? `${sq(t).slice(0, n - 1).replace(/\s+\S*$/, '')}…` : sq(t)), n = r.corrected.length + r.removed.length, why = k => NOTE_WORDS[k] ?? k;
  return (`${what}: the consistency check changed ${n} sentence${n === 1 ? '' : 's'} before it went out (${r.corrected.length} rewritten from the site's own figures, ${r.removed.length} taken out)${r.remaining.length ? `; ${r.remaining.length} STILL DISAGREE${r.remaining.length === 1 ? 'S' : ''} WITH THE SITE` : ''}. ${done}`
    + (r.corrected.length ? `\n\nRewritten:\n${r.corrected.slice(0, 4).map(c => `- ${why(c.kind)}. Was: "${cut(c.from, 130)}" Now: "${cut(c.to, 110)}"`).join('\n')}` : '')
    + (r.removed.length ? `\n\nTaken out:\n${r.removed.slice(0, 5).map(c => `- ${why(c.kind)}: "${cut(c.sentence, 200)}"`).join('\n')}` : '')).slice(0, 1800);
}
/** Each kind of contradiction in the owner's words (the Telegram note). */
const NOTE_WORDS = { 'risk-word': "The risk word was not the site's", credit: "Credit was described without the site's figure", range: "A forecast range was not the site's", 'policy-rate': 'A policy rate was wrong', 'yield-2y': 'A 2-year yield was wrong', 'gap-2y': 'A 2-year yield gap was wrong',
  'yield-10y': 'A 10-year yield was wrong', curve: 'A yield curve figure was wrong', strength: "The currency order was not the site's", gamma: 'It claimed an options effect that is not tested', conviction: 'It sounded surer than the evidence', 'internal-name': 'It used an internal name', instruction: 'It read like advice',
  flip: "A gamma flip was not the site's", vix: 'The VIX was not the latest close', closed: 'It wrote up a market that is shut today',
  cause: 'It said an event caused a move, which is not tested', call: "It gave a market a side the site's call does not have" };
/** What is kept on a record: the counts by kind and what changed. */
export const consistencyRecord = (r, now = null) => ({ v: CONSISTENCY_VERSION, at: now, found: r.found.length, kinds: r.found.reduce((a, x) => (a[x.kind] = (a[x.kind] ?? 0) + 1, a), {}), corrected: r.corrected.slice(0, 20), removed: r.removed.slice(0, 20), remaining: r.remaining.slice(0, 10) });

// ── a finished HTML issue ──
const INLINE = /^\/?(?:b|strong|i|em|a|small|span|sup|sub|u|mark|code|abbr)$/i, ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const unesc = s => s.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, m => ENT[m]), escH = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/**
 * A FINISHED HTML ISSUE checked and corrected (the Atlas newsletters are composed in the page from many builders and the desk run's prose, so the last word is here).
 * Each run of text between block tags is one part; <style>, <script>, <svg> and <title> are never touched. A run that is corrected loses its inline tags; every other
 * byte of the page is unchanged. cause is not checked here: these pages quote other people's headlines with their source, and the desk's own prose is checked as text
 * (correctIssue) before the page is made. Runs under four words (labels, table cells with a figure) are left alone. Returns { html, found, corrected, removed, remaining, changed }.
 */
export function correctHtml(html, facts, { skip = ['cause'], looseCredit = true } = {}) {
  const src = String(html ?? ''); if (!facts || !src) return { html: src, found: [], corrected: [], removed: [], remaining: [], changed: false };
  const toks = src.split(/(<!--[\s\S]*?-->|<(?:style|script|svg|title)\b[\s\S]*?<\/(?:style|script|svg|title)>|<[^>]+>)/i), runs = []; let cur = null;
  toks.forEach((t, i) => {
    if (!t) return;
    const tag = /^<\s*(\/?[a-z0-9]+)/i.exec(t)?.[1] ?? null, inline = tag && INLINE.test(tag) && !/^<svg/i.test(t);
    if (t[0] === '<' && !inline) { cur = null; return; }
    if (!cur) runs.push(cur = { from: i, to: i, text: '' });
    cur.to = i; if (t[0] !== '<') cur.text += (/[\w.%)]$/.test(cur.text) && toks[i - 1]?.[0] === '<' && /^\w/.test(t) ? ' ' : '') + unesc(t);
  });
  const use = runs.filter(r => sq(r.text).split(' ').length >= 4), r = correctParts(use.map((x, i) => [`text ${i + 1}`, x.text]), facts, { skip, looseCredit });
  if (!r.changed) return { html: src, ...r };
  use.forEach((x, i) => { if (r.texts[i] === x.text) return; toks[x.from] = escH(r.texts[i]); for (let k = x.from + 1; k <= x.to; k++) toks[k] = ''; });
  const { texts, ...rest } = r;
  return { html: toks.join(''), ...rest };
}

/** The desk newsletter's texts as parts ([[where, text]]): subject, standfirst, each section's title and body, each idea's reason. */
export function issueParts(issue) {
  return [['subject', issue?.subject], ['standfirst', issue?.standfirst], ...(issue?.sections ?? []).flatMap((s, i) => [[`section ${i + 1} title`, s?.title], [`section ${i + 1}: ${sq(s?.title).slice(0, 40)}`, s?.body]]),
    ...(issue?.ideas ?? []).map(i => [`idea ${i.instrument}`, i?.why])].filter(p => sq(p[1]));
}
/**
 * THE DESK NEWSLETTER BEFORE IT IS ARCHIVED. The Letter goes out every day regardless (owner), so nothing here blocks it: contradictions are corrected from
 * the core where a correction exists, the check is run again, and what still contradicts is removed. Returns { issue (the corrected copy), found (the
 * contradictions before), corrected, removed, remaining (after: should be empty), changed, note (a Telegram line for the owner, '' when nothing changed) }.
 */
export function correctIssue(issue, facts, { date = null, what = 'Desk newsletter' } = {}) {
  if (!issue || !facts) return { issue, found: [], corrected: [], removed: [], remaining: [], changed: false, note: '' };
  const found = contradictions(issueParts(issue), facts);
  if (!found.length) return { issue, found, corrected: [], removed: [], remaining: [], changed: false, note: '' };
  const st = { creditQuoted: !!facts.credit && quotesLine(issueParts(issue).map(p => p[1]).join(' '), facts.credit.line), riskSaid: false }, corrected = [], removed = [];
  const fix = (where, text, opt) => { const r = correctText(text, facts, st, opt); r.corrected.forEach(c => corrected.push({ where, ...c })); r.removed.forEach(c => removed.push({ where, ...c })); return r.text; };
  // the body first (the standfirst carries the risk sentence when the day needs one), then the short lines
  const standfirst = fix('standfirst', issue.standfirst);
  const sections = (issue.sections ?? []).map((s, i) => ({ ...s, body: fix(`section ${i + 1}: ${sq(s.title).slice(0, 40)}`, s.body) }));
  const titled = sections.map((s, i) => ({ ...s, title: fix(`section ${i + 1} title`, s.title, { short: true }) || `Section ${i + 1}` })).map(s => ({ ...s, body: s.body || 'This section was removed by the consistency check: what it said did not match the core.' }));
  let subject = fix('subject', issue.subject, { short: true });
  if (!sq(subject)) subject = `The desk edition${date ? `, ${dayWords(date)}` : ''}${facts.risk?.word ? `: core risk state ${facts.risk.word}` : ''}`;
  const ideas = (issue.ideas ?? []).map(i => ({ ...i, why: fix(`idea ${i.instrument}`, i.why) }));
  const next = { ...issue, subject: subject.replace(/\.$/, ''), standfirst: standfirst || (facts.risk?.line ?? ''), sections: titled, ideas };
  const remaining = contradictions(issueParts(next), facts);
  const note = correctionNote({ found, corrected, removed, remaining }, `${what}${date ? ` ${date}` : ''}`, 'The issue was sent.');
  return { issue: next, found, corrected, removed, remaining, changed: true, note: note.slice(0, 1800) };
}

/** A story's texts as parts (thesis, each story, the against line and the question). */
export function storyParts(story) {
  return [['thesis headline', story?.thesis?.headline], ['thesis', story?.thesis?.say], ...(story?.stories ?? []).flatMap((s, i) => [[`story ${i + 1} title`, s?.title], [`story ${i + 1}: ${sq(s?.title).slice(0, 40)}`, s?.say]]),
    ['against', story?.against], ['question', story?.question]].filter(p => sq(p[1]));
}
/** A Letter edition's printed texts as parts: the standfirst, each scene's text, and the Editor's fields when it has them. */
export function editionParts(e) {
  const ed = e?.editor ?? null;
  return [...(Array.isArray(e?.standfirst) ? e.standfirst.map((t, i) => [`standfirst ${i + 1}`, t]) : [['standfirst', e?.standfirst]]),
    ...(e?.sections ?? []).flatMap(s => (s.items ?? []).map(i => [`scene ${s.id}/${i.id ?? i.title}`, i.text])),
    ...(ed ? editorParts(ed) : [])].filter(p => typeof p[1] === 'string' && sq(p[1]));
}
/** The Editor's surviving fields as parts. */
export function editorParts(f) {
  return [['editor headline', [f?.headline, f?.dek].filter(Boolean).join('. ')], ...(f?.three ?? []).map((x, i) => [`editor three ${i + 1}`, [x.title, x.text, x.watch].filter(Boolean).join('. ')]),
    ['editor story', f?.story ? [f.story.title, f.story.text, ...(f.story.cards ?? []).map(c => `${c.title}. ${c.text}`)].filter(Boolean).join(' ') : ''],
    ...Object.entries(f?.chapters ?? {}).map(([id, c]) => [`editor chapter ${id}`, `${c.title ?? ''}. ${c.text}`]), ['editor follow-up', f?.followUp?.answer], ['editor word', f?.word?.text], ['editor chart', f?.chart?.caption]].filter(p => sq(p[1]));
}
