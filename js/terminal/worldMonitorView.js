// js/terminal/worldMonitorView.js: draws the one-screen world monitor (WEI / WB style) from /api/world-monitor (js/terminal/worldMonitorCore.js on the
// server). Pure HTML builders, tested in worldMonitorView.test.mjs. Yields change in basis points, the rest in %; green / red only on those change cells.
// The z of the 1d move is drawn in a neutral colour: it says how unusual the move is for that market, not which way to lean.
import { esc, pct, cls, dayLabel } from './fxPerfView.js';
import { ageWords } from '../marketCalendars.js';

const fin = v => v != null && Number.isFinite(+v);
export const bp = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(1)}bp` : '–');
const dshort = iso => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
// the 1D cell says which two closes it compares: it is close against close, never the move since 00:00 London that the price tape and the live chips print
const d1Title = r => `the close of ${dshort(r.asOf)}${r.d1From ? ` against the close of ${dshort(r.d1From)}` : ' against the close before it'}${r.source === 'oanda' ? ' (17:00 New York, 22:00 London)' : ''}. Not the move since 00:00 London on the price tape.`;
const w1Title = r => `the close of ${dshort(r.asOf)} against the close of ${dshort(r.w1From)}${r.unit === 'bp' ? ': 5 trading sessions, the same 5-day change as the Rates overnight card' : ': one calendar week'}`;
const zTitle = r => (fin(r.z) ? ` ${Math.abs(r.z).toFixed(1)} times the usual size of this market's daily moves over the past year (z ${r.z > 0 ? '+' : r.z < 0 ? '−' : ''}${Math.abs(r.z).toFixed(1)}).` : '');
const chg = (r, k) => `<td class="n ${cls(r[k])}"${fin(r[k]) ? (k === 'd1' && r.asOf ? ` title="${esc(d1Title(r) + zTitle(r))}"` : k === 'w1' && r.w1From ? ` title="${esc(w1Title(r))}"` : '') : ' title="not enough history held for this change"'}>${r.unit === 'bp' ? bp(r[k]) : pct(r[k])}</td>`;
export const zCell = z => (fin(z) ? `<td class="n wm-z${Math.abs(z) >= 2 ? ' wm-zbig' : ''}" title="the 1D move divided by the usual size (standard deviation) of that market's daily moves over the past year. A different scale from the tape's u, which is the move since 00:00 London against the usual distance from the open">${z > 0 ? '+' : z < 0 ? '−' : ''}${Math.abs(z).toFixed(1)}</td>` : '<td class="n muted" title="fewer than 120 daily moves in the past year">–</td>');
const level = r => (fin(r.level) ? (r.unit === 'bp' ? `${(+r.level).toFixed(2)}%` : (+r.level).toLocaleString('en-GB', { minimumFractionDigits: r.dp ?? 2, maximumFractionDigits: r.dp ?? 2 })) : '–');

