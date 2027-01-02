// js/core/morningSheet.js: CORE BRAIN, layer 4 read. THE MORNING SHEET: one market, one screen, what the site already knows about today (owner, 2026-12-29: "By January I want
// this dashboard to be my morning review and I know how I can trade").
//
// IT WORKS NOTHING OUT TWICE. Every figure is copied from the source the site already uses, and the levels are put in order by the function the Pair page uses:
//   price, open, day range, u, yesterday   /api/market-live (core range-used gives the share used and the median day)
//   the forecast lines                     the QLIKE per-line lines for today, hung on the 00:00 London open (owner 2026-12-30; js/terminal/forecastRecord.js qlikeLevels). A market
//                                          they do not cover, or a day they have not answered for, keeps the desk run's card lines as before, and the sheet says which it shows
//   the option levels                      core oi, the headline ones, by their site names (js/optionLevels.js headlineRows)
//   one list of levels, the nearest ones   js/terminal/cardTidy.js mergedLevels / nearestLevels, as the Pair tiles, the Pair ladder and the Monitor
//   the chance of reaching a level         the Level engine (js/terminal/levelEngineCore.js levelCard, "rest of the London day"). No other model, no fit, and none after 22:00
//   the day's releases and holidays        core event-calendar, with the release book's usual first half hour where the calendar carries one
//   the options' day                       /api/oi-levels implied (js/ivMetrics.js impliedDayMove)
//   the call, what leads the market        core bias-call, core state-horizon
//
// FORECAST DAY AGAINST OPTIONS' DAY: ONE BASIS. Both are one standard deviation of a day, in % of price: the forecast's own sigma (ladder.sigma_used_pct) and the 30-day at-the-
// money implied vol over sqrt(252). Neither is a high-to-low range. The desk card's chosen lines are NOT the comparison: they already have implied vol mixed in.
//
// WHAT IT NEVER SAYS: buy, sell, entry, target, stop. Fading or following these levels has no edge after costs (level-context-engine, live-range-line-race NULL) and what a level
// is adds nothing to its chance (level-p2-identity NULL). That is one line at the foot.
//
// Pure: no fetch, no DOM, now is passed in. The browser imports it too: withLive() re-reads the sheet at the page's own live price, so the sheet and the tiles above it cannot
// disagree. Served by /api/core/morning-sheet (server.js). Tested in js/core/morningSheet.test.mjs.
import { levelCard, noChance, londonDate, COMPONENTS, M1_SYMS } from '../terminal/levelEngineCore.js';
import { londonOpenMs, checkpointAt } from '../terminal/reachCore.js';
import { recordFor, readDay, qlikeLevels } from '../terminal/forecastRecord.js';
import { mergedLevels, nearestLevels, isLevel } from '../terminal/cardTidy.js';
import { eventsAhead, distText, px } from '../terminal/pairLead.js';
import { ccysOf, evCcy } from './marketCcys.js';
import { headlineRows, levelsOf } from '../optionLevels.js';
import { impliedKeyFor } from '../impliedMove.js';
import { IV_MAX_AGE_H } from '../ivLadderExport.js';
import { boardClosed } from '../marketCalendars.js';

export const VERSION = 'core-msheet-1';
/** The board's markets until the reader stars their own. */
export const BOARD_DEFAULT = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'GOLD', 'NQ', 'SPX500'];
export const END_MIN = 22 * 60, START_MIN = 3 * 60, LATE_MIN = 21 * 60;
/** A price older than this is said to be old; older than SHUT_MIN no chance is given on it (the rule js/core/techRoom.js uses). */
export const STALE_MIN = 20, SHUT_MIN = 60;
/** The two days' sizes read as "about the same" inside this. */
export const SAME = 0.05;
export const FOOT = 'How far, never which way. We tested fading and following levels like these: after costs neither made money, and our lines did no better than made-up ones.';
export const EVIDENCE = ['level-p2-reach', 'level-context-engine', 'live-range-line-race', 'level-p2-identity'];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const HM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
export const hm = ms => HM.format(new Date(ms));
export const dayText = d => (d == null ? '' : DAY.format(new Date(typeof d === 'number' ? d : `${String(d).slice(0, 10)}T12:00:00Z`)));
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
/** A chance in words: "36%", "under 1%", "over 99%". */
export const pcText = p => (!fin(p) ? '' : p < 0.01 ? 'under 1%' : p > 0.99 ? 'over 99%' : `${Math.round(p * 100)}%`);

