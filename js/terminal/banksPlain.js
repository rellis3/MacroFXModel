// js/terminal/banksPlain.js: RATES IN PLAIN WORDS. One line per central bank: where its rate is, what markets expect next, and whether that has changed in a month.
// Owner, 2026-12-30: "do Currencies then Rates the same way" (plans/OWNER_DECISIONS.md, the plain-words rule). The table it leads stays whole, in the fold under it.
// Nothing new is measured: every figure is one the summary row already holds (js/terminal/cbSummaryCore.js rows(), the core pricing store) or the table's own "what repriced" cell
// (js/terminal/ratesRepricedCore.js). What it means for each currency is the card above it (linkStoryCore.js ratesMeaning), so the page says that once.
// Pure: no DOM, no fetch, no clock. Tested in banksPlain.test.mjs.
// 2027-01-02 (panel review): the picture is the first thing on the page and ends on what the gap to the Fed usually does to the currency; every expected rate carries the day of its
// prices ("carried over" when the last pull got none); the UK meeting is a range, since its two sources disagree; two meetings sharing one contract are given as one move.
import { curveAge, dayMon } from './boeCurveNote.js';
import { priceDayText, carriedWhy } from './cbPricingCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLACE = { USD: 'the US', EUR: 'the euro area', GBP: 'the UK', JPY: 'Japan', AUD: 'Australia', NZD: 'New Zealand', CAD: 'Canada', CHF: 'Switzerland' };
const FULL = { USD: 'US: the Fed', EUR: 'Euro area: the ECB', GBP: 'UK: the Bank of England', JPY: 'Japan: the Bank of Japan', AUD: 'Australia: the RBA', NZD: 'New Zealand: the RBNZ', CAD: 'Canada: the Bank of Canada', CHF: 'Switzerland: the SNB' };
const N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** Under this many hundredths of a point over a year, no move is expected: half of one ordinary quarter-point move. */
export const YEAR_BP = 12.5;

const points = bp => (Math.abs(bp) / 100).toFixed(2);
/** "54% on the Bank's own curve of 17 Dec, fully priced in futures of 31 Dec" from the priced range. */
const rangeSides = r => [r.lo, r.hi].map(x => `${Math.abs(x.prob) >= 0.995 ? 'fully priced' : `${Math.round(Math.abs(x.prob) * 100)}%`} ${x.label === 'futures' ? 'in futures' : `on ${x.label}`}${x.asOf ? ` of ${dayMon(x.asOf)}` : ''}`).join(', ');
const nextWords = p => {
  if (p?.range) return `${p.range.hi.prob > 0 ? 'A rise' : 'A cut'} on ${dayMon(p.date)} is ${rangeSides(p.range)}`;
  if (p?.shared) return `Markets expect ${points(p.shared.cumBp)} points of ${p.shared.cumBp > 0 ? 'rises' : 'cuts'} by ${dayMon(p.shared.by)}, over ${N[p.shared.n] ?? p.shared.n} meetings`;
  if (!fin(p?.prob)) return null; const a = Math.abs(p.prob), w = p.prob > 0 ? 'a rise' : 'a cut', on = p.date ? ` on ${dayMon(p.date)}` : ' at the next meeting';
  return a >= 0.6 ? `Markets expect ${w}${on}` : a >= 0.45 ? `Markets see ${w}${on} as about a coin toss` : a >= 0.35 ? `Markets see about a ${Math.round(a * 100)}% chance of ${w}${on}` : a >= 0.2 ? `Markets think ${w}${on} is possible but not likely` : `Markets expect no change${on}`;
};
const yearWords = m12 => { if (!fin(m12)) return null; if (Math.abs(m12) < YEAR_BP) return 'little change over the next year'; const n = Math.max(1, Math.round(Math.abs(m12) / 25)); return `about ${N[n] ?? n} ${m12 > 0 ? (n === 1 ? 'rise' : 'rises') : (n === 1 ? 'cut' : 'cuts')} in all over the next year`; };
/** The day the prices are from: always for futures (with "carried over"), and for a dated curve when it is old. */
const oldDay = s => { if (s?.laptop && /^\d{4}-\d{2}-\d{2}$/.test(String(s.asOf))) return priceDayText(s); const at = Date.parse(s?.asOf); if (!Number.isFinite(at) || !fin(s.ageH)) return ''; return curveAge(new Date(at).toISOString().slice(0, 10), at + s.ageH * 36e5).old ? dayMon(s.asOf) : ''; };

