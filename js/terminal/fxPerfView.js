// js/terminal/fxPerfView.js: draws the FX performance table and the currency-vs-currency matrix (FXIP / FXC style) from /api/fx-performance
// (computed by js/terminal/fxPerfCore.js on the server). The HTML builders are pure and tested (fxPerfView.test.mjs); mountFxPerf wires the clicks.
// Up green / down red is used ONLY on the % change cells: which way a price went is market data, not a call.
import { WINDOWS, MATRIX_WINDOWS } from './fxPerfCore.js';

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = v => v != null && Number.isFinite(+v);
export const pct = (v, dp = 2) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(dp)}%` : '–');
export const cls = v => (!fin(v) || +v === 0 ? '' : v > 0 ? 'up' : 'dn');
export const WIN_LABEL = { '1d': '1D', '1w': '1W', '1m': '1M', '3m': '3M', ytd: 'YTD' };
export const dayLabel = iso => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–');
// a six-letter name is not always a currency pair (site review 2026-12-28: Silver was drawn as SIL/VER)
const WORDS = { GOLD: 'Gold', SILVER: 'Silver', COPPER: 'Copper', NATGAS: 'Natural gas' };
const pairLabel = n => WORDS[n] ?? (/^[A-Z]{6}$/.test(n) ? `${n.slice(0, 3)}/${n.slice(3)}` : n);
export const GROUPS = [['all', 'All'], ['major', 'USD majors'], ['cross', 'Crosses'], ['metal', 'Metals']];

/** Rows sorted by { key, dir } (key: 'name' or a window or 'pos52'); missing values sink to the bottom whichever way. */
export function sortRows(rows, { key = null, dir = -1 } = {}) {
  const base = [...(rows ?? [])];
  if (!key) return base;
  return base.sort((a, b) => {
    if (key === 'name') return dir * a.name.localeCompare(b.name);
    const x = a[key], y = b[key];
    if (!fin(x) && !fin(y)) return 0; if (!fin(x)) return 1; if (!fin(y)) return -1;
    return dir * (x - y);
  });
}

/** The table in one sentence: who is at the edge of its own year, from the majors' rows. 5% of the year's range counts as the edge. */
export function perfLead(data) {
  const M = (data?.rows ?? []).filter(r => r.group === 'major' && fin(r.pos52)), W = { EUR: 'the euro', GBP: 'the pound', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar', JPY: 'the yen', CAD: 'the Canadian dollar', CHF: 'the franc' }; if (M.length < 5) return '';
  const own = r => (r.name.startsWith('USD') ? [r.name.slice(3), 1 - r.pos52] : [r.name.slice(0, 3), r.pos52]), xs = M.map(own), lo = xs.filter(x => x[1] <= 0.05).map(x => W[x[0]]), hi = xs.filter(x => x[1] >= 0.95).map(x => W[x[0]]), l = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
  const t = [lo.length ? `${l(lo)} ${lo.length > 1 ? 'are' : 'is'} at or near the lowest of the past year against the dollar` : '', hi.length ? `${l(hi)} ${hi.length > 1 ? 'are' : 'is'} at or near the highest of the past year against it` : ''].filter(Boolean).join('; '), d = data.lastClose ? ` (close of ${dayLabel(data.lastClose)})` : '';
  return t ? `${t[0].toUpperCase()}${t.slice(1)}${d}.` : `No major currency is at the edge of its past year against the dollar${d}.`;
}
/** The small 1y range bar: a track with a tick where the last close sits between the year's low and high. */
export function rangeBar(r) {
  if (!fin(r?.pos52)) return '<span class="muted">–</span>';
  const p = Math.round(r.pos52 * 100);
  return `<span class="fxp-rng" role="img" aria-label="${p}% of the way from the 1-year low to the high" title="1y low ${esc(r.lo52)} · high ${esc(r.hi52)} · last at ${p}% of the range"><i style="left:${p}%"></i></span><span class="fxp-rp mono">${p}</span>`;
}

export function tableHtml(data, { sort = { key: null, dir: -1 }, group = 'all' } = {}) {
  if (!data?.ok) return `<p class="muted">${esc(data?.error ?? 'The FX performance table is not available yet (no daily closes loaded).')}</p>`;
  const rows = sortRows((data.rows ?? []).filter(r => group === 'all' || r.group === group), sort);
  const th = (key, label, extra = '') => { const on = sort.key === key; return `<th class="${key === 'name' ? '' : 'n'}" ${extra}><button type="button" class="fxp-sort" data-sort="${key}" aria-sort="${on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}">${label}${on ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`; };
  const last = data.lastClose;
  const body = rows.map(r => {
    if (!r.ok) return `<tr class="fxp-miss"><td class="mono"><b>${esc(pairLabel(r.name))}</b></td><td colspan="${WINDOWS.length + 2}" class="muted">${esc(r.why)}</td></tr>`;
    const lag = r.lastDate !== last ? ` <span class="chip" title="this market's last daily close is older than the table's">${esc(r.lastDate.slice(5))}</span>` : '';
    return `<tr data-name="${esc(r.name)}"><td class="mono"><b>${esc(pairLabel(r.name))}</b>${lag}</td><td class="n">${fin(r.last) ? (+r.last).toFixed(r.dp ?? 4) : '–'}</td>${WINDOWS.map(w => `<td class="n ${cls(r[w])}">${pct(r[w])}</td>`).join('')}<td class="n fxp-rc">${rangeBar(r)}</td></tr>`;
  }).join('');
  return `<div class="scroll fxp-box"><table class="fxp-t"><thead><tr>${th('name', 'Market')}<th class="n">Last</th>${WINDOWS.map(w => th(w, WIN_LABEL[w])).join('')}${th('pos52', '1Y range', 'title="Where the last close sits between the lowest low and highest high of the past year"')}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** The matrix for one window: cell (row A, column B) = % change of A against B. */
export function matrixHtml(data, win = '1d') {
  const m = data?.matrix?.[win];
  if (!m?.ok) return `<p class="muted">${esc(m?.why ?? 'No matrix for this window.')}</p>`;
  const mx = Math.max(0.01, ...m.cells.flat().filter(fin).map(Math.abs));
  const cell = v => { if (!fin(v)) return '<td class="fxm-d" aria-label="same currency"></td>'; const a = Math.min(1, Math.abs(v) / mx); return `<td class="n fxm-c ${cls(v)}" style="--a:${(0.08 + a * 0.34).toFixed(2)}">${pct(v)}</td>`; };
  return `<div class="scroll fxp-box"><table class="fxm-t"><thead><tr><th class="fxm-corner" title="row against column">vs</th>${m.ccys.map(c => `<th class="n">${esc(c)}</th>`).join('')}<th class="n" title="the row's average against the other seven">avg</th></tr></thead>
<tbody>${m.ccys.map((c, i) => `<tr><th scope="row" class="mono">${esc(c)}</th>${m.cells[i].map(cell).join('')}<td class="n ${cls(m.avg[i])}"><b>${pct(m.avg[i])}</b></td></tr>`).join('')}</tbody></table></div>
<p class="muted fxp-foot">Each cell is the row currency against the column currency (the price of one row unit in the column currency), ${esc(dayLabel(m.from))} close to ${esc(dayLabel(m.to))} close. Positive: the row currency rose against the column. Closes only, so it can name a different leader from the strength line on Assets and the Currencies tab, which read today live from 00:00 London.</p>`;
}

export function cardHtml(data, state = {}) {
  const { sort, group = 'all', win = '1d' } = state;
  const asof = data?.lastClose ? `last daily close used: <b class="mono">${esc(dayLabel(data.lastClose))}</b>${data.behind?.length ? ` · ${data.behind.length} market${data.behind.length > 1 ? 's' : ''} older` : ''}` : '';
  return `<div class="card fxp-card" data-surface="panel.world.fxperf"><div class="ch"><span class="lbl">FX performance</span><span class="r muted">${asof}</span></div>
<div class="filters" role="group" aria-label="Which markets">${GROUPS.map(([k, l]) => `<button type="button" data-grp="${k}" aria-pressed="${group === k}">${l}</button>`).join('')}</div>
${tableHtml(data, { sort, group })}
<p class="muted fxp-foot">${esc(data?.note ?? '')}</p></div>
<div class="card fxp-card" data-surface="panel.world.fxmatrix"><div class="ch"><span class="lbl">Currency against currency · finished daily closes, not today</span><span class="r muted">% change, row against column</span></div>
<div class="filters" role="group" aria-label="Window">${MATRIX_WINDOWS.map(w => `<button type="button" data-win="${w}" aria-pressed="${win === w}">${WIN_LABEL[w]}</button>`).join('')}</div>
${matrixHtml(data, win)}</div>`;
}

const LS = 'deskFxPerfState';
const load = () => { try { return JSON.parse(localStorage.getItem(LS) ?? '{}') ?? {}; } catch { return {}; } };
const save = s => { try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* private window */ } };

/** Draw into `host` and keep sort / group / window on clicks. Returns { set(data) }. */
export function mountFxPerf(host) {
  let data = null; const st = { sort: { key: null, dir: -1 }, group: 'all', win: '1d', ...load() };
  const draw = () => { host.innerHTML = cardHtml(data, st); };
  host.addEventListener('click', e => {
    const s = e.target.closest?.('[data-sort]'), g = e.target.closest?.('[data-grp]'), w = e.target.closest?.('[data-win]');
    if (s) { const k = s.dataset.sort; st.sort = st.sort.key === k ? (st.sort.dir === -1 ? { key: k, dir: 1 } : { key: null, dir: -1 }) : { key: k, dir: k === 'name' ? 1 : -1 }; }
    else if (g) st.group = g.dataset.grp; else if (w) st.win = w.dataset.win; else return;
    save(st); draw();
  });
  return { set(d) { data = d; draw(); } };
}
