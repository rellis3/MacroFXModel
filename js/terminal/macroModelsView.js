/**
 * Desk Terminal, Macro tab: three institutional macro boards (HTML only; the numbers come from the pure cores).
 *   totHtml     Terms of trade per commodity currency   (/api/tot-board,    js/termsOfTradeCore.js)      Markets & FX
 *   fciHtml     Financial conditions by region          (/api/fci-board,    js/financialConditionsCore.js) Credit & liquidity
 *   taylorHtml  Central-bank reaction function (Taylor) (/api/taylor-board, js/taylorRuleCore.js)        Rates & central banks (a fold)
 * Each returns '' while its feed has not landed (never a spinner) and says so in its own card when the feed failed. Terminal tokens only
 * (themeTokens.test.mjs forbids a hard-coded colour). Tables scroll inside their own box on a phone (.scroll).
 */
import { esc, fin } from './boardViz.js';
import { bpWhole } from './bpRound.js';
import { inflationWhen } from '../core/realTen.js';

const sg = (v, d = 1) => (!fin(v) ? '–' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);
const nf = (v, d = 2) => (!fin(v) ? '–' : (+v).toFixed(d));
const pc = v => (!fin(v) ? '–' : `${Math.round(+v * 100)}%`);
const tone = (v, hot = 'dn', cool = 'up', band = 0.5) => (!fin(v) ? '' : +v > band ? hot : +v < -band ? cool : '');
/** an inline text colour (the terminal has no global .gold text class): gold above +band, purple below -band */
const ink = (v, band) => (!fin(v) ? '' : +v > band ? ' style="color:var(--gold)"' : +v < -band ? ' style="color:var(--pur2)"' : '');
const failCard = (title, p) => `<div class="card"><div class="ch"><span class="lbl">${esc(title)}</span></div><p class="muted" style="font-size:12px">${esc(p?.error ?? 'did not load')}.</p></div>`;
const S = 'font-size:12px';
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "29 Dec, 17:30 UTC" from an ISO time; a bare date gives the day alone. */
const stamp = t => { const m = /^\d{4}-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(String(t ?? '')); return m ? `${+m[2]} ${MON3[+m[1] - 1]}${m[3] ? `, ${m[3]} UTC` : ''}` : ''; };

/** Two normalised series as one small drawing: the basket (purple) and the currency (gold). pts = [{tot, fx}]. */
export function pairSpark(pts, { w = 120, h = 30 } = {}) {
  const a = (pts ?? []).filter(p => fin(p.tot) && fin(p.fx)); if (a.length < 3) return '';
  const all = a.flatMap(p => [p.tot, p.fx]), lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const x = i => ((i / (a.length - 1)) * (w - 4) + 2).toFixed(1), y = v => (2 + (1 - (v - lo) / span) * (h - 4)).toFixed(1);
  const path = k => a.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p[k])}`).join('');
  return `<svg class="bv-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="the basket and the currency, both as z-scores over three years"><path d="${path('tot')}" fill="none" stroke="var(--pur2)" stroke-width="1.5"/><path d="${path('fx')}" fill="none" stroke="var(--gold)" stroke-width="1.5"/></svg>`;
}
/** A one-series drawing (the FCI history). */
function lineSpark(vals, { w = 110, h = 26 } = {}) {
  const v = (vals ?? []).filter(fin); if (v.length < 3) return '';
  const lo = Math.min(0, ...v), hi = Math.max(0, ...v), span = hi - lo || 1, x = i => ((i / (v.length - 1)) * (w - 4) + 2).toFixed(1), y = a => (2 + (1 - (a - lo) / span) * (h - 4)).toFixed(1);
  return `<svg class="bv-svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="the index over the last year, weekly"><line x1="2" x2="${w - 2}" y1="${y(0)}" y2="${y(0)}" stroke="var(--line2)" stroke-dasharray="2 2"/><path d="${v.map((a, i) => `${i ? 'L' : 'M'}${x(i)},${y(a)}`).join('')}" fill="none" stroke="var(--pur2)" stroke-width="1.5"/></svg>`;
}

