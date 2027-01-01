/**
 * Macro engines board, drawn: the Desk Terminal Macro tab's currency x indicator heatmap, under the Macro scorecard.
 * Data and shaping: js/terminal/macroEnginesCore.js (served by /api/macro-engines-board). Style: the same chips, heat
 * cells (green / red only for the sign of a surprise), mono numerals and drawer-under-the-table the other Macro boards use.
 * The colour is the size of the surprise against that release's own history, in economic-strength terms (unemployment,
 * claims and deficits inverted); it is never a market direction. Pure string builders, tested in macroEngines.test.mjs.
 */
import { FAMILIES, FAMILY_BY_KEY, CCYS, isStopped, shownUnit, measureOf, calendarDays, doubtfulPrior, isAdvanceRow, cadenceOf, STALE_AFTER_DAYS, scoredPrint, servicesCell } from './macroEnginesCore.js';
import { ownerLink, ownerOnly } from './links.js';
import { inTheme } from './colourWords.js';
import { parseCalNumber } from '../econSurprise.js';

const escD = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fin = Number.isFinite;
const sg = (v, dp = 2) => (fin(v) ? `${v > 0 ? '+' : ''}${v.toFixed(dp)}` : '–');
// Windows draws a flag emoji as two letters ("US USD"): no flag there
const FLAG = /Windows/i.test(globalThis.navigator?.userAgent ?? '') ? {} : { USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', AUD: '🇦🇺', NZD: '🇳🇿', CAD: '🇨🇦', CHF: '🇨🇭' };
const when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const day = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
const dayY = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric' });
const monS = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', month: 'short', year: '2-digit' });
const monY = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', month: 'short', year: 'numeric' });
/** "feed stopped Mar 2025": a print far past its cadence is not the latest release (macroEnginesCore STOPPED_AFTER_DAYS). */
export const stoppedText = c => (isStopped(c) ? `calendar feed stopped ${monY(c.ms)}${c.engine?.asOf ? ` · engine series to ${monY(Date.parse(c.engine.asOf))}` : ''}` : '');   // the scorecard scores the engine series, which can be current while the calendar release is not

/** Heat: green for a stronger-than-expected print, red for weaker; alpha by |z| (capped), a faint tint when there is no z to size it. */
export function heat(c) {
  if (!c || c.strength == null || c.strength === 0) return 'transparent';
  const a = fin(c.z) ? Math.min(0.5, 0.08 + (Math.abs(c.z) / 3) * 0.42) : 0.1;
  return c.strength > 0 ? `rgba(var(--uprgb),${a.toFixed(2)})` : `rgba(var(--dnrgb),${a.toFixed(2)})`;
}
/** The age in London calendar days, counted when it is drawn (a stored age goes stale with its payload). */
const ageOf = c => calendarDays(c?.ms) ?? c?.ageDays;
const ageText = d => (!fin(d) ? '' : d < 1 ? 'today' : d < 60 ? `${d}d` : `${Math.round(d / 30)}mo`);

/** The small tag after a figure: its unit, which labour measure it is, or the money a trade balance is in. */
export const tagOf = (ccy, c) => shownUnit(ccy, c) || measureOf(c) || (c?.family === 'trade' ? (ccy === 'JPY' ? 'yen' : ccy) : '');

let _p = null, _sel = null, _esc = escD;

/** The cell face: the print, an arrow for beat/miss against consensus (or the prior when no consensus), z, age. */
export function cellHtml(ccy, f, c, esc = escD) {
  const sel = _sel && _sel.ccy === ccy && _sel.fam === f.key ? ' me-sel' : '';
  const open = `onclick="ttMacroPick('${ccy}','${f.key}')"`;
  if (!c || c.status === 'none') return `<td class="mecell me-none" title="${esc(`${ccy} ${f.label}: no feed. No release of this family is in the surprise store and no engine scores it.`)}"><span class="muted">–</span></td>`;
  // the figure on the face is the newest; the beat or miss is the FIRST estimate's (macroEnginesCore.js scoredPrint)
  const f1 = scoredPrint(c), arrow = f1.strength > 0 ? '▲' : f1.strength < 0 ? '▼' : f1.strength === 0 ? '=' : '';
  if (c.status === 'engine') {
    return `<td class="mecell me-eng${sel}" ${open} title="${esc(`${ccy} ${f.label}: no release with a consensus in the store; the engine reads ${sg(c.engine.score)} (latest level against its own history).`)}"><span class="muted mono" style="font-size:11px">level ${sg(c.engine.score)}</span></td>`;
  }
  if (isStopped(c)) {
    const eng = c.engine?.score != null ? ` · level ${sg(c.engine.score)}` : '';
    return `<td class="mecell me-stale${sel}" ${open} title="${esc(`${ccy} ${f.label}: no current print. The last ${c.event} in the store is ${c.actual} on ${dayY(c.ms)}, far past its ${c.cadence} cadence: the feed for it has stopped.${c.engine?.score != null ? ` The engine reads ${sg(c.engine.score)}${c.engine.asOf ? ` (as of ${String(c.engine.asOf).slice(0, 10)})` : ''}.` : ''}`)}"><div class="muted" style="font-size:11px;font-weight:600;max-width:150px;white-space:normal">${esc(stoppedText(c))}</div><div class="mono muted" style="font-size:11px">${esc(eng.replace(/^ · /, ''))}</div></td>`;
  }
  const dim = c.stale ? ' me-stale' : '';
  const faceCls = c.basis === 'consensus' ? '' : ' muted';
  const bg = f1.basis === 'consensus' ? heat(f1) : 'transparent', big = fin(f1.z) && Math.abs(f1.z) > 3;
  const bits = [f1.basis === 'consensus' && fin(f1.z) ? (big ? `z beyond ${f1.z > 0 ? '+' : '−'}3` : `z ${sg(f1.z, 1)}`) : c.basis === 'prior' ? 'vs prior' : c.basis === 'consensus' ? '' : 'no consensus', f1.firstEstimate ? 'first estimate' : '', c.official?.period ? `for ${c.official.period}` : ageText(ageOf(c))].filter(Boolean).join(' · ');
  const tip = `${ccy} ${f.label}: ${c.event} printed ${c.actual}${c.estimate != null ? ` against ${c.estimate} expected` : ''}${c.prev != null && !doubtfulPrior(c, c) ? ` (prior ${c.prev})` : ''}, ${when(c.ms)}.${c.next ? ` Next: ${c.next.event}, ${c.next.about ? 'about ' : ''}${when(c.next.ms)}.` : ''}${f1.firstEstimate ? ` Scored on the first estimate: ${f1.event} ${f1.actual} against ${f1.estimate} expected, ${when(f1.ms)}.` : ''}${big ? ` z is ${sg(f1.z, 1)}: this release usually misses by very little, so a small gap scores high.` : ''}${c.stale ? ' OLDER THAN ITS CADENCE: dimmed.' : ''}`;
  return `<td class="mecell${sel}${dim}" ${open} style="background:${bg}" title="${esc(tip)}"><div class="mono${faceCls}" style="font-weight:600">${esc(c.actual)}${tagOf(ccy, c) ? ` <span class="muted" style="font-size:10px;font-weight:400">${esc(tagOf(ccy, c))}</span>` : ''}</div><div class="mono" style="font-size:11px;color:var(--tx2);white-space:nowrap">${arrow ? `<b>${arrow}</b> ` : ''}${esc(bits)}</div></td>`;
}

/** The sparkline of the last six prints' values (an inline svg; a plain line, last point marked). */
export function sparkSvg(prints, w = 150, h = 34) {
  const v = [...(prints ?? [])].reverse().map(p => p.value).filter(fin);
  if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const pts = v.map((a, i) => [(i / (v.length - 1)) * (w - 8) + 4, h - 5 - ((a - lo) / span) * (h - 10)]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lx, ly] = pts.at(-1);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--gold)" stroke-width="1.5"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.6" fill="var(--gold)"/></svg>`;
}

/** Actual against expected, release by release, oldest to newest: a filled dot for the print, a ring for the consensus, a line between them for the miss. '' under two prints. */
export function dotsSvg(prints, w = 460, h = 150) {
  const p = [...(prints ?? [])].reverse().map(x => ({ ms: x.ms, a: x.value, e: x.estimate == null ? null : parseCalNumber(x.estimate), t: x.actual, et: x.estimate, z: x.z })).filter(x => fin(x.a));
  if (p.length < 2) return '';
  const all = p.flatMap(x => [x.a, x.e]).filter(fin), lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1, L = 46, R = 14, T = 20, B = 24;
  const X = i => L + (i / (p.length - 1)) * (w - L - R), Y = v => T + (1 - (v - lo) / span) * (h - T - B), txt = v => (Math.abs(v) >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(0)}K` : String(+v.toFixed(2)));
  const ax = [...new Set([hi, lo])].map(v => `<line x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 4"/><text x="${L - 6}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--tx3)">${escD(txt(v))}</text>`).join('');
  const marks = p.map((x, i) => `<g><title>${escD(`${dayY(x.ms)}: printed ${x.t}${x.e != null ? `, expected ${x.et}` : ', no consensus'}`)}</title>${fin(x.e) ? `<line x1="${X(i).toFixed(1)}" x2="${X(i).toFixed(1)}" y1="${Y(x.a).toFixed(1)}" y2="${Y(x.e).toFixed(1)}" stroke="var(--line3)" stroke-width="2"/><circle cx="${X(i).toFixed(1)}" cy="${Y(x.e).toFixed(1)}" r="4.5" fill="none" stroke="var(--tx3)" stroke-width="1.4"/>` : ''}<circle cx="${X(i).toFixed(1)}" cy="${Y(x.a).toFixed(1)}" r="3.4" fill="var(--gold)"/><text x="${X(i).toFixed(1)}" y="${h - 6}" text-anchor="${i === 0 ? 'start' : i === p.length - 1 ? 'end' : 'middle'}" font-size="9.5" fill="var(--tx3)">${escD(monS(x.ms))}</text></g>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px;display:block" role="img" aria-label="${escD(`last ${p.length} prints, actual against expected`)}">${ax}${marks}</svg>`;
}
/** A hole in the prints longer than the release's own rhythm: "no prints held between ..." rather than two rows a year apart that read as neighbours. */
const gapRow = (a, b, cadence) => (b && (a.ms - b.ms) / 864e5 > (cadence === 'quarterly' ? 150 : 55) ? `<tr><td colspan="5" class="muted" style="font-size:11px">no prints held between ${escD(dayY(b.ms))} and ${escD(dayY(a.ms))}: the calendar did not carry them</td></tr>` : '');
/** The period an engine's reading describes, from the first day of it: "Q3 2026", "Nov 2026". It printed that first day as the age ("181d old" for the newest quarter there is). */
const periodText = (asOf, quarterly) => { const m = /^(\d{4})-(\d{2})/.exec(String(asOf ?? '')); return !m ? '' : quarterly ? `Q${Math.ceil(+m[2] / 3)} ${m[1]}` : monY(Date.parse(`${m[1]}-${m[2]}-15`)); };
/** The euro-area cells whose ENGINE reads Germany's own series (js/worldEconomies.js); labour, growth and prices are the euro area's. */
const GERMAN_ENGINES = new Set(['ppi', 'pmi', 'retail', 'trade', 'confidence']);

