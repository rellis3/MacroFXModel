/**
 * Desk Terminal: the Correlations & hedges tab (owner, 2026-11-06: "rework the hedge and the correlation work in
 * correlations.html, show it visually, automated so the data is just there, modernised to terminal level").
 *
 * Sub-views: Matrix (heatmap, 20/60/120-day, what changed most against the 120-day), Rolling (two markets, three
 * windows, regime shading), Factors (rolling betas to DXY / rates proxy / risk / oil and the dominant one), Hedges
 * (js/terminal/hedgeView.js: ranked hedges for any market or book card, the book's biggest exposure, the hedge-signal
 * summary) and Regimes (correlation conditional on a regime).
 *
 * Data: /api/corr-terminal, the daily-close panel the 6-hourly correlation build writes (server.js
 * buildCorrHistoryJS, worker thread). The page never builds anything; it shows when the data was built. The maths is
 * js/terminal/corrMath.js; the Evidence Book chips js/terminal/corrEvidence.js. The card-level correlation web
 * (today's cards as held) stays on Analytics.
 *
 * render(root, { getJson, book }) — book() returns the page's D (D.run, D.cards). Everything shown is escaped.
 */
import * as M from './corrMath.js';
import { chipsFor } from './corrEvidence.js';
import * as HV from './hedgeView.js';
import { ownerLink, ownerOnly } from './links.js';
import { memFold } from './memFold.js';
import { dayWords } from './shutDay.js';
import { together, togetherLine, changedLine, linksPicture, LINKS_CSS } from './togetherCore.js';

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = v => v != null && Number.isFinite(v);
export const sg = (v, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}` : '–');
const LONDON = 'Europe/London';
/** The first two are the page; the rest wait under More views (panel review, 1 Jan 2027). */
export const MAIN = new Set(['matrix', 'hedges']);
export const VIEWS = [['matrix', 'Matrix'], ['rolling', 'Rolling'], ['factors', 'Factors'], ['hedges', 'Hedges'], ['regimes', 'Regimes']];
export const FCOL = { DXY: 'var(--blue)', RATES: 'var(--pur2)', RISK: 'var(--teal)', OIL: '#e0a458' };

/** Correlation colour: purple for positive, gold for negative (green / red stay for direction only). */
export function corrColor(r, alpha = 1) {
  if (!fin(r)) return alpha < 1 ? 'transparent' : 'var(--bg2)';
  const a = Math.min(1, Math.abs(r)), tok = r >= 0 ? '--purrgb' : '--goldrgb';   // theme tokens, so a theme recolours the matrix
  return alpha < 1 ? `rgba(var(${tok}),${(alpha * Math.min(1, Math.abs(r) * 1.4)).toFixed(2)})` : `color-mix(in srgb,rgb(var(${tok})) ${Math.round(100 * (0.15 + 0.85 * a))}%,var(--bg2))`;
}
export const pills = (name, opts, cur) => `<div class="tt-pills" role="group" data-pills="${esc(name)}">${opts.map(([v, l]) => `<button type="button" data-${esc(name)}="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(l)}</button>`).join('')}</div>`;
const winPills = cur => pills('win', M.WINDOWS.map(w => [w, `${w}d`]), cur);
const name = id => esc(M.labelOf(id));

/** "as of" line: built time in London, the refresh cadence, the last daily close, and a stale/building chip. */
export function asOfHtml(r) {
  const p = r?.panel; if (!p) return '';
  const t = new Date(p.generated), when = Number.isFinite(t.getTime()) ? t.toLocaleString('en-GB', { timeZone: LONDON, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–';
  return `<span class="muted">as of <b class="mono">${esc(when)}</b> London · refreshed every ${esc(r.refreshEveryH ?? 6)} h · finished daily closes (17:00 New York) to <b class="mono">${esc(p.to)}</b>${p.partDay ? ` (${esc(p.partDay)} is not in the figures until it closes)` : ''} · ${esc(p.syms?.length ?? 0)} markets, ${esc(p.dates?.length ?? 0)} days</span>${r.stale ? ' <span class="chip gold" title="older than two refresh cycles: the scheduled build may be failing">stale</span>' : ''}${r.building ? ' <span class="chip pur">rebuilding</span>' : ''}`;
}

// ═════════════════════ MATRIX ═════════════════════
/** The heatmap as an SVG string. `marks` maps "a|b" to a change label (strengthening / weakening / flipped). */
export function heatmapSvg(mx, { marks = {}, cell = 34 } = {}) {
  const n = mx.ids.length, lab = 78, W = lab + n * cell + 34, H = lab + n * cell + 4;
  const sym = { strengthening: '▲', weakening: '▼', flipped: '⇄' };
  let s = `<svg class="ct-heat" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="correlation matrix, ${esc(mx.w)}-day">`;
  mx.ids.forEach((id, i) => {
    s += `<text x="${lab - 6}" y="${lab + i * cell + cell / 2 + 4}" text-anchor="end" class="ct-ax">${name(id)}</text>`;
    s += `<text transform="translate(${lab + i * cell + cell / 2 + 4},${lab - 6}) rotate(-55)" class="ct-ax">${name(id)}</text>`;
  });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const r = mx.m[i][j], x = lab + j * cell, y = lab + i * cell, mk = i !== j ? marks[`${mx.ids[i]}|${mx.ids[j]}`] ?? marks[`${mx.ids[j]}|${mx.ids[i]}`] : null;
    const tl = i === j ? M.labelOf(mx.ids[i]) : `${M.labelOf(mx.ids[i])} vs ${M.labelOf(mx.ids[j])}: ${sg(r)} over ${mx.w} days${mk ? ` · ${mk} vs the 120-day` : ''}`;
    s += `<g class="ct-cell${i !== j ? ' ct-click' : ''}" ${i !== j ? `data-a="${esc(mx.ids[i])}" data-b="${esc(mx.ids[j])}" tabindex="0" role="button" aria-label="${esc(tl)}"` : ''}><rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="${i === j ? 'var(--bg3)' : corrColor(r)}"${mk ? ' stroke="var(--tx)" stroke-width="1.6" stroke-dasharray="3 2"' : ''}><title>${esc(tl)}</title></rect>`;
    if (i !== j && fin(r)) s += `<text x="${x + cell / 2}" y="${y + cell / 2 + 4}" text-anchor="middle" class="ct-v"${cell >= 40 ? ` style="font-size:${Math.min(14, Math.round(cell * 0.29))}px"` : ''} fill="${Math.abs(r) > 0.55 ? 'var(--bg)' : 'var(--tx)'}">${mk ? sym[mk] ?? '' : ''}${Math.round(r * 100)}</text>`;
    s += '</g>';
  }
  return s + '</svg>';
}
/** A -1..1 track with the 120-day value (hollow) and the current one (filled). */
export function shiftBar(now, base, w = 120) {
  const X = v => ((v + 1) / 2) * w;
  return `<svg viewBox="0 0 ${w} 14" width="${w}" height="14" aria-hidden="true"><rect x="0" y="6" width="${w}" height="2" rx="1" fill="var(--line)"/><line x1="${w / 2}" x2="${w / 2}" y1="2" y2="12" stroke="var(--line2)"/><line x1="${X(base)}" x2="${X(now)}" y1="7" y2="7" stroke="var(--tx2)" stroke-width="1.5"/><circle cx="${X(base)}" cy="7" r="3.5" fill="none" stroke="var(--tx2)"/><circle cx="${X(now)}" cy="7" r="4" fill="${corrColor(now)}" stroke="var(--tx)" stroke-width=".8"/></svg>`;
}
const LCLS = { strengthening: 'pur', weakening: '', flipped: 'gold', steady: '' };
/** The word on the pill. A pair that changed sign with one side under 0.2 is neither a flip nor "weakening": it crossed zero (site review 2026-12-29: "-0.15 -> +0.07 WEAKENING"). */
export const changeWord = c => (c.label !== 'steady' && c.label !== 'flipped' && fin(c.now) && fin(c.base) && Math.sign(c.now) !== Math.sign(c.base) ? 'crossed zero' : c.label);
export function changesHtml(list, w, noise = null) {
  if (!list.length) return '<p class="muted">Not enough history for the comparison.</p>';
  return `<div class="ct-chg">${list.map(c => `<div class="ct-chgrow ct-click" data-a="${esc(c.a)}" data-b="${esc(c.b)}" tabindex="0"><b class="mono">${name(c.a)} · ${name(c.b)}</b><span class="mono ct-nw">${sg(c.base)} → <b>${sg(c.now)}</b></span>${shiftBar(c.now, c.base)}<span class="chip ${LCLS[c.label] ?? ''}">${esc(changeWord(c))}</span></div>`).join('')}</div><p class="tt-note">${esc(w)}-day against 120-day correlation. Flipped = the sign changed with both at least 0.2; crossed zero = the sign changed but one side is under 0.2; otherwise strengthening / weakening = it moved by more than luck usually gives and is now larger / smaller in size; steady = inside that.${noise ? ` <b>${noise.moved} of ${noise.pairs} pairs</b> moved further than 95% of random shuffles of the same 120 days; about ${Math.round(noise.chance.mean)} would by luck alone (up to ${Math.round(noise.chance.p95)} in one shuffle of 20).` : ''} Hollow dot = 120-day, filled = ${esc(w)}-day.</p>`;
}
/** Pairs at an extreme against their own year (corrMath.extremes): the 60-day outside its 1-year p10-p90 band. */
export function extremesHtml(list, w = 60, count = null) {
  if (!list.length) return `<p class="muted">No pair's ${esc(w)}-day correlation is outside its own 1-year p10–p90 band.</p>`;
  return `<div class="ct-chg">${list.map(c => `<div class="ct-chgrow ct-click" data-a="${esc(c.a)}" data-b="${esc(c.b)}" tabindex="0"><b class="mono">${name(c.a)} · ${name(c.b)}</b><span class="mono"><b>${sg(c.now)}</b></span><span class="mono muted">1y p10–p90 ${sg(c.p10)} to ${sg(c.p90)}</span><span class="chip ${c.side === 'below' ? 'gold' : 'pur'}">${c.side === 'below' ? 'below its p10' : 'above its p90'}</span></div>`).join('')}</div><p class="tt-note">The ${esc(w)}-day correlation now against where its own ${esc(w)}-day correlation sat over the last year (every 5 days). ${count ? `<b>${count.out} of ${count.pairs} pairs</b> are outside their band now, the ${list.length} furthest out shown; about ${Math.round(count.pairs / 5)} would be on an ordinary day, because the band leaves out about a fifth of days by design.` : 'The band leaves out about a fifth of days by design, so on any day roughly one pair in five sits outside it.'} Not a forecast that it reverts.</p>`;
}

