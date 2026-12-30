// js/terminal/qlikeDay.js: ONE SET OF FORECAST LINES FOR EVERY PANEL (site map step 2, 2026-12-30). Owner, 30 Dec 2026: "use the qlike export lines as those have been
// through multiple levels of validation"; layout decision 2: the lines are set at midnight and held all day.
// The pure rule is js/terminal/forecastRecord.js qlikeLevels (the QLIKE per-line board, each line a % of the 00:00 London open). This file is the browser half: it holds the
// board once for the whole page and hands any panel a desk card whose lines are the QLIKE lines. The Pair page, its Morning sheet and the Chart tab read it, so they cannot
// disagree; any other tab can adopt it with one call:
//   const { card, qlike, why } = globalThis.deskQlike.cardOf('EURUSD', deskCard);     card.levels are today's QLIKE lines, or the card unchanged with the reason in words
// Nothing is computed twice and no forecast is changed: it only picks which stored lines a panel draws.
import { withQlike, qlikeLevels, lineDay } from './forecastRecord.js';

export const QLIKE_URL = '/api/vol-forecast/ladder-v2/qlike-today?track=cfd&day=today';
export const KEEP_MS = 5 * 60_000;
const LDN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
const fin = v => typeof v === 'number' && Number.isFinite(v);

/** The 00:00 London open the lines hang on: the live layer's, and only when its day is today (another day's open is not today's). */
export function openOf(live, market, day) {
  const m = live?.markets?.[market] ?? null;
  return m && fin(m.open) && (!live?.date || live.date === day) ? m.open : null;
}
/** What a panel says beside its lines: "QLIKE lines for 30 Dec, set at the 00:00 London open and held all day." or why another forecast stands in. */
export function linesNote(r, { market = 'this market', fallback = false } = {}) {
  if (r?.qlike || r?.ok) return `Forecast lines: the QLIKE lines for ${lineDay(r.card?.levels?.date ?? r.levels?.date)}, hung on the 00:00 London open and held all day. Each line comes from the method that scored best for that line. How far, never which way.`;
  return `${String(r?.why ?? 'the QLIKE lines are not here').replace(/^./, c => c.toUpperCase())}${fallback ? `, so ${market}'s lines here are the desk card's own (another forecast), drawn as that card dates them` : ''}.`;
}
/** The holder. getJson(url) -> the board; live() -> the live layer's payload; now() -> ms. */
export function createQlikeDay({ getJson, live = () => null, now = () => Date.now(), onChange = () => {} } = {}) {
  let board = null, at = 0, busy = null;
  const day = () => LDN.format(new Date(now()));
  const load = (force = false) => {
    if (busy) return busy;
    if (!force && board && now() - at < KEEP_MS && (board.session >= day() || now() - at < 60_000)) return Promise.resolve(board);
    busy = Promise.resolve().then(() => getJson(QLIKE_URL)).then(b => { const was = board?.session; if (b?.ok && b.session) { board = { session: b.session, levels: b.levels ?? {} }; at = now(); if (was !== board.session || !was) onChange(board); } return board; }).catch(() => board).finally(() => { busy = null; });
    return busy;
  };
  return {
    load, day, board: () => board,
    /** { ok, levels, covered, why } for one market, off the live 00:00 London open (or an open the caller holds). */
    levelsOf: (market, open = null) => qlikeLevels(board, market, open ?? openOf(live(), market, day()), day()),
    /** { card, qlike, covered, why }: the card with today's QLIKE lines, or unchanged with the reason. */
    cardOf: (market, card, open = null) => withQlike(card, board, market, open ?? openOf(live(), market, day()), day()),
  };
}
if (typeof document !== 'undefined' && !globalThis.deskQlike) {
  const getJson = async url => { const r = await fetch(url, { credentials: 'same-origin' }); return r.ok ? r.json() : null; };
  globalThis.deskQlike = createQlikeDay({ getJson, live: () => globalThis.liveLayer?.payload?.() ?? null, onChange: () => { try { dispatchEvent(new Event('qlikeday')); } catch { /* an old browser: the next live read redraws */ } } });
  globalThis.deskQlike.load();
  setInterval(() => { if (!document.hidden) globalThis.deskQlike.load(); }, KEEP_MS);
}
