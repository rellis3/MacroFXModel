// js/core/rangeUsed.js: CORE BRAIN, layer 3 (derived). Dataset: RANGE USED (how much of a normal day's range each market has travelled today).
//
// WHY THIS FILE EXISTS (owner, 2026-12-22: "I don't want the same site showing contradictory info. That is what the core engine build was meant to
// do."). At one moment on 2026-12-22 the desk terminal read EUR/USD's range used as 95%, 79% and 69%, because four definitions were live:
//   A  asset cards, the book tape     the day's high-low over (up p50 - down p50) of the card's ladder (js/marketLive.js spanUsed). The medians of the
//                                     up leg and the down leg do not add up to the median of the whole range, so this overstated (95%).
//   B  Monitor tab, vol clock, the    the session range over the forecaster's OLDER median line, hl_median, from /api/vol-forecast/session through
//      live-layer board, Jarvis       /api/live-layer (js/liveLayerCore.js rangeState). After ~22:00 London it also read TOMORROW's forecast: the store
//                                     rolls to the next session before the London day ends.
//   C  River junction                 the day's range over the market-stats ADR (the median of the last sessions' ranges: up to 20, about 13 on the bars held; js/core/marketStats.js). That
//                                     figure keys a pre-registered base-rate table, so it is NOT changed: it is now labelled by its real name.
//   D  the fitted ladder's median     ladder_flat.hl_p50 of the forecast store: the fitted median of the day's high-low range (79%).
// THE ONE DEFINITION (D): range used = (today's high - today's low) / (the forecast's fitted median daily high-low range for that market and that
// London day). "Today" is the London day from 00:00 London, the site's day for levels. High and low come from the live layer's day (M1 bars from
// 00:00 London, then every live tick: server.js _mlTick); the median is ladder_flat.hl_p50 of the forecast whose session date is the London date
// (the latest store when it is still today's, else the dated store). A market whose forecast has no fitted ladder falls back to hl_median and
// SAYS SO (basis); a market with no forecast for the day has no figure and a reason, never a guess.
//
// THE FORECAST CHECK (the honest line beside the number). The desk's own check (/api/thesis-reality tally, /api/desk-volcheck) scores the OLDER line,
// hl_median, and found it exceeded on about 35% of market-days against a 50% target: it runs wide. The fitted median used here is a different,
// narrower line. forecastCheck() scores both on the same market-days with the same rule (realised London-day high-low > the line), so the screen can
// say what was actually measured for the line it divides by. A calibration description, not a pre-registered result; market-days on one date move
// together, so N overstates the independent sample (the days are counted beside it).
//
// WHAT THE READING HAS MEANT: nothing is printed beside it. The Evidence Book holds no validated figure keyed on range used alone: live-range-clock
// (NULL: range used and pace add 1-1.5% beyond the clock) and day-recon-reach-range-used (NULL); the validated reads that involve it
// (extreme-in-probability, exhaustion-v2-*) also need the hour and the pullback and are served on their own pages.
//
// The answer is the standard core envelope (js/core/registry.js). Pure: no fetch, no clock (now passed in). Tested in js/core/rangeUsed.test.mjs.
import { envelope } from './registry.js';
import * as Q from './quality.js';
import { lineOf, lineTag, tagWords } from './rangeLine.js';   // which daily range line the forecast was made with (the switch, OFF since it was built 2026-12-23)

export const DATASET = 'range-used', VERSION = 'core-ru-1';
export const DEFINITION = "range used = today's high minus low (London day, from 00:00 London) divided by the forecast's fitted median daily high-low range for that market and that day; 100% = the forecast median day";
export const DEFINITION_CHOSEN = "range used = today's high minus low (London day, from 00:00 London) divided by the forecast's median daily high-low range on the chosen line (persistence and implied vol; the older export line where the chosen line does not cover the market) for that market and that day; 100% = the forecast median day";
// OWNER 2026-12-30 (restating 26 Nov 2026): the Desk Terminal's size of day is the QLIKE per-line median (the 'QLIKE per-line · CFD' board, built from the previous
// close and fixed for the session). Where that board holds the market for the London date, range used divides by its high-low median; the fitted median the number
// divided by from 2026-12-22 is kept on the row as `wasPct` / `wasUsed`, so the change is visible and nothing is lost. A market the board does not hold keeps the fitted median.
export const DEFINITION_QLIKE = "range used = today's high minus low (London day, from 00:00 London) divided by the median daily high-low range of the QLIKE per-line lines for that market and that day (the fitted forecast median where those lines do not cover the market); 100% = the median day";
export const STALE_MIN = 20;   // while the market is open a live price older than this makes the row stale

