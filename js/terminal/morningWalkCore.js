// js/terminal/morningWalkCore.js: the PURE half of the MORNING WALK (js/terminal/morningWalk.js, widget.morningwalk). No DOM, no fetch, no clock.
//
// WHY (owner, 2026-12-20: "I built so much I'm overwhelmed by data and don't know what is good or bad ... simplify my morning analysis, what I should be focused on").
// The terminal holds about two hundred panels. The walk adds none. It is the ORDER a trader reads a morning in: eight questions, each answered by ONE panel that already
// exists, with one line on what to look for there, and the grade of what stands behind it in the Evidence Book (js/core/morningSim.js gradeOf: the same words the 3D
// Morning room prints on its notes). The last step is the owner's own three lines, written before the desk's story is replayed and shown back the next morning.
//
// A step never states a result of its own. Its grade is the strongest Evidence Book entry it cites, read from the book at run time, so a verdict that is reopened
// changes the walk the same day; the test fails if a step cites an id the book does not hold. Most passed results say HOW FAR a market moves, not which way, and the
// step's own `limit` line says so wherever that matters. DESCRIPTION ONLY: no step is a call, a level or a trade.
import { gradeOf } from '../core/morningSim.js';

/**
 * The steps, in order. go = where the panel lives: { tab, ov? (an Overview section id), macro? (a Macro board surface), surface (what to bring into view),
 * alt? (the same question answered by a panel that does not need the morning's desk book: used when the first is not on screen, as at a weekend) }.
 * evidence = Evidence Book ids the panel's reading leans on (may be empty: the step is then "a reading, not tested"). limit = what the panel cannot tell you.
 */
export const STEPS = [
  { id: 'moved', q: 'What moved while I was away?', why: 'Start with what has already happened, sized against each market\'s own normal day, before any opinion.',
    look: 'Moves of two or more times a usual day, and whether a release or headline is matched to each. A big move with no cause listed is the one to look into.',
    limit: 'A matched headline is context for the move, not its proven cause.',
    go: { tab: 'overview', ov: 'today', surface: 'panel.ov.movedwhy', alt: { tab: 'world', surface: 'panel.world.movedwhy' } }, evidence: [] },
  { id: 'mood', q: 'What mood is the market in?', why: 'Stress changes how far everything travels today.',
    look: 'Which of the stress lights are on. An inverted VIX curve, a breadth wipe-out or implied vol well above realised each have a tested result behind them.',
    limit: 'Each tested flag says the coming days run WIDER. None says which way.',
    go: { tab: 'overview', ov: 'risk', surface: 'panel.ov.riskstate' }, evidence: ['vix-inversion', 'breadth-all-down', 'iv-over-rv-wider'] },
  { id: 'rates', q: 'What are central banks priced to do?', why: 'Rate expectations are the main macro driver of currencies; know what is already in the price.',
    look: 'For each bank: the next meeting, the move priced for it, and how that changed this week.',
    limit: 'A statement\'s tone is priced within half an hour (tested, nothing found for the next day). The one tested lean is the dollar\'s average drift after a Fed meeting, a base rate.',
    go: { tab: 'macro', macro: 'panel.macro.cbsummary', surface: 'panel.macro.cbsummary' }, evidence: ['post-fomc-usd-drift', 'cb-tone-direction', 'priced-in'] },
  { id: 'events', q: 'What is released today, and how big can it be?', why: 'Releases are when the day\'s range is made; about half of a release day\'s range comes after the print.',
    look: 'The time of each high-impact release, its usual 30-minute move, and consensus against the previous print.',
    limit: 'Size only. The direction after a release is a coin flip in the desk\'s own tests.',
    go: { tab: 'overview', ov: 'today', surface: 'panel.ov.releases', alt: { tab: 'cal', surface: 'panel.cal.ecogrid' } }, evidence: ['event-impact-map', 'pre-release-ranging', 'surprise-size-pooled-fx'] },
  { id: 'range', q: 'How far can each market travel today?', why: 'This is what the desk measures best: the expected range and how much of it is already used.',
    look: 'On each card: the share of the forecast day\'s range used so far (the list opens sorted by it) and which forecast lines have traded. A market that has used most of its range early tends to have a wider afternoon.',
    limit: 'The range lines are waypoints, not walls: from the 75th percentile line about two days in five go on to the 90th.',
    // 2026-12-29: this step landed on the day-shape line, which has never held a forecast ("no day forecast for ..."), 1,500 px down the Risk section. The answer
    // the step describes is on Markets: every market's card with its forecast lines and the share of the day's range used, opened here sorted by range used.
    go: { tab: 'assets', surface: 'tab.assets', sort: 'range', el: 'assetgrid' }, evidence: ['forecast-pick', 'combined-range', 'first-hour-fraction', 'fast-start-rest-of-day', 'line-touch-reach'] },
  { id: 'strength', q: 'Who is strong and who is weak?', why: 'A pair is two currencies; the cleanest read is the strongest against the weakest.',
    look: 'Where the desk\'s morning read and the price read of the last hours agree, and where they disagree.',
    limit: 'Strength describes the last hours. Nothing banked says it continues.',
    go: { tab: 'overview', ov: 'currencies', surface: 'panel.ov.priceread' }, evidence: [] },
  { id: 'crowd', passedFor: 'TWO NARROW FACTS, NOT FOR A CROWD ON ITS OWN', q: 'Where is the crowd?', why: 'Stretched positioning is where a move can run out of buyers or sellers.',
    look: 'Markets where speculators sit in the top or bottom tenth of their own three-year history, and the biggest four-week shifts.',
    limit: 'The data is weekly and three days old when published. What passed is narrow: a pullback in a crowded trend is followed by a different four weeks, and on a release day price leans a little (3 to 4 pips on EUR/USD, before costs) against the crowd. A crowd on its own has no tested direction, and the rows of the table say so.',
    go: { tab: 'pos', surface: 'tab.pos', el: 'poscot' }, evidence: ['cot-crowding-p5', 'positioning-into-release-direction'] },
  { id: 'desk', q: 'What does the desk think, and what would prove it wrong?', why: 'Read the desk\'s view last, so you meet it with your own picture already formed.',
    look: 'The one-sentence read of the day, then each call\'s "what would change it" line on its card. The regime card\'s "what would flip it" is on Today, under the regime word.',
    limit: 'The desk\'s read is an argument written by analysts over this morning\'s data. It is not a tested forecast.',
    go: { tab: 'overview', ov: 'desk', surface: 'panel.ov.book' }, evidence: [] },
];
export const STEP_IDS = STEPS.map(s => s.id);
export const EVIDENCE_IDS = [...new Set(STEPS.flatMap(s => s.evidence))];

