// js/terminal/kchartCore.js: the PURE half of the Chart tab (TradingView Lightweight Charts, the same library as the rest of the site). No DOM, no fetch.
//
// Owner 2026-12-17: the KLineChart chart (with its indicators, settings and macro overlays) was removed and swapped for a standard Lightweight Charts
// chart; the one extra feature is the QLIKE volatility lines, switched on and off.
//   toLwc        our /api/desk-bars bars -> the library's candles (seconds, oldest first, one per time)
//   lwcOptions   the library's options from the terminal's theme tokens, so every theme paints it and a theme change repaints it
//   londonTime / londonTick   the time axis and crosshair in London time (the library itself only knows UTC)
//   chartLines   today's QLIKE per-line forecast lines for a market, off the 00:00 London open (levelsFromDay below, the same calc as the gamma chart)
//   levelsFromDay   today's lines from a day payload (/api/replay/day shape): forecast lines, option walls within 3% of price, the session range.
//               Described as where price has been drawn to, never as which way it goes. The Chart tab draws only its QLIKE lines.
import { levelsOf, namedAt } from '../optionLevels.js';
import { plainLines } from './fxMorningCore.js';   // tags read "usual high", never "high p50"
import { recordFor, readDay, lineDay, oldLinesNote, withQlike, VARIANT_WORD } from './forecastRecord.js';   // the forecast of record: the desk card's lines, the same function the Pair ladder prints
import { INSTRUMENTS as REPLAY_INSTRUMENTS, sessionOpen, sessionWindow, londonDate, levelsAt, londonHM } from '../replayCore.js';

export const NEAR = 0.03;   // option walls are drawn only within 3% of price

const fin = v => v != null && v !== '' && Number.isFinite(+v);

/** Prices to show: the Replay's own decimals where it knows the market, otherwise by size (5 under 10, 3 under 1000, else 2). */
export function precisionFor(inst, lastClose) {
  const dp = REPLAY_INSTRUMENTS[inst]?.dp;
  if (Number.isInteger(dp)) return dp;
  return !fin(lastClose) ? 2 : +lastClose < 10 ? 5 : +lastClose < 1000 ? 3 : 2;
}

/** The QLIKE per-line ladder's lines (ladder-qlike-per-line-cfd, the CFD board the vol-forecast-v3 export and overlay use, /api/vol-forecast/ladder-v2/qlike-today?track=cfd):
 *  owner 26 Nov 2026, "the strongest levels": each line is its own best-QLIKE calc. O-H / O-L p50 p75 p90 and Close+ / Close- p50 p75 off the 00:00 London open, and the
 *  projected high / low (low so far + the High-to-Low p50, high so far - it), as the v3 chart draws them, only until the day has already covered that range: after that the sum
 *  lands inside the day and says nothing. q = that board's levels for this market (% of the open). */
// plain names on the chart (review 2026-11-27: "Close+ p75", "Proj H (Lo+HL)"): high/low lines are how far the day reaches from the open, close lines
// where it settles
export const QLIKE_LINES = [
  ['oh_p50', 1, 'high p50'], ['oh_p75', 1, 'high p75'], ['oh_p90', 1, 'high p90'], ['ol_p50', -1, 'low p50'], ['ol_p75', -1, 'low p75'], ['ol_p90', -1, 'low p90'],
  ['cup_p50', 1, 'close up p50'], ['cup_p75', 1, 'close up p75'], ['cdn_p50', -1, 'close down p50'], ['cdn_p75', -1, 'close down p75'],
];
/** A price as the market quotes it: 1.10110, 159.62, 3613.2 (review 2026-11-27: labels printed "1.1010995440687975"). */
export function fmtLevel(v, ref = v) {
  if (!fin(v)) return '';
  const a = Math.abs(fin(ref) ? ref : v), d = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 10 ? 3 : 5;
  return Number(v).toFixed(d);
}
/**
 * Lines whose prices sit closer than `tol` are one label ("high p50 · close up p75 1.10110"), so labels drawn at the same height do not print over each
 * other. Each merged line keeps its own price in the label when it differs at the market's precision. Returns new lines, highest first.
 */
