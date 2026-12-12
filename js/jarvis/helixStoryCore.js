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
- Do not assert a cause the reports do not show tested. Say what moved alongside what, "in the same window", "while", never "pushed", "drove", "is behind", "is repricing", "because of" or "sent". The argument is what stands out and what moved together, not what caused what.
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

/** The prompt: today's date and the analysts' text. */
export function storyPrompt(run) {
  return `Date: ${run?.date ?? ''} (London). The desk's analyst reports this morning:\n\n${storyFacts(run)}\n\nWrite the story as JSON.`;
}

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
const GAMMA_EFFECT = /\b(?:gamma|hedging|hedgers?)\b[^.;]*\b(?:amplif\w*|damp\w*|adds? to (?:the )?moves?|faster|magnif\w*|exaggerat\w*|cushion\w*|pins?|pinned|holding it in place)\b|\b(?:amplif\w*|damp\w*|magnif\w*)\b[^.;]*\b(?:gamma|hedging)\b/i;
/** null when a line asserts no untested cause or gamma effect, else what it asserts ('cause' | 'gamma effect'). */
export const storyLineClaims = t => (CAUSAL.test(String(t ?? '')) ? 'cause' : GAMMA_EFFECT.test(String(t ?? '')) ? 'gamma effect' : null);

/** { ok: true, story } or { ok: false, reason }. obj = the model's parsed JSON, facts = storyFacts(run). */
export function checkStory(obj, facts) {
  const th = obj?.thesis ?? {}, headline = sq(th.headline), say = sq(th.say), against = sq(obj?.against), question = sq(obj?.question);
  if (!headline || !say) return { ok: false, reason: 'no thesis' };
  if (words(headline) > 14 || words(say) < 20 || words(say) > 100) return { ok: false, reason: 'thesis length' };
  const stories = (Array.isArray(obj?.stories) ? obj.stories : []).map(s => ({
    key: STORY_KEYS.includes(String(s?.key ?? '').toUpperCase()) ? String(s.key).toUpperCase() : null,
    title: sq(s?.title), figure: sq(s?.figure), figLabel: sq(s?.figLabel), say: sq(s?.say),
  })).filter(s => s.title && s.say)
    // a story the wrong size is dropped, not the whole piece (7 Dec 2026, first live run: one long story sank the lot); an over-long figure is left off the card
    .filter(s => words(s.title) <= 10 && words(s.say) >= 25 && words(s.say) <= 110).map(s => ({ ...s, figure: s.figure.length > 24 ? '' : s.figure, figLabel: words(s.figLabel) > 8 ? '' : s.figLabel }));
  // the thesis must pass whole; a story that predicts, advises or carries a figure the reports never wrote is dropped (with its reason), the rest kept
  const units = factUnits(facts), lostIn = (t, ctx = '') => lostFigures(t, units, ctx), dropped = [];
  const core = [headline, say];
  const badCore = core.find(t => !storyLineSafe(t)); if (badCore) return { ok: false, reason: `predicts or advises: "${badCore.slice(0, 90)}"` };
  const claimCore = core.find(t => storyLineClaims(t)); if (claimCore) return { ok: false, reason: `asserts an untested ${storyLineClaims(claimCore)}: "${claimCore.slice(0, 90)}"` };
  const lostCore = [...lostIn(headline, say), ...lostIn(say)]; if (lostCore.length) return { ok: false, reason: `figures not in the reports: ${lostCore.slice(0, 6).map(c => c.v + c.unit).join(', ')}` };
  const okLine = t => !t || (storyLineSafe(t) && !storyLineClaims(t) && !lostIn(t).length);
  const kept = stories.filter(s => {
    const bad = [s.title, s.say, s.figLabel].find(t => t && !storyLineSafe(t)), lost = [...lostIn(s.title, s.say), ...lostIn(s.say), ...lostIn(`${s.figure} ${s.figLabel}`, `${s.title} ${s.say}`)];
    const claim = [s.title, s.say].find(t => t && storyLineClaims(t));
    if (bad || claim || lost.length) { dropped.push(`${s.title}: ${bad ? `predicts or advises: "${bad.slice(0, 70)}"` : claim ? `asserts an untested ${storyLineClaims(claim)}: "${claim.slice(0, 70)}"` : `figures not in the reports: ${lost.map(c => c.v + c.unit).join(', ')}`}`); return false; }
    return true;
  });
  if (kept.length < 2) return { ok: false, reason: `fewer than two stories clean and the right size, 25 to 110 words (${dropped.join(' | ')})` };
  return { ok: true, dropped, story: { thesis: { headline, say }, stories: kept.slice(0, 3), against: okLine(against) && against ? against : null, question: okLine(question) && question ? question : null } };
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
