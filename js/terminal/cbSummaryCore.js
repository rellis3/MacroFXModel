// js/terminal/cbSummaryCore.js: the summary row per central bank at the top of the Macro tab's "Rates & central banks" section (2026-11-29 declutter).
// One row per bank: the policy rate, the stance of the last statement, the next meeting, the move the short-rate futures price over about 3 months and
// the path over about 12 months. Every detailed board sits below it, folded (macroSubtabs.js foldHtml). Pure: no DOM, no fetch, no clock (now is passed in).
// It only re-reads numbers the boards below already draw (/api/policy-rates, /api/cb-board, /api/cb-expectations, /api/cb-pricing): nothing new is computed or guessed.
// The next-meeting cell carries the chance of a 25bp move priced at that meeting, from the meeting-by-meeting board (js/terminal/cbPricingCore.js nextPriced).

const fin = v => v != null && v !== '' && Number.isFinite(+v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STANCE_TH = 0.5;   // the same threshold as js/terminal/cbBoardCore.js stanceOf (cbSummary.test.mjs checks they match)
export const stanceWord = score => (!fin(score) ? null : +score >= STANCE_TH ? 'HAWKISH' : +score <= -STANCE_TH ? 'DOVISH' : 'NEUTRAL');

/** A priced change in basis points as words: "+12bp", "−48bp (about 2 cuts)". null for no number. */
export function bpText(bp) {
  if (!fin(bp)) return null;
  const v = Math.round(+bp), moves = Math.round(Math.abs(v) / 25);
  const sign = v > 0 ? '+' : v < 0 ? '−' : '';
  return `${sign}${Math.abs(v)}bp${moves >= 1 ? ` (about ${moves} ${v > 0 ? (moves === 1 ? 'hike' : 'hikes') : (moves === 1 ? 'cut' : 'cuts')})` : ''}`;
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
 *   cbx     /api/cb-expectations banks ({ [ccy]: { m3: { bp }, m12: { bp } } }) or null
 *   priced  cbPricingCore.nextPriced(/api/cb-pricing): { [ccy]: { date, text } } or null
 *   priced12 cbPricingCore.m12Priced(/api/cb-pricing): { [ccy]: { bp, date, source } } or null. Single voice: where the meeting-by-meeting board has a
 *           12-month figure the path column shows that same number (and names its source); the futures rung nearest 12 months is the fallback only.
 * -> [{ ccy, bank, rate, rateAsOf, stance, score, next, nextPriced, m3, m12, m12Source, path }]; a missing piece is null, never filled in.
 */
export function rows({ ccys = [], policy = () => null, board = null, cbx = null, bankName = {}, priced = null, priced12 = null } = {}) {
  const tiles = (board?.banks ?? []).filter(b => b && !String(b.id ?? '').startsWith('beige'));
  return ccys.map(c => {
    const t = tiles.find(b => b.ccy === c) ?? null, p = policy(c) ?? null, x = cbx?.[c] ?? null;
    const score = t?.status === 'read' && fin(t?.read?.score) ? +t.read.score : null;
    return {
      ccy: c, bank: t?.bank ?? bankName[c] ?? c,
      rate: p?.text ?? null, rateAsOf: p?.asOf ?? null,
      stance: stanceWord(score), score,
      next: t?.next?.date ? { date: t.next.date, days: fin(t.next.days) ? +t.next.days : null } : null,
      nextPriced: priced?.[c]?.text ? { date: priced[c].date ?? null, text: String(priced[c].text) } : null,
      ...(() => {
        const p12 = priced12?.[c], use = fin(p12?.bp);
        const m12 = use ? +p12.bp : fin(x?.m12?.bp) ? +x.m12.bp : null;
        return { m3: fin(x?.m3?.bp) ? +x.m3.bp : null, m12, path: pathWord(m12),
          m12Source: use ? `meeting by meeting${p12.date ? `, by the ${p12.date} meeting` : ''}${p12.source ? ` (${p12.source})` : ''}` : m12 != null ? 'the futures contract nearest 12 months (/api/cb-expectations)' : null };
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

/** The summary card. flag = ccy -> emoji. Each row opens the bank's currency card (data-ccy, as on the eight cards). */
export function summaryHtml(list, { flag = {} } = {}) {
  if (!list?.length) return '';
  const any = list.some(r => r.rate || r.next || r.m3 != null || r.m12 != null);
  if (!any) return '';
  const body = list.map(r => `<tr class="click" tabindex="0" data-ccy="${esc(r.ccy)}"><td><span aria-hidden="true">${flag[r.ccy] ?? ''}</span> <b>${esc(r.bank)}</b></td><td class="n mono"${r.rateAsOf ? ` title="as of ${esc(r.rateAsOf)}"` : ''}>${esc(r.rate ?? '–')}</td><td>${r.stance ? `<span class="chip ${r.stance === 'HAWKISH' ? 'gold' : r.stance === 'DOVISH' ? 'pur' : ''}" title="last statement's tone ${r.score > 0 ? '+' : ''}${r.score.toFixed(2)} on −1 dovish to +1 hawkish">${esc(r.stance.toLowerCase())}</span>` : '<span class="muted">–</span>'}</td><td class="mono">${esc(nextText(r.next))}${pricedText(r)}</td><td class="n mono ${tone(r.m3)}">${esc(bpText(r.m3) ?? '–')}</td><td class="mono ${tone(r.m12)}"${r.m12Source ? ` title="${esc(r.m12Source)}"` : ''}>${r.m12 != null ? `${esc(r.path)} · ${esc(bpText(r.m12))}` : '–'}</td></tr>`).join('');
  return `<div class="card cbs-card"><div class="ch"><span class="lbl">Rates &amp; central banks · one row per bank</span><span class="r muted">policy rate, last statement, next meeting, what the futures price · each board is folded below</span></div>
<div class="scroll"><table><thead><tr><th>Bank</th><th class="n">Policy rate</th><th>Last statement</th><th>Next meeting</th><th class="n" title="the change the short-rate futures price by about 3 months, against today's policy rate">Priced ~3m</th><th title="the change priced by about 12 months">Path ~12m</th></tr></thead><tbody>${body}</tbody></table></div>
<p class="muted" style="font-size:12px;margin:6px 0 0">Futures pricing, not a forecast; 25bp is one standard move; tone is descriptive (it is priced within 30 minutes of the statement). A dash means the source has no reading, never an estimate.</p></div>`;
}
