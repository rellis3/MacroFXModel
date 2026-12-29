// js/terminal/helixLiveDesk.js: the DESK half of HELIX LIVE (pure): the live scan (/api/core/live-scan), the option book (/api/oi-today), the stock tape
// (/api/core/stock-tape) and the earnings list turned into breaking items and into the rotating PROGRAMME (owner, 2026-12-23: "market checks, cycling the
// markets ... news cycling across the bottom ... coming up to a strong resistance level, VWAP about to touch, EMA cross as they happen, POC, VAH/VAL ... strong OI
// levels ... news on stocks ... different panels ... like a news channel reporting live on my dashboard").
//
// THE DESK'S OWN RECORD GOES ON SCREEN WITH THE EVENT. Traders watch these levels; most of them this desk has tested and found nothing to trade. So every
// kind of technical item carries RECORD[kind]: what our tests say, with the Evidence Book ids behind it. helixLiveDesk.test.mjs checks each id is in the
// book with the verdict quoted here, so a changed verdict fails the build instead of going stale on air.
// DESCRIPTION ONLY: where price is and what just happened. No line says a level holds, breaks or is worth trading. Pure: no DOM, no fetch, no clock.
import { spokenName, marketName, capStarts, plainCurrency } from './jarvisNames.js';
import { relItem } from './helixLiveRelease.js';
import { fmtPx, londonTime, comingUp, inWords, newsTier } from './helixLiveCore.js';
import { bookExpiry, dteOf, londonDate } from '../optionExpiry.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, d = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : '–');
const spk = (v, d = 1) => `${v < 0 ? 'minus' : 'plus'} ${Math.abs(v).toFixed(d)}`;
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
const mk = s => (s?.markets && typeof s.markets === 'object' ? s.markets : {});
const short = k => marketName(k, { short: true });

export const RECORD = {
  level: { ids: { 'level-p2-identity': 'NULL', 'raw-line-touch-clock-hour': 'NULL' }, text: 'Our tests: which kind of level it is added nothing to the odds of it holding.' },
  stack: { ids: { 'confluence-levels-trade': 'NULL' }, text: 'Our tests: trading levels that line up together did not pay.' },
  oi: { ids: { 'oi-profile-lines-s1': 'NULL' }, text: 'Our tests: option lines held 48.7% of first touches, made-up lines 48.5%.' },
  ema: { ids: { 'ema9-vwap-cross-3m-oot': 'NULL', 'ema-9-20-cross-3m': 'UNDERPOWERED' }, text: 'Our tests of fast EMA crosses (3-minute bars) found none that paid.' },
  vwap: { ids: { 'rubber-band-intraday': 'NULL', 'fqt-vwap-fade': 'NULL' }, text: 'Our tests: fading a stretch from VWAP did not pay after costs.' },
};
/** The return-to-VWAP study (MD files/GOLD_VWAP_FIXED_SIGMA_FINDINGS.md, 7a and 7c): share of 2-sigma-and-beyond stretches back at VWAP within four hours, and in New York. */
export const VWAP_STUDY = { GOLD: { all: 34, ny: 20 }, EURUSD: { all: 47, ny: 28 }, GBPUSD: { all: 46, ny: 24 }, USDJPY: { all: 48, ny: 23 } };
/** The live chance of being back at VWAP (js/core/vwapReturn.js, `back` on a scanned market): a model with no pull toward VWAP, its volatility fitted to past data. */
export function backText(back) {
  const p = [[60, '1 hour'], [120, '2 hours'], [240, '4 hours']].filter(([t]) => fin(back?.[t])).map(([t, w]) => `${back[t] < 0.01 ? 'under 1' : Math.round(back[t] * 100)}% within ${w}`);
  return p.length ? `Chance of being back at VWAP: ${p.join(', ')}. That comes from a model with no pull toward VWAP, fitted to past data.` : '';
}
export function vwapRecord(inst, now, back) {
  const live = backText(back); if (live) return `${live} Fading stretches did not pay in our tests.`;
  // the study's four hours have to fit inside the UTC day, because VWAP starts again at midnight: after 20:00 its shares do not apply
  const x = VWAP_STUDY[inst], left = 864e5 - (+new Date(now) % 864e5); if (!x || left < 4 * 3600e3) return RECORD.vwap.text;
  const ny = new Date(now).getUTCHours() >= 13;
  return `Our study: ${ny ? `in New York hours ${x.ny}%` : `${x.all}%`} of stretches this deep were back at VWAP within four hours. Fading them did not pay.`;
}

