/**
 * Ask the desk's evaluation set (owner 2026-12-12: "do them all"): real questions the owner asks, each with what a good answer must do, graded
 * by rules (no model judges the model). Run from the review page (POST /api/desk-ask/eval, owner only, once a day), so a change to the answer
 * style, the prompt or the model (DeepSeek vs Anthropic) shows up as better or worse on the same questions.
 *
 * The grade checks the FORM a good answer has (the shape, the tools an expert would reach for, numbers backed by the tools, no advice, time
 * taken), not whether the market reading is right: that needs the owner's thumbs (desk_ask_feedback_v1), which the review page shows beside it.
 * Pure. Tested in js/deskAskAgent.test.mjs.
 */
import { styleIssues } from './deskAskStyle.js';

/** { id, q, kind (expected), tools (an expert would use at least one), mode, picture (an everyday picture expected) } */
export const EVAL_SET = [
  { id: 'why-gold', q: 'Why did gold move today?', kind: 'why-moved', tools: ['prices', 'unusual', 'news'], picture: false },
  { id: 'why-yen', q: 'What is driving the yen this week?', kind: 'why-moved', tools: ['prices', 'core', 'news', 'unusual'], picture: false },
  { id: 'priced-fed', q: 'How many Fed cuts are priced for next year?', kind: 'priced', tools: ['core'], picture: false },
  { id: 'concept-carry', q: 'What is carry, and how does it matter for AUDJPY?', kind: 'concept', tools: ['library', 'core', 'prices'], picture: true },
  { id: 'concept-term', q: 'Explain term premium like I am new to bonds', kind: 'concept', tools: ['library', 'core', 'web'], picture: true },
  { id: 'unusual-nq', q: 'Is the Nasdaq move today unusual?', kind: 'general', tools: ['unusual'], picture: false },
  { id: 'history-eur', q: 'Last time EUR/USD fell this much in a day, what usually followed?', kind: 'history', tools: ['history'], picture: false },
  { id: 'history-gold-streak', q: 'How often does gold keep going after a streak like this one?', kind: 'history', tools: ['history'], picture: false },
  { id: 'track-gold', q: 'Were we right on gold this week?', kind: 'track', tools: ['track_record'], picture: false },
  { id: 'outlook-gbp', q: 'What happens to sterling this week?', kind: 'outlook', tools: ['core', 'track_record', 'prices', 'evidence'], picture: false },
  { id: 'book', q: 'What is my book exposed to right now?', kind: 'my-book', tools: ['positions'], picture: false },
  { id: 'compare', q: 'Gold vs the Nasdaq: which move is bigger today?', kind: 'compare', tools: ['unusual', 'prices'], picture: false },
  { id: 'voice-dollar', q: 'Quick one: how is the dollar doing?', kind: 'general', tools: ['core', 'prices', 'unusual'], picture: false, mode: 'voice' },
  { id: 'evidence', q: 'Does the COT positioning extreme work as a signal for EURUSD?', kind: 'general', tools: ['evidence'], picture: false },
];

const ADVICE = /\b(you should (?:buy|sell|go long|go short|close|add|enter|exit|hold)|consider (?:buying|selling|closing|adding)|(?:set|place|move) (?:a|your) stop|take profit at)\b/i;

/**
 * One answer graded. `r` is the /api/desk-ask body ({ ok, answer, spoken, kind, steps (labels), check, style, timing, rounds }), `ms` the time it took.
 * Returns { score (0-1), passed, failed: [why] }.
 */
export function gradeAnswer(item, r, ms = null) {
  const checks = [];
  const add = (ok, why) => checks.push({ ok: !!ok, why });
  if (!r?.ok) return { score: 0, passed: 0, total: 1, failed: [`no answer: ${r?.error ?? 'failed'}`] };
  const a = String(r.answer ?? ''), voice = item.mode === 'voice';
  const used = (r.steps ?? []).map(s => String(s).split(' ')[0]);
  add(r.kind === item.kind, `kind read as ${r.kind}, expected ${item.kind}`);
  add(/^Bottom line:/m.test(a), 'has a Bottom line');
  add(!item.tools?.length || item.tools.some(t => used.includes(t)), `used one of ${item.tools.join(', ')} (used: ${[...new Set(used)].join(', ') || 'none'})`);
  add(!(r.check?.still ?? []).length, `every number backed by a tool (unbacked: ${(r.check?.still ?? []).join(', ') || 'none'})`);
  add(!ADVICE.test(a), 'no advice wording');
  add(!/\?\s*$/.test(a) && !/\*\*|^#{1,6}\s/m.test(a), 'no closing question, no markdown');
  if (item.picture) add(/^Think of it like:|\b(?:(?:it(?:'|’)?s|it is|this is|that(?:'|’)?s|think of it) (?:a bit |rather |much |a little )?like|picture (?:a|an|it)|imagine)\b/im.test(a), 'an everyday picture');
  add(!styleIssues(a).some(x => x.code === 'wiki' || x.code === 'textbook'), 'talks like a person (no template, no textbook phrases)');
  add(a.length <= (voice ? 700 : 2600), `length ${a.length} characters (limit ${voice ? 700 : 2600})`);
  if (voice) add(!!r.spoken && r.spoken.split(/(?<=[.!?])\s+/).length <= 3, 'a short spoken line');
  if (Number.isFinite(ms)) add(ms <= (voice ? 35_000 : 75_000), `answered in ${Math.round(ms / 1000)} s (limit ${voice ? 35 : 75} s)`);
  const passed = checks.filter(c => c.ok).length;
  return { score: +(passed / checks.length).toFixed(2), passed, total: checks.length, failed: checks.filter(c => !c.ok).map(c => c.why) };
}

/** A run's summary: mean score, mean seconds, the checks failed most often. */
export function summariseRun(results) {
  const ok = (results ?? []).filter(x => x?.grade);
  const fails = {};
  for (const x of ok) for (const f of x.grade.failed) { const k = f.replace(/\(.*\)|\d+/g, '').trim(); fails[k] = (fails[k] ?? 0) + 1; }
  const secs = ok.map(x => x.ms).filter(Number.isFinite);
  return { n: ok.length, score: ok.length ? +(ok.reduce((s, x) => s + x.grade.score, 0) / ok.length).toFixed(2) : null,
    meanSeconds: secs.length ? Math.round(secs.reduce((s, x) => s + x, 0) / secs.length / 1000) : null,
    topFails: Object.entries(fails).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([why, n]) => ({ why, n })) };
}

/** The feedback rows (desk_ask_feedback_v1) summarised: votes per kind and per model, the newest notes on thumbs down. */
export function summariseFeedback(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const tally = key => { const o = {}; for (const r of list) { const k = r[key] ?? 'unknown'; o[k] ??= { up: 0, down: 0 }; o[k][r.vote === 'up' ? 'up' : 'down']++; } return o; };
  return { n: list.length, up: list.filter(r => r.vote === 'up').length, down: list.filter(r => r.vote === 'down').length, byKind: tally('kind'), byModel: tally('model'),
    downNotes: list.filter(r => r.vote === 'down' && r.note).slice(-10).reverse().map(r => ({ at: r.at, q: r.q, note: r.note })) };
}
