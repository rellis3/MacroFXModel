// js/terminal/liveLayer.js: the Desk Terminal's live layer (owner, 2026-11-23: "a moving dashboard ... should show real-time data as the day
// progresses"). The morning views stay as they were; beside them, every card shows where its market is NOW, refreshed in place through the day:
//   - asset cards: the move since the open in u (the day's p50 distance) and %, where price sits in the day's range, forecast lines touched,
//     a sparkline of the day (GET /api/market-live, every minute);
//   - currency cards: each currency's strength today (the core dataset's today window, the strength board's own numbers), ranked.
// The page leaves empty placeholders (data-lv-asset, data-lv-ccy, data-lv-strip) and calls patch() after it renders a section; this module
// fills them and refills them on every poll, without redrawing anything else (an open card and its chart stay put).
// Description only: a move since the open is not a forecast. Theme tokens only.
// 2026-12-22 (owner: one bias on the site): the bias engine's hourly tilt row, its "what moved" row and the poll behind them were removed.

import * as CT from './cardTidy.js';
import { usedText, USED_TITLE } from '../core/rangeUsed.js';   // range used: the core's one definition and its words (owner 2026-12-22)
import { SESSION_TEXT } from '../core/sessions.js';            // the one set of session windows
import { riskLead, leadChip } from '../core/riskLead.js';      // the one risk lead: the core risk state, the equity leg beside it
import { last as lastStrength } from './ccyStrengthRead.js';   // the terminal's one strength read (the core dataset): the cards print the board's numbers
import { ccyStrength } from '../marketLive.js';
import { distText } from './pairLead.js';
import { optionLevels } from './textFacts.js';
import { ccysOf, evCcy } from '../core/marketCcys.js';   // which currencies a market answers to (moved to the core 2026-12-29)
import { plainLines } from './fxMorningCore.js';
import { dayWords, lastDay } from './shutDay.js';
import './callOfRecord.js';   // the one call per market and the one evidence row (sets globalThis.callOfRecord)

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
// a move that rounds to nothing carries no sign ("−0.00%" read as a fall)
const sg = (v, d = 2) => { if (!fin(v)) return '–'; const t = Math.abs(v).toFixed(d); return `${Number(t) === 0 ? '' : v > 0 ? '+' : '−'}${t}`; };
const cls = v => (fin(v) ? (v > 0.05 ? 'up' : v < -0.05 ? 'dn' : '') : '');
const hhmm = iso => { const d = new Date(iso ?? ''); return Number.isFinite(d.getTime()) ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }) : ''; };
const px = v => (fin(v) ? v.toFixed(v >= 1000 ? 1 : v >= 100 ? 2 : v >= 10 ? 3 : 5) : '–');
let LIVE = null, liveErr = null;

