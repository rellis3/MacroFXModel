/**
 * The Options tab of the Desk Terminal (owner, 2026-11-04): options as a lens on positioning, never a signal on its own.
 *
 *   Positioning   a calls-against-puts gauge per market from CME open interest (/api/oi-today), with the put/call ratio's
 *                 own history (/api/options-history): an FX future's ratio has no natural "neutral", so the read is
 *                 where today sits in that market's own past, not the raw number.
 *   Levels        the option lines (walls, max pain, gamma flip, clusters) against the price, with the 4-hour chance of
 *                 a touch, each kind carrying its Evidence Book verdict so a NULL line reads as one.
 *   Dealers       the one gamma state per market (/api/core/oi data.markets[].gamma, js/gammaState.js), its switch price and the
 *                 hedge after a 1% move; the one tested effect (S&P 500, size of the day) is quoted on the S&P only.
 *   Path          the third dimension: where open interest sits by expiry and strike (/api/swing-map), drawn ahead of
 *                 the price.
 *   VIX           the VIX and the 3-month VIX: the term structure says whether fear is now or later.
 *
 * Pure HTML/SVG-string builders, no fetch. Tested in js/terminal/terminal.test.mjs.
 */
import { ordinal } from './ordinal.js';
import { zoneWalk } from '../swingPaths.js';
import { bsVega } from '../greekLayers.js';
import { PATH_HORIZON_DAYS, sourceChoices, sourceAsOf, normaliseSource } from '../pathSourceMeta.js';
import * as PZ from './pathZoom.js';
import { ownerLink } from './links.js';
import { dailyChip } from './timeframePills.js';
import { gammaLine, gammaShort, gammaSwitch, gammaTimes, gammaMoved, gammaEvidenceOf, DEALER_ASSUMPTION, GAMMA_DEFINITION } from '../gammaWords.js';

import { tileChip, ageChip } from './dataAge.js';
import { memFold } from './memFold.js';
import { skewWords } from './optionsLeadCore.js';
import { KIND, FLIP_RANK, levelsOf, levelName, namedAt, bookWords, mainNow } from '../optionLevels.js';
import { bookExpiry, isExpired, dteOf, londonDate, productOf, usMarketHoliday, cmeCodeExpiry } from '../optionExpiry.js';
export { zoneWalk };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fin = v => v != null && Number.isFinite(+v);
const sg = (v, dp = 2) => (fin(v) ? `${+v > 0 ? '+' : ''}${(+v).toFixed(dp)}` : '–');
const big = v => (fin(v) ? Math.round(+v).toLocaleString('en-GB') : '–');
const pxf = v => (!fin(v) ? '–' : Math.abs(v) >= 100 ? Math.round(+v).toLocaleString('en-GB') : (+v).toPrecision(5));

// ── names: the OI feed's pair keys ↔ the terminal's market ids ──
export const OI_TO_ID = { 'EUR/USD': 'EURUSD', 'GBP/USD': 'GBPUSD', 'USD/JPY': 'USDJPY', 'AUD/USD': 'AUDUSD', 'XAU/USD': 'GOLD', 'USD/CAD': 'USDCAD', 'USD/CHF': 'USDCHF', NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000',
  'XAG/USD': 'SILVER', 'XCU/USD': 'COPPER', 'XPT/USD': 'PLATINUM', 'XPD/USD': 'PALLADIUM', WTICO_USD: 'WTI', BCO_USD: 'BRENT', NATGAS_USD: 'NATGAS',
  CORN_USD: 'CORN', SOYBN_USD: 'SOYBEANS', WHEAT_USD: 'WHEAT' };
const HEDGE_TO_ID = { EUR_USD: 'EURUSD', GBP_USD: 'GBPUSD', USD_JPY: 'USDJPY', AUD_USD: 'AUDUSD', XAU_USD: 'GOLD', USD_CAD: 'USDCAD', USD_CHF: 'USDCHF', NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000' };
export const NAME = { EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY', AUDUSD: 'AUD/USD', GOLD: 'Gold', USDCAD: 'USD/CAD', USDCHF: 'USD/CHF', NQ: 'Nasdaq 100', SPX500: 'S&P 500', US30: 'Dow', US2000: 'Russell 2000',
  NZDUSD: 'NZD/USD', GBPJPY: 'GBP/JPY', SILVER: 'Silver', COPPER: 'Copper', PLATINUM: 'Platinum', PALLADIUM: 'Palladium', WTI: 'WTI crude', BRENT: 'Brent crude', NATGAS: 'Natural gas',
  CORN: 'Corn', SOYBEANS: 'Soybeans', WHEAT: 'Wheat' };
/** The markets the Swing Map (and so "The path") covers: SWING_MAP_INSTRUMENTS in server.js, DESK_SUBSETS.swingMap in js/deskPack.js. */
export const PATH_MARKETS = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'GBPJPY', 'GOLD', 'NQ', 'SPX500'];
/** The Options tab's one market list (owner 2026-11-10: one selector per tab), in a fixed order: metals, indices, FX, energy. */
const ORDER = ['GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'PALLADIUM', 'NQ', 'SPX500', 'US30', 'US2000', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'GBPJPY', 'WTI', 'BRENT', 'NATGAS', 'CORN', 'SOYBEANS', 'WHEAT'];
export function optionMarkets(...keyLists) {
  const ids = new Set(keyLists.flat().filter(Boolean).map(idOf));
  return [...ids].sort((a, b) => ((ORDER.indexOf(a) + 1) || 99) - ((ORDER.indexOf(b) + 1) || 99) || a.localeCompare(b));
}
export const idOf = k => OI_TO_ID[k] ?? HEDGE_TO_ID[k] ?? String(k ?? '').replace(/[/_]/g, '').toUpperCase();
/** The skew pull's row ids (/api/options-skew: currency or futures roots) -> the tab's market ids. */
export const SKEW_TO_ID = { EUR: 'EURUSD', GBP: 'GBPUSD', JPY: 'USDJPY', AUD: 'AUDUSD', CAD: 'USDCAD', CHF: 'USDCHF', NZD: 'NZDUSD', GOLD: 'GOLD', NQ: 'NQ', ES: 'SPX500', WTI: 'WTI', CL: 'WTI', SILVER: 'SILVER' };
/** The tab's panels, in the words the market bar uses to say which ones cover a market. */
export const PANELS = { terrain: 'terrain', smile: 'intraday IV smile (index chains)', lines: 'option lines', path: 'path', pc: 'calls against puts', dealers: 'dealer hedging', skew: 'skew' };
/** cover = { terrain: [ids], smile, lines, path, pc, dealers, skew } -> Map(id -> [panel keys]). The picker lists a market only
 *  when at least one panel has data for it (GBP/JPY had none and was listed). */
export function marketCoverage(cover = {}) {
  const out = new Map();
  for (const [k, ids] of Object.entries(cover)) for (const id of ids ?? []) { if (!out.has(id)) out.set(id, []); if (!out.get(id).includes(k)) out.get(id).push(k); }
  return out;
}
/** The market bar's line for one market: which panels cover it. */
export function coverageLine(id, cov) {
  const ks = cov?.get(id) ?? []; if (!ks.length) return `No panel has a book for ${NAME[id] ?? id} today.`;
  const miss = Object.keys(PANELS).filter(k => !ks.includes(k));
  return `${NAME[id] ?? id} is covered by: ${ks.map(k => PANELS[k]).join(', ')}${miss.length ? `. Not covered: ${miss.map(k => PANELS[k]).join(', ')}` : ''}.`;
}

// ── what the Evidence Book says about each kind of reading (js/deskEvidence.js ids in brackets) ──
export const EVIDENCE = {
  pc: { word: 'UNTESTED', line: 'The put/call ratio has not been tested here: positioning, not a forecast.' },
  max_pain: { word: 'NO PIN FOUND', line: 'Max pain is not shown to pin price (swing-walk-max-pain; oi-max-pain was banked null, reopened by a code audit, not settled).' },
  call_wall: { word: 'NULL', line: 'Walls behaved like ordinary levels in a placebo test (wall-placebo).' },
  put_wall: { word: 'NULL', line: 'Walls behaved like ordinary levels in a placebo test (wall-placebo).' },
  gamma_switch: { word: 'STATE LINE', line: 'Where the site\'s gamma state turns. A tested link to the size of the day exists on the S&P 500 only (gex-range); trading the flip lost money.' },
  gamma_flip: { word: 'NULL', line: 'Trading the flip lost money in FX and indices (gamma-regime-trades, gamma-regime-trades-fx).' },
  gex_flip: { word: 'NULL', line: 'Trading the flip lost money in FX and indices (gamma-regime-trades, gamma-regime-trades-fx).' },
  hvl: { word: 'NULL', line: 'A gamma line: trading it lost money (gamma-regime-trades).' },
  oi_volume: { word: 'UNTESTED', line: 'Heavy strikes: shown as context.' },
  oi_cluster: { word: 'UNTESTED', line: 'Clusters of open interest: shown as context.' },
  zones: { word: 'NULL', line: 'Price did not walk towards the big strikes or the OI centre (swing-walk-strike, swing-walk-oi-centre).' },
};
const EVC = { NULL: 'dn', UNTESTED: '', UNDERPOWERED: 'gold' };
/** The evidence chip of the gamma state on one market (js/gammaWords.js): only the S&P's is a tested effect. */
export const gammaChip = id => { const e = gammaEvidenceOf(id); return `<span class="chip ${e.verdict === 'validated' ? 'up' : e.verdict === 'underpowered' ? 'gold' : ''}" title="${esc(e.line)}${e.id ? ` Evidence Book: ${esc(e.id)}.` : ''}" style="font-size:9px">${esc(e.word)}</span>`; };
export const evChip = k => { const e = EVIDENCE[k] ?? EVIDENCE.oi_cluster; return `<span class="chip ${EVC[e.word] ?? ''}" title="${esc(e.line)}" style="font-size:9px">${esc(e.word)}</span>`; };
const LTYPE = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v.name]));   // the site's names (js/optionLevels.js)
// Two flips are listed for one expiry, and they are two sums (js/gammaFlow.js gammaFlip, js/gammaGreeks.js gexFlipPrice / js/oi.js gexFlipCrossings). Each is named by what it is
// worked out from (site review 2026-12-28: "GEX flip 29d 3647.6" and "Gamma flip 29d 3607.8" stood in one table with nothing to tell them apart).
export const FLIP_NOTE = FLIP_RANK;
const LCOL = { gamma_switch: 'var(--pur2)', call_wall: 'var(--dn)', put_wall: 'var(--up)', max_pain: 'var(--gold)', gamma_flip: 'var(--pur3)', gex_flip: 'var(--pur3)', hvl: 'var(--pur3)', oi_volume: 'var(--blue)', oi_cluster: 'var(--blue)' };

/** Put/call ratio history → { last, pct (0-100, where today sits in its own history), chg5, n, spark } */
//   A day whose calls and puts equal the session before is a repeat, not a reading: no new CME settlement (Thanksgiving,
//   26 Nov 2026; also 18=19 Nov and 23=24 Nov), so it is dropped before the percentile; `repeat` says the latest day was one.
//   A one-day move in total open interest of more than ROLL_JUMP (an expiry rolling off: gold 416,945 -> 149,627 on 25 Nov
//   2026) makes the ratio a different book, so a reading within ROLL_DAYS settlements of one is flagged `roll`.
export const ROLL_JUMP = 0.5, ROLL_DAYS = 10;   // index books churn as weeklies roll off; half the book in a day is a roll
export function dedupeHist(rows = []) {
  const out = []; let repeat = false;
  for (const r of rows ?? []) {
    const p = out.at(-1);
    if (p && fin(r.calls) && fin(r.puts) && r.calls === p.calls && r.puts === p.puts) { repeat = true; continue; }
    out.push(r); repeat = false;
  }
  return { rows: out, repeat, repeatDate: repeat ? rows.at(-1)?.date ?? null : null };
}
// `now` = the ratio the card prints, when it comes from a fresher pull than the history's last row: the percentile is then of that number
//   (review 2026-11-27: "1.56 puts per call" printed beside "calls much heavier than usual", the reading of an older row).
export function pcStats(rows = [], now = null) {
  const dd = dedupeHist(rows), rs = dd.rows.filter(r => fin(r.pc)), v = rs.map(r => r.pc); if (!v.length) return null;
  const last = fin(now) ? +now : v.at(-1), pct = Math.round((v.filter(x => x < last).length + 0.5 * Math.max(0, v.filter(x => x === last).length - 1)) / Math.max(1, v.length - 1) * 100);
  const tot = r => (fin(r.calls) && fin(r.puts) ? r.calls + r.puts : null);
  let roll = null;
  for (let i = Math.max(1, rs.length - ROLL_DAYS); i < rs.length; i++) { const a = tot(rs[i - 1]), b = tot(rs[i]); if (a > 0 && b != null && Math.abs(b / a - 1) > ROLL_JUMP) roll = { date: rs[i].date, from: a, to: b }; }
  return { last, pct: v.length >= 20 ? Math.max(0, Math.min(100, pct)) : null, chg5: v.length > 5 ? last - v.at(-6) : null, n: v.length, spark: v.slice(-60), from: rs[0]?.date, to: rs.at(-1)?.date,
    repeat: dd.repeat, repeatDate: dd.repeatDate, roll };
}
/** A plain reading of the ratio against its own past. */
export function pcRead(st) {
  if (!st) return { word: 'no data', cls: '' };
  if (st.pct == null) return { word: 'short history', cls: '' };
  if (st.roll) return { word: 'after the roll: not comparable yet', cls: 'gold' };
  if (st.pct >= 85) return { word: 'puts much heavier than usual', cls: 'dn' };
  if (st.pct >= 65) return { word: 'puts heavier than usual', cls: 'dn' };
  if (st.pct <= 15) return { word: 'calls much heavier than usual', cls: 'up' };
  if (st.pct <= 35) return { word: 'calls heavier than usual', cls: 'up' };
  return { word: 'a usual mix', cls: '' };
}

