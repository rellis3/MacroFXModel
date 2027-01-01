// js/terminal/banksPlain.js: RATES IN PLAIN WORDS. One line per central bank: where its rate is, what markets expect next, and whether that has changed in a month.
// Owner, 2026-12-30: "do Currencies then Rates the same way" (plans/OWNER_DECISIONS.md, the plain-words rule). The table it leads stays whole, in the fold under it.
// Nothing new is measured: every figure is one the summary row already holds (js/terminal/cbSummaryCore.js rows(), the core pricing store) or the table's own "what repriced" cell
// (js/terminal/ratesRepricedCore.js). What it means for each currency is the card above it (linkStoryCore.js ratesMeaning), so the page says that once.
// Pure: no DOM, no fetch, no clock. Tested in banksPlain.test.mjs.
import { curveAge, dayMon } from './boeCurveNote.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLACE = { USD: 'the US', EUR: 'the euro area', GBP: 'the UK', JPY: 'Japan', AUD: 'Australia', NZD: 'New Zealand', CAD: 'Canada', CHF: 'Switzerland' };
const FULL = { USD: 'US: the Fed', EUR: 'Euro area: the ECB', GBP: 'UK: the Bank of England', JPY: 'Japan: the Bank of Japan', AUD: 'Australia: the RBA', NZD: 'New Zealand: the RBNZ', CAD: 'Canada: the Bank of Canada', CHF: 'Switzerland: the SNB' };
const N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'], list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** Under this many hundredths of a point over a year, no move is expected: half of one ordinary quarter-point move. */
export const YEAR_BP = 12.5;

const nextWords = p => {
  if (!fin(p?.prob)) return null; const a = Math.abs(p.prob), w = p.prob > 0 ? 'a rise' : 'a cut', on = p.date ? ` on ${dayMon(p.date)}` : ' at the next meeting';
  return a >= 0.6 ? `Markets expect ${w}${on}` : a >= 0.45 ? `Markets see ${w}${on} as about a coin toss` : a >= 0.35 ? `Markets see about a ${Math.round(a * 100)}% chance of ${w}${on}` : a >= 0.2 ? `Markets think ${w}${on} is possible but not likely` : `Markets expect no change${on}`;
};
const yearWords = m12 => { if (!fin(m12)) return null; if (Math.abs(m12) < YEAR_BP) return 'little change over the next year'; const n = Math.max(1, Math.round(Math.abs(m12) / 25)); return `about ${N[n] ?? n} ${m12 > 0 ? (n === 1 ? 'rise' : 'rises') : (n === 1 ? 'cut' : 'cuts')} in all over the next year`; };
/** The day the pricing is from, when it is old; '' when it is current. */
const oldDay = s => { const at = Date.parse(s?.asOf); if (!Number.isFinite(at) || !fin(s.ageH)) return ''; return curveAge(new Date(at).toISOString().slice(0, 10), at + s.ageH * 36e5).old ? dayMon(s.asOf) : ''; };

/** One bank's sentence. r = a cbSummaryCore row; w4 = how far the rate expected a year out moved in four weeks (hundredths of a point) or null. */
export function bankLine(r, w4 = null, loading = false) {
  const out = [r.rate ? `Its rate is ${r.rate}.` : ''], nx = nextWords(r.nextPriced), yr = yearWords(r.m12), old = oldDay(r.pricedFrom);
  if (nx || yr) out.push(`${nx ? `${nx}${yr ? `, and ${yr}` : ''}` : `Markets expect ${yr}`}${old ? ` (from the newest full set of figures, ${old})` : ''}.`);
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
export const LESSON = 'A currency usually gains when its expected interest rates rise faster than other countries\u2019. What markets already expect is already in the price, so it is the surprise that moves it.';

/** lead = the world's rate cycle and what is due today (ratesRepricedCore.leadHtml), unchanged. */
export function banksHtml(rows, { repriced = null, flag = {}, lead = '', loading = false } = {}) {
  if (!rows?.some(r => r.rate || r.next || fin(r.m12))) return '';
  const say = banksLead(rows);
  return `<div class="card lnk bkp"><div class="lnk-h"><span class="lbl">What each central bank is expected to do</span><span class="chip">what markets price, not a forecast</span></div>${say ? `<p class="lnk-say">${esc(say)}</p>` : ''}
<div class="lnk-r"><span class="lnk-k">How it works</span><div>${esc(LESSON)}</div></div>
${rows.map(r => `<div class="lnk-r"><button type="button" class="bkp-b" data-ccy="${esc(r.ccy)}" title="Opens ${esc(r.ccy)}'s card"><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> ${esc(FULL[r.ccy] ?? r.bank)}</button><div>${esc(bankLine(r, repriced?.[r.ccy]?.w4 ?? null, loading))}</div></div>`).join('')}${lead}</div>`;
}
export const CSS = `.bkp .lnk-r{grid-template-columns:230px minmax(0,1fr);font-size:14px}.bkp-b{cursor:pointer;border:0;background:none;padding:0;text-align:left;color:var(--tx);font:600 13.5px/1.55 var(--sans)}.bkp-b:hover{color:var(--pur2)}.bkp .cbs-lead{margin:12px 0 0;padding-top:12px;border-top:1px solid var(--line)}@media(max-width:700px){.bkp .lnk-r{grid-template-columns:minmax(0,1fr)}}`;
