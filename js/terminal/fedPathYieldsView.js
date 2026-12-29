/**
 * Desk Terminal, Macro tab: "The Fed path against the yields" (HTML). The numbers come from js/fedPathYieldsCore.js; this file
 * only lays them out, with the terminal's own classes (.sec .card .grid .lbl .mono .n .chip .muted .up .dn) and tokens only
 * (js/terminal/themeTokens.test.mjs forbids a hard-coded colour).
 *
 * Direction colours follow the neighbouring Fed-path and Rates cards: a priced hike is green, a priced cut red. Yield changes carry
 * a sign and no colour (a rising yield is neither good nor bad). Wording is "priced", never "forecast"; the board says what it is
 * not (a signal) and why (the 15-minute lead is a banked null, no daily test exists).
 */
import { fedPathYields, atlantaWindows } from '../fedPathYieldsCore.js';
import { tileChip } from './dataAge.js';
import { chipFor } from './corrEvidence.js';
import { ownerLink, ownerOnly } from './links.js';
import { pathRibbonSvg, curveSvg, flowSvg } from './fedPathYieldsViz.js';

const defEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bp = v => (v == null || !Number.isFinite(+v) ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}bp`);
const pc = v => (v == null || !Number.isFinite(+v) ? '–' : `${Math.round(v * 100)}%`);

/** The matrix: rows = what moved, columns = the three chain windows. */
function matrix(res, esc) {
  const W = res.windows;
  const rows = [
    { l: '2Y yield, since the date in the column head', always: true, fn: w => bp(w.y2) },   // not the curve card's 20D (20 sessions): this is from the day the earlier futures strip was taken
    { l: '2s10s slope', always: true, fn: w => bp(w.s2s10) },
    { l: '10Y yield', always: true, fn: w => bp(w.y10) },
    ...[...new Set(W.flatMap(w => (w.horizons ?? []).map(x => x.meeting)))].sort().map(d => ({ l: `Priced fed funds after the ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })} meeting`, fn: w => { const x = w.horizons?.find(z => z.meeting === d) ?? null; return x ? `${x.agoRateAfter != null ? bp(x.dBp) : '–'}${x.thin ? ' <span class="chip gold" title="a contract on the way to this meeting traded almost nothing">thin</span>' : ''}` : '–'; }, cls: w => { const x = w.horizons?.find(z => z.meeting === d); return x?.dBp > 0 ? 'up' : x?.dBp < 0 ? 'dn' : ''; } })),
    { l: 'Futures path accounts for (of the 2Y)', fn: w => w.unsteady ? `<span title="depends on which contract the strip stops at, so the 2Y is not split">${bp(w.unsteady[0])} to ${bp(w.unsteady[1])}</span>` : `${bp(w.path)}${w.share != null ? ` <span class="muted">${pc(w.share)}</span>` : ''}` },
    { l: 'Not explained by the strip', fn: w => bp(w.remainder) },
  ];
  const body = rows.map(r => `<tr><td>${esc(r.l)}</td>${W.map(w => (w.available || r.always
    ? `<td class="n mono ${typeof r.cls === 'function' ? r.cls(w) : ''}">${r.fn(w)}</td>`
    : `<td class="n muted" title="${esc(w.reason ?? '')}">n/a</td>`)).join('')}</tr>`).join('');
  const heads = W.map(w => `<th class="n">${esc(w.label)}${w.available ? `<div class="muted" style="font-weight:400;font-size:10px">from ${esc((w.yFrom ?? w.agoAsOf).slice(5))}${w.yFrom && w.yFrom !== w.agoAsOf ? ` (strip ${esc(w.agoAsOf.slice(5))})` : ''}</div>` : ''}</th>`).join('');
  return `<div class="scroll"><table><thead><tr><th>Change over the window</th>${heads}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** The Atlanta Fed window odds. A 3-month AVERAGE over a forward WINDOW; never relabelled as a meeting. */