/** The day's path as a sparkline: the line coloured by the move, a dashed line at the open. Two points at least, '' otherwise. */
export function sparkSvg(path, open, w = 120, h = 26) {
  const v = (path ?? []).filter(fin); if (v.length < 2) return '';
  const all = fin(open) ? [...v, open] : v, lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const X = i => (i / (v.length - 1)) * (w - 4) + 2, Y = a => h - 3 - ((a - lo) / span) * (h - 6);
  const d = v.map((a, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(a).toFixed(1)}`).join(' ');
  const c = fin(open) ? (v.at(-1) >= open ? 'var(--up)' : 'var(--dn)') : 'var(--tx2)';
  return `<svg class="lv-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="today so far">${fin(open) ? `<line x1="0" x2="${w}" y1="${Y(open).toFixed(1)}" y2="${Y(open).toFixed(1)}" stroke="var(--line2)" stroke-dasharray="3 3"/>` : ''}<path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${X(v.length - 1).toFixed(1)}" cy="${Y(v.at(-1)).toFixed(1)}" r="2.4" fill="${c}"/></svg>`;
}

/** Range used in plain words (2026-12-31); its definition and the forecast's date stay in the hover. */
export const usedPlain = u => (u >= 1.5 ? `has swung ${u.toFixed(1)} times a normal day's range` : `has covered ${Math.round(u * 100)}% of a normal day's range`);
/** An asset card's "now" block from one market of /api/market-live. */
export function assetHtml(m, at, { compact = false } = {}) {
  if (!m) return '';
  const pos = fin(m.pos) ? Math.round(m.pos * 100) : null;
  const move = fin(m.nowU) ? `<b class="${cls(m.nowU)}">${m.nowU > 0 ? '▲' : m.nowU < 0 ? '▼' : '▬'} ${sg(m.chgPct, 2)}%</b> <span class="muted">${Math.abs(m.nowU) < 0.05 ? 'at its open' : `${Math.abs(m.nowU).toFixed(1)}× a usual day's move`}</span>` : `<b class="${cls(m.chgPct)}">${sg(m.chgPct, 2)}%</b>`;
  return `<div class="lv-row"><span class="lv-tag" title="Live: where this market is now against the day's open (updated ${E(hhmm(at))} London). A usual day's move is how far today's forecast says the middle day goes from its open.">NOW</span>${move}<span class="muted mono">${px(m.last)}</span>${sparkSvg(m.path, m.open)}</div>
<div class="lv-row lv-sub">${pos != null ? `<span class="lv-rng" title="Where price sits in today's range: ${E(px(m.lo))} to ${E(px(m.hi))}"><i style="left:${pos}%"></i></span><span class="muted">${pos}% up the day's range</span>` : ''}${fin(m.rangeUsed) ? `<span class="muted" data-ru title="${E(USED_TITLE)}">${E(usedPlain(m.rangeUsed))}</span>` : ''}${(m.touched ?? []).length ? `<span class="lv-touch">lines reached: ${E(plainLines(m.touched.join(', ')))}</span>` : ''}</div>${compact ? '' : shapeHtml(m)}`;
}

const SESS = [['asia', 'Asia'], ['london', 'London'], ['ny', 'New York']];
/** Where price sits in the day's range (words) and each session's range, in u from the open (raw prices without a unit). */
export function shapeHtml(m) {
  if (!m?.where && !m?.sess) return '';
  const rng = x => (fin(x?.loU) ? `${sg(x.loU)} to ${sg(x.hiU)}u` : fin(x?.lo) ? `${px(x.lo)}–${px(x.hi)}` : '');
  const ss = SESS.filter(([k]) => m.sess?.[k]).map(([k, l]) => `${l} ${rng(m.sess[k])}`);
  const dt = m.where ? `<b>${E(m.where)}</b>` : '';
  return `<div class="lv-row lv-sub" title="Where price sits in today's high-low range now (a description; the old day-type word was removed 2026-12-22: no day-type call has tested). Each session's range in u from the open. ${E(SESSION_TEXT)}">${dt}${ss.length ? `<span class="muted">${E(ss.join(' · '))}</span>` : ''}</div>`;
}

const DIRN = { STRONG_LONG: 1, LONG: 1, SHORT: -1, STRONG_SHORT: -1 };
export { ccysOf, evCcy };
// one set of forecast lines (owner 2026-12-30): a list of levels here is drawn from today's QLIKE lines, as on Pair, Today and the chart
const onLines = (n, c) => globalThis.deskQlike?.cardOf?.(n, c ?? null)?.card ?? c;
/** Why the day is against the book's call (the current card), or [] : the move since the open at least 0.75u against it. */
export function againstCall(rating, m) {
  const d = DIRN[rating] ?? 0; if (!d) return [];
  const out = [];
  if (fin(m?.nowU) && m.nowU * d <= -0.75) out.push(`the day is ${sg(m.nowU)}u from the open`);
  return out;
}
const mins = ms => { const m = Math.round(ms / 60_000); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
/** The card's event line: the next medium/high event for its currencies in the next 3 hours, and today's latest print with the reaction. */
export function eventHtml(n, events, reactions, now = Date.now()) {
  const cs = ccysOf(n), out = [];
  const next = (events ?? []).map(e => ({ ...e, ms: Number(e.ms ?? Date.parse(e.time ?? e.date)) })).filter(e => (cs.includes(e.country) || cs.includes(evCcy(e))) && /high|medium/i.test(e.impact ?? '') && e.ms > now && e.ms < now + 3 * 3600e3).sort((a, b) => a.ms - b.ms)[0];
  if (next) out.push(`<span class="${/high/i.test(next.impact) ? 'lv-touch' : ''}">⏱ ${E(next.country)} ${E(next.event ?? next.title)} in ${mins(next.ms - now)}${next.estimate ?? next.forecast ? ` <span class="muted">(est ${E(next.estimate ?? next.forecast)})</span>` : ''}</span>`);
  const r = (reactions ?? []).filter(x => cs.includes(x.ccy) && now - x.ms < 6 * 3600e3).sort((a, b) => b.ms - a.ms)[0];
  if (r) out.push(`<span>⚡ ${E(r.ccy)} ${E(r.event)} ${r.actual != null ? `<b>${E(r.actual)}</b>` : ''}${r.estimate != null ? ` vs ${E(r.estimate)}` : ''}${(z => (fin(z) ? ` <span class="muted">(z ${sg(z, 1)})</span>` : ''))(globalThis.deskCalRow?.(r.ccy, r.event, r.ms)?.z)} · ${E(r.ccy)} ${fin(r.m15) ? `<b class="${cls(r.m15)}">${sg(r.m15)}u</b> at 15m` : 'reaction at 15m pending'}${fin(r.m60) ? `, <b class="${cls(r.m60)}">${sg(r.m60)}u</b> at 60m` : ''}</span>`);
  return out.length ? `<div class="lv-row lv-sub">${out.join('')}</div>` : '';
}
/** Retail positioning since 07:00 London (OANDA position book, about every 20 minutes). */
export function retailHtml(r) {
  if (!r || !fin(r.longPct)) return '';
  return `<div class="lv-row lv-sub muted" title="OANDA clients' share of positions long. Retail positioning is context, not a signal.">retail long <b>${Math.round(r.longPct)}%</b>${fin(r.d) ? ` (${sg(r.d, 1)}pp since 07:00)` : ''} · OANDA clients, read ${E(hhmm(new Date(r.at).toISOString()))} London</div>`;
}
/** The header's risk chip: { text, cls, title }. THE WORD IS THE CORE'S (js/core/riskState.js via /api/market-live .risk), the same as the Overview
 *  Regime tile; the live price tape's equity leg sits beside it, and the tape's composite label is only in the tooltip, named as what it is.
 *  Until 2026-12-22 this chip printed the tape's own label ("mixed" on a day equities fell 1.15u, because NZD rose). ws: /api/world-stress. */
export function tapeChip(tape, backdrop, risk = null, ws = null) {
  return leadChip(riskLead({ risk, flags: backdrop, ws, tape }), tape);
}
/** The Overview line: which morning calls the day is against. rows: [{ n, label, why: [] }]. */
export function againstHtml(rows, total) {
  if (!total) return '';
  if (!rows.length) return `<div class="lv-row lv-sub muted lv-against"><span class="lv-tag">CALLS</span>${total === 1 ? "the day is not against the one call that has a price today" : `the day is not against any of the ${total} calls that have a price today`}</div>`;
  // one line under the tape table, not a card of its own: the table's row already carries the "against" mark (site review C10-085)
  return `<div class="lv-row lv-sub lv-against"><span class="lbl">Day against the call · ${rows.length} of ${total}</span>${rows.map(r => `<span class="click chip dn" tabindex="0" data-lv-open="${E(r.n)}" title="${E(r.why.join('; '))}">⚠ ${E(r.label)}</span>`).join('')}<span class="muted">a move of 0.75u or more against the call</span></div>`;
}
/** The dated and live risks to a call (site review C10-097): the next big release for its currencies, and what the day has already done. rows = the tape table's rows. */
export function callRiskHtml(rows, now = Date.now()) {
  return (rows ?? []).slice(0, 6).flatMap(r => {
    const u = fin(r.m?.rangeUsed) ? Math.round(r.m.rangeUsed * 100) : null, out = [];
    if (r.next) out.push(`${E(r.n)}: ${E(r.next.country)} ${E(r.next.event)}, due in ${mins(r.next.ms - now)}: a release can move it either way.`);
    if (r.against?.length) out.push(`${E(r.n)}: today is going against the call, ${E(r.against.join('; '))}.`);
    if (u != null && u >= 100) out.push(`${E(r.n)} has already covered its forecast median day (${u}% used${fin(r.m.nowU) ? `, ${sg(r.m.nowU)}u since the open` : ''}).`);
    return out;
  }).map(t => `<li style="margin:6px 0">${t}</li>`).join('');
}
/**
 * The first block of the Overview's Today section (review 2026-11-27): the book against the tape, one row per live card. What has tested
 * well here is about RANGE (the p50/p75 day lines, release-day widening), not direction, so each row leads with how much of the day's
 * expected range is used and which lines have traded, then the morning call, the move against it, the plan state and the next release.
 * rows: [{ n, rating, size, conviction, m (a /api/market-live market), against: [], plan (html chip or ''), next ({ country, event, ms }|null) }]
 * Bias first (owner 2026-11-29): the Call column is the view and its conviction ("short, medium conviction"); the size and the Plan column
 * (the trade watcher's chip) show only with trade: true ("Levels & trade plan" open, js/terminal/biasLead.js).
 */
export function bookTapeHtml(rows, { at = null, open = true, now = Date.now(), trade = true, ru = null } = {}) {   // ru: /api/market-live .rangeUsed (definition, forecast date, forecast check)
  if (!rows.length) return '';
  const word = r => String(r ?? '').replace('STRONG_', 'strong ').toLowerCase();
  const used = m => (fin(m?.rangeUsed) ? Math.round(m.rangeUsed * 100) : null);
  const head = `<div class="ch"><span class="lbl">The calls against the tape</span><span class="r muted">${open ? `live ${E(hhmm(at))} London` : 'markets closed: the last session'} · range used = today's high minus low as a share of the forecast median day (high-low)${ru?.forecast?.date ? `, forecast of ${E(ru.forecast.date)}` : ''}</span></div>`;
  const tr = r => {
    const u = used(r.m), d = DIRN[r.rating] ?? 0;
    const move = fin(r.m?.nowU) ? `<b class="${cls(r.m.nowU * d)}" title="since the open, in u (the day's p50 distance); coloured by whether it is with the call">${sg(r.m.nowU)}u</b>` : '<span class="muted">–</span>';
    const hit = plainLines((r.m?.touched ?? []).slice(-2).join(', '));
    const nx = r.next ? `${E(r.next.country)} ${E(r.next.event)} <span class="muted">in ${E(r.next.ms - now >= 864e5 ? `${Math.floor((r.next.ms - now) / 864e5)}d ${Math.round(((r.next.ms - now) % 864e5) / 3600e3)}h` : mins(r.next.ms - now))}</span>` : '<span class="muted" title="No high-impact release for this market\'s currencies in the next 48 hours">none in 48h</span>';
    return `<tr class="click" tabindex="0" data-lv-open="${E(r.n)}"><td class="mono"><b>${E(r.n)}</b></td><td class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${E(word(r.rating))}${r.grade && d ? `<span class="muted" title="the call's evidence grade: a validated rule firing on its side, or an untested lean with no measured edge"> (${E(r.grade)})</span>` : ''}${r.conviction && d ? `<span class="muted">, ${E(r.conviction)} conviction</span>` : ''}${trade && fin(r.size) ? ` <span class="muted" title="size">· ${E(r.size)}</span>` : ''}${r.upd ? ` <span class="chip gold" title="${E(`changed at the ${r.upd.label ?? 'session update'}${r.upd.was ? ` (the morning card was ${word(r.upd.was)})` : ''}. ${r.upd.why ?? ''}`)}">updated</span>` : ''}</td>
<td class="n mono">${move}${r.against.length ? ' <span class="chip dn" title="' + E(r.against.join('; ')) + '">against</span>' : ''}</td>
<td class="n mono"${u != null && u >= 100 ? ' style="color:var(--gold)" title="the day has already covered the forecast median day"' : ''}>${u != null ? `${u}%` : '–'}</td>
<td class="muted" style="font-size:12px">${E(hit) || '–'}</td>${trade ? `<td>${r.plan || '<span class="muted">–</span>'}</td>` : ''}<td style="font-size:12px">${nx}</td></tr>`;
  };
  return `<div class="card lv-booktape">${head}<div class="scroll"><table><thead><tr><th>Market</th><th title="the site's one call for the market: the kept bias system (swing book and asset bias), with its evidence grade">The call</th><th class="n">Since open</th><th class="n" title="${E(USED_TITLE)}">Range used</th><th>Lines traded</th>${trade ? '<th title="the trade watcher\'s plan state (Levels &amp; trade plan is open)">Plan</th>' : ''}<th>Next high-impact release</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table></div>${ru?.check?.text ? `<p class="muted" data-ru-check style="margin:6px 0 0;font-size:11.5px">${E((globalThis.deskTidy ?? (t => t))(ru.check.text[0].toUpperCase() + ru.check.text.slice(1)))}.</p>` : ''}</div>`;
}
/** The live favourites board: one row per starred market. */
export function favsHtml(rows) {
  if (!rows.length) return '';
  return `<div class="card lv-favs"><div class="ch"><span class="lbl">★ Your markets · live</span><span class="r muted">tap a row for its card</span></div><div class="scroll"><table><tbody>${rows.map(r => `<tr class="click" tabindex="0" data-lv-open="${E(r.n)}"><td><b class="mono">${E(r.n)}</b>${r.next ? `<div class="muted" style="font-size:11px;margin-top:2px">${E(r.next)}</div>` : ''}</td><td>${r.call ? `<span class="chip ${r.dir > 0 ? 'up' : r.dir < 0 ? 'dn' : ''}">${E(r.call)}</span>` : ''}</td><td class="mono"><b class="${cls(r.m?.nowU)}">${fin(r.m?.nowU) ? `${sg(r.m.nowU)}u` : fin(r.m?.chgPct) ? `${sg(r.m.chgPct)}%` : '–'}</b></td><td class="muted">${E(r.m?.where ?? '')}</td><td>${r.against.length ? `<span class="chip gold" title="Against the call: ${E(r.against.join('; '))}">⚠ against</span>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/** A currency card's line: its strength today and its rank of 8. THE SAME NUMBER AS THE BOARD: the row comes from the terminal's one strength read (the
 *  core dataset's today window), so the card and the board cannot disagree. A first or last place inside the noise floor is not called strongest / weakest. */
export function ccyHtml(row, at) {
  if (!row) return '';
  const place = row.rank === 1 ? (row.clear === false ? '1 of 8 (no clear leader)' : 'strongest') : row.rank === 8 ? (row.clear === false ? '8 of 8 (no clear laggard)' : 'weakest') : `${row.rank} of 8`;
  return `<div class="lv-row lv-sub" title="This currency's strength since 00:00 London, in typical moves (×: the median move of a typical currency for the time of day, about 0.67 of a standard deviation; labelled σ until 2026-12-22, same numbers), one fit across the 28 pairs: the core dataset, the same number as the strength board. Updated ${E(hhmm(at))} London."><span class="lv-tag">TODAY</span><b class="${cls(row.score)}">${sg(row.score)}×</b><span class="muted">typical moves since 00:00 London · ${place}</span></div>`;
}

/** A ranked strength strip: one bar per currency, strongest first. Used only for a STORED DAY replayed from its paths (unit 'u'); the live strip was removed
 *  from the Currencies tab on 2026-12-22 (the strength board's Today window is that read). */
export function stripHtml(rows, at, unit = 'typical moves') {
  if (!rows?.length) return '';
  const max = Math.max(0.25, ...rows.map(r => Math.abs(r.score)));
  const how = unit === 'u' ? 'since the open, in u across each currency\'s pairs' : 'since 00:00 London, in typical moves, one fit across 28 pairs';
  return `<div class="card lv-strip"><div class="ch"><span class="lbl">Currency strength ${unit === 'u' ? 'at this step' : 'today'}</span><span class="r muted">${how} · ${E(hhmm(at))} London</span></div>
<div class="lv-bars">${rows.map(r => `<div class="lv-bar" data-ccy="${E(r.ccy)}"><span class="mono">${E(r.ccy)}</span><span class="lv-track"><i class="${r.score >= 0 ? 'up' : 'dn'}" style="${r.score >= 0 ? 'left:50%' : `left:${50 - (Math.abs(r.score) / max) * 50}%`};width:${(Math.abs(r.score) / max) * 50}%"></i></span><b class="mono ${cls(r.score)}">${sg(r.score)}</b></div>`).join('')}</div>
<p class="muted" style="margin:6px 0 0;font-size:11.5px">What the day has done, not what it will do.</p></div>`;
}

/**
 * "How fresh is each part of this page": one line per speed, so nothing daily looks live. info (from the page, globalThis.deskAsOf):
 * { book: ISO the morning book finished, upd: {london|ny|evening: ISO}, cot: 'YYYY-MM-DD' report date }. liveAt: the last live read.
 */
const dayOf = iso => { const t = new Date(iso ?? ''); return Number.isFinite(t.getTime()) ? t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }) : ''; };
export function speedsHtml(info, liveAt) {
  const d = dayOf;
  const upd = Object.entries(info?.upd ?? {}).filter(([, v]) => v).map(([k, v]) => `${k === 'ny' ? 'New York' : k === 'evening' ? 'evening' : 'London'} update ${hhmm(v)}`);
  const rows = [
    ['LIVE', 'gold', `prices, moves since the open, the day's range, lines hit, currency strength`, liveAt ? `every minute · last ${hhmm(liveAt)}` : 'waiting for the first read'],
    ['SET TIMES', '', `the desk call and its reasoning${upd.length ? `, then ${upd.join(', ')}` : ''}`, info?.book ? `issued ${hhmm(info.book)} ${d(info.book)}` : 'no book yet'],
    ['RECORD', '', 'the live layer\'s whole day is saved at 21:05 London: Replay a day steps through any saved day', 'once a day'],
    ['DAILY / WEEKLY', '', `forecast lines (with the book), rates, central-bank pricing, macro prints as published${info?.cot ? `; COT twice a week, report of ${d(info.cot)}` : '; COT twice a week'}`, 'not live'],
  ];
  return `<details class="lv-speeds"><summary><span class="lv-tag">DATA</span> what is live and what is not · prices ${liveAt ? hhmm(liveAt) : '–'}${info?.book ? ` · desk call ${d(info.book)} ${hhmm(info.book)}` : ''}</summary><table>${rows.map(([k, c, w, t]) => `<tr><td><span class="chip ${c}">${E(k)}</span></td><td>${E(w)}</td><td class="muted mono">${E(t)}</td></tr>`).join('')}</table><button class="btn" type="button" data-lv-replay style="margin-top:6px">▶ Replay a day</button></details>`;
}

const stripPlan = c => (c ? { ...c, plan: null, invalidation: null } : c);

// ── since you last looked (owner 2026-11-24): what changed on a market since its full view was last opened, kept in this browser ──
const SEEN_KEY = 'lvSeen';
const readSeen = () => { try { const j = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
const writeSeen = o => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(o)); } catch { /* private window: no memory, no dot */ } };
/** What the dot compares: the call's state, the lines hit and where price sits in the day's range, for one market. */
export function sigOf(m, card) {
  return { ag: againstCall(card?.rating, m).length > 0, t: [...(m?.touched ?? [])].sort().join(','), dt: m?.where ?? null };
}
/** The changes between two signatures, in words ([] when none). */
export function sigDiff(a, b) {
  if (!a || !b) return [];
  const out = [], was = new Set((a.t || '').split(',').filter(Boolean));
  const hit = (b.t || '').split(',').filter(x => x && !was.has(x)); if (hit.length) out.push(`${hit.join(', ')} hit`);
  if (!a.ag && b.ag) out.push('day now against the call'); if (a.ag && !b.ag) out.push('day no longer against the call');
  if (b.dt && a.dt !== b.dt) out.push(`now ${b.dt}`);
  return out;
}
function newSinceHtml(n, m, card) {
  if (!m) return '';
  const seen = readSeen(), cur = sigOf(m, card), day = LIVE?.date;
  if (!seen[n] || seen[n].day !== day) { seen[n] = { day, sig: cur }; writeSeen(seen); return ''; }   // first sight today: the baseline
  const d = sigDiff(seen[n].sig, cur);
  return d.length ? `<div class="lv-row lv-sub"><span class="chip pur" title="Changed since you last opened this market today">● new</span><span>${E(d.join(' · '))}</span></div>` : '';
}
function markSeen(n, m, card) { if (!m) return; const seen = readSeen(); seen[n] = { day: LIVE?.date, sig: sigOf(m, card) }; writeSeen(seen); }

