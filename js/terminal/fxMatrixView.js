// js/terminal/fxMatrixView.js: the Currency rates matrix, from js/terminal/fxMatrixCore.js and the terminal's ONE strength read (js/terminal/ccyStrengthRead.js:
// the core dataset /api/core/ccy-strength). Two drawings: the eight currencies across the windows (today, then 1H / 4H / 1D / 1W; score in typical moves and rank),
// and the 8 x 8 grid of how far each currency has out-run each other over one window: the board's own numbers, pair by pair. On the Currencies tab the grid has no
// switch of its own: it follows the board's window (one board, one switch). Shut market: the windows end at the last price and the board says so. Ordering and size
// only, never a direction call. Presentation only; theme tokens only (insight.css); motion off under prefers-reduced-motion.
import { strengthTable, pairMatrix, pairOf, tableSentence, KEYS } from './fxMatrixCore.js';
import { load as loadStrength, last as lastStrength, UNIT, HEADLINE, windowOf } from './ccyStrengthRead.js';
import { esc } from './boardViz.js';

const sg = v => (v == null || !Number.isFinite(v) ? '–' : Math.abs(v) < 0.05 ? '0.0' : `${v > 0 ? '+' : '-'}${Math.abs(v).toFixed(1)}`);
const when = iso => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'; };
const pill = k => windowOf(k)?.pill ?? k, words = k => windowOf(k)?.words ?? k;
const unitOf = u => (Number.isFinite(+u) ? (+u < 0.1 ? (+u).toFixed(3) : (+u).toFixed(2)) : '?');

export function tableHtml(t) {
  if (!t.ok) return `<div class="in-empty">${esc(t.error)}. No other strength read is shown in its place.</div>`;
  const head = `<tr><th>Currency</th>${t.cols.map(c => `<th title="${esc(c.available ? `${words(c.key)}: ${when(c.from)} to ${when(c.to)}. 1.0 ${UNIT.one} is about ${unitOf(c.unitPct)}% over the window; ${c.adjusted ? 'adjusted for time of day' : 'not adjusted for time of day'}${c.noise ? `; noise floor ${c.noise.floor.toFixed(2)}` : ''}.` : c.reason)}">${esc(pill(c.key))}${c.available ? (c.adjusted ? '' : ' <i class="in-gr" title="not adjusted for time of day">raw</i>') : ' <i class="in-gr">n/a</i>'}</th>`).join('')}</tr>`;
  const rows = t.rows.map(r => `<tr><th scope="row"><b>${esc(r.ccy)}</b></th>${KEYS.map(k => {
    const c = r.cells[k], col = t.cols.find(x => x.key === k);
    if (!col.available || !c) return '<td class="muted">n/a</td>';
    return `<td><span class="in-mv ${c.score > 0.05 ? 'u' : c.score < -0.05 ? 'd' : ''}" style="--s:${Math.min(1, Math.abs(c.score) / 2).toFixed(2)}" title="${esc(`${r.ccy} over ${words(k)}: ${sg(c.score)} ${UNIT.name}, rank ${c.rank} of 8`)}">${sg(c.score)}<small> #${c.rank}</small></span></td>`;
  }).join('')}</tr>`).join('');
  const say = tableSentence(t), note = t.closed ? `<p class="in-chance quiet">The market is shut: every window runs to ${esc(t.closeLabel || 'the last prices')}.</p>` : '';
  const na = t.cols.filter(c => !c.available);
  return `${note}${say ? `<p class="in-asof"><b>${esc(say)}</b></p>` : ''}<div class="in-tblw"><table class="in-tbl in-fx"><thead>${head}</thead><tbody>${rows}</tbody></table></div>
<p class="in-foot muted">Scores in ${esc(UNIT.name)}: ${esc(UNIT.definition)} "raw" marks a rolling window that is not adjusted for time of day. A leader or laggard is named only past its window's noise floor.${na.length ? ` ${na.map(c => `${esc(pill(c.key))}: ${esc(c.reason)}`).join('. ')}. A window fills in as the bars arrive.` : ''}</p>`;
}