// ── 1. Terms of trade ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The weights tooltip for one currency: each part's fixed and renormalised weight, its series and last date; the source line. */
export function weightsTip(r) {
  const lines = (r.parts ?? []).map(p => p.held
    ? `${p.label} ${p.w}% → ${Math.round(p.wNorm * 1000) / 10}% (${p.seriesLabel ?? ''}${p.lastDate ? `, last ${p.lastDate}` : ''})`
    : `${p.label} ${p.w}%: no series (${p.why ?? 'not held'})`);
  return [`${r.name ?? r.ccy} export basket, fixed weights → renormalised over the priced parts`, ...lines, `Source: ${r.source ?? ''}.`].join('\n');
}
export function totHtml(p) {
  if (p === undefined) return '';
  const title = 'Terms of trade: the commodity currencies against their export baskets';
  if (!p?.ok) return failCard(title, p);
  const rows = (p.rows ?? []).map(r => {
    const tip = esc(weightsTip(r)), cov = `<span class="chip ${r.coverage >= 0.8 ? 'up' : r.coverage >= 0.6 ? 'gold' : 'dn'}" title="${tip}">${pc(r.coverage)}</span>`;
    if (!r.ok) return `<tr><td title="${tip}"><b>${esc(r.ccy)}</b></td><td>${cov}</td><td colspan="9" class="muted" style="${S}">${esc(r.error ?? 'no reading')}</td></tr>`;
    return `<tr><td title="${tip}"><b>${esc(r.ccy)}</b><div class="muted" style="font-size:10.5px">${esc(r.fxSym?.replace('_', '/') ?? '')}</div></td><td>${cov}${r.monthlyShare > 0 ? `<div class="muted" style="font-size:10.5px" title="the share of the priced basket that is a monthly IMF price (moves in steps)">${pc(r.monthlyShare)} monthly</div>` : ''}</td>
<td class="n mono" title="100 on ${esc(r.from)}">${nf(r.index, 1)}</td><td class="n mono">${sg(r.chg1m)}%</td><td class="n mono">${sg(r.chg3m)}%</td><td class="n mono">${sg(r.chg12m)}%</td>
<td class="n mono ${tone(r.z, 'up', 'dn', 1)}" title="against the trailing ${r.zWindow} sessions">${sg(r.z, 2)}</td><td class="n mono">${sg(r.corr60, 2)}</td><td class="n mono">${sg(r.corr250, 2)}</td>
<td class="n mono"${ink(r.gapZ, 1)} title="currency z less basket z over the same three years: positive = the currency is rich against its basket">${sg(r.gapZ, 2)}</td><td>${pairSpark(r.spark)}</td></tr>`;
  }).join('');
  // every gap on one side at once is the dollar leg, not four baskets (review 2026-12-29: all four stood between -2.3 and -3.4 and the card did not say so)
  const gs = (p.rows ?? []).filter(r => r.ok && fin(r.gapZ)).map(r => r.gapZ), oneWay = gs.length > 2 && (gs.every(g => g < -1) || gs.every(g => g > 1));
  const usd = oneWay ? `<p style="font-size:12.5px;margin:8px 0 0"><b>All ${gs.length} read ${gs[0] < 0 ? 'cheap' : 'rich'} at once.</b> Each currency is measured in US dollars here, so a ${gs[0] < 0 ? 'strong' : 'weak'} dollar alone gives that result. Compare the rows with each other; do not read the level as a call on any one of them.</p>` : '';
  const nz = (p.rows ?? []).find(r => r.ccy === 'NZD'), dairy = nz?.parts?.find(x => /dairy/i.test(x.label) && !x.held);
  return `<div class="card"><div class="ch"><span class="lbl">${esc(title)}</span><span class="r muted" style="${S}">${esc(p.today ?? '')} · daily</span></div>
<div class="scroll"><table><thead><tr><th>Currency</th><th title="the share of the export basket (by its fixed weights) that we price; hover for the weights and their source">Coverage</th><th class="n">Index</th><th class="n">1m</th><th class="n">3m</th><th class="n">12m</th><th class="n" title="the index level against its own last three years">z 3y</th><th class="n" title="daily log changes of the basket and the currency (in US$), last 60 sessions">corr 60d</th><th class="n">corr 250d</th><th class="n" title="currency z less basket z: positive = the currency is rich against its basket">Gap (z)</th><th><span style="color:var(--pur2)">basket</span> · <span style="color:var(--gold)">ccy</span></th></tr></thead><tbody>${rows}</tbody></table></div>${usd}
<p class="muted" style="${S};margin:6px 0 0">This basket prices each currency's own exports, iron ore, coal and gas included, day by day. The monthly card below uses the central banks' own indexes (Brent alone for NOK), so its 12-month changes differ. The correlations here read only the parts with a daily price.</p>
<details><summary class="muted" style="cursor:pointer;font-size:11.5px;margin-top:6px">How it is worked out</summary><p class="muted" style="${S};margin:6px 0 0">${esc(p.method ?? '')}${dairy ? ` NZD: ${esc(dairy.why)}, so ${pc(1 - nz.coverage)} of its basket is unpriced.` : ''} ${esc(p.caveat ?? '')} Gap: gold = the currency rich against its basket by more than one z, purple = cheap. Hover a currency or its coverage for the weights and their source.</p></details></div>`;
}

