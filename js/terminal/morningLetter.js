// js/terminal/morningLetter.js: the parts of Today that make it read as a morning letter (owner, 2026-12-30, item 2 of the list: what happened, who is positioned where, key levels, what is
// due, what would change it). Two blocks: WHO IS POSITIONED WHERE (core cot) and WHAT IS DUE (core event-calendar) set beside what each release would change (js/core/storyChange.js, as
// js/terminal/storyChangeCard.js prints it). Pure: no DOM, no fetch, nothing worked out beyond picking and wording. Tested in morningLetter.test.mjs.
import { esc, NAME } from './worldStoryCore.js';
import { byEvent, sidesOf, sideText, whenOf } from './storyChangeCard.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), DAY = 864e5, HI = 90, LO = 10;
const MK = { ...NAME, USD: 'Dollar', GOLD: 'Gold', NQ: 'Nasdaq', ES: 'S&P 500' }, ORDER = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'GOLD', 'NQ', 'ES'];
const low = n => (n === 'Gold' ? 'gold' : `the ${/^(Pound|Euro|Yen|Dollar)$/.test(n) ? n.toLowerCase() : n}`), list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const dm = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };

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
  const nm = xs => esc(list(xs.map(r => low(r.name)))), bar = r => `<span class="mlt-b" title="${esc(`${r.name}: speculators are net ${r.net >= 0 ? 'long' : 'short'}, higher than ${r.pct}% of the last three years' reports`)}"><b>${esc(r.name)}</b><i><u style="left:${Math.max(0, Math.min(100, r.pct))}%" class="${r.pct >= HI ? 'up' : r.pct <= LO ? 'dn' : ''}"></u></i><small>net ${r.net >= 0 ? 'long' : 'short'}</small></span>`;
  const say = [p.short.length ? `Speculators are crowded <b>short ${nm(p.short)}</b>.` : '', p.long.length ? `They are crowded <b>long ${nm(p.long)}</b>.` : '', !p.long.length && !p.short.length ? 'Nobody is crowded: no market here is at an extreme of its last three years.' : '',
    p.odd.length ? `${esc(cap(list(p.odd.map(r => `${low(r.name)} is ${r.net >= 0 ? 'the least long' : 'the least short'} it has been in a long while`))))}.` : '', p.big ? `The biggest change in the last report, for the size of the market, was ${p.big.week.pp > 0 ? 'buying of' : 'selling of'} ${esc(low(p.big.name))}.` : ''].filter(Boolean).join(' ');
  return `<div class="card fxm mlt"><div class="fxm-h"><span class="lbl">Who is positioned where</span><span class="r muted">US regulator's report of ${esc(dm(p.date))}</span></div>
<p class="mlt-p">${say}</p><div class="mlt-bs">${p.rows.map(bar).join('')}</div>
<details class="tdy-n" data-keep="crowd"><summary>How to read this</summary><p class="muted fxm-foot">Each mark runs from the most short to the most long of its own three years. A crowd means many people would have to get out the same way if the story turned. It does not say when: on big release days price has drifted against the crowd by only about 6% of a usual day.</p></details></div>`;
}
/** The big releases of the next days, one row a minute, soonest first. ahead = core macro-bias `ahead`, for what each would turn. */
const LEAD = [/non-?farm|payrolls/i, /\bcore cpi|core pce/i, /\bcpi|pce/i, /employment change/i, /gdp/i, /unemployment rate/i], rank = n => { const i = LEAD.findIndex(r => r.test(n)); return i < 0 ? 99 : i; };
export function due(cal, ahead, now, days = 8, max = 7) {
  const ev = byEvent(ahead, 99).rows, by = new Map();
  for (const r of cal ?? []) if (r?.tier === 1 && fin(r.ms) && r.ms > now && r.ms < now + days * DAY && r.kind !== 'holiday') { const k = `${r.ccy}|${r.ms}`, h = by.get(k); if (h) h.names.push(r.event); else by.set(k, { ms: r.ms, ccy: r.ccy, names: [r.event], sure: r.certainty !== 'expected', e: ev.find(x => x.ccy === r.ccy && x.ms === r.ms) ?? null }); }
  for (const e of ev) if (e.ms > now && !by.has(`${e.ccy}|${e.ms}`)) by.set(`${e.ccy}|${e.ms}`, { ms: e.ms, ccy: e.ccy, names: [e.name], sure: e.sure, e });
  for (const r of by.values()) r.names.sort((a, b) => rank(a) - rank(b));   // US payrolls day was listed as "Unemployment Rate" alone
  const all = [...by.values()].sort((a, b) => a.ms - b.ms); return { rows: all.slice(0, max), more: Math.max(0, all.length - max) };
}
/** Releases of one country that would change the same pairs the same way share a row, under the first of them. */
const oneRow = rows => { const by = new Map(), out = []; for (const r of rows) { const last = out.at(-1), k = r.e && `${r.ccy}|${sidesOf(r.e).join()}|${sideText(r.e.good, r.e.firm?.good)}|${sideText(r.e.bad, r.e.firm?.bad)}`; if (k && by.has(k) && by.get(k) === last) by.get(k).also.push(r); else { const x = { ...r, also: [] }; if (k) by.set(k, x); out.push(x); } } return out; };
export function dueHtml(cal, env, now = Date.now()) {
  if (!Array.isArray(cal)) return ''; const { rows, more } = due(cal, env?.ok ? env.data?.ahead : null, now);
  const row = r => { const [g, b] = r.e ? sidesOf(r.e) : [], nm = r.e?.name ?? `${r.ccy} ${r.names[0]}`; return `<div class="stc-r"><div class="stc-w"><b>${esc(nm)}</b><small>${esc(whenOf(r.ms))}${r.sure ? '' : ' (expected date)'}</small>${(r.also ?? []).map(x => `<b>${esc(x.e.name)}</b><small>${esc(whenOf(x.ms))}${x.sure ? '' : ' (expected date)'}</small>`).join('')}</div>${r.e ? `<div><span class="stc-k">${esc(g)}</span>${sideText(r.e.good, r.e.firm?.good)}</div><div><span class="stc-k">${esc(b)}</span>${sideText(r.e.bad, r.e.firm?.bad)}</div>` : env ? '<div class="mlt-w muted">Would not turn any pair on its own.</div>' : ''}</div>`; };
  return `<div class="card fxm stc"><div class="fxm-h"><span class="lbl">${env ? 'What is due, and what would change the story' : 'What is due'}</span><span class="r muted">next 8 days, London time</span></div>
${oneRow(rows).map(row).join('') || '<p class="muted">No big release is due in the next 8 days.</p>'}${more ? `<p class="muted fxm-foot">And ${more} more after these, on the Calendar.</p>` : ''}
${!env ? '<p class="muted fxm-foot">How much each one usually moves its currency is on the Calendar.</p>' : `<details class="tdy-n" data-keep="due"><summary>How to read this</summary><p class="muted fxm-foot">The macro lean above, asked again with one fact changed: a clear surprise in that release. It says what the facts would then say, not what the release will be or where price would go.</p></details>`}</div>`;
}
export const CSS = `
.mlt { margin-bottom: 14px; } .fxm + .mlt { margin-top: 14px; } .mlt-p { margin: 10px 0 12px; font-size: 15px; line-height: 1.55; color: var(--tx2); } .mlt-p b { color: var(--tx); } .mlt-w { grid-column: 2 / -1; }
.mlt-bs { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px 18px; } .mlt-b b { display: block; font-size: 12.5px; font-weight: 600; color: var(--tx); } .mlt-b small { font-size: 11px; color: var(--tx3); }
.mlt-b i { position: relative; display: block; height: 6px; margin: 6px 0 4px; border-radius: 3px; background: var(--line2); } .mlt-b u { position: absolute; top: -3px; width: 4px; height: 12px; margin-left: -2px; border-radius: 2px; background: var(--tx2); } .mlt-b u.up { background: var(--up); } .mlt-b u.dn { background: var(--dn); }
@media (max-width: 700px) { .mlt-bs { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mlt-w { grid-column: 1; } }
`;