// ═════════════════════ ROLLING (d3) ═════════════════════
const RCOL = { 20: 'var(--flat)', 60: 'var(--pur2)', 120: 'var(--gold)' };
const SHADE = { HIGH: 'rgba(var(--dnrgb),.10)', LOW: 'rgba(var(--tealrgb),.07)', BULL: 'rgba(var(--uprgb),.08)', BEAR: 'rgba(var(--dnrgb),.09)' };
export function rollingSvg(S, a, b, { from = 0, width = 900, regimes = null } = {}) {
  const d3 = globalThis.d3; if (!d3) return '<p class="muted">The chart library did not load.</p>';
  const H = width < 520 ? 230 : 300, m = { l: 34, r: 12, t: 12, b: 24 };
  const lines = M.WINDOWS.map(w => ({ w, pts: M.rolling(S, a, b, w, { from }).filter(p => fin(p.v)) }));
  const x = d3.scaleLinear().domain([from, S.n - 1]).range([m.l, width - m.r]), y = d3.scaleLinear().domain([-1, 1]).range([H - m.b, m.t]);
  const line = d3.line().x(p => x(p.i)).y(p => y(p.v)).defined(p => fin(p.v));
  // many short runs behind the lines read as a barcode: past 40 they become a strip along the bottom, in the same colours
  const runs = regimes ? M.regimeRuns(regimes, from).filter(r => SHADE[r.label]) : [], strip = runs.length > 40, sh = strip ? 12 : H - m.t - m.b;
  const shade = runs.length ? runs.map(r => `<rect x="${x(r.from - 0.5)}" y="${H - m.b - sh}" width="${Math.max(1, x(r.to + 0.5) - x(r.from - 0.5))}" height="${sh}" fill="${strip ? SHADE[r.label].replace(/,\.\d+\)/, ',.55)') : SHADE[r.label]}"><title>${esc(r.label)} ${esc(S.dates[r.from])} to ${esc(S.dates[r.to])}</title></rect>`).join('') : '';
  const nt = width < 520 ? 4 : 8, span = S.n - 1 - from, ticks = []; for (let k = 0; k <= nt; k++) { const i = Math.round(from + span * k / nt); if (!ticks.length || String(S.dates[i]).slice(0, 7) !== String(S.dates[ticks.at(-1)]).slice(0, 7)) ticks.push(i); }
  return `<svg class="ct-roll" viewBox="0 0 ${width} ${H}" width="100%" role="img" aria-label="${esc(M.labelOf(a))} against ${esc(M.labelOf(b))}: rolling correlation">${shade}
${[-1, -0.5, 0, 0.5, 1].map(v => `<line x1="${m.l}" x2="${width - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? 'var(--line2)' : 'var(--line)'}"/><text x="${m.l - 6}" y="${y(v) + 3}" text-anchor="end" class="ct-ax">${v}</text>`).join('')}
${ticks.map(i => `<text x="${x(i)}" y="${H - 6}" text-anchor="${x(i) > width - m.r - 22 ? 'end' : 'middle'}" class="ct-ax">${esc(String(S.dates[i] ?? '').slice(0, 7))}</text>`).join('')}
${lines.map(L => `<path d="${line(L.pts) ?? ''}" fill="none" stroke="${RCOL[L.w]}" stroke-width="${L.w === 120 ? 2.2 : L.w === 60 ? 1.7 : 1.1}" opacity="${L.w === 20 ? 0.85 : 1}"/>`).join('')}
${lines.map(L => { const p = L.pts.at(-1); return p ? `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="3.5" fill="${RCOL[L.w]}"/>` : ''; }).join('')}
${lines.map((L, k) => `<g transform="translate(${m.l + 8 + k * 78},${m.t + 10})"><line x1="0" x2="16" y1="0" y2="0" stroke="${RCOL[L.w]}" stroke-width="2.4"/><text x="21" y="3.5" class="ct-ax">${L.w}-day</text></g>`).join('')}
</svg>`;
}