/** Where the London day stands for this market: { state, line, min }. state: 'open' | 'early' | 'late' | 'over' | 'shut' | 'noprice' | 'old'. */
export function clockOf(market, m, { date, liveDate, now }) {
  const min = Math.floor(checkpointAt(now).hours * 60), closed = boardClosed(date), dow = new Date(`${date}T12:00:00Z`).getUTCDay(), crypto = /^(BTC|ETH)/.test(market);
  const out = (state, line) => ({ state, line, min });
  if (closed && !crypto) return out('shut', closed.line);
  if ((dow === 0 || dow === 6) && !crypto) return out('shut', `It is the weekend: no session today. ${m ? 'The price is the last one traded.' : ''}`.trim());
  if (!m || !fin(m.last) || (liveDate && liveDate !== date)) return out('noprice', 'No live price for today yet, so no chances and no range used.');
  if (min >= END_MIN) return out('over', 'The London day ended at 22:00. The reach model stops there, so there is no chance left to give: these are the finished day\'s figures. The next session\'s lines come with its morning desk run.');
  const age = fin(m.at) ? (now - m.at) / 60e3 : null;
  if (age != null && age > SHUT_MIN) return out('old', `The last price is from ${hm(m.at)} London, over an hour old: the market is shut or on a break, so no chances are given.`);
  if (min < START_MIN) return out('early', 'The reach model starts at 03:00 London: chances appear from then.');
  if (min >= LATE_MIN) return out('late', 'Under an hour of the London day is left: read the chances loosely.');
  return out('open', age != null && age > STALE_MIN ? `The last price is from ${hm(m.at)} London, ${Math.round(age)} minutes old.` : '');
}

/** The chance of trading at one price between now and 22:00 London, from the Level engine; no number comes back with the reason in words. */
export function chanceAt(market, m, fc, level, now) {
  const bar = { time: londonOpenMs(now) / 1000, open: m.open, high: Math.max(m.hi, m.last), low: Math.min(m.lo, m.last), close: m.last };
  if (![bar.open, bar.high, bar.low, bar.close].every(fin)) return { p: null, why: 'no range for the day yet' };
  if (!fc?.ladder) return { p: null, why: 'no forecast held for today' };
  const c = levelCard({ sym: market, fc, bars: [bar], nowMs: now, level });
  if (!c.ok) return { p: null, why: c.error };
  if (c.reach.ROS) return { p: r3(c.reach.ROS.p), why: null };
  return { p: null, why: noChance(c) ?? (!M1_SYMS.has(market) ? 'the reach model was not fitted on this market' : 'no chance from the model here') };
}

/** "36% chance by 22:00" / "already traded today" / the reason there is none. */
export const chanceText = r => (r.traded ? 'already traded today' : fin(r.p) ? `${pcText(r.p)} chance by 22:00` : r.why ? `no chance given: ${r.why}` : '');

/** The descriptive lines. Nothing here is an instruction. */
export function ifThen({ rows, near, levels, m, clock }) {
  const out = [], name = r => r.labels.join(', '), live = ['open', 'late', 'early'].includes(clock.state);
  const list = rows.filter(isLevel), w = r => { const t = clock.state === 'early' || !live ? (r.traded ? 'already traded today' : '') : chanceText(r); return t ? ` (${t})` : ''; };
  for (const [a, word, step] of [[near.above, 'Above', -1], [near.below, 'Below', 1]]) {
    if (!a) { if (fin(m?.last)) out.push(`Price is ${step < 0 ? 'above' : 'below'} every level on the list${rows.some(r => (step < 0 ? r.price > m.last : r.price < m.last)) ? ', apart from the day\'s own open, high and low and any older forecast line' : ''}.`); continue; }
    const b = list[list.indexOf(a) + step] ?? null;
    out.push(`${word} ${px(a.price)}, ${name(a)}${w(a)}, ${b ? `the next level is ${px(b.price)}, ${name(b)}${w(b)}` : 'there is no further level on the list'}.`);
  }
  const u9 = levels?.up?.p90, d9 = levels?.down?.p90;
  if (fin(u9) && fin(d9)) {
    const past = fin(m?.hi) && m.hi >= u9 ? ['above', u9] : fin(m?.lo) && m.lo <= d9 ? ['below', d9] : null;
    out.push(past ? `Today has gone past its p90 line ${past[0]} (${px(past[1])}). ${COMPONENTS.p90.plain}` : `A day that reaches ${px(u9)} or ${px(d9)} has used its p90: about one day in ten goes that far on that side of the open.`);
  }
  return out;
}

