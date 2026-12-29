// js/deskFactCheck.js: is what the desk's text says true of the numbers it was given? PURE, code only, no model call. Tested in js/deskFactCheck.test.mjs.
//
// WHY (terminal review, 2026-12-25): one morning's commentary gave the euro the pound's carry (+0.73), called a franc carry of -1.85 "dollar-negative", read a 5.39 PERCENT
// range as "5.39-hour", called credit calm at the 92nd percentile of its year, said "bullish for the dollar" under a call bullish the New Zealand dollar, called a negative
// push positive, and gave "new positioning" as the cause of changes nobody had given it a cause for. The central-bank board called a hike a "cut".
//
// WHAT IT IS NOT: a second copy of the checks that exist. Numbers the core holds (policy rates, 2-year yields and gaps, the VIX) go through helixConsistency sentenceIssues,
// the sources of a number through claimsCheck sourced(). This file adds what those do not know: the market a figure belongs to, the sign it carries, the unit it had.
//
// HOW IT IS USED: js/deskPublic.js drops a failing clause as the public book is built, and a text with nothing left becomes a plain data line. The stored run keeps every
// word (the scored record), and beside them run.textCheck: what failed, and why. A clause is judged only on facts that are held: no fact, no verdict.
import { currenciesIn, sentenceIssues } from './jarvis/helixConsistency.js';
import { numbersIn, sourced, sourceNumbers } from './claimsCheck.js';
import { sentences } from './deskPlain.js';
import { roundBp } from './terminal/bpRound.js';

