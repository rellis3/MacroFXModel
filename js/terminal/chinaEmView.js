/**
 * The China and emerging markets card (owner yes, 2026-12-28): the economies behind the Overview's EM currency gauges, from /api/china-em (js/chinaEm.js).
 * China's six readings as tiles with their own dates, the two EM credit spreads with a year of history, and one row per EM central bank: policy rate, where
 * the bank is in its cycle, inflation and the real rate. It sits under the EM gauges card, in the same panel. Every figure carries the month or day it belongs
 * to; a figure a source did not give is a dash and the source is named at the foot. It describes: no direction, nothing scored.
 *
 * Pure HTML-string builder. Tested in js/terminal/chinaEmView.test.mjs.
 */
import { esc, fin, glowLine } from './boardViz.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const month = d => (/^\d{4}-\d{2}/.test(String(d ?? '')) ? `${MON[+d.slice(5, 7) - 1]} ${d.slice(2, 4)}` : '');
const day = d => (/^\d{4}-\d{2}-\d{2}/.test(String(d ?? '')) ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}` : month(d));
const sg = (v, dp = 1) => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(dp)}` : '\u2013');
const tile = (label, value, sub, spark = '') => `<div class="bv-tile"><div class="bv-th"><b>${esc(label)}</b><span class="mono">${value}</span></div>${spark}<div class="muted bv-tn">${sub}</div></div>`;
const none = (label, why) => tile(label, '<span class="muted">\u2013</span>', esc(why));