/** One bank's sentence. r = a cbSummaryCore row; w4 = how far the rate expected a year out moved in four weeks (hundredths of a point) or null. */
export function bankLine(r, w4 = null, loading = false) {
  const out = [r.rate ? `Its rate is ${r.rate}.` : ''], nx = nextWords(r.nextPriced), yr = yearWords(r.m12), old = oldDay(r.pricedFrom);
  if (nx || yr) out.push(`${nx ? `${nx}${yr ? `, and ${yr}` : ''}` : `Markets expect ${yr}`}${old ? ` (${/^\d{4}-\d{2}-\d{2}$/.test(String(r.pricedFrom?.asOf)) && r.pricedFrom?.laptop ? 'prices of' : 'from the newest full set of figures,'} ${old})` : ''}.`);
  else if (loading) return [...out, 'Loading what markets expect next\u2026'].filter(Boolean).join(' ');
  else out.push(`No market prices are held for what it does next.${r.next?.date ? ` It next meets on ${dayMon(r.next.date)}.` : ''}`);
  if (fin(w4) && (nx || yr)) out.push(Math.abs(w4) < 5 ? 'That has barely changed in a month.' : `Expected rates are ${Math.abs(w4) < 20 ? 'a little' : 'clearly'} ${w4 > 0 ? 'higher' : 'lower'} than a month ago.`);
  return out.filter(Boolean).join(' ');
}
/** The sentence over the list: where rates are expected to rise and where to fall. */
export function banksLead(rows) {
  const of = s => rows.filter(r => fin(r.m12) && Math.abs(r.m12) >= YEAR_BP && Math.sign(r.m12) === s).map(r => PLACE[r.ccy] ?? r.bank), up = of(1), dn = of(-1), flat = rows.filter(r => fin(r.m12) && Math.abs(r.m12) < YEAR_BP).map(r => PLACE[r.ccy] ?? r.bank);
  if (!up.length && !dn.length) return flat.length ? 'Markets expect little change in interest rates anywhere over the next year.' : '';
  return `Over the next year markets expect interest rates to ${[up.length ? `rise in ${list(up)}` : '', dn.length ? `fall in ${list(dn)}` : ''].filter(Boolean).join(', and to ')}.${flat.length ? ` Little change is expected in ${list(flat)}.` : ''}`;
}
export const LESSON = 'A currency usually gains when its rates are expected to rise faster than other countries\u2019. That is already in the price, so it is the surprise that moves it. The site\u2019s tests found no edge in trading it.';

/** The rate as one number: '4.00–4.25%' is drawn at its middle. null when the text holds no number. */
export function rateOf(text) { const n = (String(text ?? '').replace(/−/g, '-').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite); return n.length ? (n.length > 1 && /–/.test(text) ? (n[0] + n[1]) / 2 : n[0]) : null; }
const nextShort = (p, next) => { const on = p?.date ?? next?.date, d = on ? dayMon(on) : 'next meeting';
  if (p?.range) { const lo = Math.abs(p.range.lo.prob), hi = Math.abs(p.range.hi.prob); return `${d}: a ${p.range.hi.prob > 0 ? 'rise' : 'cut'} is ${Math.round(lo * 100)}% to ${hi >= 0.995 ? 'fully priced' : `${Math.round(hi * 100)}%`} (${[p.range.lo, p.range.hi].map(x => `${x.label === 'futures' ? 'futures' : 'the Bank\u2019s curve'} ${dayMon(x.asOf)}`).join(', ')})`; }
  if (p?.shared) return `by ${dayMon(p.shared.by)}: ${points(p.shared.cumBp)} points of ${p.shared.cumBp > 0 ? 'rises' : 'cuts'}, ${N[p.shared.n] ?? p.shared.n} meetings`; if (!fin(p?.prob)) return on ? `${d}: no prices held` : 'no prices held'; const a = Math.abs(p.prob), w = p.prob > 0 ? 'rise' : 'cut'; return a < 0.1 ? `${d}: no change expected` : a >= 0.995 ? `${d}: futures fully price a ${w}` : `${d}: ${Math.round(a * 100)}% chance of a ${w}`; };   // over 100% is more than one step priced, never printed as a chance (1 Jan 2027: "106% chance of a rise")
const CUR = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', AUD: 'the Aussie', NZD: 'the kiwi', CAD: 'the loonie', CHF: 'the franc' };
/** WHAT THAT USUALLY DOES to the currency: the year's priced change less the Fed's, both on one day (js/core/cbPricing.js yearAgainstUs). The textbook link and nothing more: this site's
 *  own tests found no edge in trading it. { side: 1 | 0 | -1, text, sub } or null where no gap is held. Inside half a quarter-point it counts for neither side. */
