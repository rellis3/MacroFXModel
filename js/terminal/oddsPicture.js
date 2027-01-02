// js/terminal/oddsPicture.js: WHAT PEOPLE ARE BETTING ON, on World: the open questions that could move markets, each as ten figures with the share of the betting filled in.
// Owner, 2027-01-01: "start building pictures" and "different data can be shown in different ways dont just copy the same visual" (plans/OWNER_DECISIONS.md: betting-market odds are prices,
// not forecasts, and untested). Figures: /api/political-odds (Polymarket, mid of the best bid and ask). Only questions still open, priced between 3% and 97%, one or two a story.
// Pure except the last line. Tested in oddsPicture.test.mjs.
import { mountPicture } from './pictureHost.js';
const fin = v => typeof v === 'number' && Number.isFinite(v), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ON = { USD: 'the dollar', EUR: 'the euro', GBP: 'the pound', JPY: 'the yen', AUD: 'the Australian dollar', CAD: 'the Canadian dollar', OIL: 'oil', GOLD: 'gold', indices: 'shares' }, and = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
// stories about who wins an election years away, or about one company, are not this page's business
// a question whose answer is a band of numbers (">40-50%") reads as nonsense in one line, so it is left out too
const BAND = /^[<>]?\s*[\d.]+\s*[-\u2013]\s*[\d.]+\s*%?$/, SKIP = /^(us-politics|ai)/i, FAR = 400 * 864e5;
/** One market's question with its leading answer written into it: "Putin out as President of Russia by 30 June 2027". */
export function askOf(t) {
  const o = t.lead ?? [...(t.outcomes ?? [])].sort((a, b) => b.p - a.p)[0]; if (!o) return ''; const q = String(t.title ?? '').replace(/\?+$/, '').replace(/^Will (the )?/i, (_, a) => (a ? 'The ' : '')).trim(), nm = String(o.name ?? '').replace(/(\d+)\+? bps (increase|decrease|cut|hike)/i, (_, n, w) => `${/inc|hike/i.test(w) ? 'a rise' : 'a cut'} of ${(+n / 100).toFixed(2)} points`).replace(/^([A-Z][a-z]+) (\d{1,2})(?:, (\d{4}))?$/, (_, m, d, y) => `${+d} ${m}${y ? ` ${y}` : ''}`);
  if (/^yes$/i.test(o.name ?? '')) return q; if (/\bby\.*$/i.test(q)) return `${q.replace(/\s*by\.*$/i, '')} by ${nm.replace(/^(\w+ \d{4}) Meeting$/, 'the $1 meeting')}`; return `${q}: ${nm}`;
}
const pOf = t => (t.lead ?? [...(t.outcomes ?? [])].sort((a, b) => b.p - a.p)[0]) ?? {};
export function oddsRows(d, now = Date.now(), max = 7) {
  const xs = [...(d?.board ?? []), ...(d?.topics ?? []).filter(t => t.found !== false && t.slug).map(t => ({ ...t, on: t.on ?? [t.ccy] }))], seen = new Set(), per = {}, out = [];
  for (const t of xs.sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0))) {
    const o = pOf(t), end = Date.parse(t.endDate ?? ''), st = t.story ?? t.key, day = /^([A-Z][a-z]+ \d{1,2})(, \d{4})?$/.test(o.name ?? '') ? Date.parse(`${o.name.replace(/^([A-Za-z]+ \d{1,2})$/, `$1, ${new Date(end).getUTCFullYear()}`)} UTC`) : null;
    if (seen.has(t.slug) || SKIP.test(st ?? '') || BAND.test(o.name ?? '') || /^no\b/i.test(o.name ?? '') || !((t.volume ?? 0) >= 250000) || t.settled || t.spent || t.thin || !fin(o.p) || o.p < 0.03 || o.p > 0.97 || !fin(end) || end - now < 3 * 864e5 || end - now > FAR && t.kind === 'who' || (fin(day) && day - now < 3 * 864e5) || (per[st] ?? 0) >= 2) continue;
    seen.add(t.slug); per[st] = (per[st] ?? 0) + 1; out.push({ q: askOf(t), p: o.p, d7: fin(o.d7) ? o.d7 : null, d1: fin(o.d1) ? o.d1 : null, oil: (t.on ?? []).some(k => /^(OIL|GOLD)$/.test(k)), qvol: fin(o.volume) ? o.volume : null, on: (t.on ?? []).map(k => ON[k]).filter(Boolean), why: t.why ?? '', vol: t.volume ?? null, lead: t.kind === 'who' });
    if (out.length >= max) break;
  }
  return out.sort((a, b) => b.p - a.p);
}
/** In tenths, the way people say it. */
export const inTen = p => { const n = Math.round(p * 10); return p < 0.05 ? 'about 1 in 20 or less' : p < 0.085 ? 'about 1 in 15' : n === 10 ? 'nearly certain' : n === 5 ? 'a coin toss' : `about ${n} in 10`; };
/** What stands beside a question: the futures' own figure for the next Fed meeting, and the country of a shutdown. fed = { prob, date } from /api/core/cb-pricing, a fraction with a sign (0.88). */
export function noteOf(r, fed) {
  if (/^Fed Decision/i.test(r.q) && fin(fed?.prob) && fed.date && new RegExp(new Date(`${fed.date}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }), 'i').test(r.q) && /a rise|a cut/.test(r.q) && /a rise/.test(r.q) === fed.prob > 0) return `this is the betting site; rate futures say ${Math.round(Math.abs(fed.prob) * 100)}%`;
  if (/^Fed rate cut/i.test(r.q) && fed?.prob > 0.5) return 'after a rise at the next meeting, a cut by then would mean the Fed turning round';
  return '';
}
/** The week's change, unless the question is too new to have one: a large move in a day beside a week of exactly nothing means there is no week of prices (1 Jan 2027: up 30 in a day, "no change"). */
export const weekOf = r => (fin(r.d7) && !(r.d7 === 0 && Math.abs(r.d1 ?? 0) >= 2) ? r.d7 : null);
const MONEY = v => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}m` : `$${Math.round(v / 1000)}k`), THIN = 1e6;
/** The biggest change worth leading with: a day's jump that bears on oil or gold first, then any day's jump, then the week's. */
export function leadMove(rows) {
  const day = rows.filter(r => Math.abs(r.d1 ?? 0) >= 5).sort((a, b) => b.oil - a.oil || Math.abs(b.d1) - Math.abs(a.d1))[0]; if (day) return { r: day, v: day.d1, when: 'in a day' };
  const wk = rows.filter(r => Math.abs(weekOf(r) ?? 0) >= 3).sort((a, b) => Math.abs(weekOf(b)) - Math.abs(weekOf(a)))[0]; return wk ? { r: wk, v: weekOf(wk), when: 'this week' } : null;
}
export function oddsHtml(d, now = Date.now(), fed = null) {
  const rows = oddsRows(d, now); if (!rows.length) return ''; const mv = leadMove(rows), us = q => q.replace(/^Government shutdown/, 'US government shutdown'), ch = (v, w) => (fin(v) && Math.abs(v) >= 1 ? `${v > 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(0)} ${w}` : '');
  const ten = p => `<span class="odp-t" aria-hidden="true">${Array.from({ length: 10 }, (_, n) => { const f = Math.max(0, Math.min(1, p * 10 - n)); return `<i style="--f:${(f * 100).toFixed(0)}%"></i>`; }).join('')}</span>`;
  return `<div class="card odp"><div class="lnk-h"><span class="lbl">What people are betting on</span><span class="chip">prices, not forecasts</span></div><p class="psh-ex">${esc(`Each row is a question with real money on it. ${mv ? `Biggest change ${mv.when}: ${us(mv.r.q)}, ${mv.v > 0 ? 'up' : 'down'} ${Math.abs(mv.v).toFixed(0)} points to ${Math.round(mv.r.p * 100)}%.${mv.r.oil ? ' It matters for oil and gold.' : ''}${mv.r.qvol != null && mv.r.qvol < THIN ? ` Little has been bet on it (${MONEY(mv.r.qvol)}), so it can swing easily.` : ''}` : 'None of them has changed much this week.'}`)}</p>
${rows.map(r => `<div class="odp-r" title="${esc(r.why)}"><span class="odp-q"><b>${esc(r.q.replace(/^Government shutdown/, 'US government shutdown'))}</b>${(t => (t ? `<small>${esc(t)}</small><br>` : ''))(noteOf(r, fed))}${r.on.length ? `<small>would matter for ${esc(and(r.on))}</small>` : ''}</span>${ten(r.p)}<span class="odp-p"><b>${Math.round(r.p * 100)}%</b><small>${esc(inTen(r.p))}${(a => (a.length ? ` · ${a.join(', ')}` : ''))([ch(r.d1, 'in a day'), ch(weekOf(r), 'in a week'), fin(r.d7) && weekOf(r) == null ? 'no week of prices yet' : ''].filter(Boolean))}</small></span></div>`).join('')}
<details class="tdy-n" data-keep="odp"><summary>More on how this works</summary><p class="muted">Figures are prices on Polymarket, a public betting market: 25% means people are paying 25 cents for a ticket that pays a dollar if it happens. Ten filled figures would mean everyone is sure. A question with several answers shows the favourite. It is what people will pay, not what will happen, and we have not tested whether these odds help with currencies. The Rates page works the Fed\u2019s odds out from rate futures instead, so the two can differ by a few points. Questions nearly settled, and elections more than a year away, are left out.</p></details></div>`;
}
export const CSS = `.odp{margin:0 0 14px}.odp-r{display:grid;grid-template-columns:minmax(0,1fr) 210px 190px;gap:6px 18px;align-items:center;padding:9px 0;border-top:1px solid var(--line)}.odp-q b{display:block;font-size:14px;font-weight:600;line-height:1.35}.odp small{color:var(--tx2);font-size:12px}.odp-t{display:flex;gap:5px}.odp-t i{position:relative;display:block;width:16px;height:26px;flex:none;background:linear-gradient(to right,var(--pur2) var(--f),var(--line2) var(--f));-webkit-mask:radial-gradient(circle 4.6px at 8px 5px,black 96%,transparent) ,linear-gradient(black,black) 2px 11px/12px 15px no-repeat;mask:radial-gradient(circle 4.6px at 8px 5px,black 96%,transparent),linear-gradient(black,black) 2px 11px/12px 15px no-repeat}.odp-p b{font:600 17px var(--mono);margin-right:8px}@media(max-width:800px){.odp-r{grid-template-columns:1fr auto}.odp-q{grid-column:1/-1}.odp-p{text-align:right}.odp-p b{margin:0}.odp-p small{display:block}}`;
mountPicture({ sel: '[data-odds-picture]', url: '/api/political-odds', draw: d => oddsHtml(d, Date.now(), (globalThis.deskStoryInputs?.()?.priced?.rows ?? []).find(r => r.ccy === 'USD')?.market?.next), css: CSS, id: 'odp' });
