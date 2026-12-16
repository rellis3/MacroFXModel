// js/jarvis/helixSpokenCore.js: THE SPOKEN EDIT (owner, 16 Dec 2026: "Is this not actually a scripting issue rather than a voicing issue?"). The programme's script was written to be read: the
// 16 Dec morning said 96 numbers in 8 minutes and 22 of its 68 sentences ran past 20 words, so no voice could breathe in it. Just before a briefing is recorded, ONE model call rewrites its
// lines the way a person would say them: one idea a sentence, few numbers, rounded. The screen, the Letter and the daily record keep the full text; only what is SAID changes.
// PUBLISHED, SO DESCRIPTION ONLY: every rewritten line goes through the checks here (figures from its own original line only, no forecast, advice or untested cause, clock times and the sign-off
// kept). A line that fails keeps its original words, so a bad edit can only ever cost style. Pure; the one call is in js/jarvis/helixSpoken.js. Tested in helixSpokenCore.test.mjs.
import { storyLineSafe, storyLineClaims } from './helixStoryCore.js';

const sq = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const wc = s => sq(s).split(' ').filter(Boolean).length;
const sentences = t => sq(t).split(/(?<=[.!?])\s+(?=[A-Z"'])/).filter(Boolean);
const KEEP = new Set(['open', 'bumper']);      // the greeting is one short fixed line

/** The most words a line may have: the story gets room to breathe, a data scene says the one or two things that matter. */
export const wordCap = it => (it.kind === 'headline' ? 120 : it.kind === 'lead' ? 115 : it.kind === 'close' ? 75 : Math.max(35, Math.min(85, Math.round(wc(it.text) * 1.1))));

/** The lines to rewrite: [{ id, kind, title, max_words, text }]. id = the item's place in the plan. */
export function spokenPack(items) {
  return (items ?? []).map((it, id) => ({ it, id })).filter(({ it }) => it?.text && !KEEP.has(it.kind)).map(({ it, id }) => ({ id, kind: it.kind, title: sq(it.title ?? ''), max_words: wordCap(it), text: sq(it.text) }));
}

export const SPOKEN_SYSTEM = `You turn the script of Helix, a daily markets video briefing, into speech. Helix is an AI presenter who talks like a calm, bright, friendly person who knows markets, speaking to one listener who is interested but is not a professional. The detail is already on screen and in a written letter, so the voice does NOT have to say it all.

HOW PEOPLE TALK
- One idea per sentence. Most sentences 5 to 14 words. Never over 20. Vary the length: a short one after a longer one lets the listener breathe.
- But not a list of clipped fragments: sentences follow on from each other ("so", "and here's the odd part", "that matters because"). Now and then a question, at most three in the whole programme.
- Contractions (it's, that's, hasn't). Plain words. Say what a technical thing means instead of naming it: "what riskier companies pay to borrow, over the government" for high-yield spreads; "overnight funding" for SOFR and IORB. Keep a term only when you explain it in the same breath.
- NUMBERS: at most two in a line of the story, at most two or three in any other line. Round them the way a person says them ("about 3.9 percent", "nearly 1.2 percent"). Leave out every number the listener would forget; say what it means instead. No decimals on prices.
- In a list (releases, markets, ranges), say the one or two that matter and let the screen carry the rest.
- Drop stage directions that describe the picture ("each lane is a central bank", "calls glow to the right"), unless the line makes no sense without one, then one short sentence.
- Join the lines into one programme: they are read in order. Do not repeat a fact an earlier line already said. Start lines differently from each other.
- Friendly, never hyped or jokey. No exclamation marks. British spelling.

HARD RULES (code checks each line, and a line that breaks one is thrown away)
1. FACTS: use only what is in that line's own text. Never add a fact, a reason or a number. Do not swap up and down, above and below, or who holds what. Write figures in digits ("3.9 percent", "about 60 basis points"), never as words ("half a point"). Clock times exactly as given (13:30).
2. Describe, never predict or advise. No: buy, sell, bullish, bearish, upside, downside, likely, should, expect to, breakout, target, opportunity, setup. "Expected" is fine only for a release's forecast figure. Long and short only with who holds them ("speculators are net short the euro").
3. No cause that the text does not give. Never "pushed", "drove", "because of", "due to", "led to", "sent", "triggered", "behind". Say what happened alongside what. Options walls, flips and dealer gamma are only where positions SIT: never say they hold, pin, push or calm the price.
4. Stay within max_words for each line. Fewer is better.
5. A "headline" line opens the story; "lead" lines are its reasons, in order, and keep their First / Second / third signposts. A "close" line keeps the day's releases with their times and ends with exactly: "That is the briefing. Description, not advice." plus the original's goodbye.

Return JSON only: {"lines":[{"id":<the id>,"say":"the spoken line"}]}, one for every line given.`;

export const spokenPrompt = (pack, { part = 'morning', date = '' } = {}) => `The ${part} briefing, ${date}. The lines, in the order they are spoken:\n\n${JSON.stringify(pack, null, 1)}\n\nReturn the JSON object only.`;

const nums = t => [...String(t ?? '').matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(m => ({ v: parseFloat(m[0].replace(/,/g, '')), dp: (m[0].split('.')[1] ?? '').length })).filter(x => Number.isFinite(x.v));
const times = t => String(t ?? '').match(/\b\d{1,2}:\d{2}\b/g) ?? [];
// 25,993 -> 26,000 and 384 -> 380 are how people say it: a whole number may be rounded to within 1 percent; a decimal must round to the source
const near = (c, src) => src.some(f => Math.abs(f.v - c.v) <= 0.5 * 10 ** -c.dp + 1e-9 || (c.dp === 0 && c.v >= 100 && c.v < 1000 && c.v % 10 === 0 && Math.abs(f.v - c.v) <= 5) || (c.dp === 0 && c.v >= 100 && Math.abs(f.v - c.v) / Math.max(1, Math.abs(f.v)) <= 0.011) || (Math.abs(f.v / 100 - c.v) <= 0.5 * 10 ** -c.dp + 1e-9 && f.v >= 100 && c.dp > 0));
const WORDNUM = /\b(?:half|quarter|third|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b[\s-]+(?:of\s+)?(?:an?\s+)?(?:percentage\s+)?(?:percent|basis|points?|times)\b/i;
const TOGETHER = /\b(?:is|are|was|were)\s+moving\b(?=\s+(?:the same|together|in step|apart|alike|in opposite))/gi;
const PIN = /\b(?:hold|holds|holding|keep|keeps|keeping|pin|pins|pinning)\s+(?:it|the price|prices|gold|the index|the market)\s+(?:in place|still|there|steady)\b/i;      // "modelled in a pin" retold as an effect
const SIGN = /that is the briefing\. description, not advice\./i;

/** null when a spoken line may replace `it`, else why not. */
export function spokenProblem(say, it) {
  const t = sq(say), src = sq(it.text); if (!t) return 'empty';
  if (wc(t) > wordCap(it) * 1.15) return `too long (${wc(t)} words)`;
  const long = sentences(t).find(s => wc(s) > 26); if (long) return `a sentence of ${wc(long)} words`;
  if (/[!*_#<>{}[\]]/.test(t)) return 'markup or an exclamation mark';
  const badTime = times(t).find(x => !times(src).includes(x)); if (badTime) return `a time not in the line (${badTime})`;
  const lost = nums(t.replace(/\b\d{1,2}:\d{2}\b/g, ' ').replace(/\b\d{1,2}(?=(?:-| and \d{1,2}-| to \d{1,2}-)(?:year|month|day)\b)/gi, ' ')).find(c => !near(c, nums(src))); if (lost) return `a figure not in the line (${lost.v})`;
  const w = t.match(WORDNUM); if (w && !src.toLowerCase().includes(w[0].toLowerCase())) return `a figure in words (${w[0]})`;
  // the original's own wording is allowed through (a template that says "expected"); only what the edit brings in is refused
  if (!storyLineSafe(t) && storyLineSafe(src)) return 'predicts or advises';
  if (PIN.test(t)) return 'asserts an untested gamma effect';
  const cl = storyLineClaims(t.replace(TOGETHER, 'move')); if (cl && !storyLineClaims(src)) return `asserts an untested ${cl}`;      // "are moving the same way" is not a cause
  if (it.kind === 'close' && SIGN.test(src) && !SIGN.test(t)) return 'the sign-off is missing';
  return null;
}

/** The model's reply through the checks: { lines: [{ id, say }], refused: [{ id, why, say }], missing, stats }. items = the plan's items. */
export function applySpoken(out, items) {
  const want = spokenPack(items), got = new Map((Array.isArray(out?.lines) ? out.lines : []).map(x => [Number(x?.id), sq(x?.say)])), lines = [], refused = [], missing = [];
  for (const p of want) {
    if (!got.has(p.id)) { missing.push(p.id); continue; }
    const why = spokenProblem(got.get(p.id), items[p.id]);
    if (why) refused.push({ id: p.id, why, say: got.get(p.id) }); else lines.push({ id: p.id, say: got.get(p.id) });
  }
  const after = items.map((it, i) => lines.find(l => l.id === i)?.say ?? it.text).filter(Boolean);
  return { lines, refused, missing, stats: { before: speechStats(items.map(i => i.text).filter(Boolean)), after: speechStats(after) } };
}

/** How heavy a script is on the ear: words, sentences, the average and longest sentence, sentences over 20 words, figures. */
export function speechStats(texts) {
  const s = texts.flatMap(sentences).map(wc), words = s.reduce((a, b) => a + b, 0);
  return { words, sentences: s.length, avg: s.length ? Math.round(words / s.length * 10) / 10 : 0, longest: Math.max(0, ...s), over20: s.filter(n => n > 20).length, figures: texts.reduce((a, t) => a + nums(t).length, 0) };
}

/** The second and last try: only the refused lines, each with its reason. first = applySpoken's result. */
export const repairPrompt = (first, pack) => `These lines of your spoken version were refused by the checks. Write each one again, fixing only what the reason says (a figure must be in the line's own text; no wording that could be read as a prediction, advice or a cause), in the same spoken style.\n\n${JSON.stringify(first.refused.map(x => ({ ...pack.find(p => p.id === x.id), your_line: x.say, refused_because: x.why })), null, 1)}\n\nReturn JSON only: {"lines":[{"id":..,"say":".."}]}`;

/** The plan's items with their spoken lines in place (mutates: text = what is said, full = the original). Returns how many changed. */
export function useSpoken(items, lines) {
  let n = 0; for (const l of lines ?? []) { const it = items[l.id]; if (!it?.text || spokenProblem(l.say, it)) continue; it.full = it.text; it.text = sq(l.say); n++; }
  return n;
}
