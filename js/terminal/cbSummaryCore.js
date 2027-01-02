// js/terminal/cbSummaryCore.js: the summary row per central bank at the top of the Macro tab's "Rates & central banks" section (2026-11-29 declutter).
// One row per bank: the policy rate, the stance of the last statement, the next meeting, the move the short-rate futures price over about 3 months and
// the path over about 12 months. Every detailed board sits below it, folded (macroSubtabs.js foldHtml). Pure: no DOM, no fetch, no clock (now is passed in).
// It only re-reads numbers the boards below already draw (/api/policy-rates, /api/cb-board, /api/cb-pricing): nothing new is computed or guessed.
// The next-meeting cell carries the chance of a 25bp move priced at that meeting, from the meeting-by-meeting board (js/terminal/cbPricingCore.js nextPriced).
// CORE BRAIN (2026-12-03, owner approved): the ~3m and ~12m columns read the core central-bank pricing store (js/core/cbPricing.js, the same answer as
// /api/core/cb-pricing: data.banks[CCY].m3 / .m12, the cumulative bp at the last meeting inside the horizon). Until 2026-12-02 the ~3m column read the
// /api/cb-expectations futures rung nearest 3 months (one contract month, not the meetings: CAD 36bp vs 57bp on 2026-12-02).

import { coreStore, yearAgainstUs, onSameDay } from '../core/cbPricing.js';
import { roundBp, bpWhole } from './bpRound.js';
import { curveAge, dayMon } from './boeCurveNote.js';
import * as RR from './ratesRepricedCore.js';
import { priceDayText, carriedWhy } from './cbPricingCore.js';
export { realTen, realCells } from '../core/realTen.js';

/** The core store's banks from the /api/cb-pricing body the page already holds (coreStore is pure: same input, same answer as /api/core/cb-pricing). */
export function coreBanksOf(pricing, now = Date.now()) {
  if (!pricing?.ok) return null;
  try { return coreStore(pricing, now)?.data?.banks ?? null; } catch { return null; }
}

/** How many more points bank a is priced to add than bank b over the year, both on one day: { bp, on } or null. For the policy-rate gap table, which then says where each gap is heading. */
export function yearGap(core, a, b) { const s = a === b ? null : onSameDay(core?.[a], core?.[b]); return s && Number.isFinite(s.a.m12) && Number.isFinite(s.b.m12) ? { bp: Math.round((s.a.m12 - s.b.m12) * 10) / 10, on: s.on } : null; }

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STANCE_TH = 0.5;   // the same threshold as js/terminal/cbBoardCore.js stanceOf (cbSummary.test.mjs checks they match)
export { banksHtml, CSS as BANKS_CSS } from './banksPlain.js';
export const stanceWord = score => (!fin(score) ? null : +score >= STANCE_TH ? 'HAWKISH' : +score <= -STANCE_TH ? 'DOVISH' : 'NEUTRAL');

/** A priced change in basis points as words: "+12bp", "−48bp (about 2 cuts)". null for no number. */
export function bpText(bp) {
  if (!fin(bp)) return null;
  const v = roundBp(bp), moves = Math.round(Math.abs(v) / 25);
  return `${bpWhole(bp)}${moves >= 1 ? ` (about ${moves} ${v > 0 ? (moves === 1 ? 'hike' : 'hikes') : (moves === 1 ? 'cut' : 'cuts')})` : ''}`;
}
/** The path over ~12 months in one word: cuts priced, hikes priced or on hold (a move under 10bp is read as on hold). */
export function pathWord(m12) {
  if (!fin(m12)) return null;
  return Math.abs(+m12) < 10 ? 'on hold' : +m12 < 0 ? 'cuts priced' : 'hikes priced';
}