/**
 * The part of the sheet that moves with the price. src: { m (one market of /api/market-live, no path), liveDate, levels, runDate, options (core oi's headline levels of the
 * market), fc (today's forecast entry), session, optionRows? (the page's own rows) }. near: only the four levels the board shows get a chance.
 */
export function compose(market, src, now, { near: nearOnly = false } = {}) {
  const date = londonDate(now), live = src.m && (!src.liveDate || src.liveDate === date), m = src.m ?? null, clock = clockOf(market, m, { date, liveDate: src.liveDate, now });
  const rec = recordFor({ levels: src.levels }, src.runDate, src.runDate === date ? date : readDay(m, now)), last = m?.last ?? null;
  // an earlier run's lines go in with their date: the shared rule (forecastRecord.js oldForecast) greys them and keeps them out of the nearest levels
  const lv = src.levels ? { ...src.levels, date: src.runDate } : null;
  const mUse = live ? m : m ? { last: m.last, u: m.u, ref: m.ref, at: m.at } : null;   // another day's open, high and low are not today's levels
  const rows = mergedLevels(lv ? { levels: lv } : null, mUse, src.optionRows ?? headlineRows({ levels: src.options ?? [] }, last));
  const near = nearestLevels(rows, last), list = rows.filter(isLevel), wanted = new Set(rows);
  if (nearOnly) { wanted.clear(); for (const [r, d] of [[near.above, -1], [near.below, 1]]) if (r) { wanted.add(r); const b = list[list.indexOf(r) + d]; if (b) wanted.add(b); } }
  const give = ['open', 'late'].includes(clock.state);
  for (const r of rows) {
    r.traded = !!live && fin(m?.hi) && fin(m?.lo) && r.price <= m.hi && r.price >= m.lo;
    r.dist = fin(last) ? r.price - last : null; r.side = r.dist > 0 ? 'above' : 'below';
    const c = !r.traded && give && wanted.has(r) && !r.kinds.includes('old') ? chanceAt(market, m, src.fc, r.price, now) : { p: null, why: null };
    r.p = c.p; if (c.why === 'inside today\'s range') r.traded = true; else if (c.why) r.why = c.why;
  }
  const used = live && fin(m?.rangeUsed) ? m.rangeUsed : null, up9 = rec.ok ? src.levels.up?.p90 : null, dn9 = rec.ok ? src.levels.down?.p90 : null;
  return { date, at: new Date(now).toISOString(), clock, price: last, priceAt: m?.at ?? null, open: live ? m?.open ?? null : null, hi: live ? m?.hi ?? null : null, lo: live ? m?.lo ?? null : null, u: m?.u ?? null, nowU: live ? m?.nowU ?? null : null,
    used, past90: fin(m?.hi) && fin(up9) && live && m.hi >= up9 ? 'above' : fin(m?.lo) && fin(dn9) && live && m.lo <= dn9 ? 'below' : null,
    lines: { ok: rec.ok, family: rec.family, date: rec.date, why: rec.why, source: src.levels?.source ?? null }, rows, near, says: ifThen({ rows, near, levels: rec.ok && live ? src.levels : null, m: live ? m : null, clock }) };
}

/**
 * One standard deviation of the day from the forecast the sheet's own lines come from: the chosen forecast (/api/vol-forecast/persist-ladder/json), or the standard one on the markets
 * the chosen one does not cover (the desk card says which: levels.source). Never the other one in its place: with no answer it says so. The chances are measured in it too (sheetOf).
 */