// ── levels: the scan's own plus the option book's ──
const OI_KEY = { 'EUR/USD': 'EURUSD', 'GBP/USD': 'GBPUSD', 'USD/JPY': 'USDJPY', 'AUD/USD': 'AUDUSD', 'NZD/USD': 'NZDUSD', 'USD/CAD': 'USDCAD', 'USD/CHF': 'USDCHF', 'XAU/USD': 'GOLD', NAS100_USD: 'NQ', SPX500_USD: 'SPX500', US30_USD: 'US30', US2000_USD: 'US2000' };
export const oiKey = pair => OI_KEY[pair] ?? null;
const OI_LABEL = { call_wall: 'call wall', put_wall: 'put wall', max_pain: 'max pain', gamma_flip: 'gamma flip' };
/** The option book by desk market: { NQ: { ...pair row } }. */
export const oiBook = oi => Object.fromEntries((oi?.pairs ?? []).map(p => [oiKey(p.pair), p]).filter(([k]) => k));
/** Every level for a market, nearest first, `dist` in usual days; each says how many OTHER kinds sit with it (within 4% of a usual day). */
/**
 * 2026-12-29: an option level in an alert carries ITS BOOK. The feed read "Nasdaq moves above the gamma flip at 28020.1" and "above the call wall at 28011.6"
 * while the Options tab showed the whole-book gamma sign change at 27586.2 and the call wall at 28262.6: the alert's levels are one expiry's lines (its flip
 * worked out strike by strike, its large strikes), which the Options tab lists in its option-lines table with their days to expiry. So each is named the way
 * that table names it: "the gamma flip of the 2-day expiry (strike by strike)", "the main call wall (2-day expiry)" for the strike the Options headline
 * calls the call wall, "a large call strike (2-day expiry)" for the others, "max pain (2-day expiry)". Days are counted from today's date, as that table does.
 */
const oiDte = (p, l, now) => { if (!fin(l?.dte)) return null; const cap = fin(p?.gamma?.capturedAt) ? londonDate(p.gamma.capturedAt) : null; if (!cap) return l.dte; const exp = bookExpiry(cap, l.dte, null); return exp ? dteOf(londonDate(now), exp) : l.dte; };
const expWord = d => (d == null ? 'one expiry' : d === 0 ? "today's expiry" : `${d}-day expiry`);
export function oiLevelLabel(p, l, now = Date.now()) {
  const e = expWord(oiDte(p, l, now)), main = (a, b) => fin(a) && fin(b) && Math.abs(a - b) <= Math.abs(b) * 1e-6, of = e === 'one expiry' || /^today/.test(e) ? e : `the ${e}`;
  // the main expiry is the one the Options headline reads (the row's own dte); a wall of another expiry is named as that expiry's
  const mainExp = !fin(p?.dte) || !fin(l.dte) || l.dte === p.dte;
  if (l.type === 'gamma_flip') return `gamma flip of ${of} (strike by strike)`;
  if (l.type === 'call_wall') return main(l.price, p?.callWall) ? `main call wall (${e})` : mainExp ? `large call strike (${e})` : `call wall of ${of}`;
  if (l.type === 'put_wall') return main(l.price, p?.putWall) ? `main put wall (${e})` : mainExp ? `large put strike (${e})` : `put wall of ${of}`;
  if (l.type === 'max_pain') return `max pain (${e})`;
  return OI_LABEL[l.type] ?? l.type;
}
/** What the Options tab's headline holds for the same kind of level, so the alert can set its own beside it: the whole-book sign change for a flip, the main wall for a lesser strike. */
export function oiLevelBook(p, l) {
  if (l.type === 'gamma_flip' && fin(p?.gamma?.switchPrice)) return { what: "the whole book's gamma sign change", price: p.gamma.switchPrice };
  if (l.type === 'call_wall' && fin(p?.callWall) && Math.abs(l.price - p.callWall) > Math.abs(p.callWall) * 1e-6) return { what: 'the main call wall', price: p.callWall };
  if (l.type === 'put_wall' && fin(p?.putWall) && Math.abs(l.price - p.putWall) > Math.abs(p.putWall) * 1e-6) return { what: 'the main put wall', price: p.putWall };
  return null;
}
export function levelsFor(inst, scan, oi, now = Date.now()) {
  const m = mk(scan)[inst]; if (!m || !(m.adr > 0)) return [];
  const rows = (m.levels ?? []).map(l => ({ ...l, fam: 'level' }));
  const P = oiBook(oi)[inst];
  for (const l of P?.levels ?? []) if (OI_LABEL[l.type] && fin(l.price)) rows.push({ key: `${l.type}:${l.price}`, kind: l.type, fam: 'oi', label: oiLevelLabel(P, l, now), book: oiLevelBook(P, l), price: l.price, tier: l.tier ?? null, dist: +((l.price - m.last) / m.adr).toFixed(4) });
  const out = rows.filter(l => Math.abs(l.dist) <= 1.5).sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist));
  for (const l of out) l.with = [...new Set(out.filter(o => o !== l && o.label !== l.label && Math.abs(o.price - l.price) <= 0.04 * m.adr).map(o => o.label))];
  return out;
}
export const levelName = l => (l.kind === 'turn' ? `${l.label}, turned there on ${l.tests} days` : l.tier ? `${l.label} (${l.tier})` : l.label);
const weight = l => ({ call_wall: 3, put_wall: 3, pdh: 3, pdl: 3, poc: 3, vah: 2, val: 2, gamma_flip: 2, max_pain: 2, asiah: 1, asial: 1 }[l.kind] ?? (l.tests >= 4 ? 3 : 1)) + (l.with?.length ?? 0);
export const NEAR = 0.05;
/** The closest approaches on the whole board: [{ inst, ...level }], nearest first, one line per price. */
export function watchList(scan, oi, n = 8) {
  const out = [];
  for (const k of Object.keys(mk(scan))) { const seen = []; for (const l of levelsFor(k, scan, oi)) { if (Math.abs(l.dist) > 0.35 || seen.some(p => Math.abs(p - l.price) < 0.01 * mk(scan)[k].adr)) continue; seen.push(l.price); out.push({ inst: k, ...l }); if (seen.length >= 2) break; } }
  return out.sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist)).slice(0, n);
}

