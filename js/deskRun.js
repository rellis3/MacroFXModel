/**
 * One morning's desk run, Phase 1: every analyst reads its slice of the Desk Pack and reports, then the Head of
 * Desk reads the reports and writes one card per instrument on the five-step scale.
 *
 * The model call and the JSON parse are passed in, so this file has no network and no clock of its own and the
 * whole run can be tested with a fake model (js/deskRun.test.mjs). The server supplies callModel through the
 * router (tasks desk-analyst and desk-head, js/modelRouter.js).
 *
 * Failure rules: a reply that fails its schema is retried once with the errors quoted back. A skill that still
 * fails is recorded as failed with its errors, and the Head is told which areas went unseen. If fewer than half
 * the analysts succeed, the Head does not run: a book written from a third of the desk would read as complete.
 *
 * Restarts: with a `checkpoint` store, every stage that succeeds is saved as it finishes, keyed by its label and a
 * hash of its exact prompt. A run started again after a server restart (Railway redeploys on every merge to main;
 * on 2026-11-03 a 10:00 run was lost to the 10:14 deploy) takes those stages from the store instead of paying for
 * them again. Later stages read earlier stages' outputs, so their prompts, and their keys, come out the same.
 *
 * Design: plans/DESK_ANALYST_PIPELINE.md (Layers 1 and 3, Phase 1; §9i restarts).
 */
import { buildAnalystPrompt, buildHeadPrompt, buildStagePrompt, reportsText, groupData, universeText, sliceText } from './deskRoles.js';
import { validateAnalystReport, validateHeadBook, validateHeadCommentary, validateDebateCase, validateGlobalView, validateCurrencyViews, validateAssetViews, validateRiskCase } from './deskSchemas.js';
import { allInstruments, DESK_UNIVERSE, DESK_CCYS, instrumentLegs } from './deskPack.js';
import { capExposure, netExposure } from './deskExposure.js';
import { newsletterSections } from './deskNewsletter.js';
import { validateNewsletterIssue, validateRedTeam, validateEconomist } from './deskSchemas.js';
import { playbookText } from './releasePlaybook.js';
import { checkBook } from './planCheck.js';
import { buildBookPlans } from './planBuilder.js';
import { holdUnexplained, yesterdaySection, YESTERDAY_TITLE, changedSection, CHANGED_TITLE } from './deskStability.js';
import { anchorToFactors, anchorToPillars, derivePairCards, g10Legs } from './deskVoice.js';
import { keptSections, publicBook, ideasOnPublicCall } from './deskPublic.js';
import { factsFor, checkBook as checkBookText } from './deskFactCheck.js';
import { createHash } from 'node:crypto';

export const DESK_RUN_VERSION = 1;
const TASK = { quick: 'desk-analyst', deep: 'desk-head' };
// Output caps. They must leave room for the model's thinking, which is billed as output and counts against the cap.
export const CAPS = { analyst: 16_000, debate: 12_000, manager: 12_000, asset: 16_000, risk: 10_000, head: 32_000, writer: 16_000, control: 32_000, redTeam: 12_000, economist: 16_000 };
const MAX_CAP = 32_000;
// The retry instruction for a reply cut off at the ceiling. The same words for every role and both arms (prereg A16).
export const SHORTER = 'IMPORTANT: your previous reply was cut off at the length limit before the JSON was complete, so none of it could be used. Reply again with the same JSON shape and the same calls, but much shorter: think briefly; a FLAT or size-0 card gets a few words of why and no plan; every other field one or two short sentences. Output only the JSON object.';
const BOOK_RISK_TITLE = "Book factor risk and scenarios on the asset desks' draft (every card at size 1; arithmetic on price history, not a forecast)";

// A provider error worth one more try: a dropped connection, a timeout, rate limiting or a server error. A 4xx
// (bad key, bad request) is not. On 2026-11-03 the evidence clerk was lost to one "fetch failed".
const transient = e => /fetch failed|ECONNRESET|socket|timed? ?out|did not answer/i.test(e?.message ?? '') || e?.status === 504 || e?.status === 429 || / (429|5\d\d)\b/.test(e?.message ?? '');