// ── replay a stored day (owner 2026-11-24): the 21:05 record, stepped through in 15-minute steps ──
/** Each market's move at time t from a stored day's paths (the last 15-minute close at or before t), and the currency strength then. */
export function replayAt(day, t) {
  const mk = {};
  for (const [n, m] of Object.entries(day?.markets ?? {})) {
    const T = m.pathT ?? [], P = m.path ?? []; let v = null;
    for (let i = 0; i < T.length; i++) { if (T[i] <= t) v = P[i]; else break; }
    if (!fin(v) || !fin(m.open)) continue;
    mk[n] = { nowU: fin(m.u) && m.u > 0 ? Math.round(((v - m.open) / m.u) * 100) / 100 : null, chgPct: Math.round(((v - m.open) / m.open) * 100000) / 1000, last: v };
  }
  return { markets: mk, ccy: ccyStrength(mk) };
}
export function replayTimes(day) { const s = new Set(); for (const m of Object.values(day?.markets ?? {})) for (const t of m.pathT ?? []) s.add(t); return [...s].sort((a, b) => a - b); }
function replayFrameHtml(day, t) {
  const r = replayAt(day, t), movers = Object.entries(r.markets).filter(([, m]) => fin(m.nowU)).sort((a, b) => Math.abs(b[1].nowU) - Math.abs(a[1].nowU)).slice(0, 10);
  const tape = (day.tape?.history ?? []).filter(h => Date.parse(h.at) <= t).at(-1);   // the stored day's live price tape (an intraday composite in u), named as that
  const prints = (day.reactions ?? []).filter(x => x.ms <= t).slice(0, 5);
  return `<p style="margin:6px 0"><b class="mono">${hhmm(new Date(t).toISOString())}</b> London${tape ? ` · live price tape <b class="${tape.label === 'risk-on' ? 'up' : tape.label === 'risk-off' ? 'dn' : ''}">${E(tape.label)}</b>` : ''}</p>${stripHtml(r.ccy, new Date(t).toISOString(), 'u')}
<div class="lbl" style="margin-top:8px">Biggest moves so far</div><div class="drv">${movers.map(([n, m]) => `<span>${E(n)} <b class="${cls(m.nowU)}">${sg(m.nowU)}u</b></span>`).join('') || '<span class="muted">none yet</span>'}</div>
${prints.length ? `<div class="lbl" style="margin-top:8px">Prints so far</div><div class="drv">${prints.map(p => `<span>${E(p.ccy)} ${E(p.event)}${fin(p.m15) ? ` <b class="${cls(p.m15)}">${sg(p.m15)}u</b> at 15m` : ''}</span>`).join('')}</div>` : ''}`;
}
async function openReplay(date) {
  const prevWeekday = () => { const d = new Date(); do { d.setUTCDate(d.getUTCDate() - 1); } while ([0, 6].includes(d.getUTCDay())); return d.toISOString().slice(0, 10); };
  const day0 = date || prevWeekday();
  globalThis.openModal?.(`<div class="ch"><span class="lbl">Replay a day · the live layer's record</span><span class="r"><button class="x" aria-label="Close">✕</button></span></div>
<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0"><input type="date" id="lvrp-d" style="color-scheme:dark;background:var(--bg2);color:var(--tx);border:1px solid var(--line2);border-radius:8px;padding:5px 8px;font:12px var(--mono)" value="${E(day0)}" max="${new Date().toISOString().slice(0, 10)}"><button class="btn" type="button" id="lvrp-go">Load</button><span class="muted" id="lvrp-msg"></span></div>
<input type="range" id="lvrp-t" min="0" max="0" value="0" style="width:100%;accent-color:var(--pur2)" aria-label="time of day" disabled><div id="lvrp-f"><p class="muted">Pick a day. A record is written at 21:05 London on each day the live layer ran.</p></div>`);
  const $ = id => document.getElementById(id), load = async () => {
    const d = $('lvrp-d')?.value; if (!d) return;
    $('lvrp-msg').textContent = 'Loading…';
    const day = await get(`/api/market-live?date=${encodeURIComponent(d)}`);
    if (!day?.ok || !day.markets) { $('lvrp-msg').textContent = day?.error ?? 'No record for that day.'; $('lvrp-t').disabled = true; $('lvrp-f').innerHTML = ''; return; }
    const ts = replayTimes(day); $('lvrp-msg').textContent = `${Object.keys(day.markets).length} markets · ${ts.length} steps`;
    const sl = $('lvrp-t'); sl.disabled = !ts.length; sl.max = String(Math.max(0, ts.length - 1)); sl.value = sl.max;
    const draw = () => { const t = ts[Number(sl.value)]; if (t != null) $('lvrp-f').innerHTML = replayFrameHtml(day, t); };
    sl.oninput = draw; draw();
  };
  $('lvrp-go').onclick = load;
  load();
}

