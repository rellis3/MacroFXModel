// js/terminal/forecastRecord.js: the site's forecast OF RECORD for how far the day reaches, read in one place (site review 2026-12-29: the Pair ladder printed EUR/USD
// "high p75" at 1.07091 and the Chart 1.07151, two methods under one name).
//
// Which one is of record: the desk card's lines. They are the "chosen" forecast (the one that won the written-down comparison in forge/FORECAST_PICK_PREREG.md and the one the
// forward scorecard marks each day), or the standard forecast on the few markets the chosen one does not cover, hung on the 00:00 London open and frozen at the morning run.
// The best-per-line set is a VARIANT: each line from the method that scored best for that line. It stays on the Chart behind its own switch and says so in its labels.
// Nothing here computes a forecast: the prices are the ones the desk run stored. Pure: no fetch, no DOM. Tested in js/terminal/forecastRecord.test.mjs.
import { boardClosed } from '../marketCalendars.js';
const fin = v => typeof v === 'number' && Number.isFinite(v);

export const VARIANT_WORD = 'variant';
const LDN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
const LDN_DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long' }), LDN_DM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
/** The London date a live read belongs to: its own price time (so a shut market keeps its last day), else the clock. */
export const readDay = (m, now = Date.now()) => LDN.format(new Date(fin(m?.at) ? m.at : now));
/**
 * THE ONE RULE for forecast lines of an earlier day (2026-12-29). Between midnight and the morning desk run the page still holds the last run's card, so "nearest level" named a line
 * drawn from yesterday's open. levels.date (stamped from the desk run) against the day of the live read: null = the lines are that day's, else the words that date them
 * ("yesterday's forecast", "Friday's forecast", "forecast of 21 Dec"). mergedLevels greys such lines and nearestLevels never picks one.
 */
export function oldForecast(levels, m, now = Date.now()) {
  const d = levels?.date, day = readDay(m, now); if (!d || !(d < day)) return null;
  const at = new Date(`${d}T12:00:00Z`), n = Math.round((Date.parse(`${day}T12:00:00Z`) - at) / 864e5);
  return n === 1 ? 'yesterday\'s forecast' : n < 7 ? `${LDN_DAY.format(at)}'s forecast` : `forecast of ${LDN_DM.format(at)}`;
}
/** "29 Dec": the day stamp of an earlier run's lines, as every tag and label prints it. */
export const lineDay = date => (/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? '')) ? LDN_DM.format(new Date(`${date}T12:00:00Z`)) : '');
/** What stands beside an earlier day's lines, on every surface that draws them (the asset cards, the Pair chart, the Chart tab, the live gamma chart). */
export const oldLinesNote = date => `Greyed forecast lines: ${lineDay(date)}'s, drawn from that day's open and kept to look at. Today's come with the morning desk run, about 06:55 London on a weekday.`;
const QS = ['p50', 'p75', 'p90'];
/** The name of the forecast behind a card's lines, as the ladder and the chart both print it. */
export const recordFamily = levels => (levels?.source === 'qlike' ? 'QLIKE' : levels?.source === 'plain' ? 'standard forecast' : levels?.source === 'chosen' ? 'chosen forecast' : 'card forecast');

/**
 * THE TERMINAL'S FORECAST LINES ARE THE QLIKE PER-LINE LINES (owner, 26 Nov 2026 and again 30 Dec 2026: "use the qlike export lines as those have been through multiple levels
 * of validation"). board = the answer of /api/vol-forecast/ladder-v2/qlike-today?track=cfd ({ session, levels: { MARKET: { oh_p50 ... ol_p90, hl_p50 ... } } }, each a % of the
 * open); open = the market's 00:00 London open of `day`. The lines are set once for the session and held all day (they move only if the open is read again).
 * -> { ok, levels, why }. levels has the desk card's shape ({ open, up: { p50, p75, p90 }, down, source: 'qlike', date }), so every reader of a card's lines (the ladder, the
 * nearest levels, the charts, "line reached") reads these with no second calculation; close and medianPct carry the board's other lines. Not ok says why in plain words:
 * a market the board does not cover is NAMED, never filled from another forecast without saying so.
 */
