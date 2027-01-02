// js/terminal/morningSheetView.js: draws the morning sheet (js/core/morningSheet.js, GET /api/core/morning-sheet).
//   sheetHtml   the card at the top of the Pair page: today's levels as a drawn price ladder with the live price on it, the chance of each by 22:00 London, the forecast's day
//               beside the options' day, today's releases, the call and what has led the market, and the levels said in words
//   boardHtml   the Today board: one row per starred market (the desk's main markets when none is starred); a row opens that market's sheet
// It works nothing out: the route composes the figures, and between reads the same function reads them again at the page's own live price (withLive), so the sheet, the tiles
// above it and the Monitor always show one price and one pair of nearest levels. Pure HTML builders plus one mount at the foot.
import { withLive, pcText, chanceText, hm, dayText, BOARD_DEFAULT } from '../core/morningSheet.js';
import { ccysOf } from '../core/marketCcys.js';
import { distText, px, whenText } from './pairLead.js';
import { optionLevels } from './textFacts.js';
import { getFavourites } from './favourites.js';
import { plainLines, sayLevel } from './fxMorningCore.js';
import { dayWords } from './shutDay.js';
import { sheetLines } from './homeMoveView.js';
import { nextSession, nextDayText } from '../core/nextSession.js';

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const sg = (v, dp = 1) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}` : '');
export const ROW_H = 38, RAIL_W = 64;
const nice = n => (ccysOf(n).length === 2 ? `${n.slice(0, 3)}/${n.slice(3)}` : n);
const dated = t => String(t ?? '').replace(/\d{4}-\d{2}-\d{2}/g, d => dayText(d));
const CALLW = { LONG: ['LONG', 'up'], SHORT: ['SHORT', 'dn'], FLAT: ['No call', ''], 'NO VIEW': ['No view', ''], UNAVAILABLE: ['Call unavailable', ''] };
export const callHtml = c => { const [w, k] = CALLW[c?.call] ?? CALLW.UNAVAILABLE; return `<span class="chip ${k}" title="${E(`The site's call. ${c?.line ?? ''}`)}">${w}${c?.tag === 'U' && k ? ' · untested' : c?.tag === 'V' && k ? ' · validated rule' : ''}</span>`; };
const away = (n, r) => (fin(r.dist) ? `${r.dist >= 0 ? '+' : '−'}${distText(n, r.dist)}` : '');
const kindOf = r => (r.kinds.includes('old') ? 'old' : r.kinds.includes('line') ? 'line' : r.kinds.includes('option') ? 'opt' : r.kinds.includes('ref') ? 'ref' : r.kinds.includes('open') ? 'open' : 'day');

/** The rail: the day drawn in true price distance (range so far, Asia and London, the open, the live price), each level joined to its row. */
function railSvg(s, items) {
  const H = items.length * ROW_H, ps = items.map(x => x.price), hi = Math.max(...ps, s.hi ?? -Infinity), lo = Math.min(...ps, s.lo ?? Infinity), pad = ROW_H / 2, Y = p => (hi > lo ? pad + ((hi - p) / (hi - lo)) * (H - 2 * pad) : H / 2), f = v => v.toFixed(1);
  const band = (a, x, w, cls, t) => (fin(a?.high) && fin(a?.low) ? `<rect class="${cls}" x="${x}" y="${f(Y(a.high))}" width="${w}" height="${f(Math.max(2, Y(a.low) - Y(a.high)))}" rx="2"><title>${E(t)} ${px(a.low)} to ${px(a.high)}</title></rect>` : '');
  const inScale = a => (fin(a?.high) && fin(a?.low) ? { high: Math.min(hi, a.high), low: Math.max(lo, a.low) } : null);
  return `<svg class="ms-rail" width="${RAIL_W}" height="${H}" viewBox="0 0 ${RAIL_W} ${H}" role="img" aria-label="The levels in true price distance, with the day's range${fin(s.price) ? ` and the price now at ${px(s.price)}` : ''}">
