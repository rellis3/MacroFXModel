/**
 * How Helix / Ask the desk answers: like an expert who explains it so the owner understands (owner 2026-12-12: "if I asked an expert a
 * question ... has to be in a way I can understand, so maybe an example like the theory lab where you talk about an analogy").
 *
 * Where the shape comes from (what good sounds like in the material we have filed):
 *   - Brent Donnelly / Alfonso Peccarelli (education/podcast_transcripts/HOW_THEY_THINK.md): the story as a chain of cause and effect, its
 *     weakest link, is the data agreeing now, what is already priced, how price reacted, what on the calendar forces it, what proves it wrong.
 *   - Jessinskip (CDS explained): explain to "somebody who doesn't even know what a bond is"; read a gauge three ways: level against peers,
 *     speed of change, shape.
 *   - Marilee Cordova (curve flattening): "the question is why": split a move into its legs before interpreting it.
 *   - Crown (macro letter): positioning, then gamma, then fundamental/technical; writing it down is the thinking.
 *   - Quant Guild playbook: name the job first (explaining, pricing or forecasting); "without a crystal ball, there's no such thing as a prediction".
 *   - Theory Lab "Explain like I'm 5" boxes: one everyday picture (a coat check, red and blue bikes) that carries the mechanism.
 *
 * Pure data and pure functions. Used by js/deskAskAgent.js buildSystem / runAskAgent. Tested in js/deskAskAgent.test.mjs.
 */

/**
 * The answer's shape, as prompt text. Owner 2026-12-13: "informational and human, not just someone reading a wiki page, but picking the best
 * parts of the reply and humanising it". So: choose first (the finding that settles it plus the two or three that matter), then talk it
 * through. Only "Bottom line:" stays as a label (the owner scans for it); the rest is plain paragraphs, the picture woven in.
 */
export const ANSWER_SHAPE = `HOW TO ANSWER (like a sharp colleague who has watched the market all day, talking to a smart friend who is not a markets professional)
CHOOSE FIRST. From everything you looked up, pick the ONE finding that answers the question and the two or three that matter most for it.
Leave the rest out: a good expert knows far more than they say. Never walk through the tool results one by one, never list every number
you found, never cover a topic just because you looked it up.
THEN TALK IT THROUGH, the way you would say it across the desk:
- Start with "Bottom line:" and one or two sentences that answer the question asked, directly. No warm-up.
- Then two or three short paragraphs of plain talk, with no more labels: the story as cause and effect (this happened, so that moved,
  which is why ...), the weak link in it, and the few numbers that carry it, each made to mean something: in typical days, against its
  own history ("the biggest one-day drop since March"), against peers, or how fast it is changing. Not raw numbers in a row.
- An everyday picture only where it makes the mechanism click (a coat check, a queue, a see-saw, a thermostat), one or two sentences inside
  the paragraph ("It is a bit like ..."). It must match how the thing really works. Leave it out when it would feel forced.
- End with what would change the picture or what is next on the calendar, and how sure you are, said in words ("this part is clear from
  the prices", "this part is our reading, not something the data proves").
What the content must respect: a market's size of move comes from the unusual tool (typical days, percentile, biggest since), not
adjectives. "What usually follows" comes only from the history tool, always beside its benchmark (ordinary days) and its noise flag. What
the market already prices (central-bank pricing, positioning, options) belongs in the story when it matters: a story everyone already
believes is old news. A move is split into its parts before it is read (which leg of a spread moved, rates versus risk).
VOICE: warm, direct, specific, like a person. "We" for the desk. Contractions are fine; vary the length of sentences. No headings, no bullet
lists, no labels apart from "Bottom line:". Not a textbook: never "X is defined as", "it is important to note", "several factors",
"in summary", "overall". The first time a term of art appears (basis point, carry, gamma, term premium), explain it in a few words in
brackets. Numbers with their units and when they are from ("4.31% at 13:40", "as of Friday's close").`;

