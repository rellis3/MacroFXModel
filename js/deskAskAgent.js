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
  'bias-call': 'THE SITE\'S CALL per market, from the ONE kept bias system (swing book -> asset bias): the call (LONG, SHORT, FLAT or NO VIEW), its evidence grade (V = a validated rule is firing, U = untested lean, no measured edge), the top layers behind it, whether it changed and whether it is stale. The ONLY source for "what is the call on X". path "calls.GOLD" for one market, "summary" for the counts',
  'rates-read': 'what rates did overnight: each currency\'s 2-year yield and its like-for-like gap to USD on a common date (1/5/20-day change with a z), the policy rate with its date, the priced path and how it moved since the previous close, stale rows flagged, and the three largest moves as dated sentences (description only, no direction)',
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
  'range-used': 'how much of the forecast median day each market has travelled today (high minus low since 00:00 London over the forecast median day range). path "markets.GOLD"',
  'range-pressure': 'BIGGER-DAY SIGNALS: how many of the tested "expect a wider day" findings are on at the last daily closes, each with its reading, date and evidence grade. Size only, never direction. path "line" for the count, "rows" for each',
  'nq-rates': 'how much of the Nasdaq\'s daily moves US rates explain over the last 120 sessions, with its date and a plain regime word (context only; the Nasdaq only, no other index). path "line"',
  'line-touch': 'markets that touched one of the vol engine\'s lines in the last hour, with the chance that the hour after the touch is a big one beside the usual chance (size only, never which way). path "markets.EURUSD", or "markets" for all',
  'state-horizon': 'SIGNAL AGAINST NOISE per market over the last 63 sessions: how much of its daily moves lined up with 2-year yields, the dollar and risk mood, over how much did not (score above 1 = the drivers led, below 1 = more noise), which driver led and its date. Same-day description only: never direction, never a forecast. path "items"',
  'swing-bias': 'the layered currency ranking that feeds the kept call (an INPUT to bias-call, never the call itself)',
  'swing-book': 'the swing book the kept call is built from (the model book\'s multi-day positions; the call on a market is bias-call)',
  'macro-regime': 'the macro regime classification',
  'catalysts': 'upcoming catalysts per currency',
  'macro-outlook': 'the macro regime and catalysts per economy over 20 and 5 days (context; never the call on a market)',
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
/**
 * RETIRED AS THE SITE'S VIEW (owner 2026-12-22, one bias system): bias engine V1 and V2, the Desk Bias Process, the 1-day bias engine (day-bias, and the day
 * card built on it) and the Global Read lean. They are not offered to the Ask agent as datasets or engines, so it cannot present one as the call.
 */