/**
 * rows({ ccys, policy, board, cbx }):
 *   ccys    the currencies in display order
 *   policy  ccy -> { text, asOf } | null   (the page's polTxt / pol, the bank's own series)
 *   board   /api/cb-board payload ({ banks: [{ ccy, id, bank, read: { score }, next: { date, days } }] }) or null
 *   core    the core store's banks (coreBanksOf(/api/cb-pricing) = /api/core/cb-pricing data.banks): { [ccy]: { m3: { bp, date }, m12: { bp, date }, source } } or null.
 *           THE source of the ~3m and ~12m columns since 2026-12-03.
 *   cbx     no longer read (kept in the signature so older callers do not break; the /api/cb-expectations rungs were the ~3m source until 2026-12-02)
 *   priced  cbPricingCore.nextPriced(/api/cb-pricing): { [ccy]: { date, text } } or null
 *   priced12 cbPricingCore.m12Priced(/api/cb-pricing): { [ccy]: { bp, date, source } } or null. The same number as the core's m12 (both read /api/cb-pricing);
 *           used only when no core is passed.
 * -> [{ ccy, bank, rate, rateAsOf, stance, score, next, nextPriced, m3, m12, m12Source, path }]; a missing piece is null, never filled in.
 */
export function rows({ ccys = [], policy = () => null, board = null, cbx = null, bankName = {}, priced = null, priced12 = null, core = null } = {}) {
  const rel = core ? yearAgainstUs(core) : {};
  const tiles = (board?.banks ?? []).filter(b => b && !String(b.id ?? '').startsWith('beige'));
  return ccys.map(c => {
    const t = tiles.find(b => b.ccy === c) ?? null, p = policy(c) ?? null, k = core?.[c] ?? null;
    const score = t?.status === 'read' && fin(t?.read?.score) ? +t.read.score : null;
    return {
      ccy: c, bank: t?.bank ?? bankName[c] ?? c,
      rate: p?.text ?? null, rateAsOf: p?.asOf ?? null,
      pricedOn: k?.source?.asOf ? String(k.source.asOf).slice(0, 10) : null, pricedAgeH: fin(k?.source?.ageH) ? +k.source.ageH : null,
      stance: stanceWord(score), score,
      next: t?.next?.date ? { date: t.next.date, days: fin(t.next.days) ? +t.next.days : null } : null,
      nextPriced: priced?.[c]?.text ? { date: priced[c].date ?? null, text: String(priced[c].text), ...(fin(priced[c].prob) ? { prob: +priced[c].prob } : {}), ...(priced[c].range ? { range: priced[c].range } : {}), ...(priced[c].shared ? { shared: priced[c].shared } : {}) } : null,
      ...(rel[c] ? { rel: rel[c] } : {}),
      ...(() => {
        // the core when the page holds it; else the meeting-by-meeting board's own 12-month figure (the same number). Never the /api/cb-expectations rung.
        const p12 = core ? (fin(k?.m12?.bp) ? { bp: +k.m12.bp, date: k.m12.date ?? null, source: k.source?.label ?? null } : null) : priced12?.[c], use = fin(p12?.bp);
        const m12 = use ? +p12.bp : null;
        return { m3: fin(k?.m3?.bp) ? +k.m3.bp : null, m12, path: pathWord(m12),
          pricedFrom: k?.source?.asOf ? { asOf: k.source.asOf, ageH: fin(k.source.ageH) ? +k.source.ageH : null, laptop: !!k.source.laptop, ...(k.source.pulledAt ? { pulledAt: k.source.pulledAt } : {}), ...(k.source.carried ? { carried: true } : {}) } : null,
          m12Source: use ? `meeting by meeting${p12.date ? `, by the ${p12.date} meeting` : ''}${p12.source ? ` (${p12.source})` : ''}` : null };
      })(),
    };
  });
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayMonth = d => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[2]} ${MON[+m[1] - 1]}` : ''; };
const nextText = n => (!n ? '–' : `${dayMonth(n.date)}${n.days == null ? '' : n.days === 0 ? ' · today' : n.days === 1 ? ' · tomorrow' : ` · in ${n.days} days`}`);
const tone = v => (!fin(v) || Math.abs(v) < 0.5 ? '' : v > 0 ? 'up' : 'dn');
// the chance priced at the next meeting, under its date; the date is named when the priced meeting is not the one in the cell
const pricedText = r => (!r.nextPriced ? '' : `<br><span class="muted" style="font-size:11px;font-family:inherit">${r.next?.date && r.nextPriced.date && r.nextPriced.date !== r.next.date ? `${esc(dayMonth(r.nextPriced.date))}: ` : ''}${esc(r.nextPriced.text)}</span>`);

// the day a row's pricing is from, when it is not the fresh pull: the BoE's curve is a dated official file that can stand still (site review 2026-12-29)
const oldPricing = r => {
  const s = r.pricedFrom, at = Date.parse(s?.asOf);
  // 2027-01-02: every row says the day of its prices; a strip the last pull did not refresh says "carried over"
  if (s?.laptop && /^\d{4}-\d{2}-\d{2}$/.test(s.asOf)) return ` <span class="${s.carried ? 'chip gold' : 'muted'}" style="font-size:10px;white-space:nowrap" title="${esc(carriedWhy(s) || `The futures closes behind this row are from ${dayMon(s.asOf)}.`)}">${esc(priceDayText(s))}</span>`;
  if (!s || !Number.isFinite(at) || !fin(s.ageH)) return '';
  const now = at + s.ageH * 36e5, a = curveAge(new Date(at).toISOString().slice(0, 10), now); if (!a.old) return '';
  return ` <span class="chip gold" style="font-size:9.5px" title="${esc(`This row's pricing is from ${dayMon(s.asOf)}: ${a.words}.${a.pause ? ` ${a.pause.note}` : ''}`)}">${s.laptop ? 'pull' : 'curve'} of ${esc(dayMon(s.asOf))}</span>`;
};
/** The one line under the table: when the pricing was taken. */
export function pricedStamp(list) {
  const S = (list ?? []).filter(r => r.pricedFrom && (r.m3 != null || r.m12 != null)), lap = S.filter(r => r.pricedFrom.laptop).map(r => r.pricedFrom.asOf).sort().at(-1), own = S.filter(r => !r.pricedFrom.laptop);
  const days = [...new Set(S.filter(r => r.pricedFrom.laptop && /^\d{4}-\d{2}-\d{2}$/.test(r.pricedFrom.asOf)).map(r => r.pricedFrom.asOf))].sort();
  if (days.length) return [`futures closes of ${days.map(d => dayMon(d)).join(' and ')}, as each row says`, ...own.map(r => `${r.bank} from its own curve of ${dayMon(r.pricedFrom.asOf)}`)].join('; ');
  const at = lap ? new Date(lap) : null, clock = at && /T/.test(lap) ? ` ${at.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false })} London` : '';
  return [lap ? `futures pulled ${dayMon(lap)}${clock}` : '', ...own.map(r => `${r.bank} from its own curve of ${dayMon(r.pricedFrom.asOf)}`)].filter(Boolean).join('; ');
}

/** The summary card. flag = ccy -> emoji. Each row opens the bank's currency card (data-ccy, as on the eight cards).
 *  2026-12-30 (site map 2.12), all optional, the card is the older one without them:
 *    repriced / moves  ratesRepricedCore.repriced() / .moves(): six more cells per row, what repriced over 1 day, 1 week, 4 weeks and the currency's own move
 *    real              { [ccy]: { text, sub, title } }: the 10-year after inflation (the eight cards' figure, merged in as a column); a bank with none shows a dash
 *    lead              html drawn above the table (the world's rate cycle and what is due today) */
export function summaryHtml(list, { flag = {}, repriced = null, moves = null, real = null, lead = '' } = {}) {
  if (!list?.length) return '';
  const any = list.some(r => r.rate || r.next || r.m3 != null || r.m12 != null);
  if (!any) return '';
  const anyIx = real && Object.values(real).some(x => x?.indexed);
  const body = list.map(r => `<tr class="click" tabindex="0" data-ccy="${esc(r.ccy)}"><td><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> <b>${esc(r.bank)}</b></td><td class="n mono"${r.rateAsOf ? ` title="as of ${esc(r.rateAsOf)}"` : ''}>${esc(r.rate ?? '–')}</td><td>${r.stance ? `<span class="chip ${r.stance === 'HAWKISH' ? 'gold' : r.stance === 'DOVISH' ? 'pur' : ''}" title="last statement's tone ${r.score > 0 ? '+' : ''}${r.score.toFixed(2)} on −1 dovish to +1 hawkish">${esc(r.stance.toLowerCase())}</span>` : '<span class="muted">–</span>'}</td><td class="mono">${esc(nextText(r.next))}${pricedText(r)}</td><td class="n mono ${tone(r.m3)}">${esc(bpText(r.m3) ?? '–')}</td><td class="mono ${tone(r.m12)}"${r.m12Source ? ` title="${esc(r.m12Source)}"` : ''}>${r.m12 != null ? `${esc(r.path)} · ${esc(bpText(r.m12))}${oldPricing(r)}` : '–'}${(r.stance === 'HAWKISH' && r.path === 'cuts priced') || (r.stance === 'DOVISH' && r.path === 'hikes priced') ? `<br><span class="muted" style="font-size:11px;font-family:inherit">the last statement leaned the other way</span>` : ''}</td>${repriced ? RR.cellsHtml(r.ccy, repriced, moves, 'cbs-x') : ''}${real ? `<td class="n mono cbs-real cbs-g"${real[r.ccy]?.title ? ` title="${esc(real[r.ccy].title)}"` : ' title="No 10-year yield and inflation figure are both held for this country."'}>${real[r.ccy]?.text ? `${esc(real[r.ccy].text)}${real[r.ccy].sub ? `<small>${esc(real[r.ccy].sub)}</small>` : ''}` : '<span class="muted">–</span>'}</td>${anyIx ? `<td class="n mono cbs-real">${real[r.ccy]?.indexed ? `${esc(real[r.ccy].indexed.text)}<small>${esc(real[r.ccy].indexed.sub)}</small>` : '<span class="muted">–</span>'}</td>` : ''}` : ''}</tr>`).join('');
  const say = repriced ? RR.sentence(list.map(r => ({ ccy: r.ccy, bank: r.bank })), repriced, moves) : '', wide = repriced || real;
  return `<div class="card cbs-card" data-jump="Rates &amp; central banks"><style>@media(max-width:700px){.cbs-card .scroll table{min-width:${real ? 720 : 620}px}.cbs-card .scroll td,.cbs-card .scroll th{padding-left:6px;padding-right:6px}.cbs-card .scroll td:nth-child(4){min-width:170px}.cbs-card .scroll td:first-child,.cbs-card .scroll th:first-child{position:sticky;left:0;background:var(--bg1);z-index:1}}${wide || lead ? RR.CSS : ''}</style>${lead}<div class="ch"><span class="lbl">Rates &amp; central banks · one row per bank</span><span class="r muted">policy rate, last statement, next meeting, what the futures price${repriced ? ', what repriced' : ''} · a row opens that currency</span></div>${say ? `<p class="cbs-say"><span class="lbl">What repriced</span>${esc(say)}</p>` : ''}
