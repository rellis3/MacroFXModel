// js/terminal/linkStoryCore.js: WHAT THE EVIDENCE MEANS FOR THE CURRENCIES, on the tabs that hold the evidence, and THE STORY OF ONE CURRENCY at the top of Currencies.
// Owner, 2026-12-30: "a macro dash which explains the markets"; "do the Currencies tab then Rates and Macro". Rates, Economy and Credit each opened on a good sentence about themselves
// and stopped there. These cards carry it one step on: for each currency, does this evidence point the way the currency has moved, the other way, or can the site not say?
// The same facts and the same rules as Today and Pair (js/terminal/worldStoryCore.js why()), so the four pages cannot disagree. A side-by-side reading: not a cause, not a forecast.
// Pure: no DOM, no fetch. Tested in linkStoryCore.test.mjs.
import { lastDay, pricesToday, sessionNow } from './shutDay.js';
import { why, bondsToday, esc, NAME, BANK, COUNTRIES, futuresGap, levelOff, tariffOn } from './worldStoryCore.js';
import { countSay, whyShort, oneLine, displayFacts, howItWorks, plainFact, plainParts, plainWhy, restOf, unsureNote, headFits, dataOf, flatToday, yieldsSay } from './todayPlain.js';
import { repriced } from './ratesRepricedCore.js';
import { shownZ } from '../core/surpriseZ.js';
import { leadCcy } from './movedWhyCore.js';
import { causeScore } from '../officialNews.js';
import { plainName } from './releasePlain.js';
import { newsSay } from './tabsPlain.js';
import { sinceSay } from '../core/gapSince.js';
import { sharesSay } from './marketsPlain.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
export const EIGHT = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), whyOf = (c, i) => why(c, { ...i, today: i.today?.[c], week: i.week?.[c], now: i.now });
const moveWord = w => w.move.replace(/^./, x => x.toLowerCase());

