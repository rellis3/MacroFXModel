// js/terminal/helixLiveProducer.js: the PRODUCER of Helix Live (pure). Owner, 2026-12-23: "lets do it" to: how unusual is this; one story, not ten alerts;
// a live scorecard; and a timeline of the day. Runs on the server (js/helixLiveRecorder.js) so the day is complete whoever is watching, and in the browser.
//
//   unusual(m)            the plain words for how rare a market's reading is against the SAME TIME OF DAY on the days the scan holds (about three weeks)
//   produce(events, st)   one item per market a pass, and one STORY when three or more markets that share a currency (or the stock indices, or oil) move the same
//                         way inside fifteen minutes. It says what moved, in what order, and what was published just before; never that one caused the other
//   outcomeOf(item, ...)  the hour after: how big the move was beside that market's usual hour from the same clock time, and whether price carried on
//   tally(rows)           the scorecard. The benchmark is built in: against a median hour, "bigger than usual" is a coin toss (50%), and so is "carried on"
//   clusters(items, ...)  the timeline's dots
// DESCRIPTION ONLY. The scorecard is a running count of a live feed, not a registered study: alerts cluster on busy days, so it says how many days too.
import { marketName, plainCurrency, spokenName } from './jarvisNames.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), MIN = 60_000;
export const STORY_MIN = 3, WINDOW = 15 * MIN, STORY_LIVE = 45 * MIN, HOUR = 60 * MIN, THIN = 30, THIN_DAYS = 10;
export const KIND_LABEL = { stretch: 'Stretched from VWAP', home: 'Back at VWAP', near: 'Close to a level', through: 'Through a level', ema: 'EMA cross', cross: 'Big move from the open', line: 'Forecast line touched', back: 'Move given back', story: 'Several markets at once', release: 'Data release', news: 'Headline', tape: 'Risk tape change' };
/** Which switch an item belongs to. */
export const famOf = it => it?.fam ?? ({ news: 'news', release: 'data', follow: 'data', stock: 'stocks', story: 'story' }[it?.kind] ?? 'moves');

export function unusual(m) {
  const say = (r, none, few) => (!r ? null : r.more === 0 ? { text: `${none} in ${r.n} trading days`, rare: 2 } : r.more <= Math.max(1, Math.floor(r.n * 0.12)) ? { text: `${few} on only ${r.more} of the last ${r.n} trading days`, rare: 1 } : null);
  const a = say(m?.rank?.z, 'The furthest from VWAP by this time of day', 'Further from VWAP by now'), b = say(m?.rank?.rng, 'The widest range by this time of day', 'A wider range by now');
  if (a && Math.abs(m.z ?? 0) < 1) return b;
  return a && b ? (b.rare > a.rare ? b : a) : a ?? b;
}

/** Which way the market in an event went: 1, -1 or 0 (no way to say). */
export function dirOf(e) {
  const d = e?.data ?? {};
  if (e?.kind === 'stretch' || e?.kind === 'cross') return ['up', 'above'].includes(d.side) ? 1 : ['down', 'below'].includes(d.side) ? -1 : 0;
  if (e?.kind === 'through') return d.dir === 'above' ? 1 : -1;
  if (e?.kind === 'ema') return d.dir === 'up' ? 1 : -1;
  if (e?.kind === 'line') return String(d.line).startsWith('up') ? 1 : -1;
  if (e?.kind === 'near') return fin(d.l?.dist) ? Math.sign(d.l.dist) : 0;
  return 0;
}
const INDEX = new Set(['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100']), OILS = new Set(['WTI', 'BRENT']), MOVES = new Set(['stretch', 'cross', 'through', 'line']);
const CCY = /^(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)$/;
/** The drivers a one-market move could belong to: [[key, direction of that driver]]. */
export function driversOf(inst, dir) {
  const m = CCY.exec(inst ?? ''); if (!dir) return [];
  return m ? [[m[1], dir], [m[2], -dir]] : INDEX.has(inst) ? [['INDICES', dir]] : OILS.has(inst) ? [['CRUDE', dir]] : [];
}
const subject = k => (k === 'INDICES' ? 'stock indices' : k === 'CRUDE' ? 'crude oil' : `the ${plainCurrency(k)}`);
const cap = s => s[0].toUpperCase() + s.slice(1), hhmm = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
const need = k => (k === 'CRUDE' ? 2 : STORY_MIN);