// ═════════════════════ FACTORS ═════════════════════
export function spark(pts, { w = 110, h = 22, col = 'var(--pur2)' } = {}) {
  const v = pts.filter(p => fin(p.v)); if (v.length < 3) return `<svg width="${w}" height="${h}"></svg>`;
  const lo = Math.min(0, ...v.map(p => p.v)), hi = Math.max(0, ...v.map(p => p.v)), X = k => (k / (v.length - 1)) * w, Y = y => h - 2 - ((y - lo) / (hi - lo || 1)) * (h - 4);
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line2)"/><polyline points="${v.map((p, k) => `${X(k).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="1.3"/></svg>`;
}
export function factorTile(S, row, w, from, others = []) {
  const F = M.factorsOf(S), dom = row.dom ? F.find(f => f.k === row.dom) : null, self = F.find(f => row.f[f.k]?.self);
  const best = dom && fin(row.f[dom.k]?.r) ? row.f[dom.k].r ** 2 : 0;
  const bar = F.map(f => (row.shares[f.k] ? `<i style="flex:${(row.shares[f.k] * 100).toFixed(1)};background:${FCOL[f.k]}" title="${esc(f.label)} ${Math.round(row.shares[f.k] * 100)}% of the explained variance"></i>` : '')).join('');
  return `<div class="ct-ftile"><div class="ch" style="margin-bottom:6px"><b class="mono">${name(row.id)}</b><span class="r">${self ? `<span class="chip" style="color:${FCOL[self.k]};border-color:${FCOL[self.k]}66" title="this market is the factor; the bar splits the other factors">is the ${esc(self.k.toLowerCase())} factor${dom ? ` · of the rest, ${esc(dom.label)}` : ''}</span>` : dom ? `<span class="chip" style="color:${FCOL[dom.k]};border-color:${FCOL[dom.k]}66">${esc(dom.label)}</span>` : '<span class="muted">no data</span>'}</span></div>
<div class="gauge ct-share" title="the filled length is what the strongest factor explains of this market's daily moves (its r squared); the colours split it between the factors"><span style="display:flex;height:100%;width:${Math.max(2, Math.round(best * 100))}%">${bar}</span></div><div class="muted" style="font-size:11px;margin:2px 0 4px">${dom ? `${esc(dom.label)} explains ${Math.round(best * 100)}% of its daily moves${best < 0.15 ? ': little' : ''}` : ''}${others.length ? `<br><span style="color:var(--gold)">changes with the window: ${others.map(o => `${esc(o.label)} at ${esc(o.w)} days`).join(', ')}</span>` : ''}</div>
${F.map(f => { const b = row.f[f.k] ?? {}; return `<div class="ct-frow"><span style="color:${FCOL[f.k]}">${esc(f.k)}</span><span class="mono">${b.self ? 'self' : b.beta == null ? sg(null) : `${sg(M.shownBeta(f, b.beta))}<span class="muted" title="% move in this market ${esc(f.per ?? 'per 1% move in the factor')}">%</span>`}</span><span class="mono muted">${b.self ? '' : `r ${sg(b.r)}`}</span>${b.self ? '<span></span>' : spark(M.betaSeries(S, row.id, f, w, { from, step: 5 }), { col: FCOL[f.k] })}</div>`; }).join('')}</div>`;
}

// ═════════════════════ REGIMES ═════════════════════
/** The regime labels as a reader says them (the ids stay as stored). */
export const REG_WORD = { LOW: 'quiet', MID: 'middling', HIGH: 'busy', BULL: 'rising', RANGE: 'no trend', BEAR: 'falling' };
export function regimeTableHtml(rows, def, counts, { now = null, today = null } = {}) {
  const L = def.labels;
  return `<div class="scroll ct-scroll"><table class="ct-rt"><thead><tr><th>Pair</th>${L.map(l => `<th class="n"${l === now ? ' style="color:var(--pur2)"' : ''}>${esc(REG_WORD[l] ?? l)}${l === now ? ' · now' : ''}<br><span class="muted" style="font-weight:400">${esc(counts[l] ?? 0)} days</span></th>`).join('')}${today ? '<th class="n">Last 60 days</th>' : ''}<th class="n">Spread</th></tr></thead><tbody>${rows.map(r => `<tr class="ct-click" data-a="${esc(r.a)}" data-b="${esc(r.b)}" tabindex="0"><td class="mono">${name(r.a)} · ${name(r.b)}</td>${L.map(l => { const c = r.c[l]; return `<td class="n" style="background:${corrColor(c.r, 0.45)}" title="${esc(`${c.n} days`)}">${sg(c.r)}</td>`; }).join('')}${today ? `<td class="n">${sg(today(r.a, r.b))}</td>` : ''}<td class="n"><b>${fin(r.spread) ? r.spread.toFixed(2) : '–'}</b></td></tr>`).join('')}</tbody></table></div>`;
}

/**
 * What is different, in one line: how many key-market pairs changed by more than luck, and the market most of them share. all: M.changes over every pair with
 * the noise band; w: the short window. A count and the largest figures, never a reading of why.
 */
export function leadText(all, w = 60, { chance = null, at20 = null } = {}) {
  const moved = (all ?? []).filter(c => c.label !== 'steady'); if (!all?.length) return '';
  if (!moved.length) return `<b>Nothing has changed by more than luck:</b> none of the ${all.length} key-market pairs' ${esc(w)}-day correlation stands outside its usual wobble against the 120-day.`;
  const by = {}; for (const c of moved) for (const id of [c.a, c.b]) (by[id] ??= []).push(c);
  const [hub, hs] = Object.entries(by).sort((x, y) => y[1].length - x[1].length)[0], short = c => { const v = w !== 20 && at20 ? at20(c.a, c.b) : null; return Number.isFinite(v) ? `; the last 20 days alone ${sg(v)}` : ''; }, one = (c, id) => `${name(c.a === id ? c.b : c.a)} (${sg(c.base)} to ${sg(c.now)}${short(c)})`;
  const top = moved[0], lead = hs.length > 1 ? `${hs.length} of them involve <b>${name(hub)}</b>: ${hs.slice(0, 3).map(c => one(c, hub)).join(', ')}${hs.length > 3 ? ' and more' : ''}` : `the largest is <b>${name(top.a)} with ${name(top.b)}</b> (${sg(top.base)} to ${sg(top.now)}${short(top)})`;
  const luck = Number.isFinite(chance) ? Math.round(chance) : null;
  return `<b>What has changed:</b> ${moved.length} of ${all.length} key-market pairs stand outside their own usual wobble, ${esc(w)}-day against 120-day${luck != null ? `, where about ${luck} would by luck alone${moved.length <= luck * 1.5 ? ', so the count itself is ordinary' : ''}` : ''}; ${lead}.`;
}

// ═════════════════════ THE TAB ═════════════════════
const ST = { view: 'matrix', win: 60, hwin: 60, set: 'key', a: 'EURUSD', b: 'GOLD', range: 250, shade: 'vol', fset: 'key', reg: 'vol', resp: null, S: null, loading: null };
try { const v = localStorage.getItem('deskTerminalCorrView'); if (VIEWS.some(([k]) => k === v)) ST.view = v; } catch { /* storage blocked */ }

export function idsFor(S, set) {
  if (set === 'ccy') return M.SETS.ccy.filter(id => M.has(S, id));
  if (set === 'all') return S.ids;
  return M.SETS.key.filter(id => M.has(S, id));
}
export const allIds = S => [...M.SETS.ccy, 'DXY', ...S.ids].filter((id, i, a) => a.indexOf(id) === i && M.has(S, id));

/** The one read of the panel, shared by the tab and the dollar panel on Currencies (js/terminal/dollarView.js); heldSeries = what it built, or null. */
export const heldSeries = () => ST.S;
export function load(getJson, force = false) {
  if (force) ST.loading = null;
  return (ST.loading ??= getJson('/api/corr-terminal').then(r => { ST.resp = r; if (r?.ok && r.panel) r.panel = M.finishedPanel(r.panel); ST.S = r?.ok && r.panel ? M.series(r.panel, { yields: r.yields }) : null; if (!ST.S) ST.loading = null; return r; }));
}

export async function render(root, { getJson, book = () => ({}) } = {}) {
  if (!root) return;
  if (ST.view === 'hedges' && globalThis.deskSurfaceOn?.('panel.corr.hedges') === false) ST.view = 'matrix';   // the hedge finder is a recommendation: not for the desk login
  if (!document.querySelector('link[data-corr-css]')) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('./corr-tab.css', import.meta.url).href}" data-corr-css>`);
  if (!document.getElementById('lk-css')) { const st = document.createElement('style'); st.id = 'lk-css'; st.textContent = LINKS_CSS; document.head.append(st); }
  if (!root.dataset.built) {
    root.dataset.built = '1';
    root.innerHTML = `<div class="card glow"><div class="tt-head"><span class="lbl">Correlations &amp; hedges</span><h2 style="flex-basis:100%">How markets are moving together, and what has offset what</h2></div>
<div id="ct-say"></div>
${memFold({ id: 'corr.changed', title: 'What has changed, in figures', cls: 'mf-lite', body: '<p class="tt-sum" id="ct-lead" style="margin:0 0 10px;min-height:22px"></p>' })}
<div class="ct-bar" style="margin-bottom:8px">${pills('view', VIEWS.filter(([k]) => MAIN.has(k) && (k !== 'hedges' || globalThis.deskSurfaceOn?.('panel.corr.hedges') !== false)), ST.view)}<details class="tdy-n ct-moreviews"${MAIN.has(ST.view) ? '' : ' open'}><summary>More views: one pair over time, what drives each market, quiet against busy days</summary>${pills('view', VIEWS.filter(([k]) => !MAIN.has(k)), ST.view)}</details></div>
${memFold({ id: 'corr.how', title: 'How to read this', cls: 'mf-lite', preview: '<span id="ct-asof"></span>', body: `<p class="tt-note" style="margin-top:0">Daily log-return correlations over trailing 20, 60 and 120 trading days. <b>Descriptive, not a signal:</b> what has moved together, not what will. Each view says at its foot what has been tested. The web of today's published calls is on ${globalThis.document?.querySelector?.('#tabs button[data-t="ana"]:not([hidden])') ? '<button type="button" class="ct-golink" data-tabgo="ana">Analytics</button>' : 'Analytics'}. ${ownerOnly(`The earlier, fuller version of this board is still there: ${ownerLink('correlations.html', 'open the full correlations page')}.`)}</p>` })}</div>
<div id="ct-body" style="margin-top:14px"><div class="tt-load">Loading the correlation panel…</div></div>
${globalThis.deskIsViewer?.() ? '' : '<details class="ct-admin"><summary>Admin</summary><p class="muted">The server rebuilds this every 6 hours from OANDA four-hour prices; the tab uses the last 780 daily closes, about three years. Force a rebuild only if the time above is stale.</p><button class="btn" data-rebuild>Rebuild now</button> <span class="muted" id="ct-rb"></span></details>'}`;
    root.addEventListener('click', e => onClick(e, root, getJson, book));
    root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.ct-click')) { e.preventDefault(); onClick(e, root, getJson, book); } });
    root.addEventListener('change', e => onChange(e, root, getJson, book));
    let lastW = window.innerWidth;
    window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) > 60 && !root.hidden && ST.view === 'rolling') { lastW = window.innerWidth; draw(root, getJson, book); } });
  }
  await load(getJson);
  draw(root, getJson, book);
}

function setView(root, v) {
  ST.view = v; try { localStorage.setItem('deskTerminalCorrView', v); } catch { /* storage blocked */ }
  root.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
}

function onClick(e, root, getJson, book) {
  const t = e.target.closest('button,[data-a]'); if (!t) return;
  const ds = t.dataset;
  if (ds.view) { setView(root, ds.view); return draw(root, getJson, book); }
  if (ds.tabgo) { document.querySelector(`#tabs button[data-t="${ds.tabgo}"]`)?.click(); return; }
  // the hedge views keep their own window: they used to open on whatever was last pressed on Factors
  if (ds.win) { if (ST.view === 'hedges') ST.hwin = +ds.win; else ST.win = +ds.win; return draw(root, getJson, book); }
  if (ds.set) { ST.set = ds.set; return draw(root, getJson, book); }
  if (ds.fset) { ST.fset = ds.fset; return draw(root, getJson, book); }
  if (ds.range) { ST.range = +ds.range; return draw(root, getJson, book); }
  if (ds.shade) { ST.shade = ds.shade; return draw(root, getJson, book); }
  if (ds.reg) { ST.reg = ds.reg; return draw(root, getJson, book); }
  if (ds.rebuild !== undefined) {
    const out = root.querySelector('#ct-rb'); t.disabled = true;
    fetch('/api/corr-history/rebuild', { method: 'POST' }).then(r => r.json()).then(j => { out.textContent = j.message ?? ''; }).catch(err => { out.textContent = err.message; }).finally(() => { t.disabled = false; });
    return;
  }
  if (ds.a && ds.b && !t.closest('.ct-hedges')) { ST.a = ds.a; ST.b = ds.b; setView(root, 'rolling'); draw(root, getJson, book); root.querySelector('#ct-body')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (t.closest('.ct-hedges')) HV.onClick(e, t, () => draw(root, getJson, book));
}
function onChange(e, root, getJson, book) {
  const s = e.target;
  if (s.id === 'ct-a') ST.a = s.value; else if (s.id === 'ct-b') ST.b = s.value;
  else if (s.closest('.ct-hedges')) return HV.onChange(e, () => draw(root, getJson, book));
  else return;
  draw(root, getJson, book);
}

function draw(root, getJson, book) {
  const body = root.querySelector('#ct-body'), r = ST.resp, S = ST.S;
  root.querySelector('#ct-asof').innerHTML = asOfHtml(r);
  if (!S) {
    body.innerHTML = `<div class="card"><p>${esc(r?.error ?? 'The correlation panel is not available.')}</p><p class="muted">${r?.building ? 'The scheduled build is running; this tab fills in when it finishes.' : 'It is built by the server on a 6-hour schedule (and a minute after a restart). Nothing to press here: it fills in on its own.'}</p></div>`;
    if (r && !r.ok) setTimeout(() => load(getJson, true).then(() => { if (!root.hidden) draw(root, getJson, book); }), 60_000);
    return;
  }
  // the answer first: what has changed, the same sentence Today prints (js/terminal/togetherCore.js) with the last session's exceptions, then each link at three lengths
  const say = () => { const el = root.querySelector('#ct-say'); if (!el) return; const i = globalThis.deskStoryInputs?.() ?? null, live = i?.live ?? globalThis.liveLayer?.payload?.() ?? null, t = together(r, Date.now(), i?.drivers?.data?.shocks ?? null);
    const line = t ? dayWords(esc(togetherLine(t, { gold: live?.markets?.GOLD?.chgPct, usd: i?.today?.USD, live, noLinks: true })), live) : '', h = t ? `<p class="ct-said"><b>${esc(changedLine(t))}</b></p><p class="ct-said">${line}</p>${linksPicture(t)}` : ''; if (el.ctHtml !== h) { el.ctHtml = h; el.innerHTML = h; } };
  say(); globalThis.deskStoryLoad?.()?.then?.(say).catch?.(() => {});
  const v = ST.view, leadEl = root.querySelector('#ct-lead');
  // the header follows the window pills of the view on screen (it was fixed at 60 days, so it named a link the last 20 days no longer show)
  if (leadEl) { const k = idsFor(S, 'key'), lw = v === 'hedges' ? ST.hwin : ST.win, w = lw === 120 ? 60 : lw, nz = M.changeNoise(S, k, { w, base: 120 }); leadEl.innerHTML = leadText(M.changes(S, k, { w, base: 120, top: Infinity, noise: nz }), w, { chance: nz.chance?.mean, at20: (a, b) => M.corrAt(S, a, b, 20) }); }
  if (v === 'matrix') {
    const ids = idsFor(S, ST.set), mx = M.matrix(S, ids, ST.win), cw = ST.win === 120 ? 20 : ST.win;
    // the dashed marks compare the shorter window with the 120-day, so the 120-day map itself carries none
    const nz = M.changeNoise(S, ids, { w: cw, base: 120 }), all = M.changes(S, ids, { w: cw, base: 120, top: Infinity, noise: nz }), moved = all.filter(c => c.label !== 'steady'), ch = moved.slice(0, 10);
    const marks = ST.win === 120 ? {} : Object.fromEntries(moved.map(c => [`${c.a}|${c.b}`, c.label]));
    const xt = M.extremes(S, ids, { w: 60, top: Infinity }), room = (body.clientWidth || 1200) - 150;
    // All takes the full row and fills it; the two smaller sets sit beside the change cards on a wide screen
    const wide = ids.length <= 16 && room >= 1000, cell = window.innerWidth < 600 ? 28 : ids.length > 16 ? Math.max(28, Math.min(46, Math.floor(room / ids.length))) : ids.length <= 8 ? 60 : 40;
    body.innerHTML = `<div class="ct-bar">${pills('set', [['ccy', 'Currencies'], ['key', 'Key markets'], ['all', 'All']], ST.set)}${winPills(ST.win)}</div>
<div class="ct-grid ct-mx${wide ? ' ct-side' : ''}" style="--mxw:${Math.max(560, 112 + ids.length * cell + 38)}px"><div class="card"><div class="ch"><span class="lbl">Correlation matrix · ${esc(ST.win)}-day</span><span class="r muted">purple = move together · gold = move against · 90 = a correlation of +0.90${ST.win === 120 ? '' : ' · dashed = changed vs 120d by more than luck'} · tap a cell for its history</span></div><div class="ct-scroll">${heatmapSvg(mx, { marks, cell })}</div>${ST.set === 'ccy' ? '<p class="tt-note">Currencies = each currency against an equal-weighted basket of the other seven, built from the USD legs. The eight baskets sum to zero, so they lean negative together.</p>' : ''}${chipsFor('matrix')}</div>
<div class="card"><div class="ch"><span class="lbl">Changed most vs 120d</span><span class="r muted">${esc(cw)}-day now against the 120-day</span></div>${ST.win === 120 ? '<p class="muted">The 120-day is the yardstick here, so with 120d pressed this card shows the 20-day against it.</p>' : ''}${ch.length ? changesHtml(ch, cw, { ...nz, moved: moved.length }) : '<p class="muted">No pair here has moved by more than luck usually gives.</p>'}</div>
${memFold({ id: 'corr.extremes', title: 'Outside its own past year', preview: `${xt.length} of ${ids.length * (ids.length - 1) / 2} pairs, about ${Math.round(ids.length * (ids.length - 1) / 10)} on an ordinary day`, body: extremesHtml(xt.slice(0, 6), 60, { out: xt.length, pairs: ids.length * (ids.length - 1) / 2 }) })}</div>`;
  } else if (v === 'rolling') {
    const ids = allIds(S), from = Math.max(0, S.n - ST.range), regs = ST.shade === 'none' ? null : M.regimeOf(S, ST.shade);
    const opts = cur => ids.map(id => `<option value="${esc(id)}"${id === cur ? ' selected' : ''}>${name(id)}</option>`).join('');
    const now = M.WINDOWS.map(w => [w, M.corrAt(S, ST.a, ST.b, w)]), st = M.stability(S, ST.a, ST.b, 60);
    const card = root.querySelector('#ct-body');
    card.innerHTML = `<div class="card"><div class="ct-bar"><label class="ct-sel">A <select id="ct-a">${opts(ST.a)}</select></label><label class="ct-sel">B <select id="ct-b">${opts(ST.b)}</select></label>${pills('range', [[250, '1y'], [S.n, `${Math.round(S.n / 250)}y`]], ST.range === 250 ? 250 : S.n)}${pills('shade', [['vol', 'Vol regime'], ['trend', 'EUR/USD trend'], ['none', 'No shading']], ST.shade)}</div>
<div class="tt-tiles">${now.map(([w, c]) => `<div class="tt-tile"><div class="lbl" style="color:${RCOL[w]}">${w}-day</div><div class="v mono">${sg(c)}</div></div>`).join('')}<div class="tt-tile"><div class="lbl">60d sign held</div><div class="v mono">${fin(st.share) ? Math.round(st.share * 100) + '%' : '–'}</div><div class="s">of 60-day windows over the last year · p10–p90 ${sg(st.p10)} to ${sg(st.p90)}</div></div></div>
<div id="ct-rollbox"></div><p class="tt-note">${ST.shade === 'none' ? '' : `Shading: ${esc(M.REGIMES[ST.shade].note)}. ${ST.shade === 'vol' ? 'Red = high-vol third, teal = low-vol third.' : 'Green = rising, red = falling, unshaded = no trend.'}`} Lines: 20-day (thin), 60-day, 120-day (gold).</p>${chipsFor('rolling')}</div>`;
    const box = card.querySelector('#ct-rollbox');
    box.innerHTML = rollingSvg(S, ST.a, ST.b, { from, width: Math.max(300, Math.min(1300, box.clientWidth || 900)), regimes: regs });
  } else if (v === 'factors') {
    const ids = ST.fset === 'ccy' ? M.SETS.ccy.filter(id => M.has(S, id)) : idsFor(S, ST.fset), rows = M.factorBoard(S, ids, { w: ST.win }), from = Math.max(0, S.n - 250);
    const alt = M.WINDOWS.filter(w => w !== ST.win).map(w => ({ w, dom: Object.fromEntries(M.factorBoard(S, ids, { w }).map(r => [r.id, r.dom])) }));
    const domCount = {}; for (const r of rows) if (r.dom) domCount[r.dom] = (domCount[r.dom] ?? 0) + 1;
    body.innerHTML = `<div class="ct-bar">${pills('fset', [['key', 'Key markets'], ['ccy', 'Currencies'], ['all', 'All']], ST.fset)}${winPills(ST.win)}</div>
<div class="card"><div class="ch"><span class="lbl">Factor betas · ${esc(ST.win)}-day</span><span class="r">${M.factorsOf(S).map(f => `<span class="chip" style="color:${FCOL[f.k]};border-color:${FCOL[f.k]}66" title="${esc(f.note)}">${esc(f.label)} ${esc(domCount[f.k] ?? 0)}</span>`).join('')}</span></div>
<p class="tt-note" style="margin-top:0">Each tile: beta of the market's daily return to each factor (one factor at a time), its correlation, and the beta over the last year (every 5 days). The bar is as long as the share of the daily moves the strongest factor explains (r²), its colours split that between the factors, and the chip names the strongest. Where another window names a different factor the tile says so: treat that link as unsettled. Every beta is a % move: for ${M.factorsOf(S).some(f => f.k === 'RATES' && f.unit) ? 'RATES per 10bp rise in the 2-year yield, for the others per 1% move in the factor' : 'a 1% move in the factor'}. Each small line has its own scale; the faint line is zero. These are what moved together, not causes: "RATES +2%" on an equity index says yields and shares rose on the same days in this window, not that a rate rise lifts shares. Gold's dollar beta on Insight &gt; Gold is a different fit (the dollar and the real yield together, over about a year), so the two figures differ. Factors: ${M.factorsOf(S).map(f => `${esc(f.label)} = ${esc(f.note)}`).join('; ')}.</p>
<div class="ct-ftiles">${rows.map(r => factorTile(S, r, ST.win, from, alt.map(a => ({ w: a.w, k: a.dom[r.id] })).filter(a => a.k && r.dom && a.k !== r.dom).map(a => ({ w: a.w, label: M.factorsOf(S).find(f => f.k === a.k)?.label ?? a.k })))).join('')}</div>${chipsFor('factors')}</div>`;
  } else if (v === 'hedges') {
    const g = together(r)?.group ?? [], LEGS = { EUR: 'EUR/USD', GBP: 'GBP/USD', AUD: 'AUD/USD', NZD: 'NZD/USD', JPY: 'USD/JPY', CAD: 'USD/CAD', CHF: 'USD/CHF' }, gp = g.map(c => LEGS[c]);
    body.innerHTML = `${gp.length > 1 ? `<p class="ct-said">${esc(gp.slice(0, -1).join(', '))} and ${esc(gp.at(-1))} are close to one dollar position, so one does not spread the risk of another.</p>` : ''}<div class="ct-hedges">${HV.html(S, { win: ST.hwin, book: book(), getJson, winPills })}</div>`;
    HV.after(body.querySelector('.ct-hedges'), S, { getJson, redraw: () => { if (ST.view === 'hedges') draw(root, getJson, book); } });
  } else if (v === 'regimes') {
    const def = M.REGIMES[ST.reg], regs = M.regimeOf(S, ST.reg), ids = M.SETS.key.filter(id => M.has(S, id));
    const pairs = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j]]);
    const rows = M.regimeTable(S, pairs, regs, def.labels).slice(0, 18), counts = {}; for (const g of regs) if (g) counts[g] = (counts[g] ?? 0) + 1;
    const now = regs.at(-1) ?? null, sx = M.retOf(S, 'SPX500'), rv = sx ? M.sdWin(sx, S.n - 1, 20) * Math.sqrt(252) * 100 : null;
    body.innerHTML = `<div class="ct-bar">${pills('reg', [['vol', 'S&P volatility'], ['trend', 'EUR/USD trend']], ST.reg)}</div>
<div class="card"><div class="ch"><span class="lbl">Correlation by regime · ${esc(def.name)}</span><span class="r muted">key-market pairs whose correlation differs most between regimes · tap a row for its history</span></div>${now ? `<p class="tt-sum">Now: <b>${esc(REG_WORD[now] ?? now)}</b> on ${esc(S.dates.at(-1))}${ST.reg === 'vol' && fin(rv) ? `: the S&amp;P 500 has moved at ${rv.toFixed(1)}% a year over the last 20 days, ${now === 'HIGH' ? 'the top third' : now === 'LOW' ? 'the bottom third' : 'the middle third'} of its own past year. That is what it has done; the VIX is what options charge for the next month and can sit low at the same time` : ST.reg === 'trend' ? ': a reading of its 20- and 50-period averages on four-hour prices, so it can say no trend while the pair is well up or down over fifty days' : ''}. Read that column against the last 60 days beside it.</p>` : ''}${regimeTableHtml(rows, def, counts, { now, today: (a, b) => M.corrAt(S, a, b, 60) })}
<p class="tt-note">Each cell pools the daily returns of the days in that regime over the panel (${esc(S.dates[0])} to ${esc(S.dates.at(-1))}) and correlates them. Regime: ${esc(def.note)}. Days without a regime (the first year of the vol regime, or a day with no snapshot) are left out.</p>${chipsFor('regimes')}</div>`;
  }
}