export function daySizeOf(market, { levels = null, chosen = null, fc = null, date } = {}) {
  const c = chosen?.date === date ? chosen.instruments?.[market] ?? null : null, plain = levels?.source === 'plain' || (levels?.source !== 'chosen' && chosen?.date === date && !c);
  const l = plain ? fc?.ladder ?? null : c; if (!fin(l?.sigma_used_pct) || !(l.sigma_used_pct > 0)) return { family: plain ? 'standard' : 'chosen', pct: null };
  return { family: plain ? 'standard' : 'chosen', pct: l.sigma_used_pct, event: l.event_tag ?? null, usesOptions: !plain && l.form === 'persist+iv' };
}
export const LEANS = 'The forecast already leans on option prices, so this gap is what it does not agree with.';
/** The forecast's day beside the options' day, both one standard deviation in % of price. size: daySizeOf(). */
export function sizesOf({ market, size, fcDate, implied, bookDay = null, price, now, loading = false }) {
  const f = size?.pct, out = { basis: 'one standard deviation of a day', forecast: fin(f) && f > 0 ? { pct: f, date: fcDate ?? null, dist: fin(price) ? distText(market, price * f / 100) : null, event: size.event && !['none', 'holiday'].includes(size.event) ? size.event : null, family: size.family, usesOptions: !!size.usesOptions } : null, implied: null, wider: null, ratio: null, words: '' };
  if (loading) return { ...out, words: 'The option book has not answered yet.' };
  if (!impliedKeyFor(market) || !fin(implied?.sigmaDayPct)) return { ...out, words: 'No option vol for this market.' };
  const at = implied.savedAtMs ?? null, ageH = fin(at) ? (now - at) / 36e5 : null;
  if (ageH == null || ageH > IV_MAX_AGE_H) return { ...out, old: true, words: `No fresh option vol for this market: the last held is from ${at ? dayText(at) : 'an unknown date'}, too old to set beside today.` };
  out.implied = { pct: implied.sigmaDayPct, iv30: implied.iv30Pct ?? null, savedAtMs: at, bookDay, dist: fin(price) ? distText(market, price * implied.sigmaDayPct / 100) : null };
  if (!out.forecast) return { ...out, words: size?.family === 'chosen' ? 'The chosen forecast for today is not held, so there is nothing to set beside it.' : 'No forecast held for today to set beside it.' };
  const r = out.ratio = r3(implied.sigmaDayPct / f), by = Math.round(Math.abs(r - 1) * 100);
  out.wider = Math.abs(r - 1) <= SAME ? 'same' : r > 1 ? 'options' : 'forecast';
  out.words = out.wider === 'same' ? 'Options and the forecast expect about the same size of day.' : out.wider === 'options' ? `Options price a day ${by}% bigger than the forecast.` : `Options price a day ${by}% smaller than the forecast.`;
  if (out.forecast.usesOptions) out.note = LEANS;
  return out;
}

const TAIL = { continue: 'more than usual for this market', fair: 'about normal for this market', exhaust: 'less than usual for this market' };
/**
 * ONE COMPARISON WITH THE OPTIONS (2026-12-30): the vol-clock dial's own figures (/api/vol-clock, the day's setup, scored forward), so this sheet, the Monitor, Assets and Options say
 * one thing. The sheet had measured options against a forecast already built on option prices: the euro read 7% bigger here and 27% on the Monitor, the Nasdaq "the same" here and 18%
 * smaller there. null when today's setup has no dial for the market: the older comparison above then stands. clock: the route's answer.
 */
export function clockSize(clock, market, date, price = null) {
  const next = clock?.setup?.date > date && (clock.tiles ?? []).some(x => x.sym === market) ? clock.setup.date : null;
  if (next) return { next, words: `The options comparison has moved on to the next session, ${dayText(next)}: see the Monitor.` };
  const t = clock?.setup?.date === date ? (clock.tiles ?? []).find(x => x.sym === market) : null;
  if (!t || !(t.ratio > 0) || !(t.sigma > 0)) return null;
  const opt = t.ratio * t.sigma, by = Math.round(Math.abs(t.ratio - 1) * 100), size = by <= 2 ? 'about the same size of day as the forecast' : `a day ${by}% ${t.ratio > 1 ? 'bigger' : 'smaller'} than the forecast`;
  return { ratio: t.ratio, tag: t.tag ?? null, forecast: { pct: t.sigma, dist: fin(price) ? distText(market, price * t.sigma / 100) : null }, options: { pct: r3(opt), dist: fin(price) ? distText(market, price * opt / 100) : null },
    words: `Options price ${size}${TAIL[t.tag] ? `, ${TAIL[t.tag]}` : ''}.` };
}

