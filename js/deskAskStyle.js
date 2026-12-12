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

/** The answer's shape, as prompt text. Labels are written as plain words the owner can scan, one short paragraph each. */
export const ANSWER_SHAPE = `HOW TO ANSWER (like an expert explaining to a smart friend who is not a markets professional)
Write the answer in these parts, each a short paragraph that starts with its label. Leave a part out when it does not fit the question
(a plain fact lookup needs only the Bottom line and In context).
- "Bottom line:" one or two sentences that answer the question asked, directly. No warm-up.
- "Why:" the chain of cause and effect, link by link (A, which means B, which moves C). Name the weakest link in the chain.
- "Think of it like:" ONE everyday picture that carries the mechanism (a coat check, a queue, a thermostat, a see-saw). It must match how
  the thing actually works, not just sound nice. One to three sentences. Skip it for a plain number lookup.
- "In context:" make every important number mean something: against its own history (biggest since when, the usual range), against
  peers, and how fast it is changing. A move is split into its parts before it is read (which leg of a spread moved, rates versus risk).
- "What the market already thinks:" what is priced (central-bank pricing, positioning, options) and how price reacted to the news. A good
  story the market already believes is old news.
- "What would change the picture:" the data, event or level that would show this reading is wrong, and what is next on the calendar.
- "How sure:" what the data shows versus what is inference, the time horizon it applies to, and what the data cannot tell us.
Plain words: the first time a term of art appears (basis point, carry, gamma, term premium, breakeven), explain it in a few words in
brackets. Short sentences. Numbers with their units and when they are from ("4.31% at 13:40", "as of Friday's close").`;

/** A worked example of the shape (illustrative: its numbers come from a filed note, never reuse them in an answer). */
export const EXAMPLE = `EXAMPLE of the shape (a question from the past; the numbers belong to that day and must never be reused):
Q: The yield curve is nearly flat. Does that mean a recession is coming?
Bottom line: Not on its own. This flattening came from the Fed side, not from fear about growth.
Why: The 2s10s spread (the 10-year yield minus the 2-year) fell from about 70 bp to 18 bp (a basis point is 0.01 percentage point). A
curve can flatten two ways: the 10-year falls because markets expect weaker growth, or the 2-year rises because markets expect more Fed
hikes. This time the 2-year did most of the moving, so the market was pricing policy, not a slump. The weak link: a flat curve can still
turn into a growth story if the 10-year starts falling.
Think of it like: a see-saw that levels out. It matters whether the high end came down (growth worries) or the low end went up (the Fed).
Here the low end went up.
In context: 18 bp is the flattest since the curve un-inverted. Past recessions came after the curve inverted and then re-steepened, not
at the flat point itself.
What the market already thinks: the next hike is almost fully priced, so the 2-year has little room left to rise on it.
What would change the picture: a drop in the 10-year on weak data (a bull flattener) would turn this into a growth story.
How sure: the split into the two legs is arithmetic. Whether it leads to a recession is a forecast the curve cannot make alone.`;

/** The kinds of question, each with the checks an expert would run before answering. First match wins; 'general' otherwise. */
export const PLAYBOOKS = [
  { kind: 'catch-up', re: /\b(what(s| has| have)? (changed|moved|happened)|catch me up|anything new|since (i )?last|brief me)\b/,
    checks: 'Lead with the one or two changes that matter most, then the rest in a line each. Say plainly when little has changed.' },
  { kind: 'my-book', re: /\b(my (book|positions?|trades?|account)|open (positions?|trades?)|p&l|pnl|drawdown)\b/,
    checks: 'positions tool first. Describe the exposure (what moves it, which events are near, how it has done today) without advising to close, add or hold.' },
  { kind: 'why-moved', re: /\b(why|what (drove|caused|is driving|moved)|explain the (move|drop|rally|sell-?off))\b/,
    checks: 'Time the move (prices at M5/M15) and match it to news timestamps. Check rates (2y, cb-pricing), risk mood (risk-state), the dollar (ccy-strength), positioning (cot, oi) and the calendar. Split the move into legs. Say when no cause lines up in time.' },
  { kind: 'priced', re: /\b(priced|pricing|odds|expect(ed|ations?)|consensus|how many (cuts|hikes))\b/,
    checks: 'cb-pricing and event-calendar first; give the market\'s number, how it changed this week, and what would move it.' },
  { kind: 'outlook', re: /\b(what (next|happens)|outlook|will (it|the|gold|the dollar)|going to|this week|tomorrow|ahead)\b/,
    checks: 'Do not predict. Give the scenarios (including "nothing much happens"), the events that decide between them, the desk\'s own view as the desk wrote it, and the Evidence Book\'s verdict on any rule it leans on.' },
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
/** The answer as HTML: escaped (with the page's own `esc`), each part's label in bold, paragraphs kept. Browser-safe. */
export function answerHtml(text, esc) {
  const re = new RegExp(`(^|\\n)(${LABELS.map(l => l.replace(/ /g, '\\s')).join('|')}):`, 'g');
  return esc(String(text ?? '')).replace(re, (_, nl, l) => `${nl}<b>${l}:</b>`);
}
