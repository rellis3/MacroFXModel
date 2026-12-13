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
  { kind: 'catch-up', re: /\b(what(s| has| have)? (changed|moved|happened)|catch me up|anything new|since (i )?last|brief me)\b/,
    checks: 'Lead with the one or two changes that matter most, then the rest in a line each. Say plainly when little has changed.' },
  { kind: 'my-book', re: /\b(my (book|positions?|trades?|account)|open (positions?|trades?)|p&l|pnl|drawdown)\b/,
    checks: 'positions tool first. Describe the exposure (what moves it, which events are near, how it has done today) without advising to close, add or hold.' },
  { kind: 'why-moved', re: /\b(why|what (drove|caused|is driving|moved)|explain the (move|drop|rally|sell-?off))\b/,
    checks: 'Time the move (prices at M5/M15) and match it to news timestamps; unusual says how big it is in typical days. Check rates (2y, cb-pricing), risk mood (risk-state), the dollar (ccy-strength), positioning (cot, oi) and the calendar. Split the move into legs. Say when no cause lines up in time.' },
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

/** Small counts, years and dates are not checked (they are words more than data). */
const exempt = (raw, v, ctx) => {
  const a = Math.abs(v);
  if (Number.isInteger(v) && a <= 12) return true;                        // "two sentences", "5-year", "3 hikes"
  if (Number.isInteger(v) && a >= 1900 && a <= 2100) return true;         // years
  if (/^\d{1,2}$/.test(raw) && /\d{1,2}:$|^:\d/.test(ctx)) return true;   // clock times 13:40
  return false;
};

/**
 * Numbers in `answer` that are not in `evidence` (base context, tool results, the question), allowing for rounding to the answer's own
 * precision and for % vs fraction vs bp restatements. Returns the raw strings (unique, at most 12). Pure.
 */
export function unsupportedNumbers(answer, evidence) {
  const ev = numbersIn(evidence).map(x => x.v);
  const out = new Set();
  const a = String(answer ?? '');
  for (const m of a.matchAll(NUM)) {
    const raw = m[0], v = toNum(raw); if (!Number.isFinite(v)) continue;
    const ctx = a.slice(Math.max(0, m.index - 3), m.index) + '|' + a.slice(m.index + raw.length, m.index + raw.length + 3);
    if (exempt(raw, v, ctx.replace('|', ''))) continue;
    const tol = Math.max(0.5 * 10 ** -decimals(raw), Math.abs(v) * 0.006);
    const ok = ev.some(e => [e, e * 100, e / 100, -e].some(c => Math.abs(c - v) <= tol));
    if (!ok) out.add(raw);
    if (out.size >= 12) break;
  }
  return [...out];
}

/** The note sent back to the model when its answer carries numbers no tool returned. */
export const checkNote = bad => `CHECK: these numbers in your answer are not in any tool result, the base context or the question: ${bad.join(', ')}. `
  + 'Either look them up with a tool, or remove them, or say they are approximate and where they come from. Then reply with the corrected { "answer", "spoken", "sources" }.';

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