/** The gauge: calls (green) on the left, puts (red) on the right; the needle at the puts' share of open interest. */
export function gaugeSvg(pc, { w = 150, pct = null } = {}) {
  const h = Math.round(w * 0.6), cx = w / 2, cy = h - 8, r = w / 2 - 10;
  const arc = (a0, a1, col) => { const p = a => [cx - r * Math.cos(a), cy - r * Math.sin(a)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round"/>`; };
  const share = fin(pc) && pc >= 0 ? pc / (1 + pc) : null, a = share == null ? null : Math.PI * share;
  const nx = a == null ? cx : cx - (r - 14) * Math.cos(a), ny = a == null ? cy : cy - (r - 14) * Math.sin(a);
  // where the ratio sits in its own history, as a tick on the arc
  const tick = fin(pct) ? (() => { const q = Math.PI * (pct / 100), x0 = cx - (r + 7) * Math.cos(q), y0 = cy - (r + 7) * Math.sin(q), x1 = cx - (r - 7) * Math.cos(q), y1 = cy - (r - 7) * Math.sin(q); return `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="var(--tx3)" stroke-width="2"><title>today's ratio sits at the ${ordinal(pct)} percentile of its own history</title></line>`; })() : '';
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="max-width:100%;height:auto" role="img" aria-label="calls against puts gauge">${arc(0.02, Math.PI / 2 - 0.03, 'var(--up)')}${arc(Math.PI / 2 + 0.03, Math.PI - 0.02, 'var(--dn)')}${tick}${a == null ? '' : `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="var(--tx)" stroke-width="3" stroke-linecap="round"/>`}<circle cx="${cx}" cy="${cy}" r="5" fill="var(--tx)"/><text x="8" y="${h - 1}" font-size="9" fill="var(--up)">calls</text><text x="${w - 8}" y="${h - 1}" font-size="9" text-anchor="end" fill="var(--dn)">puts</text></svg>`;
}
export function spark(vals, w = 120, h = 26, col = 'var(--pur2)') {
  const v = (vals ?? []).filter(fin); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1;
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path d="${v.map((x, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * w).toFixed(1)},${(h - 2 - (x - lo) / sp * (h - 4)).toFixed(1)}`).join('')}" fill="none" stroke="${col}" stroke-width="1.5"/></svg>`;
}

/** One market's positioning card. */
/** The front expiry: the nearest one still trading that holds at least a tenth of the open interest (gold showed OGG7 at
 *  61 days while OGF7 at 32 days held more). legs = [{ dte, code, oi }] from the stored book; capture = its date. */
export function frontOf(legs = [], { now = Date.now(), pair = '', capture = null } = {}) {
  const today = londonDate(now);
  const live = (legs ?? []).filter(l => fin(l.dte)).map(l => ({ ...l, exp: bookExpiry(capture, l.dte, l.code) })).filter(l => !l.exp || !isExpired(l.exp, pair, now, l.code));
  const tot = live.reduce((a, l) => a + (l.oi ?? 0), 0); if (!(tot > 0)) return null;
  const f = live.filter(l => (l.oi ?? 0) >= 0.1 * tot).sort((a, b) => ((a.exp ?? '') < (b.exp ?? '') ? -1 : 1))[0];
  return f ? { dte: f.exp ? dteOf(today, f.exp) : f.dte, code: f.code ?? null, expiry: f.exp, share: f.oi / tot } : null;
}
const chgT = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('en-GB')}`;
export function gaugeCard(row, hist, { click = true, front = null } = {}) {
  const id = idOf(row.pair), b = wholeBook(row), rows = (hist ?? []).filter(r => r.bookCalls >= THIN_SIDE && r.bookPuts >= THIN_SIDE).map(r => ({ date: r.date, pc: r.bookPuts / r.bookCalls, calls: r.bookCalls, puts: r.bookPuts }));
  const st = b?.pc != null ? pcStats(rows, b.pc) : null, dd = dedupeHist(rows).rows, last = dd.at(-1), prev = dd.at(-2);
  const fe = front ?? (fin(row.dte) ? { dte: row.dte } : null), day = row.gamma?.bookDay ?? row.oiAsOf ?? null;
  const past = st?.pct != null ? `higher than ${st.pct}% of the last ${st.n} settlements` : `history: ${dd.length} of 20 settlements held, so no comparison yet`;
  const md = mainNow({ key: row.pair, savedAt: fin(row.savedAtMs) ? new Date(row.savedAtMs).toISOString() : null, dte: row.dte, expiry: row.expiry ?? null }).dte;
  const main = fin(row.totalCallOI) && fin(row.totalPutOI) ? `main expiry${fin(md) ? `, ${md}d` : ''}: ${cnt(row.totalPutOI)} puts · ${cnt(row.totalCallOI)} calls` : '';
  return `<div class="card opt-g${click ? ' tt-click' : ''}" ${click ? `data-pair="${esc(id)}"` : ''} style="text-align:center"><div class="lbl">${esc(NAME[id] ?? row.pair)}</div>${gaugeSvg(b?.pc)}
<div class="mono" style="font-size:18px">${b?.pc != null ? b.pc.toFixed(2) : '–'} <span class="muted" style="font-size:11px">puts per call</span></div>
<div class="mono" style="font-size:12px;margin:2px 0">${esc(bookLine(row))}</div>
<div class="muted" style="font-size:11px">${b?.thin ? `under ${cnt(THIN_SIDE)} on one side: too few for a ratio` : b ? esc(past) : ''}</div>
<div>${dd.length >= 20 ? spark(st?.spark) : ''}</div>
<div class="muted mono" style="font-size:11px">${[day ? `CME settlement ${esc(dm(day))}` : 'CME, settlement day not stated', last && prev ? `${chgT(last.calls - prev.calls)} calls, ${chgT(last.puts - prev.puts)} puts since the settlement before${Math.abs((last.calls + last.puts) / Math.max(1, prev.calls + prev.puts) - 1) > 0.15 ? ` (${Math.round(((last.calls + last.puts) / Math.max(1, prev.calls + prev.puts) - 1) * 100)}% of the book: usually an expiry leaving the count)` : ''}` : '', esc(main), row.gamma?.state ? `<span title="${esc(`${gammaLine(row.gamma)}. ${gammaTimes(row.gamma)}`)}">dealers ${gammaShort(row.gamma)}</span>` : '', fin(fe?.dte) ? `<span title="${fe.code ? `${esc(fe.code)}: the nearest expiry still trading that holds at least a tenth of the open interest` : 'the expiry the levels are read from'}">nearest expiry with a tenth of the book: ${fe.dte}d</span>` : ''].filter(Boolean).join('<br>')}</div></div>`;
}

/** The whole book, both sides, every listed expiry (js/gammaState.js bookOI): { calls, puts, expiries, pc, thin }, or null when it was not read.
 *  thin: a side under THIN_SIDE contracts, where a handful of trades moves the ratio, so no ratio is given. */
export const THIN_SIDE = 1000;
export function wholeBook(row) {
  const b = row?.gamma?.bookOI; if (!fin(b?.calls) || !fin(b?.puts) || b.calls + b.puts <= 0) return null;
  const thin = b.calls < THIN_SIDE || b.puts < THIN_SIDE;
  return { calls: b.calls, puts: b.puts, expiries: b.expiries ?? null, pc: thin ? null : b.puts / b.calls, thin };
}
const cnt = v => Math.round(v).toLocaleString('en-GB');
/** The counts under a ratio, with where they come from: what is open, how many expiries, which settlement. */
export function bookLine(row) {
  const b = wholeBook(row); if (!b) return 'whole book not read';
  return `${cnt(b.puts)} puts · ${cnt(b.calls)} calls${b.expiries ? `, ${b.expiries} expir${b.expiries === 1 ? 'y' : 'ies'}` : ''}`;
}
/** Positioning: every market's gauge. */
export function positioningHtml(oi, hist, { fronts = {} } = {}) {
  if (!oi?.ok) return globalThis.loadFail?.html('Put/call positioning', oi) ?? `<div class="card muted">Put/call positioning: could not load.</div>`;
  const rows = (oi.pairs ?? []).filter(p => wholeBook(p) || fin(p.pcRatio)), bs = rows.map(wholeBook).filter(b => b?.pc != null);
  const puts = bs.filter(b => b.pc > 1).length, calls = bs.filter(b => b.pc < 1).length, thin = rows.filter(r => wholeBook(r)?.thin).map(r => NAME[idOf(r.pair)] ?? r.pair);
  return `<div class="card glow"><p style="margin:0">Counting every listed expiry: more puts than calls are open in <b>${puts}</b> of ${bs.length} markets, more calls than puts in <b>${calls}</b>.${thin.length ? ` Too few contracts for a ratio: ${esc(thin.join(', '))}.` : ''} This is a count of open contracts. It does not show who bought and who sold, so it says nothing about which way anyone expects price to go. ${evChip('pc')}</p></div>
