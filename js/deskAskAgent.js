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
  web: { args: '{ "query": a web search query }', what: 'search the web and get a short factual summary with source links (for anything off the platform)' },
};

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
export function buildSystem({ tools = Object.keys(TOOLS), today = '', maxSteps = MAX_STEPS, who = 'helix' } = {}) {
  const sp = SPECIALISTS[who] ?? SPECIALISTS.helix;
  const list = tools.filter(t => TOOLS[t]).map(t => `- ${t} ${TOOLS[t].args}: ${TOOLS[t].what}`).join('\n');
  const ds = Object.entries(CORE_DATASETS).filter(([k]) => !sp.datasets || sp.datasets.includes(k)).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  const intro = who === 'helix' || !SPECIALISTS[who]
    ? 'You are Helix, the desk\'s analyst on call'
    : `You are ${sp.name}, the desk\'s ${sp.lane} specialist (one of Helix\'s voices). Answer from your lane; if the question is mostly outside it, answer what your lane can and say which colleague (Rates, Flow, Vol, Calendar, Markets) would know the rest. Start the answer with "${sp.name} here."`;
  return `${intro}, answering the owner's question (London date ${today}). You have the base context below (today's book, the analysts' headlines, the book's risk, the last evening reviews) and TOOLS to look things up. Look up what the question needs, then answer.

TOOLS
${list}

CORE DATASETS (for the core tool)
${ds}

RULES
- Every number in the answer must come from a tool result or the base context. Never invent or recall a price, yield or figure.
- Prefer the platform's own data (core, prices, news, desk_report, evidence, register). Use web only for what the platform does not hold, and name the site.
- Description and explanation only: no advice to buy or sell, no entries, stops or targets, no "if it breaks X, next is Y". Other people's positioning may be stated with its holder named. The desk's own card ratings may be quoted as what the desk wrote.
- When a finding in the Evidence Book bears on the question, respect its verdict (a null is a null).
- If the data does not answer the question, say so plainly and say what would.
- Be brief: a few short paragraphs at most, plain words, suitable to be read aloud.
- You have at most ${maxSteps} rounds of tool calls, ${MAX_CALLS_PER_STEP} calls a round. Do not repeat a call already made.

REPLY with JSON only, one of:
{ "calls": [ { "tool": "<name>", "args": { ... } } ] }       to look things up
{ "answer": "plain text", "sources": ["tool calls, analyst ids, card names, ledger ids or web sites you used"] }   when you can answer`;
}

/**
 * Run the loop. `callModel({ system, prompt, maxTokens })` -> { text, model }; `tools[name](args)` -> Promise<any> (any value; errors are
 * reported back to the model as the result). Returns { ok, answer, sources, steps: [{ tool, args, ok, ms }], model, rounds } or
 * { ok: false, error, steps }.
 */
export async function runAskAgent({ q, base, callModel, tools, today = '', maxSteps = MAX_STEPS, cacheMark = '', now = () => 0, who = 'helix' }) {
  const names = Object.keys(tools ?? {}).filter(t => TOOLS[t]);
  const system = buildSystem({ tools: names, today, maxSteps, who });
  const lead = `QUESTION: ${q}\n\nBASE CONTEXT\n${base}\n\n`;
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
  for (let round = 1; round <= maxSteps + 1; round++) {
    const last = round > maxSteps;
    const tail = `${transcript()}\n\n${last ? 'No more tool calls: reply now with { "answer", "sources" } from what you have.' : `Round ${round} of ${maxSteps}. Reply with calls or the answer.`}`;
    const r = await callModel({ system, prompt: `${lead}${cacheMark}${tail}`, maxTokens: 2000 });
    model = r?.model ?? model;
    const j = parseReply(r?.text);
    if (j && typeof j.answer === 'string' && j.answer.trim()) {
      return { ok: true, answer: j.answer.trim().slice(0, 4000), sources: Array.isArray(j.sources) ? j.sources.slice(0, 12).map(String) : [], steps, model, rounds: round };
    }
    const calls = Array.isArray(j?.calls) ? j.calls.slice(0, MAX_CALLS_PER_STEP) : [];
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
  return { ok: false, error: 'the model did not return an answer', steps, model, rounds: maxSteps + 1 };
}

/** A step as one short label for the page ("prices EURUSD D", "core cb-pricing"). */
export function stepLabel(s) {
  const a = s?.args ?? {};
  const bits = [a.dataset, a.path, a.instrument, a.granularity, a.analyst, a.query && `"${String(a.query).slice(0, 40)}"`, a.hours && `${a.hours}h`].filter(Boolean);
  return `${s?.tool ?? '?'}${bits.length ? ` ${bits.join(' ')}` : ''}${s?.ok === false ? ' (failed)' : ''}`;
}
