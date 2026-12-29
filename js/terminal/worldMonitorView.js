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
const chg = (r, k) => `<td class="n ${cls(r[k])}"${fin(r[k]) ? (k === 'd1' && r.asOf ? ` title="${esc(d1Title(r))}"` : k === 'w1' && r.w1From ? ` title="${esc(w1Title(r))}"` : '') : ' title="not enough history held for this change"'}>${r.unit === 'bp' ? bp(r[k]) : pct(r[k])}</td>`;
const zCell = z => (fin(z) ? `<td class="n wm-z${Math.abs(z) >= 2 ? ' wm-zbig' : ''}" title="the 1D move divided by the usual size (standard deviation) of that market's daily moves over the past year. A different scale from the tape's u, which is the move since 00:00 London against the usual distance from the open">${z > 0 ? '+' : z < 0 ? '−' : ''}${Math.abs(z).toFixed(1)}</td>` : '<td class="n muted" title="fewer than 120 daily moves in the past year">–</td>');
const level = r => (fin(r.level) ? (r.unit === 'bp' ? `${(+r.level).toFixed(2)}%` : (+r.level).toLocaleString('en-GB', { minimumFractionDigits: r.dp ?? 2, maximumFractionDigits: r.dp ?? 2 })) : '–');

/** "as of Fri 27 Nov" and, when the source is behind its normal lag, "· 3 weekdays old" as a chip. */
export function asOfHtml(r, today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' })) {
  if (!r?.asOf) return '';
  // the age in the site's one unit (trading days since the print), the same words Data status and Rates use for this print (2026-12-29)
  const age = ageWords(r.asOf, today) ?? `${r.behind} weekday${r.behind === 1 ? '' : 's'} old`;
  const d = new Date(`${r.asOf}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return r.stale ? `<span class="chip gold wm-stale" title="this source is behind its normal publishing lag: ${r.behind} close${r.behind === 1 ? '' : 's'} of its own market missed">${esc(d)} · ${esc(age)}</span>` : `<span class="muted mono"${r.behind > 0 ? ' title="inside this source\'s usual publishing lag"' : ''}>${esc(d)}${r.behind > 0 ? ` · ${esc(age)}` : ''}</span>`;
}

export function sectionHtml(s) {
  if (!s?.rows?.length) return '';
  const unitNote = s.unit === 'bp' ? 'changes in bp' : 'changes in %';
  const rows = s.rows.map(r => r.ok
    ? `<tr data-id="${esc(r.id)}"${fin(r.z) && Math.abs(r.z) >= 2 ? ' class="wm-big"' : ''}><td><b>${esc(r.label)}</b>${fin(r.z) && Math.abs(r.z) >= 2 ? ' <span class="chip" title="the 1D move is at least twice the usual size of this market\'s daily moves over the past year">unusual day</span>' : ''}${r.region ? ` <span class="muted mono">${esc(r.region)}</span>` : ''}${r.note ? ` <span class="muted" title="${esc(r.note)}">ⓘ</span>` : ''}</td><td class="n">${level(r)}</td>${chg(r, 'd1')}${chg(r, 'w1')}${chg(r, 'ytd')}${zCell(r.z)}<td class="n">${asOfHtml(r)}</td></tr>`
    : `<tr><td><b>${esc(r.label)}</b></td><td colspan="6" class="muted">${esc(r.why ?? 'no data')}</td></tr>`).join('');
  return `<tbody class="wm-sec" data-sec="${esc(s.id)}"><tr class="wm-h"><th colspan="7" scope="rowgroup">${esc(s.label)} <span class="muted">· ${unitNote}${s.note ? `. ${esc(s.note)}` : ''}</span></th></tr>${rows}</tbody>`;
}

export function sourcesHtml(data) {
  // rows that printed before the source's newest date but are inside their own usual lag: counted too, so the chip's date is not read as every row's date
  const inLag = s => (data?.sections ?? []).flatMap(x => x.rows ?? []).filter(r => r.ok && !r.stale && r.asOf < s.asOf && (r.source === s.id || (s.id === 'oanda' && r.source === 'dxy'))).length;
  const src = (data?.sources ?? []).map(s => `<span class="chip${s.stale ? ' gold' : ''}" title="${esc(s.label)}${s.fetchedAt ? `; read ${esc(s.fetchedAt.slice(11, 16))} UTC` : ''}">${esc(s.id === 'oanda' ? 'OANDA' : s.id === 'yields' ? 'Yields' : 'Fed broad $')} ${esc(s.asOf ? dayLabel(s.asOf).replace(/ \d{4}$/, '') : '–')}${s.stale ? ' · stale' : ''}</span>${s.older ? ` <span class="muted" style="font-size:11px" title="${esc(`Past the usual publishing lag of their own market, each with its own date in the As of column: ${(s.olderRows ?? []).join(', ')}`)}">${s.older} row${s.older === 1 ? '' : 's'} late: ${esc((s.olderRows ?? []).slice(0, 2).join(', '))}${s.older > 2 ? '…' : ''}</span>` : ''}${inLag(s) ? ` <span class="muted" style="font-size:11px" title="Their own date is in the As of column">${inLag(s)} earlier: usual lag, or shut that day</span>` : ''}`).join(' ');
  const miss = data?.missing?.length ? `<span class="muted" title="${esc(data.missing.map(m => `${m.key}: ${m.why}`).join('; '))}">${data.missing.length} not loaded</span>` : '';
  return `${src} ${miss}`;
}

export function worldMonitorHtml(data) {
  if (!data?.ok) return `<div class="card" data-surface="panel.world.monitor"><div class="ch"><span class="lbl">World monitor</span></div><p class="muted">${esc(data?.error ?? 'The world monitor is not available yet.')}</p></div>`;
  return `<div class="card wm-card" data-surface="panel.world.monitor"><div class="ch"><span class="lbl">World monitor</span><span class="r">${sourcesHtml(data)}</span></div>
${data.big?.length ? `<p class="muted" style="margin:0 0 8px;font-size:12.5px">Unusual on the last close: ${data.big.slice(0, 5).map(r => `<b>${esc(r.label)}</b> ${r.unit === 'bp' ? bp(r.d1) : pct(r.d1)} (z ${r.z > 0 ? '+' : '−'}${Math.abs(r.z).toFixed(1)})`).join(' · ')}</p>` : ''}
<div class="scroll fxp-box"><table class="wm-t"><thead><tr><th>Market</th><th class="n" title="The last finished daily close, dated in the As of column: not the live price on the tape">Last close</th><th class="n" title="One finished daily close against the one before it; hover a figure for the two dates. Not the move since 00:00 London that the price tape shows.">1D close to close</th><th class="n" title="Prices: the last close against the close one calendar week before. Yields: 5 trading sessions, the site's one 5-day change for yields. Hover a figure for its two dates.">1W</th><th class="n">YTD</th><th class="n" title="The 1D move against the past year of daily moves: the move divided by their standard deviation. Not the tape's u (the move since 00:00 London against the usual distance from the open), so +1.0 here and +3.4u there can be the same day.">z 1D (vs past year)</th><th class="n">As of</th></tr></thead>
${(data.sections ?? []).map(sectionHtml).join('')}</table></div>
<p class="muted fxp-foot">${esc(data.note ?? '')}</p></div>`;
}
