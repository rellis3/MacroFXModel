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
//
// coreFacts() gathers the day's facts from the core envelopes; factsPrompt() is the block a writer is given; contradictions() checks a text;
// correct() applies the deterministic corrections (the core's risk sentence, credit sentence, range figure, rate figure) and removes what cannot be
// corrected. The story build treats a contradiction as a refusal reason; the desk newsletter is corrected and still sent (it is never blocked).
// Pure: no fetch, no clock. Browser-safe (the broadcast's tone and ranges scenes import riskFact and rangeFacts). Tested in helixConsistency.test.mjs.
import { storyLineClaims, eventCause, creditFact, quotesLine, CREDIT_TRIGGER, dayWords } from './helixStoryCore.js';

export const CONSISTENCY_VERSION = 1;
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
  return { word, score, closes, issued: d.issue?.date ?? null, stale: !!env.stale, staleWhy: env.staleWhy ?? null, alarm: d.alarm?.level ?? null, line };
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
export function rangeFacts(env) {
  const d = env?.data ?? null; if (!d?.instruments || env.ok === false) return null;
  const rows = {};
  for (const [k, v] of Object.entries(d.instruments)) if (fin(v?.hl_p50) && v.hl_p50 > 0) rows[k] = { p50: v.hl_p50, p75: fin(v.hl_p75) ? v.hl_p75 : null };
  // which line the forecast was made with, only when it was stamped (js/core/rangeLine.js; the switch is off since it was built): the markets left on the older one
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
      y2: fin(c?.y2?.level) && !c.y2.stale ? c.y2.level : null, y2Date: c?.y2?.date ?? null, gap: c?.gap?.ok !== false && fin(c?.gap?.bp) ? c.gap.bp : null, gapDate: c?.gap?.date ?? null };
    if (o.policy != null || o.y2 != null) ccys[k] = o;
  }
  return { asOf: env.asOf ?? null, stale: !!env.stale, ccys };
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
 * check is then skipped. Returns { v, date, risk, credit, ranges, rates, grades }.
 */
export function coreFacts({ date = null, risk = null, credit = null, vf = null, rates = null, book = null, biasCall = null, size = null, nqRates = null, jobs = null, now = null } = {}) {
  const sz = size?.ok && size.data?.line ? { line: `${size.data.line}. ${size.data.words}`, on: size.data.on, n: size.data.n, stale: !!size.stale } : null;
  const nq = nqRates?.ok && !nqRates.stale && nqRates.data?.line ? { line: `${nqRates.data.line}.`, sharePct: nqRates.data.sharePct, date: nqRates.data.date } : null, jb = jobsFacts(jobs, now);
  return { v: CONSISTENCY_VERSION, date, risk: riskFact(risk), credit: creditFact(credit), ranges: rangeFacts(vf), rates: ratesFacts(rates), grades: gradeFacts(book) ?? gradeFactsFromCalls(biasCall),
    ...(sz ? { size: sz } : {}), ...(nq ? { nqRates: nq } : {}), ...(jb.length ? { jobs: jb } : {}) };
}
export const JOBS_DAYS = 3;
/** The employment reports that printed in the last three days, from /api/jobs-read ({ countries: { US: [{ at, text, score, word, ccy }] } }): [{ ccy, date, line }], newest first. [] without a clock. */
export function jobsFacts(payload, now = null) {
  if (!payload?.countries || !fin(now)) return [];
  return Object.values(payload.countries).map(l => l?.[0]).filter(r => r?.text && now - Date.parse(r.at) >= 0 && now - Date.parse(r.at) <= JOBS_DAYS * 864e5)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map(r => ({ ccy: r.ccy ?? r.country, date: String(r.at).slice(0, 10), score: r.score, line: `${sq(r.text)} Printed ${dayWords(r.at)}.` }));
}