/** The day's medium and high-impact releases for the market's currencies, its bank holidays, and the next release (the one the Pair tile names). */
export function eventsOf(market, rows, impact, now, home = null) {   // home: the calendar's homeMoves, how much each release usually moves its home currency
  const ccys = ccysOf(market), date = londonDate(now), mine = (rows ?? []).map(e => ({ ...e, ms: Number(e.ms ?? Date.parse(e.time ?? e.date)), cc: evCcy(e) })).filter(e => ccys.includes(e.cc));   // an expected date is kept and marked (2026-12-30: the sheet said JOLTS was next while the story above it named the ISM survey a day sooner)
  const onDay = mine.filter(e => fin(e.ms) && londonDate(e.ms) === date), slim = e => ({ key: e.key ?? null, ms: e.ms, ccy: e.cc, name: String(e.label ?? e.event ?? e.title ?? ''), impact: /high/i.test(e.impact) ? 'high' : 'medium', estimate: e.estimate ?? e.forecast ?? null, actual: e.actual ?? null, past: e.ms <= now, sure: e.certainty !== 'expected',
    move: impact?.key && impact.key === e.key && impact.times ? { usualPct: impact.usual30Pct, ordinaryPct: impact.ordinary30Pct, times: impact.times, n: impact.n, words: impact.size } : null, home: home?.series?.[home.rows?.[e.key]] ?? null });
  const seen = new Set(), once = e => { const k = `${e.cc}|${e.ms}|${String(e.event ?? e.title).toLowerCase()}`; return !seen.has(k) && seen.add(k); };
  const next = eventsAhead(rows ?? [], ccys, { now, ccyOf: evCcy })[0] ?? null;
  return { ccys, today: onDay.filter(e => /high|medium/i.test(e.impact ?? '')).filter(once).sort((a, b) => a.ms - b.ms).map(slim),
    holidays: [...new Set(onDay.filter(e => /holiday/i.test(e.impact ?? '')).map(e => e.cc))], next: next ? slim(next) : null };
}

/** The site's call as it stands, with the reason when there is none. row: one row of core bias-call; answered: the dataset came back. */
export function callOf(row, answered) {
  if (!answered) return { call: 'UNAVAILABLE', line: 'Call unavailable: the bias system did not answer.', layers: [] };
  if (!row || row.call === 'NO VIEW') return { call: 'NO VIEW', line: `No call today: ${row?.why ?? 'not a market the bias system answers for'}.`, layers: [], label: 'NO VIEW', score: null };
  const why = row.why ?? row.callWhy ?? 'no reason given', base = { call: row.call, label: row.label ?? row.call, score: row.score ?? null, tag: row.evidence?.tag ?? null, evidence: row.evidence?.text ?? null, layers: (row.topLayers ?? []).slice(0, 3), stale: !!row.stale, staleWhy: row.staleWhy ?? null };
  return row.call === 'FLAT' ? { ...base, line: `No call today: ${why}.` } : { ...base, line: `${why}.` };
}
const LED = { 'driver-led': 'Driver-led', 'part-led': 'Part-led', noise: 'Mostly noise' };
/** What has led the market over the last 63 sessions (core state-horizon), or null when the market is not one it reads. */
export function leadOf(it) {
  if (!it?.state) return null;
  const lead = (it.components ?? []).find(c => c.id === it.lead), pct = Math.round(it.explainedPct);
  return { state: it.state, word: LED[it.state] ?? it.state, by: lead?.name ?? null, link: lead?.link ?? null, pct, sessions: it.n ?? 63, asOf: it.asOf ?? null, stale: !!it.stale,
    words: `${LED[it.state] ?? it.state}: ${pct}% of its daily movement over the last ${it.n ?? 63} sessions went with yields, the dollar and risk mood${lead ? `, most of it with ${/^risk/i.test(lead.name) ? 'risk mood' : lead.id === 'dollar' ? 'the dollar' : lead.name.replace(/^2-year/, 'the 2-year')}` : ''} (to ${dayText(it.asOf)})` };
}