// ── 2. Financial conditions ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const dm = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[3]} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1]}` : ''; };
const daysApart = (a, b) => (a && b ? Math.round((Date.parse(`${String(b).slice(0, 10)}T00:00:00Z`) - Date.parse(`${String(a).slice(0, 10)}T00:00:00Z`)) / 864e5) : 0);
/** A pull note as a reader needs it: which source stood in, without the server's own error text. */
export const plainNote = v => (/BIS API was down/i.test(String(v)) ? 'The BIS live feed was not answering, so the trade-weighted currencies come from the same BIS series in its bulk file' : String(v).slice(0, 160));
const PART_SHORT = { y2: '2y', y10: '10y', credit: 'Credit', equity: 'Equity', fx: 'FX', vol: 'Vol' };
export function fciHtml(p) {
  if (p === undefined) return '';
  const title = 'Financial conditions by region (higher = tighter)';
  if (!p?.ok) return failCard(title, p);
  const keys = Object.keys(PART_SHORT);
  const rows = (p.regions ?? []).map(r => {
    const cells = keys.map(k => {
      const x = (r.parts ?? []).find(q => q.key === k);
      if (!x?.held) return `<td class="n muted" style="font-size:11px" title="${esc(x?.why ?? 'no series')}">${/did not load/.test(x?.why ?? '') ? 'source down' : 'no series'}</td>`;
      const t = `${x.source}${x.asOf ? `; last ${x.asOf}` : ''}${fin(x.value) ? `; reading ${x.value}` : ''}; z ${sg(x.z, 2)}${x.key === 'equity' ? ` (the z of how far the index sits below its own one-year high, signed so a bigger fall is tighter: it can read tighter while the index level is high)` : ''}${x.why ? `; ${x.why}` : ''}`;
      // a part that stopped before the row's own date, or that stands in for another maturity, says so in the cell (2026-12-29: gilts of 17 Dec under a row dated 24 Dec)
      const old = daysApart(x.asOf, p.fetchedAt ?? r.asOf) > 5, stand = /standing in/i.test(x.source ?? '') ? (/\b5y\b/i.test(x.source) ? '5y gilt' : 'stand-in') : k === 'y2' && /bund/i.test(x.source ?? '') ? 'German Bund' : '';
      const sub = stand || old ? `<div style="font-size:10px;color:${old ? 'var(--gold)' : 'var(--tx3)'}">${[stand, old ? `${dm(x.asOf)}, old` : ''].filter(Boolean).join(' · ')}</div>` : '';
      return `<td class="n mono ${x.inIndex ? tone(x.contribution, 'dn', 'up', 0.15) : 'muted'}" title="${esc(t)}">${x.inIndex ? sg(x.contribution, 2) : '–'}${sub}</td>`;
    }).join('');
    if (!r.ok) return `<tr><td><b>${esc(r.name ?? r.region)}</b></td><td colspan="${4 + keys.length}" class="muted" style="${S}">${esc(r.error ?? 'no reading')}</td></tr>`;
    return `<tr><td><b>${esc(r.name)}</b><div class="muted" style="font-size:10.5px">newest part ${esc(dm(r.asOf))}</div></td>${r.partsInIndex < 3 ? `<td class="n muted" style="font-size:11px" title="the average of what is left is ${sg(r.index, 2)}">too few parts to read<br>(${r.partsInIndex} of 6)</td>` : `<td class="n mono ${tone(r.index, 'dn', 'up', 0.5)}" style="font-size:15px">${sg(r.index, 2)}</td>`}${[['chg1w', r.chg1wLike, r.chg1wParts], ['chg1m', r.chg1mLike, r.chg1mParts]].map(([k, v, n]) => (r.partsInIndex < 3 ? '<td class="n muted">–</td>' : `<td class="n mono" title="${n != null ? `over the ${n} parts in the index on both days` : ''}">${sg(v ?? r[k], 2)}</td>`)).join('')}<td class="n mono" title="parts held of six; ${r.partsInIndex} in today's index">${r.partsInIndex}/6</td>${cells}<td>${lineSpark((r.history ?? []).map(h => h.v))}</td></tr>`;
  }).join('');
  return `<div class="card"><div class="ch"><span class="lbl">${esc(title)}</span><span class="r muted" style="${S}">z-scores against three years · daily</span></div>
<div class="scroll"><table><thead><tr><th>Region</th><th class="n">Index</th><th class="n">1w</th><th class="n">1m</th><th class="n" title="parts in the index of the six">Parts</th>${keys.map(k => `<th class="n" title="contribution to the index (its z divided by the parts in the index); hover a cell for the series and its date">${PART_SHORT[k]}</th>`).join('')}<th>1 year</th></tr></thead><tbody>${rows}</tbody></table></div>
${Object.keys(p.notes ?? {}).length ? `<p class="muted" style="${S};margin:6px 0 0">${Object.values(p.notes).map(v => esc(plainNote(v))).join('; ')}.</p>` : ''}${Object.keys(p.errors ?? {}).length ? `<p class="gold" style="${S};margin:6px 0 0;color:var(--gold)">A source is down, so a part is missing or held from an earlier pull and each affected index rests on fewer parts: ${Object.entries(p.errors).map(([k, v]) => `${esc(k)} (${esc(String(v).slice(0, 90))})`).join('; ')}.</p>` : ''}<p class="muted" style="${S};margin:6px 0 0">Red = tighter than usual, green = easier, each against its own three years. This is wider than credit: yields, the currency and equities count too, so a region can read tight here while the Credit Stress Index (two Moody's spreads and the VIX, against one year) reads easy. The euro area's 2y here is the German Bund (Bundesbank); the rates boards and the 2-year gaps use the ECB's AAA euro-area curve, which sits several hundredths of a point away.</p><details style="${S};margin:4px 0 0"><summary class="muted" style="cursor:pointer">How it is built</summary><p class="muted" style="${S};margin:6px 0 0">${esc(p.method ?? '')} Two of the six parts are government yields, so higher yields alone read as tighter; the Chicago Fed's index, built on funding, credit and leverage, can say the opposite. A part that did not load, or is more than a week old, is left out, which moves that region's index and its one-year line with no change in conditions; the 1-week and 1-month changes compare only the parts held on both days. Under three parts no figure is given. ${esc(p.caveat ?? '')}</p></details></div>`;
}