/** The walk with each step graded. `evidence` = { id: { verdict, use } } (from js/deskEvidence.js); with none, every step is a reading and says so. */
export function gradedSteps(evidence = {}) {
  return STEPS.map((s, i) => ({ ...s, n: i + 1, of: STEPS.length + 1, grade: gradeOf(s.evidence, evidence) }));
}
/** { id: { verdict, use } } from the Evidence Book's entries, for the ids the walk cites only. */
export function evidenceMap(entries) {
  const want = new Set(EVIDENCE_IDS), out = {};
  for (const e of Array.isArray(entries) ? entries : []) if (e && want.has(e.id)) out[e.id] = { verdict: e.verdict, use: e.use ?? null };
  return out;
}

// ── the owner's three lines ──
export const LINES_KEY = 'deskMorningLines:v1', LINES_KEEP = 45, LINE_MAX = 280;
export const LINE_PROMPTS = ['What I expect today', 'Why', 'What would prove me wrong'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, LINE_MAX);
/** Anything -> a safe store: { 'YYYY-MM-DD': [l1, l2, l3] }, only real dates with at least one line, the newest LINES_KEEP days. */
export function sanitizeLines(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = {};
  for (const d of Object.keys(src).filter(k => DAY.test(k)).sort().reverse()) {
    const a = Array.isArray(src[d]) ? [0, 1, 2].map(i => clean(src[d][i])) : null;
    if (a && a.some(Boolean) && Object.keys(out).length < LINES_KEEP) out[d] = a;
  }
  return out;
}
/** The store with today's lines set (or the day removed when all three are empty). */
export function withLines(store, day, lines) {
  const s = { ...sanitizeLines(store) }; if (!DAY.test(String(day))) return s;
  const a = [0, 1, 2].map(i => clean(lines?.[i]));
  if (a.some(Boolean)) s[day] = a; else delete s[day];
  return sanitizeLines(s);
}
/** The most recent day BEFORE `day` that has lines: { day, lines } or null. What you wrote last time, to check against what happened. */
export function lastBefore(store, day) {
  const s = sanitizeLines(store), d = Object.keys(s).filter(k => k < String(day)).sort().pop();
  return d ? { day: d, lines: s[d] } : null;
}
/** The London calendar date of a moment, YYYY-MM-DD. */
export const londonDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date(ms));
