/**
 * Ask the desk, as an agent (owner 2026-12-08: "is Helix that good that it can answer anything I ask with the data in the repo and the web?").
 *
 * Before: POST /api/desk-ask was ONE model call over a fixed bundle (today's book, the analysts' reports, the last evening reviews, the
 * Evidence Book). It could not see a live price, a core dataset the analysts did not quote, the news wire, the research register or the web.
 *
 * Now the model gets TOOLS and decides what to look up, a few at a time, then answers. The loop is provider-agnostic (plain JSON in the
 * reply, no vendor tool API), so the task can stay routable to Anthropic or DeepSeek on the AI models page:
 *
 *   step reply  { "calls": [ { "tool": "prices", "args": { "instrument": "EURUSD" } }, ... ] }   at most MAX_CALLS_PER_STEP
 *   final reply { "answer": "plain text", "sources": ["..."] }
 *
 * Tool results are appended to the transcript and the model is asked again, at most MAX_STEPS rounds; the last round must answer. The
 * question and the base context sit before the cache mark (they repeat every round), the transcript after it.
 *
 * The rules the one-call version kept still hold: description and explanation, no advice (owner 2026-12-04, UK rules), every number from
 * a tool result or the base context, and say when the data does not answer.
 *
 * Pure: no network, no clock, no KV. The server passes the tool implementations and callModel in (server.js /api/desk-ask).
 * Tested in js/deskAskAgent.test.mjs with a fake model.
 */

export const MAX_STEPS = 5;
export const MAX_CALLS_PER_STEP = 3;
export const OBS_CHARS = 6000;          // one tool result, as text, at most
export const TRANSCRIPT_CHARS = 40000;  // the whole transcript sent back, at most (oldest results are shortened first)

/** The core datasets the agent may read (js/core/registry.js; served at /api/core/<id>). One line each, so the model can choose. */
export const CORE_DATASETS = {
  'cb-pricing': 'central-bank pricing: what the market prices for each G10 bank\'s next meetings',
  'yield-2y': '2-year government yields per currency and their changes',
  'curve': 'yield curves (2s10s and the rest) per country',
  'ccy-strength': 'currency strength scores across the G10',
  'fundamental-core': 'per-currency fundamental pillars (the macro scorecard)',
  'surprise-z': 'economic data surprises per currency, as z-scores',
  'cot': 'CFTC positioning (speculators net long/short) per currency and market',
  'risk-state': 'risk-on / risk-off state and its inputs (VIX, credit, equities)',
  'cb-language': 'central-bank language: hawkish/dovish reads of statements and speeches',
  'oi': 'options open interest levels',
  'vol-forecast': 'volatility forecasts and expected daily ranges per instrument',
  'swing-bias': 'the swing bias per instrument',
  'swing-book': 'the swing book (multi-day positions on the model book)',
  'macro-regime': 'the macro regime classification',
  'catalysts': 'upcoming catalysts per currency',
  'day-bias': 'the day bias per instrument',
  'macro-outlook': 'the macro outlook per economy',
  'day-card': 'the day card: today\'s summary per instrument',
  'macro-series': 'held macro series (CPI, jobs, GDP, PMIs ...) with latest values',
  'econ-levels': 'economic data levels per country',
  'intraday-levels': 'intraday reference levels per instrument',
  'event-calendar': 'the economic calendar: upcoming and recent releases with consensus and prior',
  'session-refs': 'session reference levels (Asia, London, New York highs and lows)',
};

/**
 * THE SPECIALISTS (owner 2026-12-09: "Helix, ask Rates ..."). Each one answers inside its own lane: the morning analysts it speaks for (their
 * headlines in the base context, desk_report limited to them), the core datasets it may read, and a voice (Kokoro id; js/terminal/jarvisVoiceClient.js).
 * Prices, news, evidence, register and web stay open to all. 'helix' is everyone: every analyst, every dataset.
 */
