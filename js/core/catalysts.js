// js/core/catalysts.js: CORE BRAIN, layer 3 (derived engines). Dataset: CATALYSTS, "what could change the view" for the multi-horizon outlook.
//
// WHY THIS FILE EXISTS (owner, 2026-12-07: "what upcoming events could change the outlook ... what is already priced in versus what could surprise").
// For each horizon from the London midnight (today = 1 session, 5 sessions, 20 sessions) it lists the scheduled catalysts per currency:
//   - data releases with the consensus, the previous print and the size of a typical surprise (1 z, in the release's own units, from the core
//     surprise store's own history), so "a beat of X would be unusual" can be said before the print;
//   - central-bank meetings with what the core cb-pricing store prices (step in bp, the implied probability of a 25bp move) and the surprise in bp if
//     the bank holds or moves 25, so "priced in" and "would surprise" are numbers, not words;
//   - speeches and statements (no consensus: shown as event risk).
//
// COVERAGE, honestly: the calendar is the ForexFactory WEEK file, so data releases are known for this week only; beyond it only central-bank meetings
// (from the priced meeting strips) are known. The 20-session list says so.
//
// What the evidence says these are for: release days run wider (event-day ranges and the vol forecast's event multipliers are validated), so a
// catalyst raises the expected RANGE; the direction of a surprise reaction was tested and is not a reliable call (surprise-size UNDERPOWERED,
// rate-surprise-eurusd / -nq UNDERPOWERED). Catalysts therefore set event risk and size, not a direction vote.
//
// THE UNSCHEDULED HALF (owner, 2026-12-14: "all sorts of events which may impact the markets ... how can we make sure that
// data feeds into the analysis as info"). Everything above has a DATE: a release at 13:30, a meeting on the 27th. The risks
// that actually move a desk often have no date at all — a strike, a closure of a shipping lane, a government falling. Those
// cannot be sized from a calendar, but a crowd does put a price on them, so `political-risk` (L1, Polymarket) is read here
// as `unscheduled`: what the crowd pays, grouped by what each story bears on, and above all WHAT IT RE-PRICED.
//   - It never joins the `high`/`medium` counts or `byCcy`. Those drive the expected range through validated event-day
//     multipliers, and an undated probability has no place in them. It sits in its own block and says so.
//   - A story our own data holds from a deeper market is marked and kept out of the headline: on 2026-12-14 Polymarket put
//     the January FOMC at an 80% chance of a 25bp hike while our ZQ strip had the same meeting at +22bp, which is 88% of
//     one. They agreed, and the strip is the better instrument, so the Fed is a cross-check here, not news.
//   - Untested as a predictor of any market: no study has been pre-registered or run. CONTEXT, like the release odds.
//
// Reads in process: event-calendar, cb-pricing and surprise-z (L1 core), political-risk (L1, Polymarket). Pure: no fetch, no clock (now and today are passed in).
// Tested in js/core/catalysts.test.mjs.

import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'catalysts', VERSION = 'core-catalysts-1';
const fin = v => typeof v === 'number' && Number.isFinite(v);
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };

export const CCY_OF = { US: 'USD', EU: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', CH: 'CHF', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CN: 'CNY' };
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const BANK = { USD: 'Fed', EUR: 'ECB', GBP: 'BoE', JPY: 'BoJ', CHF: 'SNB', CAD: 'BoC', AUD: 'RBA', NZD: 'RBNZ' };
export const WINDOWS = [{ id: 'd1', label: 'today (1 session)', n: 1 }, { id: 'd5', label: 'next 5 sessions', n: 5 }, { id: 'd20', label: 'next 20 sessions', n: 20 }];

/** Frozen 2026-12-07. A meeting priced at least `firm` of a 25bp step is "priced to move" (a hold surprises); at most `none` is "priced to hold"
 *  (a move surprises); between is a live meeting (either outcome surprises somebody). */
export const RULES = { stepBp: 25, firm: 0.75, none: 0.25, minSurpriseObs: 4 };

const CB_RX = /(rate statement|cash rate|official cash rate|policy rate|interest rate decision|federal funds rate|main refinancing rate|bank rate|monetary policy statement|fomc statement|boj policy rate|overnight rate|snb monetary policy assessment)/i;
const TALK_RX = /(speaks|testif|press conference|minutes|summary of opinions|economic projections)/i;

// one formatter for the module (a formatter per call cost Railway its memory in 2026-11: project_railway_memory_malloc)
const LDN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
export const londonDate = ms => LDN.format(new Date(ms));
const isWeekday = d => { const w = new Date(`${d}T12:00:00Z`).getUTCDay(); return w >= 1 && w <= 5; };
/** The next n weekdays from today (inclusive when today is a weekday). */
export function sessions(today, n = 20) {
  const out = []; let t = Date.parse(`${today}T12:00:00Z`);
  while (out.length < n) { const d = new Date(t).toISOString().slice(0, 10); if (isWeekday(d)) out.push(d); t += 864e5; }
  return out;
}
const windowOf = (date, ses) => { const i = ses.findIndex(s => s >= date); return i < 0 ? null : i === 0 ? 'd1' : i < 5 ? 'd5' : i < 20 ? 'd20' : null; };

const num = s => { if (s == null) return null; const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
const u = unit => (unit === '%' ? 'pp' : unit);
const unitOf = s => { const m = String(s ?? '').trim().match(/[%KMBT]$/i); return m ? m[0].toUpperCase() : ''; };

/** The typical surprise per series, in the release's units, from the store's own scored prints: `typical` = the median |actual - consensus|, `oneZ` =
 *  the median |actual - consensus| / |z| (the size the store scores as 1 z). Input: { series: [{ actual, estimate, z }] } (server: _seriesHistory over
 *  the whole store), or a flat list of rows carrying `series` (the core surprise-z releases, last few prints only). */
export function typicalSurprise(src = {}) {
  const map = Array.isArray(src) ? src.reduce((m, r) => ((m[r.series] ??= []).push(r), m), {}) : src, out = {};
  for (const [k, rows] of Object.entries(map ?? {})) {
    const raw = [], per = []; let unit = '';
    for (const r of rows ?? []) {
      const a = num(r.actual), e = num(r.estimate);
      if (!fin(a) || !fin(e) || unitOf(r.actual) !== unitOf(r.estimate)) continue;
      unit = unitOf(r.estimate); raw.push(Math.abs(a - e));
      if (fin(r.z) && Math.abs(r.z) >= 0.3) per.push(Math.abs(a - e) / Math.abs(r.z));
    }
    if (raw.length >= RULES.minSurpriseObs) out[k] = { typical: r2(median(raw)), oneZ: per.length >= RULES.minSurpriseObs ? r2(median(per)) : null, unit, n: raw.length };
  }
  return out;
}

/** What a meeting prices and what would surprise (bp, + = more hawkish than priced). */
export function meetingRead(m, ccy) {
  if (!m || !fin(m.stepBp)) return null;
  const p = m.stepBp / RULES.stepBp, a = Math.abs(p), dir = m.stepBp >= 0 ? 'hike' : 'cut';
  const priced = a >= RULES.firm ? `priced to ${dir} (${Math.round(Math.min(a, 9.99) * 100)}% of 25bp)` : a <= RULES.none ? `priced to hold (${Math.round(a * 100)}% of a 25bp ${dir})` : `live: ${Math.round(a * 100)}% of a 25bp ${dir} priced`;
  const holdBp = r1(-m.stepBp), moveBp = r1(Math.sign(m.stepBp || 1) * RULES.stepBp - m.stepBp);
  const surprise = a >= RULES.firm ? `a hold would surprise ${holdBp > 0 ? 'hawkish' : 'dovish'} by ${Math.abs(holdBp)}bp` : a <= RULES.none ? `a 25bp ${dir} would surprise by ${Math.abs(moveBp)}bp` : `either outcome surprises: hold ${holdBp >= 0 ? '+' : ''}${holdBp}bp, ${dir} ${moveBp >= 0 ? '+' : ''}${moveBp}bp`;
  return { ccy, bank: BANK[ccy] ?? ccy, date: m.date, stepBp: r1(m.stepBp), cumBp: r1(m.cumBp), probOf25: r2(p), priced, surprise, holdSurpriseBp: holdBp, moveSurpriseBp: moveBp, w1Bp: r1(m.w1Bp) };
}

export const QUALITY = [
  { id: 'calendar', what: 'the week calendar is held and has events', warn: 'missing or empty (releases unknown; meetings still listed)' },
  { id: 'pricing', what: 'central-bank meeting strips are held', warn: 'missing (meetings listed without what is priced)' },
  { id: 'future', what: 'no listed catalyst is before the session start', fail: 'a past event listed as upcoming' },
  { id: 'unscheduled', what: 'the political-risk board is held', warn: 'missing (scheduled catalysts only; no undated risk read)' },
];

export function coreStore(inputs = {}, { now = Date.now(), today } = {}) {
  today ??= londonDate(now);
  const ses = sessions(today, 20), start = Date.parse(`${today}T00:00:00Z`) - 3600e3;   // London midnight is 00:00 UTC in winter, 23:00 UTC in summer
  // this week's file, then the event calendar's own rows after it (the Calendar page's list): on 1 Jan 2027 this said "next 5 sessions: 0 high-impact events" with US jobs and two CPIs due
  const wk = inputs.eventCalendar?.data?.events ?? [], wkEnd = Math.max(0, ...wk.map(e => e.ms).filter(fin)), cal = [...wk, ...(inputs.eventCalendar?.data?.rows ?? []).filter(r => fin(r.ms) && r.ms > wkEnd && r.status !== 'past' && !CB_RX.test(r.event ?? '') && r.kind !== 'holiday')], banks = inputs.cbPricing?.data?.banks ?? {}, typ = typicalSurprise(inputs.surpriseHistory ?? inputs.surprise?.data?.releases ?? []);
  // the undated half: the political-risk board's own `unscheduled` block, passed through untouched (it is built in
  // js/polymarket.js, which owns the wording and the thresholds; nothing is recomputed from it here)
  const pr = inputs.politicalRisk?.data ?? inputs.politicalRisk ?? null;
  const uns = pr?.unscheduled?.byMarket ? pr.unscheduled : null;
  // the dated half: elections, which are months out and so never inside the 20-session release window, and which our own
  // calendar does not carry at all (28 election rows in 102,760, US and UK only, every one tiered the lowest of three)
  const vot = pr?.scheduled?.votes?.length ? pr.scheduled : null;
  const events = [];
  for (const e of cal) {
    if (!fin(e.ms) || e.ms < start || e.impact === 'holiday' || e.impact === 'low') continue;
    const date = londonDate(e.ms), win = windowOf(date, ses), ccy = CCY_OF[e.country] ?? e.country;
    if (!win) continue;
    const kind = CB_RX.test(e.event) ? 'cb-decision' : TALK_RX.test(e.event) ? 'cb-talk' : 'release';
    const t = typ[`${e.country}|${String(e.event).toLowerCase()}`];
    events.push({ at: new Date(e.ms).toISOString(), date, window: win, ccy, country: e.country, event: e.event, impact: e.impact, kind,
      consensus: e.estimate ?? null, prev: e.prev ?? null, actual: e.actual ?? null, surpriseSize: t ?? null,
      read: kind === 'release' && e.estimate != null ? `consensus ${e.estimate}${e.prev != null ? ` (prev ${e.prev})` : ''}${t ? `; typical miss ${t.typical}${u(t.unit)}${t.oneZ != null ? `, 1 z = ${t.oneZ}${u(t.unit)}` : ''} (${t.n} prints)` : ''}` : null });
  }
  // meetings from the priced strips: within the 20 sessions, one per bank per date (the calendar lists the decision too; the strip carries the pricing)
  const meetings = [];
  for (const c of CCYS) for (const m of banks[c]?.meetings ?? []) {
    const win = windowOf(m.date, ses);
    if (win && m.date >= today) { const r = meetingRead(m, c); if (r) meetings.push({ ...r, window: win }); }
  }
  meetings.sort((a, b) => (a.date < b.date ? -1 : 1));
  events.sort((a, b) => (a.at < b.at ? -1 : 1));
  const inWin = (x, w) => (w === 'd1' ? x.window === 'd1' : w === 'd5' ? x.window !== 'd20' : true);
  const byCcy = Object.fromEntries(CCYS.map(c => [c, Object.fromEntries(WINDOWS.map(w => {
    const ev = events.filter(x => x.ccy === c && inWin(x, w.id)), mt = meetings.filter(x => x.ccy === c && inWin(x, w.id));
    return [w.id, { high: ev.filter(x => x.impact === 'high').length, medium: ev.filter(x => x.impact === 'medium').length, meeting: mt[0] ?? null,
      top: ev.filter(x => x.impact === 'high').slice(0, 4).map(x => `${x.date.slice(5)} ${x.event}`) }];
  }))]));
  const cny = events.filter(x => x.ccy === 'CNY' && x.impact === 'high');
  const weekEnd = ses[4], calTo = cal.length ? londonDate(Math.max(...cal.map(e => e.ms).filter(fin))) : null;
  const qItems = {
    calendar: Q.item([Q.rule('calendar', cal.length > 0, 'warn', 'no week calendar held')]),
    pricing: Q.item([Q.rule('pricing', Object.keys(banks).length > 0, 'warn', 'no meeting strips held')]),
    future: Q.item([Q.rule('future', events.every(x => Date.parse(x.at) >= start), 'fail', 'a past event is listed')]),
    unscheduled: Q.item([Q.rule('unscheduled', !!uns, 'warn', 'political-risk board not held')]),
    votes: Q.item([Q.rule('votes', !!vot, 'warn', 'no dated election on the political board')]),
  };
  const d1 = events.filter(x => x.window === 'd1' && x.impact === 'high'), m1 = meetings.filter(x => x.window === 'd1');
  const headline = `${d1.length || m1.length ? `Today: ${[...m1.map(m => `${m.bank} decision (${m.priced})`), ...d1.filter(x => x.kind !== 'cb-decision').slice(0, 4).map(x => `${x.ccy} ${x.event}`)].join('; ')}.` : 'Today: no high-impact catalyst.'} `
    + `Next 5 sessions: ${events.filter(x => x.window !== 'd20' && x.impact === 'high').length} high-impact events, ${meetings.filter(x => x.window !== 'd20').length} central-bank decisions. `
    + `Next 20 sessions: ${meetings.length} decisions (${meetings.map(m => `${m.bank} ${m.date.slice(5)}`).join(', ') || 'none'}).`
    + (uns?.line ? ` Undated: ${uns.line}` : '')
    + (vot?.votes?.length ? ` Dated beyond the window: ${vot.votes.map(v => `${v.say} in ${v.days} days`).join('; ')}.` : '');
  const sources = [['event-calendar', 'Week calendar (ForexFactory, core)', inputs.eventCalendar?.asOf], ['cb-pricing', 'Meeting strips (core)', inputs.cbPricing?.asOf], ['surprise-z', 'Surprise history (core)', inputs.surprise?.asOf],
    ['political-risk', 'Undated risk and dated votes (Polymarket board, core)', inputs.politicalRisk?.asOf]]
    .map(([id, label, at]) => ({ id, label, asOf: at ?? null, ageH: at ? Math.round((now - Date.parse(at)) / 36e5) : null }));
  const missing = sources.filter(s => !s.asOf).map(s => s.label);
  return envelope(DATASET, {
    ok: cal.length > 0 || meetings.length > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: sources.map(s => s.asOf).filter(Boolean).sort().at(-1) ?? null,
    stale: missing.length > 0, staleWhy: missing.length ? `not held: ${missing.join(', ')}` : null, sources, quality: Q.summarise(qItems, { now }),
    notes: [
      `Releases are known to ${calTo ?? 'n/a'} (this week's file, then the site's event calendar, where some dates are expected and not confirmed); central-bank meetings come from the priced strips.`,
      'Catalysts raise the expected range (event days validated); a surprise reaction is not a reliable direction call (surprise-size, rate-surprise-* UNDERPOWERED). Event risk and size, not a vote.',
      'surpriseSize: typical = the median |actual - consensus| of that series in the store; oneZ = the size the store scores as 1 z (MAD-scaled).',
      'votes: elections the political board holds, with the market\'s own resolution date (NOT the date of the vote) and how far off it is. A third category, apart from both the other two: a release inside 20 sessions sizes the expected range, an undated risk is a standing tail, and a vote is dated but months out. It is outside byCcy and the counts for the same reason as unscheduled, and the field is what a crowd pays, never a view on what a winner would do to a market. Our own calendar holds no French, German, Japanese, Italian or Canadian election in twenty years, so for those this is the only place the date exists.',
      'unscheduled: undated risk, from what a crowd pays on it (Polymarket). Deliberately outside the high/medium counts and byCcy, which drive the expected range from validated event-day multipliers; an undated probability has no place in those. The usable number is the move, not the level. Untested as a predictor of any market: context, never a lean.',
    ],
    data: { today, sessions: { d1: ses[0], d5: weekEnd, d20: ses[19] }, calendarTo: calTo, headline, meetings, events, byCcy, china: cny.map(x => `${x.date.slice(5)} ${x.event}`), rules: RULES,
      unscheduled: uns ? { ...uns, asOf: inputs.politicalRisk?.asOf ?? null } : null,
      votes: vot ? { ...vot, asOf: inputs.politicalRisk?.asOf ?? null } : null },
  });
}