<line class="ax" x1="26" x2="26" y1="${pad}" y2="${H - pad}"/>${band(inScale(s.sessions?.asia), 5, 4, 'as', 'Asia, 00:00 to 06:00 London:')}${band(inScale(s.sessions?.london), 12, 4, 'ld', 'London, 07:00 to 12:00:')}${band(fin(s.hi) && fin(s.lo) ? { high: s.hi, low: s.lo } : null, 21, 10, 'dy', 'Today so far:')}${fin(s.open) ? `<line class="op" x1="19" x2="33" y1="${f(Y(s.open))}" y2="${f(Y(s.open))}"/>` : ''}
${items.map((x, i) => `<polyline class="${x.now ? 'nw' : `ld-${kindOf(x)}`}" points="26,${f(Y(x.price))} 38,${f(Y(x.price))} ${RAIL_W - 6},${f((i + 0.5) * ROW_H)} ${RAIL_W},${f((i + 0.5) * ROW_H)}"/>`).join('')}${fin(s.price) ? `<circle class="nwd" cx="26" cy="${f(Y(s.price))}" r="4.5"/>` : ''}</svg>`;
}
const chanceCell = r => (r.kinds.includes('old') ? '<span class="ms-c none">not counted</span>' : r.traded ? '<span class="ms-c done"><span>already traded<span class="ms-w"> today</span></span></span>' : fin(r.p) ? `<span class="ms-c" title="Chance of trading there between now and 22:00 London"><i class="ms-cb"><b style="width:${Math.max(2, r.p * 100).toFixed(0)}%"></b></i><em class="mono">${pcText(r.p)}</em></span>` : `<span class="ms-c none"${r.why ? ` title="${E(r.why)}"` : ''}>${r.why ? 'no chance given' : ''}</span>`);
export function ladderHtml(s, nx = null) {
  const day = fin(nx?.p50) && fin(nx.last) ? nx.last * nx.p50 / 100 : null, share = r => (day && fin(r.dist) ? `<span class="ms-c none" title="How far this level is from the last price, against the size of a normal next session">${Math.abs(r.dist) / day < 0.1 ? 'under 0.1' : (Math.abs(r.dist) / day).toFixed(1)} of a normal day</span>` : '');
  const n = s.market, items = [...s.rows.map(r => ({ ...r })), ...(fin(s.price) ? [{ price: s.price, now: true }] : [])].sort((a, b) => b.price - a.price || (a.now ? 1 : -1));
  if (!items.length) return '<p class="muted">No levels and no price yet.</p>';
  const near = new Set([s.near?.above?.price, s.near?.below?.price]), showing = s.rows.some(r => fin(r.p));
  return `<div class="ms-lad" style="--rh:${ROW_H}px"><div class="ms-lh"><span class="lbl">Level</span><span class="lbl">From here</span><span class="lbl">${showing ? 'Chance by 22:00' : day ? 'Against a normal day' : 'Today'}</span></div>${railSvg(s, items)}<div class="ms-rows">${items.map(r => (r.now
    ? `<div class="ms-r now"><span class="ms-p mono">${px(r.price)}</span><span class="ms-l"><b>${s.clock.state === 'over' || s.clock.state === 'shut' || s.clock.state === 'old' ? 'last price' : 'price now'}</b>${s.priceAt ? ` <span class="muted">${hm(s.priceAt)}</span>` : ''}</span></div>`
    : `<div class="ms-r${near.has(r.price) ? ' near' : ''}${r.traded ? ' tr' : ''}" data-k="${kindOf(r)}"><span class="ms-p mono">${px(r.price)}</span><span class="ms-l" title="${E(r.labels.map((l, i) => `${l} ${px(r.prices[i])}`).join(' · '))}">${E(sayLevel(plainLines(r.labels.join(' · '))))}</span><span class="ms-d mono"${fin(r.dU) ? ` title="${sg(r.dU)} of a usual day's move"` : ''}>${away(n, r)}</span>${day ? share(r) : chanceCell(r)}</div>`)).join('')}</div></div>`;
}

export function sizesHtml(s) {
  const z = s.sizes, k = z.clock ?? null, a = k?.next ? null : k ? { ...k.forecast, family: 'plain', date: s.date } : z.forecast, b = k ? k.options ?? null : z.implied, mx = Math.max(a?.pct ?? 0, b?.pct ?? 0) || 1;
  const bar = (name, x, cls, when) => `<div class="ms-sz"><span>${name}<small>${E(when)}</small></span><i><b class="${cls}" style="width:${((x.pct / mx) * 100).toFixed(1)}%"></b></i><span class="mono">±${x.pct.toFixed(2)}%${x.dist ? `<small>${E(x.dist)}</small>` : ''}</span></div>`;
  const ql = s.lines?.source === 'qlike', md = s.median;
  return `<div class="ms-b" data-ms="sizes"><span class="lbl">How big a day</span>${ql && md ? `<p class="ms-qd">The lines' median day, high to low: <b class="mono">${md.pct}%</b>${md.dist ? ` (${E(md.dist)})` : ''}. This is the terminal's one size of day; range used is measured against it.</p>` : ''}${ql && md ? '<details class="ms-cmp"><summary class="muted">Is the options market pricing a bigger day?</summary><p class="muted">A second measure, only for comparing with options: one standard deviation of the day, not the size of day above.</p>' : ''}${a ? bar(a.family === 'plain' ? 'Forecast without option prices' : a.family === 'standard' ? 'Standard forecast' : 'Chosen forecast', a, 'fc', a.date ? `for ${dayText(a.date)}${a.event ? `, a ${a.event === 'high' ? 'high-impact' : a.event} release day` : ''}` : '') : ''}${b ? bar('Options', b, 'op', k ? '30-day option vol, last evening' : `CME 30-day vol, saved ${dayText(b.savedAtMs)} ${hm(b.savedAtMs)}`) : ''}<p>${E(k ? k.words : z.words)}${!k && z.note ? ` ${E(z.note)}` : ''}</p>${a && b ? `<p class="muted">Both as ${E(z.basis)}, so like is set beside like. Size only, never which way.</p>` : ''}${ql && md ? '</details>' : ''}</div>`;
}
export function eventsHtml(s) {
  const v = s.events, homes = sheetLines(v.today), row = e => `<div class="ms-ev${e.past ? ' past' : ''}"><b class="mono">${hm(e.ms)}</b><span><b class="${e.impact === 'high' ? 'gold' : ''}">${E(e.ccy)} ${E(e.name)}</b>${e.past ? ` <span class="muted">out${e.actual != null && e.actual !== '' ? `: ${E(e.actual)}` : ''}</span>` : ` <span class="muted">${e.impact} impact${e.sure === false ? ' · expected date, not confirmed' : ''}${e.estimate != null && e.estimate !== '' ? ` · expected ${E(e.estimate)}` : ''}</span>`}${e.move ? `<small>Usual move in the half hour after: ${e.move.usualPct}%, ${e.move.times} times an ordinary one (${e.move.n} past releases)</small>` : ''}${homes.has(e.key) ? `<small class="ms-home">${E(homes.get(e.key))}</small>` : ''}</span></div>`;
  const today = v.today, nx = v.next, onToday = nx && today.some(e => e.ms === nx.ms && e.name === nx.name);
  return `<div class="ms-b" data-ms="events"><span class="lbl">Releases today <span class="muted">· ${E(v.ccys.join(' and '))}, London time</span></span>${today.map(row).join('') || `<p>${(s.late ?? []).includes('the calendar') ? 'The calendar has not answered yet.' : `None of medium or high impact today for ${E(v.ccys.join(' or '))}.`}</p>`}${nx && !onToday ? `<p class="muted">Next: <b>${E(nx.ccy)} ${E(nx.name)}</b>, ${whenText(nx.ms)}${nx.sure === false ? ' (expected date)' : ''}</p>` : ''}</div>`;
}
export function readHtml(s) {
  const c = s.call, flat = c.call === 'FLAT' || c.call === 'NO VIEW', L = flat ? [] : (c.layers ?? []).filter(l => fin(l.contribution));
  return `<div class="ms-b" data-ms="read"><span class="lbl">${flat ? 'What has led it' : 'The call, and what has led it'}</span>${flat ? '' : `<p>${callHtml(c)} ${E(String(c.line).replace(/(^|[\s(])-(?=\d)/g, '$1−'))}</p>`}${L.length ? `<p class="muted">Largest inputs to the score: ${L.map(l => `${E(l.name)} ${sg(l.contribution, 2)}`).join(' · ')}</p>` : ''}<p>${s.lead ? E(`${s.lead.words}.`) : '<span class="muted">No read of what leads this market is held.</span>'}</p></div>`;
}
const usedLine = s => {
  const parts = [fin(s.price) ? `<b class="mono">${px(s.price)}</b>` : '', fin(s.open) ? `00:00 London open <b class="mono">${px(s.open)}</b>${fin(s.price) ? ` (${s.price >= s.open ? '+' : '−'}${distText(s.market, s.price - s.open)})` : ''}` : '', fin(s.used) ? `<b class="${s.used >= 1 ? 'gold' : ''}">${Math.round(s.used * 100)}%</b> of a normal day's range${s.median ? ` (a normal day is ${s.median.dist ? `${s.median.dist}, ` : ''}${s.median.pct}%)` : ''}` : ''].filter(Boolean);
  return parts.length ? `<div class="ms-now">${parts.map(p => `<span>${p}</span>`).join('')}</div>` : '';
};
/** Why some levels carry no chance, once per reason: named by price, or for the whole market when no level has one. */
export function noChanceNotes(s) {
  const by = new Map(), open = s.rows.filter(r => !r.traded && !r.kinds.includes('old')); for (const r of open) if (r.why) by.set(r.why, [...(by.get(r.why) ?? []), r]);
  return [...by].map(([why, rs]) => (rs.length === open.length ? `No chances for this market today: ${why}.` : `No chance is given at ${rs.map(r => px(r.price)).join(' or ')}: ${why}.`));
}
/** While the markets are shut the sheet is for the next session: how far it usually goes and what is due in it, before the last day's levels. nx = js/core/nextSession.js. */
export function nextHtml(s, nx) {
  if (!nx) return ''; const mx = nx.p75 || 1, L = nx.last, bar = (k, v, w) => (fin(v) ? `<div class="ms-sz"><span>${k}<small>${w}</small></span><i><b class="fc" style="width:${(v / mx * 100).toFixed(1)}%"></b></i><span class="mono">${fin(L) ? distText(s.market, L * v / 100) : ''}<small>${v.toFixed(2)}%</small></span></div>` : '');
  return `<div class="ms-b ms-next" data-ms="next"><span class="lbl">Next session: ${E(nextDayText(nx.day))}</span>${fin(nx.p50) ? `${bar('A normal day', nx.p50, 'high to low')}${bar('A big day', nx.p75, 'three days in four stay inside this')}` : `<p class="muted">Its forecast is made before that session opens. This waits for it.</p>`}${nx.events.map(e => `<div class="ms-ev"><b class="mono">${hm(e.ms)}</b><span><b class="${e.high ? 'gold' : ''}">${E(e.ccy)} ${E(e.name)}</b> <span class="muted">${e.high ? 'high' : 'medium'} impact${e.sure ? '' : ' · expected date, not confirmed'}${e.estimate != null && e.estimate !== '' ? ` · expected ${E(e.estimate)}` : ''}${e.prev != null && e.prev !== '' ? ` · last ${E(e.prev)}` : ''}</span></span></div>`).join('') || `<p class="muted">Nothing of medium or high impact is listed for ${E(ccysOf(s.market).join(' or '))} that day.</p>`}${fin(nx.p50) ? '<p class="muted">How far, never which way. The chance of each level starts once that session opens.</p>' : ''}</div>`;
}
/** One market's sheet. */
export function sheetHtml(s, { foot = '', next = null } = {}) {
  if (!s) return ''; const nx = ['shut', 'over', 'noprice', 'old'].includes(s.clock.state) ? next : null;
  const ql = s.lines?.source === 'qlike', cap = t => String(t ?? '').replace(/^./, c => c.toUpperCase()), fc = s.sizes?.forecast;
  // 2026-12-30 (owner): the lines are the QLIKE lines; a chance is the reach model's for that exact price, and the size of day it uses is said, never passed off as the lines'
  const shut = s.clock.state === 'shut', flags = (s.flags ?? []).map(String).filter(t => !shut || !/^Bank holiday today/.test(t));
  const tech = [ql ? `Forecast lines: the QLIKE lines for ${dayText(s.lines.date)}, hung on the 00:00 London open and held all day.` : '',
    ql && s.rows.some(r => fin(r.p)) ? `Each chance is the reach model's for that exact price. It sizes the day from the chosen forecast${fc?.pct ? ` (one standard deviation of ${fc.pct.toFixed(2)}%)` : ''}, which is how it was tested, not from the QLIKE lines: read it as how far, loosely.` : '', ...noChanceNotes(s), flags.some(t => /bigger-than-usual one/.test(t)) ? `After a big day: over 7,467 tested cases about 2% was left over once the chosen forecast had allowed for it, not clear of zero.${ql ? ' The QLIKE lines were not part of that test.' : ''}` : ''].filter(Boolean);
  const notes = [nx && s.clock.state !== 'over' ? '' : s.clock.line, !ql && s.qlike?.why && s.qlike.covered === false ? `${cap(s.qlike.why)}: any forecast line below is the desk card's own (the ${s.lines.family}), not a QLIKE line.` : '',
    !s.lines.ok && shut ? (s.lines.date && s.lines.date !== s.date && s.rows.some(r => r.kinds.includes('old')) ? `No new forecast lines on a closed day. Any shown greyed are from ${dayText(s.lines.date)}.` : '') : !s.lines.ok ? `Today's forecast lines are not here yet: ${dated(s.lines.why)}. They come with the morning desk run (from 06:55 London on weekdays)${s.lines.date ? `; until then the last run's lines (${dayText(s.lines.date)}) are shown greyed and never count as a nearest level` : ''}.` : '', s.optionsWhy ? `Option levels: ${s.optionsWhy}.` : '', ...flags].filter(Boolean);
  return `<div class="ms-h"><b>Morning sheet</b><span class="chip">${E(nice(s.market))}</span><span class="muted">${nx ? `for ${nextDayText(nx.day)}` : dayText(s.date)}${s.priceAt ? ` · price ${(d => (d === s.date ? '' : `${dayText(d)}, `))(new Date(s.priceAt).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }))}${hm(s.priceAt)} London` : ''}</span>${s.rows.some(r => fin(r.p)) ? (s.gap ? `<span class="chip gold" title="${E(s.gap.words)}">chances: read loosely, two models disagree</span>` : `<span class="chip" title="${E(s.chance.plain)}">chances: how far only, not which way</span>`) : ''}</div>
${usedLine(s)}${notes.length ? `<div class="ms-notes">${notes.map(t => `<p>${E(t)}</p>`).join('')}</div>` : ''}
${nextHtml(s, nx)}<div class="ms-g"><div class="ms-left">${ladderHtml(s, nx)}</div><div class="ms-right">${nx ? '' : eventsHtml(s)}<details class="tdy-n" data-keep="sheet"><summary>About these lines, the size of the day and what has led it</summary>${tech.map(t => `<p class="muted">${E(t)}</p>`).join('')}${sizesHtml(s)}${readHtml(s)}<div class="ms-b" data-ms="words"><span class="lbl">In words</span>${s.says.map(t => `<p>${E(plainLines(t))}</p>`).join('') || '<p class="muted">Nothing to say until there is a price.</p>'}</div><p class="ms-foot muted">${E(foot)} <span>Left strip: Asia, London, then today's range so far, in true price distance. u = a usual day's reach from its open.</span></p></details></div></div>`;
}