// ── 3. Taylor rule ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** The fold's one-line title: the banks whose rule sits well above / below their policy rate. */
/** The euro-area jobless rate set against Germany's natural rate: the row is shown but not to be read. */
const oddRow = r => { const i = r?.inputs ?? {}; return r?.ccy === 'EUR' && /euro area/i.test(i.unemp?.measure ?? '') && fin(i.uStar) && i.uStar < 5; };
export function taylorSummary(p) {
  const base = 'Taylor rule (rule of thumb): rule vs policy vs market';
  if (!p?.ok) return base;
  const ok = (p.rows ?? []).filter(r => fin(r.ruleLessPolicyBp));
  if (!ok.length) return base;
  const up = ok.filter(r => r.ruleLessPolicyBp >= 50).map(r => r.bank), bad = ok.filter(oddRow).map(r => r.bank), dn = ok.filter(r => r.ruleLessPolicyBp <= -50 && !oddRow(r)).map(r => r.bank);
  return `${base} · rule above policy by 50bp+: ${up.length ? up.join(', ') : 'none'} · below: ${dn.length ? dn.join(', ') : 'none'} ${ok.length < (p.of ?? ok.length) ? ` (${ok.length} of ${p.of} banks priced)` : ''}${ok.length > up.length + dn.length + bad.length ? ' · the rest within 50bp' : ''}${bad.length ? ` · do not read ${bad.join(', ')}` : ''}`;
}
export function taylorHtml(p) {
  if (p === undefined) return '';
  const title = 'Central-bank reaction function: a Taylor rule of thumb';
  if (!p?.ok) return failCard(title, p);
  const bp = bpWhole;
  // the footnote names the Japanese series the row really used: it said "core" while the figure was the all-items rate
  const jpAll = /all items/i.test((p.rows ?? []).find(r => r.ccy === 'JPY')?.inputs?.infl?.measure ?? '');
  const anyCore = (p.rows ?? []).some(r => r.core), cs = (p.rows ?? []).filter(r => fin(r.core?.ruleLessPolicyBp) && !oddRow(r)).sort((a, b) => b.core.ruleLessPolicyBp - a.core.ruleLessPolicyBp);
  const say = cs.length > 2 ? `<p style="margin:0 0 8px;font-size:14px;line-height:1.5">On core inflation the rule asks most of the ${esc(cs[0].bank)} (${bp(cs[0].core.ruleLessPolicyBp)}) and least of the ${esc(cs.at(-1).bank)} (${bp(cs.at(-1).core.ruleLessPolicyBp)}). <span class="muted">A rate well under the rule usually means more rises are argued for.</span></p>` : '';
  const rows = (p.rows ?? []).map(r => {
    const i = r.inputs ?? {}, t = r.terms ?? {};
    const inf = i.infl ? `<span title="${esc(i.infl.measure ?? '')}">${nf(i.infl.value, 1)}%</span> <span class="muted" style="font-size:10.5px">${esc(inflationWhen(i.infl)?.text ?? '')}</span>` : '<span class="muted">no series</span>';
    const unTag = /euro area/i.test(i.unemp?.measure ?? '') ? 'euro area' : /harmonised/i.test(i.unemp?.measure ?? '') ? 'harmonised (OECD)' : r.ccy === 'EUR' ? 'Germany' : '';   // the measure is said on the row: the harmonised rate is not the national one the Economy table prints (Switzerland 5.3% against 3.1% registered)
    const un = i.unemp ? `<span title="${esc(i.unemp.measure ?? '')}">${nf(i.unemp.value, 1)}%</span>${unTag ? ` <span class="muted" style="font-size:10.5px">${unTag}</span>` : ''} <span class="muted" style="font-size:10.5px">${esc(i.unemp.date ?? '')}</span>` : '<span class="muted">no series</span>';
    const pol = i.policy ? `<span title="${esc(`${i.policy.source ?? ''}, as of ${i.policy.asOf ?? ''}`)}">${fin(i.policy.rate) ? (+i.policy.rate).toFixed(3).replace(/0$/, '') : '–'}</span>${/midpoint/i.test(i.policy.source ?? '') ? ' <span class="muted" style="font-size:10.5px">midpoint</span>' : ''}` : '–';
    const mk = i.market ? `<span title="${esc(`${i.market.source ?? ''}, by the ${i.market.month ?? ''} meeting, prices of ${/^\d{4}-\d{2}-\d{2}$/.test(String(i.market.asOf)) ? i.market.asOf : stamp(i.market.asOf)}`)}">${(+i.market.rate).toFixed(3).replace(/0$/, '')}</span>` : `<span class="muted" style="font-size:11px" title="${esc(r.marketWhy ?? '')}">not priced</span>`;
    // 2026-12-29: the unemployment held for the euro moved from Germany's rate to the euro area's, the natural rate in the rule did not. The row says so; the constant is the owner's to change.
    const odd = r.ccy === 'EUR' && /euro area/i.test(i.unemp?.measure ?? '') && fin(i.uStar) && i.uStar < 5;
    const terms = r.ok ? `${nf(t.rStar, 2)} + ${nf(t.infl, 1)} ${sg(t.inflGapTerm, 2)} ${sg(t.gapTerm, 2)}` : esc(`needs ${r.missing.join(', ')}`);
    return `<tr title="${esc(jpAll && r.ccy === 'JPY' ? String(r.notes ?? '').replace(/π is national core CPI ex fresh food/, 'π is the all-items CPI, the Japanese series held here') : r.notes ?? '')}"><td><b>${esc(r.bank)}</b> <span class="muted" style="font-size:10.5px">${esc(r.ccy)}</span></td><td class="n mono" style="font-size:14px">${r.ok ? nf(r.rule, 2) : '–'}</td><td class="n mono">${pol}</td><td class="n mono"${ink(r.ruleLessPolicyBp, 49)}>${bp(r.ruleLessPolicyBp)}</td>${anyCore ? `<td class="n mono"${ink(r.core?.ruleLessPolicyBp, 49)}${r.core ? ` title="${esc(`the same rule on core inflation ${nf(r.core.infl, 1)}% (${inflationWhen(r.core)?.text ?? ''}): ${nf(r.core.rule, 2)}%`)}"` : ''}>${bp(r.core?.ruleLessPolicyBp)}</td>` : ''}<td class="n mono">${mk}</td><td class="n mono">${bp(r.marketLessPolicyBp)}</td><td class="mono" style="white-space:nowrap">${inf}</td><td class="n mono muted">${nf(i.target, 1)}</td><td class="mono" style="white-space:nowrap">${un}</td><td class="n mono muted">${nf(i.uStar, 2)}</td><td class="mono muted" style="font-size:11px;white-space:nowrap">${terms}</td></tr>${odd ? `<tr><td colspan="12" class="muted" style="font-size:11px"><span class="chip gold">do not read the ECB row</span> it sets the euro area's unemployment (${nf(i.unemp.value, 1)}%) against a natural rate chosen for Germany (${nf(i.uStar, 1)}%), which pulls the rule down by about ${nf(Math.abs(t.gapTerm), 1)} points. On a euro-area natural rate near 6.5% it would read about ${nf(r.rule - t.gapTerm - (i.unemp.value - 6.5), 1)}%.</td></tr>` : ''}`;
  }).join('');
  return `<div class="card"><div class="ch"><span class="lbl">${esc(title)}</span><span class="r"><span class="chip gold">rule of thumb</span></span></div>${say}
<div class="scroll"><table><thead><tr><th>Bank</th><th class="n" title="r* + π + 0.5(π − π*) + 0.5 × gap">Rule</th><th class="n">Policy</th><th class="n">Rule − policy</th>${anyCore ? '<th class="n" title="the same rule with core inflation (no food or energy) in place of the headline rate">On core inflation</th>' : ''}<th class="n" title="what the short-rate futures price about 12 months ahead (cb-expectations m12 contract)">Market 12m</th><th class="n">Market − policy</th><th title="latest CPI y/y held, with its date">Inflation (π)</th><th class="n" title="the bank's inflation target">Target (π*)</th><th title="latest unemployment rate held, with its date">Jobless rate (u)</th><th class="n" title="natural rate of unemployment: a stated constant">Natural rate (u*)</th><th title="r* + π + 0.5(π − π*) + 0.5 × gap">r* + π + infl. gap + output gap</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="muted" style="${S};margin:6px 0 0">The inflation and unemployment inputs are each engine's monthly series, dated on the row. They can be a month or more behind the Economy table's calendar prints, and the unemployment measure can differ (harmonised here, national there): hover a figure for its measure.</p>
<p class="muted" style="${S};margin:6px 0 0"><b>${esc(p.formula ?? '')}.</b> Gold = the rule sits 50bp or more above the policy rate (policy easy against the rule), purple = 50bp or more below. r* (neutral real rate) and u* are constants fixed in advance for each bank, not fitted; hover a row for what each is and where it comes from. ${esc(jpAll ? String(p.caveat ?? '').replace('(Japan core)', '(all items for Japan too)') : p.caveat ?? '')}${p.marketAsOf ? ` Market column: the futures pull of ${esc(stamp(p.marketAsOf))}.` : ''}</p></div>`;
}