async function askValidated({ callModel, parseJson, task, system, prompt, maxTokens, validate, label, retryDelayMs = 4000 }) {
  const attempts = [];
  let userPrompt = prompt, cap = maxTokens, salvage = null;
  for (let i = 0; i < 2; i++) {
    let reply;
    try { reply = await callModel({ task, system, prompt: userPrompt, maxTokens: cap, label }); }
    catch (e) {
      attempts.push({ error: e.message });
      if (i === 0 && transient(e)) { await new Promise(r => setTimeout(r, retryDelayMs)); continue; }   // one more try after a short wait
      break;
    }
    const text = String(reply.text ?? '');
    const parsed = text.trim() ? parseJson(text, label) : null;
    // A reply cut off at the token cap (thinking counts against it) is retried with twice the room, not the same
    // cap: on 2026-11-03 every analyst hit a 3,000 cap twice and the run produced nothing.
    // 2026-11-16: the Head failed twice with only "not parseable JSON" and nothing kept to say why, so a failed parse
    // now records the stop reason, the length and both ends of the reply.
    const why = reply.truncated ? `reply was cut off at the ${cap}-token cap before the JSON was complete`
      : !text.trim() ? `reply had no text (stop reason ${reply.stopReason ?? 'unknown'})`
      : `reply was not parseable JSON (${text.length} chars, stop reason ${reply.stopReason ?? 'unknown'})`;
    const v = parsed ? validate(parsed) : { ok: false, errors: [why] };
    attempts.push({ ok: v.ok, errors: v.ok ? undefined : v.errors, usage: reply.usage ?? null, model: reply.model ?? null, truncated: !!reply.truncated,
      stopReason: reply.stopReason ?? null, ...(parsed ? {} : { sample: { chars: text.length, start: text.slice(0, 400), end: text.slice(-400) } }) });
    if (v.ok) return { ok: true, value: v.value, notes: v.notes, attempts };
    if (v.salvage) salvage = v.salvage;   // what could be read of a reply that failed (the Head's commentary, js/deskSchemas.js)
    if (reply.truncated) {
      // more room if there is any; at the ceiling (the Head and the control, 32k with thinking) the same prompt would
      // only be cut off again (2026-11-05: the Head hit 32,000 twice at 51 cards), so the retry asks for a shorter reply
      if (cap < MAX_CAP) { cap = Math.min(cap * 2, MAX_CAP); continue; }
      userPrompt = `${prompt}\n\n${SHORTER}`;
      continue;
    }
    userPrompt = `${prompt}\n\nYour previous reply could not be used: ${v.errors.join('; ')}. Reply again with JSON only, in the exact shape given.`;
  }
  return { ok: false, attempts, errors: attempts.at(-1)?.errors ?? [attempts.at(-1)?.error ?? 'failed'], ...(salvage ? { salvage } : {}) };
}

/**
 * askValidated through a checkpoint store ({ get(key), put(key, value) }, get synchronous). A saved success is
 * returned without a model call; its attempts keep their usage (it was paid for) and are marked resumed.
 */
export function checkpointed(checkpoint, counter = { resumed: 0 }) {
  return async args => {
    if (!checkpoint) return askValidated(args);
    const key = `${args.label}:${createHash('sha1').update(`${args.task}\n${args.system}\n${args.prompt}`).digest('hex').slice(0, 16)}`;
    const hit = checkpoint.get(key);
    if (hit?.ok) { counter.resumed++; return { ...hit, attempts: (hit.attempts ?? []).map(a => ({ ...a, resumed: true })) }; }
    const r = await askValidated(args);
    if (r.ok) { try { await checkpoint.put(key, r); } catch { /* a lost save costs a repeat call after a restart, not the run */ } }
    return r;
  };
}