export function mergeNearLines(lines, tol) {
  const xs = (lines ?? []).filter(l => fin(l.price)).slice().sort((a, b) => b.price - a.price), out = [];
  for (const l of xs) {
    const prev = out.at(-1);
    if (prev && fin(tol) && tol > 0 && Math.abs(prev.price - l.price) <= tol) { prev.parts.push(l); continue; }
    out.push({ ...l, parts: [l] });
  }
  return out.map(g => {
    if (g.parts.length === 1) return { ...g, text: `${g.label} ${fmtLevel(g.price)}` };
    const same = g.parts.every(p => fmtLevel(p.price, g.price) === fmtLevel(g.price));
    return { ...g, id: g.parts.map(p => p.id).join('+'), text: same ? `${g.parts.map(p => p.label).join(' · ')} ${fmtLevel(g.price)}` : g.parts.map(p => `${p.label} ${fmtLevel(p.price, g.price)}`).join(' · ') };
  });
}
/**
 * WHICH LINES GET A NAME TAG (2026-12-30). The chart library pushes tags that would overlap up or down the scale, so with the option walls on a tag could stand hundreds of points from its
 * own line, and tags with no room were dropped without a word. Here a line whose tag would overlap one already placed (or be cut by the top or bottom edge) keeps its line and loses only
 * the tag; the caller says how many. taken = prices already tagged; room = one tag's height in price. Order: headline option lines first, then the day's own lines, then the rest;
 * an earlier day's greyed forecast lines come last.
 */
export function tagRoom(lines, { taken = [], room = 0, lo = null, hi = null } = {}) {
  const used = taken.filter(fin), show = new Set(), rank = l => (l.layer === 'old' ? 3 : l.lineWidth >= 2 ? 0 : l.layer === 'range' ? 1 : 2);
  const edge = p => fin(lo) && fin(hi) && p >= lo && p <= hi && (p - lo < room / 2 || hi - p < room / 2);
  if (!(room > 0)) return (lines ?? []).map(l => ({ ...l, tag: true }));
  for (const l of (lines ?? []).map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map(o => o.x)) {
    if (edge(l.price) || used.some(p => Math.abs(p - l.price) < room)) continue;
    show.add(l); used.push(l.price);
  }
  return (lines ?? []).map(l => ({ ...l, tag: show.has(l) }));
}
/** Has the day's high-low already covered the usual day's range (the High-to-Low p50)? */
export const rangeUsed = (q, openPrice, hi, lo) => [q?.hl_p50, openPrice, hi, lo].every(fin) && hi - lo >= openPrice * q.hl_p50 / 100;
export function qlikeLines(q, openPrice, hi = null, lo = null) {
  if (!q || !fin(openPrice)) return [];
  const out = QLIKE_LINES.filter(([k]) => fin(q[k])).map(([k, side, label]) => ({ id: `ql:${k}`, label, price: openPrice * (1 + side * q[k] / 100), tone: k.startsWith('c') ? 'tx' : 'gold', kind: 'ql' }));
  if (fin(q.hl_p50) && fin(hi) && fin(lo)) {
    const r = openPrice * q.hl_p50 / 100;
    if (!rangeUsed(q, openPrice, hi, lo)) out.push({ id: 'ql:projH', label: 'projected high (low so far + a usual day)', price: lo + r, tone: 'gold', kind: 'ql' }, { id: 'ql:projL', label: 'projected low (high so far − a usual day)', price: hi - r, tone: 'gold', kind: 'ql' });
  }
  return out;
}

/**
 * A market the Replay does not cover (2026-12-17: 28 of the 40 QLIKE markets): the same shape as /api/replay/day, built from the desk's own 5-minute bars
 * (/api/desk-bars, time in seconds), so levelsFromDay hangs the QLIKE lines off the same 00:00 London open. It carries no option book and no plain forecast.
 */
export function dayFromBars(inst, bars, now) {
  const win = sessionWindow(londonDate(now));
  return { ok: true, inst, win, oi: { entries: [] }, forecast: null, dawn: null,
    bars: (bars ?? []).filter(b => [b?.time, b?.open, b?.high, b?.low, b?.close].every(fin)).map(b => [b.time * 1000, +b.open, +b.high, +b.low, +b.close]).filter(b => b[0] >= win.start && b[0] < win.end) };
}