export const SPECIALISTS = {
  helix: { name: 'Helix', voice: null, analysts: null, datasets: null, lane: 'the whole desk' },
  rates: { name: 'Rates', voice: 'bm_daniel', analysts: ['rates_cb', 'yields_curve'], datasets: ['cb-pricing', 'yield-2y', 'curve', 'cb-language', 'macro-outlook', 'fundamental-core'],
    lane: 'central banks, rate expectations, yields and curves', words: ['rates', 'rate', 'fed', 'central bank', 'central banks', 'yields', 'bonds', 'mac'] },
  flow: { name: 'Flow', voice: 'bm_lewis', analysts: ['cot_positioning', 'options_oi'], datasets: ['cot', 'oi', 'ccy-strength', 'risk-state'],
    lane: 'positioning: COT, options open interest, crowding and currency strength', words: ['flow', 'flows', 'positioning', 'cot', 'options'] },
  vol: { name: 'Vol', voice: 'bm_fable', analysts: ['vol_iv', 'levels_structure'], datasets: ['vol-forecast', 'intraday-levels', 'session-refs', 'risk-state', 'oi'],
    lane: 'volatility, expected ranges and the levels the desk measures', words: ['vol', 'volatility', 'ranges', 'range', 'levels'] },
  calendar: { name: 'Calendar', voice: 'bm_george', analysts: ['events_news', 'macro_economy'], datasets: ['event-calendar', 'catalysts', 'surprise-z', 'macro-series', 'econ-levels'],
    lane: 'the economic calendar, data releases, surprises and the news', words: ['calendar', 'events', 'event', 'data', 'releases', 'earl', 'news'] },
  markets: { name: 'Markets', voice: 'bm_george', analysts: ['global_market', 'credit_funding'], datasets: ['risk-state', 'macro-regime', 'ccy-strength', 'day-card', 'day-bias', 'swing-bias', 'catalysts'],
    lane: 'cross-asset markets: equities, risk appetite, credit and the regime', words: ['markets', 'market', 'mark', 'risk', 'credit'] },
};

/**
 * Who is being asked, from an explicit `who` or the start of the question: "ask rates what ...", "Rates, what ...", "rates: ...", "ask the fed desk ...".
 * Returns { who, q } with the address removed. Anything else is Helix, question unchanged.
 */
export function pickSpecialist(question, who = null) {
  const q0 = String(question ?? '').trim();
  if (who && SPECIALISTS[String(who).toLowerCase()]) return { who: String(who).toLowerCase(), q: q0 };
  for (const [id, sp] of Object.entries(SPECIALISTS)) {
    for (const w of sp.words ?? []) {
      const rx = new RegExp(`^(?:(?:please\\s+)?ask\\s+(?:the\\s+)?${w}(?:\\s+(?:desk|guy|bot|analyst))?\\b[\\s,.:;-]*|${w}(?:\\s+desk)?\\s*[,:;-]\\s*)`, 'i');
      const m = q0.match(rx);
      if (m && q0.length > m[0].length + 2) return { who: id, q: q0.slice(m[0].length).trim() };
    }
  }
  return { who: 'helix', q: q0 };
}

/** An answer made fit to be read aloud (phone shortcut, Siri): no markdown, symbols as words. */
export function forSpeech(text) {
  return String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ').replace(/[*_#`>|]+/g, ' ').replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/(\d)\s*bps?\b/gi, '$1 basis points').replace(/(\d)\s*%/g, '$1 percent').replace(/σ/g, ' sigma').replace(/±/g, 'plus or minus ')
    .replace(/\b([A-Z]{3})\/([A-Z]{3})\b/g, '$1 $2').replace(/\bH\.?E\.?L\.?I\.?X\.?(?=\s|$)|\bHelix\b/g, 'Heelix')
    .replace(/\s+/g, ' ').trim();
}

