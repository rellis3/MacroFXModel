// js/core/nextSession.js: CORE BRAIN, layer 4 read. THE NEXT SESSION for one market while the markets are shut: which day, how far it usually goes, and what is due in it.
// Panel review, 1 Jan 2027: on a closed day the Morning sheet said "none today", Days like today described a day with no session, and the Level engine printed "n/a" twelve times.
// Nothing is worked out twice: the sizes are the site's one set of forecast lines (js/terminal/howFar.js sizeOf, so a finished day's forecast is never offered as the next one's), the releases are the one
// calendar's. How far, never which way. Pure: no fetch, no clock. Tested in nextSession.test.mjs.
import { boardClosed } from '../marketCalendars.js';
import { sizeOf } from '../terminal/howFar.js';
import { ccysOf, evCcy } from './marketCcys.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), DAY = 864e5, lon = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const noSession = d => [0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay()) || !!boardClosed(d);
/** The date itself when the board trades that day, else the next date it does. */
export function sessionOnOrAfter(date) { let d = date; for (let n = 0; n < 10 && noSession(d); n++) d = new Date(Date.parse(`${d}T12:00:00Z`) + DAY).toISOString().slice(0, 10); return d; }
/** board = { session, levels } (js/terminal/qlikeDay.js board()); live = /api/market-live; rows = core event-calendar rows. -> { day, last, p50, p75 (in % of price), events } or null while the markets trade. */
export function nextSession(market, { board = null, live = null, rows = [], now }) {
  if (live?.open !== false || /^(BTC|ETH)/.test(market)) return null; const today = lon(now), day = sessionOnOrAfter(live.date === today ? new Date(Date.parse(`${today}T12:00:00Z`) + DAY).toISOString().slice(0, 10) : today), z = board?.session === day ? sizeOf(market, board, live) : null, ccys = ccysOf(market);
  const seen = new Set(), events = (rows ?? []).map(e => ({ ...e, cc: evCcy(e) })).filter(e => ccys.includes(e.cc) && fin(e.ms) && lon(e.ms) === day && e.kind !== 'holiday' && (e.tier === 1 || e.tier === 2)).sort((a, b) => a.ms - b.ms).filter(e => { const k = `${e.cc}|${e.ms}|${e.event}`; return !seen.has(k) && seen.add(k); })
    .map(e => ({ ms: e.ms, ccy: e.cc, name: String(e.label ?? e.event ?? ''), high: e.tier === 1, estimate: e.estimate ?? null, prev: e.prev ?? null, sure: e.certainty !== 'expected' }));
  return { day, last: live.markets?.[market]?.last ?? null, p50: z?.p50 ?? null, p75: z?.p75 ?? null, events };
}
export const nextDayText = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