<div class="opt-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px;margin-top:10px">${rows.map(r => gaugeCard(r, hist?.markets?.[r.pair], { front: fronts[r.pair] ?? null })).join('')}</div>
<p class="tt-note">Source: CME futures options, open interest at the settlement named on each card, all listed expiries added together (one expiry alone jumps when it rolls off, and a small weekly can hold almost no calls). The needle is the puts' share of the contracts. There is no natural 50/50, so a level is worth reading only against the same market's own past: the whole-book count is saved each night from late December 2026, and the comparison appears once 20 settlements are held. The main expiry is the one the option lines are read from. This count covers the futures options on six dollar pairs, gold and three equity indices (their cards are under Equity index options): silver, oil, copper and the other markets in the selector have no card because their books are not in it. The Cboe index books are not in these counts.</p>`;
}

/** '27/11/2026, 06:45:24' (London wall time, as /api/oi-today stamps a book) -> epoch ms, or null. The age chip read savedAtMs, which those rows never carry. */
export function ukStampMs(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(s ?? '')); if (!m) return null;
  const guess = Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] ?? 0));
  const w = new Date(guess).toLocaleString('en-GB', { timeZone: 'Europe/London', hourCycle: 'h23' }), n = /^(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2}):(\d{2})/.exec(w);
  if (!n) return null;
  const wall = Date.UTC(+n[3], +n[2] - 1, +n[1], +n[4], +n[5], +n[6]);
  return guess - (wall - guess);
}
/** The book's capture date (London) from its stamp '27/11/2026, 06:45:24'. */
export const captureDateOf = row => { const ms = row?.savedAtMs ?? ukStampMs(row?.savedAt); return fin(ms) ? londonDate(ms) : null; };
/** The distance unit by market: pips for FX, dollars for metals, points for indices and the rest. */
export const distUnit = pair => { const k = productOf(pair); return k === 'fx' ? 'pips' : k === 'metal' ? '$' : 'pts'; };
const SWITCH = new Set(['gamma_flip', 'gex_flip']);
/**
 * The lines of a market from the core's one level list (js/core/oiLevels.js), in the shape of the /api/oi-today rows, whose 4-hour touch odds they borrow by kind, days and price.
 * Without a core market the reply's own levels are used, as before the list existed.
 */
export function coreLineRow(row, m) {
  // the capture's own list: lineRows below drops the finished expiries itself, so it can say which ones left
  const L = levelsOf(m, { all: true }); if (!row || !L.length) return row ?? null;
  const spot = fin(m.gamma?.price) ? +m.gamma.price : fin(m.spot) ? +m.spot : +row.spot, pip = Math.abs(spot) >= 20 ? 0.01 : 0.0001, own = row.levels ?? [];
  const levels = L.map(l => { const t = own.find(o => o.type === l.kind && (o.dte ?? null) === (l.dte ?? null) && Math.abs(o.price / l.price - 1) < 5e-4) ?? own.find(o => o.type === l.kind && Math.abs(o.price / l.price - 1) < 2e-4);
    return { ...l, type: l.kind, tier: l.kind === 'gamma_switch' || !/_wall$/.test(l.kind) ? null : l.tier, distPips: (l.price - spot) / pip, touchPct: t?.touchPct ?? null }; });
  return { ...row, spot, gamma: m.gamma ?? row.gamma, levels, savedAtMs: Date.parse(m.savedAt ?? '') || row.savedAtMs, core: true };
}
/**
 * The option lines a desk can still use, merged by price.
 *  - each line's expiry date: from the stored book's contract code for that DTE where it decodes, else capture date + DTE;
 *    a line whose expiry has stopped trading is dropped (the 06:45 capture lists today's expiries all day, with touch odds)
 *  - days to expiry counted from today's date (one rule for every market)
 *  - a call wall below the price is call open interest below the price (in the money: not resistance), a put wall above
 *    the price likewise; they keep their place but say so
 *  - lines at one price are one row with several labels, so a repeat cannot use up the "five nearest each side"
 * legs = [{ dte, code }] from the stored book (oiBookLegs). Returns { rows, gone, unit, switches }.
 */
export function lineRows(row, { now = Date.now(), legs = [] } = {}) {
  if (!row) return { rows: [], gone: 0, unit: 'pips', switches: [] };
  const cap = captureDateOf(row), today = londonDate(now), unit = distUnit(row.pair), spot = +row.spot;
  // two contracts can share a DTE (E3DZ6 and the ESZ6 quarterly both read 21): the one holding the most open interest is the book
  const codeOf = d => (legs ?? []).filter(l => l.dte === d).sort((a, b) => (b.oi ?? 0) - (a.oi ?? 0))[0]?.code ?? null;
  const goneExp = new Set(), rows = new Map();
  for (const l of row.levels ?? []) {
    if (!fin(l.price) || !fin(l.distPips)) continue;
    const code = fin(l.dte) ? codeOf(l.dte) : null, exp = fin(l.dte) && cap ? bookExpiry(cap, l.dte, code) : null;
    if (exp && isExpired(exp, row.pair, now, code)) { goneExp.add(exp); continue; }
    const above = fin(spot) ? l.price > spot : l.distPips > 0;
    let label = LTYPE[l.type] ?? l.type, note = '';
    if (l.type === 'call_wall' && !above) { label = 'Call OI below price'; note = 'calls in the money: not resistance'; }
    if (/_wall$/.test(l.type) && l.book === 'main' && !l.headline) label = l.type === 'call_wall' ? 'Another call wall' : 'Another put wall';
    if (l.type === 'put_wall' && above) { label = 'Put OI above price'; note = 'puts in the money: not support'; }
    const dist = unit === 'pips' ? +l.distPips : fin(spot) ? l.price - spot : null;
    const key = (+l.price).toPrecision(7);
    const g = rows.get(key) ?? { price: +l.price, dist, above, items: [], touch: null, headline: false }, days = exp ? dteOf(today, exp) : fin(l.dte) ? l.dte : null;
    if (l.headline) g.headline = true; if (fin(l.strike)) g.strike = l.strike;
    g.items.push({ type: l.type, label, tier: l.tier ?? null, note, exp, dte: days, code: l.code ?? code, book: l.book ? bookWords(l.book, { code: l.code, dte: days }) : null, headline: !!l.headline });
    if (fin(l.touchPct)) g.touch = Math.max(g.touch ?? 0, l.touchPct);
    rows.set(key, g);
  }
  const all = [...rows.values()];
  const switches = all.flatMap(g => g.items.filter(i => SWITCH.has(i.type)).map(i => ({ ...i, price: g.price, dist: g.dist })));
  return { rows: all, gone: goneExp.size, goneDates: [...goneExp].sort(), unit, switches };
}
/** What the touch odds are, in the one sentence both panels that print them use (Option lines and The day ahead). */
export const TOUCH_NOTE = 'The share of simulated price paths that trade at the level within the window, corrected on past data for this instrument or its class (fitted on one stretch of history and checked on a later one). It is a chance of being reached, not of holding. The live figures on this page have not been scored afterwards.';
const dteTxt = d => (d === 0 ? 'today' : `${d}d`);
/** The levels ladder for one market: lines above and below the price, nearest first. opts: { now, legs }. The gamma state is the
 *  row's own `gamma` (the core's one state). */
export function ladderHtml(row0, { now = Date.now(), legs = [], core = null, sigma = null } = {}) {
  if (!row0) return '';
  const row = core ? coreLineRow(row0, core) : row0, id = idOf(row.pair), R = lineRows(row, { now, legs });
  // the five nearest each side, and always the headline levels, however far (gold's main-expiry max pain sits 7% above the price and was never on this table while the Pair card printed it)
  const pick = l => l.filter((g, i) => i < 5 || g.headline);
  const above = pick(R.rows.filter(g => g.above).sort((a, b) => a.price - b.price)).reverse(), below = pick(R.rows.filter(g => !g.above).sort((a, b) => b.price - a.price));
  // 2 decimals between 100 and 1000 (USD/JPY 159.56, not 159.6, so the pips column agrees with the prices beside it)
  const px = v => (Math.abs(v) >= 1000 ? (+v).toFixed(1) : Math.abs(v) >= 100 ? (+v).toFixed(2) : (+v).toFixed(4));
  const dist = v => (!fin(v) ? '–' : R.unit === '$' ? `${v > 0 ? '+' : v < 0 ? '−' : ''}$${Math.abs(v).toFixed(2)}` : R.unit === 'pts' ? sg(v, Math.abs(v) >= 100 ? 0 : 1) : sg(v, 0));
  const sg1 = fin(sigma) && sigma > 0;   // the day's size from the S/R zones reply, so one level is one number of day-sizes away on both panels
  const lab = i => `<i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${LCOL[i.type] ?? 'var(--flat)'};margin-right:5px"></i><span${KIND[i.type]?.how ? ` title="${esc(KIND[i.type].how)}"` : ''}>${i.headline ? '<b>' : ''}${esc(i.label)}${i.headline ? '</b>' : ''}</span>${i.book ? ` <span class="muted" style="font-size:10.5px">${esc(i.book)}</span>` : ''}${i.headline ? ' <span class="chip" style="font-size:9px" title="One of the site\'s four headline levels: the figures the Pair page and the read tiles print.">HEADLINE</span>' : ''}${i.tier ? ` <span class="muted" style="font-size:10px">${esc(i.tier)}</span>` : ''}${i.note ? ` <span class="muted" style="font-size:10px" title="${esc(i.note)}">(ITM)</span>` : ''}`;
  const tr = g => { const dtes = [...new Set(g.items.map(i => i.dte).filter(fin))].sort((a, b) => a - b), types = [...new Set(g.items.map(i => i.type))];
    const expTitle = [...new Set(g.items.map(i => (i.exp ? `${dm(i.exp)}${i.code ? ` (${i.code})` : ''}` : null)).filter(Boolean))].join(', ');
    const chips = [...new Map(types.map(t => [(EVIDENCE[t] ?? EVIDENCE.oi_cluster).word, t])).values()];   // one chip per verdict word
    return `<tr><td>${g.items.map(lab).join('<br>')}</td><td class="n mono muted"${expTitle ? ` title="expires ${esc(expTitle)}"` : ''}>${dtes.length ? dtes.map(dteTxt).join(', ') : '–'}</td><td class="n mono">${px(g.price)}</td><td class="n mono ${g.above ? 'up' : 'dn'}">${dist(g.dist)}</td>${sg1 ? `<td class="n mono">${fin(row.spot) ? `${((g.price - row.spot) / sigma) > 0 ? '+' : ''}${((g.price - row.spot) / sigma).toFixed(2)}σ` : '–'}</td>` : ''}<td class="n mono">${fin(g.touch) ? `${g.touch}%` : '–'}</td><td>${chips.map(evChip).join(' ')}</td></tr>`; };
  // the gamma lines in the table are single-expiry or summed-profile lines; the one state changes sign at one price, said once
  const swTxt = row.gamma?.state ? `<b>Gamma state:</b> ${esc(gammaLine(row.gamma))}${gammaSwitch(row.gamma) ? `; ${esc(gammaSwitch(row.gamma))}` : ''}. ${esc(gammaMoved(row.gamma))} ${esc(gammaTimes(row.gamma))}.${R.switches.length ? ` ${esc(FLIP_NOTE)}` : ''}` : row.gamma?.why ? `<b>Gamma state:</b> ${esc(gammaLine(row.gamma))}.` : '';
  const gone = R.gone ? ` ${R.gone === 1 ? 'One expiry' : `${R.gone} expiries`} (${R.goneDates.map(dm).join(', ')}) ${R.gone === 1 ? 'has' : 'have'} stopped trading, so ${R.gone === 1 ? 'its lines are' : 'their lines are'} left out.` : '';
  return `<div class="card"><div class="ch"><span class="lbl">${esc(NAME[id] ?? row.pair)} · option lines</span><span class="r muted">${row.savedAt ? `book ${esc(row.savedAt)} ${tileChip('oi-store', { asOf: row.savedAtMs ?? ukStampMs(row.savedAt) })}` : ''}</span></div><div class="scroll"><table><thead><tr><th>Line</th><th class="n" title="days to the expiry the line comes from, counted from today's date (hover for the date): two lines of one kind are two expiries">Expiry</th><th class="n">Price</th><th class="n">${R.unit === '$' ? '$ away' : R.unit === 'pts' ? 'Points' : 'Pips'}</th>${sg1 ? `<th class="n" title="Distance in one-day sizes: the vol forecast's one-day σ after its event adjustment, the same one the S/R zones use.">Day <span style="text-transform:none">σ</span></th>` : ''}<th class="n" title="${esc(TOUCH_NOTE)}">Touch 4h</th><th>Evidence</th></tr></thead><tbody>${above.map(tr).join('')}<tr style="background:var(--bg3)"><td><b>Price now</b></td><td></td><td class="n mono"><b>${fin(row.spot) ? px(row.spot) : '–'}</b></td><td colspan="${sg1 ? 4 : 3}" class="muted" style="font-size:11px">${row.gamma?.state ? `dealers estimated ${gammaShort(row.gamma)}` : ''}</td></tr>${below.map(tr).join('')}</tbody></table></div>
<details class="tt-note"><summary>What the names mean, and which flip is the headline</summary>${swTxt ? `<p style="margin:6px 0">${swTxt}</p>` : ''}
<p style="margin:6px 0 0">The five nearest prices each side, plus the four headline levels however far; lines at one price share a row. Every kind carries the Evidence Book's word: walls tested NULL and no pin at max pain was found (they behave like ordinary levels), so read them as where open interest sits, not where price must go. A call wall below the price (or a put wall above it) is open interest already in the money, marked ITM: not resistance or support.${gone}${row.basisStale ? ' The futures-to-spot basis is over 4 hours old, so lines can be a few pips off.' : ''}</p></details></div>`;
}

/** The IV smile's source chip (js/smileChart.js mountSmile `sourceHtml`): the delayed Cboe chain, or the laptop's IBKR pull with its age
 *  (amber past 2 days, red past 5: LAPTOP_TILES 'index-smile'), from /api/cboe-contracts `source` / `asOfMs` / `ageH`. */
export function smileSourceHtml(j, { now = Date.now() } = {}) {
  if (!j?.ok) return '';
  if (j.source === 'ibkr') {
    // why the chain is old, and since when, in the reader's words beside the chip (site review 2026-12-28: "IBKR chain pulled 5 days ago · stale" said neither)
    const code = /\b(\d{3})\b/.exec(String(j.cboeError ?? ''))?.[1], days = fin(j.ageH) ? Math.round(j.ageH / 24) : null;
    const when = fin(j.asOfMs) ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(j.asOfMs) : null;
    const why = `Cboe ${code ? `refused its option chain (error ${code})` : 'did not serve its option chain'}, so this smile is the laptop's own IBKR pull${when ? ` of ${when} London, the last time that pull ran` : ''}.${days != null && days >= 2 ? ` It is ${days} days old: read the shape, not the levels, and expect its vols to differ from the skew table and The read, which come from this morning's CME book.` : ''}`;
    return `<span class="chip" title="Cboe did not serve its chain, so this is the laptop's own IBKR pull">IBKR</span>${days >= 2 ? ` <span class="chip dn"><b>${days} DAYS OLD</b></span>` : ''} ${tileChip('index-smile', { asOf: j.asOfMs, ageH: j.ageH, now, source: 'laptop IBKR pull (scripts/ibkr/refresh_index_smile.py)' })} <span class="muted" data-smile-why style="font-size:11.5px">${esc(why)}</span>`;
  }
  return `<span class="chip" title="Cboe's free delayed quotes (about 15 minutes behind)">Cboe</span> ${ageChip({ asOf: j.asOfMs, ageH: j.ageH, now, what: 'chain quoted', warnH: 30, badH: 96, source: 'delayed Cboe chain' })}`;
}
/** The gamma cards: every market of the core open-interest dataset (/api/core/oi), its one state, where the sign changes, both times, the hedge after a
 *  1% move under the stated assumption, and what our tests say about it. A market with no read says why. coreOi = the core answer. */