export const freshState = () => ({ recent: [], stories: {}, prints: [] });
/**
 * events: [{ e: the raw event, item: its broadcast line }] of one pass. Returns { items, updates, state }: items to put on air, and stories already told
 * that grew (same id, more members). A market's several events in one pass become its strongest one, with the others named under it.
 */
export function produce(events, state, now, { scan = null } = {}) {
  const st = { recent: state.recent.filter(r => now - r.at < WINDOW), stories: Object.fromEntries(Object.entries(state.stories).filter(([, s]) => now - s.last < STORY_LIVE)), prints: state.prints.filter(p => now - p.at < 30 * MIN) }, items = [], updates = [], by = new Map();
  for (const x of events) { if (!x?.item) continue; const k = x.e.inst ? `m|${x.e.inst}` : `x|${x.item.id}`; if (by.has(k)) by.get(k).push(x); else by.set(k, [x]); }
  const singles = [...by.values()].map(g => {
    g.sort((a, b) => b.item.pri - a.item.pri); const { e, item } = g[0], rest = [...new Set(g.slice(1).map(x => x.item.kicker.toLowerCase()))], u = e.inst ? unusual(scan?.markets?.[e.inst]) : null;
    return { e, item: { ...item, inst: e.inst ?? null, dir: dirOf(e), ...(rest.length ? { also: rest } : {}), ...(u ? { rare: u.rare, unusual: u.text, pri: item.pri + (u.rare === 2 ? 8 : 3) } : {}) } };
  });
  for (const s of singles) { const h = s.item; if (h.kind === 'release' || (h.kind === 'news' && h.pri >= 90)) st.prints.push({ at: h.at, title: h.headline, keys: h.kind === 'release' ? [s.e.ccy] : s.e.data?.keys ?? [] }); }
  for (const s of singles) if (s.e.inst && MOVES.has(s.e.kind) && s.item.dir) st.recent.push({ at: now, inst: s.e.inst, dir: s.item.dir, id: s.item.id, headline: s.item.headline });
  // one story per driver and direction, the driver with the most different markets first; a market is told once
  const pool = {}; for (const r of st.recent) for (const [k, d] of driversOf(r.inst, r.dir)) { const g = (pool[`${k}|${d}`] ??= new Map()); if (!g.has(r.inst)) g.set(r.inst, r); }
  const told = new Set();
  for (const [key, g] of Object.entries(pool).sort((a, b) => b[1].size - a[1].size)) {
    const [k, d] = key.split('|'), open = st.stories[key], mem = [...g.values()].filter(r => !told.has(r.id)).sort((a, b) => a.at - b.at); if (!open && mem.length < need(k)) continue;
    const have = new Set(open?.members.map(m => m.inst) ?? []), fresh = mem.filter(m => !have.has(m.inst)); mem.forEach(m => told.add(m.id)); if (open && !fresh.length) continue;
    const members = [...(open?.members ?? []), ...fresh].map(({ at, inst, dir, id, headline }) => ({ at, inst, dir, id, headline })), first = members[0], up = +d > 0, plural = k === 'INDICES', lead = open?.lead ?? st.prints.filter(p => p.at <= first.at + 2 * MIN && (p.keys.includes(k) || (k === 'INDICES' && p.keys.includes('EQUITIES')) || (k === 'CRUDE' && p.keys.includes('OIL')))).at(-1) ?? null;
    const names = members.map(m => marketName(m.inst)), item = { id: open?.id ?? `story|${key}|${now}`, kind: 'story', fam: 'story', pri: 84, at: open?.at ?? now, focus: first.inst, inst: null, dir: 0, scene: 'chart', driver: k, members, kicker: 'ONE MOVE, MANY MARKETS',
      headline: `${cap(subject(k))} ${plural ? 'are' : 'is'} ${up ? (plural || k === 'CRUDE' ? 'rising' : 'strengthening') : plural || k === 'CRUDE' ? 'falling' : 'weakening'}: ${members.length} markets at once`, sub: `first ${names[0]} at ${hhmm(first.at)}, then ${names.slice(1, 4).join(', ')}${names.length > 4 ? ` and ${names.length - 4} more` : ''}${lead ? ` · ${Math.max(0, Math.round((first.at - lead.at) / MIN))} min after: ${lead.title}` : ''}`,
      say: `${cap(subject(k))} ${plural ? 'are' : 'is'} moving across ${members.length} markets at once. ${cap(spokenName(first.inst))} went first, then ${spokenName(members[1]?.inst ?? first.inst)}.${lead ? ` It came shortly after this: ${lead.title.replace(/[.!?]*$/, '')}.` : ''}` };
    st.stories[key] = { id: item.id, at: item.at, last: now, members, lead }; (open ? updates : items).push(item);
  }
  for (const s of singles) items.push(told.has(s.item.id) ? { ...s.item, inStory: true } : s.item);   // kept for the timeline and the scorecard; a story speaks for it on air
  return { items, updates, state: st };
}

