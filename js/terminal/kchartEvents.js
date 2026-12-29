// js/terminal/kchartEvents.js: the PURE half of the Chart tab's EVENT LAYERS (owner, 2026-12-21: "add each event as a feature to turn on and off on the chart under the
// asset"). No DOM, no fetch. Each layer is one kind of thing marked on the candles, with its own switch remembered in this browser:
//   releases   high-impact releases for the market's own currencies, on the bar they landed on (/api/events)
//   sessions   the London 08:00 open and the New York 09:30 cash open, each day (worked out in each city's own clock, so the weeks the two change their clocks apart are right)
//   touches    the bar where TODAY first reached each "how far the day reaches" forecast line (high and low p50, p75, p90)
//   range      today's session open, high and low as lines
//   walls      the biggest option levels within 3% of price, where the Replay holds an option book for the market (/api/replay/day)
// The forecast lines keep their own switch (kchartCore LINES_KEY). EVERY layer marks where something WAS or how far a day usually reaches; none says which way price
// goes next, and none is a level to trade from.
import { levelsFromDay, dayFromBars } from './kchartCore.js';

const fin = v => v != null && v !== '' && Number.isFinite(+v);

export const LAYERS = [
  { id: 'releases', label: 'Releases', on: true, title: 'High-impact releases for this market\'s currencies, marked on the bar they landed on' },
  { id: 'sessions', label: 'Session opens', on: true, title: 'The London 08:00 open (marked under its candle; L when zoomed out) and the New York cash open at 09:30 New York time (14:30 London in winter; marked over its candle; NY), each day. The London mark is the 08:00 stock-market open; the London session on the Pair page runs 07:00 to 12:00 (candles of one hour or less)' },
  { id: 'touches', label: 'Line reached', on: false, title: 'The bar where today first reached each forecast line (high and low p50, p75, p90)' },
  { id: 'range', label: 'Today\'s range', on: false, title: 'Today\'s open (00:00 London), high and low so far, as lines' },
  { id: 'walls', label: 'Option walls', on: false, title: 'The option levels of the Options tab within 3% of price: walls, max pain and flips, each with the expiry it is read from. A star marks the headline ones' },
];
export const LAYER_IDS = LAYERS.map(l => l.id);
export const LAYERS_KEY = 'deskKchartLayers:v1';
const DEFAULTS = Object.fromEntries(LAYERS.map(l => [l.id, l.on]));
/** { id: boolean } for every layer: the saved choice where there is one, the layer's default otherwise. A blocked or corrupt store gives the defaults. */
export function loadLayers(store) {
  let saved = null; try { saved = JSON.parse(store?.getItem(LAYERS_KEY) ?? 'null'); } catch { saved = null; }
  return Object.fromEntries(LAYER_IDS.map(id => [id, typeof saved?.[id] === 'boolean' ? saved[id] : DEFAULTS[id]]));
}
export function saveLayers(store, on) { try { store?.setItem(LAYERS_KEY, JSON.stringify(Object.fromEntries(LAYER_IDS.map(id => [id, !!on?.[id]])))); return true; } catch { return false; } }

// ── which releases belong to a market ──
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF', 'NOK', 'SEK', 'CNH'];
const HOME = { DE30: 'EUR', EU50: 'EUR', FR40: 'EUR', UK100: 'GBP', JP225: 'JPY', AU200: 'AUD', HK33: 'CNH' };
/** The currencies whose releases move a market: both legs of a pair; the home currency of an index; the dollar for everything priced in it. */
export function ccysOf(inst) {
  const k = String(inst ?? '').toUpperCase();
  if (/^[A-Z]{6}$/.test(k) && CCYS.includes(k.slice(0, 3)) && CCYS.includes(k.slice(3))) return [k.slice(0, 3), k.slice(3)];
  return [HOME[k] ?? 'USD'];
}
const COUNTRY = { US: 'USD', EU: 'EUR', EZ: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', GB: 'GBP', UK: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF', NO: 'NOK', SE: 'SEK', CN: 'CNH' };
/** A calendar row's currency: its own `ccy` when it has one, else from its country code (the calendar uses US, EU, GB ...). null when unknown. */
export const ccyOfEvent = e => { const c = String(e?.ccy ?? e?.currency ?? e?.country ?? '').toUpperCase(); return CCYS.includes(c) ? c : COUNTRY[c] ?? null; };

// ── bars ──
/** The usual gap between candles, in seconds (the median gap, so a weekend does not stretch it). 0 with fewer than two candles. */
export function barStep(rows) {
  const d = []; for (let i = 1; i < (rows?.length ?? 0); i++) d.push(rows[i].time - rows[i - 1].time);
  if (!d.length) return 0; d.sort((a, b) => a - b); return d[Math.floor(d.length / 2)];
}
/** The time of the candle a moment falls in: the last candle at or before it, as long as the moment is inside that candle. null outside the candles on screen. */
export function snapBar(rows, sec) {
  if (!rows?.length || !fin(sec) || sec < rows[0].time) return null;
  const step = barStep(rows) || 60; let lo = 0, hi = rows.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m].time <= sec) lo = m; else hi = m - 1; }
  return sec < rows[lo].time + step ? rows[lo].time : null;
}
const short = (s, n = 22) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length <= n ? t : `${t.slice(0, n - 1).trimEnd()}…`; };