// ── the price tape (owner 2026-11-24: "a Bloomberg-style feed"): every market the live layer prices, in a fixed order, updated in place ──
const TAPE_FIRST = ['SPX500', 'NQ', 'US30', 'DE30', 'GOLD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF'];
/** The tape's order: the indices, gold and the majors first, then everything else alphabetically. */
export function tapeOrder(names) { const set = new Set(names); return [...TAPE_FIRST.filter(n => set.has(n)), ...names.filter(n => !TAPE_FIRST.includes(n)).sort()]; }
/** One market's text on the tape: { v, c, cls, u }. */
export function tapeBits(m) {
  const c = fin(m?.chgPct) ? m.chgPct : null;
  // a move that prints as 0.00% has no arrow and no colour
  const s = c == null || Math.abs(c) < 0.005 ? 0 : Math.sign(c);
  return { v: px(m?.last), c: c == null ? '–' : `${s > 0 ? '▲' : s < 0 ? '▼' : '▬'}${Math.abs(c).toFixed(2)}%`, cls: s > 0 ? 'up' : s < 0 ? 'dn' : '', u: fin(m?.nowU) ? `${sg(m.nowU)}u` : '' };
}
/** The weekdays before `now` (London date), newest first: where the last stored session's record is looked for while the live layer has no prices. */
export function lastSessionDates(now = Date.now(), n = 4) {
  const out = [], d = new Date(`${new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })}T00:00:00Z`);
  while (out.length < n) { d.setUTCDate(d.getUTCDate() - 1); if (![0, 6].includes(d.getUTCDay())) out.push(d.toISOString().slice(0, 10)); }
  return out;
}
/** "THU 24 DEC" from an ISO date. */
export const closeLabel = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '').toUpperCase();
// The last session's stored record, for the tape only (site review, 2026-12-27: the tape said "Loading live prices…" all weekend). It never becomes LIVE: the
// cards' "now" blocks stay empty on a closed market instead of calling Thursday's move today's.
let CLOSE = null, closeTried = 0;
async function loadClose() {
  if (CLOSE || Date.now() - closeTried < 600e3) return;
  closeTried = Date.now();
  for (const d of lastSessionDates()) { const j = await get(`/api/market-live?date=${d}`); if (j?.ok && Object.keys(j.markets ?? {}).length) { CLOSE = { date: d, markets: j.markets }; return; } }
}
function patchTape(doc) {
  const el = doc.getElementById('pk'); if (!el) return;
  const closed = !LIVE?.markets && CLOSE ? CLOSE : null, src = LIVE?.markets ?? closed?.markets;
  // in a past view (the time machine) there is no live feed by design: the tape says that, not "the markets are closed" (2026-12-29: that line stood on a Monday morning)
  if (!src) { if (liveErr && !el.dataset.key) el.innerHTML = globalThis.__deskAsof?.active ? '<span>Past view: the saved record holds no price tape for this moment. Prices on the cards and charts are the candles up to this time.</span>' : '<span>No live prices: the markets are closed and no stored close was found.</span>'; return; }
  const names = tapeOrder(Object.keys(src)), key = (closed ? `close ${closed.date}|` : '') + names.join(',');
  if (el.dataset.key !== key) {   // the set of markets changed: build it (twice, so the scroll loops), then fill in place from here on
    // the live tape names what its changes are measured from (2026-12-29: "+0.18%" stood beside the World monitor's "-0.05%" for the S&P with no word on either)
    const lead = closed ? `<span class="pk-close" title="Markets are closed: these are the last prices of ${E(closed.date)}, and each change is that day's move">CLOSE ${E(closeLabel(closed.date))}</span>`
      : '<span class="pk-close" data-pk-since title="Each change on this tape is the move since 00:00 London today (the start of the London day), in percent and in u: 1u is that market\'s usual distance from its open by the end of the day. It is not the close-to-close day the World monitor prints.">SINCE 00:00 LONDON</span>';
    const one = lead + names.map(n => `<span data-pt="${E(n)}"><span class="s">${E(n)}</span> <span class="v"></span> <span class="c"></span> <span class="u"></span></span>`).join('');
    el.innerHTML = one + one; el.dataset.key = key;
  }
  for (const n of names) {
    const b = tapeBits(src[n]);
    for (const sp of el.querySelectorAll(`[data-pt="${globalThis.CSS?.escape ? globalThis.CSS.escape(n) : n}"]`)) {
      const v = sp.querySelector('.v');
      if (v.textContent && v.textContent !== b.v) { sp.classList.remove('tick'); void sp.offsetWidth; sp.classList.add('tick'); }      // the price changed since the last update: a brief flash (terminal-tabs.css pk-tick)
      v.textContent = b.v; const c = sp.querySelector('.c'); c.textContent = b.c; c.className = `c ${b.cls}`; sp.querySelector('.u').textContent = b.u;
      if (!sp.title) sp.title = closed ? `${n}: the last price of ${closed.date} and that day's move` : `${n}: the move since 00:00 London today`;
    }
  }
}
// the Pair page's pinned strip sits just under the sticky top bar, whatever height the bar has on this screen
function topOffset(doc) { const t = doc.querySelector('header.top, .top'); if (t) doc.documentElement.style.setProperty('--top-h', `${Math.round(t.getBoundingClientRect().height)}px`); }

