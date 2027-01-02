// js/terminal/economyLineView.js: A SHORT LINE FOR EACH ECONOMY, drawn. One row per economy: a verdict in a few words, then the figures behind it as small marks (growth either side of zero,
// prices against the bank's own aim, people out of work, what the bank pays and the move priced for a year, the next release). Data: /api/core/economy-line (js/core/economyLine.js), drawn as it
// comes; nothing is worked out here. Full at the top of Macro, Economy; { compact: true } is the same rows with three marks each, for the Today page (globalThis.economyLineHtml).
// A description, never a forecast or a trade. Theme tokens only. Pure string builder plus one small style tag and one click handler. Tested in economyLineView.test.mjs.
import { inTheme } from './colourWords.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], dayM = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }), monY = d => (/^\d{4}-\d{2}/.test(d ?? '') ? `${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}` : '');
const num = (v, d = 1) => `${v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(d)}`, sg = (v, d = 2) => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(d)}`;
const arrow = d => (d == null ? '' : `<i class="ecl-a" aria-label="${d > 0 ? 'rising' : d < 0 ? 'falling' : 'unchanged'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='}</i>`), TRADED = new Set(['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'NZD', 'CHF']);
const was = x => (fin(x?.prev) ? `, ${num(x.prev)} the time before` : ''), none = '<span class="ecl-no">not held</span>';

/** Growth: a bar right of the middle when the economy grew, left when it shrank. */
function growthCell(g, top, short = false) {
  if (!g) return none;
  if (!fin(g.v)) return `<span class="ecl-n" title="${esc(`${g.src}. ${num(g.index)} against 100, its usual pace (${g.period})`)}">${num(g.index)}${arrow(g.dir)}</span><small>${short ? `index, 100 = usual · ${esc(g.period)}` : `leading index, 100 = usual<br>${esc(g.period)} · GDP not held`}</small>`;
  const w = Math.min(50, Math.abs(g.v) / top * 50), cls = g.v < 0 ? 'dn' : 'up';
  return `<span class="ecl-n ${g.v < 0 ? 'dn' : ''}" title="${esc(`${g.src ?? ''}${g.dir == null ? '' : `. ${g.dir > 0 ? 'Faster' : g.dir < 0 ? 'Slower' : 'The same'} ${g.dir ? 'than' : 'as'} the quarter before`}`)}">${num(g.v)}%${arrow(g.dir)}</span><span class="ecl-b" aria-hidden="true"><i class="${cls}" style="${g.v < 0 ? `right:50%` : `left:50%`};width:${w.toFixed(1)}%"></i>${fin(g.now?.v) && !short ? `<em style="left:${(50 + Math.max(-50, Math.min(50, g.now.v / top * 50))).toFixed(1)}%"></em>` : ''}</span><small>${esc(g.period)}${fin(g.now?.v) && !short ? ` · <span title="${esc(`${g.now.src}: ${num(g.now.yearly)}% as a yearly pace`)}">${num(g.now.v)}% estimated for ${esc(g.now.period)}</span>` : ''}</small>`;
}
/** Prices: a dot on a line, with the bank's aim marked on the same line. */
function priceCell(p, top, short = false) {
  if (!p) return none;
  const x = v => `${Math.max(0, Math.min(100, v / top * 100)).toFixed(1)}%`, a = p.aim, band = a && a.hi > a.lo;
  return `<span class="ecl-n ${p.word?.k === 'hot' ? 'hot' : ''}" title="${esc(`${p.src ?? ''}${was(p)}`)}">${num(p.v)}%${arrow(p.dir)}</span><span class="ecl-t" aria-hidden="true">${a ? (band ? `<u class="band" style="left:${x(a.lo)};width:${((a.hi - a.lo) / top * 100).toFixed(1)}%"></u>` : `<u style="left:${x(a.hi)}"></u>`) : ''}<i class="${p.word?.k === 'hot' ? 'hot' : ''}" style="left:${x(p.v)}"></i></span><small>${esc(p.period)}${a ? ` · aim ${esc(a.text)}` : ''}${fin(p.core) && !short ? ` · core ${num(p.core)}%` : ''}</small>`;
}
const jobsCell = j => (!j ? none : `<span class="ecl-n" title="${esc(`${j.src ?? ''}${was(j)}`)}">${num(j.v)}%${arrow(j.dir)}</span><small>${esc(j.period)}</small>`);
function bankCell(b, { short = false } = {}) {
  if (!b) return none;
  const move = fin(b.bp12) ? `<b class="ecl-m ${b.dir > 0 ? 'r' : b.dir < 0 ? 'c' : ''}">${b.dir ? (b.dir > 0 ? '▲' : '▼') : '='} ${sg(b.bp12 / 100)}</b>` : '';
  const past = b.change3m ? `${sg(b.change3m)} in 3 months` : 'no change in 3 months', sub = fin(b.bp12) ? `${short ? '' : 'points '}priced by ${monY(b.by)}` : short ? past : `${past} · no market price held`;
  return `<span class="ecl-n" title="${esc(`${b.name}: ${b.rateText}${b.asOf ? ` (${dayM(Date.parse(b.asOf))})` : ''}${fin(b.change12m) ? `, ${b.change12m ? `${sg(b.change12m)} points in a year` : 'unchanged in a year'}` : ''}${b.pricedAsOf ? `. Market prices of ${dayM(Date.parse(b.pricedAsOf))}` : ''}`)}">${short ? '' : `${esc(b.name)} `}${esc(b.rateText)} ${move}</span><small>${esc(sub)}</small>`;
}
const nextCell = n => (!n ? none : `<span class="ecl-n t">${esc(n.name.charAt(0).toUpperCase() + n.name.slice(1))}</span><small>${n.about ? 'about ' : ''}${esc(dayM(n.ms))}</small>`);

