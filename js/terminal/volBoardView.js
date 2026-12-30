/**
 * Desk Terminal, Macro tab: "The fear complex" (HTML). Numbers from js/volBoardCore.js (/api/vol-board); drawings from boardViz.js. Tokens only.
 *
 * Reading rules kept visible: a stressed curve means a WIDER week (vix-inversion, vol-curve-front: range, not direction); fear that has run ahead of
 * the index has tended to give back about 7% of VIX over a month (vvix-ratio-range: a vol read, not an index call); skew-fade is NULL. Dear vol is
 * not a sell signal and cheap vol is not a buy: the board shows where each reading sits in its own history.
 */
import { ordinal } from './ordinal.js';
import { dayMon } from '../creditWords.js';
import { describeVol } from '../volBoardCore.js';
import { radar, arcGauge, glowLine, stateStrip, esc, fin } from './boardViz.js';
import { chipFor } from './corrEvidence.js';
import { ownerLink, ownerOnly } from './links.js';
import { zBar } from './creditLiquidityView.js';
import { dailyChip } from './timeframePills.js';
import { tileChip } from './dataAge.js';
import { cardFold } from './macroSubtabs.js';

const sg = (v, d = 1) => (!fin(v) ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);

const newestOf = vb => vb.gauges.map(g => g.asOf).filter(Boolean).sort().at(-1) ?? '';
function radarCard(vb) {
  const axes = vb.gauges.filter(g => g.pct5y != null).map(g => ({ label: g.label, pct: g.pct5y }));
  const rows = vb.gauges.map(g => `<tr title="${esc(g.what)}"><td><b>${esc(g.label)}</b></td><td class="n mono">${g.last}</td><td class="n mono ${g.pct5y >= 90 ? 'gold' : ''}">${g.pct5y ?? '–'}</td><td class="n mono" title="${esc(g.chg20From ? `from ${g.chg20FromValue} on ${g.chg20From} to ${g.last} on ${g.asOf}: 20 of its own closes, the window Insight uses` : `over ${g.chg20Window ?? '20 calendar days'}, to ${g.asOf ?? ''}`)}">${sg(g.chg20Pct, 0)}%</td><td class="n mono muted" style="font-size:11px${g.asOf && g.asOf < newestOf(vb) ? ';color:var(--gold)' : ''}">${esc(dayMon(g.asOf))}${g.asOf && g.asOf < newestOf(vb) ? ' · older' : ''}</td></tr>`).join('');
  return `<div class="card"><div class="ch"><span class="lbl">Where each reading sits in its own history</span><span class="r muted">radius = five-year percentile</span></div>
<div class="bv-two" style="grid-template-columns:minmax(240px,320px) minmax(0,1fr);align-items:start"><div>${radar({ axes })}</div>
<div class="scroll"><table><thead><tr><th>Reading</th><th class="n">Now</th><th class="n" title="percentile of five years. The state rows at the top of the tab rank the VIX against one year, so their figure differs">5y pct</th><th class="n" title="the change over 20 of each index's own closes (20 sessions), the same window as Insight; a board still on the older 20-calendar-day window says so here. Hover a figure for its dates">${vb.gauges.every(g => g.chg20Window === '20 sessions') ? '20 sessions' : '20 cal. days'}</th><th class="n" title="the date of the close in the Now column">close</th></tr></thead><tbody>${rows}</tbody></table></div></div>
<p class="muted bv-note">The dashed ring is the middle of each reading's own five-year range (the 50th percentile); a gold vertex is past the 90th. Dear is not a sell and cheap is not a buy: this says how much protection costs against its own past, nothing about what happens next. The state rows at the top of the tab rank the VIX against one year, not five, so the two percentiles differ. <span title="retired: CME CVOL feed frozen since 21 Aug 2026 (the EUR/USD implied vol and skew export; its last print is dated 2026-08-20). It is not used on this board." style="text-decoration:underline dotted">One retired feed</span> is not on this board.</p></div>`;
}