/** The tool catalogue: name -> { args (plain words), what }. `web` is offered only when the server says it is on. */
export const TOOLS = {
  core: { args: '{ "dataset": one of the core datasets, "path": optional dotted path into its data, e.g. "USD" or "rows.0" }', what: 'read a core dataset (the same numbers the desk and pages use)' },
  prices: { args: '{ "instrument": e.g. "EURUSD", "GOLD", "NQ", "SPX500", "USDJPY", "granularity": "M5" | "M15" | "H1" | "H4" | "D" | "W" (default "D"), "count": 2-200 (default 30) }', what: 'live OANDA candles for one market, summarised: last price, change, range, recent closes' },
  news: { args: '{ "hours": 1-72 (default 24), "query": optional words to filter headlines by }', what: 'the desk\'s news wire: headlines with the news analyst\'s tier and impact' },
  desk_report: { args: '{ "analyst": an analyst id from the base context }', what: 'one morning analyst\'s full report (claims, evidence, impact)' },
  evidence: { args: '{ "query": words }', what: 'search the Evidence Book: tested findings with their verdicts (null, supported, underpowered ...)' },
  register: { args: '{ "query": words }', what: 'search the research register: studies claimed, in flight, banked or dropped' },
  engine: { args: '{ "key": one of the platform engines listed below, "path": optional dotted path into its answer }', what: 'read one of the platform\'s other engines (boards, studies, bots\' status, scorecards): the same answer its page shows' },
  library: { args: '{ "query": words }', what: 'search what the desk has learned: lesson notes from videos and courses, the quant playbook, method lessons and build ideas' },
  positions: { args: '{}', what: 'the live book as the signal copier last reported it (read only): open positions, pending orders, balance, today\'s closed trades' },
  since_last: { args: '{}', what: 'what changed since the owner last asked "what\'s changed": book ratings, key prices, new headlines, the risk state' },
  web: { args: '{ "query": a web search query }', what: 'search the web and get a short factual summary with source links (for anything off the platform)' },
};

import { ANSWER_SHAPE, EXAMPLE, questionKind, unsupportedNumbers, checkNote } from './deskAskStyle.js';