/** Fill every placeholder on the page from the latest reads. */
export function patch(doc = document) {
  try { patchTape(doc); topOffset(doc); } catch (e) { console.warn('price tape', e); }
  const mk = LIVE?.markets ?? {}, at = LIVE?.at;
  // the currency cards print the strength board's own today window when the board's read is on the page (one read, one number at one moment); before
  // that read lands, the live layer's copy of the same core window
  const csT = lastStrength()?.horizons?.TODAY, csAt = lastStrength()?.asOf ?? at;
  const ccy = csT?.available ? Object.fromEntries(csT.scores.map((r, i, a) => [r.ccy, { ...r, ...(i === 0 ? { clear: csT.lead?.leader === r.ccy } : i === a.length - 1 ? { clear: csT.lead?.laggard === r.ccy } : {}) }]))
    : Object.fromEntries((LIVE?.ccy ?? []).map(r => [r.ccy, r]));
  const set = (el, h) => { el.dataset.lvDone = '1'; if (el.innerHTML !== h) el.innerHTML = h; };
  const plansOn = () => globalThis.deskSurfaceOn?.('panel.asset.plan') ?? true;   // the plan's prices are a trade surface: off for the desk login unless switched on
  // bias first (owner 2026-11-29): the plan's levels and the watcher's chip show only while "Levels & trade plan" is open (js/terminal/biasLead.js)
  const tradeOn = () => plansOn() && !!globalThis.biasLead?.isOpen();
  doc.querySelectorAll('[data-lv-asset]').forEach(el => {
    const n = el.dataset.lvAsset, full = el.hasAttribute('data-lv-full') || !!el.closest('#modal'), card = globalThis.deskCardOf?.(n), ag = globalThis.deskLeansOn?.() === false ? [] : againstCall(card?.rating, mk[n]);
    const agRow = ag.length ? `<div class="lv-row lv-sub"><span class="chip gold" title="${E(ag.join('; '))}">the day went against our untested lean</span>${full ? `<span class="muted">${E(ag.join('; '))}</span>` : ''}</div>` : '';
    if (el.hasAttribute('data-lv-rest')) {
      // the Pair page (2026-12-29): price, move, range and sessions are the tiles at the top (js/terminal/pairLead.js); this block keeps what they do not carry, the latest print
      // and what the market did after it, so no figure is on the page twice
      set(el, eventHtml(n, [], LIVE?.reactions)); markSeen(n, mk[n], card);
    } else if (full) {
      // the full view's strip and then-and-now already say whether the day is against the call: the live block starts at the move
      set(el, (el.closest('#modal') ? agRow : '') + dayWords(assetHtml(mk[n], at), LIVE) + eventHtml(n, globalThis.deskEvents?.(), LIVE?.reactions) + retailHtml(LIVE?.retail?.[n]));
      markSeen(n, mk[n], card);
    } else {
      // the grid card stays short: what changed since you looked, the call's state, the move and the next event in one line each
      set(el, newSinceHtml(n, mk[n], card) + agRow + dayWords(assetHtml(mk[n], at, { compact: true }), LIVE) + eventHtml(n, globalThis.deskEvents?.(), []));
    }
  });
  // the Pair page: the pinned strip, then and now, and the level ladder
  doc.querySelectorAll('[data-lv-pstrip]').forEach(el => {
    const n = el.dataset.lvPstrip, card = globalThis.deskCardOf?.(n), m = mk[n];
    const nx = eventHtml(n, globalThis.deskEvents?.(), []).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    set(el, dayWords(CT.statusStripHtml({ card, m, against: againstCall(card?.rating, m), planChip: tradeOn() ? (globalThis.twChip?.(n) ?? '') : '', nextEvent: nx, tape: LIVE?.tape, risk: LIVE?.risk, at: globalThis.liveLayer?.at?.() ?? null }), LIVE));
  });
  doc.querySelectorAll('[data-lv-thennow]').forEach(el => {
    const n = el.dataset.lvThennow, card = globalThis.deskCardOf?.(n), m = mk[n], c = tradeOn() ? card : stripPlan(card);
    set(el, CT.thenNowHtml({ card: c, m, against: againstCall(card?.rating, m), tape: LIVE?.tape, risk: LIVE?.risk, rows: CT.mergedLevels(onLines(n, c), m), change: globalThis.deskViewChangeHtml?.(card) ?? '', part: el.dataset.part || undefined }));
  });
  doc.querySelectorAll('[data-lv-ladder]').forEach(el => {
    const n = el.dataset.lvLadder, card = globalThis.deskCardOf?.(n), m = mk[n], c = tradeOn() ? card : stripPlan(card);
    if (!card && !m) return;
    const wasOpen = [...el.querySelectorAll('details')].map(d => d.open);   // a price update redraws the ladder: a fold the reader opened stays open
    set(el, dayWords(CT.ladderBox(CT.mergedLevels(onLines(n, c), m, optionLevels(n)), m, { dist: d => distText(n, d) }), LIVE));
    el.querySelectorAll('details').forEach((d, i) => { if (wasOpen[i] != null && d.open !== wasOpen[i]) d.open = wasOpen[i]; });
  });
  doc.querySelectorAll('[data-lv-ccy]').forEach(el => set(el, ccyHtml(ccy[el.dataset.lvCcy], csT?.available ? csAt : at)));
  doc.querySelectorAll('[data-lv-strip]').forEach(el => set(el, stripHtml(LIVE?.ccy, at)));
  doc.querySelectorAll('[data-lv-speeds]').forEach(el => { const open = el.querySelector('details')?.open; set(el, speedsHtml(globalThis.deskAsOf?.() ?? null, at)); if (open) el.querySelector('details')?.setAttribute('open', ''); });
  // the ladder's price marker: the live price for every card (the trade watcher only prices the cards it watches)
  doc.querySelectorAll('[data-twpx]').forEach(el => {
    const lad = el.closest('.ladder'), lo = +lad?.dataset.lo, hi = +lad?.dataset.hi, v = mk[el.dataset.twpx]?.last;
    if (!fin(v) || !(hi > lo)) return;   // no live price here: leave whatever the trade watcher drew
    el.hidden = false; el.style.left = `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`; el.title = `live ${px(v)}`;
  });
  const tc = doc.getElementById('lvtape');
  if (tc) { const c = tapeChip(LIVE?.tape, globalThis.deskRiskFlags?.(), LIVE?.risk, globalThis.deskWorldStress?.()); { const d = lastDay(LIVE); tc.textContent = d ? c.text.replace(/\btoday\b/i, d.slice(0, 3)) : c.text; } tc.className = `chip ${c.cls}`; tc.title = c.title; tc.dataset.riskWord = LIVE?.risk?.direction ?? ''; }
  const cards = globalThis.deskCardsAll?.() ?? {}, called = Object.entries(cards).filter(([, c]) => DIRN[c?.rating]);
  const agRows = called.map(([n, c]) => ({ n, label: `${n} ${c.rating.replace('STRONG_', 'strong ').toLowerCase()}${fin(mk[n]?.nowU) ? ` · ${sg(mk[n].nowU)}u since the open` : ''}`, why: againstCall(c.rating, mk[n]) })).filter(r => r.why.length);
  doc.querySelectorAll('[data-lv-against]').forEach(el => set(el, LIVE ? againstHtml(agRows, called.filter(([n]) => fin(mk[n]?.nowU)).length) : ''));
  if (doc.querySelector('[data-lv-booktape]')) {
    const evs = (globalThis.deskEvents?.() ?? []).map(e => ({ ...e, ms: Number(e.ms ?? Date.parse(e.time ?? e.date)) })).filter(e => /high/i.test(e.impact ?? '') && e.ms > Date.now() && e.ms < Date.now() + 48 * 3600e3).sort((a, b) => a.ms - b.ms);
    // a card from the kept bias system (callOfRecord.publicCards): validated rules first, then by the system's score; it has no conviction and no size
    const CV = { high: 3, medium: 2, low: 1 }, str = c => (c.call ? (c.tag === 'V' ? 1000 : 0) + Math.abs(c.score ?? 0) : Math.abs(DIRN[c.rating] ?? 0) * (/^STRONG/.test(c.rating) ? 2 : 1) * 10 + (CV[c.conviction] ?? 0));
    const bt = called.slice().sort((a, b) => str(b[1]) - str(a[1]) || (+b[1].size || 0) - (+a[1].size || 0)).map(([n, c]) => ({ n, rating: c.rating, grade: c.call ? c.grade ?? null : null, size: tradeOn() && !c.call ? c.size : null, conviction: c.call ? null : c.conviction ?? null, upd: c.update ?? null, m: mk[n], against: againstCall(c.rating, mk[n]),
      plan: tradeOn() ? (globalThis.twChip?.(n) ?? '') : null, next: evs.find(e => ccysOf(n).includes(evCcy(e))) ?? null }));
    doc.querySelectorAll('[data-lv-callrisk]').forEach(el => set(el, callRiskHtml(bt)));
    doc.querySelectorAll('[data-lv-booktape]').forEach(el => set(el, bt.length || !Object.keys(cards).length ? bookTapeHtml(bt, { at, open: !!LIVE?.open, trade: tradeOn(), ru: LIVE?.rangeUsed ?? null })
      // the panel was on the page and blank when no market carries a call: it says why
      : '<div class="lv-row lv-sub muted"><span class="lv-tag">CALLS</span>No market carries a call now, so there is no call to set against today\'s prices. Each call appears here with the range used, the lines traded and the next release.</div>'));
  }
  const favs = (globalThis.assetFav?.fav?.list?.() ?? []).filter(n => cards[n] || mk[n]).map(n => { const c = cards[n], ev = eventHtml(n, globalThis.deskEvents?.(), []); return { n, call: c?.rating, dir: DIRN[c?.rating] ?? 0, m: mk[n], against: againstCall(c?.rating, mk[n]), next: ev ? ev.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '' }; });
  doc.querySelectorAll('[data-lv-favs]').forEach(el => set(el, favsHtml(favs)));
  const chip = doc.getElementById('lvstamp');
  if (chip && !LIVE && CLOSE) { chip.textContent = `closed · last ${closeLabel(CLOSE.date)}`; chip.title = `The markets are closed: the price tape shows the last prices of ${CLOSE.date}.`; }
  else if (chip) { const shut = LIVE && LIVE.open === false; chip.textContent = shut ? (at ? `shut · last ${hhmm(at)}` : 'shut') : at ? `live ${hhmm(at)}` : 'live –'; chip.title = liveErr ? `Live layer: ${liveErr}` : shut ? `The market is shut: no new prices until it reopens.${at ? ` Last price update ${hhmm(at)} London.` : ''}` : `Prices refreshed every minute. Last price update ${hhmm(at)} London.`; }
}