/** "as of Fri 27 Nov" and, when the source is behind its normal lag, "· 3 weekdays old" as a chip. */
export function asOfHtml(r, today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' })) {
  if (!r?.asOf) return '';
  // the age in the site's one unit (trading days since the print), the same words Data status and Rates use for this print (2026-12-29)
  const age = ageWords(r.asOf, today) ?? `${r.behind} weekday${r.behind === 1 ? '' : 's'} old`;
  const d = new Date(`${r.asOf}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return r.stale ? `<span class="chip gold wm-stale" title="this source is behind its normal publishing lag: ${r.behind} close${r.behind === 1 ? '' : 's'} of its own market missed. The age beside it is in the site's trading days, which count that market's own bank holidays too, so it can be a day or two more.">${esc(d)} · ${esc(age)}</span>` : `<span class="muted mono"${r.behind > 0 ? ' title="inside this source\'s usual publishing lag"' : ''}>${esc(d)}${r.behind > 0 ? ` · ${esc(age)}` : ''}</span>`;
}

/** Today so far, from the live layer (/api/market-live: since 00:00 London), under the same number as the price tape. No live price: an empty cell. */
export const LIVE_KEYS = new Set(['SPX500', 'NQ', 'US30', 'US2000', 'DE30', 'UK100', 'GOLD', 'SILVER', 'WTI', 'BRENT', 'COPPER', 'NATGAS', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF']);
const today = (id, live) => (LIVE_KEYS.has(id) ? `<td class="n" data-wm-live="${esc(id)}">${todayHtml(live?.[id])}</td>` : '<td class="n muted" title="no live price is held for this row">–</td>');
export const todayHtml = m => (fin(m?.chgPct) ? `<span class="${cls(m.chgPct)}">${pct(m.chgPct)}</span>` : '<span class="muted" title="No live price today: the market is shut, or its price has not come in yet">shut or no price</span>');
export function fillToday(host, live) { for (const td of host?.querySelectorAll?.('[data-wm-live]') ?? []) { const h = todayHtml(live?.[td.dataset.wmLive]); if (td.innerHTML !== h) td.innerHTML = h; } }

export function sectionHtml(s, live = null) {
  if (!s?.rows?.length) return '';
  const unitNote = s.unit === 'bp' ? 'changes in bp' : 'changes in %';
  // a yield from an earlier day than the newest one names its day: -1bp of Wednesday's stood beside +15bp of Thursday's (1 Jan 2027)
  const top = s.unit === 'bp' ? s.rows.filter(r => r.ok).map(r => r.asOf).sort().at(-1) : null, old = (r, c) => (top && fin(r.d1) && r.asOf < top ? c.replace(/<\/td>$/, ` <small class="muted">on ${new Date(`${r.asOf}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</small></td>`) : c);
  const rows = s.rows.map(r => r.ok
    ? `<tr data-id="${esc(r.id)}"${fin(r.z) && Math.abs(r.z) >= 2 ? ' class="wm-big"' : ''}><td><b>${esc(r.label)}</b>${fin(r.z) && Math.abs(r.z) >= 2 ? ' <span class="chip" title="the 1D move is at least twice the usual size of this market\'s daily moves over the past year">twice a usual day</span>' : ''}${r.region ? ` <span class="muted mono">${esc(r.region)}</span>` : ''}${r.note ? ` <span class="muted" title="${esc(r.note)}">ⓘ</span>` : ''}<div class="wm-at">${asOfHtml(r)}</div></td><td class="n">${level(r)}</td>${today(r.id, live)}${old(r, chg(r, 'd1'))}${chg(r, 'w1')}${chg(r, 'ytd')}</tr>`
    : `<tr><td><b>${esc(r.label)}</b></td><td colspan="5" class="muted">${esc(r.why ?? 'no data')}</td></tr>`).join('');
  return `<tbody class="wm-sec" data-sec="${esc(s.id)}"><tr class="wm-h"><th colspan="6" scope="rowgroup">${esc(s.label)} <span class="muted">· ${unitNote}${s.note ? `. ${esc(s.note)}` : ''}</span></th></tr>${rows}</tbody>`;
}

export function sourcesHtml(data) {
  // rows that printed before the source's newest date but are inside their own usual lag: counted too, so the chip's date is not read as every row's date
  const inLag = s => (data?.sections ?? []).flatMap(x => x.rows ?? []).filter(r => r.ok && !r.stale && r.asOf < s.asOf && (r.source === s.id || (s.id === 'oanda' && r.source === 'dxy'))).length;
  const src = (data?.sources ?? []).map(s => `<span class="chip${s.stale ? ' gold' : ''}" title="${esc(s.label)}${s.fetchedAt ? `; read ${esc(s.fetchedAt.slice(11, 16))} UTC` : ''}">${esc(s.id === 'oanda' ? 'OANDA' : s.id === 'yields' ? 'Yields' : 'Fed broad $')} ${esc(s.asOf ? dayLabel(s.asOf).replace(/ \d{4}$/, '') : '–')}${s.stale ? ' · stale' : ''}</span>${s.older ? ` <span class="muted" style="font-size:11px" title="${esc(`Past the usual publishing lag of their own market, each with its own date under its name: ${(s.olderRows ?? []).join(', ')}`)}">${s.older} row${s.older === 1 ? '' : 's'} late: ${esc((s.olderRows ?? []).slice(0, 2).join(', '))}${s.older > 2 ? '…' : ''}</span>` : ''}${inLag(s) ? ` <span class="muted" style="font-size:11px" title="Their own date is under each name">${inLag(s)} earlier: usual lag, or shut that day</span>` : ''}`).join(' ');
  const miss = data?.missing?.length ? `<span class="muted" title="${esc(data.missing.map(m => `${m.key}: ${m.why}`).join('; '))}">${data.missing.length} not loaded</span>` : '';
  return `${src} ${miss}`;
}

const WM_HEAD = `<thead><tr><th>Market</th><th class="n" title="The last finished daily close, dated under the market's name: not the live price on the tape">Last close</th><th class="n" title="The move since 00:00 London, live: the same figure as the price tape and the asset cards. Yields and the dollar indices have no live price here.">Since 00:00 London</th><th class="n" title="One finished daily close against the one before it; hover a figure for the two dates. Not the move since 00:00 London that the price tape shows.">1D close</th><th class="n" title="Prices: the last close against the close one calendar week before. Yields: 5 trading sessions, the site's one 5-day change for yields. Hover a figure for its two dates.">1W</th><th class="n">YTD</th></tr></thead>`;
/** The sections in two columns of about the same length, in their own order, so the whole board is on one screen (2026-12-29: it was one column of 37 rows). */
export function halves(secs) {
  const n = s => (s?.rows?.length ?? 0) + 1.6, total = secs.reduce((a, s) => a + n(s), 0), left = [], right = []; let used = 0;
  for (const s of secs) { if (used + n(s) / 2 <= total / 2 && used < total / 2) { left.push(s); used += n(s); } else right.push(s); }
  return right.length ? [left, right] : [left];
}
export function worldMonitorHtml(data, { live = null } = {}) {
  if (!data?.ok) return `<div class="card" data-surface="panel.world.monitor"><div class="ch"><span class="lbl">World monitor</span></div><p class="muted">${esc(data?.error ?? 'The world monitor is not available yet.')}</p></div>`;
  return `<div class="card wm-card" data-surface="panel.world.monitor"><div class="ch"><span class="lbl">World monitor</span><span class="r">${sourcesHtml(data)}</span></div>
${data.big?.length ? `<p class="muted" style="margin:0 0 8px;font-size:12.5px">Unusual, from one close to the next: ${data.big.slice(0, 5).map(r => `<b>${esc(r.label)}</b> ${r.unit === 'bp' ? bp(r.d1) : pct(r.d1)} (${Math.abs(r.z).toFixed(1)} times its usual daily change)`).join(' · ')}</p>` : ''}
<div class="wm-cols">${halves((data.sections ?? []).filter(s => s.id !== 'fx')).map(part => `<div class="scroll fxp-box"><table class="wm-t">${WM_HEAD}
${part.map(s => sectionHtml(s, live)).join('')}</table></div>`).join('')}</div>
${(fx => (fx ? `<details class="tdy-n" data-keep="wm-fx"><summary>The seven dollar pairs (also in the currency tables below)</summary><div class="scroll fxp-box"><table class="wm-t">${WM_HEAD}${sectionHtml(fx, live)}</table></div></details>` : ''))((data.sections ?? []).find(s => s.id === 'fx' && s.rows?.length))}
<p class="muted fxp-foot">${esc(data.note ?? '')}</p></div>`;
}