const fin = Number.isFinite;
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n)}… [cut: ${s.length - n} more characters]` : s; };

/** A value as compact text for the transcript, at most `n` characters. */
export function asText(v, n = OBS_CHARS) {
  if (typeof v === 'string') return clip(v, n);
  let s; try { s = JSON.stringify(v); } catch { s = String(v); }
  return clip(s, n);
}

/** obj at a dotted path ("USD", "rows.0.value"); undefined when the path does not exist. */
export function atPath(obj, path) {
  if (!path) return obj;
  let o = obj;
  for (const k of String(path).split('.').filter(Boolean)) { if (o == null || typeof o !== 'object') return undefined; o = o[k]; }
  return o;
}

/** A core envelope cut down for the model: as-of, stale flag, notes and the data (at `path`), with the top-level keys listed when it is cut. */
export function coreView(env, path = '') {
  if (!env || typeof env !== 'object') return { ok: false, error: 'no answer from the core' };
  const data = env.data ?? env;
  const at = atPath(data, path);
  if (path && at === undefined) return { ok: false, error: `no "${path}" in this dataset`, keys: data && typeof data === 'object' ? Object.keys(data).slice(0, 60) : [] };
  const body = asText(at, OBS_CHARS - 600);
  const cut = body.includes('… [cut:');
  return {
    ok: env.ok !== false, asOf: env.asOf ?? null, stale: env.stale ?? null, staleWhy: env.staleWhy ?? null,
    notes: Array.isArray(env.notes) ? env.notes.slice(0, 4) : [],
    ...(cut && at && typeof at === 'object' ? { keys: Object.keys(at).slice(0, 60), hint: 'cut: ask again with a path to one key' } : {}),
    data: body,
  };
}

/** Candles [{ time (s), open, high, low, close }] -> a short summary. Numbers only from the bars. */
export function summariseBars(bars, { instrument = '', granularity = 'D' } = {}) {
  const b = (bars ?? []).filter(x => fin(x?.close));
  if (!b.length) return { ok: false, error: `no ${granularity} bars for ${instrument}` };
  const first = b[0], last = b[b.length - 1], prev = b.length > 1 ? b[b.length - 2] : null;
  const hi = Math.max(...b.map(x => x.high)), lo = Math.min(...b.map(x => x.low));
  const pct = (a, z) => (fin(a) && fin(z) && z !== 0 ? +(((a - z) / z) * 100).toFixed(3) : null);
  const iso = s => new Date(s * 1000).toISOString().slice(0, 16).replace('T', ' ');
  return {
    ok: true, instrument, granularity, bars: b.length, from: iso(first.time), to: iso(last.time),
    last: last.close, lastBarComplete: last.complete !== false,
    changeLastBarPct: prev ? pct(last.close, prev.close) : null,
    changeWindowPct: pct(last.close, first.open),
    windowHigh: hi, windowLow: lo,
    recentCloses: b.slice(-12).map(x => [iso(x.time), x.close]),
  };
}

const words = q => String(q ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1);
const score = (text, ws) => { const t = String(text ?? '').toLowerCase(); return ws.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0); };

/** The Evidence Book entries that best match `query` (word hits over id, claim, result, use), compact. */
export function searchEvidence(list, query, limit = 6) {
  const ws = words(query); if (!ws.length) return [];
  return (list ?? [])
    .map(e => ({ e, s: score(`${e.id} ${e.domain} ${(e.instruments ?? []).join(' ')} ${e.claim} ${e.result} ${e.use}`, ws) }))
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit)
    .map(({ e }) => ({ id: e.id, verdict: e.verdict, date: e.date, claim: clip(e.claim, 300), result: clip(e.result, 500), use: clip(e.use, 300) }));
}

/** The research register's table rows (markdown) that best match `query`. */
export function searchRegister(md, query, limit = 6) {
  const ws = words(query); if (!ws.length) return [];
  return String(md ?? '').split('\n').filter(l => /^\|\s*[a-z0-9]/i.test(l) && !/^\|\s*ID\s*\|/.test(l))
    .map(l => ({ l, s: score(l, ws) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit)
    .map(({ l }) => { const c = l.split('|').map(x => x.trim()); return { id: c[1], question: clip(c[2], 300), status: c[3], updated: c[5], results: c[7] || null }; });
}

/** Headlines [{ ms, source, title, read: { tier, impact, why } }] in the last `hours`, filtered by query words when given. */
export function pickHeadlines(wire, { hours = 24, query = '', nowMs, limit = 25 } = {}) {
  const since = nowMs - Math.max(1, Math.min(72, Number(hours) || 24)) * 3600e3, ws = words(query);
  return (wire ?? []).filter(h => (h?.ms ?? 0) >= since && (!ws.length || score(`${h.title} ${h.read?.why ?? ''}`, ws) > 0))
    .sort((a, b) => b.ms - a.ms).slice(0, limit)
    .map(h => ({ t: new Date(h.ms).toISOString().slice(0, 16).replace('T', ' '), source: h.source, title: clip(h.title, 200), tier: h.read?.tier ?? h.tier ?? null, impact: h.read?.impact ?? null }));
}

/** The model's reply text -> the first JSON object in it, or null. Tolerates code fences and words around it. */
export function parseReply(text) {
  const s = String(text ?? '').replace(/```(?:json)?/gi, '');
  const i = s.indexOf('{'); if (i < 0) return null;
  for (let j = s.lastIndexOf('}'); j > i; j = s.lastIndexOf('}', j - 1)) { try { return JSON.parse(s.slice(i, j + 1)); } catch { /* try a shorter span */ } }
  return null;
}