/** What changed between two scans. The first scan only marks. Families: 'vwap' | 'level' | 'oi' | 'ema' (the owner's switches). */
export function detectScan(prev, next, oi, seen = {}, now = 0) {
  const S = { ...seen }, ev = [], first = !prev, HOLD = 2 * 3600e3;
  const fire = (id, e, hold = HOLD) => { if (S[id] && now - S[id] < hold) return; S[id] = now; if (!first) ev.push({ id: `${id}|${now}`, at: now, ...e }); };
  for (const [k, m] of Object.entries(mk(next))) {
    const p = mk(prev)[k];
    if (fin(m.z)) {
      const side = m.z > 0 ? 'above' : 'below', a = Math.abs(m.z);
      if (a >= 3) { S[`str|${k}|${side}|2`] = now; fire(`str|${k}|${side}|3`, { kind: 'stretch', fam: 'vwap', pri: 78, inst: k, data: { z: m.z, side, band: 3, vwap: m.vwap, back: m.back } }, 6 * 3600e3); }
      else if (a >= 2) fire(`str|${k}|${side}|2`, { kind: 'stretch', fam: 'vwap', pri: 62, inst: k, data: { z: m.z, side, band: 2, vwap: m.vwap, back: m.back } }, 6 * 3600e3);
      if (S[`away|${k}`] >= 1 && a < 1 && fin(p?.z) && (Math.sign(p.z) !== Math.sign(m.z) || a < 0.1)) { const was = S[`away|${k}`]; delete S[`away|${k}`]; delete S[`str|${k}|above|2`]; delete S[`str|${k}|below|2`]; delete S[`str|${k}|above|3`]; delete S[`str|${k}|below|3`]; fire(`home|${k}`, { kind: 'home', fam: 'vwap', pri: was >= 2 ? 64 : 46, inst: k, data: { was, vwap: m.vwap } }, 3600e3); }
      if (a >= 1) S[`away|${k}`] = Math.max(S[`away|${k}`] ?? 0, a);   // after the check: a jump straight through VWAP to the far side is a stretch, not a return
    }
    const c = m.ema?.cross; if (c?.at) { const id = `ema|${k}|${c.at}`; if (!(id in S)) { S[id] = now; if (!first && now - c.at < 40 * 60_000) ev.push({ id, at: now, kind: 'ema', fam: 'ema', pri: 48, inst: k, data: { ...c, fast: m.ema.fast, slow: m.ema.slow } }); } }
    const L = levelsFor(k, next, oi, now || Date.now()); let said = 0;
    // an option level's price moves a little each time its futures basis is refreshed: within 5% of a usual day it is the same level, not a new one to announce
    const same = (w, l) => { if (l.fam !== 'oi') return l.key; const pre = `${w}|${k}|${l.kind}:`; const id = Object.keys(S).find(q => q.startsWith(pre) && Math.abs(+q.slice(pre.length) - l.price) <= 0.05 * m.adr); return id ? id.slice(`${w}|${k}|`.length) : l.key; };
    for (const l of L) {
      const w = weight(l); if (w < 3) continue;
      const crossed = fin(p?.last) && Math.sign(p.last - l.price) !== Math.sign(m.last - l.price) && p.last !== l.price;
      if (crossed && !said) { said++; fire(`thru|${k}|${same('thru', l)}`, { kind: 'through', fam: l.fam, pri: 50 + Math.min(12, w * 2), inst: k, data: { l, dir: m.last > l.price ? 'above' : 'below' } }); S[`near|${k}|${same('near', l)}`] = now; }
      else if (!crossed && Math.abs(l.dist) <= NEAR && !said) { said++; fire(`near|${k}|${same('near', l)}`, { kind: 'near', fam: l.fam, pri: 40 + Math.min(12, w * 2), inst: k, data: { l } }); }
    }
  }
  return { events: ev.sort((a, b) => b.pri - a.pri), seen: S };
}