/** The drawer under the table: last six prints, consensus, the engine's reading, the next release, the engine page. */
export function drawerHtml(p, ccy, famKey, esc = escD) {
  const f = FAMILY_BY_KEY[famKey], c = p?.cells?.[ccy]?.[famKey];
  if (!f || !c || c.status === 'none') return `<div class="muted" style="font-size:12px">${f ? `${esc(ccy)} ${esc(f.label)}: no feed.` : 'Pick a cell.'}</div>`;
  const e = c.engine;
  const engine = e ? `<div style="margin-top:8px"><span class="lbl">Engine reading</span> <span class="mono ${e.score > 0 ? 'up' : e.score < 0 ? 'dn' : ''}">${e.score == null ? '–' : sg(e.score)}</span> <span class="muted" style="font-size:12px">${e.discontinued ? `source discontinued (${esc(e.discontinued)})` : `the latest level against its own history, −1 to +1${e.asOf ? ` · for ${esc(periodText(e.asOf, famKey === 'gdp' || c.cadence === 'quarterly'))}, the newest period it holds` : ''}${e.stale ? ' · stale, left out of the composite' : ''}${ccy === 'EUR' && GERMAN_ENGINES.has(famKey) ? ' · reads Germany, not the euro area' : ''}`}</span></div>` : '<div class="muted" style="margin-top:8px;font-size:12px">No engine scores this family for this currency.</div>';
  const P = c.prints ?? [], shown = P.filter(x => !(ccy === 'CAD' && famKey === 'retail' && isAdvanceRow(x, P)));
  const rows = P.map((x, i) => `<tr><td class="mono">${esc(dayY(x.ms))}${shown.includes(x) ? '' : ' <span class="muted" style="font-size:10px">advance estimate of the next month</span>'}</td><td class="n mono">${esc(x.actual)}</td><td class="n mono muted">${esc(x.estimate ?? '–')}</td><td class="n mono muted"${doubtfulPrior(c, x) ? ` title="${esc(`the feed gives ${x.prev}, which does not fit a quarter-on-quarter series and looks like the figure on the year`)}"` : ''}>${esc(doubtfulPrior(c, x) ? '–' : x.prev ?? '–')}</td><td class="n mono ${x.z > 0 ? 'up' : x.z < 0 ? 'dn' : ''}">${fin(x.z) ? sg(x.z, 1) : '–'}</td></tr>${gapRow(x, P[i + 1], c.cadence)}`).join('');
  const noZ = P.some(x => !fin(x.z) && x.estimate != null && parseCalNumber(x.estimate) !== x.value);
  const notes = [P.some(x => doubtfulPrior(c, x)) ? 'A prior of “–” on a print is one the feed gives that does not fit a quarterly series.' : '', noZ ? 'z compares a miss with this release\'s usual miss; “–” means too few earlier prints, or a miss smaller than the usual one.' : '', famKey === 'gdp' ? 'Prior is the figure last published, often an earlier estimate of the same quarter.' : ''].filter(Boolean).join(' ');
  const oldItem = a => calendarDays(a.ms) > STALE_AFTER_DAYS[cadenceOf(a.event)];
  const also = (c.also ?? []).length ? `<div class="muted" style="font-size:12px;margin-top:6px">Also in this family: ${c.also.map(a => `${esc(a.event)} ${esc(a.actual)}${a.estimate != null ? ` vs ${esc(a.estimate)}` : ''} (${oldItem(a) ? `${esc(dayY(a.ms))}, old: not the current figure` : esc(day(a.ms))})`).join(' · ')}</div>` : '';
  const next = c.next ? `<span class="chip pur">next · ${esc(c.next.event)} · ${c.next.about ? 'about ' : ''}${esc(when(c.next.ms))}</span>` : '<span class="muted" style="font-size:12px">no release of this family on the calendar (it reaches five weeks ahead)</span>';
  return `<div class="ch" style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><b>${FLAG[ccy] ?? ''} ${esc(ccy)} · ${esc(f.label)}</b><span class="muted">${esc(c.event ?? '')}${!shownUnit(ccy, c) && tagOf(ccy, c) ? ` (${esc(tagOf(ccy, c))})` : ''}</span>${isStopped(c) ? `<span class="chip dn" title="the last print is far past this release's cadence: it is not the latest release">${esc(stoppedText(c))}</span>` : c.stale ? '<span class="chip gold">older than its cadence</span>' : ''}${shownUnit(ccy, c) ? `<span class="chip" title="the unit this release is quoted in">${esc(shownUnit(ccy, c))}</span>` : ''}${next}</div>
<div class="grid g2" style="margin-top:8px"><div class="scroll">${rows ? `<table><thead><tr><th>Release (newest first)</th><th class="n">Actual</th><th class="n">Expected</th><th class="n">Prior</th><th class="n">z</th></tr></thead><tbody>${rows}</tbody></table>${notes ? `<div class="muted" style="font-size:11px;margin-top:4px">${esc(notes)}</div>` : ''}` : `<div class="muted" style="font-size:12px">No release of this kind is on the calendars this site reads, so there are no prints to list; only the engine scores it.</div>`}${also}</div>
<div>${dotsSvg(shown)}${shown.length > 1 ? `<div class="muted" style="font-size:11px">last ${shown.length} prints, oldest to newest · filled dot = printed, ring = expected</div>` : ''}${engine}${ownerOnly(`<div style="margin-top:8px">${ownerLink(f.page, `the ${esc(f.label.toLowerCase())} engine page`, { target: '_blank' })}</div>`)}</div></div>`;
}

