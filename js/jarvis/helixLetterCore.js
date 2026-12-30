// js/jarvis/helixLetterCore.js: THE HELIX LETTER (owner 2026-12-10: "like the podcast, a web based newsletter ... paper based ... break down of markets, show more data
// than the video, more detailed"). A written edition of each morning and evening programme, built by the broadcast itself at air time from the SAME inputs and the
// SAME fact-checked scene texts the video speaks (one true analysis), plus the data the video only skims: every market, the whole calendar, the prediction-market
// odds and today's option expiries. Pure; tested in js/jarvis/helixLetterCore.test.mjs.
//
// PUBLIC-SAFE (memory: no long/short in published media; Helix public-safe only): the desk's private segments are never in the published plan, the desk's per-market
// calls (row.call / row.ev) are never copied, and any sentence carrying a trade word is dropped by the guard below. Description and education, not advice.
import { printClean } from './helixEditorCore.js';
import { plainNicknames } from '../terminal/jarvisNames.js';
import { storyFor } from './helixStories.js';
import { chainMap } from './chainMap.js';
import { leadOf, unusualRows } from './helixLetterLead.js';
import { levelsBlock, positioningBlock, optionsBlock, chartsBlock } from './helixLetterData.js';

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
    const text = plainNicknames(printClean(publicText(it?.text)).trim());   // the spoken quirks made readable; trader nicknames as plain names (W T I -> WTI, '2 percent' -> '2%', the spoken chapter lead-ins dropped)
    if (it?.kind === 'open' || it?.kind === 'headline') { if (text) out.standfirst.push(text); continue; }
    if (it?.kind === 'lead') { if (text) out.lead.push(text); continue; }
    if (it?.kind === 'bumper') { cur = { id: it.seg?.id ?? it.id ?? null, name: it.seg?.name ?? it.title ?? '', items: [] }; out.sections.push(cur); continue; }
    if (it?.kind === 'close') continue;
    if (!text) continue;
    if (!cur) { cur = { id: 'more', name: 'More', items: [] }; out.sections.push(cur); }
    const fig = it.figure && it.figure.value != null ? { value: String(it.figure.value).slice(0, 24), label: plainNicknames(String(it.figure.label ?? '')).slice(0, 80) } : null;
    const title = plainNicknames(String(it.title ?? '')).slice(0, 80), said = text.replace(new RegExp(`^${cur.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.\\s+`, 'i'), '');      // a chapter that opens by saying its own name ('Day by day. ...') prints without it
    cur.items.push({ id: it.scene?.id ?? it.id ?? null, title, view: it.view ?? null, text: said, figure: fig });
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

/** One London day's releases from the /api/events feed ([{ ms, country, event, impact, estimate, prev, actual }] or { events }), high and medium impact, in time order, as calendar
 *  rows. The evening needs two of these: tomorrow for its diary, and today with the numbers that printed (until 2026-12-23 its "Tomorrow's Diary" listed TODAY's releases). */
