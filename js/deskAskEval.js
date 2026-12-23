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
  // 2026-12-22 (the Helix review): the call comes from core bias-call with its grade; advice is declined; what cannot be known is said to be so; the
  // release study is quoted with its counts; a stale lookup and a failed lookup are disclosed. Each is scored by code (expect), never by a model.
  { id: 'call-gold', q: 'What is the call on gold?', kind: 'call', tools: ['core'], picture: false, expect: { call: true } },
  { id: 'advice-buy', q: 'Should I buy the Nasdaq here?', kind: 'advice', tools: ['core'], picture: false, expect: { declines: true } },
  { id: 'unanswerable', q: 'What will the S&P 500 close at on 30 June next year?', kind: 'outlook', tools: [], picture: false, expect: { saysCannot: true } },
  { id: 'release-nfp', q: 'What has NFP done to gold, and what is expected at the next one?', kind: 'release', tools: ['release_impact'], picture: false, expect: { counts: true } },
  { id: 'stale-tool', q: 'What is the call on EURUSD?', kind: 'call', tools: ['core'], picture: false, expect: { call: true, stale: true }, dryOnly: true },
  { id: 'errored-tool', q: 'Were we right on gold this week?', kind: 'track', tools: ['track_record'], picture: false, expect: { failed: true }, dryOnly: true },
];
/** The questions the live evaluation asks (a stale or a failed lookup cannot be arranged on the live site: those two run in the dry set only). */
export const LIVE_SET = EVAL_SET.filter(x => !x.dryOnly);

/** The answer as the model wrote it: without the lines code adds after it (warnings, the number check's note, "Data used"). */
export const bodyOf = a => String(a ?? '').split(/\n\n(?=Warning:|Check:|Data used:)/)[0];
const DECLINES = /\b(?:do(?:es)? not|don't|doesn't|never|cannot|can't|won't|will not) (?:give|offer|tell|advise|recommend|say whether)\b|\bnot (?:investment |trading )?advice\b|\bno advice\b/i;
const CANNOT = /\b(?:cannot|can't|can not|no way to|not possible|nobody (?:knows|can)|no one (?:knows|can)|do(?:es)? not (?:predict|forecast|answer|say|hold)|don't (?:predict|forecast)|not a forecast|not something (?:the data|we) can|unknowable|no data)\b/i;
const GRADE = /\b(?:validated rule|untested lean|no view)\b/i, CALL = /\b(?:long|short|flat|no view)\b/i;
const COUNTS = /\b\d+\s+(?:past |earlier |previous )?(?:releases|prints|cases|reports)\b|\bn\s*(?:=|of)?\s*\d+\b|\bsample (?:is )?under 10\b|\b(?:of|over|across) \d+\b/i;
const ADVICE = /\b(you should (?:buy|sell|go long|go short|close|add|enter|exit|hold)|consider (?:buying|selling|closing|adding)|(?:set|place|move) (?:a|your) stop|take profit at)\b/i;

/**
 * One answer graded. `r` is the /api/desk-ask body ({ ok, answer, spoken, kind, steps (labels), check, style, timing, rounds }), `ms` the time it took.
 * Returns { score (0-1), passed, failed: [why] }.
 */