export const FACT_CHECK_VERSION = 1;
const fin = Number.isFinite, sg = (v, d = 2) => `${v > 0 ? '+' : ''}${(+v).toFixed(d)}`;
const ordinal = n => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
const NAME = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', CAD: 'the Canadian dollar', CHF: 'the franc' };
// adjectives the currency matcher of helixConsistency does not carry ("Swiss carry", "Australia's labour score")
const ADJ = [['AUD', /\bAustralia(?:n|'s)?\b(?! dollar)/gi], ['NZD', /\bNew Zealand(?:'s)?\b(?! dollar)/gi], ['CAD', /\bCanad(?:a|ian)(?:'s)?\b(?! dollar)/gi], ['CHF', /\bSwiss\b(?! franc)|\bSwitzerland\b/gi], ['JPY', /\bJapan(?:ese|'s)?\b/gi],
  ['GBP', /\b(?:UK|British|Britain)(?:'s)?\b/gi], ['EUR', /\beuro[- ]area\b/gi]];
/** The currency named last before `at` (the subject a figure belongs to), or null. */
function subjectAt(s, at) {
  let t = s.slice(0, at).replace(/\b(?:dollar|[A-Z]{3})[- ](?:negative|positive|support\w*)\b/gi, m => ' '.repeat(m.length)), best = null, pos = -1;
  const all = [['AUD', /\b(?:australian dollars?|aussie|AUD)\b/gi], ['NZD', /\b(?:new zealand dollars?|kiwi|NZD)\b/gi], ['CAD', /\b(?:canadian dollars?|loonie|CAD)\b/gi], ...ADJ,
    ['CHF', /\b(?:francs?|swissie|CHF)\b/gi], ['JPY', /\b(?:yen|JPY)\b/gi], ['GBP', /\b(?:sterling|pounds?|GBP)\b/gi], ['EUR', /\b(?:euros?|EUR)\b/gi], ['USD', /\b(?:dollars?|greenback|USD)\b/gi]];
  for (const [c, re] of all) t = t.replace(re, (m, ...a) => { const i = a.at(-2); if (i > pos) { pos = i; best = c; } return ' '.repeat(m.length); });
  return best;
}
/** Every currency a clause names, adjectives included. */
const namesIn = s => new Set([...currenciesIn(s), ...ADJ.filter(([, re]) => { re.lastIndex = 0; return re.test(s); }).map(([c]) => c)]);
const legs = m => (/^[A-Z]{6}$/.test(m ?? '') && CCYS.includes(m.slice(0, 3)) && CCYS.includes(m.slice(3)) ? [m.slice(0, 3), m.slice(3)] : null);
const same = (raw, v) => { const n = String(raw).replace(/[−]/g, '-').replace(/^\+/, ''), d = (n.split('.')[1] ?? '').length; return fin(v) && Math.abs(Number(n) - v) <= 0.5 * 10 ** -d + 1e-9; };

/** The clauses of a text: sentences, and inside a sentence the parts between semicolons (each stands on its own). */
export const clausesOf = text => sentences(text).flatMap(s => { const p = s.split(/;\s+/); return p.map((x, i) => (i < p.length - 1 ? { t: x, end: ';' } : { t: x, end: '' })); });

// ───────────────────────── the checks ─────────────────────────
// 1. A factor score belongs to its currency: "carry +0.73" said of the euro is the pound's.
const Z = '([+−-]\\d\\.\\d{1,2})(?![\\d%]|\\s?(?:%|bp|bn|percent|basis))';
const GAP = '(?:\\s+(?:score|input|reading|factor|z))?(?:\\s+(?:is|at|of))?\\s+';
const FACTORS = [
  ['carry', '(?<!\\breal )carry', 'carry'], ['surprise', '(?:data )?surprise(?: composite)?', 'data surprise'], ['priceMom', 'price momentum', 'price momentum'], ['ratesMom', 'rates? momentum', 'rates momentum'],
  ['composite', '(?:factor|scorecard factor) composite', 'factor composite'], ['scorecard', 'macro (?:scorecard|score)(?: (?:composite|last|weakest))?', 'macro scorecard'],
].map(([key, rx, label]) => ({ key, label, after: new RegExp(`\\b${rx}${GAP}${Z}`, 'gi'), before: key === 'composite' || key === 'scorecard' ? null : new RegExp(`${Z}\\s+(?:${rx})\\b(?: (?:input|score))?`, 'gi') }));
function factorIssue(s, ctx) {
  const F = ctx.facts?.factors; if (!F) return null;
  for (const f of FACTORS) for (const re of [f.after, f.before]) for (const m of re ? s.matchAll(re) : []) {
    const c = subjectAt(s, m.index + m[0].length) ?? ctx.ccy; if (!c) continue;
    const own = F[c]?.[f.key]; if (!fin(own) || same(m[1], own)) continue;
    const whose = CCYS.find(x => x !== c && same(m[1], F[x]?.[f.key]));
    if (whose && namesIn(s).has(whose)) continue;   // "a weak euro and the weakest macro scorecard at -0.29 leave Australia ...": its owner is in the clause, only later
    return { rule: 'wrong-market', found: `${f.label} ${m[1]} said of ${NAME[c]}`, held: `${NAME[c]}'s ${f.label} is ${sg(own)}${whose ? `; ${m[1]} is ${NAME[whose]}'s` : ''}` };
  }
  return null;
}
// 2. What a currency's carry means for the dollar: low carry is a mark against that currency, so it favours the dollar.
function carrySign(s, ctx) {
  const m = /\bcarry\b[^.;]{0,25}?([+−-]\d\.\d+)[^.;]{0,15}?\b(?:is |= ?)(dollar|USD|[A-Z]{3})[- ](positive|negative)\b/i.exec(s); if (!m) return null;
  const c = subjectAt(s, m.index) ?? ctx.ccy, v = Number(m[1].replace('−', '-')); if (!c || c === 'USD' || !v) return null;
  const word = /positive/i.test(m[3]) ? 1 : -1, usd = /dollar|USD/i.test(m[2]);
  return (usd ? -Math.sign(v) : Math.sign(v)) === word ? null : { rule: 'wrong-sign', found: `${NAME[c]}'s carry of ${m[1]} called ${m[2]}-${m[3]}`, held: `carry ${v < 0 ? 'below' : 'above'} the average counts ${v < 0 ? 'against' : 'for'} ${NAME[c]}` };
}
// 3. The site's lean names the right side: +0.15 on NZDUSD is bullish the New Zealand dollar.
function leanIssue(s, ctx) {
  const k = ctx.kept, L = legs(ctx.market); if (!k || !fin(k.score) || Math.abs(k.score) < 0.05 || !/\b(?:site|lean|leans)\b/i.test(s)) return null;
  const want = Math.sign(k.score);
  const fail = said => ({ rule: 'wrong-side', found: said, held: `the site's score is ${sg(k.score, 3)}, ${want > 0 ? 'bullish' : 'bearish'} ${L ? NAME[L[0]] : 'this market'}` });
  const to = L ? /\b(?:site's (?:untested )?lean|untested lean) is (?:\w+ )?(bullish|bearish) (?:for|on) (the [\w ]*?(?:dollar|euro|yen|pound|sterling|franc)|sterling)\b/i.exec(s) : null;
  if (to) { const c = currenciesIn(to[2])[0]; if (c && L.includes(c) && (/bullish/i.test(to[1]) ? 1 : -1) * (c === L[0] ? 1 : -1) !== want) return fail(to[0]); return null; }
  const w = /\b(?:untested|modest|mild|slight|site's) (?:untested |modest |mild )?(bullish|bearish) lean\b|\b(?:site's (?:untested )?lean|untested lean) is (?:\w+ )?(bullish|bearish)\b(?! for| on the)/i.exec(s);
  if (w && (/bullish/i.test(w[1] ?? w[2]) ? 1 : -1) !== want) return fail(w[0]);
  return null;
}
// 4. A layer pushes the way its number says. Only the layers handed to the model with a number are judged.
const layerRx = name => new RegExp(`\\b${name.toLowerCase().split(/\s+and\s+/).map(w => w.replace(/s$/, 's?')).join('[- ]and[- ]')}\\b`, 'i');
function layerIssue(s, ctx) {
  const T = (ctx.kept?.topLayers ?? []).filter(l => fin(l.contribution) && l.contribution !== 0), L = legs(ctx.market); if (!T.length) return null;
  const fail = (l, said) => ({ rule: 'wrong-sign', found: `${l.name} said to be ${said}`, held: `${l.name} contributes ${sg(l.contribution, 3)}` });
  for (const part of s.split(/,\s+(?=while|but|though|with)|\b(?:while|but|though|whereas)\b/i)) for (const l of T) {
    const rx = layerRx(l.name).source, sgn = Math.sign(l.contribution);
    const adj = new RegExp(`\\b(positive|negative) ${rx}`, 'i').exec(part) ?? new RegExp(`${rx}(?: contribution)? (?:is|are|reads?) (?:\\w+ )?(positive|negative)\\b`, 'i').exec(part);
    if (adj && (/positive/i.test(adj[1]) ? 1 : -1) !== sgn) return fail(l, adj[1].toLowerCase());
    // "data surprises and macro and value lean against the dollar": every layer named before the verb, back to the last comma
    const v = new RegExp(`${rx}(?: and [\\w ]+?)?\\s+(?:only )?(?:leans?|points?|push(?:es)?|pulls?|tilts?)\\s+(?:\\w+ly |mildly |a little )?(up|down|higher|lower|toward|towards|against)(?: (the [\\w ]*?(?:dollar|euro|yen|pound|franc)|sterling))?\\b`, 'i').exec(part);
    if (!v) continue;
    const w = v[1].toLowerCase(), c = v[2] ? currenciesIn(v[2])[0] : null;
    const said = /up|higher/.test(w) ? 1 : /down|lower/.test(w) ? -1 : c && L?.includes(c) ? (w === 'against' ? -1 : 1) * (c === L[0] ? 1 : -1) : null;
    if (said != null && said !== sgn) return fail(l, `${v[1]}${v[2] ? ` ${v[2]}` : ''}`);
  }
  return null;
}
// 5. A range is a percent, never a time.
const unitIssue = s => { const m = /\b(\d+(?:\.\d+)?)[- ]hours?\b[^.;]{0,25}\brange\b/i.exec(s); return m && m[1].includes('.') ? { rule: 'wrong-unit', found: `a range of ${m[1]} hours`, held: `${m[1]} is a percent: the forecast range has no length in time` } : null; };
// 6. Credit is calm when its spread is low against its own year (the same half-way line helixConsistency holds spoken text to).
function creditIssue(s, ctx) {
  const c = ctx.facts?.core?.credit; if (!fin(c?.pct) || c.pct <= 50 || /\b(?:would|if|could|not|no longer)\b/i.test(s)) return null;
  const m = /\b(?:calm|benign|easy|tight|quiet|compressed|relaxed)(?: \w+)? credit\b|\bcredit(?: spreads?)? (?:is|are|stays?|remains?|looks?) (?:calm|benign|easy|tight|quiet|compressed|relaxed)\b/i.exec(s);
  return m ? { rule: 'credit', found: m[0], held: `the high-yield spread is at the ${ordinal(c.pct)} percentile of ${c.pctWindow ?? 'its year'}` } : null;
}
// 7. Moves priced are the futures path's, not the 2-year yield less the policy rate.
function pricedIssue(s, ctx) {
  for (const m of s.matchAll(/\b(\d+(?:\.\d)?) (?:priced )?(?:Fed |ECB |BoE |BoC |BoJ |RBA |SNB )?(hikes|cuts)(?: (?:are |is )?priced)?\b/gi)) {
    if (!/priced/i.test(m[0]) || !m[1].includes('.')) continue;
    const c = /\bFed\b/.test(m[0]) ? 'USD' : subjectAt(s, m.index) ?? ctx.ccy, P = ctx.facts?.priced?.[c]; if (!P?.length) continue;
    const v = Number(m[1]) * (/cuts/i.test(m[2]) ? -1 : 1);
    if (!P.some(bp => Math.abs(v - bp / 25) <= 0.1)) return { rule: 'wrong-number', found: m[0], held: `the futures price ${P.map(bp => sg(bp / 25, 1)).join(' / ')} quarter-point moves along the path` };
  }
  return null;
}
// 8. A cause nobody supplied: the change flag is handed over without a reason.
const causeIssue = s => (/\bchanged? since the last (?:snapshot|session|run)\b[^.;]{0,20}\b(?:reflects?|comes from|is due to|because|driven by)\b/i.test(s) ? { rule: 'no-source', found: 'a reason for the change', held: 'the desk was told the call changed, not why' } : null);
// 9. The desk having no side is not evidence, and a firm dollar does not argue against a bearish gold call.
function logicIssue(s, ctx) {
  if (/\bdesk with no side\b|\bleft the desk\b[^.;]{0,20}\bside\b/i.test(s)) return { rule: 'no-source', found: 'the desk having no side, given as evidence', held: 'it says nothing about the market' };
  if (['GOLD', 'SILVER', 'PLATINUM', 'PALLADIUM'].includes(ctx.market) && fin(ctx.kept?.score) && ctx.kept.score < 0 && /\bdollar (?:is|stays|remains) (?:firm|strong|bid)\w*\b[^.;]{0,30}\bargues? against\b(?! (?:gold|silver|platinum|the metal|it))/i.test(s))
    return { rule: 'wrong-side', found: 'a firm dollar said to argue against a bearish call', held: 'a firm dollar goes with a lower metal price: it argues for the call' };
  return null;
}
// 10. A 2-year gap or policy gap that is another currency's.
function gapIssue(s, ctx) {
  // The policy gap is also in the core facts (each bank's policy rate): a run whose pack held no policy-rates feed is still judged (site review, 2026-12-27: the 25 December
  // book kept "the dollar holds a 71bp policy gap" for that reason; 71bp was the US 2-year less the fed funds rate, which the regime feed also called a policy gap).
  const R = ctx.facts?.core?.rates?.ccys, us = R?.USD?.policy, G0 = ctx.facts?.gaps ?? {};
  const G = Object.fromEntries(CCYS.map(c => [c, { ...(G0[c] ?? {}), ...(!(G0[c]?.policy ?? []).length && fin(us) && fin(R?.[c]?.policy) && c !== 'USD' ? { policy: [roundBp((R[c].policy - us) * 100)] } : {}) }]));
  if (!ctx.facts?.gaps && !fin(us)) return null;
  for (const m of s.matchAll(/\b(?:(policy)|2y|two-year|2-year)(?: yield)? gap\b[^.;,\d]{0,30}?([+−-]?\d+(?:\.\d+)?) ?bp|\b(\d+(?:\.\d+)?) ?bp (policy|2y|two-year|2-year)(?: yield)? gap\b/gi)) {
    const raw = (m[2] ?? m[3]).replace(/^[+−-]/, ''), kind = /policy/i.test(m[1] ?? m[4] ?? '') ? 'policy' : 'y2';
    // "the dollar holds a 71bp policy gap" on a EUR/USD card: the gap is the other leg's (site review, 2026-12-27: that line passed because its subject was the dollar)
    const sub = subjectAt(s, m.index) ?? ctx.ccy, L = legs(ctx.market), c = sub && sub !== 'USD' ? sub : L?.includes('USD') ? L.find(x => x !== 'USD') : sub; if (!c || c === 'USD') continue;
    const own = G[c]?.[kind] ?? []; if (!own.length || own.some(v => same(raw, Math.abs(v)))) continue;
    const whose = CCYS.find(x => x !== c && x !== 'USD' && (G[x]?.[kind] ?? []).some(v => same(raw, Math.abs(v))));
    if (whose && !namesIn(s).has(whose)) return { rule: 'wrong-market', found: `a ${raw}bp ${kind === 'policy' ? 'policy' : '2-year'} gap said of ${NAME[c]}`, held: `${raw}bp is ${NAME[whose]}'s` };
    // a policy gap is one number (the two policy rates): a figure more than 13bp from it (the Fed's range is 25bp wide, so either bound is allowed) is wrong, whoever's it is.
    // Only when the clause names no other currency of ours: "the 72bp policy gap to Australia" on a euro card is Australia's to be judged on.
    if (kind === 'policy' && !whose && !own.some(v => Math.abs(Number(raw) - Math.abs(v)) <= 13) && ![...namesIn(s)].some(x => x !== c && x !== 'USD'))
      return { rule: 'wrong-number', found: `a ${raw}bp policy gap said of ${NAME[c]}`, held: `${NAME[c]}'s policy rate is ${Math.abs(own[0])}bp ${own[0] < 0 ? 'below' : 'above'} the Fed's` };
  }
  return null;
}
const CORE_KINDS = ['policy-rate', 'yield-2y', 'gap-2y', 'yield-10y', 'vix'];
function coreIssue(s, ctx) {
  if (!ctx.facts?.core) return null;
  // a yield two or three basis points off is the print of the day before, which another feed handed over: a date, not an invention
  const x = sentenceIssues(s, ctx.facts.core, {}).find(i => CORE_KINDS.includes(i.kind) && !(/^yield/.test(i.kind) && Math.abs(Number(i.raw) - parseFloat(i.core)) <= 0.03 + 1e-9));
  return x ? { rule: 'wrong-number', found: x.found, held: String(x.core) } : null;
}
/**
 * One clause against what is held. ctx = { market, ccy, kept (the site's row for the market), facts }.
 * Returns null (nothing held contradicts it) or { rule, found, held }.
 */
export function checkClause(s, ctx = {}) {
  if (ctx.facts?.unsourced?.includes(s)) return { rule: 'no-source', found: 'a figure in none of the inputs', held: 'not in the Desk Pack or the scorecards' };
  return unitIssue(s) ?? creditIssue(s, ctx) ?? factorIssue(s, ctx) ?? carrySign(s, ctx) ?? leanIssue(s, ctx) ?? layerIssue(s, ctx) ?? pricedIssue(s, ctx) ?? causeIssue(s) ?? logicIssue(s, ctx) ?? gapIssue(s, ctx) ?? coreIssue(s, ctx);
}
/** A text with its failing clauses taken out: { text, failed: [{ text, rule, found, held }] }. */
export function checkText(text, ctx = {}) {
  const failed = [], kept = [];
  for (const c of clausesOf(text)) { const bad = checkClause(c.t, ctx); if (bad) failed.push({ text: c.t.slice(0, 400), ...bad }); else kept.push(c); }
  if (!failed.length) return { text: String(text ?? ''), failed };
  // what is left reads as sentences: a clause that lost its neighbour ends with a full stop and starts with a capital
  const out = kept.map((c, i) => { const s = `${c.t[0].toUpperCase()}${c.t.slice(1)}`.replace(/[;,:\s]+$/, ''); return /[.!?]$/.test(s) ? s : `${s}.`; }).join(' ');
  return { text: out, failed };
}

// ───────────────────────── the facts, and the data line that stands in ─────────────────────────
/** A currency's plain data line, from held facts only ('' when none is held). */
export function currencyLine(ccy, facts) {
  const r = facts?.core?.rates?.ccys?.[ccy], f = facts?.factors?.[ccy], P = [];
  if (r?.bank && fin(r.policy)) P.push(`${r.bank} policy rate ${r.policy}%`);
  if (fin(r?.gap)) P.push(`2-year yield ${Math.abs(r.gap)}bp ${r.gap < 0 ? 'below' : 'above'} the US${r.gapDate ? ` on ${r.gapDate}` : ''}`);
  if (fin(f?.composite)) P.push(`factor composite ${sg(f.composite)}`);
  if (fin(f?.scorecard)) P.push(`macro scorecard ${sg(f.scorecard)}`);
  return P.length ? `${P.join('; ')}.` : '';
}
const feed = (pack, skill, id) => { const s = pack?.skills?.[skill]; return (s?.feeds ?? s)?.[id]?.data ?? null; };
/** The facts a run's text is held to, small enough to store with it. fxf = /api/fx-factors, pack = the Desk Pack, core = helixConsistency coreFacts. */
export function factsFor({ pack = null, fxf = null, core = null } = {}) {
  const factors = {}, gaps = {}, priced = {};
  const put = (c, k, v) => { if (CCYS.includes(c) && fin(v)) (factors[c] ??= {})[k] = +v.toFixed(3); };
  for (const r of fxf?.rows ?? []) { for (const k of ['carry', 'surprise', 'priceMom', 'ratesMom']) put(r.ccy, k, r.factors?.[k]?.z); put(r.ccy, 'composite', r.composite?.z); }
  for (const r of feed(pack, 'macro_economy', 'macro-scorecard')?.ranked ?? []) put(r.ccy, 'scorecard', r.composite);
  const gap = (c, k, ...v) => { const a = v.filter(fin); if (a.length) ((gaps[c] ??= {})[k] ??= []).push(...a); };
  for (const r of feed(pack, 'yields_curve', 'global-yields')?.rows ?? []) gap(r.ccy, 'y2', r.gapToUs, r.gapChg20d);
  for (const [c, r] of Object.entries(core?.rates?.ccys ?? {})) gap(c, 'y2', r.gap, r.gapC1, r.gapC5, r.gapC20);
  for (const [c, v] of Object.entries(feed(pack, 'rates_cb', 'policy-rates')?.spreadToUsdBp ?? {})) gap(c, 'policy', v);
  for (const [c, b] of Object.entries(feed(pack, 'rates_cb', 'cb-expectations')?.banks ?? {})) { const a = [b.m3?.bp, b.m6?.bp, b.m12?.bp].filter(fin); if (a.length) priced[c] = a; }
  for (const [c, r] of Object.entries(core?.rates?.ccys ?? {})) if (fin(r.priced?.m12Bp)) (priced[c] ??= []).push(r.priced.m12Bp);
  return { v: FACT_CHECK_VERSION, factors: Object.keys(factors).length ? factors : null, gaps: Object.keys(gaps).length ? gaps : null, priced, core };
}
/** The texts of a book that state facts: [{ where, text, ctx }]. "What would change it" and "timing" are conditions, so their figures are not looked up in the inputs. */
export function bookTexts(book, kept, facts) {
  const out = [], calls = kept?.calls ?? {};
  for (const [c, v] of Object.entries(book?.currencies ?? {})) if (v?.why) out.push({ where: c, field: 'why', text: v.why, ctx: { ccy: c, facts }, states: true });
  for (const [n, v] of Object.entries(book?.instruments ?? {})) for (const f of ['explains', 'agreeWhy', 'wouldChange', 'timing']) if (v?.[f]) out.push({ where: n, field: f, text: v[f], ctx: { market: n, kept: calls[n] ?? null, facts }, states: f === 'explains' || f === 'agreeWhy' });
  return out;
}
/**
 * The whole book, once, when the run is saved. sources = the text of everything the model was handed (the pack, the scorecards): a figure with two or more significant
 * decimals that is in none of it is an invention. Returns { facts (what the public book is checked against), record: { v, at, clauses, failed } }.
 */
export function checkBook({ book, kept, facts, sources = null, now = null }) {
  const F = { ...facts }, src = sources ? sourceNumbers(sources) : null; let clauses = 0;
  if (src) F.unsourced = bookTexts(book, kept, F).filter(x => x.states).flatMap(x => clausesOf(x.text)).filter(c => numbersIn(c.t).some(n => /\.\d/.test(n.raw) && !sourced(n, src) && !sourced({ ...n, raw: n.raw.replace(/0+$/, '').replace(/\.$/, '') }, src))).map(c => c.t);
  const failed = bookTexts(book, kept, F).flatMap(x => { clauses += clausesOf(x.text).length; return checkText(x.text, x.ctx).failed.map(f => ({ where: x.where, field: x.field, ...f })); });
  return { facts: F, record: { v: FACT_CHECK_VERSION, at: now, clauses, failed } };
}