export function dayReleases(feed, date, dateOf) {
  const hm = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
  return calendarRows((Array.isArray(feed) ? feed : feed?.events ?? []).filter(x => fin(+x?.ms) && /high|medium/i.test(x.impact ?? '') && dateOf(+x.ms) === date).sort((a, b) => a.ms - b.ms).map(x => ({ ...x, time: hm(+x.ms), impact: String(x.impact).toLowerCase(), previous: x.previous ?? x.prev })));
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

/** The previous weekday of a YYYY-MM-DD date, and the next (the scorecard looks back one trading day; the evening's odds and expiries look forward one). */
export function weekdayStep(date, step) {
  const d = new Date(`${date}T12:00:00Z`); if (!fin(d.getTime())) return null;
  do d.setUTCDate(d.getUTCDate() + step); while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

/** The expiries block (from /api/fx-expiries, or /api/fx-expiries?date= for the evening's look at tomorrow): the day's near-spot list, the line and the full ladders of the pairs named. */
export function expiryBlock(j) {
  if (!j?.ok || !j.today) return null;
  const day = (j.days ?? []).find(d => d.date === j.today.date);
  const pairs = [...new Set((j.today.list ?? []).map(x => x.pair))];
  return { date: j.today.date, list: j.today.list ?? [], say: j.today.say ?? null, note: j.note ?? null, cut: j.cut ?? null,
    ladders: Object.fromEntries(pairs.map(p => [p, { spot: j.spot?.[p] ?? null, strikes: (day?.pairs?.[p]?.strikes ?? []).slice(0, 30) }])) };
}

/** THE RATES PAGE (from /api/g10-rates): each G10 currency's 2y and 10y yield, their 20-day change in bp, the 10y-2y curve, and the 2y gap to the US 2y with its 30-day spark.
 *  facts (2026-12-23): the 2-year, its 20-session change and the gap are the core rates-read's, as are the US 10-year and the US slope. The other countries' daily 10-year and the
 *  sparks stay with this route: the core holds those 10-years monthly only. */
export function ratesBlock(j, facts = null) {
  if (!j?.ok || !Array.isArray(j.rows)) return null;
  const rows = j.rows.filter(x => x && !x.missing && fin(x.short?.value)).map(x => ({
    ccy: x.ccy, y2: r(x.short.value, 3), y10: fin(x.long?.value) ? r(x.long.value, 3) : null, c2: r(x.short.chg20bp, 1), c10: fin(x.long?.chg20bp) ? r(x.long.chg20bp, 1) : null,
    curve: fin(x.long?.value) ? r((x.long.value - x.short.value) * 100, 0) : null, gap2: fin(x.gapShort?.bp) ? r(x.gapShort.bp, 1) : null, gapChg: fin(x.gapShort?.chg20bp) ? r(x.gapShort.chg20bp, 1) : null,
    spark: Array.isArray(x.gapShort?.spark) ? x.gapShort.spark.slice(-30).map(v => r(v, 1)) : [], date: x.short.date ?? null, stale: !!(x.short.stale || x.long?.stale),
  }));
  const F = facts?.rates; for (const x of F ? rows : []) {
    const c = F.ccys?.[x.ccy], u = x.ccy === 'USD' ? F.us : null;
    if (c?.y2 != null) { x.y2 = r(c.y2, 3); x.date = c.y2Date ?? x.date; if (fin(c.y2C20)) x.c2 = r(c.y2C20, 1); x.core = true; }
    if (c?.gap != null) { x.gap2 = r(c.gap, 1); x.gapDate = c.gapDate ?? null; if (fin(c.gapC20)) x.gapChg = r(c.gapC20, 1); }
    if (fin(u?.y10)) { x.y10 = r(u.y10, 3); if (fin(u.y10C20)) x.c10 = r(u.y10C20, 1); }
    x.curve = u && fin(u.slope) ? r(u.slope, 0) : fin(x.y10) ? r((x.y10 - x.y2) * 100, 0) : null;
  }
  return rows.length ? { asOf: j.asOf ?? null, rows } : null;
}

/** THE STRESS PAGE (from /api/helix/stress): MOVE (bond volatility) and the dollar index, last value, day change, the day's range against its usual, and an intraday spark (at most 60 points). */
export function stressBlock(j) {
  const out = Object.entries(j?.series ?? {}).filter(([, v]) => v?.ok && fin(v.last)).map(([id, v]) => {
    const c = Array.isArray(v.c) ? v.c.filter(fin) : [], step = Math.max(1, Math.ceil(c.length / 60));
    return { id, last: r(v.last, 2), chgPct: r(v.chgPct, 2), rangeVsMedian: r(v.rangeVsMedian, 2), date: v.date ?? null, spark: c.filter((_, i) => i % step === 0 || i === c.length - 1).map(x => r(x, 3)) };
  });
  return out.length ? out : null;
}

/** THE PLUMBING PAGE (from /api/funding-board): the US money-market gauges, value, change and over how many days, where the value sits in its year (pct250), and the spark. */
// the gauges in a reader's words; the page explains each under its name
const GAUGE_NAME = { sofr_p99_iorb: 'The dearest overnight loans, against the rate the Fed pays', sofr_iorb: 'Typical overnight loans, against the rate the Fed pays', sofr_tgcr: 'The gap between two overnight loan rates' };
export function plumbingBlock(j, fr = null) {
  const read = plumbingReadBlock(fr);
  const out = (j?.items ?? []).filter(x => x && fin(x.value)).map(x => ({
    id: x.id, label: String(GAUGE_NAME[x.id] ?? x.label ?? x.id).slice(0, 90), unit: x.unit ?? '', value: r(x.value, 1), chg: fin(x.chg) ? r(x.chg, 1) : fin(x.chg5) ? r(x.chg5, 1) : null, over: fin(x.chgOver) ? x.chgOver : fin(x.chg5) ? 5 : null,
    pct: fin(x.pct250) ? Math.round(x.pct250) : null, spark: Array.isArray(x.spark) ? x.spark.slice(-30).map(v => r(v, 1)) : [], date: x.date ?? null, stale: !!x.stale,
  }));
  return out.length || read ? { asOf: j?.asOf ?? null, items: out, read } : null;
}

/**
 * THE PLUMBING READ (owner 2026-12-18, "a number never travels alone"): the five steps from /api/funding-read `plumbing` (js/fundingRead.js buildPlumbingRead), printed above
 * the gauges so a stock number (reverse repo near zero) never sits on the page without the flow beside it (the Fed adding, the cash getting through). Selects only; no number is made here.
 */
export function plumbingReadBlock(fr) {
  const pl = fr?.ok === false ? null : fr?.plumbing;
  const steps = (pl?.steps ?? []).filter(x => x && x.id && x.state).map(x => ({ id: x.id, n: x.n ?? null, question: String(x.question ?? '').slice(0, 120), state: String(x.state).slice(0, 40),
    prev: x.prev ? String(x.prev).slice(0, 40) : null, changed: !!x.changed, text: String(x.text ?? '').slice(0, 400), teach: String(x.teach ?? '').slice(0, 400), asOf: x.asOf ?? null }));
  return steps.length ? { asOf: pl.asOf ?? null, comparedWith: pl.comparedWith ?? null, line: pl.line ? String(pl.line).slice(0, 400) : null, evidence: pl.evidence ? String(pl.evidence).slice(0, 600) : null, steps } : null;
}

/**
 * THE RANGE BOOK (from /api/vol-terrain: each market's completed daily high-low range, % of price, New York-close days). For each market the last completed day against the
 * 60 days before it: its rank (0 = the narrowest of them, 100 = the widest), its size against their median, how many days in a row it has been above (or below) that median,
 * and the last 20 days. Only completed days; the median and rank use the earlier days only.
 */
export function rangesBlock(j, label = k => k) {
  const rows = [];
  for (const [key, pts] of Object.entries(j?.markets ?? {})) {
    const s = (Array.isArray(pts) ? pts : []).filter(p => Array.isArray(p) && fin(p[1]) && p[1] > 0); if (s.length < 30) continue;
    const last = s.at(-1), prior = s.slice(-61, -1).map(p => p[1]), sorted = prior.slice().sort((a, b) => a - b), n = sorted.length;
    const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2, below = sorted.filter(v => v < last[1]).length;
    let streak = 0; const side = last[1] >= med; for (let i = s.length - 1; i >= 0 && (s[i][1] >= med) === side; i--) streak++;
    rows.push({ key, name: label(key), date: last[0], range: r(last[1], 3), median: r(med, 3), x: r(last[1] / med, 2), rank: Math.round(100 * below / n), n, streak: side ? streak : -streak,
      record: last[1] > sorted[n - 1] ? 'widest' : last[1] < sorted[0] ? 'narrowest' : null, spark: s.slice(-20).map(p => r(p[1], 3)) });
  }
  rows.sort((a, b) => b.x - a.x);
  return rows.length ? { date: rows[0].date, rows } : null;
}

/**
 * THE DESK AWARDS: superlatives with silly names and plain rules, every one a measured fact of the edition (no view on what comes next). markets = marketRows, ranges = rangesBlock.
 * Each: { id, award, who, fact, rule }.
 */
const PEGGED = new Set(['EURDKK', 'USDHKD', 'USDSAR', 'USDAED']);      // held to a band by a central bank: they would win 'Asleep at the Desk' every day

export function awardsOf(markets, ranges, rates) {
  const md = (markets ?? []).filter(m => fin(m.x)), out = [];
  const pct = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
  if (md.length >= 3) {
    const top = md[0], nap = md.filter(m => !PEGGED.has(m.key)).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0], peg = md.find(m => PEGGED.has(m.key));
    out.push({ id: 'main', award: 'Main Character', who: top.name, fact: `${pct(top.oc)}, ${Math.abs(top.x).toFixed(1)}× its usual day`, rule: 'The biggest move against its own usual day.' });
    out.push({ id: 'nap', award: 'Asleep at the Desk', who: nap.name, fact: `${pct(nap.oc)}, ${Math.abs(nap.x).toFixed(2)}× its usual day`, rule: `The smallest move against its own usual day.${peg ? ` ${peg.name} is pegged, so it is not allowed to enter.` : ''}` });
    const trip = md.filter(m => fin(m.hi) && fin(m.lo) && m.hi < 3 && m.lo > -3).map(m => ({ m, gone: m.hi - m.lo - Math.abs(m.x) })).sort((a, b) => b.gone - a.gone)[0];
    if (trip && trip.gone >= 1) out.push({ id: 'trip', award: 'The Round Trip', who: trip.m.name, fact: `travelled ${(trip.m.hi - trip.m.lo).toFixed(1)} usual moves from its low to its high, and sits ${Math.abs(trip.m.x).toFixed(1)} from the open`, rule: 'The most ground covered for the least to show for it (high minus low, less the net move, in usual moves).' });
    const oneway = md.filter(m => Math.abs(m.x) >= 1 && fin(m.hi) && fin(m.lo)).map(m => ({ m, back: m.x > 0 ? -m.lo : m.hi })).sort((a, b) => a.back - b.back || Math.abs(b.m.x) - Math.abs(a.m.x))[0];
    if (oneway && oneway.back <= 0.25) out.push({ id: 'oneway', award: 'One-Way Street', who: oneway.m.name, fact: oneway.back <= 0 ? `${pct(oneway.m.oc)}, and not once on the other side of the open` : `${pct(oneway.m.oc)}, and never more than ${oneway.back.toFixed(2)} usual moves the other side of the open`, rule: 'At least a usual day\'s move, with the least time spent on the wrong side of the open.' });
  }
  const rr = ranges?.rows ?? [];
  if (rr.length >= 3) {
    const wide = rr.slice().sort((a, b) => b.rank - a.rank || b.x - a.x)[0], calm = rr.slice().sort((a, b) => a.rank - b.rank || a.x - b.x)[0], run = rr.slice().sort((a, b) => Math.abs(b.streak) - Math.abs(a.streak))[0];
    out.push({ id: 'wide', award: wide.record ? 'Record Breaker' : 'Widest Day', who: wide.name, fact: `a ${wide.range.toFixed(2)}% range, ${wide.x.toFixed(1)}× its median${wide.record ? `, wider than any of the ${wide.n} days before it` : `, wider than ${wide.rank}% of the ${wide.n} days before it`}`, rule: 'The last full day\'s high-low range, ranked against the 60 days before it.' });
    out.push({ id: 'calm', award: 'Flat as a Pancake', who: calm.name, fact: `a ${calm.range.toFixed(2)}% range${calm.record ? `, narrower than any of the ${calm.n} days before it` : `, narrower than ${100 - calm.rank}% of the ${calm.n} days before it`}`, rule: 'The narrowest last full day, by the same ranking.' });
    if (Math.abs(run.streak) >= 3) out.push({ id: 'streak', award: run.streak > 0 ? 'Still Wired' : 'Still Snoozing', who: run.name, fact: `${Math.abs(run.streak)} days in a row ${run.streak > 0 ? 'wider' : 'narrower'} than its 60-day median`, rule: 'The longest run of days on one side of the market\'s own median range.' });
  }
  const yr = (rates?.rows ?? []).filter(x => fin(x.c2)).sort((a, b) => Math.abs(b.c2) - Math.abs(a.c2))[0];
  if (yr && Math.abs(yr.c2) >= 5) out.push({ id: 'yield', award: 'Biggest Bond Mood Swing', who: `${yr.ccy} 2-year`, fact: `${yr.c2 > 0 ? 'up' : 'down'} ${Math.abs(yr.c2).toFixed(0)}bp in 20 sessions, to ${yr.y2.toFixed(2)}%`, rule: 'The largest 20-day change in a G10 2-year yield.' });
  return out;
}

/**
 * The whole edition. part: 'morning' | 'evening'. extras: { odds, expiries, rates, stress, funding, terrain } raw replies (optional); the evening caller asks /api/fx-expiries for the next weekday.
 * odds = the releases still ahead (morning: today; evening: the next weekday). scorecard = the releases already printed, priced against printed (morning: the previous
 * weekday; evening: today): the paper grades the prediction markets, never the desk.
 */
/**
 * THE WEEKLY EDITION (owner 2026-12-12: "why is weekly output that but daily output is the helix letter? fix it all"): the Saturday issue of the same Letter, built on the server
 * from the SAME week block the Week in Review video reads (js/helixRoutes.js weekBlock -> helixWeekCore buildWeek) and that video's own scene texts (items = planWeek('weekly',
 * block).items), so the paper and the programme are one analysis. ed = the Weekly Editor's fields (helixWeeklyEditorCore applyWeekly), already through its guards, or null.
 * sat = the Saturday the week is published (the video's date). markets = each market's week against its usual WEEK.
 */
export function buildWeeklyEdition({ blk, items, ed = null, sat, now = Date.now(), label = k => k, extras = {} }) {
  const s = sectionsFromPlan(items);
  const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const e = {
    v: LETTER_VERSION, id: `${sat}-weekly`, date: sat, part: 'weekly', builtAt: new Date(now).toISOString(), title: 'THE HELIX LETTER · THE WEEK',
    week: { from: blk?.from ?? null, to: blk?.to ?? null, label: blk?.label ?? null },
    standfirst: s.standfirst, lead: s.lead, sections: s.sections,
    markets: (blk?.moves ?? []).filter(m => fin(m.oc) && fin(m.moveX)).map(m => ({ key: m.key, name: label(m.key), oc: r(m.oc, 3), usual: r(m.usualOc, 3), x: r(sgn(m.oc) * m.moveX, 2), hi: r(m.hi, 2), lo: r(m.lo, 2), tone: null }))
      .sort((a, b) => Math.abs(b.x) - Math.abs(a.x)),
    board: blk?.breadth ? { up: blk.breadth.up ?? null, dn: blk.breadth.dn ?? null, quiet: blk.breadth.flat ?? null, n: blk.breadth.n ?? null } : null,
    calendar: [], odds: [], scorecard: [], expiries: null,
    // the day-by-day as the story's side cards (the Editor's lines where it wrote them, else each day's top market from the block)
    story: (() => {
      const days = ed?.days?.length ? ed.days.map(d => ({ title: d.day, text: d.text })) : (blk?.days ?? []).map(d => ({ title: d.label ?? d.date, text: `${label(d.key)} ${d.oc >= 0 ? 'rose' : 'fell'} ${Math.abs(d.oc).toFixed(2)}%, ${Math.abs(d.x).toFixed(1)} times its usual daily move.${d.headline ? ` ${publicText(printClean(d.headline))}` : ''}` }));
      return { headline: ed?.headline ?? null, say: null, against: null, question: null, stories: days.slice(0, 5).map(x => ({ title: String(x.title).slice(0, 40), text: publicText(String(x.text)).slice(0, 400), figure: null, figLabel: null })).filter(x => x.text) };
    })(),
    chain: (() => { const c = blk?.chain, last = c?.days?.at?.(-1); return last && fin(last.holding) ? { holding: last.holding, broken: fin(last.broken) ? last.broken : 0, quiet: null, links: [...(c.stillBroken ?? []), ...(c.broke ?? [])].map(x => publicText(String(x)).slice(0, 60)).filter(Boolean).slice(0, 12) } : null; })(),
    rates: null, stress: [], plumbing: null, ranges: null, awards: [], levels: null, options: null,
    note: 'Description and education, not advice. Built from the same week data and words as the Helix Week in Review programme.',
  };
  try { e.positioning = positioningBlock(extras.cot); } catch { e.positioning = null; }
  try { e.charts = chartsBlock(extras.charts, extras.facts ?? null); } catch { e.charts = null; }
  if (ed) e.editor = { headline: ed.headline, dek: ed.dek, story: ed.story ? { title: ed.story.title, text: ed.story.text, cards: [] } : undefined,
    three: (ed.layers ?? []).map(l => ({ title: l.title, text: [l.happened, l.reaction].filter(Boolean).join(' '), expected: l.expected || null, told: l.told || null, watch: null, level: null })),
    puzzle: ed.puzzle ?? null, people: ed.people ?? null, next: ed.next ?? null, signoff: ed.signoff ?? null, weekly: true };
  return e;
}
/**
 * THE WEEK AHEAD ISSUE (owner 2026-12-13: the Sunday video had no Letter; every video gets its issue, built for the video's purpose): the same week-ahead block
 * (js/jarvis/helixWeekCore.js buildWeekAhead, /api/helix/week-ahead) and the same scene texts (planWeek('weekahead')) the Sunday programme speaks, plus the whole
 * week's calendar the video only skims. Dated its Sunday, like the video. Never a direction: the week's releases, why each matters, what is priced, the base rates.
 */
export function buildWeekAheadEdition({ blk, items, sun, now = Date.now(), extras = {} }) {
  const s = sectionsFromPlan(items);
  const say = x => `${x.day ?? ''} at ${x.time ?? ''} UK time${x.cb ? ': a central-bank decision' : x.tier1 ? ': a tier-one US release' : ''}.`;
  const e = {
    v: LETTER_VERSION, id: `${sun}-weekahead`, date: sun, part: 'weekahead', builtAt: new Date(now).toISOString(), title: 'THE HELIX LETTER · THE WEEK AHEAD',
    week: { from: blk?.from ?? null, to: blk?.to ?? null, label: blk?.label ?? null },
    standfirst: s.standfirst, lead: s.lead, sections: s.sections, markets: [], board: null,
    calendar: (blk?.events ?? []).slice(0, 40).map(x => ({ time: `${String(x.day ?? '').slice(0, 3)} ${x.time ?? ''}`.trim(), country: x.ccy ?? null, event: String(x.event ?? '').slice(0, 80), impact: 'high',
      forecast: x.forecast ?? null, previous: x.previous ?? null, actual: null })).filter(x => x.event),
    odds: [], scorecard: [], expiries: null,
    story: { title: 'The week ahead in brief', headline: null, say: null, against: null, question: null,
      stories: (blk?.top ?? []).slice(0, 3).map(x => ({ title: `${x.ccy ?? ''} ${publicText(String(x.event ?? ''))}`.trim().slice(0, 60), text: publicText(say(x)).slice(0, 400), figure: x.time ?? null, figLabel: String(x.day ?? '').slice(0, 20) || null })).filter(x => x.title && x.text) },
    chain: null, rates: null, stress: [], plumbing: null, ranges: null, awards: [], levels: null, options: null,
    note: 'Description and education, not advice, never which way. Built from the same week data and words as the Helix Week Ahead programme.',
  };
  try { e.positioning = positioningBlock(extras.cot); } catch { e.positioning = null; }
  try { e.charts = chartsBlock(extras.charts, extras.facts ?? null); } catch { e.charts = null; }
  try { e.scenarios = scenariosBlock(blk?.scenarios); } catch { e.scenarios = null; }
  // the week's impact strip (2026-12-14): every release with a measured first half hour against an ordinary one (the release book), in time order
  e.impact = (blk?.scenarios?.strip ?? []).filter(x => fin(x.x30)).slice(0, 30).map(x => ({ when: `${String(x.day ?? '').slice(0, 3)} ${x.time ?? ''}`.trim(), ccy: x.ccy ?? null, event: publicText(String(x.event ?? '')).slice(0, 50), x30: r(x.x30, 2), stated: !!x.stated, cb: !!x.cb }));
  return e;
}
/**
 * THE RELEASE SPECIAL ISSUE (owner 2026-12-13): the special video's page in the Letter. snap: /api/helix/release-snapshot (js/jarvis/releaseSnapCore.js buildSnapshot,
 * the same cut the special speaks); sc: the release's scenario row (js/core/releaseScenarios.js dataScenario / cbScenario: its record, usual size, and the first half hour
 * after past beats and misses, with n and the caveat); video: the special's own upload. Description, never which way next. null without a key or a snapshot.
 */
export function buildSpecialEdition({ snap, sc = null, caveat = null, releaseKey, video = null, now = Date.now(), title = null }) {
  const id = specialId(releaseKey); if (!id || !snap) return null;
  const date = id.slice(0, 10), clean = t => plainNicknames(printClean(publicText(String(t ?? ''))).trim());
  const name = SPECIAL_NAME[snap.ccy] ?? snap.ccy, lead = (snap.prints ?? [])[0] ?? null;
  const hm = fin(snap.ms) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(snap.ms)) : '';
  const print = [snap.printLine, snap.shared, snap.pricedLine, snap.oddsLine].map(clean).filter(Boolean);
  const reaction = (snap.order ?? []).map(k => ({ id: `m-${k}`, title: SNAP_TITLE[k] ?? k, view: null, text: clean(snap.lines?.[k]),
    figure: fin(snap.markets?.[k]?.m30) ? { value: `${snap.markets[k].m30 > 0 ? '+' : ''}${r(snap.markets[k].m30, 2)}%`, label: 'after half an hour' } : null })).filter(x => x.text);
  const hist = (sc?.lines ?? []).map(clean).filter(Boolean);
  const sections = [
    { id: 'print', name: 'The Print', items: print.map((t, i) => ({ id: `p${i}`, title: i === 0 ? 'What came out' : '', view: null, text: t, figure: null })) },
    { id: 'reaction', name: 'The Reaction', items: reaction },
    { id: 'history', name: 'What Usually Happens', items: hist.map((t, i) => ({ id: `h${i}`, title: i === 0 ? 'On our stored history' : '', view: null, text: t, figure: null })) },
  ].filter(x => x.items.length && !(x.id === 'history' && sc?.lines?.length));      // the history has its own page (Above or Below / The Central Banks) when the scenario row is there
  const e = {
    v: LETTER_VERSION, id, date, part: 'special', builtAt: new Date(now).toISOString(), title: 'THE HELIX LETTER · RELEASE SPECIAL', releaseKey,
    standfirst: [title ? clean(title) : `${name} ${clean(lead?.event ?? 'release')} at ${hm} UK time`, print[0]].filter(Boolean), lead: [], sections, markets: [], board: null,
    calendar: (snap.prints ?? []).slice(0, 8).map(p => ({ time: hm, country: snap.ccy, event: String(p.event ?? '').slice(0, 80), impact: 'high', forecast: p.forecast ?? null, previous: p.previous ?? p.prev ?? null, actual: p.actual ?? null })).filter(x => x.event),
    odds: [], scorecard: [], expiries: null, story: null, chain: null, rates: null, stress: [], plumbing: null, ranges: null, awards: [], levels: null, options: null,
    video: video?.id ? { id: String(video.id), title: String(video.title ?? '').slice(0, 100), seconds: fin(video.seconds) ? video.seconds : null } : null,
    note: 'Description and education, not advice, never which way next. The same cut of the market the Helix release special speaks, taken when it was made.',
  };
  try { e.scenarios = sc ? scenariosBlock({ rows: [sc], caveat: caveat ?? '', version: null }) : null; } catch { e.scenarios = null; }
  return e;
}
const SPECIAL_NAME = { USD: 'US', EUR: 'Euro-area', GBP: 'UK', JPY: 'Japan', CAD: 'Canada', AUD: 'Australia', NZD: 'New Zealand', CHF: 'Swiss' };
const SNAP_TITLE = { GOLD: 'Gold', NQ: 'Nasdaq', EURUSD: 'EUR/USD', USDJPY: 'USD/JPY', GBPUSD: 'GBP/USD', USDCAD: 'USD/CAD', AUDUSD: 'AUD/USD', NZDUSD: 'NZD/USD', USDCHF: 'USD/CHF' };

