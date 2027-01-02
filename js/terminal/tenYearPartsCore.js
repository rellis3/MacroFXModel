// js/terminal/tenYearPartsCore.js: "WHAT THE 10-YEAR IS MADE OF", the one card that heads the group of that name on Rates > Curve & yields (site map 2.13;
// owner, 2026-11-28: "Real yields and breakevens sit beside the nominal curve, never in place of it"; review rv08: the three boards read apart, and the term
// premium is "a line with no scale").
// Two splits of the same US 10-year yield, each drawn as one stacked bar:
//   after inflation   10-year = the real yield (inflation-protected Treasuries) + expected inflation (the breakeven)      /api/real-yields  splits[US 10y], rows
//   by expectation    10-year = the average short rate expected over ten years + the term premium (Kim-Wright model)     /api/term-premium
// Pure: no DOM, no fetch. NOTHING IS COMPUTED HERE beyond adding the two stored parts for the bar's width: every figure is the one its own board below prints.
// DESCRIPTION ONLY. The three boards it summarises stay below it, unchanged.
const fin = v => typeof v === 'number' && Number.isFinite(v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = d => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[2]} ${MON[+m[1] - 1]}` : ''; };
// in points, like every sentence of the page (site review 31 Dec 2026: bp is a word a reader has to translate)
const bp = v => (!fin(v) ? '' : Math.abs(Math.round(v)) === 0 ? 'no change' : `${v > 0 ? '+' : '\u2212'}${(Math.abs(Math.round(v)) / 100).toFixed(2)} points`);
/** The newest day's move split in two: "On 31 Dec it rose 0.15: 0.11 of it was the yield after inflation and 0.04 expected inflation." '' when the day was quiet or the two parts are not from one day. */
export function daySplit(ry, who = 'the ten-year', part = false) {
  const row = id => (ry?.rows ?? []).find(r => r?.id === id && !r.missing), a = row('US_REAL_10Y'), b = row('US_BEI_10Y'); if (!a || !b || a.date !== b.date || !fin(a.chg1dBp) || !fin(b.chg1dBp)) return '';
  const t = a.chg1dBp + b.chg1dBp; if (Math.abs(t) < 3) return '';
  const p = v => `${v < 0 && t > 0 || v > 0 && t < 0 ? '\u2212' : ''}${(Math.abs(v) / 100).toFixed(2)}`;
  if (part) return `Of ${who}\u2019s ${(Math.abs(t) / 100).toFixed(2)} on ${day(a.date)}, ${p(a.chg1dBp)} was the yield after inflation and ${p(b.chg1dBp)} expected inflation.`;
  return `On ${day(a.date)} ${who} ${t > 0 ? 'rose' : 'fell'} ${(Math.abs(t) / 100).toFixed(2)}: ${p(a.chg1dBp)} was the yield after inflation, ${p(b.chg1dBp)} expected inflation.`;
}
/** The card's answer in one or two sentences. */
export function plain(P) {
  const i = P?.inflation; if (!i || !fin(i.nominal)) return '';
  const a = Math.abs(i.realBp ?? 0), b = Math.abs(i.breakevenBp ?? 0), big = fin(i.realBp) && fin(i.breakevenBp) ? (Math.max(a, b) < 5 ? ' Neither part has moved much in a month.' : a >= 2 * b ? ` Over the past month the move was nearly all in the first part, ${i.realBp > 0 ? 'up' : 'down'} ${(a / 100).toFixed(2)}.` : b >= 2 * a ? ` Over the past month the move was nearly all in the second part, ${i.breakevenBp > 0 ? 'up' : 'down'} ${(b / 100).toFixed(2)}.` : ' Both parts moved over the past month.') : '';
  return `The US pays ${i.nominal.toFixed(2)}% for ten years: ${i.real.toFixed(2)} is what lenders earn after inflation, and ${i.breakeven.toFixed(2)} is the inflation they expect.${P.day ? ` ${P.day}` : ''}${big}`;
}
const ord = n => { const v = Math.round(n), s = ['th', 'st', 'nd', 'rd'], t = v % 100; return `${v}${s[(t - 20) % 10] ?? s[t] ?? s[0]}`; };

/**
 * parts(realYields, termPremium) -> { inflation: {...} | null, expectation: {...} | null }
 *   inflation    { nominal, real, breakeven, asOf, from, prints, nominalBp, realBp, breakevenBp, lead, realPct1y, breakevenPct1y }
 *   expectation  { nominal, expected, premium, asOf, chg20, chg60, pct5y }
 */
export function parts(ry, tp) {
  const sp = (ry?.splits ?? []).find(s => s?.country === 'US' && s?.tenor === '10y') ?? null, row = id => (ry?.rows ?? []).find(r => r?.id === id && !r.missing) ?? null;
  const inflation = sp && fin(sp.realNow) && fin(sp.breakevenNow) ? { nominal: fin(sp.nominalNow) ? sp.nominalNow : null, real: sp.realNow, breakeven: sp.breakevenNow, asOf: sp.to ?? ry?.asOf ?? null, from: sp.from ?? null, prints: fin(sp.prints) ? sp.prints : null,
    nominalBp: fin(sp.nominalBp) ? sp.nominalBp : null, realBp: fin(sp.realBp) ? sp.realBp : null, breakevenBp: fin(sp.breakevenBp) ? sp.breakevenBp : null, lead: sp.lead ?? null,
    realPct1y: fin(row('US_REAL_10Y')?.pct1y) ? row('US_REAL_10Y').pct1y : null, breakevenPct1y: fin(row('US_BEI_10Y')?.pct1y) ? row('US_BEI_10Y').pct1y : null } : null;
  const expectation = tp?.ok && fin(tp.value) && fin(tp.expectations) ? { nominal: fin(tp.y10) ? tp.y10 : null, expected: tp.expectations, premium: tp.value, asOf: tp.asOf ?? null, chg20: fin(tp.chg20d) ? tp.chg20d : null, chg60: fin(tp.chg60d) ? tp.chg60d : null, pct5y: fin(tp.pctile5y) ? tp.pctile5y : null } : null;
  return { inflation, expectation, day: daySplit(ry, 'it') };
}

/** One sentence per split, in plain words. */
export function sentences(P) {
  const i = P?.inflation, e = P?.expectation, out = [];
  if (i) out.push(`After inflation: the 10-year${fin(i.nominal) ? ` at ${i.nominal.toFixed(2)}%` : ''} is ${i.real.toFixed(2)}% real yield plus ${i.breakeven.toFixed(2)}% expected inflation${fin(i.nominalBp) && fin(i.realBp) && fin(i.breakevenBp) ? `. Over ${i.prints ?? 20} sessions it moved ${bp(i.nominalBp)}: ${bp(i.realBp)} in the real yield, ${bp(i.breakevenBp)} in expected inflation` : ''}${fin(i.realPct1y) && fin(i.breakevenPct1y) ? `. Against the last year the real yield sits at the ${ord(i.realPct1y)} percentile and expected inflation at the ${ord(i.breakevenPct1y)}` : ''}.`);
  if (e) out.push(`By expectation: ${e.expected.toFixed(2)}% is the average short rate expected over ten years and ${e.premium.toFixed(2)}% is the term premium, the extra paid for holding a long bond${fin(e.chg20) ? `; the premium moved ${bp(e.chg20)} over 20 sessions${fin(e.chg60) ? ` and ${bp(e.chg60)} over 60` : ''}` : ''}${fin(e.pct5y) ? `, the ${ord(e.pct5y)} percentile of five years` : ''}.`);
  return out;
}

const bar = (label, date, segs, total) => {
  const sum = segs.reduce((a, s) => a + Math.max(0, s.v), 0) || 1;
  return `<div class="typ-row"><div class="typ-h"><span class="lbl">${esc(label)}</span><span class="muted">${fin(total) ? `10-year ${total.toFixed(2)}% \u00b7 ` : ''}${esc(day(date))}</span></div>