/** d = /api/china-em. Returns '' when the board did not answer at all. */
export function chinaEmHtml(d) {
  if (!d?.ok) return '';
  const c = d.china ?? {}, cr = d.em?.credit ?? {};
  const monthly = (x, label, unit, dp, word, tone) => (x ? tile(label, `${unit === '%' ? x.value.toFixed(dp) : sg(x.value, dp)}${unit}`, `${esc(month(x.date))}${fin(x.yearAgo) ? ` \u00b7 a year ago ${unit === '%' ? x.yearAgo.toFixed(dp) : sg(x.yearAgo, dp)}${unit}` : ''}${word ? ` \u00b7 ${esc(word)}` : ''}${x.behind ? ' \u00b7 <span class="chip gold">old</span>' : ''}`,
    glowLine(x.spark, { w: 220, h: 46, tone, label: `${label}, three years, monthly`, unit: unit === '%' ? '%' : '' })) : none(label, 'the OECD file did not answer'));
  const china = [
    c.policy ? tile('Policy rate', `${c.policy.rate.toFixed(2)}%`, `${esc(c.policy.cycle ?? '')}${fin(c.policy.change12m) ? ` \u00b7 ${sg(c.policy.change12m, 2)} in a year` : ''} \u00b7 ${esc(day(c.policy.date))}`) : none('Policy rate', 'the policy-rate board did not answer'),
    c.cgb ? tile('10-year yield', `${c.cgb.y10.value.toFixed(2)}%`, `${fin(c.cgb.y10.bp) ? `${sg(c.cgb.y10.bp / 100, 2)} on the day` : ''}${fin(c.cgb.y10.bp1y) ? ` \u00b7 ${sg(c.cgb.y10.bp1y / 100, 2)} in a year` : ''}${c.cgb.y2 ? ` \u00b7 2-year ${c.cgb.y2.value.toFixed(2)}%` : ''} \u00b7 ${esc(day(c.cgb.date))}`, c.y10 ? glowLine(c.y10.spark, { w: 220, h: 46, tone: 'var(--gold)', label: '10-year yield, three years, monthly', unit: '%' }) : '') : monthly(c.y10, '10-year yield', '%', 2, 'monthly average', 'var(--gold)'),
    monthly(c.cpi, 'Inflation, y/y', '%', 1, '', 'var(--pur2)'),
    monthly(c.exports, 'Exports, y/y', '%', 1, '', 'var(--blue)'),
    monthly(c.confidence, 'Business confidence', '', 1, 'a balance, not a PMI', 'var(--pur2)'),
    c.cnh ? tile('USD/CNH', fin(c.cnh.last) ? c.cnh.last.toFixed(4) : '\u2013', `${sg(c.cnh.chg20d, 2)}% in 20 days \u00b7 up = a weaker yuan \u00b7 ${esc(day(c.cnh.date))}`) : none('USD/CNH', 'the EM gauges did not answer'),
  ].join('');
  const spread = (x, label) => (x ? tile(label, `${x.bp}bp`, `${sg(x.chg20d, 0)}bp in 20 days \u00b7 ${x.pct1y >= 80 ? 'wide for the year: ' : x.pct1y <= 20 ? 'tight for the year: ' : ''}${x.pct1y}% of the last year\u2019s days were at or below it \u00b7 ${esc(day(x.date))}`,
    glowLine(x.spark, { w: 220, h: 46, tone: x.pct1y >= 90 ? 'var(--gold)' : 'var(--pur2)', label: `${label}, one year, weekly`, unit: 'bp' })) : none(label, 'FRED did not answer'));
  const rows = (d.em?.rows ?? []).map(r => `<tr><td><b>${esc(r.name)}</b></td><td class="n mono">${r.policy ? `${r.policy.rate.toFixed(2)}%` : '\u2013'}</td><td>${r.policy?.cycle ? `<span class="chip">${esc(r.policy.cycle)}</span>` : ''}</td><td class="n mono">${r.cpi ? `${r.cpi.value.toFixed(1)}%` : '\u2013'}<br><span class="muted" style="font-size:11px">${r.cpi ? esc(month(r.cpi.date)) : r.cpiEnded ? `ended ${esc(month(r.cpiEnded))}` : ''}</span></td><td class="n mono">${fin(r.real) ? `${sg(r.real, 1)}%` : '\u2013'}</td></tr>`).join('');
  const errs = Object.keys(d.errors ?? {});
  return `<div class="card" style="margin-top:14px"><div class="ch"><span class="lbl">China and emerging markets \u00b7 the economies behind the gauges</span><span class="r muted">described, not traded</span></div>
<div class="bv-cap">China</div><div class="bv-tiles">${china}</div>
<div class="bv-cap">Emerging-market credit \u00b7 the extra yield over US Treasuries</div><div class="bv-tiles">${spread(cr.corp, 'EM corporate spread')}${spread(cr.hy, 'EM high-yield spread')}</div>
${rows ? `<div class="bv-cap">Emerging-market central banks</div><div class="scroll"><table><thead><tr><th>Economy</th><th class="n">Policy rate</th><th>Cycle</th><th class="n">Inflation, y/y</th><th class="n">Real rate</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
<p class="muted" style="font-size:12px;margin:8px 0 0">${esc(d.note ?? '')}${errs.length ? ` Did not answer: ${esc(errs.join(', '))}.` : ''}</p></div>`;
}

/** The closed line on World: China's yield, and the year's extra yield on emerging-market debt. */
export function chinaEmLine(d, em = null) {
  const c = d?.ok ? d.china ?? {} : {}, y = c.cgb?.y10?.value ?? c.y10?.value, k = d?.em?.credit?.corp, w = em?.ok ? em.stress?.level : null;
  return [fin(y) ? `China\u2019s 10-year yield ${y.toFixed(2)}%` : '', c.policy ? `its policy rate ${c.policy.rate.toFixed(2)}%` : '', fin(k?.bp) ? `emerging-market companies pay ${(k.bp / 100).toFixed(2)}% more than the US government` : '', w ? `the peso and rand gauge reads ${w}` : ''].filter(Boolean).join(' \u00b7 ');
}
if (typeof globalThis !== 'undefined') globalThis.chinaEmHtml = chinaEmHtml;
