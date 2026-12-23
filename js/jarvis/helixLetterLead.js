// js/jarvis/helixLetterLead.js: ONE LEAD, and ONE MOVE TOLD ONCE, for the Helix Letter (owner 2026-12-23). The evening issue of 23 December opened on three different things:
// the cover said US GDP (in line), the first line the FTSE (1.2 times its usual day) and "the move of the day" sterling, while crude oil had moved 1.9 times its usual day.
//   moveGroups(markets)   today's big movers with those that are ONE move put together (three New Zealand dollar pairs are one story, as on Helix Live), biggest first
//   leadOf(markets)       the first of them, with a plain headline: what the cover, the index and the Editor all start from when no Editor headline exists
//   unusualRows(scan)     "how unusual is this?" against the same time of day on the days the live scan holds (js/terminal/helixLiveProducer.js unusual)
//   sinceLast(prev, e)    what the last issue said to watch, for the follow-up Gartman's letter always carried
// Facts only: a group says markets moved together, never that one drove the other. Pure. Tested in helixLetterLead.test.mjs.
import { unusual } from '../terminal/helixLiveProducer.js';
const fin = Number.isFinite, CCY = /^(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)$/;
const NAME = { USD: 'The US dollar', EUR: 'The euro', GBP: 'Sterling', JPY: 'The yen', AUD: 'The Australian dollar', NZD: 'The New Zealand dollar', CAD: 'The Canadian dollar', CHF: 'The Swiss franc' };
const FAMILY = { WTI: 'Crude oil', BRENT: 'Crude oil', NQ: 'US shares', SPX500: 'US shares', US30: 'US shares', US2000: 'US shares', DE30: 'European shares', UK100: 'European shares', FR40: 'European shares', EU50: 'European shares', SOYBEAN: 'Farm goods', CORN: 'Farm goods', WHEAT: 'Farm goods' }, PLURAL = /shares|goods/;
export const BIG = 0.8;      // of a usual day: smaller moves are not a story
const pct = v => `${Math.abs(v) >= 1 ? Math.abs(v).toFixed(1) : Math.abs(v).toFixed(2)}%`;

export function moveGroups(markets, n = 5) {
  const all = (markets ?? []).filter(m => m?.key && fin(m.x) && fin(m.oc)), big = all.filter(m => Math.abs(m.x) >= BIG).sort((a, b) => Math.abs(b.x) - Math.abs(a.x)), used = new Set(), out = [];
  for (const top of big) {
    if (used.has(top.key) || out.length >= n) continue;
    const s = Math.sign(top.x), c = CCY.exec(top.key), fam = FAMILY[top.key]; let g = [top], who = null, dir = s;
    if (c) {      // the currency that explains more of the other big movers owns the move
      const side = (k, m) => { const q = CCY.exec(m.key); return q ? (q[1] === k ? 1 : q[2] === k ? -1 : 0) * Math.sign(m.x) : 0; };
      const pick = [[c[1], s], [c[2], -s]].map(([k, d]) => ({ k, d, ms: big.filter(m => !used.has(m.key) && side(k, m) === d), n: all.filter(m => side(k, m) === d).length, of: all.filter(m => CCY.exec(m.key) && side(k, m) !== 0).length })).sort((a, b) => b.ms.length - a.ms.length || b.n - a.n)[0];
      if (pick.ms.length >= 2) { g = pick.ms; who = NAME[pick.k]; dir = pick.d; }
    } else if (fam) { const ms = big.filter(m => !used.has(m.key) && FAMILY[m.key] === fam && Math.sign(m.x) === s); if (ms.length >= 2) { g = ms; who = fam; } }
    g.forEach(m => used.add(m.key));
    out.push({ who: who ?? top.name, grouped: g.length > 1, up: dir > 0, x: Math.abs(top.x), top: { key: top.key, name: top.name, oc: top.oc, x: top.x }, markets: g.map(m => ({ key: m.key, name: m.name, oc: m.oc, x: m.x })) });
  }
  return out;
}
/** The lead: { headline, line, ...group } or null on a day with nothing at 0.8 of a usual day. `when` is 'today' or 'overnight'. */
export function leadOf(markets, when = 'today') {
  const g = moveGroups(markets, 1)[0]; if (!g) return null; const t = g.top, plural = PLURAL.test(g.who), fx = CCY.test(t.key);
  const verb = g.up ? (plural ? 'rise' : 'rises') : plural ? 'fall' : 'falls';
  const headline = g.grouped && fx ? `${g.who} is ${g.up ? 'up' : 'down'} against ${g.markets.length} currencies` : plural ? `${g.who} ${verb}, led by ${t.name}, ${g.up ? 'up' : 'down'} ${pct(t.oc)}` : `${g.who} ${verb} ${pct(t.oc)}`;
  return { ...g, headline, line: `The biggest move ${when} for its size: ${t.name} ${t.oc > 0 ? 'up' : 'down'} ${pct(t.oc)}, ${Math.abs(t.x).toFixed(1)} times its usual day${g.grouped ? `, part of the same move as ${g.markets.filter(m => m.key !== t.key).slice(0, 3).map(m => m.name).join(', ')}` : ''}.` };
}
/** [{ key, name, text, rare }] for the markets whose day is unusual by this time, rarest first. scan = /api/core/live-scan. */
export function unusualRows(scan, label = k => k, n = 4) {
  return Object.entries(scan?.ok === false ? {} : scan?.markets ?? {}).map(([key, m]) => ({ key, m, u: unusual(m) })).filter(r => r.u).sort((a, b) => b.u.rare - a.u.rare || Math.abs(b.m.z ?? 0) - Math.abs(a.m.z ?? 0)).slice(0, n).map(r => ({ key: r.key, name: label(r.key), text: r.u.text, rare: r.u.rare }));
}
/** What the previous issue asked readers to watch: { from, said: 'this morning' | 'last night' | 'last time', items: [{ title, watch }] } or null. prevFields = that issue's edit. */
export function sinceLast(prevFields, prev, e) {
  const items = (prevFields?.three ?? []).filter(t => t?.watch).slice(0, 3).map(t => ({ title: t.title, watch: t.watch })); if (!items.length || !prev?.date) return null;
  const said = prev.date === e.date && prev.part === 'morning' ? 'this morning' : prev.part === 'evening' && Date.parse(e.date) - Date.parse(prev.date) === 864e5 ? 'last night' : 'last time';
  return { from: `${prev.date}-${prev.part}`, said, items };
}