/** Large US names moving 3% or 5% on the day, in US hours; and earnings results as they post. */
export function detectStocks(prev, next, seen = {}, now = 0) {
  const S = { ...seen }, ev = [], first = !prev;
  for (const s of next?.open ? next.stocks ?? [] : []) {
    const a = Math.abs(s.pct), lvl = a >= 5 ? 5 : a >= 3 ? 3 : 0; if (!lvl) continue;
    const id = `stk|${s.sym}|${s.pct > 0 ? 'u' : 'd'}|${lvl}|${new Date(now).toISOString().slice(0, 10)}`; if (id in S) continue;
    S[id] = now; if (!first) ev.push({ id, at: now, kind: 'stock', fam: 'stocks', pri: lvl === 5 ? 74 : 56, data: { ...s, lvl } });
  }
  return { events: ev, seen: S };
}

const px = (inst, v) => fmtPx(v);
// a level's label as it is spoken: "main call wall (2-day expiry)" -> "main call wall of the 2-day expiry", and the how-it-is-summed note left to the screen
const spoken = s => String(s ?? '').replace(' (strike by strike)', '').replace(/ \(([^)]*)\)/g, ' of the $1').replace('of the today\'s', 'of today\'s');
export function deskLine(e) {
  const d = e.data ?? {}, name = e.inst ? marketName(e.inst) : '', said = e.inst ? spokenName(e.inst) : '', b = { id: e.id, kind: e.kind, fam: e.fam, pri: e.pri, at: e.at, focus: e.inst ?? null, scene: 'chart' };
  if (e.kind === 'stretch') return { ...b, kicker: 'STRETCHED FROM VWAP', headline: `${name} ${Math.abs(d.z).toFixed(1)}σ ${d.side} its VWAP`, sub: `VWAP ${px(e.inst, d.vwap)}`, record: vwapRecord(e.inst, e.at, d.back),
    say: capStarts(`${cap(said)} is stretched ${Math.abs(d.z).toFixed(1)} sigma ${d.side} its volume weighted average price for the day.`) };
  if (e.kind === 'home') return { ...b, kicker: 'BACK AT VWAP', headline: `${name} is back at its VWAP`, sub: `was ${d.was.toFixed(1)}σ away · VWAP ${px(e.inst, d.vwap)}`, record: RECORD.vwap.text, say: capStarts(`${cap(said)} is back at its volume weighted average price, after being ${d.was.toFixed(1)} sigma away.`) };
  if (e.kind === 'ema') return { ...b, kicker: 'EMA CROSS', headline: `${name}: 20 EMA crosses ${d.dir === 'up' ? 'above' : 'below'} the 50`, sub: `15-minute candles · ${londonTime(d.at)} London`, record: RECORD.ema.text, say: capStarts(`On ${said}, the 20 period average has crossed ${d.dir === 'up' ? 'above' : 'below'} the 50 on 15 minute candles.`) };
  if (e.kind === 'near' || e.kind === 'through') {
    // a turning price is named for the side it is on NOW, so after a cross it read "moves above support"; a cross is told from the side price came from
    const l = e.kind === 'through' && d.l.kind === 'turn' ? { ...d.l, label: d.l.label.replace(/\b(support|resistance)\b/, d.dir === 'above' ? 'resistance' : 'support') } : d.l, w = l.with?.length ? ` · with the ${l.with.slice(0, 2).join(' and ')}` : '', thru = e.kind === 'through', rec = l.fam === 'oi' ? RECORD.oi : l.with?.length ? RECORD.stack : RECORD.level;
    return { ...b, kicker: l.fam === 'oi' ? (thru ? 'THROUGH AN OPTION LEVEL' : 'NEAR AN OPTION LEVEL') : thru ? 'THROUGH A LEVEL' : 'CLOSE TO A LEVEL', headline: `${name} ${thru ? `moves ${d.dir}` : 'is closing in on'} ${l.kind === 'turn' ? l.label : `the ${l.label}`} at ${px(e.inst, l.price)}`, sub: `${l.kind === 'turn' ? `price turned here on ${l.tests} days in three weeks` : `${Math.abs(l.dist * 100).toFixed(0)}% of a usual day away`}${w}${l.book ? ` · ${l.book.what} is ${px(e.inst, l.book.price)}` : ''}`, record: rec.text,
      say: capStarts(`${cap(said)} ${thru ? `has moved ${d.dir}` : 'is close to'} ${l.kind === 'turn' ? `a price where it turned on ${l.tests} separate days` : `the ${spoken(l.label)}`}${l.with?.length ? `, which sits with the ${spoken(l.with[0])}` : ''}.`) };
  }
  if (e.kind === 'stock') { const n = d.news?.[0]; return { ...b, focus: null, scene: 'stocks', kicker: 'STOCK MOVE', headline: `${d.name} ${d.pct > 0 ? 'up' : 'down'} ${Math.abs(d.pct).toFixed(1)}% on the day`, sub: n ? `latest on file: ${n.title}` : (d.idx ?? []).join(' · '), link: n?.link ?? null, say: `${d.name} is ${d.pct > 0 ? 'up' : 'down'} ${Math.abs(d.pct).toFixed(1)} percent on the day.${n ? ` The latest headline on file about it: ${n.title.replace(/[.!?]*$/, '')}.` : ''}` }; }
  return null;
}