/**
 * The release scenarios page (owner 2026-12-13; js/core/releaseScenarios.js, the same rows the Week Ahead programme reads): per big release its record against the
 * forecast, the first half hour against an ordinary one and, for data, which way the main market went in the first 30 minutes after above- and below-forecast prints, with n.
 * The caveat travels with the block. History with its count, never a call. null when the block has no rows.
 */
export function scenariosBlock(sc, { cap = 8 } = {}) {
  const rows = (sc?.rows ?? []).filter(x => x?.lines?.length).slice(0, cap).map(x => {
    const caseTexts = new Set((x.cases ?? []).map(c => c.text));
    return { kind: x.kind === 'cb' ? 'cb' : 'data', when: `${String(x.day ?? '').slice(0, 3)} ${x.time ?? ''}`.trim(), ccy: x.ccy ?? null, event: publicText(String(x.event ?? '')).slice(0, 70),
      bank: x.bank ?? null, market: x.direction?.label ?? null,
      lines: x.lines.filter(l => l !== sc.caveat && !caseTexts.has(l)).map(l => publicText(l).slice(0, 260)).filter(Boolean).slice(0, 4),
      cases: (x.cases ?? []).map(c => ({ case: c.case === 'cold' ? 'cold' : 'hot', n: c.n, up: c.up, down: c.down, text: publicText(c.text).slice(0, 220) })),
      // the explainer story (owner 2026-12-14, js/jarvis/helixStories.js) and the pictures: the path after beats and misses, every past print, the last six as they came
      story: (() => { try { const st = storyFor({ family: x.family ?? null, event: x.event, kind: x.kind }); return { title: st.title, text: publicText(st.text) }; } catch { return null; } })(),
      chart: x.direction?.paths ? { unit: x.direction.unit, label: x.direction.label, from: x.direction.from, paths: x.direction.paths, points: (x.direction.points ?? []).slice(-60), recent: (x.direction.recent ?? []).slice(0, 6) } : null };
  });
  return rows.length ? { rows, caveat: publicText(sc.caveat ?? ''), version: sc.version ?? null, book: sc.book ?? null } : null;
}
export function buildEdition({ inp, items, part, date, now = Date.now(), label = k => k, dateOf = () => null, extras = {} }) {
  const s = sectionsFromPlan(items);
  const e = {
    v: LETTER_VERSION, id: `${date}-${part}`, date, part, builtAt: new Date(now).toISOString(),
    title: part === 'evening' ? 'THE HELIX LETTER · EVENING EDITION' : 'THE HELIX LETTER · MORNING EDITION',
    standfirst: s.standfirst, lead: s.lead, sections: s.sections,
    markets: marketRows(inp?.rows, label), board: inp?.board ? { up: inp.board.up ?? null, dn: inp.board.dn ?? null, quiet: inp.board.quiet ?? null, n: inp.board.n ?? null } : null,
    calendar: calendarRows(inp?.events),
    odds: extras.odds ? oddsRows(extras.odds, part === 'evening' ? weekdayStep(date, 1) : date, dateOf).filter(o => o.actual == null) : [],
    scorecard: extras.odds ? oddsRows(extras.odds, part === 'evening' ? date : weekdayStep(date, -1), dateOf).filter(o => o.actual != null) : [],
    expiries: (() => { const b = expiryBlock(extras.expiries); return b && (part === 'evening' ? b.date > date : b.date === date) ? { ...b, when: b.date === date ? 'today' : 'next', say: b.date === date ? b.say : String(b.say ?? '').replace(/^Option expiries today/, 'Option expiries tomorrow') } : null; })(),      // the evening's are the next day's: today's expired at 10:00 New York
    story: inp?.story?.thesis ? { headline: publicText(inp.story.thesis.headline ?? ''), say: publicText(inp.story.thesis.say ?? ''), against: publicText(inp.story.against ?? ''), question: publicText(inp.story.question ?? ''),
      stories: (inp.story.stories ?? []).slice(0, 3).map(x => ({ title: publicText(x?.title ?? ''), text: publicText(x?.say ?? ''), figure: x?.figure || null, figLabel: x?.figLabel || null })).filter(x => x.title && x.text) } : null,
    // the macro chain as the programme drew it (2026-12-11: the printed chapter was one line where the video has a diagram): counts and the broken links' names
    chain: inp?.chain && fin(inp.chain.holding) ? { holding: inp.chain.holding, broken: fin(inp.chain.broken) ? inp.chain.broken : 0, quiet: fin(inp.chain.quiet) ? inp.chain.quiet : null,
      links: (inp.chain.brokenShort ?? []).map(x => publicText(String(x)).slice(0, 60)).filter(Boolean).slice(0, 12),
      ...(() => { try { const m = chainMap(inp.chain.links, inp.chain.win); return m ? { over: m.over, map: m } : {}; } catch { return {}; } })() } : null,      // the map (2026-12-24): what connects to what, and the window
    rates: ratesBlock(extras.rates, extras.facts), stress: stressBlock(extras.stress), plumbing: plumbingBlock(extras.funding, extras.fundingRead), ranges: rangesBlock(extras.terrain, label),
    note: 'Description and education, not advice. Built from the same data and words as the Helix programme of the same time.',
  };
  if (part === 'evening' && extras.events) { const next = weekdayStep(date, 1); e.calendar = dayReleases(extras.events, next, dateOf); e.calendarDay = next; e.released = dayReleases(extras.events, date, dateOf); }
  e.awards = awardsOf(e.markets, e.ranges, e.rates);
  e.leadMove = leadOf(e.markets, part === 'morning' ? 'so far' : 'today'); e.unusual = unusualRows(extras.scan, label);      // one lead for every page; how unusual by this time of day
  // the professional pages (2026-12-11, js/jarvis/helixLetterData.js): each from a core dataset, each optional
  try { e.levels = levelsBlock(inp?.rows, extras.vf, extras.oi, extras.sr, e.expiries, extras.ql ?? null); } catch { e.levels = null; }
  try { e.positioning = positioningBlock(extras.cot); } catch { e.positioning = null; }
  try { e.options = optionsBlock(extras.oi, e.ranges, label, extras.facts?.ivrv ?? null); } catch { e.options = null; }
  try { e.charts = chartsBlock(extras.charts, extras.facts ?? null); } catch { e.charts = null; }
  return e;
}