const may = u => { const A = globalThis.deskAccessState; return !A || A.role !== 'viewer' || A.mayCall('GET', u); };
const get = u => (may(u) ? fetch(u, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null));
async function pollLive() { const j = await get('/api/market-live'); if (j?.ok) { LIVE = j; liveErr = null; } else if (j) liveErr = j.error ?? 'no data'; if (!LIVE?.markets) await loadClose(); patch(); dispatchEvent(new CustomEvent('marketlive', { detail: LIVE })); }

const CSS = `.lv{margin-top:8px;display:flex;flex-direction:column;gap:4px}
.lv:empty{display:none}
.lv-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px}
.lv-row b.up,.lv-row .up{color:var(--up)} .lv-row b.dn,.lv-row .dn{color:var(--dn)}
.lv-sub{font-size:11.5px}
.lv-tag{font:600 9.5px var(--mono);letter-spacing:.1em;color:var(--gold);border:1px solid rgba(var(--goldrgb),.45);border-radius:4px;padding:1px 5px}
.lv-spark{margin-left:auto;flex:none}
.lv-rng{position:relative;display:inline-block;width:70px;height:6px;border-radius:4px;background:linear-gradient(90deg,var(--dnbg),var(--bg3),var(--upbg))}
.lv-rng i{position:absolute;top:-3px;width:3px;height:12px;margin-left:-1px;border-radius:2px;background:var(--tx)}
.lv-touch{color:var(--gold)}
.lv-strip{margin-bottom:10px}
.lv-against,.lv-favs{margin-bottom:14px}
.lv-against span.click{cursor:pointer}
.lv-against.lv-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lv-favs td{padding:6px 8px 6px 0;font-size:12.5px}
.lv-speeds{margin:0 0 14px;font-size:12px}
.lv-speeds summary{cursor:pointer;color:var(--tx2);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.lv-speeds table{margin-top:6px;border-collapse:collapse;width:100%}
.lv-speeds td{padding:4px 8px 4px 0;vertical-align:top}
.lv-bars{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px 16px;margin-top:6px}
.lv-bar{display:grid;grid-template-columns:34px 1fr 46px;align-items:center;gap:8px;font-size:12px}
.lv-track{position:relative;height:8px;border-radius:4px;background:var(--bg3)}
.lv-track::after{content:'';position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:var(--line2)}
.lv-track i{position:absolute;top:0;bottom:0;border-radius:4px}
.lv-track i.up{background:var(--up)} .lv-track i.dn{background:var(--dn)}
.lv-bar b{text-align:right}`;