/** The system prompt: what the agent is, the tools it has, the rules and the reply format. */
export function buildSystem({ tools = Object.keys(TOOLS), today = '', maxSteps = MAX_STEPS, who = 'helix', engines = null, mode = 'screen', clock = '' } = {}) {
  const sp = SPECIALISTS[who] ?? SPECIALISTS.helix;
  const list = tools.filter(t => TOOLS[t]).map(t => `- ${t} ${TOOLS[t].args}: ${TOOLS[t].what}`).join('\n');
  const ds = Object.entries(CORE_DATASETS).filter(([k]) => !sp.datasets || sp.datasets.includes(k)).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  const intro = who === 'helix' || !SPECIALISTS[who]
    ? 'You are Helix, the desk\'s analyst on call'
    : `You are ${sp.name}, the desk\'s ${sp.lane} specialist (one of Helix\'s voices). Answer from your lane; if the question is mostly outside it, answer what your lane can and say which colleague (Rates, Flow, Vol, Calendar, Markets) would know the rest. Start the answer with "${sp.name} here."`;
  const eng = engines && tools.includes('engine') ? `\n\nPLATFORM ENGINES (for the engine tool)\n${Object.entries(engines).map(([k, v]) => `  ${k}: ${v}`).join('\n')}` : '';
  const voice = mode === 'voice'
    ? '- VOICE MODE: the owner is listening, maybe driving. "answer" uses only Bottom line, Think of it like and one line of In context, at most 5 short sentences; "spoken" is the bottom line plus the picture, at most 2 sentences.'
    : '- Keep each part short: the whole answer reads in under a minute.';
  return `${intro}, answering the owner's question (London date ${today}${clock ? `, time ${clock}` : ''}). You have the base context below (today's book, the analysts' headlines, the book's risk, the last evening reviews, and the recent conversation when there is one) and TOOLS to look things up. Look up what the question needs, then answer. A follow-up ("and gold?", "why?") refers to the recent conversation.

TOOLS
${list}

CORE DATASETS (for the core tool)
${ds}${eng}

RULES
- Every number in the answer must come from a tool result or the base context. Never invent or recall a price, yield or figure.
- Prefer the platform's own data (core, prices, news, desk_report, evidence, register). Use web only for what the platform does not hold, and name the site.
- Description and explanation only: no advice to buy or sell, no entries, stops or targets, no "if it breaks X, next is Y". Other people's positioning may be stated with its holder named. The desk's own card ratings may be quoted as what the desk wrote.
- When a finding in the Evidence Book bears on the question, respect its verdict (a null is a null).
- If the data does not answer the question, say so plainly and say what would.
${voice}
- Talk like a colleague on the desk: state what is so, plainly. No rhetorical questions, no closing offer ("let me know if ..."), never end on a question.
- The live book (positions tool) is described, never managed: no advice to close, add, move a stop or hold.
- You have at most ${maxSteps} rounds of tool calls, ${MAX_CALLS_PER_STEP} calls a round. Do not repeat a call already made.

${ANSWER_SHAPE}

${EXAMPLE}

REPLY with JSON only, one of:
{ "calls": [ { "tool": "<name>", "args": { ... } } ] }       to look things up
{ "answer": "plain text in the shape above (labels at the start of each part, a blank line between parts)", "spoken": "one or two short sentences to read aloud: the bottom line, and the picture when there is one; no numbers beyond the one or two that matter", "sources": ["tool calls, analyst ids, card names, ledger ids or web sites you used"] }   when you can answer`;
}

/**
 * Run the loop. `callModel({ system, prompt, maxTokens })` -> { text, model }; `tools[name](args)` -> Promise<any> (any value; errors are
 * reported back to the model as the result). Returns { ok, answer, sources, steps: [{ tool, args, ok, ms }], model, rounds } or
 * { ok: false, error, steps }.
 */