export function usually(r) {
  const x = r?.rel; if (!fin(x?.bp)) return null;
  const side = Math.abs(x.bp) < YEAR_BP ? 0 : Math.sign(x.bp), c = CUR[r.ccy] ?? r.ccy, vs = r.ccy === 'USD' ? 'than the others on average' : 'than the US';
  return { side, text: side > 0 ? `usually helps ${c}` : side < 0 ? `usually weighs on ${c}` : 'little pull either way', sub: `${points(x.bp)} points ${x.bp >= 0 ? 'more' : 'less'} ${vs}${x.on ? `, both ${dayMon(x.on)}` : ''}` };
}
const pc2 = v => `${Number(v.toFixed(2))}%`;
/** THE PICTURE (owner, 2027-01-01: "start building pictures"): each bank's rate now (the ring) and where markets expect it in a year (the dot), on one scale. The expected rate is the rate now
 *  plus the year's priced change (r.m12), so it is the same figure as the sentence. A bank with no prices has only its ring. */
export function pathHtml(rows, { flag = {}, loading = false } = {}) {
  const P = rows.map(r => ({ r, now: rateOf(r.rate) })).filter(x => x.now != null).map(x => ({ ...x, then: fin(x.r.m12) ? x.now + x.r.m12 / 100 : null })); if (P.length < 2) return '';
  const all = P.flatMap(x => [x.now, x.then]).filter(fin), lo = Math.min(0, Math.floor(Math.min(...all))), hi = Math.ceil(Math.max(...all) + 0.1), at = v => `${(((v - lo) / (hi - lo)) * 100).toFixed(2)}%`, ticks = Array.from({ length: hi - lo + 1 }, (_, n) => lo + n);
  const row = ({ r, now, then }) => {
    const d = then == null ? 0 : Math.abs(r.m12) < YEAR_BP ? 0 : Math.sign(r.m12), old = oldDay(r.pricedFrom), yr = then == null ? (loading ? 'loading' : 'no market prices held') : d ? `about ${pc2(Math.round(then * 10) / 10)}` : 'little change', c = d > 0 ? 'up' : d < 0 ? 'dn' : 'fl', us = usually(r);
    const say = `${FULL[r.ccy] ?? r.bank}: ${r.rate} now; ${then == null ? yr : `markets expect ${d ? yr : 'little change'} in a year`}${us ? `; that ${us.side ? us.text : `is ${us.text}`}` : ''}.`;
    return `<div class="bkg-r"><button type="button" class="bkp-b" data-ccy="${esc(r.ccy)}" title="Opens ${esc(r.ccy)}'s card"><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> ${esc(FULL[r.ccy] ?? r.bank)}</button>
<span class="bkg-t" role="img" aria-label="${esc(say)}" title="${esc(say)}">${ticks.map(v => `<i class="g" style="left:${at(v)}"></i>`).join('')}${then != null && d ? `<i class="l ${c}" style="left:${at(Math.min(now, then))};width:${(Math.abs(then - now) / (hi - lo) * 100).toFixed(2)}%"></i><i class="p ${c}" style="left:${at(then)}"></i>` : ''}<i class="n" style="left:${at(now)}"></i></span>
<span class="bkg-v"><b class="mono">${esc(r.rate)}</b><small class="k">now</small></span><span class="bkg-v"><b class="mono">${d ? `<span class="${c}" aria-hidden="true">${d > 0 ? '▲' : '▼'}</span> ` : ''}${esc(yr)}</b>${then == null ? '' : `<small${r.pricedFrom?.carried ? ` title="${esc(carriedWhy(r.pricedFrom))}"` : ''}><span class="k">in a year${old ? ', ' : ''}</span>${old ? `prices of ${esc(old)}` : ''}</small>`}</span><span class="bkg-v bkg-u">${us ? `<b><span class="${us.side > 0 ? 'up' : us.side < 0 ? 'dn' : 'fl'}" aria-hidden="true">${us.side > 0 ? '▲' : us.side < 0 ? '▼' : '●'}</span> ${esc(us.text)}</b><small>${esc(us.sub)}</small>` : ''}</span><span class="bkg-x">${esc(loading && !r.nextPriced ? 'loading' : nextShort(r.nextPriced, r.next))}</span></div>`;
  };
  return `<p class="bkg-key"><span><i class="n"></i>the rate today</span><span><i class="p up"></i>where markets think it will be in a year: higher</span><span><i class="p dn"></i>lower</span></p>
<div class="bkg-r bkg-h" aria-hidden="true"><span></span><span class="bkg-t">${ticks.map(v => `<b style="left:${at(v)}">${v}%</b>`).join('')}</span><span>Now</span><span>In a year</span><span>What that usually does</span><span>Next meeting</span></div>${P.map(row).join('')}`;
}