const GRADE_WORD = { V: 'validated rule', U: 'untested lean', '-': 'no view' };
/** The facts as plain lines (for a fact base whose numbers a writer may quote): the risk sentence, the credit sentence, the range sentence, a rates line per currency. */
export function factLines(facts) {
  if (!facts) return [];
  const R = Object.entries(facts.rates?.ccys ?? {}).map(([k, c]) => `${k}: policy rate ${c.policy ?? 'n/a'} percent${c.policyAsOf ? ` as of ${c.policyAsOf}` : ''}${c.y2 != null ? `; 2-year yield ${c.y2} percent on ${c.y2Date}` : ''}${c.gap != null ? `; 2-year gap to the dollar ${c.gap} basis points on ${c.gapDate}` : ''}.`);
  return [facts.risk?.line, facts.credit?.line, rangeLine(facts.ranges), ...R, facts.size?.line, facts.nqRates?.line, ...(facts.jobs ?? []).map(j => j.line)].filter(Boolean);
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
  if (facts.credit?.line) L.push(`- Credit: either do not mention credit, or include this sentence word for word and add no description of your own (no "tight", "wide", "widening", "improving"): "${facts.credit.line}"`);
  const rl = rangeLine(facts.ranges); if (rl) L.push(`- Ranges: a day's expected high-to-low range is the forecast median day range, with its date, and no other figure. ${rl}`);
  const R = Object.entries(facts.rates?.ccys ?? {});
  if (R.length) L.push(`- Rates (core rates-read${facts.rates.stale ? ', flagged stale' : ''}): ${R.map(([k, c]) => `${k}${c.policy != null ? ` policy rate ${c.policy}%${c.policyAsOf ? ` (${c.policyAsOf})` : ''}` : ''}${c.y2 != null ? `, 2-year ${c.y2}%${c.y2Date ? ` (${c.y2Date})` : ''}` : ''}${c.gap != null ? `, 2-year gap to USD ${c.gap} bp${c.gapDate ? ` (${c.gapDate})` : ''}` : ''}`).join('; ')}. A policy rate, a 2-year yield or a 2-year gap is said as written here, with its date, or left out.`);
  if (facts.size?.line) L.push(`- Bigger-day signals (tested, size only, never which way): "${facts.size.line}"${facts.size.stale ? ' The closes are old: say so or leave it out.' : ''} Say how many are on, with the date of the closes, or leave the topic out; none on is not a forecast of a quiet day.`);
  if (facts.nqRates?.line) L.push(`- Rates and the Nasdaq (context, never tested as a signal; the Nasdaq only, no other index): "${facts.nqRates.line}" Do not explain a Nasdaq move by rates against this line.`);
  for (const j of facts.jobs ?? []) L.push(`- Jobs report, ${j.ccy} (printed ${j.date}): "${j.line}" The score runs from -1, weaker than forecast, to +1, stronger: it describes the report as a whole, not what markets do next. If the report is mentioned, say it as this read does, mixed parts included.`);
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
const RISK_NOUN = /^[-\s]*(?:factor|case|facts|side|argument|counter\w*|camp|scenario|bets?|bucket|basket|exposure|trades?|currenc\w+|assets?|legs?|share|flags?|barometers?|days?|episodes?|ranking|(?:is |at |of )?[-+−]?\d)/i;
const RISK_NEG = /\b(?:not|no|never|neither|nor|without|rather than|instead of|isn't|is not|wasn't|nothing)\s+(?:\w+\s+){0,3}$/i;
function riskIssues(s, facts) {
  if (!facts.risk || quotesLine(s, facts.risk.line)) return [];
  const out = [];
  for (const m of s.matchAll(RISK_RX)) {
    const word = `risk-${m[1].toLowerCase()}`;
    if (word === facts.risk.word) continue;
    if (RISK_NOUN.test(s.slice(m.index + m[0].length)) || RISK_NEG.test(s.slice(0, m.index))) continue;
    out.push({ kind: 'risk-word', found: word, core: facts.risk.word ?? 'withheld', fix: 'risk-line' }); break;
  }
  return out;
}
const CREDIT_LABEL = /\b(?:tight(?:er|ening|ened)?|wide(?:r|ning|ned)?|widening|narrow(?:er|ing|ed)?|improv(?:ing|ed|es)|calm|stress(?:ed)?|elevated|compressed|blow(?:n|ing)? out|easing|eased|percentile|\d+(?:\.\d+)?\s*(?:bp|basis points?))\b/i;
function creditIssues(s, facts, st) {
  if (!facts.credit || !CREDIT_TRIGGER.test(s) || quotesLine(s, facts.credit.line)) return [];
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
const PCT = '(\\d+(?:\\.\\d+)?)\\s*(?:%|percent)';
function rangeIssues(s, facts) {
  const R = facts.ranges?.rows; if (!R || !RANGE_WORD.test(s) || !FORECAST_CUE.test(s) || (REALISED_CUE.test(s) && !STRONG_CUE.test(s))) return [];
  const out = [], big = /\b(?:one day in four|1 in 4|big[- ]day|75th|a quarter of days)\b/i.test(s);
  // which way round the sentence is written: "Nasdaq about 2.9%, gold about 2.9%" or "2.9% for the Nasdaq, 2.2% for the S&P" (two or more of the second form)
  const numberFirst = Object.values(RANGE_ALIAS).filter(a => new RegExp(`${PCT}\\s+(?:on|for)\\s+(?:the\\s+)?(?:${a})\\b`, 'i').test(s)).length >= 2;
  for (const [k, alias] of Object.entries(RANGE_ALIAS)) {
    const row = R[k]; if (!row) continue;
    // "<market> about 2.9%" (the forecast figure follows the name), and "runs past 3.6% on <market>" (the one-day-in-four figure precedes it)
    const after = new RegExp(`\\b(?:${alias})\\b(?:'s)?[^.;%\\d]{0,40}?${PCT}(?!\\s+of\\b)`, 'i').exec(s), before = new RegExp(`${PCT}\\s+(?:on|for)\\s+(?:the\\s+)?(?:${alias})\\b`, 'i').exec(s);
    for (const [m, isBefore] of (numberFirst ? [[before, true]] : [[after, false], ...(big ? [[before, true]] : [])])) {
      if (!m) continue;
      const raw = m[1], want = isBefore && big && !numberFirst ? row.p75 : row.p50, alt = big ? row.p75 : null;
      if (!fin(want) || agrees(raw, want) || (alt != null && agrees(raw, alt))) continue;
      out.push({ kind: 'range', market: k, found: `${raw}%`, core: `${want}% (forecast median day range${isBefore && big ? ', one day in four' : ''}${facts.ranges.date ? `, forecast for ${facts.ranges.date}` : ''})`, fix: 'number', raw, to: fmt(want, Math.max(1, dpOf(raw))), at: m.index + m[0].lastIndexOf(raw) });
    }
  }
  return out;
}

const ODDS = /\b(?:chance|probabilit\w+|odds|priced|pricing|likelihood|percentile)\b/i;
function ratesIssues(s, facts) {
  const C = facts.rates?.ccys; if (!C) return [];
  const out = [], seen = new Set();
  const push = (kind, ccy, raw, core, at, date) => { const key = `${kind}|${ccy}|${raw}`; if (seen.has(key)) return; seen.add(key); out.push({ kind, market: ccy, found: raw, core: `${core}${kind === 'gap-2y' ? ' bp' : '%'}${date ? ` (${date})` : ''}`, fix: 'number', raw, to: fmt(core, kind === 'gap-2y' ? Math.min(1, dpOf(String(core))) : Math.max(dpOf(raw), Math.min(3, dpOf(String(core))))), at }); };
  // a policy rate: "<bank> ... rate is|at|to 4.125%", "<bank> hiked|cut|held ... to|at 1.5%"
  const POL = new RegExp(`\\b(?:(?:policy|bank|cash|deposit|funds|target) rate|fed funds|target range|rates?|hik\\w+|rais\\w+|cut\\w*|lower\\w+|held|kept|left)\\b(?:[^.%]|\\.(?=\\d)){0,45}?\\b(?:is|are|at|to|of)\\s+(?:about |around |roughly )?${PCT}`, 'gi');
  for (const m of s.matchAll(POL)) {
    const ccy = nearest(BANK_RX, s, m.index + 1) ?? nearest(BANK_RX, s, m.index + m[0].length); if (!ccy || !C[ccy] || C[ccy].policy == null) continue;
    const raw = m[1], v = Number(raw), c = C[ccy], seg = s.slice(Math.max(0, m.index - 40), m.index + m[0].length + 25);
    if (v > 15 || ODDS.test(seg) || Math.abs(v - c.policy) > 3) continue;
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
      if (!agrees(raw, C[ccy].y2)) push('yield-2y', ccy, raw, C[ccy].y2, m.index + m[0].lastIndexOf(raw), C[ccy].y2Date);
    }
  }
  // a 2-year gap level in basis points: "<currency> two-year gap ... is|at|to -184 basis points"
  const GAP = new RegExp(`\\b${TWO}\\b[^.]{0,25}?\\bgap\\b(?:[^.]|\\.(?=\\d)){0,40}?\\b(?:is|at|of|to|sits at|stands at)\\s+(?:about |around |roughly )?(?:minus |[-−+])?(\\d+(?:\\.\\d+)?)\\s*(?:bp|basis points?)`, 'gi');
  for (const m of s.matchAll(GAP)) {
    const ccy = currenciesIn(s.slice(0, m.index + m[0].length)).find(c => c !== 'USD' && C[c]?.gap != null); if (!ccy) continue;
    const raw = m[1]; if (!agrees(raw, C[ccy].gap) && Math.abs(Number(raw) - Math.abs(C[ccy].gap)) < 150) push('gap-2y', ccy, raw, Math.abs(C[ccy].gap), m.index + m[0].lastIndexOf(raw), C[ccy].gapDate);
  }
  return out;
}

/** Words that claim strength of evidence. "Low conviction" understates, so it is not one; a bare "edge" ("the dollar's rate edge") is an advantage in a number, not a claim. */
export const CONVICTION_RX = /\b(?:high(?:est)?[- ]conviction|strong(?:est)?[- ]conviction|medium[- ]conviction|firm[- ]conviction|conviction (?:call|trade|view|long|short|idea)|(?:clear|proven|measured|tested|validated|reliable|real|statistical|durable|strong) edge|(?:has|have|with|carries) an edge|high[- ]confidence|validated (?:signal|rule|call|setup)|proven (?:signal|rule|setup)|reliable signal)\b/i;
function convictionIssues(s, facts) {
  const G = facts.grades?.grades; if (!G) return [];
  const m = CONVICTION_RX.exec(s); if (!m) return [];
  if (/\b(?:no|not|without|lacks?|never|isn't|is not|nothing like)\s+(?:a\s+|an\s+|any\s+)?$/i.test(s.slice(0, m.index))) return [];      // "no measured edge" is the grade's own wording
  // "validated rule" said of a market graded V is the book's own wording
  const named = marketsIn(s, Object.keys(G));
  if (named.length ? named.some(k => G[k] === 'V') : facts.grades.anyValidated) return [];
  const worst = named.length ? named.slice(0, 4).map(k => `${k} is ${GRADE_WORD[G[k]] ?? 'ungraded'}`).join(', ') : 'no market is graded validated rule today';
  return [{ kind: 'conviction', found: m[0], core: worst, fix: null }];
}
const causeIssues = (s, strict) => ((strict ? storyLineClaims(s) === 'cause' : eventCause(s)) ? [{ kind: 'cause', found: 'a move said to be caused by an event', core: 'timing is not a tested cause: say what moved and what printed in the same window', fix: null }] : []);

/** Every contradiction in one sentence. st carries what the whole text has already said (the credit line quoted). */
export function sentenceIssues(s, facts, st = {}) {
  return [...riskIssues(s, facts), ...creditIssues(s, facts, st), ...rangeIssues(s, facts), ...ratesIssues(s, facts), ...convictionIssues(s, facts), ...causeIssues(s, !!st.strictCause)];
}

/**
 * The contradictions between a Helix text and the day's core facts: [{ kind, where, sentence, found, core }]. `parts` = a string or [[where, text]].
 * Kinds: risk-word, credit, range, policy-rate, yield-2y, gap-2y, conviction, cause.
 * cause: every text is checked for the news read as a cause ("<moved> on|after <event>", "attacks pressure crude lower", "softness tied to ..."). strictCause adds
 * the story's whole verb list (pushed, drove, sent, because of ...): right for the spoken story, too wide for a text that is allowed to explain a mechanism.
 */
export function contradictions(parts, facts, { strictCause = false } = {}) {
  if (!facts) return [];
  const P = typeof parts === 'string' ? [['text', parts]] : (parts ?? []).filter(p => p && sq(p[1])), all = P.map(p => p[1]).join(' ');
  const st = { creditQuoted: !!facts.credit && quotesLine(all, facts.credit.line), strictCause }, out = [];
  for (const [where, text] of P) for (const s of sentencesOf(text)) for (const x of sentenceIssues(s, facts, st)) out.push({ kind: x.kind, where, sentence: s.slice(0, 240), found: x.found, core: x.core, ...(x.market ? { market: x.market } : {}) });
  return out;
}
/** A contradiction as one line ("risk-word in subject: says risk-on, the core says neutral"). */
export const issueLine = x => `${x.kind} in ${x.where}: "${String(x.sentence).slice(0, 110)}" (${x.kind === 'risk-word' ? `says ${x.found}, the core says ${x.core}` : x.kind === 'conviction' ? `"${x.found}", but ${x.core}` : x.kind === 'credit' ? 'credit without the core line' : x.kind === 'cause' ? 'a cause asserted' : `${x.found} is not the core's ${x.core}`})`;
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
  const corrected = [], removed = [], out = []; let touched = false;
  for (const s0 of sentencesOf(text)) {
    let s = s0, drop = null; const mark = corrected.length;
    for (let pass = 0; pass < 4 && !drop; pass++) {
      const xs = sentenceIssues(s, facts, st); if (!xs.length) break;
      const x = xs[0];
      if (x.fix === 'number') { const t = s.slice(0, x.at) + x.to + s.slice(x.at + x.raw.length); corrected.push({ kind: x.kind, from: s, to: t }); s = t; }
      else if (x.fix === 'risk-line' && short && facts.risk?.word && PHRASE_RX.test(s)) { const t = s.replace(PHRASE_RX, `core risk state ${facts.risk.word}`).replace(/^./, c => c.toUpperCase()); corrected.push({ kind: x.kind, from: s, to: t }); s = t; }
      else if (x.fix === 'risk-line' && facts.risk?.line && !st.riskSaid) { st.riskSaid = true; corrected.push({ kind: x.kind, from: s, to: facts.risk.line }); s = facts.risk.line; }
      else if (x.fix === 'credit-line' && !st.creditQuoted) { st.creditQuoted = true; corrected.push({ kind: x.kind, from: s, to: facts.credit.line }); s = facts.credit.line; }
      else drop = x;
    }
    if (!drop && sentenceIssues(s, facts, st).length) drop = sentenceIssues(s, facts, st)[0];
    if (drop) { corrected.length = mark; removed.push({ kind: drop.kind, sentence: s0 }); touched = true; continue; }      // a sentence that is removed was not corrected
    if (s !== s0) touched = true;
    if (facts.risk?.line && quotesLine(s, facts.risk.line)) st.riskSaid = true;
    out.push(s);
  }
  return { text: touched ? out.join(' ') : String(text ?? ''), corrected, removed };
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
export function correctIssue(issue, facts, { date = null } = {}) {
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
  const note = `Desk newsletter${date ? ` ${date}` : ''}: the consistency check found ${found.length} contradiction${found.length === 1 ? '' : 's'} with the core; ${corrected.length} corrected from the core, ${removed.length} sentence${removed.length === 1 ? '' : 's'} removed${remaining.length ? `, ${remaining.length} STILL THERE` : ''}. The issue was sent.`
    + (corrected.length ? `\nCorrected:\n${corrected.slice(0, 4).map(c => `- [${c.kind}] ${c.where}: "${sq(c.from).slice(0, 90)}" -> "${sq(c.to).slice(0, 90)}"`).join('\n')}` : '')
    + (removed.length ? `\nRemoved:\n${removed.slice(0, 6).map(c => `- [${c.kind}] ${c.where}: "${sq(c.sentence).slice(0, 120)}"`).join('\n')}` : '');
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