// ── the programme ──
export const BOARDS = { fx: { title: 'Currencies', keys: ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD'] }, indices: { title: 'Stock indices', keys: ['NQ', 'SPX500', 'US30', 'US2000', 'DE30', 'UK100'] }, cmd: { title: 'Commodities & crypto', keys: ['GOLD', 'SILVER', 'WTI', 'BRENT', 'NATGAS', 'COPPER', 'BTCUSD'] } };
/** The screens, in running order. `btn` is the label on the button that jumps to it. */
export const RUN = [['now', 'Right now'], ['fx', 'Currencies'], ['chart', 'Chart'], ['news', 'Headlines'], ['levels', 'Levels'], ['indices', 'Indices'], ['stocks', 'Stocks'], ['vwap', 'VWAP'], ['strength', 'Strength'], ['oi', 'Options'], ['cmd', 'Commodities'], ['sectors', 'Sectors'], ['calendar', 'Coming up'], ['release', 'Release'], ['score', 'Scorecard']];
const boardRows = (snap, keys) => keys.map(k => [k, mk(snap)[k]]).filter(([, m]) => fin(m?.last) && fin(m?.chgPct)).map(([k, m]) => ({ key: k, label: marketName(k), last: m.last, chg: fin(m.open) ? m.last - m.open : null, pct: m.chgPct, path: (m.path ?? []).filter(fin) }));
const list = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] ?? '');