/** The whole panel. p = /api/macro-engines-board. Selecting a cell redraws only the drawer. */
export function boardHtml(p, esc = escD, evidence = null) {
  if (!p?.ok) return p?.error ? `<div class="sec"><h2>Macro engines</h2></div><div class="card muted">${esc(p.error)}</div>` : '';
  _p = p; _esc = esc;
  // no cell is opened for the reader: the Swiss growth history stood open under the grid on 31 Dec 2026
  const head = `<tr><th></th>${FAMILIES.map(f => `<th title="${esc(`engine: ${f.dim}`)}">${esc(f.label)}</th>${f.key === 'pmi' ? '<th title="the services survey, where the calendar carries one">Services PMI</th>' : ''}`).join('')}<th class="n" title="the composite on the Macro scorecard below">Composite</th></tr>`;
  const body = CCYS.map(ccy => {
    const cm = p.composite?.[ccy] ?? {};
    return `<tr><td class="n me-ccy"${ccy === 'EUR' ? ' title="Producer prices, PMI, retail, trade and confidence are scored from Germany\'s own series; growth, prices and labour are the euro area\'s"' : ''}><b>${FLAG[ccy] ?? ''} ${esc(ccy)}</b>${ccy === 'EUR' ? '<div class="muted" style="font-size:10.5px">largely German data</div>' : ''}</td>${FAMILIES.map(f => cellHtml(ccy, f, p.cells?.[ccy]?.[f.key], esc) + (f.key === 'pmi' ? cellHtml(ccy, { ...f, label: 'services survey' }, servicesCell(p.cells?.[ccy]?.pmi), esc).replace(' me-sel', '') : '')).join('')}<td class="n mono ${cm.composite > 0 ? 'up' : cm.composite < 0 ? 'dn' : ''}" title="${esc(cm.factorsTotal ? `${cm.factorsScored} of ${cm.factorsTotal} factors scored` : 'no composite')}">${fin(cm.composite) ? sg(cm.composite) : '–'}</td></tr>`;
  }).join('');
  const cov = CCYS.map(ccy => { const c = p.coverage?.[ccy]; return c ? `<b>${esc(ccy)}</b> ${c.surprise} with consensus${c.prior ? `, ${c.prior} vs prior` : ''}${c.engineOnly ? `, ${c.engineOnly} engine only` : ''}${c.none ? `, no feed: ${esc(c.missing.join(', '))}` : ''}${c.stopped?.length ? `, feed stopped: ${esc(c.stopped.join(', '))}` : ''}` : ''; }).filter(Boolean).join(' · ');
  // the pill reads the verdict in plain words; the sample and the registry detail stay in the hover (site review 2026-12-29: the pill printed
  // "UNDERPOWERED, N=54 FAMILY X PAIR CELLS, 40-583 RELEASE SESSIONS EACH (2016-2026-08-21) (SURVIVES REGISTRY FDR 10%, 2026-10-17)")
  const TAGW = { UNDERPOWERED: 'too few cases to call', VALIDATED: 'tested: holds', NULL: 'tested: no effect', CONTEXT: 'context' };
  const tagWord = evidence?.tag ? (TAGW[String(evidence.tag).split(/[,;( ]/)[0].toUpperCase()] ?? String(evidence.tag).split(/[,(]/)[0].toLowerCase()) : '';
  const tag = evidence?.tag ? `<span class="chip pur" title="${esc(`${evidence.tag}. ${evidence.result ?? ''}`)}">${esc(tagWord)}; size, not direction</span>` : '';
  return `<div class="sec"><h2>Macro engines</h2><span class="lbl">each currency's latest headline release against consensus · colour = the size of the surprise against that release's own history, in economic-strength terms · ${esc(p.scoredReleases ?? 0)} scored releases</span></div>
<div class="card"><div class="ch"><span class="lbl">Currency × indicator</span><span class="r"><span class="chip">context, not a signal</span> ${tag}</span></div>
<div class="scroll"><table class="metab" style="min-width:860px"><thead>${head}</thead><tbody>${body}</tbody></table></div>
<div class="legend" style="margin-top:8px;display:flex;flex-wrap:wrap;gap:4px 16px;font-size:12px;color:var(--tx2)"><span><i style="display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-2px;margin-right:5px;background:rgba(var(--uprgb),.45)"></i>stronger than expected</span><span><i style="display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-2px;margin-right:5px;background:rgba(var(--dnrgb),.45)"></i>weaker than expected</span><span>${inTheme('for prices green = higher than expected, red = lower')} · ▲ ▼ = beat or miss · z = surprises of this release's usual size · dimmed = older than the release's cadence · "feed stopped" = no print for over twice its cadence, so the old print is not shown as current · the small unit (m/m, y/y, q/q) is the release's own · "vs prior" = no consensus published · "level" = no release with a consensus is held, so the figure is the latest level against its own history, −1 to +1 · – = no feed</span></div>
<div id="me-drawer" class="card" style="margin-top:10px;background:var(--bg2)">${_sel ? drawerHtml(p, _sel.ccy, _sel.fam, esc) : '<span class="muted">Click a cell for the last six prints, the engine reading and the next release.</span>'}</div>
<p class="muted" style="font-size:12px;margin:8px 0 0">Coverage: ${cov}. Colour is the sign of the surprise (unemployment, claims and trade deficits are inverted, so ${inTheme('green')} always means a stronger economy than expected); it says nothing about which way a market moves. Release days are wider than ordinary days, but the desk's test does not support scaling that by the size of the surprise (too few cases to call), and it has found no direction in it.</p></div>
<style>.metab td.mecell{cursor:pointer;min-width:84px;vertical-align:top;border:1px solid var(--line)}.metab td.me-none{cursor:default;text-align:center;opacity:.55}.metab td.me-stale{opacity:.5}.metab td.me-sel{outline:2px solid var(--pur);outline-offset:-2px}.metab td.me-eng{background:var(--purbg)}.metab th{white-space:nowrap}</style>`;
}

/** The biggest recent surprise, so the drawer is open at rest. */
export function defaultPick(p) {
  let best = null;
  for (const ccy of CCYS) for (const f of FAMILIES) {
    const c = p?.cells?.[ccy]?.[f.key];
    if (!c || c.status !== 'surprise' || c.stale || isStopped(c)) continue;
    const score = (fin(c.z) ? Math.abs(c.z) : 0) - (c.ageDays ?? 0) / 30;
    if (!best || score > best.score) best = { ccy, fam: f.key, score };
  }
  return best ? { ccy: best.ccy, fam: best.fam } : null;
}

/** Click handler (registered on globalThis by terminalTabs.js): select a cell, redraw the drawer and the outline only. */
export function pick(ccy, fam, doc = globalThis.document) {
  _sel = { ccy, fam };
  if (!doc) return _sel;
  const d = doc.getElementById('me-drawer'); if (d && _p) d.innerHTML = drawerHtml(_p, ccy, fam, _esc);
  doc.querySelectorAll('.metab td.mecell.me-sel').forEach(el => el.classList.remove('me-sel'));
  doc.querySelectorAll('.metab td.mecell').forEach(el => { if (el.getAttribute('onclick') === `ttMacroPick('${ccy}','${fam}')`) el.classList.add('me-sel'); });
  return _sel;
}