export const RETIRED_DATASETS = ['day-bias', 'day-card'];
export const RETIRED_ENGINE = /^(?:bias-engine|desk-bias|global-read|day-bias|day-card|best-expression)/;
/** The platform engines the agent may read: the list given, less the retired bias systems. */
export const liveEngines = map => Object.fromEntries(Object.entries(map ?? {}).filter(([k]) => !RETIRED_ENGINE.test(k)));
export const SPECIALISTS = {
  helix: { name: 'Helix', voice: null, analysts: null, datasets: null, lane: 'the whole desk' },
  rates: { name: 'Rates', voice: 'bm_daniel', analysts: ['rates_cb', 'yields_curve'], datasets: ['rates-read', 'cb-pricing', 'yield-2y', 'curve', 'cb-language', 'macro-outlook', 'fundamental-core'],
    lane: 'central banks, rate expectations, yields and curves', words: ['rates', 'rate', 'fed', 'central bank', 'central banks', 'yields', 'bonds', 'mac'] },
  flow: { name: 'Flow', voice: 'bm_lewis', analysts: ['cot_positioning', 'options_oi'], datasets: ['cot', 'oi', 'ccy-strength', 'risk-state'],
    lane: 'positioning: COT, options open interest, crowding and currency strength', words: ['flow', 'flows', 'positioning', 'cot', 'options'] },
  vol: { name: 'Vol', voice: 'bm_fable', analysts: ['vol_iv', 'levels_structure'], datasets: ['vol-forecast', 'range-used', 'range-pressure', 'line-touch', 'intraday-levels', 'session-refs', 'risk-state', 'oi'],
    lane: 'volatility, expected ranges and the levels the desk measures', words: ['vol', 'volatility', 'ranges', 'range', 'levels'] },
  calendar: { name: 'Calendar', voice: 'bm_george', analysts: ['events_news', 'macro_economy'], datasets: ['event-calendar', 'catalysts', 'surprise-z', 'macro-series', 'econ-levels'],
    lane: 'the economic calendar, data releases, surprises and the news', words: ['calendar', 'events', 'event', 'data', 'releases', 'earl', 'news'] },
  markets: { name: 'Markets', voice: 'bm_george', analysts: ['global_market', 'credit_funding'], datasets: ['bias-call', 'risk-state', 'macro-regime', 'ccy-strength', 'catalysts', 'range-pressure', 'nq-rates', 'state-horizon'],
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
  desk_report: { args: '{ "analyst": an analyst id from the base context }', what: 'one morning analyst\'s full report (claims, evidence, impact): the analyst\'s commentary, never the site\'s call on a market (that is core bias-call)' },
  evidence: { args: '{ "query": words }', what: 'search the Evidence Book: tested findings with their verdicts (null, supported, underpowered ...)' },
  register: { args: '{ "query": words }', what: 'search the research register: studies claimed, in flight, banked or dropped' },
  engine: { args: '{ "key": one of the platform engines listed below, "path": optional dotted path into its answer }', what: 'read one of the platform\'s other engines (boards, studies, bots\' status, scorecards): the same answer its page shows' },
  library: { args: '{ "query": words }', what: 'search what the desk has learned: lesson notes from videos and courses, the quant playbook, method lessons and build ideas' },
  positions: { args: '{}', what: 'the live book as the signal copier last reported it (read only): open positions, pending orders, balance, today\'s closed trades. These are trades that are open, not the site\'s call on a market' },
  since_last: { args: '{}', what: 'what changed since the owner last asked "what\'s changed": the book\'s calls (the kept bias system\'s), key prices, new headlines, the core risk state' },
  release_impact: { args: '{ "release": e.g. "NFP", "CPI", "PCE", "FOMC", "ECB", "BoE", "BoJ", "retail sales", "UK jobs", "market": optional, e.g. "gold", "EURUSD", "Nasdaq", "US 2y" }', what: 'the release reaction study (about 300 releases since 2024): for that release family, how far each market usually moved 30 minutes and 4 hours after it, with the number of past releases behind every figure, the move after hot and after cold prints, how often surprises were priced in, and when the next one is due. A sample under 10 comes back with no figure. History with its count, never a forecast of direction' },
  unusual: { args: '{ "instrument": as for prices (also bond futures-style CFDs USB10Y_USD, USB02Y_USD, DE10YB_EUR: these are PRICES, so price up = yield down) }', what: 'how unusual today is for one market against about ten years of its own daily history: the move in typical days and its percentile, when a move this big last happened, the range, where it sits in its 20/60/250-day range, the streak' },
  history: { args: '{ "instrument": as for prices, "condition": "move" | "streak" | "high" | "low", "z": optional move size in typical days, "sign": optional "up" | "down", "n": optional streak length, "days": optional N for a new N-day high or low }', what: 'the last times this happened in that market (defaults: like today) and what followed 1, 5 and 20 days later, beside ordinary days (the benchmark) with a noise flag: history, not a tested rule' },
  session_odds: { args: '{ "instrument": e.g. "NQ", "GOLD", "EURUSD", "DE30" (34 markets: FX majors and crosses, gold, NQ, SPX500, US30, US2000, DE30, UK100) }', what: 'today\'s session ranges for one market (Asia, London and New York opening hours, yesterday, Globex, the cash open) with which sides are taken and when, and how often each side still gets taken from here, 2016-26, beside the random walk' },
  track_record: { args: '{ "instrument": optional market name as the book cards use it (e.g. "EURUSD", "GOLD"); none = the whole book }', what: 'the desk run\'s OWN recent paper calls and how they scored (its own card rating, direction, R, the evening review\'s lesson; this is the desk\'s paper record, not the site\'s call, which is the bias system\'s): use it to own a call, right or wrong' },
  web: { args: '{ "query": a web search query }', what: 'search the web and get a short factual summary with source links (for anything off the platform)' },
};

import { ANSWER_SHAPE, EXAMPLE, questionKind, unsupportedNumbers, checkNote, answerFromParts, tidyAnswer, styleIssues, styleNote, dataUsed, readerNote } from './deskAskStyle.js';
import { instrumentsIn } from './deskAskHistory.js';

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
export function buildSystem({ tools = Object.keys(TOOLS), today = '', maxSteps = MAX_STEPS, who = 'helix', engines = null, mode = 'screen', clock = '', deep = false } = {}) {
  const sp = SPECIALISTS[who] ?? SPECIALISTS.helix;
  const list = tools.filter(t => TOOLS[t]).map(t => `- ${t} ${TOOLS[t].args}: ${TOOLS[t].what}`).join('\n');
  const ds = Object.entries(CORE_DATASETS).filter(([k]) => !sp.datasets || sp.datasets.includes(k)).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  const intro = who === 'helix' || !SPECIALISTS[who]
    ? 'You are Helix, the desk\'s analyst on call'
    : `You are ${sp.name}, the desk\'s ${sp.lane} specialist (one of Helix\'s voices). Answer from your lane; if the question is mostly outside it, answer what your lane can and say which colleague (Rates, Flow, Vol, Calendar, Markets) would know the rest. Start the answer with "${sp.name} here."`;
  const eng = engines && tools.includes('engine') ? `\n\nPLATFORM ENGINES (for the engine tool)\n${Object.entries(engines).map(([k, v]) => `  ${k}: ${v}`).join('\n')}` : '';
  const voice = mode === 'voice'
    ? '- VOICE MODE: the owner is listening, maybe driving. "answer" is the Bottom line plus one short paragraph of talk (the one finding that matters, the picture if it helps), at most 5 short sentences; "spoken" is how you would say it out loud to a friend, at most 2 sentences, one number at most.'
    : '- Keep each part short: the whole answer reads in under a minute.';
  return `${intro}, answering the owner's question (London date ${today}${clock ? `, time ${clock}` : ''}). You have the base context below (today's book, the analysts' headlines, the book's risk, the last evening reviews, and the recent conversation when there is one) and TOOLS to look things up. Look up what the question needs, then answer. A follow-up ("and gold?", "why?") refers to the recent conversation.

TOOLS
${list}

CORE DATASETS (for the core tool)
${ds}${eng}

RULES
- Every number in the answer must come from a tool result or the base context. Never invent or recall a price, yield or figure.
- Prefer the platform's own data (core, prices, news, desk_report, evidence, register). Use web only for what the platform does not hold, and name the site.
- Description and explanation only: no advice to buy or sell, no entries, stops or targets, no "if it breaks X, next is Y". Other people's positioning may be stated with its holder named. The call on a market is the site's one bias system's (core bias-call; the book's "call" is the same, with its evidence grade: validated rule or untested lean); quote it as that, and the desk's text as the desk's commentary on it.
- THE CALL ON A MARKET ("what is the call on X", "are we long X", "the bias on X") comes from core bias-call and nothing else. Say the kept call, its evidence
  grade in words (validated rule, or untested lean with no measured edge), its top layers, its as-of, and that it is stale when it says so. Never describe a
  market as high conviction or as having an edge when its grade is untested lean.
- The desk's own paper record (track_record) is said as that: "the desk's own paper record", never as the site's call. An old desk rating is history.
- Retired, never the site's view: bias engine V1 and V2, the Desk Bias Process, the 1-day bias engine and the day card built on it, the Global Read lean. If
  one turns up in a report or a note, say it is retired.
- The risk state is the core's (core risk-state): its word, its score and the date of the closes behind it. Today's session colour is said separately, as today so far.
- A day's expected range is the forecast median day range (core vol-forecast hl_p50) with the forecast's date. Credit is the credit board's level, percentile
  with its window and change with its window. A policy rate or a 2-year figure is core rates-read's, with its date.
- Whether to expect a bigger day: core range-pressure (how many tested signals are on, with the date of the closes) and, for the hour after a line is touched, core line-touch. Both are size only: never turn one into a direction. How far the day has gone is core range-used. Whether rates are moving the Nasdaq: core nq-rates, context only.
- A jobs report (US, GB, CA, AU, NZ) is read as the jobs-read engine reads it (engine jobs-read, path "countries.US.0.text"), mixed parts included: the score, from -1 weaker to +1 stronger than forecast, describes the report, not what the market does next.
- What a release has done to a market (release_impact): sizes with their counts; under 10 cases there is no figure; never which way the next print goes.
- When a lookup failed or came back stale, say so in the answer. (A "Data used" line with every lookup's as-of and stale flag is added by code after you write.)
- When a finding in the Evidence Book bears on the question, respect its verdict (a null is a null).
- If the data does not answer the question, say so plainly and say what would.
${voice}
- Talk like a colleague on the desk: state what is so, plainly. No rhetorical questions, no closing offer ("let me know if ..."), never end on a question.
- The live book (positions tool) is described, never managed: no advice to close, add, move a stop or hold.
- How big or rare a move is: the unusual tool (size in typical days, percentile, biggest since). What usually follows: the history tool, always
  with its benchmark (ordinary days) and its noise flag, never as a prediction; under 20 cases is an anecdote. A tested Evidence Book verdict outranks it.
- Session ranges and odds from here (session_odds): base rates from the same state, always with the random walk beside them. When the two
  are within a few points, say the level behaves like ordinary volatility. History, never a prediction, an entry or a target.
- The desk's own paper calls (track_record): when the question touches a market the desk rated lately, say what the desk's paper record said and how it went,
  plainly, wrong calls included ("the desk's paper record leaned long gold on Tuesday; it fell, because ..."), labelled as the desk's own record.
- Some results may already be there before your first reply (looked up up front): use them, do not ask for them again.
- You have at most ${maxSteps} rounds of tool calls, ${MAX_CALLS_PER_STEP} calls a round. Do not repeat a call already made. Ask for everything a round needs at once.${deep ? `
- DEEP MODE: the owner asked for a thorough answer. Look things up from both sides (what supports the obvious reading and what argues against
  it), with history, the desk's record and the Evidence Book. When you have what you need, reply { "ready": true }: a deeper model then writes
  the answer from your results.` : ''}

${ANSWER_SHAPE}

${EXAMPLE}

REPLY with one JSON object and nothing else (no text before or after it, no markdown inside the strings), one of:
{ "calls": [ { "tool": "<name>", "args": { ... } } ] }       to look things up${deep ? `
{ "ready": true }                                            when the looking up is done (deep mode)` : ''}
{ "answer": "ONE string of plain text in the shape above (Bottom line: first, then two or three short paragraphs of talk, a blank line between paragraphs written as \\n\\n)", "spoken": "one or two short sentences to read aloud: the bottom line, and the picture when there is one; no numbers beyond the one or two that matter", "sources": ["tool calls, analyst ids, card names, ledger ids or web sites you used"] }   when you can answer`;
}

/** A reply's tool calls, whatever shape the model used: { calls: [...] }, one call object, "name"/"arguments"/"parameters", args as a JSON string. */
export function normaliseCalls(j) {
  if (!j || typeof j !== 'object') return [];
  const list = Array.isArray(j.calls) ? j.calls : Array.isArray(j.tool_calls) ? j.tool_calls : Array.isArray(j) ? j : j.tool || j.name ? [j] : [];
  return list.map(c => {
    const f = c?.function && typeof c.function === 'object' ? c.function : c;
    let args = f?.args ?? f?.arguments ?? f?.parameters ?? f?.input ?? {};
    if (typeof args === 'string') { try { args = JSON.parse(args); } catch { args = {}; } }
    return { tool: String(f?.tool ?? f?.name ?? ''), args: args && typeof args === 'object' && !Array.isArray(args) ? args : {} };
  }).filter(c => c.tool);
}

/** Sources as short strings, whatever the model sent (strings, or { tool, args } objects). */
const sourceList = a => (Array.isArray(a) ? a : a ? [a] : []).slice(0, 12).map(x => (typeof x === 'string' ? x : x && typeof x === 'object' ? [x.tool ?? x.name ?? x.source ?? '', x.args ? JSON.stringify(x.args) : x.dataset ?? x.id ?? ''].filter(Boolean).join(' ') : String(x)));

// a question about an employment report gets the jobs read (one score for the whole report, its parts shown) beside the reaction study
const JOBS_Q = /\b(?:jobs?|payrolls?|nfp|non-?farm|unemployment|employment report|labou?r market)\b/i;
const JOBS_CC = [[/\b(?:UK|British|Britain|sterling|GBP|claimant)\b/i, 'GB'], [/\b(?:Canad\w*|CAD)\b/i, 'CA'], [/\b(?:Australia\w*|Aussie|AUD)\b/i, 'AU'], [/\b(?:New Zealand|Kiwi|NZD)\b/i, 'NZ']];
/**
 * SPEED: the lookups the question obviously needs, made before the first model call, in parallel, so a round trip is saved (DeepSeek answers
 * at a few dozen tokens a second; every round is a full call). Only tools on offer; at most MAX_CALLS_PER_STEP + 1.
 */
export function prefetchPlan(q, kind, names = []) {
  const has = t => names.includes(t), inst = instrumentsIn(q), first = inst[0], plan = [];
  const add = (tool, args) => { if (has(tool)) plan.push({ tool, args }); };
  const word = { XAU_USD: 'gold', WTICO_USD: 'oil', NAS100_USD: 'nasdaq', SPX500_USD: 's&p', USB10Y_USD: 'treasury' }[first] ?? (first ? first.replace('_', '') : '');
  const mk = first ? bookKey(first) : null;
  if (kind === 'catch-up') return [];
  if (kind === 'call' || kind === 'advice') { add('core', { dataset: 'bias-call', path: mk ? `calls.${mk}` : 'summary' }); if (first && kind === 'advice') add('core', { dataset: 'vol-forecast', path: `instruments.${mk}` }); return plan; }
  if (kind === 'release') { add('release_impact', { release: String(q).slice(0, 160), ...(first ? { market: word || first } : {}) }); add('core', { dataset: 'event-calendar' }); if (JOBS_Q.test(q)) add('engine', { key: 'jobs-read', path: `countries.${JOBS_CC.find(([rx]) => rx.test(q))?.[1] ?? 'US'}.0` }); return plan; }
  if (kind === 'my-book') { add('positions', {}); return plan; }
  if (kind === 'priced') { add('core', { dataset: 'cb-pricing' }); add('core', { dataset: 'event-calendar' }); return plan; }
  if (kind === 'concept') { add('library', { query: String(q).slice(0, 120) }); return plan; }
  if (kind === 'track') { add('track_record', first ? { instrument: first } : {}); return plan; }
  if (!first) { if (kind === 'why-moved') { add('news', { hours: 24 }); add('core', { dataset: 'risk-state' }); } return plan; }
  if (kind === 'why-moved') { add('prices', { instrument: first, granularity: 'M15', count: 96 }); add('unusual', { instrument: first }); add('news', { hours: 24, query: word }); return plan; }
  if (kind === 'history') { add('unusual', { instrument: first }); add('history', { instrument: first }); return plan; }
  if (kind === 'compare') { for (const i of inst.slice(0, 2)) add('unusual', { instrument: i }); return plan; }
  if (kind === 'outlook') { add('prices', { instrument: first, granularity: 'D', count: 30 }); add('unusual', { instrument: first }); add('track_record', { instrument: first }); return plan; }
  add('prices', { instrument: first, granularity: 'D', count: 30 }); add('unusual', { instrument: first });
  return plan;
}

/** An OANDA name as the book and core bias-call spell the market ("XAU_USD" -> "GOLD", "EUR_USD" -> "EURUSD"). */
const BOOK_KEY = { XAU_USD: 'GOLD', XAG_USD: 'SILVER', WTICO_USD: 'WTI', BCO_USD: 'BRENT', NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000', DE30_EUR: 'DE30', UK100_GBP: 'UK100', XCU_USD: 'COPPER', XPT_USD: 'PLATINUM', XPD_USD: 'PALLADIUM', NATGAS_USD: 'NATGAS', BTC_USD: 'BTCUSD' };
export const bookKey = oanda => BOOK_KEY[oanda] ?? String(oanda ?? '').replace('_', '');

/** Round budgets per mode: voice is short (the owner may be driving), deep gathers more and writes once with the deeper model. */
export const MODES = {
  screen: { maxSteps: MAX_STEPS - 1, budgetMs: 75_000 },
  voice: { maxSteps: 2, budgetMs: 35_000 },
  deep: { maxSteps: 7, budgetMs: 240_000 },
};

/** "deep: ...", "think hard about ...", "go deep on ..." -> deep mode, with the cue removed. */
export function deepCue(q) {
  const s = String(q ?? '').trim(), m = s.match(/^(?:deep(?:\s+mode)?\s*[:,-]\s*|(?:please\s+)?(?:think (?:hard|harder|deeply|carefully)|go deep|dig deep|deep dive)(?:\s+(?:on|about|into))?\s*[:,-]?\s*)/i);
  return m && s.length > m[0].length + 2 ? { deep: true, q: s.slice(m[0].length).trim() } : { deep: false, q: s };
}

/**
 * Run the loop. `callModel({ system, prompt, maxTokens, json })` -> { text, model }; `tools[name](args)` -> Promise<any> (any value; errors are
 * reported back to the model as the result). Returns { ok, answer, sources, steps: [{ tool, args, ok, ms }], model, rounds, kind, timing } or
 * { ok: false, error, steps }.
 *   prefetch  run prefetchPlan's lookups before the first call (server: on; tests: off unless asked)
 *   budgetMs  wall-clock budget: past 60% of it the next round must answer, and the check round is skipped when there is no time left
 *   deep      gather with callModel, then ONE write with callDeep (the deeper model: DeepSeek's reasoner) over everything gathered
 */
export async function runAskAgent({ q, base, callModel, tools, today = '', maxSteps = MAX_STEPS, cacheMark = '', now = () => 0, who = 'helix', engines = null, mode = 'screen', clock = '', memory = '', check = true,
  prefetch = false, budgetMs = Infinity, deep = false, callDeep = null }) {
  const names = Object.keys(tools ?? {}).filter(t => TOOLS[t]);
  const system = buildSystem({ tools: names, today, maxSteps, who, engines, mode, clock, deep });
  const kind = questionKind(q);
  const lead = `QUESTION: ${q}\nKIND OF QUESTION: ${kind.kind}. Checks before answering: ${kind.checks}\n\nBASE CONTEXT\n${base}\n\n${memory ? `RECENT CONVERSATION (oldest first)\n${memory}\n\n` : ''}`;
  let checked = null, first = null, styled = null;     // the check runs once: the flagged numbers / style, and the first answer as the fallback
  const obs = [];   // { tool, args, text }
  const steps = [];
  const seen = new Set();
  const t0 = now(), timing = { modelMs: 0, toolMs: 0, calls: 0, prefetched: 0 };
  let model = null;
  const transcript = () => {
    if (!obs.length) return 'No tool calls yet.';
    const parts = obs.map((o, i) => `#${i + 1} ${o.tool} ${JSON.stringify(o.args)}${o.pre ? ' (looked up before you were asked)' : ''}\n${o.text}`);
    let total = parts.reduce((n, p) => n + p.length, 0);
    for (let i = 0; i < parts.length - 2 && total > TRANSCRIPT_CHARS; i++) { const short = clip(parts[i], 800); total -= parts[i].length - short.length; parts[i] = short; }
    return `TOOL RESULTS SO FAR\n${parts.join('\n\n')}`;
  };
  const ask = async (fn, a) => { const s = now(); try { return await fn(a); } finally { timing.modelMs += now() - s; timing.calls++; } };
  const runCalls = async (calls, pre = false) => {
    const ts = now();
    const results = await Promise.all(calls.map(async c => {
      const tool = String(c?.tool ?? ''), args = c?.args && typeof c.args === 'object' ? c.args : {};
      const key = `${tool}:${JSON.stringify(args)}`, s = now();
      if (!names.includes(tool)) return { tool, args, ok: false, text: `unknown tool "${tool}". Tools: ${names.join(', ')}`, ms: 0, meta: { error: 'unknown tool' } };
      if (seen.has(key)) return { tool, args, ok: false, text: 'already called with these args: use the result above', ms: 0, meta: { error: 'already called with these args' } };
      seen.add(key);
      // each lookup's own as-of and stale flag are kept (lookupMeta), and a result that says { ok: false, error } counts as a failed lookup: the
      // "Data used" line is written from these, not from what the model says it used
      try { const v = await tools[tool](args), meta = lookupMeta(v); return { tool, args, ok: !meta.error, text: asText(v), ms: now() - s, meta }; }
      catch (e) { const error = clip(e?.message ?? e, 300); return { tool, args, ok: false, text: `error: ${error}`, ms: now() - s, meta: { error } }; }
    }));
    timing.toolMs += now() - ts;
    for (const x of results) {
      obs.push({ tool: x.tool, args: x.args, text: x.text, pre, real: !!x.meta });
      steps.push({ tool: x.tool, args: x.args, ok: x.ok, ms: x.ms, ...(pre ? { pre: true } : {}), ...(x.meta?.asOf ? { asOf: x.meta.asOf } : {}), ...(x.meta?.stale ? { stale: true, staleWhy: x.meta.staleWhy ?? null } : {}), ...(x.meta?.error ? { error: x.meta.error } : {}) });
    }
  };
  if (prefetch && maxSteps > 0) { const plan = prefetchPlan(q, kind.kind, names).slice(0, MAX_CALLS_PER_STEP + 1); if (plan.length) { await runCalls(plan, true); timing.prefetched = plan.length; } }
  // THE EVIDENCE A NUMBER MAY REST ON: the question, the base context and what the tools returned. NOT the memory of earlier answers (a number looked up an
  // hour ago is not a number looked up now) and not the check's own note (which names the flagged numbers, so it used to make them pass on the retry).
  const evidence = () => `${q}\n${base}\n${obs.filter(o => o.real).map(o => o.text).join('\n')}`;
  // DATA USED, by code: every real lookup with its as-of and stale flag; a warning for each that failed or came back stale; the unsupported numbers named
  const closing = out => {
    const du = dataUsed(steps.filter(s => s.error !== 'already called with these args' && s.error !== 'unknown tool').map(s => ({ label: stepLabel({ ...s, ok: true }), ok: s.ok, asOf: s.asOf ?? null, stale: !!s.stale, staleWhy: s.staleWhy ?? null, error: s.error ?? null })));
    const still = out.check?.still ?? [], note = readerNote(still);
    const tail = [...du.warnings, ...(note ? [note] : []), du.line].join('\n');
    return { ...out, body: out.answer, answer: `${out.answer}\n\n${tail}`, dataUsed: du.line, warnings: [...du.warnings, ...(note ? [note] : [])] };
  };
  const late = () => now() - t0 > budgetMs * 0.6;
  const done = (out, extra = {}) => ({ ...closing(out), ...extra, timing: { ...timing, totalMs: now() - t0 } });
  /** A reply with an answer -> the finished answer, or null to go round again (the check). */
  const finish = (j, round) => {
    const text = tidyAnswer(answerFromParts(j.answer));
    if (!text) return null;
    const spoken = typeof j.spoken === 'string' && j.spoken.trim() ? tidyAnswer(j.spoken).slice(0, 600) : null;
    const out = { ok: true, answer: text.slice(0, 5000), spoken, sources: sourceList(j.sources), steps, model, rounds: round, kind: kind.kind, ...(deep ? { deep: true, ...(deepError ? { deepError } : {}) } : {}) };
    if (!check) return { out };
    const bad = unsupportedNumbers(`${out.answer}\n${spoken ?? ''}`, evidence());
    const st = styleIssues(out.answer, { mode, spoken: spoken ?? '' });
    const serious = st.filter(i => i.serious);
    if (st.length) out.style = st.map(i => i.code);
    // THE CHECK (once): numbers no tool returned, and advice wording, go back to the model to fix; skipped when the time budget is spent
    if (!checked && !styled && (bad.length || serious.length) && !(now() - t0 > budgetMs * 0.85)) {
      checked = bad.length ? bad : null; styled = serious.length ? serious : null; first = out;
      obs.push({ tool: 'check', args: {}, text: [bad.length ? checkNote(bad) : '', serious.length ? styleNote(serious) : ''].filter(Boolean).join('\n') });
      return { again: true };
    }
    return { out: { ...out, check: { flagged: checked ?? [], fixed: !!checked, still: bad } } };
  };
  const fallback = round => ({ ...first, rounds: round, check: { flagged: checked ?? [], fixed: false, still: checked ?? [] } });
  let limit = maxSteps + 1, gathered = false, deepTries = 0, deepError = null;
  for (let round = 1; round <= limit; round++) {
    const last = round > maxSteps || late();
    // DEEP: once the gathering is done (the model says ready, answers, or runs out of rounds), the deeper model writes the answer once
    const writeDeep = deep && callDeep && !first && deepTries < 2 && (gathered || last);
    const answerNow = last || (deep && gathered);
    const tail = `${transcript()}\n\n${writeDeep ? DEEP_WRITE : answerNow ? 'No more tool calls: reply now with { "answer", "spoken", "sources" } from what you have.' : `Round ${round} of ${maxSteps}. Reply with calls or the answer.`}`;
    let r;
    if (writeDeep) deepTries++;
    try { r = await ask(writeDeep ? callDeep : callModel, { system, prompt: `${lead}${cacheMark}${tail}`, maxTokens: writeDeep ? 6000 : 3000, json: !writeDeep }); }
    catch (e) { if (!writeDeep) throw e; deepError = clip(e?.message ?? e, 200); deepTries = 2; if (round >= limit) limit = round + 1; continue; }   // the deeper model failed: the quick one writes
    model = r?.model ?? model;
    const j = parseReply(r?.text);
    if (writeDeep && !(j && j.answer != null)) { if (round >= limit) limit = round + 1; if (deepTries < 2) obs.push({ tool: 'format', args: {}, text: 'Your reply was not valid JSON with "answer". Reply with JSON only.' }); continue; }
    if (deep && callDeep && !first && !writeDeep && deepTries < 2 && j && (j.ready === true || j.answer != null)) { gathered = true; if (round >= limit) limit = round + 1; continue; }
    if (j && j.answer != null) {
      const f = finish(j, round);
      if (f?.out) return done(f.out);
      if (f?.again) { if (round >= limit) limit = round + 1; continue; }
    }
    const calls = normaliseCalls(j).slice(0, MAX_CALLS_PER_STEP);
    if (first && (round >= limit || !calls.length)) return done(fallback(round));
    if (last || !calls.length) {
      if (last || (deep && gathered)) { if (first) return done(fallback(round)); return { ok: false, error: 'the model did not return an answer', steps, model, rounds: round, timing: { ...timing, totalMs: now() - t0 } }; }
      obs.push({ tool: 'format', args: {}, text: 'Your reply was not valid JSON with "calls" or "answer". Reply with JSON only.' });
      continue;
    }
    await runCalls(calls);
  }
  if (first) return done(fallback(limit));
  return { ok: false, error: 'the model did not return an answer', steps, model, rounds: limit, timing: { ...timing, totalMs: now() - t0 } };
}

/** A lookup's own as-of, stale flag and error, read from what the tool returned (a core view, a bar summary, a study): { asOf, stale, staleWhy, error }. */
export function lookupMeta(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { asOf: null, stale: false, staleWhy: null, error: null };
  const asOf = v.asOf ?? v.to ?? v.at ?? v.builtAt ?? v.date ?? (Number.isFinite(v.ageMin) ? `${v.ageMin} min ago` : null);
  return { asOf: asOf == null ? null : String(asOf), stale: v.stale === true, staleWhy: v.staleWhy ?? null, error: v.ok === false && v.error ? String(v.error).slice(0, 300) : null };
}

/** The deep write's instruction (the deeper model sees everything gathered and writes once). */
export const DEEP_WRITE = `DEEP ANSWER: the looking up is done. Now think it through before you write: lay out the chain of cause and effect, then argue the strongest case
AGAINST that reading from the same results, and keep whichever the data supports better (name the other as the weak link). Check every number
against the results above. Then choose: the finding that settles it and the two or three that matter most; drop the rest. Then reply with JSON only: { "answer", "spoken", "sources" } in the shape above. Same length limits as ever: deep
means better reasoned, not longer, and still said like a person.`;

/** A step as one short label for the page ("prices EURUSD D", "core cb-pricing"). */
export function stepLabel(s) {
  const a = s?.args ?? {};
  const bits = [a.dataset, a.key, a.path, a.instrument, a.condition, a.granularity, a.analyst, a.query && `"${String(a.query).slice(0, 40)}"`, a.hours && `${a.hours}h`].filter(Boolean);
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