/** The pair behind a cell, in words for its hover: its own move today and the bias system's call on it. `market` = the live row, `call` = callOfRecord's row. '' for what is not held. */
export function pairWords(inst, market, call) {
  const out = [], pip = /JPY$/.test(inst) ? 0.01 : 0.0001, mv = Number.isFinite(market?.last) && Number.isFinite(market?.open) ? (market.last - market.open) / pip : null;
  if (Number.isFinite(market?.chgPct)) out.push(`${inst} itself today: ${market.chgPct > 0 ? '+' : market.chgPct < 0 ? '−' : ''}${Math.abs(market.chgPct).toFixed(2)}%${mv == null ? '' : `, ${mv > 0 ? '+' : mv < 0 ? '−' : ''}${Math.abs(mv).toFixed(0)} pips`}`);
  if (call?.call) out.push(`the bias system's call on it: ${call.unavailable ? 'unavailable' : call.call === 'NO VIEW' ? 'no view' : call.call.toLowerCase()}${call.grade && call.dir ? ` (${call.grade})` : ''}`);
  return out.length ? ` ${out.join('; ')}.` : '';
}
/** The three widest gaps on the grid, each with the pair's own move and how much of its usual day it has used: the answer, before the table of 56. */
export function widestHtml(m, { moveOf = liveOf } = {}) {
  if (!m) return ''; const xs = []; m.ccys.forEach((a, i) => m.ccys.forEach((b, j) => { const p = j > i ? pairOf(a, b) : null; if (p) xs.push({ a, b, p, v: m.cells[i][j] }); })); const top = xs.sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 3); if (!top.length) return '';
  return `<div class="fxw">${top.map(x => { const [hi, lo] = x.v >= 0 ? [x.a, x.b] : [x.b, x.a], q = moveOf(x.p.inst); return `<button type="button" class="fxw-c" data-go="${esc(x.p.inst)}" title="Opens ${esc(x.p.inst)} on the Pair page"><b>${esc(hi)} ahead of ${esc(lo)}</b><span class="mono">by ${Math.abs(x.v).toFixed(1)} typical moves</span><small>${esc(x.p.inst.slice(0, 3))}/${esc(x.p.inst.slice(3))}${Number.isFinite(q?.chgPct) ? ` ${q.chgPct > 0 ? '+' : q.chgPct < 0 ? '−' : ''}${Math.abs(q.chgPct).toFixed(2)}%` : ''}${Number.isFinite(q?.rangeUsed) ? ` · ${Math.round(q.rangeUsed * 100)}% of a usual day's range` : ''}</small></button>`; }).join('')}</div>`;
}
const liveOf = inst => { try { return globalThis.liveLayer?.move?.(inst) ?? null; } catch { return null; } };
const callFor = inst => { try { return globalThis.deskCallOf?.(inst) ?? null; } catch { return null; } };

export function matrixHtml(m, hz, { pills: showPills = true, moveOf = liveOf, callOf = callFor } = {}) {
  const marked = new Set();
  const pills = showPills ? `<div class="in-pills" role="group" aria-label="Window">${KEYS.map(k => `<button type="button" class="in-pill" data-hz="${k}" aria-pressed="${k === hz}" title="${esc(words(k))}">${esc(pill(k))}</button>`).join('')}</div>` : `<p class="in-cap muted" data-fx-follow>Window: <b>${esc(pill(hz))}</b> (${esc(words(hz))}), the window chosen on the strength board.</p>`;
  if (!m) return `${pills}<div class="in-empty">No data for the ${esc(pill(hz))} window yet.</div>`;
  const head = `<tr><th></th>${m.ccys.map(c => `<th class="in-ch">${esc(c)}</th>`).join('')}</tr>`;
  const rows = m.ccys.map((a, i) => `<tr><th scope="row">${esc(a)}</th>${m.ccys.map((b, j) => {
    const v = m.cells[i][j]; if (v == null) return '<td class="in-cc self"></td>';
    const p = pairOf(a, b), s = Math.min(1, Math.abs(v) / m.max), call = p ? callOf(p.inst) : null;
    // the corner mark: a pair with a long or short call, turned to read for the currency on the left
    const side = call?.dir ? call.dir * (p.base === a ? 1 : -1) : 0; if (side) marked.add(p.inst);
    const mark = side ? `<i class="in-call" aria-label="call: ${side > 0 ? 'long' : 'short'} ${esc(a)}">${side > 0 ? '▲' : '▼'}</i>` : '';
    return `<td class="in-pm ${v > 0.05 ? 'u' : v < -0.05 ? 'd' : ''}" style="--s:${s.toFixed(2)}"${p ? ` data-go="${esc(p.inst)}" tabindex="0" role="button"` : ''} title="${esc(`${a} against ${b}: ${sg(v)} ${UNIT.name} over ${words(m.hz)}${p ? `. ${pairWords(p.inst, moveOf(p.inst), call)} Click to open ${p.inst} on the Pair page.` : ''}`)}">${sg(v)}${mark}</td>`;
  }).join('')}</tr>`).join('');
  return `${pills}
<div class="in-tblw"><table class="in-corr in-pmx"><thead>${head}</thead><tbody>${rows}</tbody></table></div>
<details class="tdy-n" data-keep="fxm-how"><summary>How to read this</summary><p class="in-foot muted">Each cell is the board's own score for the currency on the left minus the one across the top over ${esc(words(m.hz))}: how far it has out-run (positive) or lagged (negative) it, in ${esc(UNIT.name)} (1.0 is about ${unitOf(m.unitPct)}%). The grid is fitted, so no triangle contradicts itself. It says what has happened over the window; it does not say what happens next. ${marked.size ? `A corner arrow marks a pair the bias system has a call on (untested unless its card says otherwise): ${esc([...marked].join(', '))}.` : 'No pair on the grid has a long or short call right now; a corner arrow marks one when it does.'} Hover a cell for the pair's own move today and its call; click it to open the pair.</p></details>`;
}

