// js/terminal/ratesRepricedCore.js: WHAT REPRICED, the missing half of the Rates tab's lead (site map 2.12, owner 2026-12-30: "Yes to all six, continue with the
// build order"; review rv08: the summary "shows level but not what moved", the 4-week moves "sit in tiny chips inside a folded duplicate").
// Per central bank: how far the futures contract about 12 months out moved over one day, one week and four weeks, with the currency's own move beside it.
// Pure: no DOM, no fetch, no clock (now is passed in). Tested in ratesRepriced.test.mjs.
//
// NOTHING NEW IS MEASURED. Every figure is one the site already stores and already draws somewhere:
//   the contract's moves  /api/cb-expectations banks[CCY].rungs[] (the laptop's futures pull): weekBp, and dayBp / w4Bp from the same pull's day-ago and
//                         4-weeks-ago closes; for the ECB, BoE and BoJ the same three moves are also on path.strip[].movedBp (the chips of the futures card).
//   the currency's move   1 day and 1 week: the one strength read (/api/core/ccy-strength, % against the other seven); 20 sessions: the Global yields board's
//                         own "currency vs USD" column (/api/global-yields fxChg20d), so the dollar has none.
// It is a move in the contract's implied RATE, not in "basis points priced against the policy rate": a policy change inside the window does not distort it.
// DESCRIPTION ONLY: how far pricing moved, never which way a currency should go. The priced LEVELS stay the meeting-by-meeting board's (js/terminal/cbPricingCore.js).
import { at } from '../cbExpectations.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '202712' -> 'Dec 2027' */
export const monthWords = ym => { const m = /^(\d{4})(\d{2})/.exec(String(ym ?? '')); return m && MON[+m[2] - 1] ? `${MON[+m[2] - 1]} ${m[1]}` : ''; };
const nowYm = now => { const d = new Date(now); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
/** A move under this many basis points is drawn quiet and never named in the sentence (a futures tick or two). */
export const QUIET_BP = 3;

/**
 * repriced(cbx, now) -> { [ccy]: { month, contract, source, d1, w1, w4 } }: the contract nearest 12 months ahead and its moves in bp (null where the pull holds none).
 * A bank with no contract near 12 months, or a 'bill' strip (it carries a credit spread), is left out.
 */
export function repriced(cbx, now = Date.now()) {
  const out = {};
  for (const [c, b] of Object.entries(cbx?.banks ?? {})) {
    if (!b || b.kind === 'bill') continue;
    const r = at((b.rungs ?? []).filter(x => fin(x?.rate)), nowYm(now), 12); if (!r) continue;
    const strip = (b.path?.strip ?? []).find(s => s?.local && s.local === r.local)?.movedBp ?? null;
    const pick = (own, alt) => (fin(own) ? own : fin(alt) ? alt : null);
    out[c] = { month: r.month, contract: monthWords(r.month), source: b.source ? String(b.source).replace(/\s*\([A-Z0-9.]+, ?[A-Z.]+\)\s*$/, '') : null, d1: pick(r.dayBp, strip?.d1), w1: pick(r.weekBp, strip?.w1), w4: pick(r.w4Bp, strip?.w4),
      // the day of the prices and whether the "week" really is one (additive: d1, w1 and w4 are what they were). Read by the panel only.
      ...(r.on ? { on: r.on } : {}), ...(fin(r.weekRealBp) ? { w1Real: r.weekRealBp } : r.weekOk === false ? { w1Bad: r.weekFrom } : {}), ...(r.carried ? { carried: true } : {}) };
  }
  return out;
}

/**
 * moves(strength, yields) -> { [ccy]: { d1, w1, w4 } } in percent. strength = the /api/core/ccy-strength envelope; yields = /api/global-yields.
 * d1 / w1: against the other seven currencies. w4: against the dollar over 20 sessions (null for USD and for a currency the yields board does not carry).
 */
export function moves(strength, yields) {
  const S = strength?.data?.ccys ?? {}, Y = Object.fromEntries((yields?.rows ?? []).filter(r => r?.ccy && fin(r.fxChg20d)).map(r => [r.ccy, r.fxChg20d])), out = {};
  for (const c of new Set([...Object.keys(S), ...Object.keys(Y)])) out[c] = { d1: fin(S[c]?.d1?.pct) ? S[c].d1.pct : null, w1: fin(S[c]?.w1?.pct) ? S[c].w1.pct : null, w4: c !== 'USD' && fin(Y[c]) ? Y[c] : null };
  return out;
}

/** The newest day any bank holds a price for: a bank without one has no "1 day" figure to set beside the others. */
export const newestOn = R => Object.values(R ?? {}).map(x => x?.on).filter(Boolean).sort().at(-1) ?? null;
/** The moves as the panel prints them: no day's move for a bank whose last price is older than the newest day, no week's move where the older close is not about a week back. */
export function fair(R) {
  const n = newestOn(R); return Object.fromEntries(Object.entries(R ?? {}).map(([c, x]) => [c, { ...x, ...(n && x.on && x.on < n ? { d1: null, d1Why: `its last price is from ${dayMonth(x.on)}, before the ${dayMonth(n)} close the others have` } : {}), ...(fin(x.w1Real) ? { w1: x.w1Real } : {}), ...(x.w1Bad ? { w1: null, w1Why: `the older close held is from ${dayMonth(x.w1Bad)}, not about a week back` } : {}) }]));
}
export const bpWords = v => (!fin(v) ? '\u2013' : `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(Math.round(v))}bp`);
export const pctWords = (v, d = 1) => (!fin(v) ? '\u2013' : `${Number(Math.abs(v).toFixed(d)) === 0 ? '' : v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(d)}%`);

/**
 * The sentence above the table. banks = [{ ccy, bank }] in display order; R = repriced(); M = moves().
 * Names the largest four-week and the largest one-week repricing, each with the currency's own move in the nearest window the site holds. Plain description.
 */
export function sentence(banks, R, M) {
  R = fair(R); const have = (banks ?? []).filter(b => R?.[b.ccy]), on = newestOn(R);
  if (!have.length) return '';
  const top = k => have.filter(b => fin(R[b.ccy][k])).sort((a, b) => Math.abs(R[b.ccy][k]) - Math.abs(R[a.ccy][k]))[0] ?? null;
  const dirW = v => (v > 0 ? 'higher' : 'lower');
  const part = (k, words, fxK, fxWords) => {
    const b = top(k); if (!b) return '';
    const v = R[b.ccy][k], n = have.filter(x => fin(R[x.ccy][k])).length, of = n < have.length ? ` (of the ${n} banks with a figure for it)` : '';
    if (Math.abs(v) < QUIET_BP) return `Over ${words} no bank's pricing moved ${QUIET_BP}bp or more${of}.`;
    const fx = M?.[b.ccy]?.[fxK], others = have.filter(x => x !== b && fin(R[x.ccy][k]) && Math.abs(R[x.ccy][k]) >= QUIET_BP).sort((x, y) => Math.abs(R[y.ccy][k]) - Math.abs(R[x.ccy][k])).slice(0, 2);
    return `Over ${words} the ${b.bank} moved most${of}: ${bpWords(v)}, ${dirW(v)}${fin(fx) ? `; ${b.ccy} ${pctWords(fx)} ${fxWords}` : ''}.${others.length ? ` Next: ${others.map(x => `${x.bank} ${bpWords(R[x.ccy][k])}`).join(', ')}.` : ''}`;
  };
  return [part('w4', 'four weeks', 'w4', 'against the dollar in 20 sessions'), part('w1', 'one week', 'w1', 'against the other seven'), part('d1', on ? `one day, to ${dayMonth(on)},` : 'one day', 'd1', 'against the other seven')].filter(Boolean).join(' ');
}

const bpCls = v => (!fin(v) || Math.abs(v) < QUIET_BP ? 'muted' : v > 0 ? 'up' : 'dn');
const pcCls = v => (!fin(v) || Math.abs(v) < 0.3 ? 'muted' : v > 0 ? 'up' : 'dn');
const num = v => (!fin(v) ? '\u2013' : `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(Math.round(v))}`);

/** The six cells of one bank's row: contract move 1d / 1w / 4w in bp, then the currency 1d / 1w / 20 sessions in %. x = a class on every cell (the wide table's
 *  cells carry cbs-x, which a phone hides: there the same six cells are the compact table under it, phoneHtml). */
export function cellsHtml(ccy, R, M, x = '') {
  R = fair(R); const r = R?.[ccy] ?? null, m = M?.[ccy] ?? null;
  const tip = r ? `Move in the implied rate of the futures contract ending ${r.contract}${r.source ? ` (${r.source})` : ''}, in basis points. A move in the rate itself, so a policy change inside the window does not distort it.` : 'No futures contract about 12 months out is held for this bank.';
  const bp = (k, first) => `<td class="n mono ${bpCls(r?.[k])}${first ? ' cbs-g' : ''}${x ? ` ${x}` : ''}" title="${esc(r?.[`${k}Why`] ? `No figure: ${r[`${k}Why`]}.` : `${tip}${r?.on ? ` Close of ${dayMonth(r.on)}.` : ''}`)}">${num(r?.[k])}</td>`;
  const fx = (k, first, words) => `<td class="n mono ${pcCls(m?.[k])}${first ? ' cbs-g' : ''}${x ? ` ${x}` : ''}" title="${esc(`${ccy} ${words}`)}">${k === 'w4' && ccy === 'USD' ? '<span class="muted">base</span>' : pctWords(m?.[k])}</td>`;
  return bp('d1', true) + bp('w1') + bp('w4') + fx('d1', true, 'over the last 24 hours, against the other seven currencies') + fx('w1', false, 'over the last week, against the other seven currencies') + fx('w4', false, 'against the dollar over 20 sessions (the Global yields board\u2019s figure)');
}
/** The two header rows' extra cells: [group row, column row]. */
export const HEAD = {
  group: '<th colspan="3" class="cbs-g cbs-gh cbs-x" title="How far the futures contract about 12 months out moved, in basis points of implied rate">What repriced, bp</th><th colspan="3" class="cbs-g cbs-gh cbs-x" title="The currency\u2019s own move over nearly the same windows, in percent">The currency, %</th>',
  cols: '<th class="n cbs-g cbs-x">1 day</th><th class="n cbs-x">1 week</th><th class="n cbs-x">4 weeks</th><th class="n cbs-g cbs-x" title="against the other seven currencies, last 24 hours">1 day</th><th class="n cbs-x" title="against the other seven currencies, last week">1 week</th><th class="n cbs-x" title="against the dollar, 20 sessions">20 sess.</th>',
};
/** The same six figures per bank as a narrow table, shown on a phone only (the wide table hides them there, so no figure is a sideways scroll away). */
export function phoneHtml(banks, R, M) {
  return `<div class="cbs-phone"><table><thead><tr><th></th><th colspan="3" class="cbs-g cbs-gh">What repriced, bp</th><th colspan="3" class="cbs-g cbs-gh">The currency, %</th></tr><tr><th>Bank</th><th class="n cbs-g">1d</th><th class="n">1w</th><th class="n">4w</th><th class="n cbs-g">1d</th><th class="n">1w</th><th class="n">20s</th></tr></thead><tbody>${(banks ?? []).map(b => `<tr><td><b>${esc(b.bank)}</b></td>${cellsHtml(b.ccy, R, M)}</tr>`).join('')}</tbody></table></div>`;
}
export const NOTE = 'What repriced: the move in the implied rate of each bank\u2019s futures contract about 12 months out (hover a figure for the contract). A dash under 1 day means that bank has no price for the newest day. The currency: 1 day and 1 week against the other seven, 20 sessions against the dollar. Two descriptions side by side: a repricing was tested here as a lead on the currency and showed nothing, so neither column says where the other goes next.';

// ── the line above the table: the world's rate cycle, and what a central bank has on the calendar today ──
const CB_EVENT = /rate decision|interest rate|cash rate|monetary policy|minutes|speaks|testifies|press conference|fomc|mpc|beige book|policy statement|inflation report/i;
const NOT_BANK = /\b(president|prime minister|chancellor|treasury secretary|finance minister|trump|white house)\b/i;
const londonDay = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const londonClock = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
/** The central-bank events on the calendar for the London day of `now`: [{ ms, time, title, ccy, done }] in time order. events = the page's calendar rows. */
export function dueToday(events, now = Date.now()) {
  const day = londonDay(now);
  return (events ?? []).map(e => ({ title: String(e?.event ?? e?.title ?? '').trim(), ms: Number(e?.ms ?? Date.parse(e?.time)), ccy: e?.currency ?? e?.country ?? '' }))
    .filter(e => e.title && Number.isFinite(e.ms) && londonDay(e.ms) === day && CB_EVENT.test(e.title) && !NOT_BANK.test(e.title))
    .sort((a, b) => a.ms - b.ms).map(e => ({ ...e, time: londonClock(e.ms), done: e.ms < now }));
}
/** The nearest policy decision from the summary rows: { bank, date, days } or null. */
export function nextDecision(rows) {
  return (rows ?? []).filter(r => r?.next?.date && fin(r.next.days) && r.next.days >= 0).sort((a, b) => a.next.days - b.next.days).map(r => ({ bank: r.bank, date: r.next.date, days: r.next.days }))[0] ?? null;
}
function dayMonth(d) { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(d ?? '')); return m ? `${+m[2]} ${MON[+m[1] - 1]}` : ''; }
/** The last Fed minutes, once they are out (2027-01-02: the 30 December minutes came the evening before the month's biggest yield move, and the line that announced them vanished the moment
 *  they were published). f = /api/policy-extra fomc.minutes { of, date, out }; shown for four weeks. '' otherwise. */