/** env = /api/core/economy-line (or its data). { compact }: three marks a row, no jobs and no next release, for Today. '' when nothing came back. */
export function economyLineHtml(env, { compact = false } = {}) {
  const d = env?.data ?? env, rows = (d?.rows ?? []).filter(r => r.verdict); if (!rows.length) return '';
  const gTop = Math.max(0.5, ...rows.flatMap(r => [r.growth?.v, r.growth?.now?.v]).filter(fin).map(Math.abs)), pTop = Math.max(4, ...rows.map(r => r.inflation?.v).filter(fin)) * 1.1;
  const name = r => (TRADED.has(r.ccy) ? `<button type="button" class="ecl-e" data-ecl="${esc(r.ccy)}" title="${esc(`Open ${r.ccy} on Currencies`)}"><b>${esc(r.name)}</b></button>` : `<span class="ecl-e"><b>${esc(r.name)}</b></span>`);
  const cell = (k, label, h) => `<div class="ecl-c ${k}"><span class="ecl-l">${label}</span>${h}</div>`;
  const row = r => `<div class="ecl-r" role="listitem"><div class="ecl-h">${name(r)}<span class="ecl-v">${esc(r.verdict)}</span></div>${cell('g', 'Growth', growthCell(r.growth, gTop, compact))}${cell('p', 'Prices', priceCell(r.inflation, pTop, compact))}${compact ? '' : cell('j', 'Out of work', jobsCell(r.jobs))}${cell('b', 'Central bank', bankCell(r.bank, { short: compact }))}${compact ? '' : cell('n', 'Next', nextCell(r.next))}</div>`;
  const say = (d.say ?? []).slice(0, compact ? 1 : 2), R = d.rules ?? {};
  return `<div class="ecl card${compact ? ' sm' : ''}" data-ecl-box><div class="ecl-top"><span class="lbl">Each economy in one line</span>${compact ? '' : '<span class="chip">a description, not a forecast</span>'}</div>${say.map(s => `<p class="ecl-say">${esc(s)}</p>`).join('')}
<div class="ecl-r ecl-hd" aria-hidden="true"><span></span><span>Growth, last quarter</span><span>Prices, on a year ago</span>${compact ? '' : '<span>Out of work</span>'}<span>Central bank, and a year out</span>${compact ? '' : '<span>Next release</span>'}</div><div role="list">${rows.map(row).join('')}</div>
<p class="ecl-k">${inTheme(`▲ ▼ = against the figure before. Prices: the dot is now, the mark is the bank\u2019s aim. ${compact ? 'Bank: what it pays, and the move priced for a year.' : 'Higher expected rates usually help a currency; a shrinking economy usually weighs on it.'}`)}</p>${compact || !R.growth ? '' : `<details class="tdy-n" data-keep="ecl"><summary>How the verdict is worked out</summary><p class="ecl-k">Growth: ${esc(R.growth)}</p><p class="ecl-k">Prices: ${esc(R.prices)}</p><p class="ecl-k">Bank: ${esc(R.bank)}</p><p class="ecl-k">Growth is for one quarter and is not a yearly pace. The figures are for the month or quarter printed under each, so rows can differ.${d.missing?.length ? ` Did not answer: ${esc(d.missing.join(', '))}.` : ''}</p></details>`}</div>`;
}
export const CSS = `
.ecl { margin-bottom: 14px; container-type: inline-size; } .ecl-top { display: flex; gap: 10px; align-items: baseline; justify-content: space-between; flex-wrap: wrap; } .ecl-say { margin: 6px 0 0; font-size: 15px; line-height: 1.45; color: var(--tx); } .ecl-say + .ecl-say { font-size: 14px; color: var(--tx2); margin-bottom: 8px; }
.ecl-r { display: grid; grid-template-columns: minmax(190px, 1.7fr) 1fr 1.25fr .7fr 1.5fr 1.1fr; gap: 4px 16px; padding: 9px 0; border-top: 1px solid var(--line); align-items: start; } .ecl.sm .ecl-r { grid-template-columns: minmax(170px, 1.7fr) .9fr 1.1fr 1.1fr; padding: 6px 0; }
.ecl-h { min-width: 0; } .ecl-e { display: block; padding: 0; border: 0; background: none; color: var(--tx); font: inherit; text-align: left; } button.ecl-e { cursor: pointer; } button.ecl-e:hover b, button.ecl-e:focus-visible b { text-decoration: underline; } .ecl-e b { font-size: 14px; } .ecl-v { display: block; font-size: 12.5px; line-height: 1.35; color: var(--tx2); }
.ecl-c { min-width: 0; } .ecl-l { display: none; font-size: 11px; color: var(--tx3); } .ecl-n { font: 600 13px var(--mono); color: var(--tx); white-space: nowrap; } .ecl-n.t { font-family: var(--sans); white-space: normal; } .ecl-n.dn { color: var(--dn); } .ecl-n.hot { color: var(--gold); } .ecl-a { font-style: normal; font-size: 10px; color: var(--tx2); margin-left: 5px; } .ecl-c small { display: block; font-size: 11px; line-height: 1.35; color: var(--tx3); } .ecl-no { font-size: 12px; color: var(--tx3); }
.ecl-b, .ecl-t { position: relative; display: block; height: 8px; margin: 3px 0 2px; max-width: 190px; } .ecl-b { background: linear-gradient(var(--line3), var(--line3)) 50% 0 / 1px 100% no-repeat; } .ecl-b i { position: absolute; top: 1px; height: 6px; border-radius: 2px; background: var(--up); } .ecl-b i.dn { background: var(--dn); } .ecl-b em { position: absolute; top: 0; width: 6px; height: 6px; margin-left: -4px; border: 1px solid var(--tx); border-radius: 50%; background: var(--bg1); }
.ecl-t::before { content: ''; position: absolute; left: 0; right: 0; top: 3.5px; height: 1px; background: var(--line3); } .ecl-t u { position: absolute; top: 0; width: 2px; height: 8px; margin-left: -1px; background: var(--tx2); } .ecl-t u.band { margin: 0; background: var(--tx3); opacity: .45; } .ecl-t i { position: absolute; top: 0; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--pur2); } .ecl-t i.hot { background: var(--gold); }
.ecl-m { font-weight: 600; margin-left: 4px; color: var(--tx2); } .ecl-m.r { color: var(--up); } .ecl-m.c { color: var(--dn); } .ecl-k { font-size: 12px; line-height: 1.45; color: var(--tx2); margin: 8px 0 0; }
.ecl { font-family: var(--sans); } .ecl-hd { border-top: 0; padding: 8px 0 4px !important; font-size: 11.5px; color: var(--tx3); }
@container (max-width: 760px) { .ecl-hd { display: none; } .ecl-r { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 4px 10px; } .ecl-c { grid-column: span 2; } .ecl-h { grid-column: 1 / -1; } .ecl-l { display: block; } .ecl.sm .ecl-r { grid-template-columns: .8fr 1fr 1.15fr; } .ecl-c.b, .ecl-c.n { grid-column: span 3; } .ecl-c.b .ecl-n { white-space: normal; } .ecl.sm .ecl-c { grid-column: auto; } .ecl.sm .ecl-r:not(:first-child) .ecl-l { display: none; } .ecl.sm .ecl-n { font-size: 12.5px; } .ecl.sm .ecl-m { display: block; margin: 0; } }
`;
if (typeof document !== 'undefined') {
  if (!document.getElementById('eclCss')) { const s = document.createElement('style'); s.id = 'eclCss'; s.textContent = CSS; document.head.appendChild(s); }
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-ecl]'); if (b) globalThis.openCurrency?.(b.dataset.ecl); });
}
globalThis.economyLineHtml = economyLineHtml;