/**
 * The last finished New York day against its own normal size, from the chosen forecast's own input (features.res1 = log of its range over the sigma that applied to it).
 * Tested 2026-12-30 (forge/BIG_DAY_TOMORROW_PREREG.md): after a day at 1.5 times normal or more the next one runs bigger, and this forecast has already allowed for it.
 */
export const BIG_DAY = 1.5;
export function afterBigDay(l) {
  const r = l?.features?.res1, norm = l?.hl?.p50 / l?.sigma_used_pct; if (!fin(r) || !fin(norm) || !(norm > 0)) return null;
  const times = Math.round(Math.exp(r) / norm * 10) / 10; if (times < BIG_DAY) return null;
  return { times, words: `The last full day was ${times.toFixed(1)} times the size its own forecast gave it. Days like that are often followed by another bigger-than-usual one, and the forecast already allows for that. It says how far, not which way.` };
}
export const APART = 0.2;
/**
 * Only when the chosen size did not reach the chance model (since 2026-12-30 it does): the chances then fall back to the older day size (sigma_daily_pct). Where the two are more than a fifth
 * apart the sheet would print "about one day in ten" and "23%" for one line (Nasdaq, 2026-12-29: 1.60% against 1.04%). Which is nearer in that case is untested, so it is said, not hidden.
 */
export function sizeGap(size, fc) {
  if (fc?.reachSigma > 0) return null;
  const a = fc?.ladder?.sigma_daily_pct, b = size?.pct; if (size?.family !== 'chosen' || !fin(a) || !fin(b) || !(a > 0) || !(b > 0)) return null;
  const ratio = r3(a / b), by = Math.round(Math.abs(ratio - 1) * 100); if (Math.abs(ratio - 1) <= APART) return null;
  return { ratio, chance: a, lines: b, words: `Two of our models disagree on the size of this day. The chances assume a day ${by}% ${ratio > 1 ? 'bigger' : 'smaller'} than the forecast the lines come from, so they may be too ${ratio > 1 ? 'high' : 'low'}. Which is right has not been tested: read the chances loosely.` };
}
const slimFc = f => (f ? { ladder: f.ladder ? { sigma_daily_pct: f.ladder.sigma_daily_pct, sigma_used_pct: f.ladder.sigma_used_pct, event_tag: f.ladder.event_tag ?? null, oh: f.ladder.oh, ol: f.ladder.ol } : null, harLog: f.harLog ?? null } : null);
/**
 * One market's sheet. inp: the sources, each as its own route answers ({ live, run: { date, instruments }, fc: { date, instruments }, ru, calls, oi: { MARKET: row }, refs, cal, implied, horizon }).
 * A source that has not answered is null, and the part it feeds says so.
 */