<div class="typ-bar" role="img" aria-label="${esc(segs.map(s => `${s.name} ${s.v.toFixed(2)}%`).join(', '))}">${segs.map(s => `<i class="${s.cls}" style="flex:${(Math.max(0, s.v) / sum * 100).toFixed(1)} 1 0" title="${esc(`${s.name}: ${s.v.toFixed(2)}%${s.tip ? ` \u00b7 ${s.tip}` : ''}`)}"><b class="mono">${s.v.toFixed(2)}%</b><span>${esc(s.name)}${s.chg ? ` <em class="mono">${esc(s.chg)}</em>` : ''}</span></i>`).join('')}</div></div>`;
};

/** The card. '' when neither split is held. */
export function html(P) {
  const i = P?.inflation, e = P?.expectation; if (!i && !e) return '';
  const say = sentences(P);
  return `<div class="card typ-card"><style>${CSS}</style><div class="ch"><span class="lbl">What the US 10-year is made of</span><span class="r muted">two ways to split the same yield \u00b7 the three boards below hold the detail \u00b7 a description</span></div>
${i ? bar('After inflation', i.asOf, [{ name: 'real yield', v: i.real, cls: 'typ-a', chg: fin(i.realBp) ? `${bp(i.realBp)} in ${i.prints ?? 20} sessions` : '', tip: 'the 10-year inflation-protected Treasury yield' }, { name: 'expected inflation', v: i.breakeven, cls: 'typ-b', chg: fin(i.breakevenBp) ? bp(i.breakevenBp) : '', tip: 'the 10-year breakeven' }], i.nominal) : ''}
${e ? bar('By expectation', e.asOf, [{ name: 'expected short rates', v: e.expected, cls: 'typ-c', tip: 'the average short rate expected over ten years (model estimate)' }, { name: 'term premium', v: e.premium, cls: 'typ-d', chg: fin(e.chg20) ? `${bp(e.chg20)} in 20 sessions` : '', tip: 'the extra yield for holding a 10-year bond rather than rolling short ones (model estimate)' }], e.nominal) : ''}
<p class="typ-say" style="font-size:14.5px">${esc(plain(P))}</p><details class="muted" style="font-size:12.5px"><summary>The same two splits in full</summary>${say.map(s => `<p class="typ-say">${esc(s)}</p>`).join('')}
<p class="muted typ-note">The two bars can carry different dates: each is the last day its source published, shown on the bar. The term premium is a model estimate (Kim and Wright, Federal Reserve), not a traded price.</p></details></div>`;
}

/** Scoped to the card (.typ-); theme tokens only. */
export const CSS = `.typ-card{margin:0 0 14px}.typ-row{margin:10px 0 0}.typ-h{display:flex;justify-content:space-between;gap:10px;align-items:baseline;margin:0 0 4px;font-size:12px}
.typ-bar{display:flex;gap:3px;min-height:46px}.typ-bar i{font-style:normal;display:flex;flex-direction:column;justify-content:center;padding:5px 10px;border-radius:6px;min-width:96px;overflow:hidden;border:1px solid var(--line2)}
.typ-bar i b{font-size:15px;color:var(--tx)}.typ-bar i span{font-size:11px;color:var(--tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.typ-bar i em{font-style:normal;color:var(--tx3);margin-left:4px}
.typ-bar .typ-a{background:rgba(var(--uprgb),.16)}.typ-bar .typ-b{background:rgba(var(--dnrgb),.14)}.typ-bar .typ-c{background:var(--bg3)}.typ-bar .typ-d{background:rgba(var(--uprgb),.08)}
.typ-say{margin:10px 0 0;font-size:13px;line-height:1.5}.typ-note{font-size:11.5px;margin:8px 0 0}
@media(max-width:700px){.typ-bar i{min-width:0;padding:5px 6px}.typ-bar i span{white-space:normal}}`;