export function minutesHtml(f, now = Date.now()) {
  if (!f?.out || !/^\d{4}-\d{2}-\d{2}$/.test(f.date ?? '') || now - Date.parse(f.date) > 28 * 864e5) return '';
  return `<span class="cbs-lead-i"><span class="lbl">Last Fed document</span> <a href="https://www.federalreserve.gov/monetarypolicy/fomcminutes${esc(String(f.of).replace(/-/g, ''))}.htm" target="_blank" rel="noopener">minutes of the ${esc(dayMonth(f.of))} meeting</a>, out ${esc(dayMonth(f.date))} <span class="muted">\u00b7 fuller than the statement: who wanted more, and why</span></span>`;
}
/**
 * leadHtml({ cycle, due, next, haveCalendar }): one line. cycle = { hiking, cutting, onHold, asOf } | null (the BIS count the rate-cycle panel already printed);
 * due = dueToday(); next = nextDecision(). The buttons carry data-rr-go ("cal" | "map"); the page wires them.
 */
export function leadHtml({ cycle = null, due = [], next = null, haveCalendar = true, minutes = null, now = Date.now() } = {}) {
  const cyc = cycle && fin(cycle.hiking) ? `<span class="cbs-lead-i" data-surface="panel.macro.ratecycle"><span class="lbl">The world\u2019s rate cycle</span> <b>${cycle.hiking}</b> central banks hiking, <b>${cycle.cutting}</b> cutting, <b>${cycle.onHold}</b> on hold, by their moves of the last three months <span class="muted">(BIS, to ${esc(monthWords(String(cycle.asOf ?? '').replace('-', '')) || cycle.asOf)})</span> <button type="button" class="btn cbs-lead-b" data-rr-go="map">on the map</button></span>` : '';
  const list = due.map(e => `${e.done ? '<span class="muted">' : '<b>'}${esc(e.time)} ${esc(e.title)}${e.done ? ' (done)</span>' : '</b>'}`).join(' \u00b7 ');
  const dueTxt = !haveCalendar ? '' : `<span class="cbs-lead-i"><span class="lbl">Due today, London time</span> ${due.length ? list : 'no central-bank event on the calendar'}${next ? ` <span class="muted">\u00b7 next decision: ${esc(next.bank)} ${esc(dayMonth(next.date))}${next.days === 0 ? ', today' : next.days === 1 ? ', tomorrow' : `, in ${next.days} days`}</span>` : ''} <button type="button" class="btn cbs-lead-b" data-rr-go="cal">open the Calendar</button></span>`;
  const mins = minutesHtml(minutes, now);
  return cyc || dueTxt || mins ? `<div class="cbs-lead">${cyc}${dueTxt}${mins}</div>` : '';
}