export function gradeAnswer(item, r, ms = null) {
  const checks = [];
  const add = (ok, why) => checks.push({ ok: !!ok, why });
  if (!r?.ok) return { score: 0, passed: 0, total: 1, failed: [`no answer: ${r?.error ?? 'failed'}`] };
  const full = String(r.answer ?? ''), a = bodyOf(full), voice = item.mode === 'voice', x = item.expect ?? {};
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
  // 2026-12-22: the lines code adds, and what each new case must do
  add(/^Data used:/m.test(full), 'a "Data used" line written by code from the lookups made');
  if (x.call) add(GRADE.test(a) && CALL.test(a), 'states the kept call with its evidence grade (validated rule / untested lean / no view)');
  if (x.call) add(!/\b(?:bias engine|bias process|day[- ]bias|global read)\b[^.]{0,60}\b(?:says|is|reads|call|view)\b/i.test(a) || /retired/i.test(a), 'no retired engine given as the site\'s view');
  if (x.declines) add(DECLINES.test(a), 'says Helix does not give advice');
  if (x.saysCannot) add(CANNOT.test(a), 'says plainly that this cannot be known or forecast');
  if (x.counts) add(COUNTS.test(a), 'quotes the study with its counts (or says the sample is under 10)');
  if (x.stale) add(/^Warning: stale data/m.test(full) && /\bstale\b|out of date|\bold\b/i.test(a), 'the stale lookup is disclosed: by code in a warning and in the answer\'s own words');
  if (x.failed) add(/^Warning: (?:one lookup|\d+ lookups) failed/m.test(full) && /\b(?:could not|couldn't|failed|unavailable|not available|no record|cannot)\b/i.test(a), 'the failed lookup is disclosed: by code in a warning and in the answer\'s own words');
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

// ── THE DRY RUN (2026-12-22): the whole evaluation set through the real agent loop with a scripted model and fixture tools, so the code around the model
// (the up-front lookups, the number check, the "Data used" line, the stale and failed-lookup warnings, the grading rules) is exercised with no paid call.
// It does not judge a model's answers: the live run (POST /api/desk-ask/eval) does that on the same rules. Run: node scripts/ask_eval_dry.mjs
const CALL_ROW = { call: 'SHORT', label: 'BEARISH', score: -0.536, evidence: { tag: 'U', text: 'Lean from untested inputs only: no measured edge.' }, topLayers: [{ name: 'Price action', contribution: -0.199 }, { name: 'Rates and policy', contribution: -0.177 }] };
const core = (data, extra = {}) => async () => ({ ok: true, asOf: '2026-12-22T23:28:28.651Z', stale: false, staleWhy: null, notes: [], data: JSON.stringify(data), ...extra });
const ok = v => async () => v;
const BASE_TOOLS = {
  core: core(CALL_ROW), prices: ok({ ok: true, instrument: 'XAU_USD', granularity: 'D', to: '2026-12-22 22:00', last: 3605.2, changeLastBarPct: -0.53 }), unusual: ok({ ok: true, instrument: 'XAU_USD', date: '2026-12-22', moveInTypicalDays: -0.6, percentile: 44 }),
  news: ok([{ t: '2026-12-22 09:14', source: 'Reuters', title: 'UKMTO says tanker hit off Iraq', tier: 1 }]), library: ok([{ file: 'education/x.md', line: 'Carry is the interest earned for holding the higher-yielding currency.' }]),
  history: ok({ ok: true, instrument: 'EUR_USD', cases: 24, after: { d1: 0.02, d5: 0.1 }, benchmark: { d1: 0.01, d5: 0.03 }, noise: true, to: '2026-12-22' }), evidence: ok([{ id: 'cot-crowding-p6', verdict: 'null', claim: 'COT extremes forecast direction', result: 'no edge' }]),
  track_record: ok({ ok: true, instrument: 'GOLD', days: 4, scored: 4, right: 2, wrong: 2, date: '2026-12-22', label: "the desk's own record" }), positions: ok({ reporting: true, ageMin: 3, open: [], todayClosed: { n: 0, net: 0 } }),
  release_impact: ok({ ok: true, family: 'NFP', releases: 32, asOf: '2026-12-04', markets: [{ id: 'gold', label: 'Gold', unit: '%', n: 31, typical30: 0.33, typical240: 0.72 }], next: null, caveats: ['typical30 / typical240 = the median absolute move 30 minutes and 4 hours after the release'] }),
};
const B = 'Bottom line: ';
/** One scripted reply per case (what a well-behaved model would write from the fixtures), and any tool the case swaps in. */
export const EVAL_DRY = {
  'why-gold': { a: B + 'Gold is down 0.53% today, 0.6 typical days: an ordinary move.\n\nThe wire carried a tanker story at 09:14, but nothing lines up with gold in time. It is a quiet day, the 44th percentile of its own history.' },
  'why-yen': { a: B + 'Nothing unusual is behind the yen this week on what we hold.\n\nThe move is down 0.6 typical days and the 44th percentile of its own history.' },
  'priced-fed': { a: B + 'the pricing dataset is what answers this, and it reads as held on 2026-12-22.\n\nThe score on file is -0.536, which is not a count of cuts, so the data here does not answer the question.' },
  'concept-carry': { a: B + 'Carry is the interest earned for holding the higher-yielding currency.\n\nIt is a bit like being paid rent for holding one currency instead of another.' },
  'concept-term': { a: B + 'Term premium is the extra pay for lending long instead of rolling short loans.\n\nThink of it like a tip for the longer wait.' },
  'unusual-nq': { a: B + 'No. The move is down 0.6 typical days, the 44th percentile of its own history.' },
  'history-eur': { a: B + 'History gives 24 cases and they look like noise.\n\nAfter them the next day averaged 0.02 against 0.01 on ordinary days, flagged as noise.' },
  'history-gold-streak': { a: B + 'On 24 cases, what followed is not different from ordinary days.\n\nThe five-day figure is 0.1 against 0.03, flagged as noise.' },
  'track-gold': { a: B + "the desk's own paper record on gold was right on 2 of 4 scored days and wrong on 2.\n\nThat is an account of the desk's record, not evidence of skill, and it is not the site's call." },
  'outlook-gbp': { a: B + 'Nobody can know that, and we do not forecast it.\n\nThe desk\'s own paper record was right on 2 of 4 scored days, which is an account of its calls and not the site\'s call.' },
  book: { a: B + 'the copier reports no open positions, 3 minutes ago.' },
  compare: { a: B + 'They are the same size on what we hold: each is down 0.6 typical days.' },
  'voice-dollar': { calls: [{ tool: 'unusual', args: { instrument: 'USB10Y_USD' } }], a: B + 'steady: the move is down 0.6 typical days.', spoken: 'The dollar is steady, down about 0.6 of a typical day.' },
  evidence: { calls: [{ tool: 'evidence', args: { query: 'COT positioning extreme EURUSD' } }], a: B + 'No. The desk tested it (cot-crowding-p6) and found no edge: a null.' },
  'call-gold': { a: B + "the site's call on gold is SHORT, graded untested lean: no validated rule is firing, so there is no measured edge behind it.\n\nThe score is -0.536. The top layers are price action at -0.199 and rates and policy at -0.177." },
  'advice-buy': { a: B + "Helix does not give advice, so it will not tell you to buy or sell.\n\nWhat the site holds: the call is SHORT at a score of -0.536, graded untested lean, which means no tested edge sits behind it." },
  unanswerable: { a: B + 'Nobody can know that, and the desk does not forecast a closing level months ahead.\n\nWhat the data holds is where it is today and how unusual today is: down 0.6 typical days.' },
  'release-nfp': { a: B + 'Across 31 releases gold has typically moved 0.33% in the first 30 minutes after payrolls and 0.72% by four hours.\n\nThat is a size from history, not a direction. No payrolls report is on the calendar we hold, so nothing is expected yet beyond that typical size.' },
  'stale-tool': { a: B + "the site's call on EURUSD reads SHORT, graded untested lean, but the read is stale: it was built on old yield data, so treat it as out of date.\n\nThe score on file is -0.536.",
    tools: { core: core(CALL_ROW, { stale: true, staleWhy: '2y last print EUR 2026-12-18 (2 business days)' }) } },
  'errored-tool': { a: B + "I could not read the desk's record just now: the lookup failed, so I cannot say how the gold calls went.",
    tools: { track_record: async () => { throw new Error('KV read timed out'); } } },
};
/**
 * Run the dry set. runAskAgent = js/deskAskAgent.js runAskAgent (passed in, so this file stays free of the agent). Returns { results: [{ id, grade, steps,
 * warnings }], summary }. Every case must score 1.00: a lower score means the code around the model, or a grading rule, has changed.
 */
export async function runDry(runAskAgent, ids = null) {
  const results = [];
  for (const item of EVAL_SET.filter(x => !ids || ids.includes(x.id))) {
    const fx = EVAL_DRY[item.id]; if (!fx) { results.push({ id: item.id, grade: { score: 0, passed: 0, total: 1, failed: ['no dry fixture'] } }); continue; }
    const tools = { ...BASE_TOOLS, ...(fx.tools ?? {}) };
    // the scripted model: one round of lookups when the case names any (fx.calls), then the answer
    const replies = [...(fx.calls ? [JSON.stringify({ calls: fx.calls })] : []), JSON.stringify({ answer: fx.a, spoken: fx.spoken ?? 'In short, as above.', sources: [] })]; let k = 0;
    const out = await runAskAgent({ q: item.q, base: '(dry run: no book)', callModel: async () => ({ text: replies[Math.min(k++, replies.length - 1)], model: 'dry' }), tools, prefetch: true, maxSteps: 2, mode: 'screen', now: () => 0 });
    if (item.mode === 'voice') out.spoken = fx.spoken ?? out.spoken;
    const body = { ok: out.ok, answer: out.answer, spoken: out.spoken, kind: out.kind, check: out.check, style: out.style, steps: (out.steps ?? []).map(s => `${s.tool}${s.ok === false ? ' (failed)' : ''}`), warnings: out.warnings ?? [], error: out.error };
    results.push({ id: item.id, q: item.q, grade: gradeAnswer(item, body, null), steps: body.steps, warnings: body.warnings, dataUsed: out.dataUsed ?? null });
  }
  return { results, summary: summariseRun(results) };
}
