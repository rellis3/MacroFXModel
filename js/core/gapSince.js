// js/core/gapSince.js: CORE BRAIN, layer 3 helper. WHAT ONE SIDE OF A YIELD GAP HAS DONE SINCE THE DAY THE GAP STOPS.
// Panel review, 1 Jan 2027: the euro's gap ended on 30 Dec, so the card called the month ordinary and never mentioned the 0.15-point jump in US yields on the 31st. The gap itself is never
// stretched: two figures of different days are not subtracted. The newer leg is said beside it with its own date, and what the gap would be if the other leg had not moved is marked as that.
// rr = core rates-read. Pure. Tested in gapSince.test.mjs.
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** -> [{ ccy, bp, level, from, to, side (+1 helps the base), would }] for each leg with an official figure later than the gap's own day. [] when both stop together. */
export function legsSince(rr, pair) {
  const g = rr?.data?.pairs?.[pair]; if (!g?.ok || !g.legs || !g.date) return [];
  return [[g.legs.a, 1], [g.legs.b, -1]].map(([l, s]) => { const y = rr.data.ccys?.[l?.ccy]?.y2, n = y?.newest; if (!n?.date || n.estimated || n.date <= g.date || !fin(n.level) || !fin(l.level)) return null; const bp = Math.round((n.level - l.level) * 1000) / 10; return { ccy: l.ccy, bp, level: n.level, from: g.date, to: n.date, side: s * Math.sign(bp), would: Math.round((g.bp + s * bp) * 10) / 10 }; }).filter(Boolean);
}
const WHO = { USD: 'US', EUR: 'euro-area', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', CAD: 'Canadian', AUD: 'Australian', NZD: 'New Zealand' }, dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** "Since then the US 2-year yield has risen 0.15 points to 4.98% (31 Dec). The euro-area figure for that day is not out, so the gap is not final: about 1.97 points if it did not move." '' when nothing is newer. */
export function sinceSay(rr, pair) {
  const x = legsSince(rr, pair).sort((a, b) => Math.abs(b.bp) - Math.abs(a.bp))[0]; if (!x || Math.abs(x.bp) < 3) return ''; const g = rr.data.pairs[pair], o = g.legs.a.ccy === x.ccy ? g.legs.b.ccy : g.legs.a.ccy;
  return `Since ${dm(x.from)} the ${WHO[x.ccy]} 2-year yield has ${x.bp > 0 ? 'risen' : 'fallen'} ${(Math.abs(x.bp) / 100).toFixed(2)} points to ${x.level.toFixed(2)}% (${dm(x.to)}). The ${WHO[o]} figure for that day is not out: if it did not move, the gap is about ${(Math.abs(x.would) / 100).toFixed(2)} points, not ${(Math.abs(g.bp) / 100).toFixed(2)}.`;
}