/** The next high-impact release for this market's currencies after `now`: { name, ms } or null. */
export function nextRelease(events, inst, now) {
  const want = new Set(ccysOf(inst));
  const e = (Array.isArray(events) ? events : []).filter(x => /^high$/i.test(String(x?.impact ?? '')) && fin(x?.ms) && +x.ms > now && want.has(ccyOfEvent(x))).sort((a, b) => a.ms - b.ms)[0];
  return e ? { name: `${ccyOfEvent(e)} ${String(e.event ?? e.title ?? 'release').trim()}`, ms: +e.ms } : null;
}
/** Markers for the high-impact releases of this market's currencies that fall on a candle on screen. One marker per candle: "US CPI m/m" or "US CPI m/m +2". */
export function releaseMarkers(events, inst, rows, color = 'gray') {
  const want = new Set(ccysOf(inst)), by = new Map();
  for (const e of Array.isArray(events) ? events : []) {
    if (!/^high$/i.test(String(e?.impact ?? '')) || !fin(e?.ms)) continue;
    const ccy = ccyOfEvent(e); if (!ccy || !want.has(ccy)) continue;
    const t = snapBar(rows, Math.floor(+e.ms / 1000)); if (t == null) continue;
    const name = `${ccy} ${String(e.event ?? e.title ?? 'release').trim()}`;
    if (!by.has(t)) by.set(t, []); if (!by.get(t).includes(name)) by.get(t).push(name);
  }
  return [...by].sort((a, b) => a[0] - b[0]).map(([time, names]) => ({ time, position: 'aboveBar', shape: 'circle', color, text: names.length > 1 ? `${short(names[0])} +${names.length - 1}` : short(names[0]), layer: 'releases' }));
}

const HM = tz => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const LDN = HM('Europe/London'), NYC = HM('America/New_York');
/** Markers at the London 08:00 open and the New York 09:30 cash open, one each per day, for candles of an hour or less (on hourly candles New York sits on its 09:00 bar). */
export function sessionMarkers(rows, color = 'gray') {
  const step = barStep(rows); if (!step || step > 3600) return [];
  const ny = step >= 3600 ? '09:00' : '09:30', out = [];
  for (const r of rows) {
    const d = new Date(r.time * 1000);
    if (LDN.format(d) === '08:00') out.push({ time: r.time, position: 'belowBar', shape: 'arrowUp', color, text: 'London', layer: 'sessions' });
    // 2026-12-29: New York sits ABOVE its bar and London below, so the two labels never share a row (both sat under the candles and ran into each other)
    if (NYC.format(d) === ny) out.push({ time: r.time, position: 'aboveBar', shape: 'arrowDown', color, text: 'New York', layer: 'sessions' });
  }
  return out;
}

/**
 * Markers where TODAY first reached each "how far the day reaches" line. lines = levelsFromDay's lines; dayBars = the day's bars ([ms, o, h, l, c], session order).
 * A high line is reached by a bar's high, a low line by a bar's low; only bars from the session open count. One marker per line, on the candle on screen.
 */
export function touchMarkers(lines, dayBars, rows, colors = {}) {
  const out = [];
  for (const l of Array.isArray(lines) ? lines : []) {
    const m = /^ql:(oh|ol)_(p\d+)$/.exec(String(l?.id ?? '')); if (!m || !fin(l.price)) continue;
    const up = m[1] === 'oh', hit = (dayBars ?? []).find(b => (up ? b[2] >= l.price : b[3] <= l.price)); if (!hit) continue;
    const t = snapBar(rows, Math.floor(hit[0] / 1000)); if (t == null) continue;
    out.push({ time: t, position: up ? 'aboveBar' : 'belowBar', shape: up ? 'arrowDown' : 'arrowUp', color: colors.touch ?? 'gray', text: `${up ? 'high' : 'low'} ${m[2]} reached`, layer: 'touches' });
  }
  return out;
}

/** One marker list the chart library accepts: oldest first, and one text per candle and side (two events on one bar are joined, not drawn on top of each other). */
export function mergeMarkers(list) {
  const by = new Map();
  for (const m of (list ?? []).filter(x => x && fin(x.time))) {
    const k = `${m.time}|${m.position}`, cur = by.get(k);
    if (!cur) by.set(k, { ...m }); else if (!cur.text.split(' · ').includes(m.text)) cur.text = `${cur.text} · ${m.text}`;
  }
  return [...by.values()].sort((a, b) => a.time - b.time || (a.position < b.position ? -1 : 1)).map(({ layer, ...m }) => m);
}

/**
 * Today's level lines for the switched-on line layers. replayDay = the /api/replay/day reply when the Replay covers the market (it carries the option book), else the
 * day is built from the 5-minute bars. Returns { lines: [{ price, title, color, lineStyle, lineWidth, layer }], ql (the forecast lines, for touches), dayBars, stale }.
 */
export function eventLines(inst, bars5, qb, now, replayDay, on = {}, tok = {}, market = null) {
  const day = replayDay?.ok && Array.isArray(replayDay.bars) && replayDay.bars.length ? replayDay : dayFromBars(inst, bars5, now);
  const L = levelsFromDay(day, now, qb?.ok ? qb : null, { market }), col = k => (tok?.[k] && String(tok[k]).trim()) || 'gray', lines = [];
  for (const l of L.lines ?? []) {
    if (on.range && (l.kind === 'open' || l.kind === 'range')) lines.push({ price: l.price, title: l.label, color: col('tx3'), lineStyle: 3, lineWidth: 1, layer: 'range' });
    if (on.walls && l.kind === 'oi') lines.push({ price: l.price, title: `${l.label}${l.stale ? ' (older capture)' : ''}`, color: col('pur2'), lineStyle: 0, lineWidth: l.headline ? 2 : 1, layer: 'walls' });
  }
  const win = day?.win, dayBars = (day?.bars ?? []).filter(b => !win || (b[0] >= win.start && b[0] <= now));
  return { lines, ql: (L.lines ?? []).filter(l => l.kind === 'ql'), dayBars, hasBook: !!market || (day?.oi?.entries ?? []).length > 0 };
}