export const QUALITY = [
  { id: 'order', what: 'the day\'s high is at or above its low and the open is a positive price', fail: 'it is not (withheld)' },
  { id: 'forecast', what: 'the median is from the forecast for this London date', fail: 'the forecast is for another day (withheld: no figure against the wrong day)' },
  { id: 'median', what: 'the forecast median is the fitted ladder\'s (hl_p50), between 0.02% and 25% of price', warn: 'the fitted ladder is missing: the older median line is used and labelled', fail: 'not positive, or outside 0.02-25% (a units fault; withheld)' },
  { id: 'used', what: 'range used is between 0 and 4 forecast median days', warn: 'above 4 (an extreme day or a bad tick)' },
];

const fin = v => typeof v === 'number' && Number.isFinite(v);
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);

/** THE function: range used as a share of the forecast median day (1 = the whole median day), 2 dp; null when any input is missing or not positive. */
export function rangeUsed({ high, low, open, medianPct } = {}) {
  if (![high, low, open, medianPct].every(fin) || !(open > 0) || !(medianPct > 0) || high < low) return null;
  return r2(((high - low) / open) * 100 / medianPct);
}

/** One instrument's forecast median of the day's high-low range, % of price: the fitted ladder's hl_p50, else hl_median (labelled). */
export function medianOf(fc) {
  if (lineOf(fc).id === 'chosen') return { pct: fc.range_line.ladder.hl.p50, basis: 'chosen' };   // the forecast was made with the chosen line (js/core/rangeLine.js)
  if (fin(fc?.ladder_flat?.hl_p50) && fc.ladder_flat.hl_p50 > 0) return { pct: fc.ladder_flat.hl_p50, basis: 'hl_p50' };
  if (fin(fc?.hl_median) && fc.hl_median > 0) return { pct: fc.hl_median, basis: 'hl_median' };
  return null;
}
/** The forecast instruments for a London date: the latest store when its session date is that date, else the dated store, else none. */
export function forecastFor(date, latest, dated = null) {
  if (latest?.session_date === date && latest.instruments) return { date, instruments: latest.instruments, from: 'latest' };
  if (dated?.instruments && (dated.session_date ?? date) === date) return { date, instruments: dated.instruments, from: 'dated' };
  return { date: null, instruments: null, from: null, why: latest?.session_date ? `the forecast store holds ${latest.session_date}, not ${date}, and no dated forecast for ${date} was found` : 'no forecast is held' };
}
const keyOf = (instruments, name) => (instruments ? (instruments[name] ? name : Object.keys(instruments).find(k => k.toUpperCase() === String(name).toUpperCase()) ?? null) : null);

function qlikeRow(name, m, fc, forecastDate, q) {
  const used = rangeUsed({ high: m?.hi, low: m?.lo, open: m?.open, medianPct: q.pct }), was = fc ? medianOf(fc) : null, wasUsed = was ? rangeUsed({ high: m?.hi, low: m?.lo, open: m?.open, medianPct: was.pct }) : null;
  return { name, used, usedPct: fin(used) ? Math.round(used * 100) : null, high: fin(m?.hi) ? m.hi : null, low: fin(m?.lo) ? m.lo : null, open: fin(m?.open) ? m.open : null,
    rangePct: fin(m?.hi) && fin(m?.lo) && m?.open > 0 ? r3(((m.hi - m.lo) / m.open) * 100) : null, medianPct: r3(q.pct), basis: 'qlike', forecastDate: q.session,
    wasPct: was?.pct ?? null, wasBasis: was?.basis ?? null, wasUsed, at: fin(m?.at) ? new Date(m.at).toISOString() : null, why: fin(used) ? null : 'no high, low or open for the day yet' };
}
/** One market's row. m: { open, hi, lo, at } (the live layer's day); fc: the forecast instrument or null. */
export function rowOf(name, m, fc, forecastDate, why = null, q = null) {
  if (q && fin(q.pct) && q.pct > 0) return qlikeRow(name, m, fc, forecastDate, q);
  const tag = lineTag(fc);   // null with the switch off: the row is then exactly what it always was
  const med = fc ? medianOf(fc) : null, used = med ? rangeUsed({ high: m?.hi, low: m?.lo, open: m?.open, medianPct: med.pct }) : null;
  return { name, used, usedPct: fin(used) ? Math.round(used * 100) : null, high: fin(m?.hi) ? m.hi : null, low: fin(m?.lo) ? m.lo : null, open: fin(m?.open) ? m.open : null,
    rangePct: fin(m?.hi) && fin(m?.lo) && m?.open > 0 ? r3(((m.hi - m.lo) / m.open) * 100) : null, medianPct: med?.pct ?? null, basis: med?.basis ?? null, ...(tag && med ? { line: tag } : {}),
    forecastDate: med ? forecastDate : null, at: fin(m?.at) ? new Date(m.at).toISOString() : null,
    why: fin(used) ? null : !fc ? (why ?? 'the forecast does not cover this market') : !med ? 'the forecast holds no median range for this market' : 'no high, low or open for the day yet' };
}