/** Scoped to the summary card (.cbs-card) and its lead line; theme tokens only. */
export const CSS = `.cbs-lead{display:flex;flex-wrap:wrap;gap:6px 26px;align-items:baseline;margin:0 0 10px;font-size:13px;line-height:1.5}.cbs-lead-i .lbl{margin-right:6px}.cbs-lead-b{font-size:10.5px;padding:2px 8px;margin-left:6px}
.cbs-say{margin:2px 0 10px;font-size:13.5px;line-height:1.5;color:var(--tx)}.cbs-say .lbl{margin-right:6px}
.cbs-card th.cbs-gh{text-align:center;border-bottom:1px solid var(--line2);padding-bottom:3px}.cbs-card .cbs-g{border-left:1px solid var(--line2);padding-left:12px}
.cbs-card td:nth-child(4){min-width:158px}.cbs-card td.cbs-real{white-space:nowrap}.cbs-card td.cbs-real small{display:block;font-size:10.5px;color:var(--tx3)}
.cbs-phone{display:none}
@media(max-width:700px){.cbs-lead{font-size:12.5px;gap:6px 14px}.cbs-say{font-size:13px}.cbs-card .cbs-x{display:none}.cbs-phone{display:block;margin:0 0 10px}.cbs-card .cbs-phone table{min-width:0;width:100%}.cbs-card .cbs-phone td,.cbs-card .cbs-phone th{padding:5px 4px;font-size:11.5px}.cbs-card .cbs-phone .cbs-g{padding-left:6px}.cbs-card .cbs-phone td:nth-child(4){min-width:0}}`;