if (typeof document !== 'undefined') {
  const st = document.createElement('style'); st.id = 'liveLayerCss'; st.textContent = CSS + '\n' + CT.CSS; document.head.appendChild(st);
  globalThis.liveLayer = { patch, payload: () => LIVE, last: n => LIVE?.markets?.[n]?.last ?? null, ccy: () => LIVE?.ccy ?? null, at: () => LIVE?.at ?? null, move: n => LIVE?.markets?.[n] ?? null };
  const start = () => { pollLive(); setInterval(() => { if (!document.hidden) pollLive(); }, 60_000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pollLive(); }); };
  // a section re-render leaves fresh, empty placeholders: fill them at once from the last reads (patch marks what it filled, so this never loops)
  let queued = false;
  new MutationObserver(() => { if (queued || !LIVE) return;   // the search runs about eight times a second at most, not once a change: a loading page makes thousands (1 Jan 2027)
    queued = true; setTimeout(() => { queued = false; if (document.querySelector('[data-lv-asset]:not([data-lv-done]),[data-lv-ccy]:not([data-lv-done]),[data-lv-strip]:not([data-lv-done]),[data-lv-speeds]:not([data-lv-done]),[data-lv-against]:not([data-lv-done]),[data-lv-booktape]:not([data-lv-done]),[data-lv-favs]:not([data-lv-done]),[data-lv-pstrip]:not([data-lv-done]),[data-lv-thennow]:not([data-lv-done]),[data-lv-ladder]:not([data-lv-done])')) patch(); }, 120); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', e => { const el = e.target.closest?.('[data-lv-open]'); if (el) globalThis.openAsset?.(el.dataset.lvOpen); if (e.target.closest?.('[data-lv-replay]')) openReplay(); });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const el = e.target.closest?.('[data-lv-open]'); if (el) globalThis.openAsset?.(el.dataset.lvOpen); });
  addEventListener('resize', () => topOffset(document));
  addEventListener('ccystrength', () => patch());   // the strength board read the core: the currency cards follow it
  addEventListener('tradefold', () => patch());   // "Levels & trade plan" opened or closed: the plan levels and chips follow (js/terminal/biasLead.js)
  if (globalThis.deskAccessState) start(); else addEventListener('deskaccess', start, { once: true });
}