/** Sort the currencies by whether one kind of evidence points the way each has moved. side(c, w) -> { s: -1|0|1, t: text } or null when the site cannot say. */
function sortBy(i, side) {
  const out = { agree: [], against: [], still: [], unknown: [] };
  for (const c of EIGHT) {
    const w = whyOf(c, i), e = side(c, w); if (!e) { out.unknown.push({ ccy: c }); continue; }
    const row = { ccy: c, move: moveWord(w), text: e.t, ...(e.apart ? { apart: e.apart } : {}) };
    if (e.month) row.month = true; if (flatToday(w)) row.flat = true;
    if (!e.s || !w.dir || row.flat) out.still.push(row); else (e.s === w.dir ? out.agree : out.against).push(row);
  }
  return out;
}
/** One currency's reason in a few words, for a line on another page: the same sentence Today cuts it from. */
export const whyWords = (c, i) => whyShort(whyOf(c, i), true);
/** Rates: each currency's own 2-year story against its move. An old or missing yield is "cannot say", never a zero. */
export function ratesMeaning(i) {
  // today's own move in yields speaks first, as on Today; the month's pull is named beside it when it went the other way (2026-12-31: Today said the pound rose on yields and this card said the opposite)
  const m = sortBy(i, (c, w) => { const D = displayFacts(w), f = D.find(x => x.k === 'rates'), b = flatToday(w) ? null : D.find(x => x.k === 'bonds' && x.side), un = w.unsureRates && !f; if (b?.fit === false && b.side === w.dir) return { s: 0, apart: w.offOf?.bonds === 'steps' ? 'steps' : 'hours', t: `${plainFact(b, c)}, but the two ${w.offOf?.bonds === 'steps' ? 'did not move closely together' : 'moved at different hours'} today` }; if (un && !b) return { s: 0, t: 'its month against US yields turns on the day it is counted from, so it says little' }; if (b) { const p = f?.side === -b.side ? plainFact(f, c) : null; return { s: b.side, t: `${plainFact(b, c)}${p ? `, though ${p}` : ''}` }; } return !f || /too old|no 2-year|no fresh/i.test(f.text) ? null : { s: f.side, month: true, t: plainFact(f, c) ?? (f.mixed ? 'its yields rose one week and fell another' : c === 'USD' ? 'US yields have barely moved' : 'its yields have moved in step with US ones') }; });
  const now = i.now ?? Date.now(), y = yieldsSay(i, i.today?.USD, now);
  return { ...m, first: [y.yl, y.sudden, y.fx].filter(Boolean).join(' '), title: 'What this means for the currencies', what: 'interest rates', cannot: 'no current yield or rate futures' };
}
/** Data: the Economy tiles' own word (js/terminal/macroLeadCore.js economyLead rows: net of prints above and below forecast) against each currency's move. */
export function dataMeaning(i, rows) {
  const by = Object.fromEntries((rows ?? []).map(r => [r.ccy, r]));
  // a clear beat or miss out today speaks first, as on Today (todayPlain.js dataOf), so this card and that sentence cannot disagree (oneReason.test.mjs)
  const m = sortBy(i, (c, w) => { const r = by[c], d = dataOf({ ...w, prints: r }); return d?.today && d.side ? { s: d.side, t: `today's data ${d.side > 0 ? 'beat' : 'missed'} forecasts` } : !r?.n ? null : { s: r.net >= 2 ? 1 : r.net <= -2 ? -1 : 0, month: true, t: Math.abs(r.net) >= 2 ? countSay(r) : 'its newest figures are mixed against forecasts' }; });
  // where the data does not explain a move, the site's own stored reason for it, in the words Today uses (panel review, 1 Jan 2027: the card stopped at "something else was moving it")
  // worked out only when the card is drawn
  const drivers = () => [...m.against, ...m.still].filter(x => !x.flat && !/^little moved/.test(x.move ?? '')).map(x => ({ ccy: x.ccy, move: x.move, why: whyWords(x.ccy, i) })).filter(x => /because/.test(x.why));
  return { ...m, drivers, title: 'What this means for the currencies', what: 'the data', cannot: 'no scored print' };
}
/** The sentence that leads the card. */
export function meaningLine(m) {
  const nm = c => { const n = NAME[c]; return /^(Swiss|Canadian|Australian|New)/.test(n) ? n : n.toLowerCase(); }, xs = a => { const n = a.map(x => nm(x.ccy)); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
  const one = m.what === 'the data', fits = one ? 'fits' : 'fit', pts = one ? 'points' : 'point', it = one ? 'It' : 'They';
  const mo = m.agree.filter(x => x.month);
  if (!m.agree.length && !m.against.length) return `Nothing to set side by side today: no currency has both moved and had a clear change in ${m.what}.`;
  // every match is a month's drift: that is background, so it is said as that from the first word
  if (m.agree.length && mo.length === m.agree.length && !one) return `Over the past month interest rates have leaned the same way as the ${xs(m.agree)} moved today. That is background and not today\u2019s trigger.${m.against.length ? ` They point the other way for the ${xs(m.against)}, so something else is moving ${m.against.length > 1 ? 'those' : 'it'}.` : ''}`;
  return [m.agree.length ? `${cap(m.what)} ${fits} the move in the ${xs(m.agree)}.${mo.length ? ` ${mo.length === m.agree.length ? 'That' : `For the ${xs(mo)} that`} ${one ? 'rests on figures that came out earlier' : 'has built up over the past month'}, so it is background and not today\u2019s trigger.` : ''}` : '', m.against.length ? `${m.agree.length ? it : cap(m.what)} ${pts} the other way for the ${xs(m.against)}, so something else is moving ${m.against.length > 1 ? 'those' : 'it'}.` : ''].filter(Boolean).join(' ');
}
export function meaningHtml(m) {
  if (!m) return '';
  const chip = (x, t) => `<button type="button" class="lnk-c ${t}" data-lnk-ccy="${esc(x.ccy)}" title="Opens the Currencies tab on this currency"><b>${esc(NAME[x.ccy])}</b>${x.move ? `<span>${esc(x.move)}; ${esc(x.text)}</span>` : ''}</button>`;
  const still = x => x.flat || /^little moved/.test(x.move);
  const row = (k, xs, t) => (xs.length ? `<div class="lnk-r"><span class="lnk-k">${esc(k)}</span><div class="lnk-cs">${xs.map(x => chip(x, t)).join('')}</div></div>` : '');
  const D = m.drivers?.() ?? [], drv = D.length ? `<div class="lnk-r"><span class="lnk-k">What moved the others</span><div>${D.map(x => `<p style="margin:0 0 4px"><button type="button" class="lnk-go" data-lnk-ccy="${esc(x.ccy)}">${esc(NAME[x.ccy])}</button>: ${esc(x.move)}, ${esc(x.why)}.</p>`).join('')}</div></div>` : '';
  return `<div class="card lnk"><div class="lnk-h"><span class="lbl">${esc(m.title)}</span><span class="chip">description, not a forecast</span></div>${m.first ? `<p class="lnk-say">${esc(m.first)}</p>` : ''}<p class="lnk-say">${esc(meaningLine(m))}</p>${row(m.what === 'the data' ? 'Data points the same way' : 'Rates point the same way', m.agree, 'same')}${row('Something else', m.against, 'other')}${drv}${[['Barely moved today', m.still.filter(x => !x.apart && still(x))], [`Moved, but ${m.what === 'the data' ? 'its data is' : 'its rates are'} mixed or little changed`, m.still.filter(x => !x.apart && !still(x))], ['Its yields went the same way today, but at different hours, so they are not given as the reason', m.still.filter(x => x.apart === 'hours')], ['A possible reason, not a proven one: its yields went the same way today, but the two did not move closely together', m.still.filter(x => x.apart === 'steps')]].filter(g => g[1].length).map(([t, xs]) => `<p class="muted lnk-n">${t}: ${xs.map(x => `<button type="button" class="lnk-go" data-lnk-ccy="${esc(x.ccy)}" title="${esc(`${cap(x.move)}; ${x.text}`)}">${esc(NAME[x.ccy])}</button>`).join(', ')}.</p>`).join('')}${m.unknown.length ? `<p class="muted lnk-n">Cannot say for ${esc(m.unknown.map(x => x.ccy).join(', '))}: ${esc(m.cannot)}.</p>` : ''}</div>`;
}
/** Credit and funding: what our own tests say this backdrop is worth. links = js/macroChain.js CHAIN_LINKS. No new claim: the tested sentences, quoted. */
export function creditMeaningHtml(i, links = []) {
  const f = links.find(l => l.id === 'funding-dxy')?.background ?? '', usd = whyOf('USD', i);
  return `<div class="card lnk"><div class="lnk-h"><span class="lbl">What this means for the markets</span><span class="chip">from the site's own tests</span></div><p class="lnk-say">Read this as the backdrop, not as a reason to expect a move.</p>
<div class="lnk-r"><span class="lnk-k">The dollar</span><p>${esc(`It is ${moveWord(usd)}. The textbook says tight dollar funding lifts it. ${f}`)}</p></div><div class="lnk-r"><span class="lnk-k">Shares</span><p>Wide credit spreads and falling shares often come together, but our test on 22 years of spreads found credit does not move first, over one day to a month.</p></div></div>`;
}

// ── the story of one currency ──
const KN = { rates: 'Interest rates', bank: 'Central bank', data: 'Economic data', positioning: 'Positioning', official: 'From the source', oil: 'What it sells', metals: 'What it sells' }, HOME = { rates: 'yields', bank: 'rates', data: 'cal', positioning: 'pos' };
const dayOf = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const lead9 = h => h.read?.tier ?? h.tier ?? 9;
export function ccyStory(c, i) {
  const w = whyOf(c, i), real = i.now ?? Date.now(), now = sessionNow(i.live, real);
  const heads = (i.news ?? []).filter(h => fin(h.ms) && h.ms <= now + 6e4 && dayOf(h.ms) === dayOf(now) && lead9(h) <= 2 && leadCcy(h.title) === c && !levelOff(h.title, c, i.live) && headFits(h.title, w.dir)).sort((a, b) => Math.sign(causeScore(b.title)) - Math.sign(causeScore(a.title)) || b.ms - a.ms).slice(0, 3).map(h => ({ title: String(h.title).replace(/\s+[-–|]\s+(Reuters|Bloomberg|FXStreet|CNBC)$/i, ''), src: String((Array.isArray(h.sources) ? h.sources[0] : h.source) ?? '').split('/').at(-1), ms: h.ms }));
  // the sentence names copper or oil: the headline behind that market is the headline behind the move (31 Dec 2026: "no headline explains it" stood under "copper is up on a US import tax")
  if (!heads.length) { const ex = w.facts.find(f => (f.k === 'metals' || f.k === 'oil') && f.side && f.side === w.dir), rx = ex && (ex.k === 'metals' ? /\bcopper\b/i : /\b(oil|crude|brent|wti)\b/i); if (rx) heads.push(...(i.news ?? []).filter(h => fin(h.ms) && h.ms <= now + 6e4 && dayOf(h.ms) === dayOf(now) && lead9(h) <= 2 && !h.priceOff && rx.test(h.title)).sort((a, b) => Math.sign(causeScore(b.title)) - Math.sign(causeScore(a.title)) || b.ms - a.ms).slice(0, 2).map(h => ({ title: String(h.title).replace(/\s+[-–|]\s+(Reuters|Bloomberg|FXStreet|CNBC)$/i, ''), src: String((Array.isArray(h.sources) ? h.sources[0] : h.source) ?? '').split('/').at(-1), ms: h.ms }))); }
  const due = (i.cal ?? []).filter(r => r.ccy === c && fin(r.ms) && r.ms > real && r.kind !== 'holiday' && (r.tier === 1 || r.tier === 2)).sort((a, b) => a.ms - b.ms).slice(0, 3);
  const me = i.today?.[c], vs = fin(me) ? EIGHT.filter(x => x !== c && fin(i.today?.[x])).map(x => ({ ccy: x, gap: me - i.today[x] })).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 3) : [];
  return { ccy: c, ...w, listed: heads, due, vs, score: me };   // heads stays why()'s own, so the sentence here quotes the headline Today quotes
}
const when = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '');
/** pairName(a, b) -> the market that trades the two, or null (js/terminal/ccyLineView.js). */
export function ccyStoryHtml(s, { today = {}, pairName = () => null, others = [], picture = '', own = '' } = {}) {
  const sd = f => (f.oneDay && s.facts.some(b => b.k === 'bonds' && b.side === f.side) ? '<span class="muted">the same jump as in bonds, counted once</span>' : !f.side || !s.dir ? '' : f.side === s.dir ? '<span class="chip lnk-same">same way as the move</span>' : '<span class="chip lnk-other">the other way</span>');
  const row = (k, t) => (t ? `<div class="lnk-r"><span class="lnk-k">${esc(k)}</span><div>${t}</div></div>` : '');
  return `${picture}<div class="card lnk"><div class="lnk-h"><span class="lbl">The story of one currency</span><span class="chip">description, not a forecast</span></div>
${picture ? '' : `<div class="lnk-pick" role="tablist" aria-label="Choose a currency">${EIGHT.map(c => `<button type="button" role="tab" aria-selected="${c === s.ccy}" class="lnk-p" data-ccy-story-pick="${c}"><b>${c}</b><span class="mono ${today[c] >= 0.45 ? 'up' : today[c] <= -0.45 ? 'dn' : ''}">${fin(today[c]) ? `${Math.abs(today[c]) < 0.05 ? '' : today[c] > 0 ? '+' : '\u2212'}${Math.abs(today[c]).toFixed(1)}` : '\u2013'}</span></button>`).join('')}</div>`}
${own}${own ? '<details class="tdy-n" data-keep="ccy-words"><summary>The story in full sentences</summary>' : ''}<p class="lnk-say">${(p => `<b>${esc(p.a)}</b>${esc(restOf(s, p))}`)(plainParts(s))}</p>${own ? '</details>' : ''}
${row('How it works', esc(`${/no clear trigger|One headline (?:says|puts)/.test(plainParts(s)?.b ?? '') && s.facts.some(f => f.k === 'rates' && f.side === s.dir) ? 'Interest rates are a slow pull, not a trigger. ' : ''}${howItWorks(s)}`))}
<details class="tdy-n" data-keep="ccy-story"><summary>The details: figures, dates and sources</summary>${s.facts.map(f => row(KN[f.k] ?? cap(f.k), `${esc(cap(f.text))}. ${sd(f)}${HOME[f.k] ? ` <button type="button" class="lnk-go" data-lnk-go="${HOME[f.k]}">evidence \u203A</button>` : ''}`)).join('')}${unsureNote(s)}</details>
${row('Headlines', s.listed.map(h => `\u201C${esc(h.title)}\u201D <span class="muted">${esc([h.src, when(h.ms)].filter(Boolean).join(', '))}</span>`).join('<br>') || '<span class="muted">No headline today explains it.</span>')}
${row('Coming up', s.due.map(d => `<span title="${esc(d.event)}">${esc(cap(plainName(d)))}</span> <span class="muted">${esc(when(d.ms))}${d.certainty === 'expected' ? ', date not confirmed' : ''}</span>`).join('<br>'))}
${row('Its pairs', s.vs.map(v => { const p = pairName(s.ccy, v.ccy); return p ? `<button type="button" class="btn" data-lnk-pair="${p}">${p.slice(0, 3)}/${p.slice(3)} \u203A</button>` : ''; }).join(' ') + (s.vs.length ? ' <span class="muted">the three furthest from it today</span>' : ''))}</div>${others.length ? `<details class="card lnk tdy-n" data-keep="ccy-others"><summary>The other seven in full sentences, strongest first</summary>${others.map(o => { const p = plainParts(o); return `<button type="button" class="lnk-o" data-ccy-story-pick="${o.ccy}" title="Tells ${o.ccy}'s story above"><b>${esc(p.a)}</b>${esc(restOf(o, p))}${(d => (d ? ` <span class="muted">Next to settle it: ${esc(plainName(d))}, ${esc(when(d.ms))}.</span>` : ''))(o.due?.find(d => d.tier === 1) ?? o.due?.[0])}</button>`; }).join('')}</details>` : ''}`;
}
// ── what is new since yesterday (the top of Changed) ──
const pcs = v => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(1)}%`, join = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), DAY = 864e5;
/** 'on Wednesday' for a finished session's date. */
const closeDay = (d, now) => (d === new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) ? 'at today\u2019s close' : /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? `on ${new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })}` : 'at the last close');
const low = c => { const n = NAME[c]; return /^(Swiss|Canadian|Australian|New)/.test(n) ? n : n.toLowerCase(); };
/** The Fed's minutes carry only a title: the newest headline that says what they showed goes beside it, as a headline. */
const minutesSaid = (x, news) => { if (!/minutes of the federal open/i.test(x.title ?? '')) return ''; const h = (news ?? []).filter(n => /\bfed\b/i.test(n?.title ?? '') && /\bminutes\b/i.test(n.title) && /\bshow|\bsee\b|\bbacked\b/i.test(n.title) && fin(n.ms) && n.ms >= x.ms - 36e5).sort((a, b) => b.ms - a.ms)[0]; return h ? ` The headline: \u201C${String(h.title).replace(/[.]+$/, '')}\u201D` : ''; };
/** The last four hours, in one line: the currencies whose own four-hour reading is past a normal move (the strength board's 4H column). [] when none is. */
/** What an announced US tariff usually does to the currency of the country it names, in one line. */
const tariffSay = (off, x, now) => EIGHT.map(c => [c, tariffOn({ items: [x] }, c, now)]).filter(e => e[1]).map(([c, t]) => ` That usually ${t.up ? 'hurts' : 'helps'} the ${low(c)}; it is not proven as today\u2019s reason.`).join('');
const turnsSay = (h4, shut = false) => {
  const E = Object.entries(h4 ?? {}).filter(([c, v]) => EIGHT.includes(c) && fin(v) && Math.abs(v) >= 0.95).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), up = E.filter(e => e[1] > 0).map(([c]) => low(c)), dn = E.filter(e => e[1] < 0).map(([c]) => low(c));
  return up.length || dn.length ? [`In the last four hours${shut ? ' before the close' : ''} ${[up.length ? `the ${join(up)} rose` : '', dn.length ? `the ${join(dn)} fell` : ''].filter(Boolean).join(' and ')}.`] : [];
};
/** One currency's reason in a line, cut from the sentence Currencies prints in full. */
// (oneLine is js/terminal/todayPlain.js's, which News prints too)
/** Rows [{ k, items: [text], none }]: every figure one another tab prints, measured over the last day. A row with nothing new says so. */
export function sinceYesterday(i) {
  const now = i.now ?? Date.now(), out = [], WHY = [], D = Object.entries(i.day ?? {}).filter(([, v]) => fin(v)).sort((a, b) => b[1] - a[1]);
  if (D.length >= 2) { const up = D.filter(([, v]) => v >= 0.95).map(([c]) => low(c)), dn = D.filter(([, v]) => v <= -0.95).reverse().map(([c]) => low(c)); out.push({ k: 'Currencies', items: up.length || dn.length ? [`Over 24 hours ${[up.length ? `the ${join(up)} rose` : '', dn.length ? `the ${join(dn)} fell` : ''].filter(Boolean).join(' and ')} by more than a normal move.`, ...turnsSay(i.h4, !!lastDay(i.live, now))] : turnsSay(i.h4, !!lastDay(i.live, now)), none: 'No currency has moved more than normal in 24 hours.' }); }
  // why, for the day's two ends: the same sentence Today and Currencies print
  const T2 = Object.entries(i.today ?? {}).filter(([c, v]) => EIGHT.includes(c) && fin(v)).sort((a, b) => b[1] - a[1]), E2 = T2.filter(e => Math.abs(e[1]) >= 0.95); if (E2.length) WHY.push({ k: 'Why', items: [...E2.map(([c]) => oneLine(whyOf(c, i))).filter(Boolean), 'The full reasons are on Currencies.'] });
  const LM = pricesToday(i.live, now) || i.live?.open === undefined ? i.live?.markets : null, us = LM?.SPX500?.chgPct, gd = LM?.GOLD?.chgPct, uy = LM ? bondsToday(i.bonds, 'USD') : null, td = [fin(us) && Math.abs(us) >= 0.3 ? `US shares are ${us > 0 ? 'up' : 'down'} ${Math.abs(us).toFixed(1)}% today${sharesSay(i.news, LM, now).why}.` : '', uy?.side ? `US yields are ${uy.side > 0 ? 'up' : 'down'} about ${(Math.abs(uy.bp) / 100).toFixed(2)} points today.` : '', fin(gd) && Math.abs(gd) >= 0.5 ? `Gold is ${gd > 0 ? 'up' : 'down'} ${Math.abs(gd).toFixed(1)}% today.` : ''].filter(Boolean); if (td.length) out.push({ k: 'Today so far', items: td });
  // copper and oil, when the news behind them is the day's story: the same sentence Today prints (31 Dec 2026: the two biggest moves of the day were missing here)
  const cm = (newsSay({ ...i, now })?.rows ?? []).filter(r => /^(Copper|Oil)$/.test(r.k)).map(r => r.short ?? r.text); if (cm.length) out.push({ k: 'Commodities', items: cm });
  const R = new Map((i.monitor?.sections ?? []).flatMap(x => x.rows ?? []).map(r => [r.id, r])), sh = COUNTRIES.map(([id, n]) => ({ id, n, r: R.get(id) })).filter(x => x.r?.ok && !x.r.stale && fin(x.r.d1) && !(x.id === 'SPX500' && td.length && x.r.asOf === new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })));
  if (sh.length) out.push({ k: 'Shares', items: sh.filter(x => Math.abs(x.r.d1) >= 0.5).sort((a, b) => Math.abs(b.r.d1) - Math.abs(a.r.d1)).map(x => `${cap(x.n)} ${pcs(x.r.d1)} ${closeDay(x.r.asOf, now)}.`), none: 'No share market on the list moved half a percent at its last close.' });
  if (i.cbx?.asOf && now - Date.parse(i.cbx.asOf) < 4 * DAY) { const P = Object.entries(repriced(i.cbx, now)).filter(([, v]) => fin(v.d1) && Math.abs(v.d1) >= 3).sort((a, b) => Math.abs(b[1].d1) - Math.abs(a[1].d1)); out.push({ k: 'Expected rates', items: P.map(([c, v]) => `Markets now expect ${v.d1 > 0 ? 'higher' : 'lower'} rates from ${BANK[c]} a year out, by ${(Math.abs(v.d1) / 100).toFixed(2)} points in a day (from rate futures)${fin(v.w4) && Math.sign(v.w4) === -Math.sign(v.d1) && Math.abs(v.w4) >= 5 ? `, though that is still ${v.w4 > 0 ? 'higher' : 'lower'} than a month ago` : ''}.`), none: 'No central bank\'s expected path moved enough to matter.' }); }
  if (i.sz?.data?.releases) {
    const xs = i.sz.data.releases.filter(r => EIGHT.includes(r.ccy) && !r.withheld && fin(r.ms) && r.ms <= now && now - r.ms < 1.25 * DAY && r.beat && r.beat !== 'inline' && fin(r.zPit) && fin(shownZ(r.zPit, 1, r.event)) && Math.abs(r.zPit) >= 0.5).sort((a, b) => Math.abs(b.zPit) - Math.abs(a.zPit)).slice(0, 4);
    out.push({ k: 'Data', items: xs.map(r => `${r.ccy} ${r.event}: ${r.actual}, ${r.beat} the ${r.estimate} forecast.`), none: 'No release has clearly beaten or missed its forecast in the last day.' });
  }
  if (i.official?.items) out.push({ k: 'Announced', items: i.official.items.filter(x => now - x.ms < 1.75 * DAY).slice(0, 4).map(x => `${x.who} (${new Date(x.ms).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' })}): ${x.say ?? `\u201C${x.title}\u201D`}.${minutesSaid(x, i.news)}${tariffSay(i.official, x, now)}`), none: 'Nothing market-relevant from the central banks, Japan\'s finance ministry or the White House.' });
  // what is newly known comes before the prices it moved, and the reasons, which Currencies tells in full, come last (31 Dec 2026: five copied paragraphs hid the news)
  const RANK = ['Currencies', 'Announced', 'Expected rates', 'Data', 'Today so far', 'Commodities', 'Shares']; out.sort((a, b) => RANK.indexOf(a.k) - RANK.indexOf(b.k)); out.push(...WHY);
  const nx = (i.cal ?? []).filter(r => fin(r.ms) && r.ms > now && r.ms - now < DAY && r.kind !== 'holiday' && r.tier === 1).sort((a, b) => a.ms - b.ms).slice(0, 4);
  if (Array.isArray(i.cal)) out.push({ k: 'Next 24 hours', items: nx.map(r => `${r.ccy} ${r.event}, ${when(r.ms)}.`), none: 'No high-impact release.' });
  return out;
}
export const sinceHtml = rows => (!rows?.length ? '' : `<div class="card lnk"><div class="lnk-h"><span class="lbl">What is new since yesterday</span><span class="chip">description, not a forecast</span></div>${rows.map(r => `<div class="lnk-r"><span class="lnk-k">${esc(r.k)}</span><div>${r.k === 'Why' && r.items.length > 1 ? `<details class="lnk-why" data-keep="changed-why"><summary>Why the strongest and weakest moved, in the same words as Currencies</summary>${r.items.map(esc).join('<br>')}</details>` : r.items.length ? r.items.map(esc).join('<br>') : `<span class="muted">${esc(r.none)}</span>`}</div></div>`).join('')}</div>`);