/** Run up to `limit` async jobs at a time, preserving order. */
async function pool(items, limit, fn) {
  const out = new Array(items.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}

/** Markets of commentary per call: ten at 2-3 sentences each is about 3,000 tokens, well inside the smallest model limit (8,192 a reply). */
export const COMMENTARY_BATCH = 10;
const PART1 = 'THIS CALL IS PART 1 OF 2: the desk\'s own book only. Write headline, global, currencies, risks, gaps, redTeamAnswers and, for EVERY instrument, its "dissent" alone. Do NOT write explains, agrees, agreeWhy, wouldChange or timing: they are asked for separately. The whole reply must stay under 6,000 tokens.';
const part2 = names => `THIS CALL IS PART 2 OF 2: the commentary only, and only for these ${names.length} markets: ${names.join(', ')}. For each write explains, agrees, agreeWhy, wouldChange and timing. The desk's own side is settled above; do not repeat it as the call. Write no other field and no other market.
WRITE FOR A READER WHO IS NOT A TRADER. Rules, each checked by code (a sentence that breaks one is deleted):
- "explains" is at most 50 words in two short sentences; every other field is one sentence of at most 25 words.
- Plain words only: no feed or field names (never levels_structure, vol_iv, ol_rem, rates_cb), no bracketed sources, no p50 or p75. Say "the usual daily range", "positioning data", "the ECB statement of 17 December".
- Never state the desk's own side, book, position or size, and never name a side other than the site's call.
- Never tell the reader what to do: no "avoid adding", "stand aside", "kills the long", "no chase". Say what a print or level would show, not what to trade.
- "agreeWhy" is the single strongest piece of evidence for the call (agrees true) or against it (agrees false), stated as a fact with its number.
- "timing" names the event and its London time, and how such prints have moved ranges if that is known; or null.`;
/**
 * The Head of Desk asked in parts (2026-12-23). Part 1: the desk's own book, the scored object, short enough to fit. Part 2: the commentary under the site's
 * calls, COMMENTARY_BATCH markets a call. A batch that fails leaves only its own markets without commentary; it never costs the book. If part 1 fails the
 * commentary is still written and handed back in `commentary`, which the screens show under the site's calls (js/deskPublic.js).
 * build(output, extraSections, tail) -> { system, prompt }.
 */
export async function headInParts({ ask, call, names, build, onProgress = () => {} }) {
  const p1 = build('head_own', [], PART1);
  const own = await ask({ ...call, system: p1.system, prompt: p1.prompt, maxTokens: CAPS.head, label: 'desk:head', validate: o => validateHeadBook(o, names) });
  const side = own.ok ? Object.fromEntries(names.map(n => [n, own.value.instruments[n]?.rating ?? null])) : null;
  const batches = []; for (let i = 0; i < names.length; i += COMMENTARY_BATCH) batches.push(names.slice(i, i + COMMENTARY_BATCH));
  onProgress({ stage: 'head commentary', label: 'the commentary' });
  const res = await pool(batches, 3, async b => {
    const extra = side ? [["The desk's own side (settled, private)", Object.fromEntries(b.map(n => [n, side[n]]))]] : [];
    const p = build('head_commentary', extra, part2(b));
    return ask({ ...call, system: p.system, prompt: p.prompt, maxTokens: CAPS.head, label: 'desk:head_commentary', validate: o => validateHeadCommentary(o, b) });
  });
  const com = Object.assign({}, ...res.map(r => r.value ?? r.salvage ?? {})), without = names.filter(n => !com[n]);
  const attempts = [...(own.attempts ?? []), ...res.flatMap(r => r.attempts ?? [])];
  const notes = [...(own.notes ?? []), ...(without.length ? [`no commentary for ${without.length} of ${names.length}: ${without.slice(0, 12).join(', ')}`] : [])];
  if (own.ok) {
    for (const [n, c] of Object.entries(com)) {
      const card = own.value.instruments[n]; if (!card) continue;
      Object.assign(card, c);
      if (!card.invalidation && c.wouldChange) card.invalidation = c.wouldChange.slice(0, 300);
      if (!card.plan && c.timing && card.size > 0) card.plan = { zone: '', invalidation: '', timing: c.timing.slice(0, 200) };   // as validateHeadBook does for a one-call reply
    }
    return { ok: true, book: own.value, notes, errors: [], attempts };
  }
  const s = own.salvage ?? {}, any = own.salvage || Object.keys(com).length;
  return { ok: false, book: null, notes, errors: own.errors ?? [], attempts, ...(any ? { commentary: { ...s, instruments: { ...(s.instruments ?? {}), ...com } } } : {}) };
}

/**
 * roles: parsed role files (js/deskRoles.js parseRole), analysts plus one with id head_of_desk.
 * Returns the run record that the server saves and the pages read.
 */
export async function runDesk({ pack, roles, ledger, callModel, parseJson, now, concurrency = 4, onProgress = () => {}, mode = 'full', rounds = 2, retryDelayMs = 4000, exposureCap = 4, styleExamples = [], checkpoint = null, releases = [], trackRecord = null, bookRisk = null, prices = null, engines = [], yesterday = null, factors = null, pillars = null, changedFeeds = null, kept = null, coreFacts = '', checkFacts = null }) {
  if (!pack?.skills) throw new Error('no desk pack to run on');
  // Owner 2026-12-22 (prereg A26): the site's call is the kept bias system's. `kept` is its rows for this morning (js/deskPublic.js keptSnapshot of
  // the /api/core/bias-call store, read in process by the server); null when the store gave nothing, and the Head is then told so.
  const keptSecs = keptSections(kept, allInstruments());
  const KEPT_TAIL = kept ? "Explain the site's call you were given for each market; the call is fixed. " : "The site's calls could not be read this morning: for each market write what the desk sees in \"explains\" and leave \"agrees\" null. ";
  const head = roles.find(r => r.id === 'head_of_desk');
  if (!head) throw new Error('role head_of_desk is missing');
  const analysts = roles.filter(r => r.output === 'analyst_report');
  const startedAt = now();
  const counter = { resumed: 0 }, ask = checkpointed(checkpoint, counter);
  // prereg A24: the feeds whose numbers changed since yesterday's pack, beside yesterday's book (null: yesterday's pack missing)
  const changed = yesterday ? changedSection(changedFeeds, pack) : null;
  const ydaySections = [...(yesterdaySection(yesterday) ? [[YESTERDAY_TITLE, yesterdaySection(yesterday)]] : []), ...(changed ? [[CHANGED_TITLE, changed]] : [])];
  const results = await pool(analysts, concurrency, async role => {
    const { system, prompt, meta } = buildAnalystPrompt({ role, pack, ledger });
    const r = await ask({ callModel, parseJson, retryDelayMs, task: TASK[role.tier], system, prompt, maxTokens: CAPS.analyst, label: `desk:${role.id}`,
      validate: o => validateAnalystReport(o, role.id) });
    onProgress({ stage: 'analyst', id: role.id, ok: r.ok, label: 'analysts' });
    return { id: role.id, layer: role.layer, ok: r.ok, report: r.value ?? null, notes: r.notes ?? [], errors: r.errors ?? [], attempts: r.attempts, input: meta };
  });
  const analystsOut = Object.fromEntries(results.map(r => [r.id, r]));
  const good = results.filter(r => r.ok);
  const failed = results.filter(r => !r.ok).map(r => r.id);
  let headOut, debate = null;
  if (good.length < Math.ceil(analysts.length / 2)) {
    headOut = { ok: false, skipped: true, errors: [`only ${good.length} of ${analysts.length} analysts succeeded; the Head of Desk did not run`] };
  } else if (mode === 'full') {
    debate = await runDebate({ pack, roles, ledger, callModel, parseJson, results, rounds, onProgress, retryDelayMs, askFn: ask, trackRecord, bookRisk, yesterday, changed });
    // Phase 7: the red team attacks the draft book (the asset desks' ratings and the risk voices) before the Head
    // writes it; the Head must answer each challenge. One call; a failed red team leaves the Head unchallenged.
    const rtRole = roles.find(r => r.id === 'red_team');
    if (rtRole) {
      onProgress({ stage: 'red team', label: 'the red team' });
      const draft = Object.fromEntries(Object.values(debate.assets).flatMap(a => Object.entries(a.view?.instruments ?? {})).map(([n, c]) => [n, { rating: c.rating, size: 1, conviction: c.conviction, why: c.why }]));
      const { system, prompt } = buildStagePrompt({ role: rtRole, pack, ledger, sections: [
        ['Global ruling', debate.global.view ?? '(failed)'], ['Currency ruling', debate.currency.view ?? '(failed)'],
        // the book the reader sees is the site's calls (A26): the red team reads them beside the desks' own draft, so a challenge can be aimed at either
        ...keptSecs,
        ["The asset desks' draft book (the desk's own side, not shown on the site; challenge it, and the commentary the Head will write on the site's calls)", draft],
        ["The draft book's net exposure by currency (each card at size 1; a pair is long its base, commodities and crypto count against USD)", netExposure(draft)],
        ['The risk voices', Object.fromEntries(Object.entries(debate.risk).map(([k, v]) => [k, v.view ? { headline: v.view.headline, warnings: v.view.warnings } : { failed: true }]))],
        ["Events today (the events analyst's report)", reportsText(results.filter(r => r.id === 'events_news'))],
        ['Feeds missing or stale this morning', (pack.health?.gaps ?? []).map(g => `${g.id} (${g.status})`).join(', ') || 'none'],
      ] });
      const r = await ask({ callModel, parseJson, retryDelayMs, task: TASK[rtRole.tier], system, prompt, maxTokens: CAPS.redTeam, label: 'desk:red_team', validate: o => validateRedTeam(o, allInstruments()) });
      debate.redTeam = { ok: r.ok, view: r.value ?? null, errors: r.errors ?? [], attempts: r.attempts };
      debate.attempts.push(...(r.attempts ?? []));
    }
    const sections = [
      ['Global ruling', debate.global.view ?? '(the global ruling failed today: read the global analysts below)'],
      ['Currency ruling', debate.currency.view ?? '(the currency ruling failed today: read the currency analysts below)'],
      ['Asset desks, by group', Object.fromEntries(Object.entries(debate.assets).map(([g, a]) => [g, a.view ?? { failed: a.errors }]))],
      ['Risk desk', Object.fromEntries(Object.entries(debate.risk).map(([k, v]) => [k, v.view ?? { failed: v.errors }]))],
      // §9ak: the draft book's factor exposure, VaR and standard scenarios (arithmetic, js/factorRisk.js), read before sizing
      ...(debate.bookRisk ? [[BOOK_RISK_TITLE, debate.bookRisk.text]] : []),
      ...(debate.global.view ? [] : [['Global analysts', reportsText(results, 'global')]]),
      ...(debate.currency.view ? [] : [['Currency analysts', reportsText(results, 'currency')]]),
      ['Analysts\' headlines', Object.fromEntries(good.map(r => [r.id, r.report.headline]))],
      // prereg A26: the site's call per market, which the Head explains (js/deskPublic.js); then the factor scorecard (A21, js/deskEngines.js)
      ...keptSecs,
      ...(engines ?? []),
      ...ydaySections,
      ['Instruments (with the currency legs each is read from)', universeText()],
      ...(debate.redTeam?.view?.challenges?.length ? [['Red team challenges (answer each one)', debate.redTeam.view]] : []),
      ['Analyst track record (scorecard)', trackRecord?.head ?? null],   // js/analystScorecard.js; only when service analystScorecardFeedback is on (prereg A10)
    ];
    const missing = [...failed, ...debate.failed];
    const headTail = `${missing.length ? `Stages that failed today (treat their areas as unseen): ${missing.join(', ')}.\n` : ''}${KEPT_TAIL}Write an entry for every one of the ${allInstruments().length} instruments, each with its dissent (the desk's own side, with a size where the asset desks and the risk desk support one).${debate.redTeam?.view?.challenges?.length ? ' Answer each red-team challenge in "redTeamAnswers": [{ "id": 1, "answer": "what you did and why", "changed": true }]; you cannot change the site\'s call: where a challenge holds, change the commentary or the dissent, and set "changed" true.' : ''}`;
    headOut = await headInParts({ ask, call: { callModel, parseJson, retryDelayMs, task: TASK[head.tier] }, names: allInstruments(), onProgress,
      build: (output, extra, tail) => buildStagePrompt({ role: { ...head, output }, pack, ledger: [], sections: [...sections, ...extra], tail: `${headTail}\n\n${tail}` }) });
  } else {
    const reports = Object.fromEntries(good.map(r => [r.id, { skill: r.id, layer: r.layer, report: r.report }]));
    headOut = await headInParts({ ask, call: { callModel, parseJson, retryDelayMs, task: TASK[head.tier] }, names: allInstruments(), onProgress,
      build: (output, extra, tail) => buildHeadPrompt({ role: { ...head, output }, pack, reports, failed, engines: [...keptSecs, ...(engines ?? []), ...ydaySections, ...extra], tail: `${KEPT_TAIL}\n\n${tail}` }) });
  }
  // A26: the kept rows this book was written against are stored with it, whether or not the Head succeeded, so the public book
  // (js/deskPublic.js publicRun) always has a call to show. headOut.book stays the Head's OWN book (the scored object) from here on.
  if (kept) headOut.kept = kept;
  // The per-currency exposure cap (js/deskExposure.js): arithmetic on the Head's sizes, after the model.
  // Today's forecast lines in price on every card (arithmetic, js/deskRoles.js priceLadder), for the newsletter's
  // ladder charts and the page.
  let px = {};   // the price at publication, shared by the Head's book and the control's (code-built plans, prereg A19)
  // prereg A20: a change of side with no changed input named keeps yesterday's direction (js/deskStability.js); size stays the day's.
  // prereg A24 (js/deskVoice.js), in this order: (1) a currency bias against a clear factor composite that names no factor overruled goes to 0;
  // (2) the A20 hold, a reason now counting only if it cites a feed that changed since yesterday's pack (changedFeeds; null keeps
  // the A20 text check), G10 pair cards excepted; (3) the G10 pair cards take their direction from the final currency biases.
  if (headOut.ok) {
    const anchored = anchorToFactors(headOut.book, factors);
    const anchoredPillars = anchorToPillars(headOut.book, pillars, factors);   // prereg A25: the core fundamental pillars, factor veto
    if (yesterday) headOut.book.stability = holdUnexplained(yesterday, headOut.book, { changedFeeds, skipCard: n => !!g10Legs(n) });
    const d = derivePairCards(headOut.book);
    headOut.book.voice = { anchored, anchoredPillars, derived: d.derived, derivedChanged: d.derivedChanged, changedFeeds: Array.isArray(changedFeeds) ? changedFeeds.length : null };
  }
  if (headOut.ok) {
    const gd = groupData(pack, allInstruments());
    for (const [n, c] of Object.entries(headOut.book.instruments)) if (gd[n]?.levels) c.levels = gd[n].levels;
    // Owner 2026-11-29 (single voice): the Head decides the call, code builds the plan's numbers from the lines and the price at publication
    // (js/planBuilder.js), so a plan cannot contradict itself. The Head's own plan is kept as modelPlan. `prices` is an async
    // (instrument names) -> { name: mid } from the server; without it the open stands in and each plan says so.
    try { px = prices ? (await prices(Object.keys(headOut.book.instruments))) ?? {} : {}; } catch { px = {}; }
    buildBookPlans(headOut.book.instruments, px);
    checkBook(headOut.book.instruments);   // the plan's shape against the lines (js/planCheck.js, prereg A18); a built plan passes by construction
  }
  if (headOut.ok && exposureCap > 0) {
    const capped = capExposure(headOut.book.instruments, { cap: exposureCap });
    headOut.book.instruments = capped.cards;
    headOut.book.exposure = capped.report;
  }
  // THE TEXT AGAINST ITS INPUTS (2026-12-25, js/deskFactCheck.js; code only, no model call): each clause of the commentary is checked against what the desk was handed. The
  // stored book keeps every word; what failed is recorded, and the public book (publicBook) leaves it out. A fault here never costs the run.
  let textCheck = null;
  try {
    const words = headOut.ok ? headOut.book : headOut.commentary;
    if (words) {
      const { fxf = null, core = null } = checkFacts ?? {}, r = checkBookText({ book: words, kept, facts: factsFor({ pack, fxf, core }), now: new Date(now()).toISOString(),
        sources: JSON.stringify([pack.skills, fxf, kept, core, releases, Object.values(words.instruments ?? {}).map(c => c.levels ?? null), good.map(x => x.report)]) });
      const { core: _c, ...facts } = r.facts;   // the core facts are stored once, as run.coreFacts
      textCheck = { ...r.record, facts };
    }
  } catch (e) { textCheck = { error: e.message }; }
  const checked = { core: checkFacts?.core ?? null, facts: textCheck?.facts ?? null };
  // Phases 6 and 15: the economist's briefs on the high-impact releases in the next day and a half, from the desk's
  // own release history (js/releasePlaybook.js), with the cards they put at risk. Full runs only; one call.
  let economist = null;
  const eco = roles.find(r => r.id === 'economist');
  if (mode === 'full' && headOut.ok && eco && releases.length) {
    onProgress({ stage: 'economist', label: 'the economist' });
    const MK = { eurusd: ['EURUSD'], gbpusd: ['GBPUSD'], usdjpy: ['USDJPY'], dx: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF'], gold: ['GOLD'], nq: ['NQ'], es: ['SPX500'], dax: ['DE30'], ftse: ['UK100'] };
    const exposed = [...new Set(releases.flatMap(r => Object.keys(r.playbook.markets).slice(0, 6).flatMap(m => MK[m] ?? [])))];
    const cards = publicBook(headOut.book, kept, { facts: checked.facts && { ...checked.facts, core: checked.core } }).instruments;   // A26: the economist reads the site's calls (the public book), never the desk's own side
    const { system, prompt } = buildStagePrompt({ role: eco, pack, ledger, sections: [
      ['Releases ahead, with the desk\'s history of each', releases.map((r, i) => `${i + 1}. ${r.event} (${r.country}) at ${r.at}; consensus ${r.estimate ?? 'n/a'}, previous ${r.prev ?? 'n/a'}\n${playbookText(r.playbook)}`).join('\n\n')],
      ["The site's call on the markets these releases move (the kept bias system; the desk explains it)", Object.fromEntries(exposed.filter(n => cards[n]).map(n => [n, { view: cards[n].call, read: cards[n].label, evidence: cards[n].grade, forecastP50: cards[n].levels ? `${cards[n].levels.down.p50} to ${cards[n].levels.up.p50}` : null }]))],
    ], tail: `Write one brief for each of the ${releases.length} releases, in that order.` });
    const r = await ask({ callModel, parseJson, retryDelayMs, task: TASK[eco.tier], system, prompt, maxTokens: CAPS.economist, label: 'desk:economist', validate: o => validateEconomist(o, releases) });
    economist = { ok: r.ok, view: r.value ?? null, releases, errors: r.errors ?? [], attempts: r.attempts };
  }
  // Layer 4, the desk edition of the newsletter (full runs only; beside the regular issue, never instead of it).
  let newsletter = null;
  const writer = roles.find(r => r.id === 'newsletter_writer');
  if (mode === 'full' && headOut.ok && writer) {
    onProgress({ stage: 'newsletter', label: 'writing the desk edition of the newsletter' });
    // A26: the newsletter is written from the FINAL PUBLIC book (the site's calls with the desk's commentary), and its ideas are then held to
    // those calls by code (js/deskPublic.js ideasOnPublicCall), so whatever it says about a market's direction is the site's call
    const pub = publicBook(headOut.book, kept, { facts: checked.facts && { ...checked.facts, core: checked.core } });
    // coreFacts (owner 2026-12-22): the site's own risk word, credit line, forecast ranges, rates and grades, which the writer quotes (js/jarvis/helixConsistency.js
    // factsPrompt; the server checks the issue against the same facts before it is archived). The Head's scored book never sees them.
    const sections = newsletterSections({ head: { ...headOut, book: pub }, debate, analysts: analystsOut }, styleExamples, coreFacts);
    const { system, prompt } = buildStagePrompt({ role: writer, pack, ledger: [], sections });
    const r = await ask({ callModel, parseJson, retryDelayMs, task: TASK[writer.tier], system, prompt, maxTokens: CAPS.writer, label: 'desk:newsletter',
      validate: o => validateNewsletterIssue(o, allInstruments()) });
    newsletter = { ok: r.ok, issue: r.value ?? null, notes: r.notes ?? [], errors: r.errors ?? [], attempts: r.attempts };
    if (newsletter.ok) { const held = ideasOnPublicCall(newsletter.issue.ideas, pub); newsletter.issue = { ...newsletter.issue, ideas: held.ideas }; newsletter.notes = [...newsletter.notes, ...held.notes]; }
  }
  // The single-prompt control (prereg H2): one analyst, the whole pack in one slice, the same card schema. Full runs
  // only, after the book, and it never sees the book. Its cards get the same price levels so they score the same way.
  let control = null;
  const ctl = roles.find(r => r.id === 'control_single');
  if (mode === 'full' && headOut.ok && ctl) {
    onProgress({ stage: 'control', label: 'the single-prompt control' });
    const { system, prompt } = buildStagePrompt({ role: ctl, pack, ledger, sections: [
      ["Today's Desk Pack, every area in one slice", sliceText(pack, Object.keys(pack.skills), { maxChars: 60_000 }).text],
      ['Instruments (with the currency legs each is read from)', universeText()],
    ], tail: `Write a card for every one of the ${allInstruments().length} instruments.` });
    const r = await ask({ callModel, parseJson, retryDelayMs, task: TASK[ctl.tier], system, prompt, maxTokens: CAPS.control, label: 'desk:control',
      validate: o => validateHeadBook(o, allInstruments()) });
    control = { ok: r.ok, book: r.value ?? null, errors: r.errors ?? [], attempts: r.attempts };
    if (control.ok) { const gd = groupData(pack, allInstruments()); for (const [n, c] of Object.entries(control.book.instruments)) if (gd[n]?.levels) c.levels = gd[n].levels; if (!Object.keys(px).length && prices) { try { px = (await prices(Object.keys(control.book.instruments))) ?? {}; } catch { px = {}; } } buildBookPlans(control.book.instruments, px); checkBook(control.book.instruments); }
  }
  onProgress({ stage: 'head', ok: headOut.ok, label: 'head of desk done' });
  const usage = { in: 0, out: 0 };
  const allAttempts = [...results.flatMap(r => r.attempts), ...(debate?.attempts ?? []), ...(headOut.attempts ?? []), ...(newsletter?.attempts ?? []), ...(control?.attempts ?? []), ...(economist?.attempts ?? [])];
  for (const a of allAttempts) { usage.in += a.usage?.in ?? 0; usage.out += a.usage?.out ?? 0; }
  return {
    version: DESK_RUN_VERSION,
    date: pack.date,
    packBuiltAt: pack.builtAt,
    packHealth: { ok: pack.health?.ok ?? null, stale: pack.health?.stale ?? null, total: pack.health?.total ?? null },
    startedAt: new Date(startedAt).toISOString(),
    finishedAt: new Date(now()).toISOString(),
    label: 'context, untested',
    mode,
    analysts: analystsOut,
    failed,
    debate: debate ? { global: debate.global, currency: debate.currency, assets: debate.assets, risk: debate.risk, redTeam: debate.redTeam ?? null, bookRisk: debate.bookRisk ?? null, failed: debate.failed } : null,
    head: headOut,
    ...(textCheck ? { textCheck } : {}),
    newsletter,
    control,
    economist,
    // which role files wrote this book (prereg §3: the desk is scored as operated; results are also read by version)
    rolesHash: createHash('sha1').update(roles.map(r => `${r.id}\n${r.body}`).sort().join('\n')).digest('hex').slice(0, 12),
    calls: allAttempts.length,
    usage,
    // the mids the plans were built from (js/planBuilder.js): also where the bias record starts each call (js/biasRecord.js)
    ...(Object.keys(px).length ? { pricesAtPublication: px } : {}),
    ...(counter.resumed ? { resumed: { stages: counter.resumed } } : {}),
    // prereg A10: whether the rulings read the analyst scorecard this morning, and as of which scored day
    ...(trackRecord ? { trackRecord: { asOf: trackRecord.asOf ?? null, days: trackRecord.days ?? 0, read: ['global_manager', 'currency_manager', 'head_of_desk'].filter((_, i) => [trackRecord.global, trackRecord.currency, trackRecord.head][i]) } } : {}),
  };
}

// ── Phase 2: the top-down debate (global, then currency, then asset desks, then the risk desk) ──────────────────

/**
 * Layers 2 and 3. Every stage reads the stage above it; a stage that fails is recorded and the next stage falls
 * back to the analysts' reports for that area, so one bad reply costs that stage, not the morning.
 */
export async function runDebate({ pack, roles, ledger, callModel, parseJson, results, rounds = 2, onProgress = () => {}, retryDelayMs = 4000, askFn = askValidated, trackRecord = null, bookRisk = null, yesterday = null, changed = null }) {
  const role = id => { const r = roles.find(x => x.id === id); if (!r) throw new Error(`role ${id} is missing`); return r; };
  const attempts = [];
  const ask = async (r, sections, validate, cap, tail = '') => {
    const { system, prompt } = buildStagePrompt({ role: r, pack, ledger, sections, tail });
    const out = await askFn({ callModel, parseJson, retryDelayMs, task: TASK[r.tier], system, prompt, maxTokens: cap, label: `desk:${r.id}`, validate });
    attempts.push(...out.attempts);
    return { ok: out.ok, view: out.value ?? null, notes: out.notes ?? [], errors: out.errors ?? [] };
  };
  // Two advocates: openings side by side, then (rounds >= 2) each rebuts the other's opening.
  const argue = async (aId, bId, subjects, sections, stage) => {
    const A = role(aId), B = role(bId), v = o => validateDebateCase(o, subjects);
    const [oa, ob] = await Promise.all([ask(A, sections, v, CAPS.debate), ask(B, sections, v, CAPS.debate)]);
    onProgress({ stage, label: `${stage}: openings` });
    if (rounds < 2 || !oa.ok || !ob.ok) return { [aId]: oa, [bId]: ob };
    const [ra, rb] = await Promise.all([
      ask(A, [...sections, ['The other side\'s opening', ob.view]], v, CAPS.debate, 'Answer their case in "rebuttal", and restate your own case with anything it changed.'),
      ask(B, [...sections, ['The other side\'s opening', oa.view]], v, CAPS.debate, 'Answer their case in "rebuttal", and restate your own case with anything it changed.'),
    ]);
    onProgress({ stage, label: `${stage}: rebuttals` });
    return { [aId]: ra.ok ? ra : oa, [bId]: rb.ok ? rb : ob, openings: { [aId]: oa.view, [bId]: ob.view } };
  };

  // 2a Global
  const gSections = [['Global-layer analyst reports', reportsText(results, 'global')], ['Evidence clerk', reportsText(results, 'evidence')]];
  const gDebate = await argue('risk_on', 'risk_off', ['GLOBAL'], gSections, 'global debate');
  const gView = await ask(role('global_manager'), [...gSections, ['Risk-On case', gDebate.risk_on.view], ['Risk-Off case', gDebate.risk_off.view], ['Analyst track record (scorecard)', trackRecord?.global ?? null]], validateGlobalView, CAPS.manager);
  onProgress({ stage: 'global ruling', label: 'global ruling' });
  const globalText = gView.view ?? `(the global ruling failed today)\n${reportsText(results, 'global')}`;

  // 2b Currency
  const yday = yesterdaySection(yesterday);   // prereg A20: the call stands unless an input changed
  const cSections = [['Global ruling', globalText], ['Currency-layer analyst reports', reportsText(results, 'currency')]];
  const cDebate = await argue('ccy_strengthen', 'ccy_weaken', DESK_CCYS, cSections, 'currency debate');
  const cView = await ask(role('currency_manager'), [...cSections, ['Strengthen case', cDebate.ccy_strengthen.view], ['Weaken case', cDebate.ccy_weaken.view], ['Analyst track record (scorecard)', trackRecord?.currency ?? null], ...(yday?.currencies ? [["Yesterday's currency biases (each stands unless an input changed since: say which)", yday.currencies]] : []), ...(yday?.currencies && changed ? [[CHANGED_TITLE, changed]] : [])], validateCurrencyViews, CAPS.manager);
  onProgress({ stage: 'currency ruling', label: 'currency ruling' });
  const currencyText = cView.view ?? `(the currency ruling failed today)\n${reportsText(results, 'currency')}`;

  // 2c Asset desks, one per group, side by side
  const desk = role('asset_desk');
  const assetReports = reportsText(results, 'asset');
  const groups = Object.entries(DESK_UNIVERSE);
  const assetOut = await pool(groups, 4, async ([g, names]) => {
    const out = await ask(desk, [
      ['Your group', `${g}: ${names.map(n => `${n} (${instrumentLegs(n).join('/')})`).join(', ')}`],
      ['Global ruling', globalText], ['Currency ruling', currencyText],
      ['Asset-layer analyst reports', assetReports],
      ['Per-instrument data for your group (vol lines, today\'s session, implied vol, swing map and trade-decision state where they exist)', groupData(pack, names)],
    ], o => validateAssetViews(o, names), CAPS.asset, `Rate every instrument in your group: ${names.join(', ')}.`);
    onProgress({ stage: 'asset desks', label: `asset desks (${g})` });
    return [g, out];
  });
  const assets = Object.fromEntries(assetOut);

  // Layer 3 risk desk: three voices on the whole book, side by side
  const book = Object.fromEntries(Object.values(assets).flatMap(a => Object.entries(a.view?.instruments ?? {})).map(([n, c]) => [n, { rating: c.rating, conviction: c.conviction, why: c.why }]));
  const rSections = [['Global ruling', globalText], ['Currency ruling', currencyText], ['The asset desks\' book', book],
    ['Events, credit and volatility analysts', reportsText(results.filter(r => ['events_news', 'credit_funding', 'vol_iv'].includes(r.id)))]];
  // §9ak: the scenario engine and factor risk on the draft book (every card at size 1), before the risk voices size it.
  // Arithmetic on price history (the server passes bookRisk); a failure costs the section, never the stage.
  let riskRead = null;
  if (bookRisk) {
    try { riskRead = await bookRisk(Object.fromEntries(Object.entries(book).map(([n, c]) => [n, { rating: c.rating, size: 1 }]))); }
    catch (e) { riskRead = { ok: false, text: `(book factor risk failed today: ${e.message})` }; }
    if (riskRead?.text) rSections.push([BOOK_RISK_TITLE, riskRead.text]);
  }
  const voices = ['risk_aggressive', 'risk_conservative', 'risk_neutral'];
  const riskOut = await Promise.all(voices.map(id => ask(role(id), rSections, o => validateRiskCase(o, allInstruments()), CAPS.risk)));
  onProgress({ stage: 'risk desk', label: 'risk desk' });

  const risk = Object.fromEntries(voices.map((v, i) => [v, riskOut[i]]));
  // What failed, judged on each stage's final result (a failed rebuttal falls back to its opening, which is not a failure).
  const failed = [
    ...Object.entries({ risk_on: gDebate.risk_on, risk_off: gDebate.risk_off, global_manager: gView, ccy_strengthen: cDebate.ccy_strengthen, ccy_weaken: cDebate.ccy_weaken, currency_manager: cView })
      .filter(([, v]) => !v.ok).map(([k]) => k),
    ...Object.entries(assets).filter(([, v]) => !v.ok).map(([g]) => `asset_desk:${g}`),
    ...Object.entries(risk).filter(([, v]) => !v.ok).map(([k]) => k),
  ];
  return { global: { debate: gDebate, ...gView }, currency: { debate: cDebate, ...cView }, assets, risk, failed, attempts, bookRisk: riskRead?.text ? riskRead : null };
}

/** A run without prompts' bulk, for lists: per analyst ok/headline, and the book's ratings (the site's calls when given the public run, js/deskPublic.js). */
export function runSummary(run) {
  if (!run) return null;
  return {
    date: run.date, finishedAt: run.finishedAt, failed: run.failed, usage: run.usage, ...(run.publicVersion ? { publicVersion: run.publicVersion } : {}),
    analysts: Object.fromEntries(Object.entries(run.analysts).map(([k, a]) => [k, { ok: a.ok, headline: a.report?.headline ?? null }])),
    head: run.head?.ok ? { headline: run.head.book.headline, tone: run.head.book.global.tone,
      ratings: Object.fromEntries(Object.entries(run.head.book.instruments).map(([k, c]) => [k, c.rating])),
      // the public run (js/deskPublic.js): each market's call from the kept bias system with its read and evidence grade, for the pages that read the summary
      ...(run.publicVersion ? { calls: Object.fromEntries(Object.entries(run.head.book.instruments).map(([k, c]) => [k, { call: c.call, label: c.label, grade: c.grade ?? null, tag: c.tag ?? null, ...(c.stale ? { stale: true } : {}), ...(c.changed ? { changed: true } : {}) }])) } : {}) } : { ok: false, errors: run.head?.errors ?? [] },
  };
}