export function dealersHtml(coreOi) {
  const mk = coreOi?.data?.markets; if (!mk) return globalThis.loadFail?.html('Dealer gamma', coreOi) ?? '<div class="card muted">Dealer gamma: could not load.</div>';
  const rows = Object.values(mk).filter(m => m?.gamma).map(m => ({ id: idOf(m.key), m, g: m.gamma })).sort((a, b) => ((ORDER.indexOf(a.id) + 1) || 99) - ((ORDER.indexOf(b.id) + 1) || 99));
  // 2026-12-29: the evidence sentence and the book's times were printed on every one of the 17 cards, word for word. The sentence most cards share and the
  // times most cards share are said once at the top; a card prints its own only where it differs (the S&P's tested effect, a book captured at another time),
  // and keeps the shared ones in its hover.
  const mode = xs => { const c = new Map(); for (const x of xs) if (x) c.set(x, (c.get(x) ?? 0) + 1); const top = [...c.entries()].sort((a, b) => b[1] - a[1])[0]; return top && top[1] > 1 ? top[0] : null; };
  const live = rows.filter(r => r.g.state), commonLine = mode(live.map(r => gammaEvidenceOf(r.id).line)), commonTimes = mode(live.map(r => gammaTimes(r.g)));
  const card = ({ id, m, g }) => { const ev = gammaEvidenceOf(id), name = esc(NAME[id] ?? m.key), head = chip => `<div class="ch"><span class="lbl">${name}</span><span class="r" style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${chip}${gammaChip(id)}</span></div>`;
    if (!g.state) return `<div class="card" data-pair="${esc(id)}" data-gamma="none" style="opacity:.75">${head('')}<div class="muted" style="font-size:12px">${esc(gammaLine(g).replace(/^n/, 'N'))}.</div></div>`;
    const up = g.hedge1pct?.up ?? 0, dn = g.hedge1pct?.down ?? 0, top = Math.max(Math.abs(up), Math.abs(dn), 1);
    const bar = (label, v) => `<div style="display:flex;gap:6px;align-items:center;margin:3px 0;font-size:11px"><span class="muted" style="width:50px">${label}</span><div style="flex:1;height:8px;background:var(--bg3);border-radius:4px;position:relative"><i style="position:absolute;${v < 0 ? 'right:50%' : 'left:50%'};top:0;bottom:0;width:${(Math.abs(v) / top * 50).toFixed(0)}%;background:${v < 0 ? 'var(--dn)' : 'var(--up)'};border-radius:4px"></i></div><span class="mono" style="width:104px;text-align:right">${v < 0 ? 'sell' : 'buy'} ${big(Math.abs(v))}</span></div>`;
    const ownLine = ev.line !== commonLine, ownTimes = gammaTimes(g) !== commonTimes;
    return `<div class="card tt-click" data-pair="${esc(id)}" data-gamma="${esc(g.state)}" title="${esc(`${ev.line} ${gammaTimes(g)}`)}">${head(`<span class="chip">dealers ${gammaShort(g)}</span>`)}
<div class="mono" style="font-size:12px">at ${esc(gammaLine(g).replace(/^.* at /, ''))} · ${esc(gammaSwitch(g) || 'no gamma flip within 25% of price')}</div>
${bar('fall 1%', dn)}${bar('rise 1%', up)}${dn && up && Math.sign(dn) === Math.sign(up) ? `<div class="muted" style="font-size:11px">The same side both ways because the sign changes inside a 1% move${fin(g.switchPrice) ? ` (at ${lvPx(g.switchPrice)})` : ''}: the label is for the price now, not for the whole move.</div>` : ''}
${g.changedSinceCapture || ev.quote || ownLine ? `<div style="font-size:12px">${g.changedSinceCapture ? `<b>${esc(gammaMoved(g))}</b> ` : ''}${ev.quote ? `${esc(ev.quote)} ` : ''}${ownLine ? `<span class="muted">${esc(ev.line)}</span>` : ''}</div>` : ''}
${ownTimes ? `<div class="muted" style="font-size:11px;margin-top:4px">${esc(gammaTimes(g))}</div>` : ''}</div>`; };
  const n = rows.filter(r => r.g.state).length;
  return `<div class="card" style="margin-bottom:10px"><p style="margin:0;font-size:13px">${esc(GAMMA_DEFINITION)} ${esc(DEALER_ASSUMPTION)}</p>${commonLine || commonTimes ? `<p class="muted" style="margin:6px 0 0;font-size:12px">${commonLine ? `${esc(commonLine)} That holds for every card below that does not say otherwise. ` : ''}${commonTimes ? `${esc(commonTimes)}, unless a card gives its own (FX, gold and index books are saved about 20 minutes before the other commodities').` : ''}</p>` : ''}</div><div class="opt-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px">${rows.map(card).join('')}</div>
<p class="tt-note">${n} of ${rows.length} markets have a read. Bars: the futures contracts dealers would buy or sell to stay hedged after a 1% move, if the assumption above holds (an upper limit; the comparison is what counts). The one tested effect is on the S&amp;P 500 and is about the size of the day, so it is printed there only. A second book, the cash-index options with their ETF, is kept for a forward record that is still being scored and is not shown as a state.</p>`;
}

/** VIX and its term structure. */
//   US exchange holidays are dropped (FRED's VIX series carries an extended-hours print on most of them: 26.8 on
//   Thanksgiving 2026, while the 3-month has none), and the ratio is read on the last date both series have, never one
//   series' latest against the other's day before.
// 2026-12-29 (one answer per quantity): the VIX level, its one-year percentile and the ratio are the CORE risk state's when it is given and holds a close at
// least as new as this card's own series (core = the /api/core/risk-state envelope). The card read "18th pct, 1 year" (its own series to 24 Dec, closes
// strictly below) beside "15th percentile of the year" on the risk chip (Cboe's file to 28 Dec, the last 252 closes, at or below). Without the core the
// card uses the core's rule on its own series and its own date.
const rng = (v, dp) => (v.length ? `low ${Math.min(...v).toFixed(dp)}, high ${Math.max(...v).toFixed(dp)}, now ${v.at(-1).toFixed(dp)}` : '');
export function vixHtml(h, core = null) {
  const v = (h?.vix?.vix ?? []).filter(p => !usMarketHoliday(p.date)), v3 = (h?.vix?.vix3m ?? []).filter(p => !usMarketHoliday(p.date)); if (!v.length) return '';
  const m3 = new Map(v3.map(p => [p.date, p.value])), common = [...v].reverse().find(p => m3.has(p.date)), last = v.at(-1);
  const l3 = common ? m3.get(common.date) : null, yr = v.slice(-252);
  const cL = core?.data?.components?.vixLevel, cT = core?.data?.components?.vixTerm, cDay = cL?.asOf ? String(cL.asOf).slice(0, 10) : null, useCore = fin(cL?.level) && fin(cL?.pct1y) && !!cDay && cDay >= last.date;
  const ratio = useCore && fin(cT?.ratio) && String(cT.asOf ?? '').slice(0, 10) === cDay ? cT.ratio : common && fin(l3) ? common.value / l3 : null, ratioDay = useCore && fin(cT?.ratio) && String(cT.asOf ?? '').slice(0, 10) === cDay ? cDay : common?.date ?? null;
  const pctl = useCore ? Math.round(cL.pct1y) : Math.round(yr.filter(p => p.value <= last.value).length / yr.length * 100), // the core's reading holds the VIX to one decimal: with the same day's close in this card's own series, that close is printed (15.55, not 15.60, or the ratio beside it does not divide)
    lvl = useCore ? (cDay === last.date && Math.abs(last.value - cL.level) <= 0.051 ? last.value : cL.level) : last.value, lvlDay = useCore ? cDay : last.date;
  const lag = !useCore && common && common.date !== last.date ? ` (VIX ${esc(dm(common.date))}: the 3-month is not out for ${esc(dm(last.date))} yet)` : '';
  const state = ratio == null ? '' : ratio > 1 ? 'backwardation: fear is NOW (near-term protection dearer than 3-month)' : ratio > 0.9 ? 'flat: some near-term worry' : 'contango: calm now, uncertainty priced further out (the normal state)';
  const ratioSeries = v.map(p => (m3.has(p.date) ? p.value / m3.get(p.date) : null)).filter(fin);
  return `<div class="card"><div class="ch"><span class="lbl">VIX · the S&amp;P's implied volatility</span><span class="r muted">${dailyChip('daily closes')} to ${esc(last.date)}</span></div>
<div class="grid g4" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:10px"><div><span class="lbl">VIX</span><div class="mono" style="font-size:22px">${(+lvl).toFixed(2)}</div><span class="muted mono" title="The share of the last 252 daily closes at or below this one: the same figure as the risk chip's percentile of the year.">${ordinal(pctl)} pct of the year · ${esc(dm(lvlDay))}</span></div><div><span class="lbl">VIX 3-month</span><div class="mono" style="font-size:22px">${fin(l3) ? (+l3).toFixed(2) : '–'}</div>${common ? `<span class="muted mono">${esc(dm(common.date))}</span>` : ''}</div><div><span class="lbl">VIX ÷ 3-month</span><div class="mono ${ratio > 1 ? 'dn' : ratio > 0.9 ? 'gold' : 'up'}" style="font-size:22px">${ratio == null ? '–' : (Math.round(ratio * 100 + 1e-9) / 100).toFixed(2)}</div>${ratioDay ? `<span class="muted mono">on ${esc(dm(ratioDay))}</span>` : ''}</div><div>${spark(yr.map(p => p.value), 140, 40, 'var(--gold)')}<div class="muted" style="font-size:10px">VIX, 1 year: ${rng(yr.map(p => p.value), 1)}</div></div></div>
<p style="margin:8px 0 0">${esc(state)}${lag}.</p><div>${spark(ratioSeries.slice(-252), 300, 30)}<div class="muted" style="font-size:10px">VIX ÷ 3-month, 1 year: ${rng(ratioSeries.slice(-252), 2)} (above 1 = backwardation)</div></div>
<p class="tt-note">The VIX is built from S&amp;P 500 options: the market's price for the next 30 days' swings. Comparing it with the 3-month VIX shows whether the worry is immediate or further out; the ratio is read on the last day both are published. US market holidays are left out (the VIX feed carries an extended-hours print on most of them, the 3-month does not).</p></div>`;
}

/** The path, drawn like the chain (owner, 2026-11-05): the price so far, then a hashed line at every expiry (its days
 *  to expiry and date), and a line that walks from the price to each expiry's level, the same zone walk the Swing Map
 *  draws (js/swingPaths.js zoneWalk: by default the gamma centre, where dealers' hedging weight sits on balance), with a
 *  spark running along it. The cone is one and two expected moves (σ√days) from today. */
export const WALK_ANCHORS = { gammaCentre: 'gamma centre', strike: 'strongest strike', maxPain: 'max pain', centre: 'OI centre' };
const WALK_VERDICT = { gammaCentre: 'UNDERPOWERED', gamma: 'NULL', strike: 'NULL', maxPain: 'NULL', centre: 'NULL' };
const WALK_HOW = {
  gammaCentre: 'each expiry\'s strikes scored by open interest × how hard dealers must hedge them (gamma) with price where it is today, over the time left; the mark is the score-weighted average price',
  strike: 'the strike with the most open interest in that expiry',
  maxPain: 'the price at which that expiry\'s option holders lose the most',
  centre: 'the open-interest-weighted average strike of that expiry',
};
const dayN = d => Date.parse(`${d}T00:00:00Z`) / 864e5;
export function walkVol(sm) { const mb = sm?.bands?.[1]; return mb?.sigmaUsedPct ? mb.sigmaUsedPct / 100 / Math.sqrt(20) : (sm?.state?.sigmaDailyPct ?? 1) / 100; }
export function walkAnchor(sm) {
  const lp = sm?.livePrice, st = sm?.state ?? {};
  if (lp?.price > 0 && lp.at) { let d = lp.at.slice(0, 10); const w = new Date(`${d}T12:00:00Z`).getUTCDay(); if (w === 6 || w === 0) d = new Date(Date.parse(`${d}T12:00:00Z`) + (w === 6 ? 2 : 1) * 864e5).toISOString().slice(0, 10); if (d > (st.date ?? '')) return { px: lp.price, date: d, live: true }; }
  return { px: st.close ?? sm?.series?.at(-1)?.[1], date: st.date ?? sm?.series?.at(-1)?.[0], live: false };
}
/**
 * Every expiry read on its own FROM TODAY'S PRICE, unjoined (owner review 2026-12-25). The Swing Map's walk (js/swingPaths.js zoneWalk) starts each expiry from the one before,
 * so a chain of dots drifts whichever way the listed strikes run and reads as a route price will take, which was tested and not found. Here one expiry never moves the next.
 * `even` = the same sum with the same number of contracts at every strike: how far the mark is made by where strikes are listed rather than by where contracts sit.
 */
export function expiryMarks(expiries, opts = {}) {
  const all = (expiries ?? []).reduce((a, e) => a + (e.totalOI || 0), 0), points = [], skipped = [];
  for (const e of (expiries ?? []).slice().sort((a, b) => (a.expiry < b.expiry ? -1 : a.expiry > b.expiry ? 1 : 0))) {
    const share = all > 0 ? (e.totalOI || 0) / all : null, one = zoneWalk([e], opts), p = one.points[0];
    if (!p) { skipped.push(...(one.skipped ?? [])); continue; }
    const f = v => (fin(v) && share != null ? v * share : null);
    const flat = opts.anchor === 'gammaCentre' && e.ladder?.length ? zoneWalk([{ ...e, ladder: e.ladder.map(r => [r[0], 1, 1, 0, 0]) }], { ...opts, sigma: null }).points[0]?.px ?? null : null;
    points.push({ ...p, thin: !!e.thin || (share != null && share < 0.1), strength: f(p.strength), biggest: p.biggest ? { ...p.biggest, strength: f(p.biggest.strength) } : null, even: flat });
  }
  return { points, runs: [], text: '', skipped, capped: opts.sigma > 0 && !!opts.date };
}
/** Each CME expiry moved onto the future it settles into (js/oiExpiryBasis.js): the swing map takes one futures gap off every strike, and gold's far expiries sit 30 to 160 dollars
 *  above the front future. entry = the stored book of /api/oi-store. Only books of the same capture are moved; without a clear answer nothing is. `placed` = how many moved. */