/** One screen as an item { scene, kicker, headline, sub, say, focus, data }, or null when there is nothing to show. x = { snap, scan, oi, stocks, earn, news, events, now, turn, focus }. */
export function segment(id, x) {
  const { snap, scan, oi, stocks, now = 0, turn = 0 } = x, base = { id: `seg|${id}|${now}`, kind: 'segment', seg: id, scene: id, pri: 0, at: now, focus: null };
  if (id === 'now') {   // the whole desk in one glance: comes round every fifth screen
    const T = [], tile = (seg, label, big, small, dir = 0) => T.push({ seg, label, big, small, dir }), M = Object.entries(mk(snap)).filter(([, m]) => fin(m?.nowU)).sort((a, b) => Math.abs(b[1].nowU) - Math.abs(a[1].nowU))[0], Z = Object.entries(mk(scan)).filter(([, m]) => fin(m?.z)).sort((a, b) => Math.abs(b[1].z) - Math.abs(a[1].z))[0], c = (snap?.ccy ?? []).filter(r => fin(+r?.score)).sort((a, b) => b.score - a.score), l = watchList(scan, oi, 1)[0], q = [...(stocks?.stocks ?? [])].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0], ev = comingUp(x.events, now, 1)[0], h = (x.news ?? []).filter(n => newsTier(n) <= 2 && fin(n?.ms) && now - n.ms <= 12 * 3600e3).sort((a, b) => b.ms - a.ms)[0];
    if (M) tile('chart', 'Biggest move today', marketName(M[0]), `${sg(M[1].chgPct)}% · ${sg(M[1].nowU, 1)}u`, Math.sign(M[1].nowU));
    if (c.length >= 4) tile('strength', 'Strongest and weakest', `${c[0].ccy} over ${c.at(-1).ccy}`, `${sg(+c[0].score, 1)} / ${sg(+c.at(-1).score, 1)}`);
    if (Z) tile('vwap', 'Furthest from VWAP', marketName(Z[0]), `${sg(Z[1].z, 1)}σ`, Math.sign(Z[1].z));
    if (l) tile('levels', 'Closest to a level', marketName(l.inst), `${l.label} ${px(l.inst, l.price)}`);
    if (q) tile('stocks', stocks.open ? 'Biggest US stock move' : 'Biggest US stock move, last session', q.name, `${sg(q.pct, 1)}%`, Math.sign(q.pct));
    if (ev) tile('calendar', `Next: ${ev.at} London`, `${ev.who} ${ev.name}`, inWords(ev.inMin));
    if (T.length < 3) return null;
    return { ...base, kicker: 'RIGHT NOW', headline: M ? `${marketName(M[0])} is the biggest mover, ${sg(M[1].chgPct)}% since midnight` : 'The desk at a glance', sub: h ? `latest: ${h.title}` : '', data: { tiles: T, news: h ? { t: londonTime(h.ms), title: h.title } : null },
      say: capStarts(`Right now. ${M ? `${cap(spokenName(M[0]))} is the biggest mover, ${spk(M[1].chgPct, 2)} percent since midnight.` : ''}${c.length >= 4 ? ` The ${plainCurrency(c[0].ccy)} is strongest and the ${plainCurrency(c.at(-1).ccy)} weakest.` : ''}${Z ? ` ${cap(spokenName(Z[0]))} is furthest from its volume weighted average price.` : ''}`) };
  }
  if (BOARDS[id]) {
    const rows = boardRows(snap, BOARDS[id].keys); if (rows.length < 2) return null;
    const s = [...rows].sort((a, b) => b.pct - a.pct), hi = s[0], lo = s.at(-1);
    return { ...base, scene: 'board', kicker: 'MARKET CHECK', headline: `${BOARDS[id].title} since midnight`, sub: `${rows.filter(r => r.pct > 0).length} up · ${rows.filter(r => r.pct < 0).length} down`, data: { rows, title: BOARDS[id].title },
      say: capStarts(`${BOARDS[id].title} since midnight in London. ${cap(spokenName(hi.key))} is the strongest on this board, ${spk(hi.pct, 2)} percent. ${cap(spokenName(lo.key))} is the weakest, ${spk(lo.pct, 2)} percent.`) };
  }
  if (id === 'chart') {
    const M = mk(scan), ks = Object.keys(M).sort((a, b) => score(b) - score(a)); function score(k) { const m = M[k]; return Math.abs(m.z ?? 0) + (m.used ?? 0) + (levelsFor(k, scan, oi).some(l => Math.abs(l.dist) <= NEAR) ? 1 : 0); }
    const k = ks[turn % Math.min(5, ks.length || 1)] ?? null, m = M[k]; if (!m) return null;
    const near = levelsFor(k, scan, oi)[0], e = m.ema;
    return { ...base, focus: k, kicker: 'ON THE CHART', headline: `${marketName(k)}: ${fin(m.z) ? `${Math.abs(m.z).toFixed(1)}σ ${m.z >= 0 ? 'above' : 'below'} VWAP` : `${m.last >= m.vwap ? 'above' : 'below'} VWAP`}, ${Math.round(m.used * 100)}% of a usual day's range used`, sub: `${near ? `nearest level: ${near.label} ${px(k, near.price)}` : ''}${e ? ` · 20 EMA ${e.side} the 50 (15m)` : ''}`, ...(backText(m.back) ? { record: backText(m.back) } : {}),
      say: capStarts(`${cap(spokenName(k))} is ${m.last >= m.vwap ? 'above' : 'below'} its volume weighted average price${fin(m.z) ? `, by ${Math.abs(m.z).toFixed(1)} sigma` : ''}, and has used ${Math.round(m.used * 100)} percent of a usual day's range.${near ? ` The nearest level on the chart is the ${near.label}, at ${px(k, near.price)}.` : ''}`) };
  }
  if (id === 'levels') {
    const rows = watchList(scan, oi); if (!rows.length) return null; const a = rows[0];
    return { ...base, focus: a.inst, kicker: 'LEVEL WATCH', headline: 'Closest to a level right now', sub: rows.slice(0, 3).map(r => `${short(r.inst)} ${r.label}`).join(' · '), record: RECORD.level.text, data: { rows, last: Object.fromEntries(Object.entries(mk(scan)).map(([k, m]) => [k, m.last])) },
      say: capStarts(`Closest to a level right now: ${rows.slice(0, 3).map(r => `${spokenName(r.inst)}, near ${r.kind === 'turn' ? `a ${r.label} price` : `the ${r.label}`}`).join('; ')}.`) };
  }
  if (id === 'vwap') {
    const rows = Object.entries(mk(scan)).filter(([, m]) => fin(m.z)).map(([k, m]) => ({ key: k, label: marketName(k), z: m.z, vwap: m.vwap, last: m.last, back: m.back ?? null })).sort((a, b) => b.z - a.z); if (rows.length < 3) return null; const near2h = rows.filter(r => fin(r.back?.[120]));
    const far = [...rows].sort((a, b) => Math.abs(b.z) - Math.abs(a.z))[0], deep = Math.abs(far.z) >= 2;
    return { ...base, focus: far.key, kicker: 'VWAP STRETCH', headline: `${far.label} is furthest from its VWAP, ${Math.abs(far.z).toFixed(1)}σ ${far.z > 0 ? 'above' : 'below'}`, sub: near2h.length ? `Chance of being back at VWAP within 2 hours: ${near2h.map(r => `${r.label} ${r.back[120] < 0.01 ? 'under 1' : Math.round(r.back[120] * 100)}%`).join(', ')} (a model with no pull toward VWAP, fitted to past data)` : 'σ = how far each market usually strays from its own VWAP', record: deep ? vwapRecord(far.key, now, far.back) : RECORD.vwap.text, data: { rows },
      say: capStarts(`Distance from the day's volume weighted average price. ${cap(spokenName(far.key))} is furthest, ${Math.abs(far.z).toFixed(1)} sigma ${far.z > 0 ? 'above' : 'below'}.${deep ? '' : ' Nothing on the board is beyond two.'}`) };
  }
  if (id === 'oi') {
    const B = oiBook(oi), ks = Object.keys(B).filter(k => (B[k].levels ?? []).some(l => OI_LABEL[l.type])); if (!ks.length) return null;
    const k = ks.includes(x.focus) && turn % 2 ? x.focus : ks[turn % ks.length], p = B[k], live = mk(scan)[k]?.last ?? mk(snap)[k]?.last ?? p.spot, rows = p.levels.filter(l => OI_LABEL[l.type] && fin(l.price)).map(l => ({ ...l, label: OI_LABEL[l.type] })).sort((a, b) => b.price - a.price);
    const up = rows.filter(r => r.type === 'call_wall' && r.price > live).at(-1), dn = rows.find(r => r.type === 'put_wall' && r.price < live);
    return { ...base, focus: k, kicker: 'THE OPTION BOOK', headline: `${marketName(k)} options: ${[dn && `nearest large put strike below ${px(k, dn.price)}`, up && `nearest large call strike above ${px(k, up.price)}`].filter(Boolean).join(', ') || `${rows.length} levels in the book`}`, sub: [fin(p.callWall) && fin(p.putWall) && `main expiry: call wall ${px(k, p.callWall)}, put wall ${px(k, p.putWall)}`, fin(p.gamma?.switchPrice) && `whole-book gamma sign change ${px(k, p.gamma.switchPrice)}`, fin(p.pcRatio) && `put/call ${p.pcRatio.toFixed(2)}`, fin(p.maxPain) && `max pain ${px(k, p.maxPain)}`, p.basisStale && 'levels shifted hours ago, treat as approximate'].filter(Boolean).join(' · '), record: RECORD.oi.text, data: { rows, live, pcRatio: p.pcRatio ?? null, maxPain: p.maxPain ?? null, savedAt: p.savedAt ?? null, stale: !!p.basisStale, inst: k },
      say: capStarts(`The option book on ${spokenName(k)}.${dn ? ` The nearest large put strike below is ${px(k, dn.price)}.` : ''}${up ? ` The nearest large call strike above is ${px(k, up.price)}.` : ''}${fin(p.pcRatio) ? ` There are ${p.pcRatio.toFixed(2)} puts open for every call.` : ''}`) };
  }
  if (id === 'stocks') {
    const r = stocks?.stocks ?? []; if (r.length < 5) return null; const s = [...r].sort((a, b) => b.pct - a.pct), up = r.filter(q => q.pct > 0).length, n = [...r].sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).find(q => q.news?.length), when = stocks.open ? 'today' : 'at the last close';
    return { ...base, kicker: stocks.open ? 'US LARGE CAPS' : 'US LARGE CAPS · LAST SESSION', headline: `${s[0].name} ${sg(s[0].pct, 1)}% leads, ${s.at(-1).name} ${sg(s.at(-1).pct, 1)}% trails`, sub: n ? `latest on ${n.name}: ${n.news[0].title}` : `${up} of ${r.length} up ${when}`, link: n?.news[0].link ?? null, data: { rows: s, open: stocks.open, up, n: r.length, turn },
      say: `${up} of the ${r.length} large US names we follow ${stocks.open ? 'are up today' : 'rose in the last session'}. ${s[0].name} leads, ${spk(s[0].pct)} percent, and ${s.at(-1).name} is at the bottom, ${spk(s.at(-1).pct)} percent.${n ? ` On the wire about ${n.name}: ${n.news[0].title.replace(/[.!?]*$/, '')}.` : ''}` };
  }
  if (id === 'sectors') {
    const s = [...(stocks?.sectors ?? [])].sort((a, b) => b.pct - a.pct); if (s.length < 5) return null;
    return { ...base, kicker: stocks.open ? 'US SECTORS' : 'US SECTORS · LAST SESSION', headline: `${s[0].name} best, ${s.at(-1).name.toLowerCase()} worst`, sub: `${s.filter(q => q.pct > 0).length} of ${s.length} funds up`, data: { rows: s, open: stocks.open }, say: `US sectors ${stocks.open ? 'today' : 'in the last session'}: ${s[0].name} is best, ${spk(s[0].pct)} percent. ${s.at(-1).name} is worst, ${spk(s.at(-1).pct)} percent.` };
  }
  if (id === 'strength') {
    const c = (snap?.ccy ?? []).filter(r => fin(+r?.score)).map(r => ({ ccy: r.ccy, score: +r.score })).sort((a, b) => b.score - a.score); if (c.length < 4) return null;
    return { ...base, kicker: 'CURRENCY STRENGTH', headline: `${c[0].ccy} strongest, ${c.at(-1).ccy} weakest`, sub: snap.tape?.label ? `live risk tape: ${snap.tape.label}` : '', data: { rows: c }, say: `Currency strength since midnight in London: the ${plainCurrency(c[0].ccy)} leads, then the ${plainCurrency(c[1].ccy)}. The ${plainCurrency(c.at(-1).ccy)} is the weakest.` };
  }
  if (id === 'news') {   // a thin wire is filled from tier 3
    const all = (x.news ?? []).filter(h => fin(h?.ms) && now - h.ms <= 12 * 3600e3).sort((a, b) => b.ms - a.ms), main = all.filter(h => newsTier(h) <= 2).slice(0, 12), n = main.length >= 4 ? main : [...main, ...all.filter(h => newsTier(h) === 3).slice(0, 4 - main.length)]; if (!n.length) return null;
    const at = (turn * 4) % n.length, rows = [...n, ...n].slice(at, at + Math.min(4, n.length));
    return { ...base, kicker: 'TOP NEWS', headline: rows[0].title, sub: [rows[0].source, londonTime(rows[0].ms)].filter(Boolean).join(' · '), link: rows[0].link ?? null, data: { rows: rows.map(h => ({ t: londonTime(h.ms), title: h.title, source: h.source ?? '', tier: newsTier(h), keys: (h.touches ?? []).slice(0, 4) })) }, say: `On the wire. ${rows.slice(0, 3).map(h => `${String(h.title).replace(/[.!?]*$/, '')}.`).join(' ')}` };
  }
  if (id === 'calendar') {
    const ev = comingUp(x.events, now, 5), e = (x.earn?.rows ?? []).slice(0, 4); if (!ev.length && !e.length) return null;
    return { ...base, kicker: 'COMING UP', headline: ev.length ? `Next: ${ev[0].who} ${ev[0].name}, ${ev[0].at} London` : `Next to report: ${e[0].name}`, sub: ev.length ? inWords(ev[0].inMin) : `${e[0].date}, ${e[0].when}`, data: { events: ev, earnings: e }, say: `${ev.length ? `Coming up on the calendar: ${list(ev.slice(0, 3).map(q => `${q.who} ${q.name} at ${q.at.replace(':', ' ')}`))}, London time.` : ''}${e.length ? ` Next of the big companies to report: ${list(e.slice(0, 3).map(q => q.name))}.` : ''}`.trim() };
  }
  if (id === 'release') { const v = x.rel; if (!v?.lead || (x.pinned !== 'release' && (v.active || v.ms - now > 10 * 3600e3 || v.ms < now))) return null; return relItem(v, v.ms > now ? 'pre' : 'board', now); }   // the next big one, today; release mode itself takes over ten minutes before
  if (id === 'score') {
    const r = (x.score ?? []).filter(q => q.n), n = Math.max(0, ...r.map(q => q.n)); if (n < 10 && x.pinned !== 'score') return null; const ok = r.filter(q => !q.thin), b = [...ok].sort((p, q) => Math.abs(q.bigger - 50) - Math.abs(p.bigger - 50))[0];
    return { ...base, kicker: 'THE SCORECARD', headline: b ? `After "${b.label.toLowerCase()}", the next hour was bigger than usual ${b.bigger}% of the time` : 'The scorecard is still filling', sub: b ? `${b.n} alerts over ${b.days} days · a coin toss is 50%` : 'needs 30 alerts on 10 different days before it says anything', record: 'A running count, not a tested result: alerts bunch on busy days, and busy days stay busy.', data: { rows: r }, say: b ? `The scorecard. After ${b.label.toLowerCase()}, the next hour was bigger than usual ${b.bigger} percent of the time, over ${b.n} alerts. A coin toss is fifty.` : 'The scorecard is still filling. It needs thirty alerts on ten different days before it says anything.' };
  }
  return null;
}
/** The name of the show, by the London clock. */
export function showName(now) {
  const f = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', weekday: 'short', timeZone: 'Europe/London' }).formatToParts(new Date(now)), h = +f.find(q => q.type === 'hour').value, d = f.find(q => q.type === 'weekday').value;
  if (d === 'Sat' || d === 'Sun') return ['The Weekend', 'Desk'];
  return h < 6 ? ['Asia', 'Hours'] : h < 9 ? ['The London', 'Open'] : h < 13 ? ['London', 'Morning'] : h < 17 ? ['Wall Street', 'Opens'] : h < 21 ? ['New York', 'Afternoon'] : ['After', 'The Close'];
}