export function fxHtml(payload, hz) { return `<h3 class="in-h">The eight currencies by window</h3>${tableHtml(strengthTable(payload))}<h3 class="in-h">Who has out-run whom</h3>${matrixHtml(pairMatrix(payload, hz), hz)}`; }

/** `matrixOnly` (the Currencies tab's strength board): only "who has out-run whom", with NO window switch of its own. It draws the board's payload and
 *  follows the board's window (the 'ccystrength' event from js/terminal/ccyStrengthView.js), so the grid can never show a different number or window. */
export function mountFx(host, ctx, { matrixOnly = false } = {}) {
  const win = ctx.win ?? window, state = { hz: HEADLINE }; let payload = null, alive = true, timer = null;
  const fit = () => { if (payload?.ok && !payload.horizons?.[state.hz]?.available) state.hz = KEYS.find(k => payload.horizons?.[k]?.available) ?? state.hz; };
  const draw = () => { if (payload) host.innerHTML = matrixOnly ? `<h3 class="in-h">The three widest gaps · ${esc(payload.closed && state.hz === HEADLINE ? 'the last session' : words(state.hz))}</h3>${payload.ok ? `${widestHtml(pairMatrix(payload, state.hz))}<details class="tdy-n" data-keep="fxm-grid"${host.querySelector?.('[data-keep="fxm-grid"]')?.open ? ' open' : ''}><summary>Who has out-run whom: every pair, in a grid</summary>${matrixHtml(pairMatrix(payload, state.hz), state.hz, { pills: false })}</details>` : `<div class="in-empty">${esc(payload.error ?? 'currency strength is not available')}.</div>`}` : fxHtml(payload, state.hz); };
  const onClick = e => {
    const t = e.target.closest?.('[data-hz],[data-go]'); if (!t || !host.contains(t)) return;
    if (t.dataset.hz) { state.hz = t.dataset.hz; draw(); return; }
    if (t.dataset.go) ctx.go?.(t.dataset.go);
  };
  const onKey = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.go) { e.preventDefault(); ctx.go?.(e.target.dataset.go); } };
  const onBoard = e => { if (!alive || !matrixOnly || !e?.detail?.payload) return; payload = e.detail.payload; state.hz = e.detail.hz ?? state.hz; fit(); draw(); };
  host.addEventListener('click', onClick); host.addEventListener('keydown', onKey);
  if (matrixOnly) win.addEventListener?.('ccystrength', onBoard);
  async function load() {
    try { payload = await loadStrength(ctx.fetchJson); } catch (e) { payload = { ok: false, error: `Could not load currency strength (${e?.message ?? e})` }; }
    if (!alive) return;
    fit(); draw();
  }
  host.innerHTML = '<div class="in-empty">Reading the price bars…</div>';
  if (matrixOnly && lastStrength()?.ok) { payload = lastStrength(); fit(); draw(); } else load();
  const doc = ctx.doc ?? document;
  // the Currencies grid is refreshed by the board's own event; the standalone board polls the shared read (45 s copy, one answer for every reader)
  if (!matrixOnly) timer = win.setInterval(() => { if (alive && !host.hidden && doc.visibilityState !== 'hidden' && !host.closest?.('[hidden]')) load(); }, 90_000);
  return { destroy() { alive = false; if (timer) win.clearInterval(timer); win.removeEventListener?.('ccystrength', onBoard); host.removeEventListener('click', onClick); host.removeEventListener('keydown', onKey); } };
}

/** The Insight pill since 2026-11-29 (declutter): a one-line summary and the link to the one currency strength board on the Currencies tab, which draws this matrix
 *  under the live board. mountFx is kept (the Currencies board uses it). */
export function mountFxPointer(host, ctx) {
  let alive = true;
  const win = ctx.win ?? window;
  const onClick = e => { if (e.target.closest?.('[data-open-strength]')) { e.preventDefault(); win.openCcyStrength?.(); } };
  host.addEventListener('click', onClick);
  host.innerHTML = '<div class="in-empty">Reading the price bars…</div>';
  Promise.resolve(loadStrength(ctx.fetchJson)).catch(() => null).then(async p => {
    if (!alive) return;
    const { summaryLineHtml } = await import('./ccyStrengthView.js');
    // a live figure needs its time: the line read -1.5 and -0.7 forty minutes apart with nothing to tell them apart (review 2026-12-29)
    const at = p?.ok && p.asOf ? `As of ${new Date(p.asOf).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} London; it moves with the market, so open the board for the current read. ` : '';
    host.innerHTML = `${summaryLineHtml(p)}<p class="in-cap muted">${at}The currency matrix is on the Currencies tab: one board for currency strength (today, with 1H, 4H, 1D and 1W as a switch), live, with who has out-run whom under it. Every strength figure on the terminal comes from that one calculation.</p>`;
  });
  return { destroy() { alive = false; host.removeEventListener('click', onClick); } };
}