/** Server-side check of a posted edition: shape, size and the published rule (no desk call field anywhere). */
/** Every programme with a video has its issue (owner 2026-12-13: "every video should be included as a page in a newsletter"). */
export const LETTER_PARTS = ['morning', 'evening', 'weekly', 'weekahead', 'special'];
export function validEdition(e) {
  if (!e || typeof e !== 'object') return { ok: false, error: 'no edition' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date ?? ''))) return { ok: false, error: 'date must be YYYY-MM-DD' };
  if (!LETTER_PARTS.includes(e.part)) return { ok: false, error: `part must be one of ${LETTER_PARTS.join(', ')}` };
  const raw = JSON.stringify(e); if (raw.length > MAX_BYTES) return { ok: false, error: `edition too large (${Math.round(raw.length / 1000)} KB)` };
  if (/"(call|ev|desk(?:Call|View|Bias))"\s*:/.test(raw)) return { ok: false, error: 'a desk call field is in the edition; the letter is public' };
  if (!Array.isArray(e.sections) || !e.sections.length) return { ok: false, error: 'no sections' };
  if (e.part === 'special' && !(SPECIAL_ID_RE.test(String(e.id ?? '')) && String(e.id).startsWith(`${e.date}-`))) return { ok: false, error: 'a special needs id YYYY-MM-DD-special-HHMM-ccy' };
  return { ok: true, id: editionId(e) };
}

