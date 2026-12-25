// js/jarvis/helixStoryCore.js: THE STORY, the morning's argument for every published Helix programme (owner, 2026-12-07: "a level of analysis which traders would go, that's good").
// The model: Dennis Gartman's morning letter (one argument, cross-market, a voice) with MacNeil Curry's precision (exact levels and figures), from the Crown Macro Letter brief
// (education/intake/informational/crown/2026-12-06-crown-macro-letter-origin.md). Layer 5 (narrative) on the core: it reads ONLY the morning desk run's analyst reports, the one
// true analysis, and turns them into a publishable story: a thesis, three stories (each: what moved or where it sits, why, who is positioned, what is priced), the observable
// fact that would show the thesis is the wrong explanation, and an open question.
// PUBLISHED, SO DESCRIPTION ONLY (owner, 2026-12-04: no long/short on assets in videos or the podcast): the analysts' "impact" votes are never passed to the model, every
// line must pass the newsletter's forecast and advice tests (js/openingCheck.js fromDeskIsSafe) and every figure must be in the analysts' own text. No conditional levels
// ("above X, next Y" implies a strategy): a level is said with where price sits against it and what the hedging there does, never what to do at it.
// Pure: the prompt, the check and the reader. The server makes the call (server.js _hsBuild, GET /api/helix/story). Tested in js/jarvis/helixStoryCore.test.mjs.
import { fromDeskIsSafe } from '../openingCheck.js';

const TZ = 'Europe/London';
const ukDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: TZ });
const sq = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const words = s => sq(s).split(' ').filter(Boolean).length;

/** The markets a story may be about (the lead's markets; any other is said by name, with no chart). */
/** A story's longest spoken length. 130, not 110: a story that carries its mandatory context (credit, funding, basis) ran to 118 words and was dropped for it. */
export const STORY_MAX_WORDS = 130;
export const STORY_KEYS = ['NQ', 'SPX500', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'BRENT', 'WTI', 'DE30', 'UK100', 'BTCUSD'];

/**
 * The analysts' text the story may use: each analyst's headline and claims, with the evidence tag; never the "impact" votes (direction). run = the stored desk run.
 * Returns a plain-text block, which is also the fact base every figure is checked against.
 */
export function storyFacts(run) {
  const out = [];
  for (const [id, a] of Object.entries(run?.analysts ?? {})) {
    const r = a?.report; if (!a?.ok || !r) continue;
    const pts = (Array.isArray(r.points) ? r.points : []).map(p => sq(p?.claim)).filter(Boolean).slice(0, 8);
    if (!r.headline && !pts.length) continue;
    out.push(`## ${id}\n${sq(r.headline)}${pts.length ? `\n${pts.map(p => `- ${p}`).join('\n')}` : ''}`);
  }
  return out.join('\n\n');
}

export const STORY_SYSTEM = `You write the morning story for Helix, a public macro market briefing (video and podcast) for traders. The model is Dennis Gartman's morning letter: ONE argument about what stands out in markets and what is moving together, told across asset classes with a voice, plus MacNeil Curry's precision: exact figures and levels. Traders should read it and think "that's good": it tells them something they did not already know, joins the dots, and is exact.

You are given this morning's reports from a desk of analysts (positioning, options and dealer hedging, rates and central banks, yields, credit and funding, volatility, macro data, levels, events, global markets). Use only what they say.

THE LAW (this is published; UK rules on investment recommendations apply):
- Describe and explain. Never say which way a market will or should go, never imply a trade. No: buy, sell, long, short, bullish, bearish, upside, downside, likely, should, expect, breakout, fade, squeeze, extension, target, setup, opportunity, entry, stop, "you should", "we would". No "if it breaks X, next is Y".
- Dealer gamma is positioning, said as where it sits: "dealers are modelled short gamma below 1.0919" (say positive or negative, long or short gamma, never "breakout regime"). Do not say their hedging adds to, damps, pushes or speeds up moves: in the desk's tests gamma showed no range effect in currencies, and on equity indices long gamma only coincided with quieter days, partly because markets were rising.
- Do not assert a cause the reports do not show tested. Say what moved alongside what, "in the same window", "while", never "pushed", "drove", "is behind", "is repricing", "because of" or "sent", and never "X fell on Y" or "X rose after Y" for an event Y (say "X fell; in the same window, Y"). The argument is what stands out and what moved together, not what caused what.
- Long and short are only ever said with who holds them ("speculators are net short euro", "dealers are long gamma"), never on their own and never as something to do.
- A level is said with where price sits against it and what is there (an options wall, a gamma flip, a one-year low), never as a place to act.
- Every number must come from the reports, as written (you may round). No new numbers. Years and clock times are fine.
- Rates pricing (what futures price for a central bank) is a fact about the market, and is good to say.

Return JSON only:
{"thesis":{"headline":"at most 12 words: the one thing that matters this morning","say":"2 or 3 spoken sentences, 35 to 60 words: the argument, joining at least two asset classes"},
 "stories":[{"key":"one of ${STORY_KEYS.join('|')} or null","title":"at most 8 words","figure":"the one key number, as on screen, e.g. 92nd pct, 98%, 1.47x, 3646","figLabel":"at most 5 words saying what the figure is","say":"45 to 75 spoken words. In this order where the reports allow: where it sits or what moved; what moved with it; who is positioned and how (COT, dealers' gamma, options walls); what is priced (rates, implied vol against realised). Plain spoken English, numbers said once."}],
 "against":"one sentence: the observable fact that would show the thesis is the wrong explanation (an observation, not a price to act at)",
 "question":"one sentence: the open question this leaves for the week"}
Exactly three stories, on three different markets or themes, each adding something the thesis did not say. Spoken style: short sentences, no brackets, no abbreviations a voice would trip on (say "basis points", "percent", "Commitments of Traders").`;