export function placeExpiries(sm, entry) {
  const r = entry?.expiryBasis, cap = captureDateOf(entry); if (!sm?.ok) return sm;
  // CME's own date for a code wins over capture date + days: gold's G5TZ6 (29 Dec) stood here as "30 Dec, 0 days" after it had stopped trading (2026-12-30)
  const on = new Map((r?.cols ?? []).filter(c => c.code && c.expiry).map(c => [c.code, c.expiry]));
  if (on.size) sm = { ...sm, expiries: sm.expiries.map(e => ((e.source ?? 'cme') === 'cme' && on.has(e.code) ? { ...e, expiry: on.get(e.code), dated: true } : e)) };
  if (!r?.ok || !fin(r.stored) || !cap) return sm;
  const by = new Map(r.cols.filter(c => c.code && fin(c.basis)).map(c => [c.code, c.basis - r.stored])); let placed = 0;
  const expiries = sm.expiries.map(e => {
    const d = (e.source ?? 'cme') === 'cme' && e.date === cap ? by.get(e.code) : null; if (!fin(d) || Math.abs(d) < 1e-9) return e;
    const mv = v => (fin(v) && v > 0 ? v - d : v); placed++;
    return { ...e, ladder: e.ladder?.map(x => [mv(x[0]), ...x.slice(1)]) ?? e.ladder, zones: (e.zones ?? []).map(z => ({ ...z, px: mv(z.px) })), maxPain: mv(e.maxPain), centrePx: mv(e.centrePx),
      gamma: e.gamma ? { ...e.gamma, flipPx: mv(e.gamma.flipPx) } : e.gamma, greeks: e.greeks ? { ...e.greeks, charmFlipPx: mv(e.greeks.charmFlipPx) } : e.greeks };
  });
  return { ...sm, expiries, placed };
}
// ── Walk options (the Swing Map's, owner 2026-11-06): all off by default, all context; none of them is a walk step.
//   o = { reach, implied, noView, gFlip, cFlip, vega }
//   volOv: today's volume centre per Cboe expiry (faint; descriptive, untested). Only the Cboe sources have intraday volume.
export const WALK_OPTS_DEFAULT = { reach: false, implied: false, noView: false, gFlip: false, cFlip: false, vega: false, volOv: false };
// ── Sources (owner 2026-11-06): CME, the Cboe chain (GLD for gold, SPX / NDX) or both. Each dot is drawn by its source:
//    ● CME   ◆ Cboe   ◎ the two books merged on one date.
const srcOf = p => p?.source ?? 'cme';
const srcLbl = p => p?.sourceLabel ?? 'CME';
function srcMark(p, x, y, r, col, fill) {
  const s = srcOf(p), X = x.toFixed(1), Y = y.toFixed(1);
  if (s === 'cboe') { const a = r * 1.25; return `<path class="opt-walk-dot src-cboe" d="M${X} ${(y - a).toFixed(1)} L${(x + a).toFixed(1)} ${Y} L${X} ${(y + a).toFixed(1)} L${(x - a).toFixed(1)} ${Y} Z" fill="${fill}" stroke="${col}" stroke-width="2">`; }
  const ring = s === 'combined' ? `<circle cx="${X}" cy="${Y}" r="${(r + 3).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="2 2"/>` : '';
  return `${ring}<circle class="opt-walk-dot src-${s}" cx="${X}" cy="${Y}" r="${r.toFixed(1)}" fill="${fill}" stroke="${col}" stroke-width="2">`;
}
/** The session's chosen source for a market: 'cme' | 'cboe' | 'combined' (CME where the market has no Cboe book). */
export const pathSourceFor = (inst, want) => normaliseSource(inst, want);
const srcClose = p => (srcOf(p) === 'cboe' ? '</path>' : '</circle>');
/** Implied vol for an expiry: nearest point on last night's CME term structure (sm.ivTerm), as a per-session fraction. */
export function ivDaily(sm, dte) {
  const pts = sm?.ivTerm?.points; if (!pts?.length || !fin(dte)) return null;
  const p = pts.reduce((b, q) => (!b || Math.abs(q[0] - dte) < Math.abs(b[0] - dte) ? q : b), null);
  return p?.[1] > 0 ? p[1] / 100 / Math.sqrt(252) : null;
}
const useImplied = (sm, o) => !!o?.implied && !!sm?.ivTerm?.points?.length;
/** zoneWalk options for the terminal walk, with the reach limit (realised or each expiry's implied vol) when asked. */
export function walkOptsFor(sm, anchor, o = WALK_OPTS_DEFAULT) {
  const A = walkAnchor(sm), vol = walkVol(sm);
  return { close: A.px, anchor, includeThin: true, vol, date: A.date, maxDte: PATH_HORIZON_DAYS,
    ...(o?.reach ? { sigma: vol, ...(useImplied(sm, o) ? { sigmaFor: e => ivDaily(sm, e.dte) } : {}) } : {}) };
}
/** Each expiry's share of all vega (OI x Black-Scholes vega at its implied vol, realised when none) and its peak-vega strike. */
export function vegaByExpiry(sm) {
  const A = walkAnchor(sm), out = new Map(); let all = 0;
  for (const e of sm?.expiries ?? []) {
    if (!e.ladder?.length || !fin(A.px)) continue;
    const T = Math.max(1, e.dte) / 365, s = (ivDaily(sm, e.dte) ?? walkVol(sm)) * Math.sqrt(252);
    let tot = 0, peak = null;
    for (const r of e.ladder) { const v = ((r[1] || 0) + (r[2] || 0)) * bsVega(A.px, r[0], T, s); tot += v; if (!peak || v > peak.v) peak = { px: r[0], v }; }
    out.set(e.expiry, { vega: tot, peakPx: peak?.px ?? null }); all += tot;
  }
  for (const v of out.values()) v.share = all > 0 ? v.vega / all : null;
  return out;
}
const pxs = v => (!fin(v) ? '–' : Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-GB') : Math.abs(v) >= 20 ? (+v).toFixed(2) : (+v).toFixed(4));
const dm = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** The chart's price and date formats, shared with the zoom controller (js/terminal/pathChart.js). */
export { pxs as fmtPx, dm as fmtDay };

/** Everything about the chart that does not change with the zoom: the plot box, the base time scale, the points.
 *  Drawn at the box's real width (no scaling), so the text stays readable on a phone; narrow = taller, less history. */
export function walkModel(sm, walk, { w = 460, h = null, back = null, o = WALK_OPTS_DEFAULT } = {}) {
  w = Math.max(300, Math.min(1000, Math.round(w))); const narrow = w < 520; h ??= narrow ? 400 : 380; back ??= narrow ? 22 : 40;
  const ser = (sm?.series ?? []).slice(-back), A = walkAnchor(sm); if (ser.length < 5 || !fin(A.px)) return null;
  // join the price line to the "now" dot (owner 2026-11-09): the stored series stops at the last close, so a weekend or an intraday move left a gap between
  // the line and the dot. The line now runs on to today's price: appended when the series ends before today, and moved to the live price when it ends on today.
  { const last = ser.at(-1), tl = dayN(last[0]), tA = dayN(A.date);
    if (tl < tA) ser.push([A.date, A.px]); else if (tl === tA) ser[ser.length - 1] = [last[0], A.px]; }
  const pts = (walk?.points ?? []).filter(p => fin(p.px)); const vol = walkVol(sm);
  const mixed = pts.some(p => srcOf(p) !== 'cme');   // a Cboe source is on: the dot labels carry their source, one more legend line
  const tNow = dayN(A.date), t0 = dayN(ser[0][0]), tEnd = Math.max(tNow + 14, ...pts.map(p => dayN(p.expiry)));
  const L = narrow ? 44 : 52, R = w - (narrow ? 14 : 18), top = mixed ? 76 : 62, bot = h - 30, xNow = L + (R - L) * (narrow ? 0.18 : 0.22);
  const base = PZ.baseScale({ t0, tNow, tEnd, L, xNow, R });
  const imp = useImplied(sm, o);   // the shading follows each date's implied vol when the implied reach is chosen
  const sigAt = t => { const n = Math.max(0, (t - tNow) * 5 / 7), v = imp ? (ivDaily(sm, Math.round(t - tNow)) ?? vol) : vol; return v * Math.sqrt(n); };
  const exs = (sm?.expiries ?? []).filter(e => dayN(e.expiry) > tNow && dayN(e.expiry) <= tEnd), vg = o?.vega ? vegaByExpiry(sm) : null;
  const maxS = Math.max(0.01, ...pts.map(p => p.strength ?? 0));
  return { w, h, narrow, ser, serT: ser.map(s => dayN(s[0])), A, pts, mixed, tNow, t0, tEnd, L, R, top, bot, xNow, base, imp, sigAt, exs, vg, maxS, o,
    lim: { kMin: 1, kMax: PZ.maxZoom(base, 5) } };
}
const interpAt = (arr, t) => { for (let i = 1; i < arr.length; i++) if (arr[i][0] >= t && arr[i - 1][0] <= t) { const [t0, v0] = arr[i - 1], [t1, v1] = arr[i]; return t1 > t0 ? v0 + (v1 - v0) * (t - t0) / (t1 - t0) : v1; } return null; };
const dotCol = () => 'var(--blue)';   // one colour: a mark above price is not a rise

/** The chart through a zoom transform { k, x }: returns { svg, dots: [{ x, y, r, p }], ta, tb, lo, hi, X, Xinv, Y, Yinv }.
 *  hideSmall: small books lose their dot, label and expiry line (the walk line still runs through them, faint);
 *  hl: an expiry to highlight. */
export function renderWalk(m, tr = PZ.IDENTITY, { hideSmall = false, hl = null } = {}) {
  const { w, h, narrow, ser, serT, A, pts, mixed, tNow, tEnd, L, R, top, bot, imp, sigAt, exs, vg, maxS, o } = m;
  const z = PZ.zoomScale(m.base, tr), X = z.f, ta = z.inv(L), tb = z.inv(R), inT = t => t >= ta - 1e-6 && t <= tb + 1e-6;
  const shown = pts.filter(p => !(hideSmall && p.thin)), vis = shown.filter(p => inT(dayN(p.expiry)));
  const nHid = hideSmall ? pts.filter(p => p.thin && inT(dayN(p.expiry))).length : 0;   // said on the chart, so an empty stretch is not mistaken for no book
  // the y axis follows what is in view: the price history, the walk, the dots, the start price, and the shading
  const [i0, i1] = PZ.visibleRange(serT, ta, tb), sv = i0 <= i1 ? ser.slice(i0, i1 + 1) : [];
  const histPts = ser.map((s, i) => [serT[i], s[1]]);
  const vals = [...ser.filter((s, i) => inT(serT[i])).map(s => s[1]), ...vis.map(p => p.px), inT(tNow) ? A.px : null,
    interpAt(histPts, ta), interpAt(histPts, tb)].filter(fin);
  if (!vals.length) vals.push(A.px);
  const te = Math.min(tb, tEnd), sh = tb > tNow ? [1, 2].flatMap(k => [A.px * Math.exp(k * sigAt(te)), A.px * Math.exp(-k * sigAt(te))]) : [];
  const [lo, hi] = PZ.yDomain(vals, sh);
  const Y = v => top + (hi - v) / (hi - lo) * (bot - top), Yinv = y => hi - (y - top) / (bot - top) * (hi - lo), f1 = v => v.toFixed(1);
  // the 1σ / 2σ shading from now, sampled across what is in view
  const c0 = Math.max(tNow, ta), c1 = Math.min(tEnd, tb);
  const cone = k => [...Array(25)].map((_, i) => { const t = c0 + (c1 - c0) * i / 24; return [t, A.px * Math.exp(k * sigAt(t))]; });
  const poly = (a, b) => a.map(([t, v], i) => `${i ? 'L' : 'M'}${f1(X(t))},${f1(Y(v))}`).join('') + b.slice().reverse().map(([t, v]) => `L${f1(X(t))},${f1(Y(v))}`).join('') + 'Z';
  const band = (k, op) => (c1 > c0 ? `<path d="${poly(cone(k), cone(-k))}" fill="var(--pur2)" fill-opacity="${op}" stroke="none"/>` : '');
  const clip = `<defs><clipPath id="optWalkClip"><rect x="${L}" y="${top - 12}" width="${R - L}" height="${bot - top + 12}"/></clipPath></defs>`;
  // y grid on round prices
  const grid = PZ.niceTicks(lo, hi, narrow ? 4 : 5).map(v => `<line x1="${L}" x2="${R}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="var(--line2)" stroke-opacity=".35"/><text x="${L - 6}" y="${f1(Y(v) + 3)}" font-size="10" text-anchor="end" fill="var(--tx3)">${pxs(v)}</text>`).join('');
  const hist = sv.length > 1 ? `<path d="${sv.map((s, i) => `${i ? 'L' : 'M'}${f1(X(dayN(s[0])))},${f1(Y(s[1]))}`).join('')}" fill="none" stroke="var(--pur2)" stroke-width="2"/>` : '';
  const nowIn = inT(tNow), xN = X(tNow), yN = Y(A.px);
  const nowLine = nowIn ? `<line x1="${f1(xN)}" x2="${f1(xN)}" y1="${top - 10}" y2="${bot}" stroke="var(--tx3)" stroke-dasharray="2 3"/><circle cx="${f1(xN)}" cy="${f1(yN)}" r="5" fill="var(--tx)"/>` : '';
  // expiry lines; their "Nd" labels thinned for the visible range, bigger books first
  const exp = shown.filter(p => inT(dayN(p.expiry))).map(p => { const x = f1(X(dayN(p.expiry))), on = p.expiry === hl;
    return `<line x1="${x}" x2="${x}" y1="${top - 4}" y2="${bot}" stroke="var(--gold)" stroke-opacity="${on ? 0.95 : p.thin ? 0.2 : 0.5}" ${on ? 'stroke-width="1.5"' : 'stroke-dasharray="3 4"'}/>`; }).join('');
  const dte = PZ.thinTicks([...(nowIn ? [{ x: xN, w: PZ.textW('now', 10), pri: Infinity }] : []), ...vis.map(p => ({ x: X(dayN(p.expiry)), w: PZ.textW(`${p.dte}d`, 10, true), pri: (p.strength ?? 0) + (p.expiry === hl ? 10 : 0), p }))], { gap: 5, x0: L - 30, x1: w - 2 }).filter(q => q.p)
    .map(({ x, p }) => `<text x="${f1(x)}" y="${top - 18}" font-size="10" text-anchor="middle" fill="var(--gold)" font-weight="700"${p.thin ? ' opacity=".6"' : ''}>${p.dte}d</text>`).join('');
  // the date axis: calendar ticks for the visible range, thinned so no two collide
  const tt = PZ.thinTicks(PZ.timeTicks(ta, tb, R - L, { minPx: narrow ? 64 : 70 }).map(t => ({ x: X(t), t, w: PZ.textW(dm(PZ.isoOfDay(t)), 9) })), { gap: 8, x0: L - 10, x1: w - 2 });
  const axis = `<line x1="${L}" x2="${R}" y1="${bot}" y2="${bot}" stroke="var(--line2)" stroke-opacity=".6"/>` + tt.map(({ x, t }) => `<line x1="${f1(x)}" x2="${f1(x)}" y1="${bot}" y2="${bot + 4}" stroke="var(--tx3)"/><text x="${f1(x)}" y="${bot + 15}" font-size="9" text-anchor="middle" fill="var(--tx3)">${esc(dm(PZ.isoOfDay(t)))}</text>`).join('');
  // the same sum with equal contracts at every strike: a grey tick beside the mark
  const even = vis.filter(p => fin(p.even) && p.even >= lo && p.even <= hi).map(p => { const x = X(dayN(p.expiry)), y = f1(Y(p.even)); return `<line class="opt-walk-even" x1="${f1(x - 8)}" x2="${f1(x + 8)}" y1="${y}" y2="${y}" stroke="var(--tx3)" stroke-width="2"${p.thin ? ' opacity=".5"' : ''}><title>${esc(dm(p.expiry))}: ${pxs(p.even)} with the same number of contracts at every strike</title></line>`; }).join('');
  // dots: a small book is drawn smaller and fainter
  const dg = vis.map(p => { const s = Math.sqrt((p.strength ?? 0) / maxS); return { p, x: X(dayN(p.expiry)), y: Y(p.px), r: p.thin ? 3 + 2.5 * s : 4.5 + 6.5 * s, col: dotCol(p) }; });
  const dots = dg.map(({ p, x, y, r, col }) => `<g class="opt-walk-pt${p.thin ? ' thin' : ''}" data-exp="${esc(p.expiry)}"${p.thin ? ' opacity=".6"' : ''}>${p.thin ? '' : `<circle class="opt-walk-glow" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r + 4)}" fill="${col}" fill-opacity=".18"/>`}${p.expiry === hl ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r + 5)}" fill="none" stroke="var(--tx)" stroke-width="1.5"/>` : ''}${srcMark(p, x, y, r, col, p.thin ? 'var(--bg2)' : col)}<title>${esc(srcLbl(p))} · ${p.dte} days · ${esc(dm(p.expiry))}: ${pxs(p.px)} (${sg((p.px / A.px - 1) * 100, 2)}% from price now)</title>${srcClose(p)}</g>`).join('');
  // the price labels: drawn only where they collide with nothing already drawn, biggest books first; the rest on tap
  const nowLbl = pxs(A.px), nlW = PZ.textW(nowLbl, 11, true), nlLeft = xN - 8 - nlW >= 2;
  const nowBox = { x0: nlLeft ? xN - 8 - nlW : xN + 8, x1: nlLeft ? xN - 8 : xN + 8 + nlW, y0: yN - 21, y1: yN - 6 };
  const obstacles = [...dg.map(q => ({ id: q.p.expiry, x0: q.x - q.r, x1: q.x + q.r, y0: q.y - q.r, y1: q.y + q.r })), ...(nowIn ? [nowBox, { x0: xN - 6, x1: xN + 6, y0: yN - 6, y1: yN + 6 }] : [])];
  const placed = PZ.placeLabels(dg.map(q => ({ id: q.p.expiry, x: q.x, y: q.y, r: q.r, w: PZ.textW(pxs(q.p.px), q.p.thin ? 9 : 11, true) + (mixed ? PZ.textW(` ${srcLbl(q.p)}`, 9) : 0), h: q.p.thin ? 10 : 12, pri: (q.p.strength ?? 0) + (q.p.expiry === hl ? 10 : 0) })),
    { bounds: { x0: L, x1: w - 2, y0: top - 2, y1: bot }, obstacles });
  const labels = dg.filter(q => placed.has(q.p.expiry)).map(({ p, col }) => { const pl = placed.get(p.expiry);
    return `<text x="${f1(pl.x)}" y="${f1(pl.y)}" text-anchor="${pl.anchor}" font-size="${p.thin ? 9 : 11}" fill="${col}" font-weight="700" class="opt-walk-lbl"${p.thin ? ' opacity=".7"' : ''}>${pxs(p.px)}${mixed ? `<tspan font-size="9" font-weight="400" fill="var(--tx3)"> ${esc(srcLbl(p))}</tspan>` : ''}</text>`; }).join('');
  const nowText = nowIn ? `<text x="${f1(xN)}" y="${top - 14}" font-size="10" text-anchor="middle" fill="var(--tx2)">now</text><text x="${f1(nlLeft ? xN - 8 : xN + 8)}" y="${f1(yN - 9)}" font-size="11" text-anchor="${nlLeft ? 'end' : 'start'}" fill="var(--tx)" font-weight="700" class="opt-walk-lbl">${nowLbl}</text>` : '';
  // optional context marks at each expiry's date: no-view line, gamma flip (bar), charm/vanna flip (diamond), peak vega (ring)
  const inY = v => fin(v) && v >= lo && v <= hi;
  let ctx = o?.noView ? `<line x1="${f1(Math.max(L, xN))}" x2="${R}" y1="${f1(yN)}" y2="${f1(yN)}" stroke="var(--tx2)" stroke-width="1.2" stroke-dasharray="8 5" opacity=".7"><title>no view: price stays at ${pxs(A.px)}. A flat line is what any other reading has to beat</title></line><text x="${R - 2}" y="${f1(yN - 4)}" font-size="10" text-anchor="end" fill="var(--tx2)">no view</text>` : '';
  for (const e of exs) {
    if (!inT(dayN(e.expiry))) continue;
    const x = X(dayN(e.expiry));
    if (o?.gFlip && inY(e.gamma?.flipPx)) { const y = Y(e.gamma.flipPx); ctx += `<line x1="${f1(x - 9)}" x2="${f1(x + 9)}" y1="${f1(y)}" y2="${f1(y)}" stroke="var(--gold)" stroke-width="2.5" stroke-linecap="round"><title>${esc(dm(e.expiry))} gamma line ${pxs(e.gamma.flipPx)}: where this one expiry's estimated dealer gamma changes sign. A boundary, not a target</title></line>`; }
    if (o?.cFlip && inY(e.greeks?.charmFlipPx)) { const y = Y(e.greeks.charmFlipPx); ctx += `<path d="M${f1(x)} ${f1(y - 5)} L${f1(x + 5)} ${f1(y)} L${f1(x)} ${f1(y + 5)} L${f1(x - 5)} ${f1(y)} Z" fill="var(--blue)" opacity=".85"><title>${esc(dm(e.expiry))} charm/vanna flip ${pxs(e.greeks.charmFlipPx)}: where the daily time-decay and vol hedging flows change sign. Untested</title></path>`; }
    if (o?.volOv && inY(e.volCentre?.px)) { const y = Y(e.volCentre.px); ctx += `<g class="opt-walk-vol" opacity=".45"><line x1="${f1(x - 8)}" x2="${f1(x + 8)}" y1="${f1(y)}" y2="${f1(y)}" stroke="var(--tx2)" stroke-width="1.5" stroke-dasharray="2 2"/><text x="${f1(x - 10)}" y="${f1(y + 3)}" font-size="8" text-anchor="end" fill="var(--tx2)">v</text><title>${esc(e.sourceLabel ?? '')} ${esc(dm(e.expiry))}: today's volume centre ${pxs(e.volCentre.px)} (${big(e.volCentre.volume)} contracts traded). Descriptive, untested</title></g>`; }
    const v = vg?.get(e.expiry); if (inY(v?.peakPx)) ctx += `<circle cx="${f1(x)}" cy="${f1(Y(v.peakPx))}" r="5" fill="none" stroke="var(--pur2)" stroke-width="1.6"><title>${esc(dm(e.expiry))} peak vega ${pxs(v.peakPx)}; ${Math.round((v.share ?? 0) * 100)}% of all vega. Where hedging flow comes from if implied vol moves. Not a target</title></circle>`;
  }
  const legend = `<text x="6" y="12" font-size="10" fill="var(--tx3)"><tspan fill="var(--pur2)">━</tspan> price  <tspan fill="var(--gold)">┆</tspan> expiry (days left)  <tspan fill="var(--blue)">●</tspan> one expiry's book${pts.some(p => fin(p.even)) ? '  <tspan fill="var(--tx3)">━</tspan> same, equal contracts' : ''}</text><text x="6" y="25" font-size="10" fill="var(--tx3)">small, faint = small book · shading = 1 and 2 expected moves${imp ? ' (implied vol)' : ''}</text>${mixed ? `<text x="6" y="38" font-size="10" fill="var(--tx3)">● CME  ◆ ${esc([...new Set(pts.filter(p => srcOf(p) === 'cboe').map(srcLbl))].join('/') || 'Cboe')} (Cboe)  ◎ both books, same date${o?.volOv ? '  ┄v today\'s volume centre (descriptive, untested)' : ''}</text>` : ''}`;
  const svg = `<svg class="opt-walk-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="display:block;margin:0 auto;max-width:100%;height:auto" role="img" aria-label="price, and where each option expiry sits, by expiry date">${clip}${legend}${grid}${axis}<g clip-path="url(#optWalkClip)">${band(2, 0.06)}${band(1, 0.10)}${exp}${hist}${ctx}${even}${dots}${nowLine}</g>${labels}${dte}${nowText}${nHid ? `<text class="opt-walk-lbl opt-walk-hid" x="${R - 4}" y="${bot - 6}" font-size="10" text-anchor="end" fill="var(--tx3)">${nHid} small book${nHid > 1 ? "s" : ""} hidden here${vis.length ? "" : ": untick \"hide small books\""}</text>` : ""}</svg>`;
  return { svg, dots: dg.map(({ p, x, y, r }) => ({ p, x, y, r })), ta, tb, lo, hi, X, Xinv: z.inv, Y, Yinv };
}