// ── the deep dive's digest: what in these cards is out of the ordinary for this market ──
/** o = storyInputs plus { inst, name, legs, fv: /api/fair-value, skew: /api/options-skew }. -> { odd: [text], usual: [text] } */
export function deepDigest(o) {
  const { inst, legs, now = Date.now() } = o, odd = [], usual = [], put = (t, isOdd) => (isOdd ? odd : usual).push(t);
  if (legs?.length === 2) {
    const wk = d => (/^\d{4}-\d{2}-\d{2}/.test(d ?? '') ? ` (${new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })})` : '');
    const [b, q] = legs, g = o.rr?.data?.pairs?.[inst], d = g?.ok && !g.stale ? g.chg?.d20 : null, f = d ? null : futuresGap(o.cbx, b, q, now), v = d?.bp ?? f?.d20;
    if (fin(v)) { const z = d?.z; put(Math.abs(v) >= 5 ? `The rate gap has moved ${(Math.abs(v) / 100).toFixed(2)} points towards the ${low(v > 0 ? b : q)} in about a month${fin(z) ? (Math.abs(z) >= 1 ? ', a big move for this pair' : ', an ordinary amount for this pair') : ''}${d ? wk(d.toDate).replace('(', '(to ') : ''}.` : 'The rate gap has barely moved in a month.', fin(z) ? Math.abs(z) >= 1 : Math.abs(v) >= 20); }
    // the day's own jump in one side's yields is the largest thing on the page when there was one: the gap above stops a day before it
    const big = legs.map(c => [c, o.rr?.data?.ccys?.[c]?.y2?.chg?.d1]).filter(([c, x]) => fin(x?.bp) && Math.abs(x.bp) >= 8 && fin(x.z) && Math.abs(x.z) >= 2 && now - Date.parse(`${x.toDate}T12:00:00Z`) < 4.5 * DAY).sort((x, y) => Math.abs(y[1].bp) - Math.abs(x[1].bp))[0];
    if (big) { const [c, x] = big; odd.unshift(`${c === 'USD' ? 'US' : `The ${low(c)}\u2019s`} 2-year yield${c === 'USD' ? 's' : ''} ${x.bp > 0 ? 'jumped' : 'dropped'} ${(Math.abs(x.bp) / 100).toFixed(2)} points on ${new Date(`${x.toDate}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })}${wk(x.toDate)}, a big day for them.${sinceSay(o.rr, inst) ? ' The gap below stops before it.' : ''}`); }
    for (const c of legs) { const p = o.cot?.data?.markets?.[c], side = fin(p?.net) ? (p.net < 0 ? 'short' : 'long') : ''; if (fin(p?.pct)) put(p.pct <= 10 ? `Speculators are betting against the ${low(c)} more than at almost any time in three years${wk(p.reportDate)}.` : p.pct >= 90 ? `Speculators are betting on the ${low(c)} more than at almost any time in three years${wk(p.reportDate)}.` : `Speculators' ${low(c)} position is ordinary${side ? `: net ${side} the ${low(c)}` : ''}${wk(p.reportDate)}.`, p.pct <= 10 || p.pct >= 90); }
    for (const c of legs) { const r = (o.fv?.rows ?? []).find(x => x.ccy === c); if (fin(r?.devPct)) put(Math.abs(r.devPct) >= 10 ? `The ${low(c)} is ${Math.abs(r.devPct).toFixed(0)}% ${r.devPct > 0 ? 'dearer' : 'cheaper'} than its 20-year average after inflation${/^\d{4}-\d{2}/.test(r.period ?? '') ? ` (${new Date(`${r.period.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })})` : ''}. That says little about the next few months.` : `The ${low(c)} is close to its long-run value.`, Math.abs(r.devPct) >= 10); }
  }
  const sk = (o.skew?.rows ?? []).find(r => String(r.pair ?? '').replace('/', '') === inst), rr = sk?.tenors?.['1m']?.rr25, side = fin(rr) ? rr * (sk.sign ?? 1) : null;
  if (fin(side)) put(Math.abs(side) >= 0.5 ? `Options cost more for protection against ${o.name} ${side < 0 ? 'falling' : 'rising'} than ${side < 0 ? 'rising' : 'falling'}${o.skew?.asOf ? ` (read ${new Date(o.skew.asOf).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' })})` : ''}.` : 'Options price a rise and a fall about the same.', Math.abs(side) >= 0.5);
  return { odd, usual };
}
export const digestHtml = (d, name) => (!d || (!d.odd.length && !d.usual.length) ? '' : `<div class="card lnk"><div class="lnk-h"><span class="lbl">What is out of the ordinary here</span><span class="chip">description, not a forecast</span></div>${d.odd.length ? d.odd.map(t => `<p class="lnk-say" style="margin:8px 0 0">${esc(t)}</p>`).join('') : `<p class="lnk-say">Nothing in these cards is unusual for ${esc(name)} today.</p>`}${d.usual.length ? `<p class="muted lnk-n">Ordinary: ${esc(d.usual.join(' '))}</p>` : ''}<p class="muted lnk-n">The cards below hold the detail.</p></div>`);

export const CSS = `
#shut-line { margin: 0 0 14px; padding: 9px 14px; border: 1px solid var(--line3); border-radius: 8px; background: var(--bg2); color: var(--tx); font: 400 14px/1.5 var(--sans); }
.lnk { margin: 0 0 14px; } .lnk-h { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.lnk-say { margin: 10px 0 8px; font-size: 16px; line-height: 1.5; color: var(--tx); } .lnk-fit { color: var(--gold); font-weight: 600; }
.lnk-r { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.55; color: var(--tx); } .lnk-r p { margin: 0; }
.lnk-k { font: 600 10px var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--gold); padding-top: 5px; }
.lnk-cs { display: flex; flex-wrap: wrap; gap: 8px; } .lnk-c { cursor: pointer; text-align: left; max-width: 100%; padding: 8px 11px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); color: var(--tx2); font: 400 12.5px/1.45 var(--sans); } .lnk-c b { display: block; color: var(--tx); font-size: 13.5px; }
.lnk-c.same { border-color: rgba(var(--goldrgb), .55); } .lnk-c.other { border-color: rgba(var(--pur2rgb), .6); } .lnk-c:hover { border-color: var(--pur2); }
.lnk .lnk-same { color: var(--gold); } .lnk .lnk-other { color: var(--pur2); } .lnk-n { margin: 8px 0 0; font-size: 12px; }
.lnk-pick { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 6px; margin-top: 12px; } .lnk-p { cursor: pointer; display: flex; justify-content: space-between; gap: 6px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); color: var(--tx); font: 600 13px var(--mono); } .lnk-p[aria-selected="true"] { border-color: var(--pur); background: var(--purbg); } .lnk-p .up { color: var(--up); } .lnk-p .dn { color: var(--dn); }
.lnk-o { display: block; width: 100%; cursor: pointer; text-align: left; border: 0; border-top: 1px solid var(--line); background: none; padding: 10px 0; color: var(--tx2); font: 400 14.5px/1.5 var(--sans); } .lnk-o b { color: var(--tx); font-weight: 600; } .lnk-o:hover { color: var(--tx); }
.lnk-go { cursor: pointer; border: 0; background: none; padding: 0; color: var(--pur2); font: 600 11px var(--mono); } .lnk button:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
@media (max-width: 700px) { .lnk-r { grid-template-columns: minmax(0, 1fr); gap: 2px; } .lnk-pick { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
`;
