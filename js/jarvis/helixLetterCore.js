// js/jarvis/helixLetterCore.js: THE HELIX LETTER (owner 2026-12-10: "like the podcast, a web based newsletter ... paper based ... break down of markets, show more data
// than the video, more detailed"). A written edition of each morning and evening programme, built by the broadcast itself at air time from the SAME inputs and the
// SAME fact-checked scene texts the video speaks (one true analysis), plus the data the video only skims: every market, the whole calendar, the prediction-market
// odds and today's option expiries. Pure; tested in js/jarvis/helixLetterCore.test.mjs.
//
// PUBLIC-SAFE (memory: no long/short in published media; Helix public-safe only): the desk's private segments are never in the published plan, the desk's per-market
// calls (row.call / row.ev) are never copied, and any sentence carrying a trade word is dropped by the guard below. Description and education, not advice.

export const LETTER_VERSION = 1;
export const MAX_BYTES = 400_000;
const TRADE_WORDS = /\b(go long|go short|get long|get short|we are (?:long|short)|the desk is (?:long|short)|desk (?:leans|call)|bullish|bearish|buy the|sell the|take profit|stop loss|trade idea|entry at)\b/i;      // trade instructions and desk calls only: 'dealers sell rallies' is a mechanism and stays
const fin = Number.isFinite;
const r = (v, d = 2) => (fin(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
const sentences = t => String(t ?? '').split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/).map(s => s.trim()).filter(Boolean);

/** A text with every sentence that carries a trade word removed (the published rule). */
export function publicText(t) {
  return sentences(t).filter(s => !TRADE_WORDS.test(s)).join(' ');
}

/** The markets table: every row the broadcast had, as move today (% of the open), size against its usual day and the day's range against usual. Never the desk's call. */
export function marketRows(rows, label = k => k) {
  return (Array.isArray(rows) ? rows : []).filter(x => x && x.key && fin(x.oc)).map(x => ({
    key: x.key, name: label(x.key), oc: r(x.oc, 3), usual: r(x.noise, 3), x: r(x.ratio, 2), hi: r(x.hi, 2), lo: r(x.lo, 2), tone: x.tone ?? null,
  })).sort((a, b) => Math.abs(b.x ?? 0) - Math.abs(a.x ?? 0));
}

/**
 * The plan (planBroadcast's items) as the paper's sections: the opener and headline as the standfirst, the lead stories, then one section per programme chapter with every
 * scene's title, text and key figure. The sign-off is left out.
 */
export function sectionsFromPlan(items) {
  const out = { standfirst: [], lead: [], sections: [] };
  let cur = null;
  for (const it of Array.isArray(items) ? items : []) {
    const text = publicText(it?.text);
    if (it?.kind === 'open' || it?.kind === 'headline') { if (text) out.standfirst.push(text); continue; }
    if (it?.kind === 'lead') { if (text) out.lead.push(text); continue; }
    if (it?.kind === 'bumper') { cur = { id: it.seg?.id ?? it.id ?? null, name: it.seg?.name ?? it.title ?? '', items: [] }; out.sections.push(cur); continue; }
    if (it?.kind === 'close') continue;
    if (!text) continue;
    if (!cur) { cur = { id: 'more', name: 'More', items: [] }; out.sections.push(cur); }
    const fig = it.figure && it.figure.value != null ? { value: String(it.figure.value).slice(0, 24), label: String(it.figure.label ?? '').slice(0, 80) } : null;
    cur.items.push({ id: it.scene?.id ?? it.id ?? null, title: String(it.title ?? '').slice(0, 80), view: it.view ?? null, text, figure: fig });
  }
  out.sections = out.sections.filter(s => s.items.length);
  return out;
}

/** The calendar block: every event of the day with its time, country, consensus, previous and actual where out. */
export function calendarRows(events) {
  return (Array.isArray(events) ? events : []).slice(0, 40).map(e => ({
    time: e?.time ?? null, country: e?.country ?? e?.ccy ?? null, event: String(e?.event ?? e?.title ?? '').slice(0, 80), impact: e?.impact ?? null,
    forecast: e?.forecast ?? e?.estimate ?? null, previous: e?.previous ?? null, actual: e?.actual ?? null,
  })).filter(e => e.event);
}

/** The odds block (from /api/event-odds): one row per liquid release of the day, the spoken line and the bars' numbers. */
export function oddsRows(j, date, dateOf) {
  return (j?.events ?? []).filter(e => e?.odds?.liquid && dateOf(e.ms) === date).map(e => ({
    country: e.country, event: e.event, ms: e.ms, phase: e.phase, kind: e.odds.kind, middle: e.odds.middle ?? null, range80: e.odds.range80 ?? null,
    consensus: e.odds.consensus ?? null, actual: e.odds.actual ?? null, tail: e.odds.tail ?? null, favourite: e.odds.favourite ?? null,
    buckets: (e.odds.buckets ?? []).slice(0, 14).map(b => ({ lo: b.lo ?? null, hi: b.hi ?? null, value: b.value ?? null, key: b.key ?? null, p: r(b.p, 3) })),
    say: e.say?.post ?? e.say?.pre ?? null,
  }));
}

/** The expiries block (from /api/fx-expiries): today's near-spot list, the line and the full ladders of the pairs named. */
export function expiryBlock(j) {
  if (!j?.ok || !j.today) return null;
  const day = (j.days ?? []).find(d => d.date === j.today.date);
  const pairs = [...new Set((j.today.list ?? []).map(x => x.pair))];
  return { date: j.today.date, list: j.today.list ?? [], say: j.today.say ?? null, note: j.note ?? null, cut: j.cut ?? null,
    ladders: Object.fromEntries(pairs.map(p => [p, { spot: j.spot?.[p] ?? null, strikes: (day?.pairs?.[p]?.strikes ?? []).slice(0, 30) }])) };
}

/** The whole edition. part: 'morning' | 'evening'. extras: { odds, expiries } raw replies (optional). */
export function buildEdition({ inp, items, part, date, now = Date.now(), label = k => k, dateOf = () => null, extras = {} }) {
  const s = sectionsFromPlan(items);
  const e = {
    v: LETTER_VERSION, id: `${date}-${part}`, date, part, builtAt: new Date(now).toISOString(),
    title: part === 'evening' ? 'THE HELIX LETTER · EVENING EDITION' : 'THE HELIX LETTER · MORNING EDITION',
    standfirst: s.standfirst, lead: s.lead, sections: s.sections,
    markets: marketRows(inp?.rows, label), board: inp?.board ? { up: inp.board.up ?? null, dn: inp.board.dn ?? null, quiet: inp.board.quiet ?? null, n: inp.board.n ?? null } : null,
    calendar: calendarRows(inp?.events), odds: extras.odds ? oddsRows(extras.odds, date, dateOf) : [], expiries: part === 'morning' ? expiryBlock(extras.expiries) : null,
    story: inp?.story?.thesis ? { headline: publicText(inp.story.thesis.headline ?? ''), say: publicText(inp.story.thesis.say ?? ''), against: publicText(inp.story.against ?? ''), question: publicText(inp.story.question ?? ''),
      stories: (inp.story.stories ?? []).slice(0, 3).map(x => ({ title: publicText(x?.title ?? ''), text: publicText(x?.say ?? ''), figure: x?.figure || null, figLabel: x?.figLabel || null })).filter(x => x.title && x.text) } : null,
    note: 'Description and education, not advice. Built from the same data and words as the Helix programme of the same time.',
  };
  return e;
}

/** Server-side check of a posted edition: shape, size and the published rule (no desk call field anywhere). */
export function validEdition(e) {
  if (!e || typeof e !== 'object') return { ok: false, error: 'no edition' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date ?? ''))) return { ok: false, error: 'date must be YYYY-MM-DD' };
  if (!['morning', 'evening'].includes(e.part)) return { ok: false, error: 'part must be morning or evening' };
  const raw = JSON.stringify(e); if (raw.length > MAX_BYTES) return { ok: false, error: `edition too large (${Math.round(raw.length / 1000)} KB)` };
  if (/"(call|ev|desk(?:Call|View|Bias))"\s*:/.test(raw)) return { ok: false, error: 'a desk call field is in the edition; the letter is public' };
  if (!Array.isArray(e.sections) || !e.sections.length) return { ok: false, error: 'no sections' };
  return { ok: true, id: `${e.date}-${e.part}` };
}

/** The index entry kept for the list of editions. */
export const indexEntry = e => ({ id: `${e.date}-${e.part}`, date: e.date, part: e.part, title: e.title, headline: (e.standfirst?.[1] ?? e.standfirst?.[0] ?? '').slice(0, 220), builtAt: e.builtAt, sections: e.sections.length, markets: e.markets?.length ?? 0 });