/** walk = zoneWalk(...) result; returns the SVG (view: a zoom transform { k, x }, the full view by default). */
export function walkSvg(sm, walk, { w = 460, h = null, back = null, o = WALK_OPTS_DEFAULT, view = null, hideSmall = false, hl = null } = {}) {
  const m = walkModel(sm, walk, { w, h, back, o }); if (!m) return '';
  return renderWalk(m, view ? PZ.clampTransform(view, m.base, m.lim) : PZ.IDENTITY, { hideSmall, hl }).svg;
}

/** Calls ÷ puts across an expiry's whole book: { c, p, r } or null. */
export const MIN_RATIO_SIDE = 500;
export function cpOfExpiry(sm, ex) {
  const l = (sm?.expiries ?? []).find(e => e.expiry === ex)?.ladder; if (!l?.length) return null;
  let c = 0, q = 0; for (const r of l) { c += r[1] || 0; q += r[2] || 0; }
  // puts per call, as on every other panel; under a few hundred contracts on either side a handful of trades moves it (0.01 and 301.00 were printed), so no ratio is given
  return c + q > 0 ? { c, p: q, r: c >= MIN_RATIO_SIDE && q >= MIN_RATIO_SIDE ? q / c : null } : null;
}
/** The tap / hover card for one walk point. */
export function walkTip(sm, p, anchor = 'gammaCentre') {
  if (!p) return '';
  const A = walkAnchor(sm), cp = cpOfExpiry(sm, p.expiry);
  const row = (k, v, cls = '') => `<div class="opt-tip-r"><span>${esc(k)}</span><b class="mono ${cls}">${v}</b></div>`;
  return `<div class="opt-tip-h"><b>${esc(dm(p.expiry))}</b> <span class="muted">${esc(srcLbl(p))} · ${p.dte} days${p.thin ? ' · small book' : ''}</span></div>`
    + row(WALK_ANCHORS[anchor] ?? anchor, pxs(p.px))
    + row('from price now', `${sg((p.px / A.px - 1) * 100, 2)}%`) + (fin(p.even) ? row('equal contracts', pxs(p.even)) : '')
    + row('book', fin(p.strength) ? `${(p.strength * 100).toFixed(1)}%` : '–')
    + row('calls / puts', cp ? `${cnt(cp.c)} / ${cnt(cp.p)}` : '–')
    + row('biggest strike', p.biggest ? `${pxs(p.biggest.px)} <span class="muted" style="font-weight:400">(${((p.biggest.strength ?? 0) * 100).toFixed(1)}%)</span>` : '–');
}