${repriced ? RR.phoneHtml(list.map(r => ({ ccy: r.ccy, bank: r.bank })), repriced, moves) : ''}<div class="scroll"><table><thead>${repriced ? `<tr class="cbs-x"><th colspan="6"></th>${RR.HEAD.group}${real ? `<th${anyIx ? ' colspan="2" class="cbs-g cbs-gh"' : ''}>${anyIx ? 'After inflation' : ''}</th>` : ''}</tr>` : ''}<tr><th>Bank</th><th class="n">Policy rate</th><th>Last statement</th><th>Next meeting</th><th class="n" title="the change priced by the last meeting inside about 3 months, against today's policy rate (meeting by meeting, the core pricing store)">Priced ~3m</th><th title="the change priced by about 12 months">Path ~12m</th>${repriced ? RR.HEAD.cols : ''}${real ? `<th class="n cbs-g" title="The 10-year yield less the latest consumer-price inflation: the same sum for every country, each dated">10-year after inflation</th>${anyIx ? '<th class="n" title="The yield on an inflation-protected bond, where one is held. A different measure: it takes off the inflation buyers expect, not the last figure, so compare it only with others in this column">Protected bond</th>' : ''}` : ''}</tr></thead><tbody>${body}</tbody></table></div>
<p class="muted" style="font-size:12px;margin:6px 0 0">${pricedStamp(list) ? `Pricing: ${esc(pricedStamp(list))}. ` : ''}Futures pricing, not a forecast; 25bp is one standard move; tone is descriptive (it is priced within 30 minutes of the statement). A dash means the source has no reading, never an estimate.${repriced ? ` ${esc(RR.NOTE)}` : ''}</p></div>`;
}