/** The hour after an item, once it has passed: { sz, cont } or null. bars: [{ time, close }] (5 minutes, seconds). usual: that market's usual hour from this clock time. */
export function outcomeOf(item, bars, usual, now) {
  if (now < item.at + HOUR + 5 * MIN || !(usual > 0) || !Array.isArray(bars)) return null;
  const at = ms => { const s = ms / 1000; let v = null; for (const b of bars) { if (b.time + 300 > s) break; v = b; } return v && s - (v.time + 300) <= 900 ? v.close : null; }, a = at(item.at), b = at(item.at + HOUR);
  if (!fin(a) || !fin(b)) return null;
  return { sz: +(Math.abs(b - a) / usual).toFixed(2), cont: item.dir ? (b === a ? 0 : Math.sign(b - a) === item.dir ? 1 : -1) : null };
}
/** One scorecard row, short keys because thousands are kept. */
export const rowOf = (item, o) => ({ t: item.at, k: item.kind, i: item.inst ?? item.focus, s: o.sz, c: o.cont, ...(item.rare ? { r: item.rare } : {}) });
export function tally(rows) {
  const g = {}; for (const r of rows ?? []) for (const k of [r.k, ...(r.r ? ['rare'] : [])]) (g[k] ??= []).push(r);
  return Object.entries(g).map(([k, a]) => { const c = a.filter(r => r.c === 1 || r.c === -1), s = a.map(r => r.s).sort((x, y) => x - y), days = new Set(a.map(r => new Date(r.t).toISOString().slice(0, 10))).size;
    return { kind: k, label: k === 'rare' ? 'Anything flagged unusual' : KIND_LABEL[k] ?? k, n: a.length, days, bigger: Math.round((a.filter(r => r.s > 1).length / a.length) * 100), typical: s[Math.floor(s.length / 2)], cont: c.length ? Math.round((c.filter(r => r.c === 1).length / c.length) * 100) : null, nc: c.length, thin: a.length < THIN || days < THIN_DAYS }; }).sort((a, b) => b.n - a.n);
}
/** "61% bigger than a usual hour, 48% carried on (n 212, 14 days)" for one kind, or null while there is too little. */
export function recordLine(score, kind) { const r = (score ?? []).find(q => q.kind === kind); return !r || r.thin ? null : `On this channel so far: a bigger hour than usual after ${r.bigger}%${r.cont == null ? '' : `, carried on after ${r.cont}%`} (${r.n} alerts, ${r.days} days; a coin toss is 50%).`; }

// ── the timeline ──
export const DAY_START_H = 0, DAY_END_H = 22;
/** Dots for a bar `width` px wide from `from` to `to`: items closer than `gap` px share one. Newest item first inside a dot. */
export function clusters(items, { from, to, width, gap = 13 }) {
  const x = ms => ((ms - from) / (to - from)) * width, out = [];
  for (const it of (items ?? []).filter(i => fin(i?.at) && i.at >= from && i.at <= to).sort((a, b) => a.at - b.at)) { const p = x(it.at), c = out.at(-1); if (c && p - c.x0 < gap) { c.items.unshift(it); c.x = (c.x0 + p) / 2; } else out.push({ x0: p, x: p, items: [it] }); }
  return out.map(c => { const top = c.items.reduce((a, b) => (b.pri > a.pri ? b : a)); return { x: c.x, items: c.items, top, fam: famOf(top), pri: top.pri }; });
}
/** How busy the day was, per 15 minutes, 0..1: the hump line over the timeline. */
export function activity(items, { from, to, step = 15 * MIN }) { const n = Math.ceil((to - from) / step), a = Array(n).fill(0); for (const it of items ?? []) { const i = Math.floor((it.at - from) / step); if (i >= 0 && i < n) a[i] += 1 + (it.pri ?? 0) / 60; } const m = Math.max(...a, 1); return a.map((v, i) => +(((a[i - 1] ?? v) + 2 * v + (a[i + 1] ?? v)) / 4 / m).toFixed(3)); }