function termCard(vb) {
  const t = vb.term; if (!t) return '';
  const gauge = arcGauge({ value: Math.max(0.7, Math.min(1.3, t.ratio)), min: 0.7, max: 1.3, label: 'VIX over VIX3M', sub: `as of ${t.asOf}`, w: 260,
    zones: [{ from: 0.7, to: 0.9, tone: 'up' }, { from: 0.9, to: 1, tone: 'flat' }, { from: 1, to: 1.3, tone: 'dn' }], ticks: [{ v: 0.8, label: '0.8' }, { v: 1, label: '1.0' }, { v: 1.2, label: '1.2' }] });
  const vix = vb.gauges.find(g => g.id === 'VIX');
  return `<div class="card"><div class="ch"><span class="lbl">The VIX curve</span><span class="r">${dailyChip('daily closes')} <span class="chip ${t.inverted ? 'dn' : 'up'}">${t.inverted ? 'inverted' : 'not inverted'}</span></span></div>
<div class="bv-two"><div>${gauge}</div><div>${glowLine(t.spark, { w: 300, h: 80, from: 'one year ago', to: dayMon(t.histAsOf ?? t.asOf), tone: 'var(--gold)', label: 'VIX over VIX3M over one year', unit: 'x' })}<div class="bv-cap">VIX over VIX3M · one year${t.histAsOf ? ` to ${esc(t.histAsOf)} (the dial is the close of ${esc(t.asOf)})` : ''}</div>${vix ? glowLine(vix.spark, { w: 300, h: 66, from: 'one year ago', to: dayMon(vix.asOf), tone: 'var(--pur2)', label: 'VIX over one year' }) : ''}<div class="bv-cap">VIX · one year</div></div></div>
<p class="muted bv-note">Above 1.0 the front is dearer than the three-month: near-term fear above medium-term. After a first day of inversion the next week has run wider (range, not direction). A rising ratio below 1 is the curve flattening toward that line.</p></div>`;
}

function tilesCard(vb) {
  const tiles = vb.gauges.map(g => `<div class="bv-tile"><div class="bv-th"><b>${esc(g.label)}</b><span class="mono ${g.pct5y >= 90 ? 'gold' : ''}">${g.last}</span></div>${glowLine(g.spark, { w: 220, h: 58, from: '1y ago', to: dayMon(g.asOf), tone: g.pct5y >= 90 ? 'var(--gold)' : 'var(--pur2)', label: `${g.label} over one year` })}<div class="muted bv-tn">${ordinal(g.pct5y ?? '–')} of 5y · ${fin(g.high?.value) ? `high ${Math.round(g.high.value * 10) / 10} (${esc(String(g.high.date ?? '').slice(0, 4))})` : ''}</div></div>`).join('');
  return `<div class="card"><div class="ch"><span class="lbl">The year in each reading</span><span class="r muted">${dailyChip('daily closes')} closes, about every third day</span></div><div class="bv-tiles">${tiles}</div></div>`;
}

// the markets the desk trades most, by name, with the estimate as an average day: a year's figure over the square root of 252 sessions
const CORE7 = [['EURUSD', 'EUR/USD'], ['GBPUSD', 'GBP/USD'], ['USDJPY', 'USD/JPY'], ['AUDUSD', 'AUD/USD'], ['GOLD', 'Gold'], ['NQ', 'Nasdaq 100'], ['SPX500', 'S&P 500']];
function realisedCard(vb) {
  const r = vb.realised; if (!r?.n) return '';
  const cells = stateStrip(r.rows.map(x => ({ tone: x.pct >= 90 ? 'gold' : x.pct >= 60 ? 'pur' : x.pct <= 10 ? 'flat' : null, title: `${x.sym}: the forecaster's daily vol at the ${ordinal(x.pct)} percentile of its own history (${x.ann}% a year)` })), { cell: 10, gap: 2 });
  const top = r.rows.slice(0, 6).map(x => `${esc(x.sym)} ${x.pct}`).join(' · '), bot = r.rows.slice(-6).reverse().map(x => `${esc(x.sym)} ${x.pct}`).join(' · ');
  return `<div class="card"><div class="ch"><span class="lbl">The forecaster's volatility, ${r.n} markets, against their own history</span><span class="r muted">hottest left</span></div>${cells}
<div class="bv-legend"><span><i class="bv-dot" style="background:var(--gold)"></i>above the 90th</span><span><i class="bv-dot" style="background:var(--pur2)"></i>60th to 90th</span><span><i class="bv-dot" style="background:var(--line2)"></i>below the 10th</span></div>
${(() => { const by = Object.fromEntries(r.rows.map(x => [x.sym, x])), on = CORE7.filter(([k]) => fin(by[k]?.ann)); return on.length ? `<table style="margin-top:8px"><thead><tr><th>Market</th><th class="n" title="against its own history">Percentile</th><th></th><th class="n">Estimate, % a year</th><th class="n" title="the yearly figure over the square root of 252">A typical day</th></tr></thead><tbody>${on.map(([k, n]) => { const x = by[k]; return `<tr><td><b>${esc(n)}</b></td><td class="n mono">${x.pct}</td><td style="width:30%"><div style="height:6px;background:var(--bg3);border-radius:3px"><i style="display:block;height:6px;border-radius:3px;width:${Math.max(1, Math.min(100, x.pct))}%;background:${x.pct >= 90 ? 'var(--gold)' : 'var(--pur2)'}"></i></div></td><td class="n mono">${(+x.ann).toFixed(1)}%</td><td class="n mono">±${(x.ann / Math.sqrt(252)).toFixed(2)}%</td></tr>`; }).join('')}</tbody></table>${(() => { const v = vb.gauges.find(g => g.id === 'VIX'), s = by.SPX500; return v && s && Math.abs(s.ann - v.last) >= 3 ? `<p class="bv-note">The desk's S&amp;P 500 estimate (${(+s.ann).toFixed(1)}% a year) is ${s.ann > v.last ? 'above' : 'below'} the VIX (${v.last}). They are different measures: the estimate is built from how far past days have travelled, the VIX is what options charge for the next month.</p>` : ''; })()}` : ''; })()}<p class="muted bv-note"><b>Hottest:</b> ${top}.<br><b>Quietest:</b> ${bot}. Hover a cell for the market. A hot market's day lines run wide, a quiet one's narrow; it is size, not direction.</p></div>`;
}