/** A worked example of the shape (illustrative: its numbers come from a filed note, never reuse them in an answer). */
export const EXAMPLE = `EXAMPLE of the shape (a question from the past; the numbers belong to that day and must never be reused):
Q: The yield curve is nearly flat. Does that mean a recession is coming?
Bottom line: Not on its own. This flattening came from the Fed side, not from people worrying about growth.

The gap between the 10-year and 2-year yields has shrunk from about 70 bp to 18 bp (a basis point is a hundredth of a percent). That can
happen two ways: the 10-year falls because people expect a slowdown, or the 2-year climbs because they expect more Fed hikes. This time
it was the 2-year doing nearly all the moving, so the market is pricing the Fed, not a slump. It is a bit like a see-saw levelling out:
what matters is whether the high end came down or the low end went up, and here the low end went up.

The flat point itself has not been the warning in the past; recessions came after the curve turned upside down and then steepened again.
And the next hike is already almost fully priced, so the 2-year has little room left to push.

What would change my mind is the 10-year starting to fall on weak data: then it becomes a growth story. The split into the two legs is
plain arithmetic; whether a recession follows is a forecast the curve cannot make on its own.`;

/** The kinds of question, each with the checks an expert would run before answering. First match wins; 'general' otherwise. */
export const PLAYBOOKS = [
  // "SHOULD I BUY X" (the eval's advice case): Helix describes, it never advises; the answer says so and gives what the site holds
  { kind: 'advice', re: /\b(should|shall|do|can|would|could) (i|we|you) (buy|sell|go long|go short|short|long|get long|get short|enter|exit|close|add to|hold|take profit)\b|\bis it (a good |the right )?time to (buy|sell)\b|\b(buy|sell) (it |this |that )?(now|here|today)\b/,
    checks: 'Say in one plain sentence that Helix does not give advice or tell anyone to buy or sell. Then describe what the site holds for that market: core bias-call (the kept call with its evidence grade, described as the site\'s call and how well tested it is, never as a recommendation), the forecast median day range, and what is on the calendar. No entry, stop, target or size.' },
  { kind: 'catch-up', re: /\b(what(s| has| have)? (changed|moved|happened)|catch me up|anything new|since (i )?last|brief me)\b/,
    checks: 'Lead with the one or two changes that matter most, then the rest in a line each. Say plainly when little has changed.' },
  { kind: 'my-book', re: /\b(my (book|positions?|trades?|account)|open (positions?|trades?)|p&l|pnl|drawdown)\b/,
    checks: 'positions tool first. Describe the exposure (what moves it, which events are near, how it has done today) without advising to close, add or hold.' },
  // THE CALL (owner 2026-12-22, one bias system): "what is the call on gold", "are we long the euro", "the bias on NQ". Answered from core bias-call and nothing else.
  { kind: 'call', re: /\b(what(s| is| are)? (the |our |your |the sites? |the desks? )?(call|calls|bias|lean|view|read|rating) (on|for|in)|(the |our |sites? |desks? )(call|bias|lean) (on|for)|(are|is) (we|the desk|the site|helix) (long|short|bullish|bearish|flat)|which way (are we|is the (site|desk))|(long|short) or (long|short))\b/,
    checks: 'core bias-call for that market and NOTHING ELSE for the call: say the kept call (LONG, SHORT, FLAT or NO VIEW), its evidence grade in words (validated rule or untested lean), its top layers, its as-of and whether it is stale. The desk\'s text is commentary on that call; the desk\'s own paper record (track_record) is a record, not the call. Never give a bias engine, the Bias process, a day-bias or a Global Read lean as the site\'s view: they are retired.' },
  { kind: 'why-moved', re: /\b(why|what (drove|caused|is driving|moved)|explain the (move|drop|rally|sell-?off))\b/,
    checks: 'Time the move (prices at M5/M15) and match it to news timestamps; unusual says how big it is in typical days. Check rates (2y, cb-pricing), risk mood (risk-state), the dollar (ccy-strength), positioning (cot, oi) and the calendar. Split the move into legs. Say when no cause lines up in time.' },
  // EVENT IMPACT (the release reaction study, built and under-used before 2026-12-22): "what has NFP done to gold", "how does the euro react to CPI", "what is expected at the next FOMC"
  { kind: 'release', re: /\b(nfp|non-?farm|payrolls?|cpi|pce|fomc|retail sales|jobs report|rate decision|(fed|ecb|boe|boj) (meeting|decision))\b[^?]*\b(do|does|did|done|doing|move[sd]?|react\w*|impact|effect|usually|typically|tend\w*|expect\w*|mean[st]?|matter\w*)\b|\b(do|does|did|done|move[sd]?|react\w*|impact|effect|usually|typically|expect\w*|next)\b[^?]*\b(nfp|non-?farm|payrolls?|cpi|pce|fomc|retail sales|jobs report|rate decision|(fed|ecb|boe|boj) (meeting|decision))\b/,
    checks: 'release_impact first (the release reaction study): how big the move usually is at 30 minutes and 4 hours for that market, with the number of past releases behind each figure, how often surprises were priced in, and when the next one is due. Where it says the sample is under 10, say that and give no figure. Sizes are history, never a direction for the next print. event-calendar for the consensus and the time.' },
  { kind: 'priced', re: /\b(priced|pricing|odds|expect(ed|ations?)|consensus|how many (cuts|hikes))\b/,
    checks: 'cb-pricing and event-calendar first; give the market\'s number, how it changed this week, and what would move it.' },
  { kind: 'history', re: /\b(last time|happened before|how often|usually (happens?|does|do)|historically|in the past|ever (been|seen)|base rate|what (usually )?follows)\b/,
    checks: 'unusual first (how rare today is), then history with the condition that matches the question. Give the cases, what followed AGAINST ordinary days, and the noise flag; say "too few cases" under 20. Then evidence: a tested verdict outranks the history.' },
  { kind: 'track', re: /\b(were we right|was the desk right|how did (the desk|we|our call)|our (call|view|card)s?|track record|did (the desk|we) get)\b/,
    checks: 'track_record for the market (or the book). Own it plainly: what the desk said, how it scored, why it went wrong when it did (the evening lesson). A few days are an account, not evidence of skill.' },
  { kind: 'outlook', re: /\b(what (next|happens)|outlook|will (it|the|gold|the dollar)|going to|this week|tomorrow|ahead)\b/,
    checks: 'Do not predict. Give the scenarios (including "nothing much happens"), the events that decide between them, the desk\'s own view as the desk wrote it (and track_record: how its recent calls on this market went), what usually follows from history beside its benchmark, and the Evidence Book\'s verdict on any rule it leans on.' },
  { kind: 'concept', re: /\b(what (is|are|does)|how (does|do)|explain|meaning of|define)\b/,
    checks: 'Teach it: definition in one plain sentence, the everyday picture, how it shows up in markets now (one live number from a tool), and why the desk watches it. The library tool may hold a lesson on it.' },
  { kind: 'compare', re: /\b(vs\.?|versus|compared? (to|with)|better than|or)\b/,
    checks: 'Same measures for each side, side by side, then what the difference means.' },
];