/** One line of the board. */
export function boardRow(s) {
  const n = s.market, side = (r, w) => (r ? `<span class="ms-bl" title="${E(r.labels.join(' · '))}"><i>${w > 0 ? '▲' : '▼'}</i><b class="mono">${px(r.price)}</b><small>${E(sayLevel(plainLines(r.labels[0])))}${r.labels.length > 1 ? ` +${r.labels.length - 1}` : ''}</small><em class="${r.traded ? 'done' : 'mono'}"${!r.traded && fin(r.p) && s.gap ? ` title="${E(s.gap.words)}"` : ''}>${r.traded ? 'traded' : fin(r.p) ? `${s.gap ? '~' : ''}${pcText(r.p)}` : ''}</em></span>` : `<span class="ms-bl"><i>${w > 0 ? '▲' : '▼'}</i><small>none on the list</small></span>`);
  const nx = s.events.next, z0 = s.sizes, z = z0.clock ? { basis: z0.basis, words: z0.clock.words, forecast: z0.clock.forecast ?? null, implied: z0.clock.options ?? null, ratio: z0.clock.ratio, wider: Math.abs(z0.clock.ratio - 1) <= 0.02 ? 'same' : z0.clock.ratio > 1 ? 'options' : 'forecast' } : z0, mx = Math.max(z.forecast?.pct ?? 0, z.implied?.pct ?? 0) || 1, today = nx && dayText(nx.ms) === dayText(s.date), used = fin(s.used) ? s.used : null;
  return `<button type="button" class="ms-br" data-ms-open="${E(n)}" aria-label="${E(`Open the morning sheet for ${nice(n)}`)}">
<span class="ms-bn"><b>${E(nice(n))}</b><span class="mono">${fin(s.price) ? px(s.price) : 'no price'}</span></span>
<span class="ms-bu" title="Share of the forecast median day already used"><i><b class="${used >= 1 ? 'full' : ''}" style="width:${Math.min(100, (used ?? 0) * 50).toFixed(0)}%"></b><u></u></i><em class="mono">${used == null ? '–' : `${Math.round(used * 100)}% used`}</em></span>
<span class="ms-bv">${side(s.near?.above, 1)}${side(s.near?.below, -1)}</span>
<span class="ms-be">${nx ? `<b class="${nx.impact === 'high' ? 'gold' : ''}">${E(nx.ccy)} ${E(nx.name)}</b><small class="mono">${today ? hm(nx.ms) : whenText(nx.ms)}${nx.sure === false ? ' (expected)' : ''}</small>` : '<small>no release in 7 days</small>'}</span>
<span class="ms-bz" title="${E(`${z.words}${z.note ? ` ${z.note}` : ''}${z.forecast && z.implied ? ` Both as ${z.basis}.` : ''}`)}">${z.forecast ? `<i><b class="fc" style="width:${((z.forecast.pct / mx) * 100).toFixed(0)}%"></b></i>` : ''}${z.implied ? `<i><b class="op" style="width:${((z.implied.pct / mx) * 100).toFixed(0)}%"></b></i>` : ''}<small>${z.implied && z.forecast ? (z.wider === 'same' ? 'about the same' : `options ${Math.round(Math.abs(z.ratio - 1) * 100)}% ${z.wider === 'options' ? 'bigger' : 'smaller'}`) : z.implied ? 'no forecast' : z0.clock?.next ? 'next session' : 'no option vol'}</small></span>
<span class="ms-bc">${callHtml(s.call)}</span></button>`;
}
export function boardHtml(a, { starred = false } = {}) {
  const xs = (a?.order ?? []).map(n => a.sheets[n]).filter(Boolean); if (!xs.length) return '';
  const lines = [...new Set(xs.map(s => s.clock.line).filter(Boolean))].slice(0, 2), why = xs.find(s => !s.lines.ok && s.clock.state !== 'shut')?.lines.why;
  return `<div class="ms-h"><b>Morning sheet</b><span class="muted">${starred ? 'your starred markets' : 'the desk\'s main markets; star markets on the Pair page to choose your own'} · tap a row for its sheet</span></div>${lines.map(t => `<p class="ms-n">${E(t)}</p>`).join('')}${why ? `<p class="ms-n">Today's forecast lines are not here yet: ${E(dated(why))}.</p>` : ''}
<div class="ms-bh lbl"><span>Market</span><span>Day used</span><span>Nearest levels${xs.some(s => fin(s.near?.above?.p) || fin(s.near?.below?.p)) ? ', chance by 22:00' : ''}</span><span>Next release</span><span>Forecast (gold), options (violet)</span><span>Call</span></div>${xs.map(boardRow).join('')}<p class="ms-foot muted">${E(a.foot)}</p>`;
}

// ── the page ──
if (typeof document !== 'undefined' && !globalThis.__morningSheet) {
  globalThis.__morningSheet = true;
  const KEEP = 5 * 60_000, S = { one: {}, board: null, foot: '' }, busy = new Set(), live = () => globalThis.liveLayer?.payload?.() ?? null, on = id => globalThis.deskSurfaceOn?.(id) !== false, vis = e => e && e.offsetParent !== null;
  const get = async q => { const r = await fetch(`/api/core/morning-sheet?${q}`, { cache: 'no-store' }); return r.ok ? r.json() : null; };
  const put = (e, t) => { if (e.msHtml === t && e.firstChild) return; const op = [...e.querySelectorAll('details')].map(d => d.open); e.innerHTML = t; e.msHtml = t; e.querySelectorAll('details').forEach((d, i) => { if (op[i]) d.open = true; }); };
  const favs = () => { try { return getFavourites().list(); } catch { return []; } };
  const boardList = () => { const f = favs(); return f.length ? f.slice(0, 24) : BOARD_DEFAULT; };
  const fresh = (x, now) => x && now - x.at < (x.body.late?.length ? 20_000 : KEEP);
  const load = async (key, q, save, redraw) => { if (busy.has(key)) return; busy.add(key); try { const j = await get(q); save(j?.ok ? { at: Date.now(), body: j } : null, !j?.ok); } catch { save(null, true); } finally { busy.delete(key); } redraw(); };
  // a sheet the route answered with the desk card's lines takes today's QLIKE lines from the page's one copy (js/terminal/qlikeDay.js): one set of lines on every panel
  const again = (s, board) => { const L = live(), m = L?.markets?.[s.market] ?? null, q = s.lines?.source === 'qlike' ? null : globalThis.deskQlike?.levelsOf?.(s.market) ?? null; return { ...withLive(s, { m, liveDate: L?.date ?? null, optionRows: optionLevels(s.market), board, levels: q?.ok ? q.levels : null }), ...(q ? { qlike: { ok: q.ok, covered: q.covered, why: q.why } } : {}) }; };
  const FAIL = 'The morning sheet did not load. It tries again with the next live read.';
  function drawSheet() {
    const box = document.querySelector('[data-ms-sheet]'), n = box?.dataset.msSheet; if (!box || !on('panel.pair.sheet') || !vis(box)) return;
    const x = S.one[n], now = Date.now();
    if (!fresh(x, now)) load(`one|${n}`, `market=${encodeURIComponent(n)}`, (r, bad) => { if (r) { S.one[n] = r; S.foot = r.body.foot; } else if (bad && !S.one[n]) S.one[n] = { at: now - KEEP + 50_000, body: { late: [], sheets: {} } }; }, drawSheetNow);
    drawSheetNow();
  }
  function drawSheetNow() {
    const box = document.querySelector('[data-ms-sheet]'), n = box?.dataset.msSheet, x = box && S.one[n], now = Date.now(); if (!x) return;
    const s = x.body.sheets?.[n]; put(box, s ? dayWords(sheetHtml(again(s, false), { foot: x.body.foot, next: nextSession(n, { board: globalThis.deskQlike?.board?.() ?? null, live: live(), rows: globalThis.deskCalendar?.() ?? [], now }) }), live()) : `<div class="ms-h"><b>Morning sheet</b></div><p class="muted">${FAIL}</p>`);
    box.classList.add('ready');
  }
  function drawBoard() {
    const box = document.querySelector('[data-ms-board]'); if (!box || !on('panel.ov.morningboard') || !vis(box)) return;
    const list = boardList(), key = list.join(','), x = S.board?.key === key ? S.board : null;
    if (!fresh(x, Date.now())) load(`board|${key}`, `markets=${encodeURIComponent(key)}`, (r, bad) => { if (r) S.board = { ...r, key }; else if (bad && !x) S.board = { key, at: Date.now() - KEEP + 50_000, body: { late: [], sheets: {}, order: [] } }; }, drawBoardNow);
    drawBoardNow();
  }
  function drawBoardNow() {
    const box = document.querySelector('[data-ms-board]'), x = S.board; if (!box || !x) return;
    const a = { ...x.body, sheets: Object.fromEntries(Object.entries(x.body.sheets).map(([n, s]) => [n, again(s, true)])) };
    put(box, boardHtml(a, { starred: favs().length > 0 }) || `<div class="ms-h"><b>Morning sheet</b></div><p class="muted">${FAIL}</p>`); box.classList.add('ready');
  }
  const draw = () => { if (document.hidden) return; try { drawSheet(); drawBoard(); } catch (e) { console.warn('morning sheet', e); } };
  // another tab asks for one market's sheet: what is held now, and a 'sheetheld' event when a fresh one lands
  const want = n => { if (!fresh(S.one[n], Date.now())) load(`one|${n}`, `market=${encodeURIComponent(n)}`, (r, bad) => { if (r) { S.one[n] = r; S.foot = r.body.foot; } else if (bad && !S.one[n]) S.one[n] = { at: Date.now() - KEEP + 50_000, body: { late: [], sheets: {} } }; }, () => dispatchEvent(new Event('sheetheld'))); return S.one[n]?.body?.sheets?.[n] ?? null; };
  globalThis.morningSheet = { draw, want, board: () => S.board?.body ?? null, sheet: n => S.one[n]?.body?.sheets?.[n] ?? null };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-ms-open]'); if (!b) return;
    const n = b.dataset.msOpen; globalThis.openPairPage?.(n);
    // the page opens at its top and grows as its cards arrive, so the sheet is brought into view again until it settles or the reader moves the page
    const t0 = Date.now(), ev = ['wheel', 'touchstart', 'keydown', 'pointerdown'], stop = () => { clearInterval(k); ev.forEach(x => removeEventListener(x, stop)); };
    const k = setInterval(() => { const t = document.querySelector(`[data-ms-sheet="${n}"]`); if (t?.classList.contains('ready')) t.scrollIntoView({ block: 'start' }); if (Date.now() - t0 > 4000) stop(); }, 250);
    ev.forEach(x => addEventListener(x, stop, { passive: true }));
  });
  addEventListener('marketlive', draw); addEventListener('qlikeday', draw);
  // a tab switch or a page redraw leaves a fresh, empty host: it is filled from what is held, and asked for only when that is old
  let t = null; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = null; const a = document.querySelector('[data-ms-sheet]:not(.ready)'), b = document.querySelector('[data-ms-board]:not(.ready)'); if (vis(a) || vis(b)) draw(); }, 120); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-selected'] });
  addEventListener('storage', draw);
}