/** lead = the world's rate cycle and what is due today (ratesRepricedCore.leadHtml), unchanged. */
export function banksHtml(rows, { repriced = null, flag = {}, lead = '', loading = false } = {}) {
  if (!rows?.some(r => r.rate || r.next || fin(r.m12))) return '';
  const say = banksLead(rows), pic = pathHtml(rows, { flag, loading });
  const words = rows.map(r => `<div class="lnk-r">${pic ? `<span class="bkp-b">${esc(FULL[r.ccy] ?? r.bank)}</span>` : `<button type="button" class="bkp-b" data-ccy="${esc(r.ccy)}" title="Opens ${esc(r.ccy)}'s card"><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> ${esc(FULL[r.ccy] ?? r.bank)}</button>`}<div>${esc(bankLine(r, repriced?.[r.ccy]?.w4 ?? null, loading))}</div></div>`).join('');
  return `<div class="card lnk bkp"><div class="lnk-h"><span class="lbl">What each central bank is expected to do</span><span class="chip">what markets price, not a forecast</span></div>${say ? `<p class="lnk-say">${esc(say)}</p>` : ''}
${pic}<div class="lnk-r"><span class="lnk-k">Why it matters</span><div>${esc(LESSON)}</div></div>
${pic ? `<details class="tdy-n" data-keep="banks-words"><summary>Bank by bank in words, with what changed in a month</summary>${words}</details>` : words}${lead}</div>`;
}
export const CSS = `.bkp .lnk-r{grid-template-columns:230px minmax(0,1fr);font-size:14px}.bkp-b{border:0;background:none;padding:0;text-align:left;color:var(--tx);font:600 13.5px/1.55 var(--sans)}button.bkp-b{cursor:pointer}button.bkp-b:hover{color:var(--pur2)}.bkp .cbs-lead{margin:12px 0 0;padding-top:12px;border-top:1px solid var(--line)}
.bkg-key{display:flex;flex-wrap:wrap;gap:6px 18px;margin:8px 0 10px;font-size:12px;color:var(--tx2)}.bkg-key i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;box-sizing:border-box}
.bkg-r{display:grid;grid-template-columns:190px minmax(170px,1fr) 92px 150px 190px 180px;gap:4px 16px;align-items:center;padding:7px 0;border-top:1px solid var(--line);font-size:13px}.bkg-h{border-top:0;padding:0 0 4px;color:var(--tx2);font-size:11.5px}
.bkg-t{position:relative;display:block;height:26px;margin:0 8px}.bkg-h .bkg-t{height:16px}.bkg-h .bkg-t b{position:absolute;transform:translateX(-50%);font:500 11px var(--mono);color:var(--tx2)}.bkg-t i{position:absolute;box-sizing:border-box}.bkg-t .g{top:-4px;bottom:-4px;width:1px;background:var(--line)}
.bkg-t .l{top:12px;height:2px}.bkg-t .l.up{background:var(--up)}.bkg-t .l.dn{background:var(--dn)}.bkg-t .p,.bkg-t .n{top:7px;width:12px;height:12px;margin-left:-6px;border-radius:50%}.bkp i.p.up{background:var(--up)}.bkp i.p.dn{background:var(--dn)}.bkp i.n{background:var(--bg1);border:2.5px solid var(--tx)}
.bkg-v b{font-weight:600;font-size:13px;color:var(--tx)}.bkg-v small{display:block;font-size:11px;color:var(--tx2)}@media(min-width:1101px){.bkg-v .k{display:none}}.bkg-v .up{color:var(--up)}.bkg-v .dn{color:var(--dn)}.bkg-v .fl{color:var(--tx3);font-size:9px;vertical-align:1px}.bkg-x{color:var(--tx2)}
@media(max-width:1100px){.bkg-r{grid-template-columns:1fr 1fr;gap:4px 12px}.bkg-r .bkp-b,.bkg-r .bkg-t,.bkg-u,.bkg-x{grid-column:1/-1}.bkg-r.bkg-h>span:not(.bkg-t){display:none}.bkg-v small{display:inline;margin-left:6px}}
@media(max-width:700px){.bkp .lnk-r{grid-template-columns:minmax(0,1fr)}}`;