/**
 * Today's lines for a market. day = the /api/replay/day payload, now = the moment to read them at.
 * qb = the QLIKE per-line board ({ session, levels: { SYM: {...} } }); when it is for this session and has this market, its lines replace the plain forecast (median, p75).
 * Returns { ok, lines:[{ id, label, price, tone, kind }], dawn: string|null, price, note, calc: 'qlike'|'forecast'|null } or { ok:false, note } when the market has no Replay data.
 * `tone` is a theme token name (pur2 for option walls, gold for forecast lines, tx2 for the session range): colour says WHAT the line is, never a direction.
 */
// the Replay's own words for an option line, in the site's names (js/optionLevels.js), for a past day or when the core option book did not answer
const OI_KIND = { call: 'call_wall', put: 'put_wall', maxpain: 'max_pain', gammaflip: 'gamma_flip', gexflip: 'gex_flip' };
/** Today's option lines from the core option book (one list for the whole site), the ones within reach of the chart. Headlines first; one line per price. */
export function coreOptionLines(market, price, near = NEAR) {
  const by = new Map(), all = levelsOf(market), twins = l => all.filter(x => x.kind === l.kind && x.book === l.book && x.dte === l.dte).length > 1;
  for (const l of all) {
    if (!fin(price) || !['gamma_switch', 'call_wall', 'put_wall', 'max_pain', 'gamma_flip', 'gex_flip'].includes(l.kind) || Math.abs(l.price / price - 1) > near) continue;
    if (!l.headline && l.book !== 'main' && l.book !== 'day') continue;
    const n = namedAt(l, price), when = l.book === 'whole' ? 'whole book' : l.book === 'day' ? (l.dte === 0 ? 'today' : `${l.dte}d`) : `main ${l.dte ?? ''}d`, label = `${l.headline ? '★ ' : ''}${n.short}${/_wall$/.test(l.kind) && l.strike != null && twins(l) ? ` ${l.strike}` : ''} · ${when}`, k = fmtLevel(l.price, price), g = by.get(k);
    if (g) { if (!g.labels.includes(label)) g.labels.push(label); } else by.set(k, { price: l.price, headline: !!l.headline, labels: [label] });
  }
  return [...by.values()].map(g => ({ id: `oi:core:${fmtLevel(g.price, price)}`, label: g.labels.slice(0, 2).join(' + ') + (g.labels.length > 2 ? ` + ${g.labels.length - 2} more` : ''), price: g.price, tone: 'pur2', kind: 'oi', headline: g.headline }));
}
export function levelsFromDay(day, now, qb = null, { market = null } = {}) {
  const m1 = Array.isArray(day?.bars) ? day.bars : [], win = day?.win;
  if (!day?.ok || !m1.length || !win) return { ok: false, lines: [], dawn: null, price: null, note: 'No option or forecast lines for this market today.' };
  const open = sessionOpen(m1, win), seen = m1.filter(b => b[0] >= win.start && b[0] <= now);
  const last = seen.at(-1) ?? m1.at(-1), price = last ? last[4] : null;
  const ts = Math.min(now, win.end - 1);
  const q = qb?.session === win.date ? qb.levels?.[String(day.inst ?? '').toUpperCase()] ?? null : null, useQ = !!(q && fin(q.oh_p50));
  const lines = []; let used = false;
  if (market) lines.push(...coreOptionLines(market, price));
  for (const l of levelsAt({ oi: market ? [] : day.oi?.entries ?? [], fc: useQ ? null : day.forecast, open }, ts)) {
    if (l.kind === 'open') { lines.push({ id: l.id, label: "today's open", price: l.price, tone: 'tx3', kind: 'open' }); continue; }
    if (l.kind === 'oi' && fin(price) && Math.abs(l.price / price - 1) > NEAR) continue;
    lines.push({ id: l.id, label: l.kind === 'oi' && OI_KIND[l.type] ? `${namedAt({ kind: OI_KIND[l.type], price: l.price }, price).short} · main expiry` : l.label, price: l.price, tone: l.kind === 'oi' ? 'pur2' : 'gold', kind: l.kind, ...(l.stale ? { stale: true } : {}) });
  }
  if (seen.length) {
    const hi = Math.max(...seen.map(b => b[2])), lo = Math.min(...seen.map(b => b[3]));
    if (useQ && open && ts >= open.t) { lines.push(...qlikeLines(q, open.price, hi, lo)); used = rangeUsed(q, open.price, hi, lo); }
    lines.push({ id: 'sess:hi', label: "today's high", price: hi, tone: 'tx2', kind: 'range' }, { id: 'sess:lo', label: "today's low", price: lo, tone: 'tx2', kind: 'range' });
  }
  const d = day.dawn;
  const dawn = d && (d.tone || d.rating) ? `Morning read: ${[d.tone, d.rating].filter(Boolean).map(x => String(x).replace(/_/g, '-').toLowerCase()).join(', ')}${fin(d.finishedMs) ? `, written ${londonHM(d.finishedMs)} London` : ''}. A description of the morning's view, not a tested signal.` : null;
  const calc = lines.some(l => l.kind === 'ql') ? 'qlike' : lines.some(l => l.kind === 'fc') ? 'forecast' : null;
  if (!calc && !day.forecast) return { ok: true, lines, dawn, price, calc, note: 'The forecast lines are not ready for this session.' };
  const notes = [used ? 'The day has already covered its usual range, so the projected high and low are no longer drawn.' : '', calc === 'qlike' ? 'Forecast lines: each line from the forecast method that has scored best for that line.' : calc === 'forecast' ? 'Forecast lines: the plain forecast (median, p75); the best-per-line set is not ready for this session.' : '', lines.some(l => l.stale) ? 'Option walls are from an older capture (marked).' : ''];
  return { ok: true, lines, dawn, price, calc, rangeUsed: used, note: notes.filter(Boolean).join(' ') };
}