export function sheetOf(market, inp, now, { board = false } = {}) {
  const lm = inp.live?.markets?.[market], { path, pathT, ...m } = lm ?? {}, date = londonDate(now), book = inp.oi?.[market] ?? null, fcOk = inp.fc?.date === date, fc = fcOk ? slimFc(inp.fc.instruments?.[market]) : null;
  // the chances are measured in the same size of day as the lines, where the chosen forecast covers the market (js/levelReach.js reachSigmaPct)
  const size = daySizeOf(market, { levels: inp.run?.date === date ? inp.run?.instruments?.[market]?.levels ?? null : null, chosen: inp.chosen, fc, date });
  if (fc && size.family === 'chosen' && size.pct > 0) fc.reachSigma = size.pct;
  // 2026-12-30 (owner): the sheet's lines are the QLIKE per-line lines where that board is today's and covers the market; inp.qlike = { session, levels } (the board), absent = as before
  const ql = qlikeLevels(inp.qlike ?? null, market, lm && (!inp.live?.date || inp.live.date === date) ? lm.open : null, date);
  const src = { m: lm ? m : null, liveDate: inp.live?.date ?? null, levels: ql.ok ? ql.levels : inp.run?.instruments?.[market]?.levels ?? null, runDate: ql.ok ? date : inp.run?.date ?? null, fc,
    options: (Array.isArray(book?.levels) ? levelsOf(book, { now }) : []).filter(l => l.headline).map(({ kind, book: b, code, dte, price }) => ({ kind, book: b, code, dte, price, headline: true })) };
  const live = compose(market, src, now, { near: board }), ev = eventsOf(market, inp.cal?.data?.rows, inp.cal?.data?.impact?.[market] ?? null, now, inp.cal?.data?.homeMoves ?? null), rr = inp.ru?.data?.markets?.[market], ref = inp.refs?.data?.date === date ? inp.refs.data.instruments?.[market] : null;
  const flags = [];
  if (ev.holidays.length) flags.push(`Bank holiday today: ${ev.holidays.join(' and ')}.${inp.live?.open === false ? '' : ' Trading can be thin.'}`);
  if (market === 'GOLD' && live.rows.some(r => fin(r.p))) flags.push('Gold\'s chances have run about 3 points high in testing.');
  const gap = sizeGap(size, fc);
  const big = afterBigDay(inp.chosen?.date === date && size.family === 'chosen' ? inp.chosen.instruments?.[market] : null); if (big) flags.push(big.words);
  if (gap && live.rows.some(r => fin(r.p))) flags.push(gap.words);
  const late = [];
  for (const [k, w] of [['live', 'the live price'], ['run', 'the desk run'], ['fc', 'the forecast'], ['chosen', 'the chosen forecast'], ['ru', 'the range used'], ['calls', 'the call'], ['oi', 'the option levels'], ['cal', 'the calendar']]) if (inp[k] == null) late.push(w);
  return { market, version: VERSION, ...live, qlike: { ok: ql.ok, covered: ql.covered, why: ql.why }, median: rr && fin(rr.medianPct) && rr.forecastDate === date ? { pct: rr.medianPct, date: rr.forecastDate, basis: rr.basis ?? null, dist: fin(src.m?.open) ? distText(market, src.m.open * rr.medianPct / 100) : null } : null,
    chance: { word: COMPONENTS.m1.verdict, id: COMPONENTS.m1.ev, plain: COMPONENTS.m1.plain }, sessions: ref ? { asia: ref.asia0006 ?? null, london: ref.london0712 ?? null, partial: ref.partial ?? null } : null,
    optionDay: book?.oiAsOf ?? null, optionsWhy: inp.oi == null ? 'the option book has not answered yet' : !src.options.length ? (book?.withheld ? 'the option levels of this market are withheld today' : 'no option levels are held for this market') : null,
    sizes: { ...sizesOf({ market, size, fcDate: date, implied: inp.implied?.[impliedKeyFor(market)], bookDay: book?.oiAsOf ?? null, price: lm?.last ?? null, now, loading: inp.implied == null }), clock: clockSize(inp.clock, market, date, lm?.last ?? null) },
    events: ev, call: callOf(inp.calls?.data?.calls?.[market], !!inp.calls?.data?.calls), lead: leadOf((inp.horizon?.data?.items ?? []).find(x => x.id === market)), gap, flags, late, src };
}
/** The same sheet read again at the page's own live price (and the page's own option rows and calendar when it holds them). */
export function withLive(sheet, { m = null, liveDate = null, optionRows = null, board = false, levels = null } = {}, now = Date.now()) {
  if (!sheet?.src) return sheet;
  // levels: today's QLIKE lines as the page holds them (js/terminal/qlikeDay.js), for a sheet whose route answered with the desk card's lines
  const { path, pathT, ...slim } = m ?? {}, src = { ...sheet.src, ...(m ? { m: slim, liveDate: liveDate ?? sheet.src.liveDate } : {}), ...(optionRows?.length ? { optionRows } : {}), ...(levels?.date ? { levels, runDate: levels.date } : {}) };
  return { ...sheet, ...compose(sheet.market, src, now, { near: board }) };
}

/** The route's answer: { ok, version, asOf, at, date, order, sheets, late, foot, evidence }. asOf = the live layer's own time. */
export function answer(markets, inp, now, { board = false } = {}) {
  const sheets = {}, errors = {};
  for (const n of markets) { try { sheets[n] = sheetOf(n, inp, now, { board }); } catch (e) { errors[n] = e.message; } }
  const order = Object.keys(sheets), late = [...new Set(order.flatMap(n => sheets[n].late))];
  return { ok: order.length > 0, version: VERSION, layer: 4, at: new Date(now).toISOString(), asOf: inp.live?.at ?? new Date(now).toISOString(), date: londonDate(now), order, sheets, late, ...(Object.keys(errors).length ? { errors } : {}), foot: FOOT, evidence: EVIDENCE };
}