export function qualityOf(row, wantDate) {
  const badOrder = row.high != null && row.low != null && (!(row.high >= row.low) || !(row.open > 0));
  return Q.item([
    Q.rule('order', !badOrder, 'fail', `high ${row.high}, low ${row.low}, open ${row.open}`),
    row.medianPct == null ? null : Q.rule('forecast', row.forecastDate === wantDate, 'fail', `the median is from the forecast of ${row.forecastDate}, not ${wantDate}`),
    row.medianPct == null ? null : !(row.medianPct >= 0.02 && row.medianPct <= 25) ? Q.res('median', 'fail', `median range ${row.medianPct}% of price`) : Q.rule('median', row.basis === 'hl_p50' || row.basis === 'chosen' || row.basis === 'qlike', 'warn', 'no fitted ladder: the older median line is used'),
    row.used == null ? null : Q.rule('used', row.used <= 4, 'warn', `range used ${row.used} forecast median days`),
  ]);
}

/**
 * The forecast check on both median lines over scored days. days: [{ date, rows: [{ inst, hl (realised London-day high-low, % of the open) }],
 * instruments: that day's forecast instruments }]. Same rule as js/thesisReality.js rangeCheck (realised > the line).
 * -> { days, n, fitted { over, n, share }, older { over, n, share }, target 0.5, from, to } or null when nothing was scored.
 */