function atlantaCard(a, esc) {
  if (!a?.rows?.length) return '';
  const dl = v => (v == null ? '–' : `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}pp</span>`);
  const rows = a.rows.map(r => `<tr><td class="mono">${esc(r.ref)}</td>
<td class="n mono" style="min-width:150px"><span style="display:inline-block;height:8px;width:${Math.max(2, Math.min(100, r.hike ?? 0)) * 0.9}px;background:var(--up);opacity:.55;border-radius:2px;vertical-align:middle;margin-right:6px"></span>${r.hike != null ? `${r.hike.toFixed(1)}%` : '–'}</td>
<td class="n mono">${dl(r.d1)}</td><td class="n mono">${dl(r.w1)}</td><td class="n mono">${dl(r.m1)}</td><td class="n mono muted">${r.cut != null ? `${r.cut.toFixed(1)}%` : '–'}</td></tr>`).join('');
  return `<div class="card"><div class="ch"><span class="lbl">Atlanta Fed window odds · rate above the current range</span><span class="r muted">${esc(a.asOf ?? '')}${a.ageDays != null && a.ageDays > 4 ? ` <span class="chip gold">${a.ageDays}d old</span>` : ''}</span></div>
<div class="scroll"><table><thead><tr><th>Window starts</th><th class="n">Above now</th><th class="n">1 day</th><th class="n">1 week</th><th class="n">1 month</th><th class="n">Below now</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted" style="font-size:12px">The probability that the 3-month <b>average</b> rate over each forward <b>window</b> ends above the current target range${a.currentRange ? ` (${esc(a.currentRange)})` : ''}, from CME three-month SOFR options. These are windows, not FOMC meetings: the per-meeting numbers above come from fed funds futures and will differ by a few points. Changes are percentage points.</p></div>`;
}

/**
 * The whole board. fp = /api/fed-path, rb = /api/rates-board, tp = /api/term-premium (optional).
 * h = { esc, core } from the page; the default makes it testable on its own. core (CORE BRAIN, 2026-12-03) = /api/core/cb-pricing data.banks (the page
 * passes cbSummaryCore.coreBanksOf(/api/cb-pricing)): the priced path reads the core, not the second fed funds pull (fedPathYieldsCore.fedPathYields).
 */
