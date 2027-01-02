// js/terminal/morningLetter.js: the parts of Today that make it read as a morning letter (owner, 2026-12-30, item 2 of the list: what happened, who is positioned where, key levels, what is
// due, what would change it). Two blocks: WHO IS POSITIONED WHERE (core cot) and WHAT IS DUE (core event-calendar) set beside what each release would change (js/core/storyChange.js, as
// js/terminal/storyChangeCard.js prints it). Pure: no DOM, no fetch, nothing worked out beyond picking and wording. Tested in morningLetter.test.mjs.
import { esc, NAME } from './worldStoryCore.js';
import { stripHtml, marksHtml, CSS as PPR_CSS } from './pastPrints.js';
import { byEvent, sidesOf, sideText, whenOf } from './storyChangeCard.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), DAY = 864e5, HI = 90, LO = 10;
const MK = { ...NAME, USD: 'Dollar', GOLD: 'Gold', NQ: 'Nasdaq', ES: 'S&P 500' }, ORDER = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'GOLD', 'NQ', 'ES'];
const low = n => (n === 'Gold' ? 'gold' : `the ${/^(Pound|Euro|Yen|Dollar)$/.test(n) ? n.toLowerCase() : n}`), list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const dm = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };

/** At an extreme of its own history but small for the size of its market: the pound on 28 Dec 2026, the lowest in three years at 1.8% of all contracts. */
const small = r => fin(r.netPctOI) && Math.abs(r.netPctOI) < 5;
/** Who sits at an extreme of their own three years, which way they are placed, and what moved most in the last report. A high percentile with a net short is "less short than usual", never "long". */
export function positioned(env) {
  const M = env?.data?.markets; if (!M) return null;
  const rows = ORDER.filter(k => fin(M[k]?.net) && fin(M[k]?.pct)).map(k => ({ k, name: MK[k], ...M[k] })); if (!rows.length) return null;
  const long = rows.filter(r => r.pct >= HI && r.net > 0), short = rows.filter(r => r.pct <= LO && r.net < 0), odd = rows.filter(r => (r.pct >= HI && r.net <= 0) || (r.pct <= LO && r.net >= 0));
  const big = rows.filter(r => fin(r.week?.pp)).sort((a, b) => Math.abs(b.week.pp) - Math.abs(a.week.pp))[0] ?? null;
  return { rows, long, short, odd, big: big && Math.abs(big.week.pp) >= 2 ? big : null, date: rows.map(r => r.reportDate).sort().at(-1) };
}
export function positionedHtml(env) {
  const p = positioned(env); if (!p) return '';
  const nm = xs => esc(list(xs.map(r => low(r.name)))), bar = r => `<span class="mlt-b" data-sz="${small(r) ? 'small' : ''}" title="${esc(`${r.name}: speculators are net ${r.net >= 0 ? 'long' : 'short'}, higher than ${r.pct}% of the last three years' reports`)}"><b>${esc(r.name)}</b><i><u style="left:${Math.max(0, Math.min(100, r.pct))}%" class="${r.pct >= HI ? 'up' : r.pct <= LO ? 'dn' : ''}"></u></i><small>net ${r.net >= 0 ? 'long' : 'short'}${fin(r.netPctOI) ? ` ${Math.abs(r.netPctOI).toFixed(1)}%` : ''}</small></span>`, slight = p.short.concat(p.long).filter(small), deep = xs => xs.filter(r => !small(r));
  const say = [deep(p.short).length ? `Speculators are crowded <b>short ${nm(deep(p.short))}</b>.` : '', deep(p.long).length ? `They are crowded <b>long ${nm(deep(p.long))}</b>.` : '', slight.length ? `${esc(cap(list(slight.map(r => `${low(r.name)} is only slightly net ${r.net >= 0 ? 'long' : 'short'} (${Math.abs(r.netPctOI).toFixed(1)}%), though that is ${r.pct <= LO ? 'the lowest' : 'the highest'} in three years`))))}.` : '', !p.long.length && !p.short.length ? 'Nobody is crowded: no market here is at an extreme of its last three years.' : '',
    p.odd.length ? `${esc(cap(list(p.odd.map(r => `${low(r.name)} is ${r.net >= 0 ? 'the least long' : 'the least short'} it has been in a long while`))))}.` : '', p.big ? `The biggest change in the last report, for the size of the market, was ${p.big.week.pp > 0 ? 'buying of' : 'selling of'} ${esc(low(p.big.name))}.` : ''].filter(Boolean).join(' ');
  return `<div class="card fxm mlt"><div class="fxm-h"><span class="lbl">Who is positioned where</span><span class="r muted">US regulator's report of ${esc(dm(p.date))}</span></div>
<p class="mlt-p">${say}</p><div class="mlt-bs">${p.rows.map(bar).join('')}</div>
<details class="tdy-n" data-keep="crowd"><summary>How to read this</summary><p class="muted fxm-foot">Each mark runs from the most short to the most long of its own three years. The percentage is the net position as a share of all open contracts, so a small one is not a big bet even at the end of its range. A crowd means many people would have to get out the same way if the story turned. It does not say when: on big release days price has drifted against the crowd by only about 6% of a usual day.</p></details></div>`;
}
/** The big releases of the next days, one row a minute, soonest first. ahead = core macro-bias `ahead`, for what each would turn. */
const LEAD = [/non-?farm|payrolls/i, /\bcore cpi|core pce/i, /\bcpi|pce/i, /employment change/i, /gdp/i, /unemployment rate/i], rank = n => { const i = LEAD.findIndex(r => r.test(n)); return i < 0 ? 99 : i; };
export function due(cal, ahead, now, days = 8, max = 7) {
  const ev = byEvent(ahead, 99).rows, by = new Map();
  for (const r of cal ?? []) if (r?.tier === 1 && fin(r.ms) && r.ms > now && r.ms < now + days * DAY && r.kind !== 'holiday') { const k = `${r.ccy}|${r.ms}`, h = by.get(k); if (h) { h.names.push(r.event); h.figs.push(r); } else by.set(k, { ms: r.ms, ccy: r.ccy, names: [r.event], figs: [r], sure: r.certainty !== 'expected', e: ev.find(x => x.ccy === r.ccy && x.ms === r.ms) ?? null }); }
  for (const e of ev) if (e.ms > now && !by.has(`${e.ccy}|${e.ms}`)) by.set(`${e.ccy}|${e.ms}`, { ms: e.ms, ccy: e.ccy, names: [e.name], figs: [], sure: e.sure, e });
  for (const r of by.values()) { r.names.sort((a, b) => rank(a) - rank(b)); r.figs.sort((a, b) => rank(a.event) - rank(b.event)); }   // US payrolls day was listed as "Unemployment Rate" alone
  const all = [...by.values()].sort((a, b) => a.ms - b.ms); const rows = all.slice(0, max);
  // the week's biggest US release always has its row: with eight releases before it, the jobs report fell off the end (2 Jan 2027)
  const big = all.filter(r => r.ccy === 'USD' && rank(r.names[0]) < 4).sort((a, b) => rank(a.names[0]) - rank(b.names[0]) || a.ms - b.ms)[0]; if (big && !rows.includes(big)) rows[rows.length - 1] = big;
  return { rows, more: Math.max(0, all.length - max) };
}
/** What is expected, what it was last time, and what a beat usually does: the half of a release a reader needs before it comes out. The usual effect is the textbook's, and is said as that. */
const JOBS = /payroll|non-?farm/i, SHORT = [[/non-?farm|payrolls/i, 'New jobs (payrolls)'], [/average hourly earnings/i, 'Pay growth, month'], [/unemployment rate/i, 'Unemployment'], [/employment change/i, 'New jobs']], short = n => SHORT.find(([rx]) => rx.test(n))?.[1] ?? n, KNOWN = v => v != null && String(v).trim() !== '';
const CC = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', CHF: 'the Swiss franc', CAD: 'the Canadian dollar', AUD: 'the Australian dollar', NZD: 'the New Zealand dollar' };
export function usualSay(ccy, f) {
  const c = CC[ccy]; if (!c || !f || /speaks|speech|minutes|conference/i.test(f.event)) return ''; const jobless = /unemployment rate|claims/i.test(f.event), hot = /cpi|pce|ppi|inflation|prices|earnings/i.test(f.event), n = KNOWN(f.estimate) ? f.estimate : 'expected';
  return `${jobless ? 'Below' : 'Above'} ${n === 'expected' ? 'what is expected' : n} usually lifts ${c}${ccy === 'USD' ? ' and US yields, and weighs on gold' : ''}${hot ? ': higher prices make higher interest rates more likely' : ''}.`;
}
export const figsSay = figs => (figs ?? []).filter(f => KNOWN(f.estimate) || KNOWN(f.prev)).slice(0, 3).map(f => `${short(f.event)}: ${KNOWN(f.estimate) ? `<b>${esc(f.estimate)}</b> expected` : 'no estimate held yet'}${KNOWN(f.prev) ? `, last ${esc(f.prev)}` : ''}`);
/** Releases of one country that would change the same pairs the same way share a row, under the first of them. */
const oneRow = rows => { const by = new Map(), out = []; for (const r of rows) { const last = out.at(-1), k = r.e && `${r.ccy}|${sidesOf(r.e).join()}|${sideText(r.e.good, r.e.firm?.good)}|${sideText(r.e.bad, r.e.firm?.bad)}`; if (k && by.has(k) && by.get(k) === last) by.get(k).also.push(r); else { const x = { ...r, also: [] }; if (k) by.set(k, x); out.push(x); } } return out; };
/** The releases "What is due" asks past prints for: the first figure of each row. */
export const pastWanted = (cal, env, now = Date.now()) => (Array.isArray(cal) ? due(cal, env?.ok ? env.data?.ahead : null, now).rows.map(r => r.figs[0]).filter(f => f?.country && f.event && !/speaks|speech|minutes|conference/i.test(f.event)).map(f => ({ country: f.country, event: f.event })) : []);
/** past(country, event) -> /api/release-history's answer for it, or null (js/terminal/pastPrints.js). */
export function dueHtml(cal, env, now = Date.now(), past = null) {
  if (!Array.isArray(cal)) return ''; const { rows, more } = due(cal, env?.ok ? env.data?.ahead : null, now);
  // the week's biggest release is named before the list, which runs in date order
  const big = rows.filter(r => r.ccy === 'USD' && rank(r.names[0]) < 4).sort((a, b) => rank(a.names[0]) - rank(b.names[0]) || a.ms - b.ms)[0], fig = r => { const fs = figsSay(r.figs), u = usualSay(r.ccy, r.figs?.[0]); const f0 = r.figs?.[0], mk = f0 && r !== big ? marksHtml(past?.(f0.country, f0.event)) : ''; return fs.length || u || mk ? `<div class="mlt-d">${fs.length ? `<span>${fs.join(' · ')}</span>` : ''}${u ? `<small>${esc(u)}</small>` : ''}${mk}</div>` : ''; };
  const lead = big ? `<p class="mlt-p"><b>The big one: ${JOBS.test(big.names[0]) ? 'the US jobs report' : `US ${esc(big.names[0])}`}, ${esc(whenOf(big.ms))}.</b>${figsSay(big.figs)[0] ? ` ${figsSay(big.figs)[0].replace(/^New jobs \(payrolls\)/, 'New jobs')}.` : ''}</p>${big.figs[0] ? stripHtml(past?.(big.figs[0].country, big.figs[0].event), JOBS.test(big.names[0]) ? 'New jobs, the last six reports' : 'The last six') : ''}` : '';
  const row = r => { const [g, b] = r.e ? sidesOf(r.e) : [], nm = JOBS.test(r.names[0]) ? 'US jobs report' : r.e?.name ?? `${r.ccy} ${r.names[0]}`; return `<div class="stc-r"><div class="stc-w"><b>${esc(nm)}</b><small>${esc(whenOf(r.ms))}${r.sure ? '' : ' (expected date)'}</small>${(r.also ?? []).map(x => `<b>${esc(x.e.name)}</b><small>${esc(whenOf(x.ms))}${x.sure ? '' : ' (expected date)'}</small>`).join('')}</div>${r.e ? `<div><span class="stc-k">${esc(g)}</span>${sideText(r.e.good, r.e.firm?.good)}</div><div><span class="stc-k">${esc(b)}</span>${sideText(r.e.bad, r.e.firm?.bad)}</div>${fig(r)}` : fig(r) + (env ? '<div class="mlt-w muted">Would not turn any pair on its own.</div>' : '')}</div>`; };
  return `<div class="card fxm stc" data-due style="scroll-margin-top:${typeof innerWidth === 'number' && innerWidth < 700 ? 250 : 170}px"><div class="fxm-h"><span class="lbl">${env ? 'What is due, and what would change the story' : 'What is due'}</span><span class="r muted">next 8 days, London time</span></div>
${lead}${oneRow(rows).map(row).join('') || '<p class="muted">No big release is due in the next 8 days.</p>'}${more ? `<p class="muted fxm-foot">And ${more} more, on the Calendar.</p>` : ''}
${!env ? '<p class="muted fxm-foot">How much each one usually moves its currency is on the Calendar.</p>' : `<details class="tdy-n" data-keep="due"><summary>How to read this</summary><p class="muted fxm-foot">The macro lean above, asked again with one fact changed: a clear surprise in that release. It says what the facts would then say, not what the release will be or where price would go.</p></details>`}</div>`;
}
export const CSS = `${PPR_CSS}
.mlt { margin-bottom: 14px; } .fxm + .mlt { margin-top: 14px; } .mlt-p { margin: 10px 0 12px; font-size: 15px; line-height: 1.55; color: var(--tx2); } .mlt-p b { color: var(--tx); } .mlt-w { grid-column: 2 / -1; }
.mlt-bs { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px 18px; } .mlt-b b { display: block; font-size: 12.5px; font-weight: 600; color: var(--tx); } .mlt-b small { font-size: 11px; color: var(--tx3); }
.mlt-b i { position: relative; display: block; height: 6px; margin: 6px 0 4px; border-radius: 3px; background: var(--line2); } .mlt-b u { position: absolute; top: -3px; width: 4px; height: 12px; margin-left: -2px; border-radius: 2px; background: var(--tx2); } .mlt-b u.up { background: var(--up); } .mlt-b u.dn { background: var(--dn); }
.mlt-d { grid-column: 2 / -1; } .mlt-d small { display: block; margin-top: 2px; font-size: 12.5px; color: var(--tx3); }
@media (max-width: 700px) { .mlt-d { grid-column: 1; } .mlt-bs { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mlt-w { grid-column: 1; } }
`;