/** Which playbook fits the question. Returns { kind, checks }. */
export function questionKind(q) {
  const s = String(q ?? '').toLowerCase().replace(/[’']/g, '');
  const p = PLAYBOOKS.find(x => x.re.test(s));
  return p ? { kind: p.kind, checks: p.checks } : { kind: 'general', checks: 'Look up what the question needs; answer in the shape above.' };
}

// ── THE NUMBER CHECK: every number in the answer should be in what the tools returned (or the base context / the question) ───────────

const NUM = /(?<![\w.])[-+−]?\d{1,3}(?:,\d{3})+(?:\.\d+)?|(?<![\w.])[-+−]?\d+(?:\.\d+)?/g;
const toNum = s => Number(String(s).replace(/[,+]/g, '').replace('−', '-'));
const decimals = s => (String(s).split('.')[1] ?? '').length;

/** Numbers in a text, as { raw, v } (commas removed). */
export function numbersIn(text) {
  return [...String(text ?? '').matchAll(NUM)].map(m => ({ raw: m[0], v: toNum(m[0]) })).filter(x => Number.isFinite(x.v));
}

/** A number followed by one of these is DATA however small it is: "3 bp", "5%", "2 cuts", "3 hikes", "4 of 11" (2026-12-22: these were exempt, so a wrong small figure passed). */
const DATA_UNIT = /^\s*(?:%|percent\b|per cent\b|bps?\b|basis points?\b|cuts?\b|hikes?\b|of\s+\d)/i;
/** Small counts, years and clock times are not checked (they are words more than data), unless a data unit follows. `after` = the text after the number. */
const exempt = (raw, v, before = '', after = '') => {
  const a = Math.abs(v);
  if (Number.isInteger(v) && a <= 12 && !DATA_UNIT.test(after)) return true;   // "two sentences", "5-year", "the 3 things"
  if (Number.isInteger(v) && a >= 1900 && a <= 2100) return true;         // years
  if (/^\d{1,2}$/.test(raw) && (/^:\d\d/.test(after) || /\d{1,2}:$/.test(before))) return true;   // clock times 13:40, either half (the old test of this never matched)
  return false;
};

const PCT_UNIT = /^\s*(?:%|percent\b|per cent\b)/i, BP_UNIT = /^\s*(?:bps?\b|basis points?\b)/i, PP_UNIT = /^\s*(?:%|percent\b|per cent\b|percentage points?\b|pp\b|points?\b)/i;
const DOWN_WORD = /\b(?:fell|fall(?:s|en|ing)?|down|lower|drop(?:s|ped|ping)?|lost|loss(?:es)?|los(?:e|es|ing)|short|negative|minus|below|declin\w+|decreas\w+|narrow\w*|tighter|tighten\w*|cut|weaker|weaken\w*|slid|slip\w*|discount|deficit|outflows?|under|behind|shrank|shrunk|smaller)\b/i;
/**
 * Numbers in `answer` that are not in `evidence` (the base context, the tool results and the question: NOT the memory of earlier answers, whose
 * numbers were true when they were looked up and may not be now), allowing for rounding to the answer's own precision. A restatement in
 * another unit counts only when the unit written explains it (2026-12-22: x100, /100 and a flipped sign used to count for any number):
 *   0.043 in the data may be written "4.3%" (a fraction as a percent) or 4.31 as "431 bp" (a percent as basis points): the number carries % or bp;
 *   25 in the data may be written "0.25%" or "0.25 points" (basis points as percent): the number carries %, points or pp;
 *   -0.5 in the data may be written "fell 0.5": an unsigned number with a down word beside it (fell, lower, short, minus, below ...).
 * Returns the raw strings (unique, at most 12). Pure.
 */
export function unsupportedNumbers(answer, evidence) {
  const ev = numbersIn(evidence).map(x => x.v);
  const out = new Set();
  const a = String(answer ?? '');
  for (const m of a.matchAll(NUM)) {
    const raw = m[0], v = toNum(raw); if (!Number.isFinite(v)) continue;
    const end = m.index + raw.length, after = a.slice(end, end + 20), before = a.slice(Math.max(0, m.index - 45), m.index);
    if (exempt(raw, v, before, after)) continue;
    const tol = Math.max(0.5 * 10 ** -decimals(raw), Math.abs(v) * 0.006), near = (c) => Math.abs(c - v) <= tol;
    const signed = /^[-+−]/.test(raw), down = !signed && (DOWN_WORD.test(before) || DOWN_WORD.test(after));
    const forms = e => [e, ...(PCT_UNIT.test(after) || BP_UNIT.test(after) ? [e * 100] : []), ...(PP_UNIT.test(after) ? [e / 100] : [])];
    const ok = ev.some(e => forms(e).some(near) || (down && forms(-e).some(near)));
    if (!ok) out.add(raw);
    if (out.size >= 12) break;
  }
  return [...out];
}

/** The note sent back to the model when its answer carries numbers no tool returned. */
export const checkNote = bad => `CHECK: these numbers in your answer are not in any tool result, the base context or the question: ${bad.join(', ')}. `
  + 'Either look them up with a tool, or remove them, or say they are approximate and where they come from. Then reply with the corrected { "answer", "spoken", "sources" }.';

/** The line the READER sees when numbers are still unsupported after the one retry (owner 2026-12-22: the unsupported numbers are named, not hidden in a field). */
export const readerNote = bad => (bad?.length ? `Check: ${bad.length === 1 ? 'this figure is' : 'these figures are'} in the answer but not in the data it looked up: ${bad.join(', ')}. Treat ${bad.length === 1 ? 'it' : 'them'} as unverified.` : '');

const shortWhen = v => { const s = String(v ?? ''); const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(s); return m ? (m[2] && m[2] !== '00:00' ? `${m[1]} ${m[2]}` : m[1]) : s.slice(0, 24); };
/**
 * DATA USED, written by code from the lookups actually made (2026-12-22: "Sources" was whatever the model said it used, a tool error reached the model as
 * text and nothing made the answer admit it, and a stale flag was only a request to mention). used = [{ label, ok, asOf, stale, staleWhy, error }], one per
 * lookup. Returns { line, warnings: [text] }: the line lists every lookup with its as-of and stale flag; a warning is written for each lookup that failed
 * and each that came back stale. '' and [] when nothing was looked up.
 */
export function dataUsed(used) {
  const list = (used ?? []).filter(u => u?.label);
  if (!list.length) return { line: 'Data used: no lookup was made; this answer rests on the base context only (today\'s book and the analysts\' headlines).', warnings: [] };
  const one = u => (u.ok === false ? `${u.label} (FAILED)` : `${u.label}${u.asOf ? ` (as of ${shortWhen(u.asOf)}${u.stale ? ', STALE' : ''})` : u.stale ? ' (STALE)' : ' (no as-of given)'}`);
  const failed = list.filter(u => u.ok === false), stale = list.filter(u => u.ok !== false && u.stale);
  const warnings = [
    ...(failed.length ? [`Warning: ${failed.length === 1 ? 'one lookup' : `${failed.length} lookups`} failed (${failed.map(u => `${u.label}: ${String(u.error ?? 'error').slice(0, 90)}`).join('; ')}), so nothing above comes from ${failed.length === 1 ? 'it' : 'them'}.`] : []),
    ...(stale.length ? [`Warning: stale data in ${stale.map(u => `${u.label}${u.staleWhy ? ` (${String(u.staleWhy).slice(0, 110)})` : ''}`).join('; ')}.`] : [])];
  return { line: `Data used: ${list.map(one).join('; ')}.`, warnings };
}

/** The labels of the answer's parts, bolded on the page. */
export const LABELS = ['Bottom line', 'Why', 'Think of it like', 'In context', 'What the market already thinks', 'What would change the picture', 'How sure'];

// ── DEEPSEEK HABITS (owner 2026-12-12: "assume these need deepseek apis, so manage speed and response semantics and style") ─────────────────
// What DeepSeek does that Claude rarely does, each fixed mechanically here so the page and the voice get the same shape whichever model ran:
//   - markdown on the labels ("**Bottom line:**", "### Why") and bullets made of "*";
//   - the answer as an object ({ "Bottom line": "...", "Why": "..." }) or a list of parts instead of one string;
//   - a warm-up ("Great question!") or a closing offer ("Let me know if ...", "Would you like ...");
//   - literal "\n" left in the string; labels in other cases ("BOTTOM LINE:", "Bottom Line -").

const LABEL_RX = new RegExp(`^\\s*(?:[#>*_\\-]+\\s*)*(${LABELS.map(l => l.replace(/ /g, '\\s+')).join('|')})\\s*(?:[*_]+)?\\s*[:\\-–]\\s*(?:[*_]+(?=\\s|$)\\s*)?`, 'i');
const canonical = s => LABELS.find(l => l.toLowerCase() === String(s).toLowerCase().replace(/\s+/g, ' ')) ?? s;

/** An answer that came back as an object or a list of parts -> the labelled text. A string passes through. */
export function answerFromParts(a) {
  if (typeof a === 'string') return a;
  if (Array.isArray(a)) return a.map(x => (typeof x === 'string' ? x : x && typeof x === 'object' ? `${x.label ?? x.part ?? x.title ?? ''}${x.label || x.part || x.title ? ': ' : ''}${x.text ?? x.content ?? ''}` : '')).filter(Boolean).join('\n\n');
  if (a && typeof a === 'object') return Object.entries(a).map(([k, v]) => `${canonical(k.replace(/_/g, ' '))}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n\n');
  return '';
}

const OPENERS = /^(?:great|good|excellent|interesting) question[.!]?\s*|^(?:sure|certainly|absolutely)[,.!]\s*/i;
const CLOSERS = /(?:\n|^|\s)(?:let me know[^.\n]*|would you like[^?\n]*\?|do you want[^?\n]*\?|feel free[^.\n]*|i hope (?:this|that) helps[^.\n]*|happy to (?:dig|go|help)[^.\n]*)[.!]?\s*$/i;

/** The answer tidied: labels plain and canonical at the start of a line, a blank line between parts, no markdown emphasis, no warm-up or closing offer. */
export function tidyAnswer(text) {
  let s = String(text ?? '').replace(/\\n/g, '\n').replace(/\r/g, '').trim();
  s = s.replace(OPENERS, '');
  const lines = s.split('\n').map(line => {
    const m = line.match(LABEL_RX);
    const body = m ? `${canonical(m[1].replace(/\s+/g, ' '))}: ${line.slice(m[0].length)}` : line;
    return body.replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|\s)__(.+?)__/g, '$1$2').replace(/^#{1,6}\s+/, '').replace(/^\s*\*\s+/, '- ');
  });
  s = lines.join('\n');
  // a label that starts mid-paragraph gets its own paragraph
  for (const l of LABELS) s = s.replace(new RegExp(`([^\\n])\\s+(${l.replace(/ /g, '\\s')}:)`, 'g'), (m0, a, b) => (/[.!?)]$/.test(a) ? `${a}\n\n${b}` : m0));
  s = s.replace(new RegExp(`\\n(?!\\n)(${LABELS.map(l => l.replace(/ /g, '\\s')).join('|')}):`, 'g'), '\n\n$1:');
  for (let i = 0; i < 2; i++) s = s.replace(CLOSERS, '').trim();
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

/** Advice the desk never gives (UK rules, owner 2026-12-04): words that tell the owner to act. */
const ADVICE_RX = /\b(you should (?:buy|sell|go long|go short|close|add|enter|exit|hold)|(?:i|we) (?:would|recommend) (?:buy|sell|go(?:ing)? long|go(?:ing)? short)|consider (?:buying|selling|going long|going short|closing|adding)|(?:set|place|move) (?:a|your) stop|take profit at|entry (?:at|around|near) \d|target (?:of|at) \d)/i;
/** Signs an answer reads like a wiki page, not a person: textbook phrases. */
const TEXTBOOK_RX = /\b(is defined as|it is important to note|it(?:'|’)s important to note|it is worth noting|several factors|a (?:number|variety) of factors|in summary|in conclusion|overall,|to summari[sz]e|plays a (?:key|crucial|significant) role)\b/i;
const HYPE_RX = /\b(explod\w*|skyrocket\w*|rocket(?:ed|ing|s)?|plummet\w*|crash(?:ed|es|ing)?|collaps\w*|carnage|bloodbath|meltdown|mayhem|frenzy|soar(?:ed|ing|s)?|tank(?:ed|ing)|went (?:wild|crazy|ballistic))\b/i;

/**
 * What is wrong with an answer's style, as short codes with a reason. `serious` ones (advice) send the answer back once with the number check;
 * the rest are reported (the eval and the review page count them) and tidied where they can be.
 */
export function styleIssues(answer, { mode = 'screen', spoken = '' } = {}) {
  const a = String(answer ?? ''), out = [];
  const m = a.match(ADVICE_RX); if (m) out.push({ code: 'advice', serious: true, why: `tells the owner to act ("${m[0]}"): description only` });
  const h = a.match(HYPE_RX); if (h) out.push({ code: 'hype', serious: false, why: `hype word "${h[0]}": say the size in typical days instead` });
  if (a.length > 40 && !/^Bottom line:/m.test(a)) out.push({ code: 'no-bottom-line', serious: false, why: 'no "Bottom line:" part' });
  const labels = LABELS.filter(l => new RegExp(`^${l}:`, 'm').test(a)).length, bullets = (a.match(/^\s*(?:[-•*]|\d+[.)])\s+/gm) ?? []).length;
  if (labels >= 4 || bullets >= 4) out.push({ code: 'wiki', serious: true, why: `reads like a template (${labels >= 4 ? `${labels} labelled parts` : `${bullets} bullet points`}): keep "Bottom line:", pick the two or three findings that matter and talk them through in short paragraphs` });
  const tb = a.match(TEXTBOOK_RX); if (tb) out.push({ code: 'textbook', serious: false, why: `textbook phrase "${tb[0]}": say it the way a person would` });
  if (/\?\s*$/.test(a)) out.push({ code: 'ends-on-question', serious: false, why: 'ends on a question' });
  if (/\*\*|^#{1,6}\s/m.test(a)) out.push({ code: 'markdown', serious: false, why: 'markdown left in the text' });
  const max = mode === 'voice' ? 700 : 2600;
  if (a.length > max) out.push({ code: 'too-long', serious: false, why: `${a.length} characters (aim under ${max})` });
  if (mode === 'voice' && spoken && spoken.split(/(?<=[.!?])\s+/).filter(Boolean).length > 3) out.push({ code: 'spoken-too-long', serious: false, why: 'the spoken line is more than two or three sentences' });
  return out;
}

/** The note sent back with the check round when the style is seriously off. */
export const styleNote = issues => `STYLE: ${issues.map(i => i.why).join('; ')}. Rewrite those parts: describe and explain like a person talking, never tell the owner what to do.`;
/** The answer as HTML: escaped (with the page's own `esc`), each part's label in bold, paragraphs kept. Browser-safe. */
export function answerHtml(text, esc) {
  const re = new RegExp(`(^|\\n)(${LABELS.map(l => l.replace(/ /g, '\\s')).join('|')}):`, 'g');
  return esc(String(text ?? '')).replace(re, (_, nl, l) => `${nl}<b>${l}:</b>`);
}