export function qlikeLevels(board, market, open, day) {
  const k = String(market ?? '').toUpperCase(), q = board?.levels?.[k] ?? null;
  if (!board?.session) return { ok: false, levels: null, covered: null, why: 'the QLIKE lines have not answered yet' };
  if (day && board.session !== day) return { ok: false, levels: null, covered: !!q, why: `the QLIKE lines held are for ${lineDay(board.session)}, not for ${lineDay(day)}` };
  if (!q || !fin(q.oh_p50) || !fin(q.ol_p50)) return { ok: false, levels: null, covered: false, why: 'the QLIKE lines do not cover this market' };
  if (!fin(open) || !(open > 0)) return { ok: false, levels: null, covered: true, why: boardClosed(day) ? 'the markets are shut today, so there are no new lines' : 'there is no price from today yet' };
  const side = (a, sgn) => Object.fromEntries(QS.filter(x => fin(q[`${a}_${x}`])).map(x => [x, open * (1 + sgn * q[`${a}_${x}`] / 100)]));
  return { ok: true, covered: true, why: '', levels: { open, up: side('oh', 1), down: side('ol', -1), close: { up: side('cup', 1), down: side('cdn', -1) }, medianPct: fin(q.hl_p50) ? q.hl_p50 : null,
    rangePct: { p50: q.hl_p50 ?? null, p75: q.hl_p75 ?? null, p90: q.hl_p90 ?? null }, source: 'qlike', date: board.session, builtFrom: q.asof ?? null } };
}
/** A desk card with the QLIKE lines in place of its own, or the card as it was with the reason (r.why) when they cannot stand in. Nothing else on the card changes. */
export function withQlike(card, board, market, open, day) {
  const r = qlikeLevels(board, market, open, day);
  return r.ok ? { card: { ...(card ?? {}), levels: r.levels }, qlike: true, why: '' } : { card: card ?? null, qlike: false, covered: r.covered, why: r.why };
}
/** The record's lines for a card's `levels`: [{ id, q, side, label: 'high p50', full: 'chosen forecast high p50', price }]. The ids are the ones the "line reached" marks read. */
export function recordLines(levels) {
  const out = [], fam = recordFamily(levels);
  for (const q of QS) for (const [side, word, k, src] of [[1, 'high', 'oh', levels?.up], [-1, 'low', 'ol', levels?.down]]) {
    if (fin(src?.[q])) out.push({ id: `ql:${k}_${q}`, q, side, label: `${word} ${q}`, full: `${fam} ${word} ${q}`, price: src[q], kind: 'ql', tone: 'gold' });
  }
  return out;
}

/**
 * The record for a chart of one market on one day. card: the desk card; runDate: the desk run's own date (YYYY-MM-DD); day: the London session date on the chart.
 * { ok, lines, family, date, why, old }: not ok when the card has no lines or the run is another day's, and `why` says which, in words. old = an EARLIER day's lines, each
 * labelled with its date ("29 Dec high p50"), for a chart to draw greyed (2026-12-30: Pair drew them at full strength as today's, the Chart tab drew a stand-in instead).
 */
export function recordFor(card, runDate, day) {
  const lines = recordLines(card?.levels), family = recordFamily(card?.levels);
  if (!lines.length) return { ok: false, lines: [], old: [], family, date: runDate ?? null, why: 'the desk card for this market carries no forecast lines' };
  if (!runDate || runDate !== day) return { ok: false, lines: [], old: runDate && runDate < day ? lines.map(l => ({ ...l, label: `${lineDay(runDate)} ${l.label}`, full: `${lineDay(runDate)} ${l.full}` })) : [], family, date: runDate ?? null, why: runDate ? `the desk run on the page is dated ${runDate}, not today` : 'no desk run is loaded yet' };
  return { ok: true, lines, old: [], family, date: runDate, why: '' };
}