/** The table under the walk: one row per expiry, how it was worked out. */
export function walkTable(sm, walk, anchor = 'gammaCentre', o = WALK_OPTS_DEFAULT) {
  const A = walkAnchor(sm), pts = walk?.points ?? []; if (!pts.length) return '<p class="muted">No expiry has a readable book.</p>';
  // calls / puts per expiry from its whole book (spot terms: an inverted pair's futures calls already count as puts), and
  // which capture a book comes from when that expiry was missing from the latest one (the walk keeps its last book)
  const exOf = new Map((sm?.expiries ?? []).map(e => [e.expiry, e])), capNow = (sm?.expiries ?? []).reduce((a, e) => (e.date > a ? e.date : a), '');
  const cpOf = ex => cpOfExpiry(sm, ex);
  const age = ex => { const d = exOf.get(ex)?.date; return d && capNow && d < capNow ? `book from the ${dm(d)} capture` : ''; };
  const vg = o?.vega ? vegaByExpiry(sm) : null, imp = !!o?.reach && useImplied(sm, o);
  const extra = p => { const e = exOf.get(p.expiry); return [
    imp && ivDaily(sm, p.dte) ? `implied move to here ±${((Math.exp(1.645 * ivDaily(sm, p.dte) * Math.sqrt(Math.max(1, Math.round((dayN(p.expiry) - dayN(A.date)) * 5 / 7)))) - 1) * 100).toFixed(1)}% (90%)` : '',
    o?.gFlip && fin(e?.gamma?.flipPx) ? `this expiry's own gamma line ${pxs(e.gamma.flipPx)}` : '',
    o?.cFlip && fin(e?.greeks?.charmFlipPx) ? `charm/vanna flip ${pxs(e.greeks.charmFlipPx)}` : '',
    o?.volOv && fin(e?.volCentre?.px) ? `today's volume centre ${pxs(e.volCentre.px)} (${big(e.volCentre.volume)} traded; descriptive, untested)` : '',
    e?.source === 'combined' && e.parts ? `merged: ${e.parts.cme.code ?? 'CME'} + ${e.parts.cboe.code ?? 'Cboe'}, ${Math.round(100 * e.parts.cboe.notional / Math.max(1, e.parts.cme.notional + e.parts.cboe.notional))}% of the notional from Cboe` : '',
    fin(vg?.get(p.expiry)?.peakPx) ? `peak vega ${pxs(vg.get(p.expiry).peakPx)}` : ''].filter(Boolean); };
  const note = p => [age(p.expiry), ...extra(p), p.thin ? 'small book' : '', p.biggest ? `most contracts at the ${pxs(p.biggest.px)} strike, ${sg((p.biggest.px / A.px - 1) * 100, 1)}% from the price (hedges far from the price count too) (${((p.biggest.strength ?? 0) * 100).toFixed(1)}% of OI)` : '', p.building ? 'building' : '', fin(p.pullShare) ? `${Math.round(p.pullShare * 100)}% of the weight near it` : ''].filter(Boolean).join(' · ');
  return `<div class="opt-walk-tw" style="overflow-x:auto;max-width:100%"><table class="opt-walk-t" style="width:100%;font-size:13px"><thead><tr><th class="n">Days</th><th title="the expiry date, and under it where the book comes from: the CME capture, the Cboe chain, or both merged on that date">Expiry</th><th class="n">${esc(WALK_ANCHORS[anchor] ?? anchor)}</th><th class="n">From price now</th><th class="n" title="the same sum with the same number of contracts at every strike: the part made by where strikes are listed">Equal contracts</th><th class="n" title="${anchor === 'gammaCentre' ? 'the whole expiry\'s share of all live open interest' : 'that strike\'s share of all live open interest'}">Book</th><th class="n" title="Puts ÷ calls across this expiry's strikes, the same way round as Calls against puts. A dash: under ${MIN_RATIO_SIDE} contracts on one side. Counts only: they do not show who bought and who sold">Puts per call</th>${vg ? '<th class="n" title="this expiry\'s share of all expiries\' vega">Vega</th>' : ''}</tr></thead>${((rowsOf, small) => `<tbody>${rowsOf(pts.filter(p => !p.thin || small.length < 4))}</tbody>${small.length >= 4 ? `<tbody class="opt-walk-more"><tr class="muted"><td colspan="${vg ? 8 : 7}" style="font-size:12px"><button type="button" class="opt-chip" data-wmore aria-expanded="false">Show ${small.length} small books</button> each under 10% of the open interest</td></tr></tbody><tbody class="opt-walk-smallrows" hidden>${rowsOf(small)}</tbody>` : ''}`)(list => list.map(p => { const n = note(p);
    return `<tr class="opt-walk-row${p.thin ? ' muted' : ''}" data-exp="${esc(p.expiry)}" tabindex="0" title="show on the chart" style="cursor:pointer;${n ? 'border-bottom:0' : ''}"><td class="n mono"><b>${p.dte}</b></td><td style="white-space:nowrap">${esc(dm(p.expiry))}<br><span class="opt-walk-src" style="font-size:10px;color:var(--tx3)">${esc(srcLbl(p))}</span></td><td class="n mono" style="white-space:nowrap">${pxs(p.px)}</td><td class="n mono">${sg((p.px / A.px - 1) * 100, 2)}%</td><td class="n mono muted">${fin(p.even) ? pxs(p.even) : '–'}</td><td class="n mono">${fin(p.strength) ? `${(p.strength * 100).toFixed(1)}%` : '–'}</td>${(() => { const v = cpOf(p.expiry); return v ? `<td class="n mono" title="${Math.round(v.c).toLocaleString('en-GB')} calls / ${Math.round(v.p).toLocaleString('en-GB')} puts">${v.r == null ? '–' : v.r.toFixed(2)}</td>` : '<td class="n mono">–</td>'; })()}${vg ? `<td class="n mono">${fin(vg.get(p.expiry)?.share) ? Math.round(vg.get(p.expiry).share * 100) + '%' : '–'}</td>` : ''}</tr>${n ? `<tr class="muted opt-walk-note" data-exp="${esc(p.expiry)}"><td></td><td colspan="${vg ? 7 : 6}" style="font-size:11px;padding-top:0">${esc(n)}</td></tr>` : ''}`; }).join(''), pts.filter(p => p.thin))}</table></div>`
    + (w2 => (w2?.skipped?.length ? `<p class="tt-note">Out of reach, left out: ${w2.skipped.map(k => `${esc(dm(k.expiry))} ${pxs(k.px)} (${sg(k.movePct, 1)}%, range ±${(k.capPct ?? 0).toFixed(1)}%)`).join(' · ')}.</p>` : ''))(walk);
}

/** The swing map's expiries as the desk can use them now: each dated from its contract code where it decodes (the stored
 *  date came from capture date + a rounded DTE: E3CZ6 on 18 Dec, EWX6 on 1 Dec), days to expiry counted from today's
 *  date, an expiry that has stopped trading dropped, in date order. Returns a new swing map plus `gone` (the dropped dates). */
export const OLD_BOOK_DAYS = 4;
export function freshExpiries(sm, { now = Date.now() } = {}) {
  if (!sm?.ok || !Array.isArray(sm.expiries)) return sm;
  const pair = sm.oanda ?? sm.ivTerm?.pair ?? sm.inst ?? '', today = londonDate(now), gone = [], old = [], newest = sm.expiries.reduce((a, e) => ((e.source ?? 'cme') === 'cme' && e.date > a ? e.date : a), '');
  const ex = sm.expiries.map(e => { const d = (e.source ?? 'cme') === 'cme' && !e.dated ? cmeCodeExpiry(e.code, e.firstSeen ?? e.date) ?? e.expiry : e.expiry; return { ...e, expiry: d, dte: dteOf(today, d) }; })
    .filter(e => { const out = isExpired(e.expiry, pair, now, e.code); if (out) gone.push(e.expiry);
      // an expiry missing from the captures since keeps its last book: past a few days it is a different market's book, not today's
      const o = !out && newest && (e.source ?? 'cme') === 'cme' && (Date.parse(newest) - Date.parse(e.date)) / 864e5 > OLD_BOOK_DAYS; if (o) old.push(`${dm(e.expiry)} (last captured ${dm(e.date)})`); return !out && !o; })
    .sort((a, b) => (a.expiry < b.expiry ? -1 : a.expiry > b.expiry ? 1 : 0));
  return { ...sm, expiries: ex, gone, old };
}
/** Why this map's counts are not the bar's: it is built overnight from the capture named above, leaves out strikes more than 35% from the future (js/expiryTracker.js TAIL_FRAC), and lists the expiries still trading. */
export const pathBookNote = (cap, book) => { const d = book?.savedAt ? londonDate(Date.parse(book.savedAt)) : null;
  return `<p class="muted" style="margin:0 0 6px;font-size:11px">${cap && d && d > cap ? `This map is built overnight from the ${esc(dm(cap))} capture; the rest of the tab reads the ${esc(dm(d))} one. ` : ''}Strikes more than 35% from the future are left out here, so an expiry's counts are smaller than its whole book${fin(book?.gamma?.bookOI?.expiries) ? ` (${book.gamma.bookOI.expiries} expiries in all in that capture, finished ones and the furthest among them; this map also keeps an expiry seen in the last few captures)` : ''}.</p>`; };