/** The last session's own lines while the markets are shut. ans = /api/vol-forecast/ladder-v2/levels (calc=qlike) for that one day; open = its 00:00 London price. -> the card forecastLines reads, or null.
 *  Until 2 Jan 2027 a shut Friday said "the forecast lines are not ready" over a finished Thursday whose lines were on file: the page's one board had already moved on to Monday. */
export function shutCard(ans, sym, day, open) {
  const q = ans?.ok ? ans.days?.[day] : null; if (!q) return null; const r = withQlike(null, { session: day, levels: { [String(sym).toUpperCase()]: q } }, sym, open, day); return r.qlike ? r.card : null;
}
/** The finished or current day in one line: how far it went, in normal days, and which forecast line it passed. m = one market of /api/market-live, card = the lines on the chart. */
export function dayLineText(name, m, { day = null, card = null } = {}) {
  if (!fin(m?.chgPct) || !fin(m?.nowU)) return ''; const u = Math.abs(m.nowU), v = Math.abs(m.chgPct), head = `${day ? `${day}: ` : 'Today so far: '}${name} ${v < 0.05 ? 'hardly moved' : `${m.chgPct > 0 ? 'rose' : 'fell'} ${v.toFixed(v < 1 ? 2 : 1)}%`}, ${u < 0.5 ? 'a quiet day for it' : u < 1 ? 'an ordinary day for it' : `${u.toFixed(1)} times its usual move`}.`;
  const L = card?.levels, p = L ? [['p90', 'nine days in ten'], ['p75', 'three days in four'], ['p50', 'half of days']] : [], up = m.chgPct > 0, hit = p.find(([q]) => (up ? fin(L.up?.[q]) && m.hi >= L.up[q] : fin(L.down?.[q]) && m.lo <= L.down[q]));
  return `${head}${hit ? ` It went further ${up ? 'up' : 'down'} than on ${hit[1]}.` : p.length ? ' It stayed inside its first forecast line.' : ''}`;
}

export const TOKENS = ['up', 'dn', 'tx', 'tx2', 'tx3', 'line', 'bg1', 'pur2', 'gold'];

/** A symbol typed or linked -> a market the Replay covers is not required: any desk market has bars. */
export const cleanSymbol = (s, known) => { const w = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return known(w) ? w : null; };