function skewCard(vb) {
  const s = vb.skew; if (!s?.rows?.length) return '';
  const top = Math.max(4, ...s.rows.map(r => Math.abs(+r.rr)).filter(fin)), rows = s.rows.map(r => zBar(r.tenor && r.tenor !== '1m' ? `${r.pair} (${r.tenor === '1w' ? '1 week' : '3 months'})` : r.pair, r.rr, { max: top, hot: 'up', cool: 'dn', title: r.lean ?? '' }) + (r.lean ? `<div class="muted" style="font-size:11px;margin:-4px 0 6px">${esc(r.lean)}</div>` : '')).join('');
  return `<div class="card"><div class="ch"><span class="lbl">Options skew · 25-delta risk reversal, 1 month unless a row names another</span><span class="r muted">${tileChip('options-skew', { ageH: s.ageH, asOf: s.asOf })}</span></div>${rows}
<p class="muted bv-note">In vol points: call vol minus put vol, as on every panel of the site. Positive = calls on the pair cost more than puts (protection against a rise dearer); negative = puts dearer. From the laptop's IBKR futures-options pull: when the laptop is off this is the last copy, and the age is shown. The longest bar is ${top.toFixed(1)} points. Share indices nearly always carry dearer puts, so their minus sign alone is not news. Trading against a skew extreme was tested and had no edge.</p></div>`;
}

/** The whole board. vb = /api/vol-board. */
export function boardHtml(vb, extra = {}) {
  const lines = extra.lines ?? {};
  const head = `<div class="sec"><h2>The fear complex</h2><span class="lbl">implied vol, tail pricing and the VIX curve against their own history, forecast vol by market and FX skew · size, never direction</span></div>`;
  if (!vb?.ok) return `<div class="sfc" data-surface="panel.macro.vol">${head}<div class="card"><p class="muted">${esc(vb?.error ?? 'not loaded yet')}.</p></div></div>`;
  const say = describeVol(vb);
  const ev = [
    chipFor('vix-inversion', 'VIX above VIX3M and the next week: wider, not directional.', undefined, { name: 'VIX curve inverted, next week' }),
    chipFor('vol-curve-front', 'The front of the S&P vol curve and whether the production range lines are too tight or too wide: range passes, trades fail.', undefined, { name: 'Front of the S&P vol curve and range width' }),
    chipFor('vvix-ratio-range', 'Fear that has run ahead of the index and VIX over the next month: a vol read, not an index call.', undefined, { name: 'Fear ahead of the index, next month' }),
    chipFor('iv-forecast', 'Implied vol against realised: the implied number carries information.', undefined, { name: 'Implied against realised vol' }),
    chipFor('skew-fade', 'Fading a skew extreme: tested, null.', undefined, { name: 'Fading a skew extreme' }),
  ].filter(Boolean).join('');
  const stamp = `<div class="bv-stamp"><span class="lbl">Evidence Book</span>${ev}<span class="muted">Where vol has been tested it changed how wide the move runs; none of it has been shown to call direction, so dear or cheap vol is never turned into a lean.</span></div>`;
  const links = ownerOnly(` ${ownerLink('surface-lab.html', 'Surface Lab (3D vol surfaces)')} · ${ownerLink('vix-calculus.html', 'VIX calculus page')}.`);
  return `<div class="sfc" data-surface="panel.macro.vol">${head}
${say ? `<div class="card bv-say"><p>${esc(say)}</p></div>` : ''}
<div class="grid g2" style="margin-top:14px;align-items:start"><div>${radarCard(vb)}${(t => (t ? `<div style="margin-top:14px">${t}</div>` : ''))(termCard(vb))}</div>${skewCard(vb)}</div>
${cardFold('voltiles', 'The year in each reading: a line for every gauge above', tilesCard(vb), lines.voltiles ?? '')}${cardFold('volrealised', "The forecaster's volatility, 51 markets · same figures as the Volatility row at the top", realisedCard(vb), lines.volrealised ?? '')}
<p class="muted bv-note" style="margin-top:8px">${links}</p>${stamp}</div>`;
}