export function boardHtml(fp, rb, tp, h = {}, now = Date.now()) {
  const esc = h.esc ?? defEsc;
  const res = fedPathYields({ fp, board: rb, tp, now, ...('core' in h ? { core: h.core } : {}) });
  const head = `<div class="sec"><h2>The Fed path against the yields</h2><span class="lbl">does the priced policy path move the 2Y, the curve and the 10Y? · same dates for both · context, not a signal</span></div>`;
  if (!res.ok) return `${head}<div class="card"><p class="muted">${esc(res.error ?? 'not loaded')}. The curve and policy board above stand on their own.</p></div>`;
  const avail = res.windows.filter(w => w.available);
  const sentences = avail.map(w => `<div style="margin:4px 0;display:flex;gap:8px;align-items:baseline"><span class="chip" style="min-width:34px;text-align:center;flex:none">${esc(w.label)}</span><span>${esc(w.sentence ?? '')}</span></div>`).join('');
  const missing = res.windows.filter(w => !w.available).map(w => `${esc(w.label)}: ${esc(w.reason)}`).join(' · ');
  const ev = [chipFor('stir-wide-scan', 'The Fed-path slope led EURUSD, DAX, silver and AUD by 15 minutes to 2 hours in discovery; on untouched data it was below one spread.')].filter(Boolean).join('').replace(/<span class="chip/g, '<span style="white-space:normal;font-size:9.5px" class="chip');
  const stamp = `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)"><span class="lbl">Evidence Book</span>${ev}<span class="muted" style="font-size:11.5px">Context, not a signal. The 15-minute lead is a banked null and no daily repricing is tested; this lays the priced path beside the yields and says nothing about what comes next.</span></div>`;
  const link = ownerOnly(` ${ownerLink('fed-path.html', 'Fed path page')}.`);
  const p = res.proxy;
  const proxyLine = p.proxy != null && p.strip != null
    ? `<div class="muted" style="font-size:12px;margin-top:8px"><b>Two measures of policy priced in:</b> the 2Y less fed funds says ${p.proxy >= 0 ? '+' : '−'}${Math.abs(p.proxy).toFixed(1)} steps; the futures strip says ${p.strip >= 0 ? '+' : '−'}${Math.abs(p.strip).toFixed(1)} (${esc(p.stripLabel ?? '')}): ${p.diverges ? '<span class="chip gold">diverge</span> ' : ''}${esc(p.note)}.</div>` : '';
  const notes = res.notes.length ? `<div class="muted" style="font-size:12px;margin-top:6px">${res.notes.map(n => esc(n[0].toUpperCase() + n.slice(1))).join('. ')}.</div>` : '';
  const term = res.term?.chg20d != null ? ` The Kim-Wright 10-year term premium is ${res.term.value}% (${bp(res.term.chg20d)} in 20 days).` : '';
  const card = `<div class="card"><div class="ch"><span class="lbl">Priced path and yields, same dates</span><span class="r muted">strip ${esc(res.asOf)} ${tileChip('fed-path-zq', { ageH: res.ageDays != null ? res.ageDays * 24 : null, asOf: res.ageDays == null ? res.asOf : null })}</span></div>
${avail.length ? `<div style="font-size:13.5px;line-height:1.5;margin-bottom:10px">${sentences}</div>` : ''}
${matrix(res, esc)}
${missing ? `<div class="muted" style="font-size:12px;margin-top:6px">Not shown: ${missing}.</div>` : ''}
${proxyLine}${notes}
<p class="muted" style="font-size:12px;margin-top:8px">On this card 1D, 5D and 20D are the futures archive's own spans, 1, 7 and 28 calendar days, and each column head carries the date its earlier strip was taken; the yields are measured from that same date so the path and the yields cover the same days. They are therefore not the site's 5-day and 20-day yield changes (5 and 20 trading sessions, on the Rates overnight card and the curve card), and can differ from them. "The futures path accounts for" is the change in the average policy rate priced over the next two years (the 2Y's horizon), taking the strip as far as its liquid contracts and holding the last liquid rate flat; it is an approximation, not a decomposition. What the strip does not explain can be term premium, policy past the strip, or two sources read at different hours; this card cannot tell them apart. The yields start on the day the earlier strip was taken and end at their last daily print. A priced hike is red, a priced cut green; yields carry no colour.${esc(term)}${link}</p>${stamp}</div>`;
  // the drawings: the priced path as a ribbon, the curve with a switchable ghost, the 2Y split as a flow (js/terminal/fedPathYieldsViz.js)
  const ribbon = pathRibbonSvg(res, res.zq ?? fp.zq), curve = curveSvg(rb), flow = flowSvg(res);
  const vizCards = `${ribbon || curve ? `<div class="grid g2">${ribbon ? `<div class="card"><div class="ch"><span class="lbl">The priced path · fed funds after each meeting</span><span class="r muted">solid = liquid contracts, dashed = held flat</span></div>${ribbon}</div>` : ''}${curve ? `<div class="card"><div class="ch"><span class="lbl">The curve · now against the pill's date</span><span class="r muted">${esc(rb.asOf ?? '')}</span></div>${curve}</div>` : ''}</div>` : ''}${flow ? `<div class="card" style="margin-top:14px"><div class="ch"><span class="lbl">Where the 2Y's move came from</span><span class="r muted">the futures path against the rest</span></div>${flow}</div>` : ''}`;
  return `<div class="sfc" data-surface="panel.macro.fedyields">${head}${vizCards}<div class="grid g2" style="margin-top:14px">${card}${atlantaCard(atlantaWindows(fp), esc)}</div></div>`;
}