/** The chart's toolbar: range chips, Reset, and the small-book toggle (wired by js/terminal/pathChart.js). */
export function walkBar(hideSmall = false) {
  return `<div class="opt-walk-bar"><span class="opt-walk-chips" role="group" aria-label="time range">${['2W', '1M', '3M', 'All'].map(p => `<button type="button" class="opt-chip" data-wview="${p}" aria-pressed="false">${p}</button>`).join('')}</span><button type="button" class="opt-chip" data-wreset title="back to the starting view">Reset</button><label class="opt-walk-small" title="Expiries under 10% of live open interest: hide their marks, labels and expiry lines"><input type="checkbox" data-wsmall${hideSmall ? ' checked' : ''}> hide small books</label><span class="opt-walk-hint">pinch or scroll to zoom · drag to move · tap a mark</span></div>`;
}
/** 'Live', or when the price is from (a shut market still has a last price). */
export function priceTag(sm, A = walkAnchor(sm), now = Date.now()) {
  if (!A.live) return `Close of ${esc(dm(A.date))}`;
  const t = Date.parse(sm?.livePrice?.at); return fin(t) && now - t < 30 * 60e3 ? 'Live' : `Last price${fin(t) ? ` (${esc(new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} London)` : ''}`;
}
/** What the marks say, in counts: how many expiries, how many sit above and below price, and how many contracts they hold. */
export function pathWords(sm, walk, anchor = 'gammaCentre') {
  const pts = walk?.points ?? [], A = walkAnchor(sm); if (!pts.length) return '';
  const of = new Map((sm?.expiries ?? []).map(e => [e.expiry, e.totalOI || 0])), up = pts.filter(p => p.px > A.px), dn = pts.filter(p => p.px < A.px), n = xs => xs.reduce((a, p) => a + (of.get(p.expiry) ?? 0), 0);
  const big = pts.reduce((b, p) => (!b || (of.get(p.expiry) ?? 0) > (of.get(b.expiry) ?? 0) ? p : b), null), unit = pts.every(p => srcOf(p) === 'cme') ? ' contracts' : '';
  return esc(`${pts.length} expir${pts.length === 1 ? 'y' : 'ies'}: the ${WALK_ANCHORS[anchor] ?? anchor} is above price in ${up.length} (${cnt(n(up))}${unit} open) and below it in ${dn.length} (${cnt(n(dn))}). The largest, ${dm(big.expiry)}, sits at ${pxs(big.px)}. A count of where contracts sit, not a route for price.`);
}
export function pathHtml(sm, inst, { now = Date.now(), book = null, walk = null, anchor = 'gammaCentre', width = 460, o = WALK_OPTS_DEFAULT, hideSmall = false, view = null, pickMarket = true } = {}) {
  if (!sm) return '';
  if (!sm.ok) return `<div class="muted">${esc(sm.error ?? 'No path data for this market.')}</div>`;
  const insts = sm.instruments ?? [], A = walkAnchor(sm), sel = 'background:var(--bg3);color:var(--tx);border:1px solid var(--line2);border-radius:5px;padding:3px';
  const word = WALK_VERDICT[anchor] ?? 'UNTESTED';
  const ps = sm.pathSource ?? null, choices = sourceChoices(inst), src = ps?.selected ?? 'cme';
  const srcSel = choices.length > 1 ? `<select id="opt-path-src" aria-label="where the open interest comes from" style="${sel}">${choices.map(c => `<option value="${c.id}"${c.id === src ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select>` : '';
  const cap = (sm.expiries ?? []).reduce((a, e) => (e.source && e.source !== 'cme' ? a : e.date > a ? e.date : a), '');
  const asOf = (ps?.asOf ?? [sourceAsOf({ id: 'cme', captureDate: cap || null })]).filter(Boolean);
  const cb = ps?.cboe;
  const how = !cb ? '' : cb.error ? `${esc(cb.label)} (Cboe) not available: ${esc(cb.error)}.`
    : fin(cb.ratio) ? `${esc(cb.label)} strikes × ${(+cb.ratio).toFixed(3)} (XAU ${pxs(cb.xauSpot)} ÷ GLD ${(+cb.spot).toFixed(2)}, ${esc(cb.xauAt ?? '')}) = XAU/USD; one contract = 100 shares = ${(+cb.ozPerContract).toFixed(2)} oz. Calls and puts are in ounces${src === 'combined' ? '; CME is weighed at 100 oz a contract' : ''}.`
    : `${esc(cb.label)} cash strikes ${fin(cb.cfdOffset) ? `${cb.cfdOffset >= 0 ? '+' : ''}${(+cb.cfdOffset).toFixed(2)} (the measured CFD − cash gap)` : 'with no CFD − cash offset measured (levels = the cash index)'}.${src === 'combined' ? ' Weighed by notional: Cboe $100 a point a contract, CME at its own contract size.' : ''}`;
  const asOfHtml = `<p class="opt-path-asof" style="margin:0 0 6px;font-size:11px;color:var(--tx3)">${asOf.map(a => `<b>${esc(a.label)}</b>: ${[a.oi, a.greeks].filter(Boolean).map(esc).join(' · ') || 'no as-of'}`).join(' &nbsp;|&nbsp; ')}${cb?.stale ? ' · <span class="dn">stale copy</span>' : ''}${how ? `<br>${how}` : ''}</p>`;
  return `<div class="ch"><span class="lbl" data-path-inst="${esc(inst)}">The path · ${esc(NAME[inst] ?? inst)}</span><span class="r" style="display:flex;gap:6px;flex-wrap:wrap">${pickMarket ? `<select id="opt-path-inst" aria-label="market" style="${sel}">${insts.map(i => `<option value="${esc(i)}"${i === inst ? ' selected' : ''}>${esc(NAME[i] ?? i)}</option>`).join('')}</select>` : ''}${srcSel}<select id="opt-path-anchor" aria-label="which price stands for an expiry" style="${sel}">${Object.entries(WALK_ANCHORS).map(([k, l]) => `<option value="${k}"${k === anchor ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></span></div>
<div class="opt-walk-opts" style="display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--tx3);margin:2px 0 6px">${[
    ['reach', 'within reach', 'Show only the marks price could plausibly reach by that expiry: inside the 90% range of a random walk from today\'s price'],
    ['implied', 'reach from implied vol', `Use each expiry's own implied vol from last night's CME capture for the range and the shading ${sm.ivTerm?.points?.length ? '' : '. No implied vol in the last capture: realised is used'}`],
    ['noView', 'no-view line', 'A flat line from the start price: the baseline any other reading has to beat'],
    ['gFlip', 'gamma flips', 'Each expiry\'s own zero-gamma price: where that expiry\'s estimated dealer gamma changes sign, not a target'],
    ['cFlip', 'charm/vanna flips', 'Where each expiry\'s daily hedging flows change sign. Untested'],
    ['vega', 'vega', 'Each expiry\'s share of all vega and its peak-vega strike: where flow comes from if implied vol moves. Not a target'],
    ...(src !== 'cme' ? [['volOv', 'today\'s volume', 'Cboe sources only: per expiry, where today\'s traded volume concentrates (the volume-weighted strike), drawn faintly. Descriptive, untested']] : [])]
    .map(([k, l, t]) => `<label title="${esc(t)}" style="white-space:nowrap;cursor:pointer"><input type="checkbox" data-wopt="${k}"${o?.[k] ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div>
${asOfHtml}${src === 'cme' ? pathBookNote(cap, book) : ''}${sm.gone?.length ? `<p class="muted" style="margin:0 0 6px;font-size:11px">${[...new Set(sm.gone)].map(dm).join(', ')}: stopped trading, left out.</p>` : ''}${sm.old?.length ? `<p class="muted" style="margin:0 0 6px;font-size:11px">Not in recent captures, left out: ${esc(sm.old.join(', '))}.</p>` : ''}<p style="margin:2px 0 8px;font-size:13px">${priceTag(sm, A, now)} <b>${pxs(A.px)}</b>. ${pathWords(sm, walk, anchor)}</p>
${walkBar(hideSmall)}<div class="opt-walk" style="border-radius:8px;background:var(--bg2);padding:4px 0;overflow:hidden"><div class="opt-walk-plot" style="position:relative;width:${Math.max(300, Math.min(1000, Math.round(width)))}px;max-width:100%;margin:0 auto;touch-action:pan-y">${walkSvg(sm, walk, { w: width, o, hideSmall, view })}</div></div>
${walkTable(sm, walk, anchor, o)}
<p class="tt-note"><b>How each mark is worked out (${esc(WALK_ANCHORS[anchor])}):</b> ${esc(WALK_HOW[anchor] ?? '')}. Each expiry is read on its own from today's price, so the marks are not joined.${anchor === 'gammaCentre' ? ' The grey tick is the same sum with equal contracts at every strike: where the mark sits on the tick, it shows only which strikes are listed.' : ''}${sm.placed ? ' Each CME expiry is placed with the gap of the future it settles into.' : ''}${anchor === 'gammaCentre' ? ' These are worked out from the price now; Path replay holds the marks each night\'s capture gave from the close before it, so the same expiry can read differently there.' : ''} A small book (under 10% of live open interest) is hollow and dashed. <span class="chip ${word === 'UNDERPOWERED' ? 'gold' : 'dn'}" style="font-size:9px">${esc(word)}</span> Tested, as steps from one expiry to the next, on 6 FX majors, NQ and ES, 2020-10 to 2026-08: ${word === 'UNDERPOWERED' ? 'whether price is drawn to the gamma centre is too uncertain to call' : 'price did not go to these levels'}. More expiries fill the picture; they do not make it a signal.${o?.volOv && src !== 'cme' ? ' Faint ┄v marks: today\'s volume centre per Cboe expiry (descriptive, untested).' : ''}${o?.gFlip || o?.cFlip || o?.vega || o?.noView ? ` On the chart: ${[o.noView ? 'dashed line = no view' : '', o.gFlip ? 'gold bar = gamma flip' : '', o.cFlip ? 'blue diamond = charm/vanna flip' : '', o.vega ? 'violet ring = peak-vega strike' : ''].filter(Boolean).join(' · ')}; context only, untested as targets.` : ''} ${ownerLink(`swing-map.html?inst=${encodeURIComponent(inst)}`, 'Full Swing Map', { suffix: ' →', hide: true })}</p>`;
}

/** Max pain a long way from the price, said in words. w: a core option-book market (spot, maxPain, expiry, dte, expectedMove.pct). '' when it is near.
 *  Site review 2026-12-28: EUR/USD max pain read 1.1165 with the price at 1.067. Checked against the strike table: it is right for that expiry (puts left open at 1.13 to 1.17
 *  and calls at 1.11 and above, from when the price was there, make 1.12 the strike where the fewest contracts pay out), so the card says which expiry and how far. */
export function maxPainFar(w) {
  if (!fin(w?.maxPain) || !fin(w?.spot) || !(w.spot > 0)) return '';
  const d = (w.maxPain / w.spot - 1) * 100, em = fin(w.expectedMove?.pct) ? w.expectedMove.pct : null;
  if (Math.abs(d) < Math.max(2, em == null ? 2 : 2 * em)) return '';
  return `Max pain is ${Math.abs(d).toFixed(1)}% ${d > 0 ? 'above' : 'below'} the price${em != null ? `, well outside the ±${em.toFixed(2)}% the options price to that expiry` : ''}. It is the strike of the main expiry${w.expiry ? ` ${w.expiry}` : ''}${fin(mainNow(w).dte) ? ` (${mainNow(w).dte}d)` : ''} at which the fewest contracts pay out, and open interest left at strikes the price has moved away from can put it this far off. It is not a target.`;
}

/** The Pair tab's options card for one market. */
/** The exchange strike behind a spot-terms level: the spot figure moves with the futures gap, the strike does not. */
const stk = (m, kind) => { const l = levelsOf(m).find(x => x.kind === kind && x.headline); return fin(l?.strike) ? ` <span class="muted" title="the strike as the exchange lists it on the future; the price beside it is the same strike in spot terms, and moves a little with the gap between the two">(strike ${+l.strike})</span>` : ''; };
const lvPx = v => (fin(v) ? (+v).toFixed(Math.abs(v) >= 1000 ? 1 : Math.abs(v) >= 20 ? 2 : 4) : '–');
/** The Pair page's options sentence (issues B04-089, C09-122, C10-234): how far the options price to the main expiry while it is live, which side costs more, and a warning
 *  when that expiry is nearly all one side. m = the core market, sk = its skew row. */
export function pairBookSay(m, sk, now = Date.now()) {
  const out = [], n = m ? mainNow(m, now) : null, em = m?.expectedMove?.pct, w = skewWords(sk);
  if (fin(em) && n && !n.over && fin(n.dte)) out.push(n.dte > 0 ? `Options price a move of about ${(+em).toFixed(1)}% either way by the main expiry, ${n.dte} day${n.dte === 1 ? '' : 's'} away.` : `Options price a move of about ${(+em).toFixed(1)}% either way by the main expiry, which is today.`);
  if (w?.side) out.push(`${w.side === 'puts' ? 'Puts cost more than calls: more is being paid to cover a fall' : 'Calls cost more than puts: more is being paid to cover a rise'} (${w.tenor} options).`);
  const p = m?.totalPutOI, c = m?.totalCallOI, all = m?.gamma?.bookOI, whole = all?.calls > 0 ? all.puts / all.calls : null;
  if (n && !n.over && fin(p) && fin(c) && Math.max(p, c) >= 500 && fin(whole)) { const r = p / Math.max(c, 1);
    if ((r >= 10 && whole < r / 2) || (r <= 0.1 && whole > r * 2)) out.push(`The main expiry is nearly all ${r > 1 ? 'puts' : 'calls'} (${big(Math.max(p, c))} against ${big(Math.min(p, c))}), so its max pain mostly shows where those sit.`); }
  return out.join(' ');
}
export function pairCard(inst, { oi, hist, core, skew } = {}) {
  const id = String(inst ?? '').toUpperCase(), row = (oi?.pairs ?? []).find(p => idOf(p.pair) === id), cm = Object.values(core?.data?.markets ?? {}).find(m => idOf(m.key) === id), g = cm?.gamma ?? row?.gamma ?? null;
  const hd = '<div class="ch"><span class="lbl">Options · positioning and lines</span></div>';
  if (!row && !cm && globalThis.loadFail && (globalThis.loadFail.failed(oi) || (core !== undefined && globalThis.loadFail.failed(core)))) return `${hd}${globalThis.loadFail.html('Options book', oi, { inline: true })}`;
  if (!row && !cm) return `${hd}<div class="muted">No listed options book for this market in the CME open-interest feed.</div>`;
  const wb = row ? wholeBook({ ...row, gamma: row.gamma?.bookOI ? row.gamma : g }) : null, wr = { gamma: { bookOI: wb } };
  const say = pairBookSay(cm, (skew?.rows ?? []).find(r => SKEW_TO_ID[r.id] === id));
  return `${hd}${say ? `<p style="margin:0 0 8px">${esc(say)}</p>` : ''}${row ? `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${gaugeSvg(wb?.pc, { w: 130 })}<div><div class="mono" style="font-size:18px">${wb?.pc != null ? wb.pc.toFixed(2) : '–'} <span class="muted" style="font-size:11px">puts per call</span></div><div class="muted" style="font-size:12px">${esc(bookLine(wr))}${wb?.thin ? ': too few for a ratio' : ''}</div>${evChip('pc')}</div></div>` : ''}
${g ? `<p style="margin:8px 0 0">${esc(gammaLine(g).replace(/^[dn]/, c => c.toUpperCase()))}${gammaSwitch(g) ? `; ${esc(gammaSwitch(g))}` : ''}. ${gammaChip(id)} ${esc(gammaMoved(g))}</p>${g.state ? memFold({ id: 'pair.optnote', cls: 'mf-small', title: 'What this assumes', preview: esc(`${gammaTimes(g)}.`), body: `<p class="muted" style="margin:0;font-size:12px">${esc(gammaEvidenceOf(id).quote ?? gammaEvidenceOf(id).line)} ${esc(DEALER_ASSUMPTION)}</p>` }) : ''}` : ''}
${(cm ?? row) ? (w => `<div class="mono" style="font-size:12px;margin-top:6px" title="The headline levels of the Options tab's Option lines table: the main expiry's walls and max pain, and the whole book's gamma flip">${w.expiry || fin(w.dte) ? `main expiry${w.expiry ? ` ${esc(w.expiry)}` : ''}${fin(mainNow(w).dte) ? ` ${mainNow(w).dte}d` : ''}: ` : ''}call wall ${lvPx(w.callWall)}${stk(w, 'call_wall')} · put wall ${lvPx(w.putWall)}${stk(w, 'put_wall')} · max pain ${lvPx(w.maxPain)} ${evChip('call_wall')}${fin(g?.switchPrice) && g?.state ? `<br>gamma flip, whole book: ${lvPx(g.switchPrice)} <span class="muted">(the site's headline flip)</span>` : ''}</div>${maxPainFar(w) ? `<p class="tt-note" style="margin:4px 0 0">${esc(maxPainFar(w))}</p>` : ''}`)(cm ?? row) : ''}
<p class="tt-note">More on the <a href="#" data-goto-options="1">Options tab</a>.</p>`;
}