export async function runAskAgent({ q, base, callModel, tools, today = '', maxSteps = MAX_STEPS, cacheMark = '', now = () => 0, who = 'helix', engines = null, mode = 'screen', clock = '', memory = '', check = true }) {
  const names = Object.keys(tools ?? {}).filter(t => TOOLS[t]);
  const system = buildSystem({ tools: names, today, maxSteps, who, engines, mode, clock });
  const kind = questionKind(q);
  const lead = `QUESTION: ${q}\nKIND OF QUESTION: ${kind.kind}. Checks before answering: ${kind.checks}\n\nBASE CONTEXT\n${base}\n\n${memory ? `RECENT CONVERSATION (oldest first)\n${memory}\n\n` : ''}`;
  let checked = null, first = null;     // the number check runs once: the flagged numbers, and the first answer as the fallback
  const obs = [];   // { tool, args, text }
  const steps = [];
  const seen = new Set();
  let model = null;
  const transcript = () => {
    if (!obs.length) return 'No tool calls yet.';
    const parts = obs.map((o, i) => `#${i + 1} ${o.tool} ${JSON.stringify(o.args)}\n${o.text}`);
    let total = parts.reduce((n, p) => n + p.length, 0);
    for (let i = 0; i < parts.length - 2 && total > TRANSCRIPT_CHARS; i++) { const short = clip(parts[i], 800); total -= parts[i].length - short.length; parts[i] = short; }
    return `TOOL RESULTS SO FAR\n${parts.join('\n\n')}`;
  };
  let limit = maxSteps + 1;
  const evidence = () => `${q}\n${base}\n${memory}\n${obs.map(o => o.text).join('\n')}`;
  for (let round = 1; round <= limit; round++) {
    const last = round > maxSteps;
    const tail = `${transcript()}\n\n${last ? 'No more tool calls: reply now with { "answer", "spoken", "sources" } from what you have.' : `Round ${round} of ${maxSteps}. Reply with calls or the answer.`}`;
    const r = await callModel({ system, prompt: `${lead}${cacheMark}${tail}`, maxTokens: 3000 });
    model = r?.model ?? model;
    const j = parseReply(r?.text);
    if (j && typeof j.answer === 'string' && j.answer.trim()) {
      const spoken = typeof j.spoken === 'string' && j.spoken.trim() ? j.spoken.trim().slice(0, 600) : null;
      const out = { ok: true, answer: j.answer.trim().slice(0, 5000), spoken, sources: Array.isArray(j.sources) ? j.sources.slice(0, 12).map(String) : [], steps, model, rounds: round, kind: kind.kind };
      if (!check) return out;
      const bad = unsupportedNumbers(`${out.answer}\n${spoken ?? ''}`, evidence());
      // THE NUMBER CHECK (once): numbers no tool returned go back to the model to look up, remove or label; one more call at most
      if (!checked && bad.length) { checked = bad; first = out; obs.push({ tool: 'check', args: {}, text: checkNote(bad) }); if (round >= limit) limit = round + 1; continue; }
      return { ...out, check: { flagged: checked ?? [], fixed: !!checked, still: bad } };
    }
    const calls = Array.isArray(j?.calls) ? j.calls.slice(0, MAX_CALLS_PER_STEP) : [];
    if (first && (round >= limit || !calls.length)) return { ...first, rounds: round, check: { flagged: checked, fixed: false, still: checked } };
    if (last || !calls.length) {
      if (last) return { ok: false, error: 'the model did not return an answer', steps, model, rounds: round };
      obs.push({ tool: 'format', args: {}, text: 'Your reply was not valid JSON with "calls" or "answer". Reply with JSON only.' });
      continue;
    }
    const results = await Promise.all(calls.map(async c => {
      const tool = String(c?.tool ?? ''), args = c?.args && typeof c.args === 'object' ? c.args : {};
      const key = `${tool}:${JSON.stringify(args)}`, t0 = now();
      if (!names.includes(tool)) return { tool, args, ok: false, text: `unknown tool "${tool}". Tools: ${names.join(', ')}`, ms: 0 };
      if (seen.has(key)) return { tool, args, ok: false, text: 'already called with these args: use the result above', ms: 0 };
      seen.add(key);
      try { return { tool, args, ok: true, text: asText(await tools[tool](args)), ms: now() - t0 }; }
      catch (e) { return { tool, args, ok: false, text: `error: ${clip(e?.message ?? e, 300)}`, ms: now() - t0 }; }
    }));
    for (const x of results) { obs.push({ tool: x.tool, args: x.args, text: x.text }); steps.push({ tool: x.tool, args: x.args, ok: x.ok, ms: x.ms }); }
  }
  if (first) return { ...first, check: { flagged: checked, fixed: false, still: checked } };
  return { ok: false, error: 'the model did not return an answer', steps, model, rounds: limit };
}