/** /api/desk-bars bars ({ time (s), open, high, low, close }) -> the library's candles: oldest first, one per time, bad rows dropped. */
export function toLwc(bars) {
  const seen = new Set();
  return (Array.isArray(bars) ? bars : []).filter(b => b && [b.time, b.open, b.high, b.low, b.close].every(fin))
    .map(b => ({ time: Math.round(+b.time), open: +b.open, high: +b.high, low: +b.low, close: +b.close }))
    .sort((a, b) => a.time - b.time).filter(b => !seen.has(b.time) && seen.add(b.time));
}

/** The library's options from a token map ({ up, dn, tx, tx2, tx3, line, bg1, gold }); a token the page could not read paints grey, never a hard-coded palette colour. */
export function lwcOptions(t) {
  const c = k => (t?.[k] && String(t[k]).trim()) || 'gray';
  return {
    layout: { background: { type: 'solid', color: c('bg1') }, textColor: c('tx3'), fontSize: 12 },
    grid: { vertLines: { color: c('line') }, horzLines: { color: c('line') } },
    rightPriceScale: { borderColor: c('line'), scaleMargins: { top: 0.08, bottom: 0.08 } },
    timeScale: { borderColor: c('line'), timeVisible: true, secondsVisible: false, rightOffset: 8, tickMarkFormatter: londonTick },
    crosshair: { mode: 0, vertLine: { color: c('tx3'), labelBackgroundColor: c('tx2') }, horzLine: { color: c('tx3'), labelBackgroundColor: c('tx2') } },
    localization: { locale: 'en-GB', timeFormatter: londonTime },
    candles: { upColor: c('up'), downColor: c('dn'), borderVisible: false, wickUpColor: c('up'), wickDownColor: c('dn') },
  };
}

// one formatter each, made once (a new Intl.DateTimeFormat per bar was the server's memory leak, 2026-11-22)
const LDN_HM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const LDN_DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
const LDN_FULL = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** The crosshair's time label, London: "Thu 17 Dec 14:05". */
export const londonTime = sec => (fin(sec) ? LDN_FULL.format(new Date(+sec * 1000)) : '');
/** The time axis, London: a day mark ("17 Dec") at a new day (library tick types 0 to 2), else "14:00". */
export const londonTick = (sec, type) => (!fin(sec) ? '' : type != null && type <= 2 ? LDN_DAY.format(new Date(+sec * 1000)) : LDN_HM.format(new Date(+sec * 1000)));

/**
 * Today's QLIKE lines for the chart. bars = the market's 5-minute /api/desk-bars bars (time in seconds), qb = the QLIKE CFD board, tok = a theme token map.
 * Near lines share one label. Returns { lines: [{ price, title, color, lineStyle, lineWidth }], note }; the note says, in words, why there are none.
 */
export function chartLines(inst, bars, qb, now, tok = {}, { pxTol = 0, title = x => x } = {}) {
  const L = levelsFromDay(dayFromBars(inst, bars, now), now, qb?.ok ? qb : null), ql = L.lines.filter(l => l.kind === 'ql');
  if (!ql.length) return { lines: [], note: qb?.ok && !qb.levels?.[inst] ? 'There are no forecast lines for this market yet.' : 'The forecast lines are not ready for this session.' };
  const ps = ql.map(l => l.price), tol = Math.max((Math.max(...ps) - Math.min(...ps)) / 60, pxTol || 0), col = k => (tok?.[k] && String(tok[k]).trim()) || 'gray';
  return {
    rangeUsed: !!L.rangeUsed,
    note: 'Forecast lines: how far the day usually reaches from the 00:00 London open, each line from the method that has scored best for it. Not which way it goes.' + (L.rangeUsed ? ' The day has already covered its usual range, so the projected high and low are no longer drawn.' : ''),
    lines: mergeNearLines(ql, tol).map(l => ({ price: l.price, title: title(groupTitle(l.parts ?? [l])),
      color: col(l.parts?.every(p => p.tone === 'tx') ? 'tx2' : 'gold'), lineStyle: 2, lineWidth: 1 })),
  };
}