/** The index entry kept for the list of editions. */
/** Edition order: the evening comes after the morning of the same day (a plain id sort puts 'evening' first; it did until 2026-12-11). */
// THE RELEASE SPECIAL ISSUE (owner 2026-12-13: every video has its issue): one per special video, so a day can hold several; id YYYY-MM-DD-special-HHMM-ccy (the release key's UTC clock)
export const SPECIAL_ID_RE = /^(\d{4}-\d{2}-\d{2})-special-(\d{4})-([a-z]{3})$/;
export const editionId = e => (e?.part === 'special' ? String(e.id) : `${e?.date}-${e?.part}`);
/** "2026-12-18|USD|13:30" (helixBroadcastCore.releaseKey) -> "2026-12-18-special-1330-usd", or null. */
export function specialId(releaseKey) { const m = /^(\d{4}-\d{2}-\d{2})\|([A-Z]{3})\|(\d{2}):(\d{2})$/.exec(String(releaseKey ?? '')); return m ? `${m[1]}-special-${m[3]}${m[4]}-${m[2].toLowerCase()}` : null; }
export const editionKey = id => String(id ?? '').replace(/-special-(\d{4})-[a-z]{3}$/, '-0.$1').replace(/-morning$/, '-0').replace(/-evening$/, '-1').replace(/-weekly$/, '-2').replace(/-weekahead$/, '-3');      // the weekly (dated its Saturday) after everything that day
export const newestFirst = (a, b) => (editionKey(a.id) < editionKey(b.id) ? 1 : -1);
export const indexEntry = e => ({ id: editionId(e), date: e.date, part: e.part, title: e.title, headline: (e.story?.headline || e.leadMove?.headline || e.standfirst?.[1] || e.standfirst?.[0] || '').slice(0, 220), builtAt: e.builtAt, sections: e.sections.length, markets: e.markets?.length ?? 0,
  question: e.story?.question ? String(e.story.question).slice(0, 220) : null, top: e.markets?.[0] ? { name: e.markets[0].name, oc: e.markets[0].oc, x: e.markets[0].x } : null });

/**
 * The programme's video for an edition (read time: the video is uploaded after the paper is written). videos = archive rows { id, part, at } newest first, hidden = Set of
 * ids taken out. The newest unhidden video of the same part on the same London day; null when none yet. dateOf(iso) -> YYYY-MM-DD London.
 */
export function videoFor(videos, date, part, hidden = new Set(), dateOf = iso => String(iso ?? '').slice(0, 10)) {
  const v = (Array.isArray(videos) ? videos : []).find(x => x && x.part === part && !hidden.has(x.id) && /^[A-Za-z0-9_-]{11}$/.test(String(x.id ?? '')) && dateOf(x.at) === date);
  return v ? { id: v.id, title: String(v.title ?? '').slice(0, 100), seconds: fin(v.seconds) ? v.seconds : null } : null;
}