// ── A NUMBER NEVER TRAVELS ALONE (owner, 2026-12-18) ──
// The 18 Dec story said "the Fed's reverse repo buffer is nearly empty" without saying reserves were steady, the Fed was buying bills, and
// SOFR's spell above the floor fell on mid-month tax dates: true, and misleading. So for each topic that went wrong that way, the core's
// own reads supply the context that must travel with the headline number, the prompt asks for it, and checkStory refuses a line that
// raises the topic without it. Inputs: /api/funding-read (its `plumbing` block and the basisTrade item), /api/credit-board, /api/xccy-basis.
const CCY_NAME = { EUR: 'euro', GBP: 'pound', JPY: 'yen', CHF: 'Swiss franc' };
const sgn = v => `${v >= 0 ? 'plus' : 'minus'} ${Math.abs(v)}`;
const nth = n => `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th'}`;
// ── ONE CREDIT LINE (owner, 2026-12-22: "Helix quotes the core, with the date") ──
// The 22 Dec run used four labels for credit ("still tight", "wide but improving", "tight and improving", "96th percentile ... reads widening") and two
// windows (15 bp tighter over five prints, 19 bp wider over 20 sessions) with neither stated. So the core's credit board supplies ONE sentence: the level,
// its percentile WITH ITS WINDOW, its change WITH ITS WINDOW, the date, and the level the desk calls stress. A Helix text that raises credit quotes it word
// for word or does not mention credit (missingContext below; js/jarvis/helixConsistency.js checks it in every output). No label word ("tight", "wide",
// "widening", "improving") is part of it: the board's own state word is left out on purpose, because "widening" is its name for a high percentile even
// when the spread is narrowing.
export const HY_ID = 'BAMLH0A0HYM2';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** '2026-12-21' -> '21 December' (said the same on the page and in the voice); anything else -> ''. */
export const dayWords = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? '')); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : ''; };
/** The core credit fact from /api/credit-board: { oas, pct, pctWindow, chg, chgWindow, asOf, stressBp, line }, or null when the board does not hold it. */
export function creditFact(credit) {
  const hy = (credit?.rows ?? []).find(r => r.id === HY_ID);
  if (!Number.isFinite(hy?.oas) || !Number.isFinite(hy?.chg20d) || !Number.isFinite(hy?.pctile1y)) return null;
  const stressBp = credit.stressFloorBp ?? 450, when = dayWords(hy.asOf), chg = Math.round(hy.chg20d * 10) / 10;
  const moved = chg === 0 ? 'unchanged over 20 sessions' : `${Math.abs(chg)} basis points ${chg > 0 ? 'wider' : 'tighter'} over 20 sessions`;
  const line = `US high-yield credit spread${when ? `, as of ${when}` : ''}: ${hy.oas} basis points, the ${nth(Math.round(hy.pctile1y))} percentile of the past year, ${moved}; the desk's stress line is ${stressBp} basis points.`;
  return { oas: hy.oas, pct: Math.round(hy.pctile1y), pctWindow: 'the past year', chg, chgWindow: '20 sessions', asOf: hy.asOf ?? null, stressBp, line };
}
/** Two texts compared as said: case, spacing and punctuation ignored; "basis points" = "bp", "percent" = "%" (the print clean-up writes the short forms). */
export const sameWords = t => String(t ?? '').toLowerCase().replace(/basis points?/g, 'bp').replace(/\bbps\b/g, 'bp').replace(/\bper ?cent\b/g, '%').replace(/[’‘]/g, "'")
  .replace(/[^a-z0-9%.']+/g, ' ').replace(/(\d)\s+(bp|%)/g, '$1$2').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
/** true when `text` carries `line` word for word (as sameWords compares). */
export const quotesLine = (text, line) => !!line && sameWords(text).includes(sameWords(line));
/** What counts as raising credit (shared with the consistency check). */
export const CREDIT_TRIGGER = /high[- ]yield|credit spreads?|riskier companies|\bjunk\b|corporate (?:bond )?spreads?|\bcredit\b(?: \w+)? (?:widen\w*|tighten\w*|narrow\w*|eas(?:ed|es|ing)|is (?:calm|tight|wide|stressed|quiet)|stress\b)/i;
/** The context rules for today: [{ id, topic, trigger, needs: [[label, RegExp]], note, line? }]. Any input may be missing; its rule is then left out.
 *  A rule with `line` SUPPLIES its sentence: a text that raises the topic must carry it word for word (quotesLine). */
export function storyContext({ funding = null, credit = null, basis = null } = {}) {
  const rules = [];
  const step = id => funding?.plumbing?.steps?.find(x => x.id === id);
  const plumb = ['amount', 'fed', 'through', 'tap'].map(id => step(id)?.text).filter(Boolean);
  if (plumb.length) rules.push({ id: 'funding', topic: 'the reverse repo pot, bank reserves, repo volume or overnight funding',
    trigger: /reverse repo|\bbuffer\b|\breserves\b|\brepo (?:market|volume|leverage|funding)\b|overnight funding/i,
    needs: [['which way reserves are going, or whether the Fed is adding', /\b(?:ris(?:e|es|ing|en)|f(?:a|e)ll(?:s|ing|en)?|flat|steady|unchanged|adding|added|drain(?:s|ing|ed)?|grow(?:s|ing|n)?|grew|shr(?:ink|inks|inking|ank|unk)|buying|bought)\b/i],
            ['whether the cash is getting through: overnight repo against the rate the Fed pays on reserves, with its month-end or mid-month label', /\b(?:floor|IORB|rate the Fed pays|month-end|mid-month|tax|settlement|emergency (?:tap|facility|lending)|standing repo)\b/i]],
    note: plumb.join(' ') });
  // credit: the rule SUPPLIES the sentence (creditFact above). With no percentile on the board (an older feed) it falls back to the two things that must be
  // said, as before 2026-12-22.
  const hy = (credit?.rows ?? []).find(r => r.id === HY_ID), cf = creditFact(credit);
  if (cf) rules.push({ id: 'credit', topic: 'high-yield or credit spreads (what riskier companies pay to borrow)', trigger: CREDIT_TRIGGER, line: cf.line, fact: cf,
    needs: [[`the core credit line, word for word: "${cf.line}"`, /$^/]], note: cf.line });
  else if (Number.isFinite(hy?.oas) && Number.isFinite(hy?.chg20d)) rules.push({ id: 'credit', topic: 'high-yield or credit spreads (what riskier companies pay to borrow)',
    trigger: CREDIT_TRIGGER,
    needs: [['how much it moved over the last month', /\b(?:widen\w*|narrow\w*|tighten\w*|(?:20|twenty) (?:sessions|trading days|days)|over (?:the last |the past |a )?month|in (?:a|one) month)\b/i],
            [`where it sits against the ${credit.stressFloorBp ?? 450} basis point level the desk calls stress`, new RegExp(`\\b(?:${credit.stressFloorBp ?? 450}|stress(?:ed)?)\\b`, 'i')]],
    note: `High-yield spread ${hy.oas} basis points, ${sgn(hy.chg20d)} basis points over 20 sessions. The desk calls credit stressed only at or above ${credit.stressFloorBp ?? 450} basis points, or after a 75 basis point jump in 20 sessions.` });
  const lv = (funding?.items ?? []).find(i => i.id === 'basisTrade')?.stat;
  if (Number.isFinite(lv?.value) && Number.isFinite(lv?.change)) {
    const grew = (lv.value < 0) === (lv.change < 0);
    rules.push({ id: 'positioning', topic: "leveraged funds' Treasury futures position (the basis trade)",
      trigger: /treasury futures|basis trade|leveraged funds/i,
      needs: [['how it changed over four weeks', /\b(?:four weeks|4 weeks|(?:over|in) a month|grew|grown|shrank|shrunk|added|trimmed|cut|rose|fell|bigger|smaller)\b/i],
              ['that it is untested here as a forecast', /\b(?:untested|not (?:been )?tested|no tested|not a tested)\b/i]],
      note: `Leveraged funds hold a net ${lv.value < 0 ? 'short' : 'long'} of ${Math.abs(lv.value).toFixed(0)} billion dollars face in Treasury futures; the position ${grew ? 'grew' : 'shrank'} by ${Math.abs(lv.change).toFixed(0)} billion over four weeks. It is mostly the cash-futures basis trade, financed in repo, and it is untested here as a forecast.` });
  }
  const rows = (basis?.rows ?? []).filter(r => Number.isFinite(r.basis) && CCY_NAME[r.ccy]);
  if (rows.length && basis?.state && basis.state !== 'normal') {
    const worst = rows.reduce((a, b) => (b.basis < a.basis ? b : a));
    rules.push({ id: 'currencies', topic: 'the cross-currency basis or the cost of borrowing dollars offshore',
      trigger: /cross[- ]currency basis|offshore dollars?|dollars? offshore|dollar premium|borrowing dollars/i,
      needs: [[`which currency sets the "${basis.state}" label (the ${CCY_NAME[worst.ccy]})`, new RegExp(`\\b(?:${CCY_NAME[worst.ccy]}|most negative)\\b`, 'i')]],
      note: `Cross-currency basis, in basis points: ${rows.map(r => `${CCY_NAME[r.ccy]} ${sgn(r.basis)}`).join(', ')}. Negative means dollars cost more through the forward, but the figure also holds the rate moves the market expects, so it is not on its own a sign of a dollar shortage. The board's "${basis.state}" label comes from the most negative, the ${CCY_NAME[worst.ccy]}.` });
  }
  return rules;
}
/** The rules' figures as fact lines (so the number check accepts them). */
export const contextFacts = rules => (rules?.length ? `\n\n## context\n${rules.map(r => `- ${r.note}`).join('\n')}` : '');
/** The rules as prompt text. */
export function contextPrompt(rules) {
  if (!rules?.length) return '';
  const one = r => (r.line ? `- ${r.topic}: EITHER do not mention it at all, OR include this sentence exactly as written, word for word, and add no other description of it (no "tight", "wide", "widening", "improving", "calm" or "stressed" of your own): "${r.line}"`
    : `- ${r.topic}: also say ${r.needs.map(n => n[0]).join('; and ')}. Figures: ${r.note}`);
  return `\n\nA NUMBER NEVER TRAVELS ALONE. If the thesis or a story mentions one of these topics, that same story (or, for the thesis, the thesis or the story on that topic) must also say the context listed, in plain words, from these figures:\n${rules.map(one).join('\n')}`;
}
/** The rules a text raises without their context: [{ id, topic, missing: [label] }]. */
export function missingContext(text, rules) {
  const t = String(text ?? ''), out = [];
  for (const r of rules ?? []) {
    if (!r.trigger.test(t)) continue;
    const missing = r.line ? (quotesLine(t, r.line) ? [] : [r.needs[0][0]]) : r.needs.filter(([, re]) => !re.test(t)).map(([l]) => l);
    if (missing.length) out.push({ id: r.id, topic: r.topic, missing });
  }
  return out;
}

/**
 * The prompt: today's date and the analysts' text (plus today's context rules, if any). core = the CORE FACTS block (js/jarvis/helixConsistency.js factsPrompt:
 * the risk word, the credit line, the forecast ranges, the rates and each market's evidence grade, which the story quotes and never restates) and releases =
 * the tier-1 releases of the next 36 hours with the release study's typical move and count (js/releasePlaybook.js releasesAheadPrompt). extraFacts = the same
 * as fact lines, so the figure check accepts a number quoted from them.
 */
export function storyPrompt(run, rules = [], { core = '', releases = '', extraFacts = '' } = {}) {
  return `Date: ${run?.date ?? ''} (London). The desk's analyst reports this morning:\n\n${storyFacts(run)}${contextFacts(rules)}${extraFacts}${contextPrompt(rules)}${core ? `\n\n${core}` : ''}${releases ? `\n\n${releases}` : ''}\n\nWrite the story as JSON.`;
}
/** Lines as a fact section for the figure check ("## core", "## releases ahead"); '' when there are none. */
export const factSection = (title, lines) => ((lines ?? []).filter(Boolean).length ? `\n\n## ${title}\n${lines.filter(Boolean).map(l => `- ${l}`).join('\n')}` : '');

// ── the check: same discipline as the newsletter's "From the desk" (js/openingCheck.js), applied to every line ──
function factNumbers(facts) {
  const out = []; for (const m of String(facts ?? '').matchAll(/\d[\d,]*(?:\.\d+)?/g)) { const v = parseFloat(m[0].replace(/,/g, '')); if (Number.isFinite(v)) out.push(v); }
  return out;
}
const NUM = /(\d[\d,]*(?:\.\d+)?)(\s*(?:%|bp|bps|pts|points|pp|basis points|x|×|percent)(?![a-z]))?/gi;
/** Figures in a line that must be traceable: with a unit, a decimal point, or three or more digits (not a year, a clock time, an ordinal or a small count). */
export function storyClaims(text) {
  const out = [], s = String(text ?? '');
  for (const m of s.matchAll(NUM)) {
    const raw = m[1].replace(/,/g, ''), unit = (m[2] ?? '').trim().toLowerCase(), end = m.index + m[0].length, before = s[m.index - 1] ?? '', after = s.slice(end, end + 8);
    if (/^:\d\d/.test(s.slice(end, end + 3)) || before === ':') continue;
    if (!unit && /^\d{4}$/.test(raw) && /^(19|20)/.test(raw)) continue;
    if (!unit && !raw.includes('.') && raw.length < 3) continue;
    if (/^-?(year|day|week|month)/i.test(after.trim())) continue;
    out.push({ v: parseFloat(raw), dp: (raw.split('.')[1] ?? '').length, unit });
  }
  return out;
}
const found = (c, nums) => nums.some(f => Math.abs(f - c.v) <= 0.5 * 10 ** -c.dp + 1e-9 || (/^b/.test(c.unit) && Math.abs(f * 100 - c.v) <= 0.51) || ((c.unit === '%' || c.unit === 'percent') && c.dp === 0 && Math.abs(f - c.v) <= 0.51));
// SAME POINT, NOT ANYWHERE (validation 2026-12-12): a figure used to pass if the same value appeared anywhere in any analyst's text, so a number could be attached to the
// wrong market or measure. Now each analyst headline or claim is one fact unit, and a story sentence's figure must be in a unit that also shares a content word with that
// sentence (the market, the measure: "switch", "contracts", "realised", "gold"). It still cannot catch an analyst's own wrong number: that is checked against data in the
// Helix fact check (js/terminal/helixFactCheckCore.js) for the numbers it covers, not here.
const STOP = new Set(['that', 'this', 'these', 'those', 'with', 'from', 'have', 'been', 'their', 'there', 'they', 'them', 'what', 'when', 'where', 'which', 'while', 'into', 'over',
  'than', 'more', 'less', 'most', 'also', 'only', 'each', 'every', 'about', 'after', 'before', 'since', 'still', 'just', 'some', 'same', 'other', 'here', 'sits', 'sitting', 'stands',
  'percent', 'basis', 'points', 'point', 'times', 'level', 'levels', 'market', 'markets', 'today', 'morning', 'week', 'month', 'year', 'were', 'will', 'would', 'could', 'does', 'is',
  'above', 'below', 'under', 'near', 'against', 'held', 'holds', 'hold', 'very', 'much', 'many', 'nearly', 'around', 'roughly', 'about', 'it\'s', 'its']);
const stems = t => new Set((String(t ?? '').toLowerCase().match(/[a-z][a-z/']{3,}/g) ?? []).filter(w => !STOP.has(w)).map(w => w.replace(/[/']/g, '').slice(0, 5)));
/** The facts as units: one per analyst headline or claim line, with its numbers and content stems. */
export function factUnits(facts) {
  return String(facts ?? '').split('\n').map(l => l.replace(/^-\s*/, '').trim()).filter(l => l && !l.startsWith('## ')).map(l => ({ text: l, nums: factNumbers(l), stems: stems(l) }));
}
const sentences = t => String(t ?? '').split(/(?<=[.!?])\s+(?=[A-Z"'])/).filter(Boolean);
/** The figures in `text` that are not in a fact unit sharing a content word with their own sentence (`ctx` adds words, e.g. a card's label for its figure). */
export function lostFigures(text, units, ctx = '') {
  const out = [];
  for (const sen of sentences(text)) {
    const st = stems(`${sen} ${ctx}`);
    for (const c of storyClaims(sen)) if (!units.some(u => found(c, u.nums) && [...u.stems].some(w => st.has(w)))) out.push(c);
  }
  return out;
}
/** Lines a voice must not say: the forecast and advice tests, plus conditional "if it breaks / above X, next" wording. */
const COND = /\b(?:if|once|should)\b[^.]{0,40}\b(?:breaks?|clears?|reclaims?|holds?|loses?|tops?)\b|\bnext (?:stop|level|target|support|resistance)\b/i;
// OTHER PEOPLE'S POSITIONING is a fact, not our call (Commitments of Traders, dealers' gamma): a long/short word is allowed only with its holder named ("speculators are net
// short", "dealers are short gamma", "euro shorts are crowded"); masked before the shared advice test, which still refuses every other long/short ("go short", "longs").
const HOLDER = /\b(?:speculators?|specs|(?:leveraged |hedge |macro )?funds|asset managers|dealers|the crowd|commercials|non-commercials|retail(?: traders| books| positioning)?|large traders|positioning)\b(?:(?!\.\s)[^;:]){0,45}?\b(?:longs?|shorts?)\b/gi;
// a positioning share or percentile is a statistic ("64.8 percent long", "the 26th percentile long dollar"), not our view
const SHARE = /\b\d+(?:\.\d+)?\s*(?:percent|%)\s+(?:net\s+)?(?:long|short)\b|\b\d+(?:st|nd|rd|th)\s+percentile\s+(?:net\s+)?(?:long|short)\b/gi;
const GAMMA = /\b(?:long|short|positive|negative)\s+gamma\b/gi, CROWD = /\b(?:crowded|speculative|net)\s+(?:longs?|shorts?)\b|\b(?:longs|shorts)\s+(?:are|were|is)\s+(?:crowded|leaving|covering|building|stretched|at)\b/gi;
export const maskPositioning = t => String(t ?? '').replace(SHARE, 'HELD').replace(GAMMA, 'GAMMA').replace(HOLDER, 'HELD').replace(CROWD, 'HELD');
export const storyLineSafe = t => fromDeskIsSafe(maskPositioning(t)) && !COND.test(String(t ?? ''));
// HONEST, NOT ONLY SAFE (validation 2026-12-12): the 11 Dec story's headline was causal ("Credit spreads, not CPI, are repricing the hawkish Fed"; "the hike ... pushed high
// yield spreads to a one-year high") with no test of Fed-to-credit causation, and its gamma line ("dealers are short gamma in euro and sterling, so that repricing moves
// faster") claimed an FX effect the Evidence Book found absent (gamma-real-iv, gamma-regime-trades-fx null; gex-range underpowered on Nasdaq, about half recent falls).
const CAUSAL = /\b(?:push(?:ed|es|ing)?|dr(?:ove|ives|iving|iven)|caus(?:ed|es|ing)|(?:is|are|was|were) (?:behind|repricing|moving)|spark(?:ed|s|ing)|trigger(?:ed|s|ing)|forc(?:ed|es|ing)|sen(?:t|ds|ding)|because of|due to|on the back of|in response to|thanks to|led to|leads to)\b/i;
// THE NEWS WIRE READ OUT AS A CAUSE (the 22 Dec review: "Red Sea shipping attacks pressure crude lower", "softness tied to waiting on US PCE"): an event said to
// press a price, or a move tied to, blamed on or put down to one.
const EVENT_CAUSE = /\b(?:pressur(?:e|es|ed|ing) \w+(?: \w+)? (?:lower|higher|down|up)|(?:softness|weakness|strength|gains?|losses|rally|sell-?off|drop|fall|rise|move) (?:is |was |are |were )?(?:tied|linked|pinned|put down|attributed) to|blamed on|as a result of|owing to|in the wake of)\b/i;
// "<MOVED> ON <EVENT>" AND "<MOVED> AFTER <EVENT>" (the 22 Dec review): the ban above let "Oil has jumped on a Hormuz tanker attack" and "gold fell after
// the Fed decision" through. A move verb, then in the same clause "on" or "after", then something that is NOT a time, a calendar date, the board or the
// market's own earlier move ("up 0.5 percent on the day", "rose 3 basis points on a mid-month tax date", "rose after a five-day slide" all stay). "The drop
// came straight after the print" (the Editor's honest form) has no move verb before "after", so it stays too.
const MOVE_V = '(?:jump(?:ed|s|ing)?|leap(?:t|ed|s)?|fell|falls?|fallen|falling|rose|rises?|risen|rising|slid|slides?|sliding|slip(?:ped|s|ping)?|drop(?:ped|s|ping)?|climb(?:ed|s|ing)?|surg(?:ed|es|ing|e)|tumbl(?:ed|es|ing|e)|sank|sinks?|sinking|sunk|gain(?:ed|s|ing)?|lost|loses?|losing|rall(?:y|ied|ies|ying)|weaken(?:ed|s|ing)?|strengthen(?:ed|s|ing)?|firm(?:ed|s|ing)|eas(?:ed|es|ing)|spik(?:ed|es|ing|e)|dip(?:ped|s|ping)?|advanc(?:ed|es|ing|e)|retreat(?:ed|s|ing)?|soften(?:ed|s|ing)?|slump(?:ed|s|ing)?|plung(?:ed|es|ing|e)|soar(?:ed|s|ing)?|rebound(?:ed|s|ing)?|recover(?:ed|s|ing)?|declin(?:ed|es|ing|e)|widen(?:ed|s|ing)?|narrow(?:ed|s|ing)|tighten(?:ed|s|ing)?|steepen(?:ed|s|ing)?|flatten(?:ed|s|ing)?|sold off|sells? off|selling off|(?:is|are|was|were|trades?|traded|trading|finished|closed|ended|edged|moved|ticked|drifted|inched|bid) (?:sharply |slightly |modestly |broadly |a little |a touch )?(?:up|down|higher|lower|firmer|weaker|stronger|softer))';
const ON_OK = '(?:the |a |an |its |their |this |that |each |every |any |all |both |either |one |two |three |four |five |six |seven |eight |nine |ten |\\d+ )?(?:day|days|session|sessions|week|weeks|month|months|year|years|quarter|close|open|opening|calendar|board|screen|clock|tape|wire|record|balance|average|net|paper|own|surveys?|sides?|dates?|occasions?|basis|scale|track|hold|course|air|top|ordinary|usual|typical|normal|quiet|holiday|same|like-for-like|common|closing|rolling|cross-currency|mid-month|month-end|quarter-end|year-end|tax|settlement|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|almost|nearly|everyone|everything|most|peers|rivals|others|us indices|ind(?:ex|ices|exes)|stocks|nasdaq|s&p|ftse|dax|dow|russell|nikkei|gold|oil|crude|(?:us )?dollar|euro|yen|pound|sterling|franc|aussie|kiwi|loonie|greenback|\\d)\\b';
const AFTER_OK = '(?:the close|the open|the bell|the fix|(?:half )?an hour|half an hour|the first (?:half )?hour|hours|midnight|noon|\\d|which|that\\b|rising|falling|gaining|losing|climbing|sliding|slipping|dropping|inflation\\b|tax\\b|costs\\b|fees\\b|(?:[\\w.%+\'’-]+ ){0,4}(?:round trip|days?|weeks?|sessions?|months?|run|streak|rally|sell-?off|gains?|losses|decline|rise|fall|drop|highs?|lows?|move|bounce|slide|climb|advance)\\b)';
// the span between the verb and "on|after" stops where a new clause with its own subject starts ("the FX cards lost, and the 2-year gap's freshness on ...", 23 Dec)
const NEW_CLAUSE = '(?!,?\\s(?:and|but|while|whereas|yet)\\s(?:the|a|an|its|their|this|that)\\s)';
const MOVED_ON = new RegExp(`\\b${MOVE_V}\\b(?:${NEW_CLAUSE}(?:[^.;:!?]|\\.(?=\\d))){0,70}?\\s(?:(?<!\\b(?:attacks?|strikes?|tariffs?|sanctions?|votes?|decisions?|focus|eyes|bets?|bans?|tax(?:es)?|pressure|data|talks|reports?|comments?|based|depends?|hinges?|rests?|impact|drag|cap|lid|take|views?|line|read|call|leans?|leaning|stance|update|ruling|fire)\\s)on\\s+(?!${ON_OK})|(?<!\\b(?:came|comes|coming|arrived|straight|shortly|soon|minutes|moments|seconds|hours?|just|right|immediately)\\s)after\\s+(?!${AFTER_OK}))`, 'i');
// WHAT A HEADLINE SAID IS A REPORT, NOT OUR CLAIM (23 Dec: "a 14:39 headline said the dollar firmed after hotter-than-expected inflation data" was cut from the evening edition).
// Only the clause the headline is said to have said is masked, up to the next comma, semicolon or full stop; a cause asserted outside it is still caught.
const HEADLINE_SAID = /\b(?:headlines?|the wire|updates?)\s+(?:said|says|read|reads|reported|reports|had|put it)\s+(?:that\s+)?(?:[^.,;:!?]|\.(?=\d)|,(?=\d))+/gi;
export const maskHeadlines = t => String(t ?? '').replace(HEADLINE_SAID, 'a headline was reported');
/** true when a line says a market moved ON or AFTER an event (a cause asserted by word order). Exported for the tests and the consistency check. */
export const movedOnEvent = t => MOVED_ON.test(String(t ?? ''));
export const GAMMA_EFFECT = /\b(?:gamma|hedging|hedgers?)\b[^.;]*\b(?:amplif\w*|damp\w*|adds? to (?:the )?moves?|faster|magnif\w*|exaggerat\w*|cushion\w*|pins?|pinned|holding it in place)\b|\b(?:amplif\w*|damp\w*|magnif\w*)\b[^.;]*\b(?:gamma|hedging)\b/i;
/** null when a line asserts no untested cause or gamma effect, else what it asserts ('cause' | 'gamma effect'). */
/** true when a line reads the news as the cause of a move: "<moved> on|after <event>", or an event said to press, or be behind, a price. The part of the causal
 *  check every Helix text gets (js/jarvis/helixConsistency.js); the story also gets the full verb list below. */
export const eventCause = t => MOVED_ON.test(String(t ?? '')) || EVENT_CAUSE.test(String(t ?? ''));
export const storyLineClaims = t => (CAUSAL.test(String(t ?? '')) || eventCause(t) ? 'cause' : GAMMA_EFFECT.test(String(t ?? '')) ? 'gamma effect' : null);

/** { ok: true, story } or { ok: false, reason }. obj = the model's parsed JSON, facts = storyFacts(run) (+ contextFacts(rules)), rules = storyContext(...) or []. */
export function checkStory(obj, facts, rules = [], { extra = [], minStories = 2 } = {}) {
  // extra = stories an EARLIER draft of the same morning already passed (each was fully checked then); they are pooled with this draft's so one
  // bad story in each of two drafts no longer sinks the morning (21 and 22 Dec 2026: refused twice, the Letter led on filler). minStories 1 is the
  // last-resort pass for the final draft.
  const th = obj?.thesis ?? {}, headline = sq(th.headline), say = sq(th.say), against = sq(obj?.against), question = sq(obj?.question);
  if (!headline || !say) return { ok: false, reason: 'no thesis' };
  if (words(headline) > 14 || words(say) < 20 || words(say) > 100) return { ok: false, reason: 'thesis length' };
  const stories = (Array.isArray(obj?.stories) ? obj.stories : []).map(s => ({
    key: STORY_KEYS.includes(String(s?.key ?? '').toUpperCase()) ? String(s.key).toUpperCase() : null,
    title: sq(s?.title), figure: sq(s?.figure), figLabel: sq(s?.figLabel), say: sq(s?.say),
  })).filter(s => s.title && s.say)
    // a story the wrong size is dropped, not the whole piece (7 Dec 2026, first live run: one long story sank the lot); an over-long figure is left off the card
    .filter(s => words(s.title) <= 10 && words(s.say) >= 25 && words(s.say) <= STORY_MAX_WORDS).map(s => ({ ...s, figure: s.figure.length > 24 ? '' : s.figure, figLabel: words(s.figLabel) > 8 ? '' : s.figLabel }));
  // the thesis must pass whole; a story that predicts, advises or carries a figure the reports never wrote is dropped (with its reason), the rest kept
  const units = factUnits(facts), lostIn = (t, ctx = '') => lostFigures(t, units, ctx), dropped = [];
  const core = [headline, say];
  const badCore = core.find(t => !storyLineSafe(t)); if (badCore) return { ok: false, reason: `predicts or advises: "${badCore.slice(0, 90)}"` };
  const claimCore = core.find(t => storyLineClaims(t)); if (claimCore) return { ok: false, reason: `asserts an untested ${storyLineClaims(claimCore)}: "${claimCore.slice(0, 90)}"` };
  const lostCore = [...lostIn(headline, say), ...lostIn(say)]; if (lostCore.length) return { ok: false, reason: `figures not in the reports: ${lostCore.slice(0, 6).map(c => c.v + c.unit).join(', ')}` };
  const okLine = t => !t || (storyLineSafe(t) && !storyLineClaims(t) && !lostIn(t).length);
  const kept = stories.filter(s => {
    const bad = [s.title, s.say, s.figLabel].find(t => t && !storyLineSafe(t)), lost = [...lostIn(s.title, s.say), ...lostIn(s.say), ...lostIn(`${s.figure} ${s.figLabel}`, `${s.title} ${s.say}`)];
    const claim = [s.title, s.say].find(t => t && storyLineClaims(t)), miss = missingContext(`${s.title} ${s.say} ${s.figLabel}`, rules);
    if (miss.length) { dropped.push(`${s.title}: missing context on ${miss.map(m => `${m.topic} (say ${m.missing.join('; and ')})`).join(' | ')}`); return false; }
    if (bad || claim || lost.length) { dropped.push(`${s.title}: ${bad ? `predicts or advises: "${bad.slice(0, 70)}"` : claim ? `asserts an untested ${storyLineClaims(claim)}: "${claim.slice(0, 70)}"` : `figures not in the reports: ${lost.map(c => c.v + c.unit).join(', ')}`}`); return false; }
    return true;
  });
  for (const x of extra ?? []) if (x?.title && x?.say && !kept.some(k => k.title.toLowerCase() === x.title.toLowerCase() || (k.key && k.key === x.key))) kept.push(x);
  if (kept.length < minStories) return { ok: false, kept, reason: `fewer than ${minStories === 1 ? 'one story' : 'two stories'} clean and the right size, 25 to ${STORY_MAX_WORDS} words (${dropped.join(' | ')})` };
  // the thesis may raise a topic briefly if a kept story on the same topic carries its context (that story passed missingContext, so it does)
  const thMiss = missingContext(`${headline} ${say}`, rules).filter(m => !kept.slice(0, 3).some(s => rules.find(r => r.id === m.id)?.trigger.test(`${s.title} ${s.say}`)));
  if (thMiss.length) return { ok: false, reason: `the thesis mentions ${thMiss.map(m => `${m.topic} without saying ${m.missing.join('; and ')}`).join(', and ')}` };
  return { ok: true, dropped, story: { thesis: { headline, say }, stories: kept.slice(0, 3), against: okLine(against) && against ? against : null, question: okLine(question) && question ? question : null } };
}

/**
 * THE STORY OF LAST RESORT (owner, 2026-12-22: "sends out daily regardless"). Written by code from /api/moved-why when every model draft was refused,
 * so the morning programmes and the Letter always have a ranked lead: the session's largest moves against each market's own typical day. Plain record
 * only: sizes, times and what printed in the window. No cause is asserted and nothing is predicted. Returns the story shape, or null with no movers.
 */
export function fallbackStory(mw, board = null) {
  if (board?.length) return boardStory(board, mw);
  const movers = (mw?.movers ?? []).filter(m => m && Number.isFinite(+m.move) && m.label && m.group !== 'yield').slice(0, 3);
  if (!movers.length) return null;
  const n2 = v => Math.abs(+v).toFixed(2).replace(/\.?0+$/, ''), unitWord = m => (m.unit === 'bp' ? 'basis points' : 'percent');
  const fig = m => `${+m.move > 0 ? '+' : '\u2212'}${n2(m.move)}${m.unit === 'bp' ? ' bp' : '%'}`, verb = m => (+m.move > 0 ? 'rose' : 'fell');
  const size = m => (Number.isFinite(+m.z) ? `about ${Math.abs(+m.z).toFixed(1)} times its typical daily move over the past year` : 'with no typical-day comparison available');
  const story = m => {
    const c = (m.causes ?? []).find(c => !c.noReact && !c.against && c.time && storyLineSafe(c.text) && !storyLineClaims(c.text));
    const peak = m.peak?.fromHm ? ` The largest part came between ${m.peak.fromHm} and ${m.peak.toHm} London${Number.isFinite(+m.peak.share) ? `, ${Math.round(m.peak.share * 100)} percent of the move` : ''}.` : '';
    const printed = c ? ` Printed around then, at ${c.time}: ${sq(c.text).replace(/\s*\([^)]*tier \d\)\s*$/, '')}. That is a record of timing, not a tested cause.` : ' Nothing on the calendar or the wire was matched to that window.';
    return { key: STORY_KEYS.includes(String(m.id ?? '').toUpperCase()) ? String(m.id).toUpperCase() : null, title: `${m.label} ${verb(m)} ${n2(m.move)} ${unitWord(m)}`, figure: fig(m), figLabel: 'on the session',
      say: `${m.label} ${verb(m)} ${n2(m.move)} ${unitWord(m)} on the session, ${size(m)}.${peak}${printed}` };
  };
  const top = movers[0], unusual = Number.isFinite(+mw?.unusual) ? +mw.unusual : null, ranked = Number.isFinite(+mw?.ranked) ? +mw.ranked : null;
  const thesis = { headline: `${top.label} ${verb(top)} ${n2(top.move)} ${unitWord(top)}, the session's largest move`,
    say: `Measured against each market's own typical day, the largest move of the session was in ${top.label}, which ${verb(top)} ${n2(top.move)} ${unitWord(top)}, ${size(top)}.${unusual != null && ranked ? ` ${unusual} of the ${ranked} markets tracked moved more than a typical day.` : ''} This is the plain record of what moved and when.` };
  const stories = movers.map(story).filter(s => [s.title, s.say].every(storyLineSafe));
  return stories.length && [thesis.headline, thesis.say].every(storyLineSafe) ? { thesis, stories, against: null, question: null } : null;
}

/**
 * The same story from THE PROGRAMME'S OWN BOARD (2026-12-24: this story led on the Hang Seng, "0 of 44 moved more than a typical day", while the Letter beside it led on platinum
 * at 1.4 times its usual day). board = [{ key, label, oc (percent since midnight London), ratio (times its usual day) }]: the markets and the measure the video and the Letter
 * use. /api/moved-why gives only the busiest stretch, and a headline is named only when it printed within an hour of that stretch.
 */
function boardStory(board, mw) {
  const rows = board.filter(b => b?.label && Number.isFinite(b.oc) && Number.isFinite(b.ratio)).sort((a, b) => Math.abs(b.ratio) - Math.abs(a.ratio)); if (!rows.length) return null;
  const n2 = v => Math.abs(v).toFixed(2).replace(/\.?0+$/, ''), verb = b => (b.oc > 0 ? 'rose' : 'fell'), size = b => `about ${Math.abs(b.ratio).toFixed(1)} times its usual day`, HR = 36e5;
  const story = b => {
    const m = (mw?.movers ?? []).find(x => x?.id === b.key && Math.sign(+x.move) === Math.sign(b.oc)), from = Date.parse(m?.peak?.from ?? ''), to = Date.parse(m?.peak?.to ?? '');
    const c = Number.isFinite(from) ? (m.causes ?? []).find(x => { const t = Date.parse(x.at ?? ''); return !x.noReact && !x.against && x.time && t >= from - HR && t <= to && storyLineSafe(x.text) && !storyLineClaims(x.text); }) : null;
    const peak = m?.peak?.fromHm ? ` Its busiest stretch was ${m.peak.fromHm} to ${m.peak.toHm} London.` : '';
    const printed = c ? ` Printed around then, at ${c.time}: ${sq(c.text).replace(/\s*\([^)]*tier \d\)\s*$/, '')}. That is a record of timing, not a tested cause.` : peak ? ' Nothing on the calendar or the wire was matched to that stretch.' : ' That is a record of the size of the move, with no cause claimed.';
    return { key: STORY_KEYS.includes(b.key) ? b.key : null, title: `${b.label} ${verb(b)} ${n2(b.oc)} percent`, figure: `${b.oc > 0 ? '+' : '\u2212'}${n2(b.oc)}%`, figLabel: 'since midnight London',
      say: `${b.label} ${verb(b)} ${n2(b.oc)} percent since midnight London, ${size(b)}.${peak}${printed}` };
  };
  const top = rows[0], big = rows.filter(b => Math.abs(b.ratio) >= 1).length;
  const thesis = { headline: `${top.label} ${verb(top)} ${n2(top.oc)} percent, the biggest move for its size`,
    say: `Measured against each market's own usual day, the biggest move so far is in ${top.label}, which ${verb(top)} ${n2(top.oc)} percent, ${size(top)}. ${big} of the ${rows.length} markets on the board ${big === 1 ? 'has' : 'have'} moved more than a usual day. This is the plain record of what moved and when.` };
  const stories = rows.slice(0, 3).map(story).filter(s => [s.title, s.say].every(storyLineSafe));
  return stories.length && [thesis.headline, thesis.say].every(storyLineSafe) ? { thesis, stories, against: null, question: null } : null;
}

/**
 * The last draft with its flagged stories left out, when the claims check's high findings all sit in stories and at least one clean story is left (2026-12-24: one flagged
 * funding story threw the whole draft away). null when the thesis is flagged, a finding cannot be placed, or nothing clean is left.
 */
export function leaveOutFlagged(story, high) {
  const norm = t => String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), has = (t, q) => { const n = norm(q).slice(0, 60).trim(); return n.length >= 12 && norm(t).includes(n); };
  if (!high?.length || !story?.stories?.length || high.some(x => has(`${story.thesis?.headline}. ${story.thesis?.say}`, x.quote))) return null;
  const hit = s => high.filter(x => has(`${s.title}. ${s.say}`, x.quote)), placed = new Set(story.stories.flatMap(hit)), stories = story.stories.filter(s => !hit(s).length);
  return placed.size === high.length && stories.length ? { ...story, stories } : null;
}

/** The stored story for a programme made at nowMs: same London day as the desk run it was written from, re-checked line by line; else null (the programme falls back to its templates). */
export function storyFor(stored, nowMs = Date.now()) {
  const s = stored?.story; if (!s?.thesis?.headline || !Array.isArray(s.stories) || !s.stories.length) return null;
  if (!stored.date || stored.date !== ukDay(nowMs)) return null;
  const all = [s.thesis.headline, s.thesis.say, s.against, s.question, ...s.stories.flatMap(x => [x.title, x.say])].filter(Boolean);
  return all.every(storyLineSafe) ? s : null;
}

// ── the broadcast's cards: the thesis as THE HEADLINE, the three stories as THE LEAD ──
/** The headline card: { kicker, headline, say, means, figure, tone, keys }. */
export function storyHead(s) {
  return { kicker: "THIS MORNING'S STORY", headline: s.thesis.headline, say: `The story this morning. ${s.thesis.say}`, means: '', figure: null, tone: 'tx', keys: [], story: true };
}
/** The lead's items, in pickLead's shape ({ kind, key, figure, figLabel, headline, sub, tone, say, text }). */
export function storyLead(s) {
  return s.stories.slice(0, 3).map(x => ({ kind: 'story', key: x.key, score: 9, figure: x.figure || '·', figLabel: x.figLabel || '', headline: x.title, sub: '', tone: 'gold', say: x.say, text: x.say }));
}
const ORD = ['First', 'Second', 'Third'];
/** The lead's spoken lines: "Three things behind it. First, <title>. <say>" ... and the against line after the last story. */
export function storyLines(s, lead) {
  const n = lead.length;
  return lead.map((x, i) => {
    const intro = i === 0 ? `${n === 3 ? 'Three' : 'Two'} things behind it. ` : '';
    const ord = i === n - 1 && n > 1 ? `And ${ORD[i].toLowerCase()}` : ORD[i];
    const tail = i === n - 1 && s.against ? ` What would show this is the wrong story: ${s.against.replace(/^[A-Z]/, c => c.toLowerCase())}` : '';
    return `${intro}${ord}, ${x.headline.replace(/[.]$/, '').replace(/^[A-Z](?![A-Z/])/, c => c.toLowerCase())}. ${x.say}${tail}`;
  });
}