/** The label of several near lines drawn as one: two by name, more as a span ("high p50 to high p90 · 3 lines"). */
export const groupTitle = parts => { const ls = (parts ?? []).map(p => plainLines(p.label.replace(/ \((low|high) so far [^)]*\)/g, ''))); return ls.length <= 2 ? ls.join(' · ') : `${ls[0]} to ${ls.at(-1)} · ${ls.length} lines`; };
/**
 * What the Chart tab draws: the forecast of RECORD (the desk card's lines, js/terminal/forecastRecord.js) and, behind its own switch, the best-per-line set as a named
 * VARIANT. 2026-12-30: with an EARLIER day's record on the page (midnight to the morning desk run) that day's lines are drawn greyed and dated, as on every other surface, and
 * the variant only when its own switch is on (it stood in by itself, with its switch reading "off"). A market with no desk card at all has no record of any day: there the
 * best-per-line set still stands in, labelled a variant (standsIn: the switch says so).
 * o: { card, runDate, move (the live read: whose day it is), showRecord, showVariant, pxTol (price per label height, so labels on a squeezed scale merge) }.
 * Returns { lines: [{ price, title, color, lineStyle, lineWidth, set }], note, record (recordFor's answer), standsIn }.
 */
export function forecastLines(inst, bars, qb, now, tok = {}, { card = null, runDate = null, move = null, showRecord = true, showVariant = false, pxTol = 0 } = {}) {
  const col = k => (tok?.[k] && String(tok[k]).trim()) || 'gray', day = readDay(move, now), rec = recordFor(card, runDate, day), lines = [], notes = [];
  const when = lineDay(day), standsIn = showRecord && !rec.ok && !rec.old.length;
  const near = xs => { const ps = xs.map(l => l.price); return mergeNearLines(xs, Math.max((Math.max(...ps) - Math.min(...ps)) / 60, pxTol || 0)); };
  // 2026-12-30 (owner: "use the qlike export lines"): a card whose lines are today's QLIKE lines (js/terminal/qlikeDay.js) IS the record. Every tag carries the date, the
  // prices are the Pair page's, and the second switch adds that same board's other lines (where the day closes, and the projected high and low), never a second forecast.
  if (card?.levels?.source === 'qlike' && rec.ok) {
    const L = card.levels, dated = l => ({ ...l, label: `${when} ${l.label}` });
    if (showRecord) {
      lines.push(...near(rec.lines.map(dated)).map(l => ({ price: l.price, title: groupTitle(l.parts), color: col('gold'), lineStyle: 2, lineWidth: 1, set: 'record' })));
      notes.push(`Forecast lines for ${when}: the same ones as on the Pair page, measured from where the day started at 00:00 London and held all day.`);
    }
    if (showVariant) {
      const ex = [];
      for (const q of ['p50', 'p75']) { if (fin(L.close?.up?.[q])) ex.push({ id: `ql:cup_${q}`, label: `close up ${q}`, price: L.close.up[q] }); if (fin(L.close?.down?.[q])) ex.push({ id: `ql:cdn_${q}`, label: `close down ${q}`, price: L.close.down[q] }); }
      const r = fin(L.rangePct?.p50) ? L.open * L.rangePct.p50 / 100 : null, used = r != null && fin(move?.hi) && fin(move?.lo) && move.hi - move.lo >= r;
      if (r != null && fin(move?.hi) && fin(move?.lo) && !used) ex.push({ id: 'ql:projH', label: 'projected high', price: move.lo + r }, { id: 'ql:projL', label: 'projected low', price: move.hi - r });
      if (ex.length) lines.push(...near(ex.map(dated)).map(l => ({ price: l.price, title: groupTitle(l.parts), color: col('tx2'), lineStyle: 1, lineWidth: 1, set: 'extra' })));
      notes.push(`Close and projected lines: the same QLIKE lines' read of where the day closes (p50, p75 each way), and the projected high and low (the low so far plus a usual day, the high so far less one).${used ? ' The day has already covered its usual range, so the projected high and low are no longer drawn.' : ''}`);
    }
    if (lines.length) notes.push('They say how far the day usually reaches from the 00:00 London open, not which way.');
    return { lines, note: notes.join(' '), record: rec, standsIn: false, qlike: true };
  }
  if (showRecord && rec.ok) {
    lines.push(...near(rec.lines).map(l => ({ price: l.price, title: groupTitle(l.parts), color: col('gold'), lineStyle: 2, lineWidth: 1, set: 'record' })));
    notes.push(`Forecast lines for ${when}: the site's forecast of record (the ${rec.family}), the same prices as the Pair page's ladder.`);
  }
  if (showRecord && rec.old.length) {
    lines.push(...near(rec.old).map(l => ({ price: l.price, title: groupTitle(l.parts), color: col('tx3'), lineStyle: 1, lineWidth: 1, set: 'old' })));
    notes.push(`${oldLinesNote(runDate)}${showVariant ? '' : ' "Best per line · variant" is a second forecast that is already out for today: its switch draws it.'}`);
  }
  let drewVariant = false;
  if (showVariant || standsIn) {
    // the variant is grey dots beside today's record, and gold beside an earlier day's greyed lines, so the two never look alike; its label always says variant
    const v = chartLines(inst, bars, qb, now, tok, { pxTol, title: l => `${VARIANT_WORD}: ${l}` });
    drewVariant = v.lines.length > 0;
    lines.push(...v.lines.map(l => ({ ...l, ...(rec.ok && showRecord ? { color: col('tx3'), lineStyle: 1 } : {}), set: 'variant' })));
    if (!v.lines.length) notes.push(v.note);
    else if (rec.ok) notes.push(`Best per line is a ${VARIANT_WORD}: each line from the method that has scored best for it, so its prices sit a little apart.${v.rangeUsed ? ' The day has already covered its usual range, so the projected high and low are no longer drawn.' : ''}`);
    else if (rec.old.length) notes.push(`Best per line for ${when} is a ${VARIANT_WORD}, not the forecast of record: each line from the method that has scored best for it.`);
    else notes.push(`Best per line for ${when}, a ${VARIANT_WORD}, stands in for the forecast of record: ${rec.why}.`);
  }
  if (lines.length) notes.push('They say how far the day usually reaches from the 00:00 London open, not which way.');
  return { lines, note: notes.join(' '), record: rec, standsIn: standsIn && drewVariant };
}
/** "All 6 forecast lines are off the scale": the note when lines are drawn but the prices in view ([lo, hi]) hold none, or only some, of them. '' when all are in view. */
export function outOfView(lines, lo, hi, last = null) {
  const ps = (lines ?? []).map(l => l.price).filter(fin); if (!ps.length || !(hi > lo)) return '';
  const off = (lines ?? []).filter(l => fin(l.price) && (l.price < lo || l.price > hi)); if (!off.length) return '';
  const ref = fin(last) ? last : (lo + hi) / 2, n = off.slice().sort((a, b) => Math.abs(a.price - ref) - Math.abs(b.price - ref))[0], pct = Math.abs(n.price / ref - 1) * 100;
  const tail = `nearest: ${n.title} at ${fmtLevel(n.price)}, ${pct.toFixed(2)}% ${n.price > ref ? 'above' : 'below'} the price`;
  return off.length === ps.length ? `No line is in view at this zoom: all ${ps.length} sit off the price scale (${tail}). Drag the price scale to bring them in.` : `${off.length} of ${ps.length} lines sit off the price scale at this zoom (${tail}).`;
}
/** The best-per-line (variant) switch, remembered in this browser (off unless switched on). */
export const VARIANT_KEY = 'deskKchartVariant';
export const loadVariantOn = store => { try { return store?.getItem(VARIANT_KEY) === '1'; } catch { return false; } };
export const saveVariantOn = (store, on) => { try { store?.setItem(VARIANT_KEY, on ? '1' : '0'); return true; } catch { return false; } };
/** The lines switch, remembered in this browser (on unless switched off). */
export const LINES_KEY = 'deskKchartLines';
export const loadLinesOn = store => { try { return store?.getItem(LINES_KEY) !== '0'; } catch { return true; } };
export const saveLinesOn = (store, on) => { try { store?.setItem(LINES_KEY, on ? '1' : '0'); return true; } catch { return false; } };