export function forecastCheck(days) {
  const out = { days: 0, fitted: { over: 0, n: 0 }, older: { over: 0, n: 0 }, target: 0.5, from: null, to: null };
  for (const d of [...(days ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)))) {
    let any = false;
    for (const r of d.rows ?? []) {
      if (!fin(r?.hl)) continue;
      const k = keyOf(d.instruments, r.inst), f = k ? d.instruments[k] : null; if (!f || f.stale) continue;
      if (fin(f.ladder_flat?.hl_p50) && f.ladder_flat.hl_p50 > 0) { out.fitted.n++; if (r.hl > f.ladder_flat.hl_p50) out.fitted.over++; any = true; }
      if (fin(f.hl_median) && f.hl_median > 0) { out.older.n++; if (r.hl > f.hl_median) out.older.over++; any = true; }
    }
    if (any) { out.days++; out.from ??= d.date; out.to = d.date; }
  }
  if (!out.days) return null;
  for (const k of ['fitted', 'older']) out[k].share = out[k].n ? r3(out[k].over / out[k].n) : null;
  return out;
}
const pc = v => `${Math.round(v * 100)}%`, nf = n => Number(n).toLocaleString('en-GB');
/** The one line for the screen: "forecast check: median exceeded on 54% of 1,809 market-days (target 50%) ...". '' when there is no check. */
export function checkText(c) {
  if (!c?.fitted?.n) return '';
  const older = c.older?.n ? `; the forecaster's older median line (the one the desk's vol check scores) was exceeded on ${pc(c.older.share)}: it runs wide` : '';
  return `forecast check: median exceeded on ${pc(c.fitted.share)} of ${nf(c.fitted.n)} market-days (target ${pc(c.target)}; ${c.days} days ${c.from} to ${c.to}, and markets move together on a day, so the independent sample is nearer the day count)${older}`;
}
const dmy = d => { const t = Date.parse(`${d}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : String(d ?? ''); };
/** The words every reader prints: "range used 79% of the forecast median day (high-low)", and the forecast's date. row: a rowOf() row or a
 *  market-live market ({ rangeUsed, rangeUsedOf }). */
export function usedText(row, { date = true } = {}) {
  const used = fin(row?.used) ? row.used : fin(row?.rangeUsed) ? row.rangeUsed : null; if (used == null) return '';
  const of = row.rangeUsedOf ?? row, fd = of.forecastDate, basis = of.basis, lw = tagWords(of.line, { short: !date });
  return `range used ${Math.round(used * 100)}% of the forecast median day (high-low)${date && fd ? `, forecast of ${dmy(fd)}` : ''}${lw ? ` (${lw})` : ''}${basis === 'qlike' ? ' (QLIKE lines)' : ''}${basis === 'hl_median' ? ' (older median line: no fitted ladder for this market)' : ''}`;
}
export const USED_TITLE = "Range used, the site's one definition: today's high minus low since 00:00 London, divided by the median daily high-low range for this market and day: the QLIKE per-line lines' median from 30 Dec 2026 (the fitted forecast median where they do not cover the market). 100% = the median day. How far, never which way.";

/**
 * The core store. in: { date (London date), live: { NAME: { open, hi, lo, at } }, latest: the forecast store ({ session_date, instruments }),
 * dated: the forecast store for `date` when latest has rolled on (or null), check: a forecastCheck() result or null, open: the FX week is open }.
 */
export function coreStore({ date, live = {}, latest = null, dated = null, check = null, open = true, qlike = null } = {}, now = Date.now()) {
  const ql = qlike?.session === date ? qlike.levels ?? {} : {}, qOf = name => { const v = ql[String(name).toUpperCase()]?.hl_p50; return fin(v) && v > 0 ? { pct: v, session: qlike.session } : null; };
  const fc = forecastFor(date, latest, dated), markets = {}, qItems = {};
  let newest = -Infinity;
  for (const [name, m] of Object.entries(live ?? {})) {
    const k = keyOf(fc.instruments, name), row = rowOf(name, m, k ? fc.instruments[k] : null, fc.date, fc.instruments ? null : fc.why, qOf(name)), qi = qualityOf(row, date);
    qItems[name] = qi;
    markets[name] = qi.status === 'fail' ? { ...row, used: null, usedPct: null, why: `withheld: ${qi.issues.filter(x => x.status === 'fail').map(x => x.why).join('; ')}` } : row;
    if (fin(m?.at)) newest = Math.max(newest, m.at);
  }
  const n = Object.values(markets).filter(r => r.used != null).length, ageMin = fin(newest) ? (now - newest) / 60e3 : null;
  const onChosen = Object.values(markets).some(r => r.basis === 'chosen'), onQ = Object.values(markets).some(r => r.basis === 'qlike'), DEF = onQ ? DEFINITION_QLIKE : onChosen ? DEFINITION_CHOSEN : DEFINITION, field = onChosen ? 'range_line.ladder.hl.p50' : 'ladder_flat.hl_p50';
  const why = [];
  if (!fc.instruments) why.push(fc.why);
  if (open && ageMin != null && ageMin > STALE_MIN) why.push(`the newest live price is ${Math.round(ageMin)} minutes old while the market is open`);
  if (!Object.keys(markets).length) why.push('the live layer holds no day yet');
  return envelope(DATASET, { quality: Q.summarise(qItems, { now }), ok: n > 0, version: VERSION, builtAt: new Date(now).toISOString(), asOf: fin(newest) ? new Date(newest).toISOString() : null,
    stale: why.length > 0, staleWhy: why.length ? why.join('; ') : null,
    sources: [{ id: '/api/market-live', label: 'The live layer\'s day: high and low from M1 bars since 00:00 London, then every live tick (OANDA mid)', asOf: fin(newest) ? new Date(newest).toISOString() : null, ageH: ageMin != null ? Math.round(ageMin / 6) / 10 : null },
      { id: fc.from === 'dated' ? `vol_forecast_${date}` : 'vol_forecast_latest', label: `Daily vol forecast${fc.date ? ` for ${fc.date}` : ''}: the fitted ladder's median high-low range (${field})`, asOf: latest?.computed_at && fc.from === 'latest' ? latest.computed_at : dated?.computed_at ?? null, ageH: null }],
    data: { date, definition: DEF, line: onQ ? { id: 'qlike', session: qlike.session, n: Object.values(markets).filter(r => r.basis === 'qlike').length, since: '2026-12-30' } : null, forecast: { date: fc.date, from: fc.from, field, why: fc.why ?? null }, n, markets,
      check: check ? { ...check, text: (onChosen ? 'the check below is of the older export line, the only one with a record here; ' : '') + checkText(check) } : null },
    notes: [DEF + '.', 'How far, never which way. Nothing is claimed about what a reading means for the rest of the day: the Evidence Book holds no validated figure keyed on range used alone (live-range-clock and day-recon-reach-range-used are NULL).',
      'The forecast check scores the fitted median (the line this number divides by) and the forecaster\'s older median line on the same market-days: a calibration description, not a pre-registered result.',
      'The River junction\'s base rates keep their own scale (the day\'s range over the median of the last sessions\' ranges, ADR): that table is pre-registered, so its figure is labelled, not changed.'] });
}
