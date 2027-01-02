// js/terminal/howFar.js: HOW FAR THE NEXT SESSION MAY GO, said first on Today, Pair and Options.
// Owner, 1 Jan 2027: "Why wait until tomorrow. Fix now", after a fresh reviewer of all 33 pages found that none of them led with it: the pages looked back at Thursday, while the size of a day is the
// part of the site that has tested best. A line in the boxes already there, not a new panel. The figures are the site's one set of forecast lines (js/terminal/qlikeDay.js): nothing is worked out here.
// HOW FAR, NEVER WHICH WAY. A market that has lately run past its own line too often says so (core line-record, the last 60 sessions). Pure but for the page's own board. Tested in howFar.test.mjs.
import { distText } from './pairLead.js';
import { instLabel } from './commandCore.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), pc = v => `${v.toFixed(2)}%`;
export const MAIN = Object.freeze(['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'GOLD', 'SPX500', 'WTI']), LOW = 68, MIN_DAYS = 40;
/** The sizes to quote, or null. board = { session, levels }; live = /api/market-live. While the markets trade: today's own. While they are shut: only a forecast made for a later day than the prices
 *  are from, so a finished day's forecast is never offered as the next one's. */
export function sizeOf(id, board, live, lines = null) {
  const L = board?.levels?.[id], s = board?.session; if (!fin(L?.hl_p50) || !fin(L?.hl_p75) || !s || !live?.date) return null;
  const open = live.open !== false && s === live.date; if (!open && !(live.open === false && s > live.date)) return null;
  const c = (lines?.per ?? []).find(x => x.name === id)?.last?.hl75; return { p50: L.hl_p50, p75: L.hl_p75, open, last: live.markets?.[id]?.last ?? null, held: c?.n >= MIN_DAYS && fin(c.cov) ? c.cov : null, n: c?.n ?? 0 };
}
/** One market: "Next session: a normal day covers about 0.52% (55 pips) from high to low. On three days in four it stays inside 0.67% (71 pips)." '' when there is nothing to quote. */
export function farSay(id, board, live, lines = null) {
  const z = sizeOf(id, board, live, lines); if (!z) return ''; const d = v => (fin(z.last) ? ` (${distText(id, z.last * v / 100)})` : ''), wide = fin(z.held) && z.held < LOW;
  return `${z.open ? 'A normal day' : 'Next session: a normal day'} covers about ${pc(z.p50)}${d(z.p50)} from high to low. ${wide ? `The forecast for a big day is ${pc(z.p75)}${d(z.p75)}, but it has run past that more often than it should: it stayed inside on ${Math.round(z.held)}% of the last ${z.n} days, not 75%.` : `On three days in four it should stay inside ${pc(z.p75)}${d(z.p75)}.`}`;
}
/** The main markets in one line for Today, and which of them have been running wider than their lines. */
export function farLine(board, live, lines = null, ids = MAIN) {
  const xs = ids.map(id => ({ id, n: instLabel(id), z: sizeOf(id, board, live, lines) })).filter(x => x.z); if (xs.length < 3) return ''; const and = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`), w = xs.filter(x => fin(x.z.held) && x.z.held < LOW);
  return `${xs[0].z.open ? 'A normal day, high to low' : 'A normal next session, high to low'}: ${and(xs.map(x => `${x.n} ${pc(x.z.p50)}`))}.${w.length ? ` ${and(w.map(x => x.n))} ${w.length > 1 ? 'have' : 'has'} been running wider than forecast lately.` : ''} This is how far, not which way.`;
}
/** The page's own board and story inputs, for the three views. */
export const boardNow = () => { try { return globalThis.deskQlike?.board?.() ?? null; } catch { return null; } };
