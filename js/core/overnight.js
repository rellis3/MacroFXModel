// js/core/overnight.js: what happened while London slept, as eight tiles (2026-12-29), for the strip on Today (js/terminal/overnightView.js).
//   stripOf({ ml, ll, refs, now })  one entry per market, in the desk's order, each from the route that owns the figure:
//        S&P 500, Nasdaq, DAX, gold, WTI, Bitcoin   /api/market-live: price, change since 00:00 London, the day's path
//        DXY                                        the same live prices through the one DXY formula (js/core/dollarRead.js dxyLive)
//        US 10-year                                 /api/live-layer yields: measured from the last bond close (22:00 London), because no feed here holds a 00:00 yield, and it says so
//        Asia range                                 core session-refs asia0006 (00:00 to 06:00 London), for the markets it holds, never one worked out here
//   largestOf(tiles)   the largest move of the strip against its own normal day (the live layer's u), so Bitcoin does not lead every morning on per cent alone
//   headlineOf(top, moved, date)  the cause the What moved engine credits for that market today, by the engine's own rule, or null with the reason
// No fetch, no store, no second calculation. Pure; now is passed in.
import { dxyLive } from './dollarRead.js';

export const VERSION = 'core-overnight-1';
const fin = v => typeof v === 'number' && Number.isFinite(v);
export const STRIP = [['SPX500', 'S&P 500'], ['NQ', 'Nasdaq 100'], ['DE30', 'DAX'], ['US10Y', 'US 10-year'], ['DXY', 'DXY'], ['GOLD', 'Gold'], ['WTI', 'WTI oil'], ['BTCUSD', 'Bitcoin']];
export const STALE_MS = 20 * 60_000;
const lonDate = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date(ms));

/** The Asia range of one market and where the price is against it. null when the core does not hold it for this day. */
export function asiaOf(refs, id, last, date) {
  const d = refs?.data ?? refs, r = d?.instruments?.[id], a = r?.asia0006;
  if (!a || !fin(a.high) || !fin(a.low) || (r.date ?? d.date) !== date) return null;
  // a range still forming is read a few minutes behind the live price: the price now is part of it (2026-12-30: gold 3,556 over "Asia so far 3,531 to 3,554")
  if (r.partial?.asia0006 && fin(last)) return { high: Math.max(a.high, last), low: Math.min(a.low, last), partial: true, where: 'inside it' };
  return { high: a.high, low: a.low, partial: !!r.partial?.asia0006, where: !fin(last) ? null : last > a.high ? 'above it' : last < a.low ? 'below it' : 'inside it' };
}

export function stripOf({ ml, ll, refs, now } = {}) {
  const M = ml?.markets ?? {}, date = ml?.date ?? null;
  return STRIP.map(([id, name]) => {
    if (id === 'US10Y') {
      const y = ll?.yields, r = (y?.rows ?? []).find(x => x.key === 'us10y'), at = Date.parse(r?.asOf ?? ''), ref = Date.parse(y?.refAt ?? '');
      if (!r || !fin(r.implied)) return { id, name, ok: false, why: ll === undefined ? 'waiting for the live bond feed (up to two minutes on a first read)' : 'the live bond feed did not answer; asked again every minute' };
      // the bond market is shut until after midnight: its last price is the close itself, so a 0.0 would be a move nobody made
      const shut = !!r.closed || (fin(at) && fin(ref) && at <= ref);
      return { id, name, ok: true, bp: true, last: r.implied, chg: shut ? null : r.deltaBp, at: fin(at) ? at : null, from: fin(ref) ? ref : null, shut, asia: null, path: null };
    }
    if (id === 'DXY') { const d = dxyLive(M); return d.ok ? { id, name, ok: true, last: d.last, chg: d.chgPct, at: d.at, stale: now - d.at > STALE_MS, asia: null, path: null } : { id, name, ok: false, why: d.why }; }
    const m = M[id]; if (!fin(m?.last) || !fin(m?.chgPct)) return { id, name, ok: false, why: 'no live price yet' };
    const stale = fin(m.at) && now - m.at > STALE_MS;
    // a price from before today's 00:00 is not a move since 00:00
    if (fin(m.at) && date && lonDate(m.at) !== date) return { id, name, ok: true, last: m.last, chg: null, at: m.at, stale: true, asia: null, path: null };
    return { id, name, ok: true, last: m.last, open: m.open, chg: m.chgPct, u: fin(m.nowU) ? m.nowU : null, at: m.at ?? null, stale, asia: asiaOf(refs, id, m.last, date), path: m.path ?? null };
  });
}

/** Only the markets with a normal day of their own on the live layer can be ranked: DXY and the 10-year have none. */
export function largestOf(tiles) { return tiles.filter(t => t.ok && fin(t.u) && fin(t.chg)).sort((a, b) => Math.abs(b.u) - Math.abs(a.u))[0] ?? null; }

/** moved = /api/moved-why (undefined = still loading). Its own rule for a credited cause: it was out at the biggest part of the move and not against it, or the market moved after it. */
export function headlineOf(top, moved, date) {
  if (!top || moved === undefined) return { cause: null, why: null };
  const s = moved?.session;
  if (!moved?.ok) return { cause: null, why: 'What moved did not answer' };
  // late in the evening its last full day is the strip's own day, so the date decides, not the mode
  if (s?.date !== date) return { cause: null, why: `What moved still covers the last full day${s?.date ? ` (${s.date})` : ''}: it takes up today once the session is four hours old` };
  const x = (moved.movers ?? []).find(r => r.id === top.id);
  if (!x) return { cause: null, why: 'it is not among the ten largest moves What moved explains' };
  const c = (x.causes ?? []).find(k => (k.timing === 'at the move' && !k.against) || k.timing === 'the market moved after it');
  return c ? { cause: { text: c.text, time: c.time ?? null, timing: c.timing, chance: fin(x.chance) ? x.chance : null }, why: null } : { cause: null, why: 'What moved names no cause at the time of the move' };
}