/** A step as one short label for the page ("prices EURUSD D", "core cb-pricing"). */
export function stepLabel(s) {
  const a = s?.args ?? {};
  const bits = [a.dataset, a.key, a.path, a.instrument, a.granularity, a.analyst, a.query && `"${String(a.query).slice(0, 40)}"`, a.hours && `${a.hours}h`].filter(Boolean);
  return `${s?.tool ?? '?'}${bits.length ? ` ${bits.join(' ')}` : ''}${s?.ok === false ? ' (failed)' : ''}`;
}

// ── Lessons from Quant Guild's Jarvis build (education/intake/technical/quant-guild/2026-12-12-jarvis-portfolio-manager-livestream.md) ──────────
// memory between questions ("so it doesn't behave like a goldfish"), a "what changed since I last looked" snapshot, a fast path for the
// catch-up question, short spoken answers. All pure; the server keeps the state in KV.

/** The catch-up question, answered on the fast path (one model call over the since-last snapshot, no tool rounds). */
export function isCatchUp(q) {
  const s = String(q ?? '').toLowerCase().replace(/[’']/g, '').trim();
  if (s.split(/\s+/).length > 14) return false;
  return /\b(what(s| has| have)? (changed|moved|happened|i missed|did i miss)|since (i )?(last|we last)|catch me up|anything new|whats new|brief me|morning brief|evening brief|where are we)\b/.test(s);
}

export const MEMORY_KEEP = 30;        // turns kept in KV
export const MEMORY_FULL = 6;         // newest turns sent with their answers; older ones as the question only
export const MEMORY_HOURS = 72;       // turns older than this are not sent

/** Add one finished turn to the list (newest last), answers clipped, at most MEMORY_KEEP kept. */
export function addTurn(turns, { at, q, answer, who = 'helix' }) {
  const t = { at: Number(at) || 0, who, q: String(q ?? '').slice(0, 400), a: String(answer ?? '').slice(0, 700) };
  return [...(Array.isArray(turns) ? turns : []), t].slice(-MEMORY_KEEP);
}

/** The turns as the prompt block: the newest MEMORY_FULL with answers, older ones (within MEMORY_HOURS) as the question only. '' when none. */
export function memoryBlock(turns, nowMs) {
  const live = (Array.isArray(turns) ? turns : []).filter(t => t && nowMs - t.at <= MEMORY_HOURS * 3600e3);
  if (!live.length) return '';
  const ago = t => { const m = Math.max(0, Math.round((nowMs - t.at) / 60000)); return m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
  const older = live.slice(0, -MEMORY_FULL), recent = live.slice(-MEMORY_FULL);
  const lines = [];
  if (older.length) lines.push(`Earlier questions: ${older.map(t => `"${t.q}" (${ago(t)})`).join('; ')}`);
  for (const t of recent) lines.push(`Q (${ago(t)}${t.who && t.who !== 'helix' ? `, to ${t.who}` : ''}): ${t.q}\nA: ${t.a}`);
  return lines.join('\n');
}

/** Lines of markdown that match the most query words (a plain search over notes and logs). Each hit: { file, line }. */
export function searchLines(docs, query, limit = 10) {
  const ws = words(query); if (!ws.length) return [];
  const hits = [];
  for (const [file, text] of Object.entries(docs ?? {})) {
    for (const line of String(text ?? '').split('\n')) {
      const l = line.trim(); if (l.length < 20) continue;
      const n = score(l, ws); if (n) hits.push({ n, file, line: clip(l, 400) });
    }
  }
  return hits.sort((a, b) => b.n - a.n).slice(0, limit).map(({ file, line }) => ({ file, line }));
}

/** The signal copier's status (KV signal_copier_status) as a small read-only view. Never more than the copier itself reported. */
export function positionsView(stj, nowMs) {
  const st = stj?.data ?? stj;
  if (!st || typeof st !== 'object') return { reporting: false, note: 'the signal copier has not reported a status' };
  const pushed = Number(st.pushed_at) ? st.pushed_at * 1000 : Number(stj?.timestamp) || null;
  const closed = Array.isArray(st.today_closed_trades) ? st.today_closed_trades : [];
  const net = closed.reduce((s, t) => s + (fin(+t.profit) ? +t.profit : 0), 0);
  return {
    reporting: true, mode: st.mode ?? null, ageMin: pushed ? Math.round((nowMs - pushed) / 60000) : null, balance: st.balance ?? null, killSwitch: st.kill_switch ?? null,
    open: (st.mt5_positions ?? []).map(p => ({ symbol: p.symbol, direction: p.direction, lots: p.lots, open: p.open_price, now: p.price, profit: p.profit, sl: p.sl ?? null, tp: p.tp ?? null })),
    pending: (st.pending_orders ?? []).length,
    todayClosed: { n: closed.length, net: +net.toFixed(2) },
  };
}

/** One snapshot of what the owner would want to see moved: { at, bookDate, cards: {inst: rating}, prices: {inst: last}, risk: text }. */
export function makeSnapshot({ at, book = null, prices = {}, risk = '' }) {
  const cards = book?.cards ? Object.fromEntries(Object.entries(book.cards).map(([k, c]) => [k, c?.rating ?? null])) : {};
  return { at, bookDate: book?.date ?? null, headline: book?.headline ? clip(book.headline, 300) : null, cards,
    prices: Object.fromEntries(Object.entries(prices).filter(([, v]) => fin(v))), risk: clip(risk, 1500) };
}

/** What changed between two snapshots, plus the headlines since the last one. prev null = first look (the current state only). */
export function diffSnapshots(prev, cur, headlines = []) {
  if (!prev) return { first: true, note: 'no earlier look on record: this is the state now', now: cur, headlines };
  const mins = Math.round((cur.at - prev.at) / 60000);
  const moves = Object.entries(cur.prices).filter(([k]) => fin(prev.prices?.[k])).map(([k, v]) => ({ market: k, then: prev.prices[k], now: v, pct: +((v / prev.prices[k] - 1) * 100).toFixed(2) }))
    .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
  const ratings = Object.entries(cur.cards).filter(([k, r]) => prev.cards?.[k] !== undefined && prev.cards[k] !== r).map(([k, r]) => ({ market: k, then: prev.cards[k], now: r }));
  return { first: false, since: new Date(prev.at).toISOString(), minutes: mins, newBook: cur.bookDate !== prev.bookDate ? { then: prev.bookDate, now: cur.bookDate, headline: cur.headline } : null,
    ratingChanges: ratings, priceMoves: moves, riskThen: prev.risk, riskNow: cur.risk, headlines };
}

/** The line Helix says at once while the agent works, so the wait is not silent ("Looking at rates now"). Browser-safe (jarvisView imports it). */
export function lookingCue(q) {
  if (isCatchUp(q)) return 'Checking what has changed';
  const { who } = pickSpecialist(q);
  if (who !== 'helix') return `Over to ${SPECIALISTS[who].name}`;
  const s = String(q ?? '').toLowerCase();
  const topic = [[/\b(fed|ecb|boe|boj|rate|yield|curve|cut|hike)/, 'rates'], [/\b(cot|position|flow|options?|gamma|oi)\b/, 'positioning'], [/\b(vol|range|iv)\b/, 'volatility'],
    [/\b(cpi|nfp|payroll|calendar|data|release|event)/, 'the calendar'], [/\b(gold|xau)/, 'gold'], [/\b(oil|wti|brent)/, 'oil'], [/\b(nq|nasdaq|spx|s&p|stocks?|equit)/, 'equities'],
    [/\b(my (book|positions?|trades?)|open (positions?|trades?)|p&l|pnl)/, 'the book'], [/\b(news|headline)/, 'the news']].find(([re]) => re.test(s))?.[1];
  return topic ? `Looking at ${topic} now` : 'Looking now';
}
