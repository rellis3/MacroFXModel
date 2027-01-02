// js/terminal/pairStoryCore.js: THE STORY OF ONE MARKET, the first thing on the Pair page (owner, 2026-12-30: "a macro dash which explains the markets"; "What does that mean for the
// pairs that sit underneath them?"). For a currency pair: which side is doing the moving, what is pulling it each way, what would test it next, and the two currencies' own stories
// (js/terminal/worldStoryCore.js why(), the same sentences as Today). For gold, an index or a commodity: what it has moved with lately and whether that holds today.
// BY RULE, NO MODEL, NO CALL. Every figure is one another panel prints. "Pulling" means the fact usually goes with that side; it is not proof of a cause and says nothing about what
// comes next, and the card says so. Pure: no DOM, no fetch. Tested in pairStoryCore.test.mjs.
import { tugHtml, CSS as TUG_CSS } from './tugPicture.js';
import { why, whyHtml, futuresGap, bondsToday, esc, pc, NAME, BANK } from './worldStoryCore.js';
import { howItWorks, marketHow, pairFit, plainWhyHtml } from './todayPlain.js';
import { distText, px } from './pairLead.js';
import { oneJumpOf, jumpSay, jumpDay } from '../core/oneJump.js';
import { sinceSay } from '../core/gapSince.js';
import { placeSay } from '../core/pricePlace.js';
import { headFits } from './todayPlain.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const dm = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const pts = bp => `${(Math.abs(bp) / 100).toFixed(2)} points`, low = c => { const n = NAME[c] ?? c; return /^(Swiss|Canadian|Australian|New Zealand|Norwegian|Swedish)/.test(n) ? n : n.toLowerCase(); };
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join('; ')}; and ${xs.at(-1)}`), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const pct = v => `${Math.abs(v).toFixed(Math.abs(v) < 0.1 ? 2 : 1)}%`;

/** What a pair or a market has moved with over the last 63 sessions (core state drivers, carried by the morning sheet), and whether today follows it. */
export function drivers(lead, { name, chg, usd, spx } = {}) {
  if (!lead?.pct || lead.stale) return null;
  const falls = /^falls/.test(lead.link ?? ''), by = String(lead.by ?? ''), dol = /dollar/i.test(by), risk = /S&P|risk/i.test(by), spread = /spread/i.test(lead.link ?? ''), drv = dol ? usd : risk && !spread ? spx : null, min = dol ? 0.4 : 0.15;
  const base = `Over the last ${lead.sessions} sessions ${lead.pct}% of its daily movement went with yields, the dollar and risk mood, most of it with ${dol ? 'the dollar' : risk ? 'risk mood' : by.toLowerCase()}: it ${lead.link}.`;
  if (!fin(drv) || !fin(chg) || Math.abs(drv) < min || Math.abs(chg) < 0.05) return { text: base, now: '' };
  const want = (falls ? -1 : 1) * Math.sign(drv), ok = want === Math.sign(chg), what = dol ? `the dollar is ${drv > 0 ? 'firmer' : 'softer'}` : `the S&P 500 is ${drv > 0 ? 'up' : 'down'} ${pct(drv)}`;
  return { text: base, now: `Today ${what} and ${name} is ${chg > 0 ? 'up' : 'down'}, so it is ${ok ? 'following that link' : 'not following it'}.`, ok };
}

const NEWS_RX = { GOLD: /\bgold\b|xau/i, SILVER: /\bsilver\b/i, COPPER: /\bcopper\b/i, WTI: /\b(wti|crude|oil)\b/i, BRENT: /\b(brent|crude|oil)\b/i, NATGAS: /natural gas|nat gas/i, NQ: /nasdaq|tech stocks/i, SPX500: /s&p|wall street|stock futures|us stocks/i, US30: /\bdow\b/i, US2000: /russell|small.?cap/i, DE30: /\bdax\b/i, UK100: /ftse/i, BTCUSD: /bitcoin|\bbtc\b/i, PLATINUM: /platinum/i, PALLADIUM: /palladium/i };
const headFor = (inst, news, now) => { const rx = NEWS_RX[inst]; if (!rx) return null; const h = (news ?? []).filter(x => rx.test(x.title ?? '') && fin(x.ms) && x.ms <= now + 6e4 && now - x.ms < 864e5 && (x.read?.tier ?? x.tier ?? 9) <= 2).sort((a, b) => b.ms - a.ms)[0]; return h ? { title: String(h.title).replace(/\s+[-–|]\s+(Reuters|Bloomberg|FXStreet|CNBC)$/i, ''), src: String((Array.isArray(h.sources) ? h.sources[0] : h.source) ?? '').split('/').at(-1), ms: h.ms } : null; };

/** Has the market barely moved from today's open? Under 0.3 of its own usual reach, or under 0.05% where that is not held. */
export const barely = m => (fin(m?.nowU) ? Math.abs(m.nowU) < 0.3 : fin(m?.chgPct) && Math.abs(m.chgPct) < 0.05);
/** The day in one sentence, from its path and not only from where price is now (review of 31 Dec 2026: "down 0.06%" on a day that fell 43 pips and came back). m = one market of the live layer. */
export function movedSay(inst, name, m) {
  const c = m?.chgPct; if (!fin(c)) return '';
  const big = fin(m.rangeUsed) && m.rangeUsed >= 0.8 && [m.open, m.hi, m.lo, m.last].every(fin), up = big ? m.hi - m.open : 0, dn = big ? m.open - m.lo : 0, d = v => distText(inst, v);
  if (barely(m)) {
    if (!big) return `${name} is little changed today.`;
    return `${name} is almost unchanged, but it has been ${m.rangeUsed >= 1 ? 'a big day' : 'a full day'}: ${dn > up * 1.5 ? `it fell ${d(dn)} to ${px(m.lo)}, then won most of it back` : up > dn * 1.5 ? `it rose ${d(up)} to ${px(m.hi)}, then gave most of it back` : `it has swung ${d(m.hi - m.lo)} between ${px(m.lo)} and ${px(m.hi)}`}.`;
  }
  const far = c > 0 ? up : dn, back = big && far > 0 && Math.abs(m.last - m.open) / far < 0.6;
  return `${name} is ${c > 0 ? 'up' : 'down'} ${pct(c)} today${back ? `, after ${c > 0 ? 'rising' : 'falling'} as much as ${d(far)}` : ''}.`;
}
/** o = storyInputs() plus { inst, name, legs: [base, quote] | null, lead: the morning sheet's driver read }. */
export function pairStory(o) {
  const { inst, name, legs, lead, now = Date.now() } = o, M = o.live?.markets ?? {}, m = M[inst], chg = m?.chgPct, usd = o.today?.USD, spx = M.SPX500?.chgPct;
  const moved = movedSay(inst, name, m), still = !fin(chg) || Math.abs(chg) < 0.05 || barely(m);
  const dr = drivers(lead, { name, chg, usd, spx: inst === 'SPX500' ? null : spx });
  if (!legs) {
    const y = (o.yields?.rows ?? []).find(r => r.ccy === 'USD'), bg = [fin(usd) && Math.abs(usd) >= 0.45 ? `the dollar is ${usd > 0 ? 'stronger' : 'weaker'} today` : '', fin(y?.chg10y20d) && Math.abs(y.chg10y20d) >= 3 ? `the US 10-year yield is ${y.chg10y20d > 0 ? 'up' : 'down'} ${pts(y.chg10y20d)} in about a month` : '', inst !== 'SPX500' && fin(spx) && Math.abs(spx) >= 0.15 ? `the S&P 500 is ${spx > 0 ? 'up' : 'down'} ${pct(spx)} today` : ''].filter(Boolean);
    return { fx: false, far: o.far ?? '', place: o.place ? placeSay(o.place, { far: d => distText(inst, d), px }) : '', sized: sizedSay(o, inst), inst, link: lead?.link && !lead.stale ? lead.link : '', name, lead: moved || `${name} has no live price right now.`, side: '', drivers: dr, back: bg.length ? `Around it: ${list(bg)}.` : '', head: headFor(inst, o.news, now), up: [], down: [], both: [] };
  }
  const [b, q] = legs, W = c => why(c, { ...o, today: o.today?.[c], week: o.week?.[c], now }), wb = W(b), wq = W(q), sb = o.today?.[b], sq = o.today?.[q];
  let side = '';
  const oth = (c, v) => (v >= 0.45 ? `the ${low(c)} is strong too, but less so` : v <= -0.45 ? `the ${low(c)} is weak too, but less so` : `the ${low(c)} is not doing much of its own`);
  if (fin(sb) && fin(sq)) {
    const gap = sb - sq, d = Math.sign(gap), cb = sb * d, cq = -sq * d, wd = (c, up) => `a ${up ? 'stronger' : 'weaker'} ${low(c)}`, B = wd(b, d > 0), Q = wd(q, d < 0);
    side = Math.abs(gap) < 0.45 ? `The ${low(b)} and the ${low(q)} are moving together against the rest, so the pair is not where today's story is.`
      : cb > 0.2 && cq > 0.2 ? (cb >= cq * 1.5 ? `Mostly ${B}; ${Q} adds to it.` : cq >= cb * 1.5 ? `Mostly ${Q}; ${B} adds to it.` : `It is both sides at once: ${B} and ${Q}.`) : cb > cq ? `It is ${B}; ${oth(q, sq)}.` : `It is ${Q}; ${oth(b, sb)}.`;
  }
  // a pair that has barely moved has no winner to name
  if (still && fin(chg) && !/^The /.test(side)) side = '';
  const up = [], down = [], both = [], votes = [], put = (s, t, k = 'rates', more = null) => { votes.push({ k, side: Math.sign(s) || 0, text: t, ...more }); (s > 0 ? up : s < 0 ? down : both).push(t); };
  // rates: the pair's OWN 2-year gap, never the two legs' gaps to the dollar added up
  const g = o.rr?.data?.pairs?.[inst], gj = g?.ok ? oneJumpOf(g.chg) : null, gz = g?.chg?.d20?.z;
  // for the page only, never for the votes the frozen macro bias counts: a month's move no bigger than this pair usually makes is not called a pull, and a month that is one day's jump is that day's
  const rate = { small: fin(gz) && Math.abs(gz) < 1, jump: gj, since: g?.ok && !g.stale ? sinceSay(o.rr, inst) : '', bp: g?.chg?.d20?.bp ?? null };
  // a gap up to a week old still says which way the month went, with its date; an older one says nothing about today
  const gAge = g?.date ? (now - Date.parse(`${g.date}T12:00:00Z`)) / 864e5 : null, to7 = g?.stale ? ` (to ${dm(g.date)})` : '';
  if (g?.ok && fin(g.bp) && gAge <= 7.5) { const a = g.chg?.d20?.bp, c = g.chg?.d5?.bp, sa = fin(a) && Math.abs(a) >= 5 ? Math.sign(a) : 0, sc = fin(c) && Math.abs(c) >= 3 ? Math.sign(c) : 0, to = s => low(s > 0 ? b : q);
    if (sa && sc && sa !== sc) both.push(`the 2-year yield gap moved ${pts(a)} towards the ${to(sa)} in about a month, but ${pts(c)} back in the last five sessions${to7}`); else if (sa || sc) put(sa || sc, `the 2-year yield gap has moved ${pts(sa ? a : c)} towards the ${to(sa || sc)} in ${sa ? 'about a month' : 'five sessions'}${to7}`); else both.push(`the 2-year yield gap has barely moved${to7}`); }
  else if (futuresGap(o.cbx, b, q, now)) { const f = futuresGap(o.cbx, b, q, now), s = Math.abs(f.d20) >= 5 ? Math.sign(f.d20) : 0; put(s, s ? `the rate markets expect a year from now has moved ${pts(f.d20)} towards the ${low(s > 0 ? b : q)} in four weeks (rate futures to ${dm(f.to)}; the 2-year yields are not current)` : `the rates markets expect a year from now have moved in step (rate futures to ${dm(f.to)})`); }
  else both.push(g?.date ? `the newest 2-year gap both countries hold is from ${dm(g.date)}, too old to explain today` : 'no 2-year yield gap is held for this pair');
  for (const [c, w, k] of [[b, wb, 1], [q, wq, -1]]) for (const f of w.facts) if (f.side && f.k !== 'rates' && f.k !== 'bonds') put(f.side * k, f.k === 'data' ? `the ${low(c)}'s ${f.text.replace(/^the /, '')}` : f.text, f.k, f.today ? { today: true } : null);
  // today's own move in yields: the pair's gap where both have a future, else the one side that has
  const bt = bondsToday(o.bonds, b, q), bb = bt ? null : bondsToday(o.bonds, b), bq = bt || bb ? null : bondsToday(o.bonds, q);
  if (bt || bb) put((bt ?? bb).side, (bt ?? bb).text, 'bonds', bt ? null : { alone: true }); else if (bq) put(-bq.side, bq.text, 'bonds', { alone: true });
  const offs = [wb, wq].flatMap(w => w.facts.filter(f => f.k === 'official').map(f => f.text));
  // the two central banks, side by side: what is expected next. A level, so it argues for neither side
  const P = c => (o.priced?.rows ?? []).find(r => r.ccy === c)?.market?.next, bk = c => { const n = P(c); if (!n?.date || !fin(n.prob)) return ''; const p = Math.round(Math.abs(n.prob) * 100); return p < 15 ? `no change from ${BANK[c]} on ${dm(n.date)}` : `${pc(n.prob)} ${BANK[c]} ${n.prob > 0 ? 'raises' : 'cuts'} on ${dm(n.date)}`; };
  const banks = [bk(b), bk(q)].filter(Boolean);
  // the read across: do the facts point the way the pair has moved?
  const same = still ? null : chg > 0 ? up : down, opp = same === up ? down : up, hd = same && [Math.abs(sb ?? 0) >= Math.abs(sq ?? 0) ? wb.head : wq.head, wb.head, wq.head].find(Boolean);
  const verdict = !same ? '' : same.length && !opp.length ? 'The facts point the way it has moved.' : same.length ? 'The facts are split.' : opp.length ? `The facts point the other way, so they do not explain this move.${hd ? ` The headline is the lead: \u201C${hd.title}\u201D.` : ''}` : `No fact here points either way.${hd ? ` The headline is the lead: \u201C${hd.title}\u201D.` : ''}`;
  return { fx: true, far: o.far ?? '', rate, now, place: o.place ? placeSay(o.place, { far: d => distText(inst, d), px }) : '', sized: sizedSay(o, inst) + ownRest(o, inst, legs), u: m?.nowU ?? null, dir: still ? 0 : Math.sign(chg), verdict, name, base: b, quote: q, lead: moved, side, drivers: dr, up, down, both, votes, official: offs.length ? `${cap(list(offs))}.` : '', banks: banks.length ? `Markets expect ${banks.join(', and ')}.` : '', legs: [{ ccy: b, ...wb, score: sb, sp: spx }, { ccy: q, ...wq, score: sq, sp: spx }] };
}

/** How much of the move each usual cause accounts for, in the core's own words (js/core/moveSplit.js). '' when it is not split, or when the split is of another day's prices. */
export const sizedSay = (o, inst) => (o.split?.ok && o.split.data?.date && o.split.data.date === o.live?.date ? o.split.data.rows?.[inst]?.text ?? '' : '');
/** What the unexplained rest usually is: the other currency's own day, when its strength against the rest points the same way as the rest. */
export function ownRest(o, inst, legs) {
  const r = o.split?.ok && o.split.data?.date === o.live?.date ? o.split.data.rows?.[inst] : null, c = legs?.find(x => x !== 'USD'); if (!r?.text || !legs.includes('USD') || !c || !fin(r.rest) || Math.abs(r.rest) < 0.1) return '';
  const own = o.today?.[c], s = Math.sign(r.rest) * (legs[0] === c ? 1 : -1); return fin(own) && Math.abs(own) >= 0.95 && Math.sign(own) === s ? ` That fits the ${low(c)}\u2019s own ${s > 0 ? 'rise' : 'fall'} against the other currencies (${own > 0 ? '+' : '\u2212'}${Math.abs(own).toFixed(1)}).` : '';
}
/** A side that is already crowded is a main fact about a pair, so it stands with the forces: what is left to buy or sell is small and a surprise can move it fast. */
export const crowdSay = s => s.legs.map(l => { const t = l.facts?.find(f => f.k === 'positioning')?.text ?? '', d = /heavily short/.test(t) ? -1 : /heavily long/.test(t) ? 1 : 0; return d && l.ccy !== 'USD' ? ` Leveraged funds are already heavily ${d < 0 ? 'short' : 'long'} the ${low(l.ccy)}, so ${d < 0 ? 'good' : 'bad'} news about it could move this pair fast.` : ''; }).join('');
/** The yield gap in one line: big or ordinary, one day or a drift, and what the newer side has done since the gap stops. '' when no current gap is held. */
export function rateSay(s) {
  const r = s.rate; if (!r || !fin(r.bp) || (!r.since && !r.small && !r.jump)) return ''; const to = low(r.bp > 0 ? s.base : s.quote);
  const a = r.jump ? `The 2-year yield gap was ${jumpSay(r.jump, s.now)}, towards the ${to}.` : r.small ? `The 2-year yield gap moved ${pts(r.bp)} towards the ${to} in a month, an ordinary amount for this pair.` : ''; return [a, r.since].filter(Boolean).join(' ');
}
const hm = ms => new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
export function storyHtml(s, bias = '', change = '') {
  if (!s) return '';
  const row = (k, t, c = '') => (t ? `<div class="pst-r"><span class="pst-k ${c}">${esc(k)}</span><span>${t}</span></div>` : ''), sg = v => (!fin(v) ? '' : `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(1)}`);
  const pull = s.fx ? row('Pulling up', s.up.length ? esc(cap(list(s.up)) + '.') : '<span class="muted">Nothing the site holds.</span>', 'up') + row('Pulling down', s.down.length ? esc(cap(list(s.down)) + '.') : '<span class="muted">Nothing the site holds.</span>', 'dn') + row('Neither way', s.both.length ? esc(cap(list(s.both)) + '.') : '') + row('Central banks', esc(s.banks)) + row('From the source', esc(s.official)) : row('Around it', esc(s.back.replace(/^Around it: /, '').replace(/^./, c => c.toUpperCase()))) + row('Headline', s.head ? `\u201C${esc(s.head.title)}\u201D <span class="muted">${esc([s.head.src, hm(s.head.ms)].filter(Boolean).join(', '))}</span>` : '');
  const d = s.drivers ? row('Moves with', `${esc(s.drivers.text)}${s.drivers.now ? ` <b>${esc(s.drivers.now)}</b>` : ''}`) : '';
  const legs = s.fx ? `<div class="pst-legs">${s.legs.map(l => `<div class="pst-leg"><button type="button" class="pst-c" data-pst-ccy="${esc(l.ccy)}" title="Opens the Currencies tab on ${esc(l.ccy)}">${esc(NAME[l.ccy] ?? l.ccy)} <span class="mono ${l.score >= 0.45 ? 'up' : l.score <= -0.45 ? 'dn' : ''}">${sg(l.score)}</span> \u203A</button>${plainWhyHtml(l)}</div>`).join('')}</div>` : '';
  // plain words first, the figures behind them in one fold (owner, 2026-12-30: "yes, do the Pair page the same way")
  const full = s.fx ? `${pull}${d}<div class="pst-legs">${s.legs.map(l => `<div class="pst-leg"><b>${esc(NAME[l.ccy] ?? l.ccy)}</b><br>${howItWorks(l) ? `<b>How it works.</b> ${esc(howItWorks(l))}<br>` : ''}${whyHtml({ ...l, fit: '', head: (l.heads ?? []).find(h => headFits(h.title, l.dir)) ?? null })}</div>`).join('')}</div>` : pull + d;
  const crowd = s.fx ? crowdSay(s).trim() : '', fit = s.fx ? tugHtml(s) + row('The rate gap', esc(rateSay(s))) + row('Watch out', esc(crowd)) + `<details class="tdy-n" data-keep="pair-words"><summary>How it fits together, in full sentences</summary>${row('How it fits', esc(pairFit(s)))}${legs}</details>` : row('How it fits', esc([s.link ? `Lately ${s.name} ${s.link.replace('corporate credit spreads widen', 'it gets dearer for companies to borrow')}.` : '', s.drivers?.now ?? ''].filter(Boolean).join(' '))) + row('How it works', esc(marketHow(s.inst))) + row('The news', s.head ? `\u201C${esc(s.head.title)}\u201D` : '');
  return `<div class="pst"><p class="pst-lead"><b>${esc(s.lead)}</b> ${esc(s.side)}</p>${row('Where it is', esc(s.place ?? ''))}${row('How far', esc(s.far ?? ''))}${row('How much', esc(s.sized))}${fit}${row('Over the past weeks', bias)}${row('What would change it', change)}<details class="tdy-n" data-keep="pair-story"><summary>The details: figures, dates and sources</summary>${full}<p class="muted pst-foot">Facts the site holds, set beside the move. "Pulling" and "favours" mean the fact usually goes with that side. It is not proof of a cause, and not a view on what comes next.</p></details></div>`;
}
export const CSS = `${TUG_CSS}
.pst { margin: 0 0 14px; padding: 12px 14px; border: 1px solid var(--line2); border-radius: 12px; background: var(--bg2); }
.pst-lead { margin: 0 0 8px; font-size: 15px; line-height: 1.5; color: var(--tx2); } .pst-lead b { font-size: 17px; color: var(--tx); } .pst-lead .pst-v { font-size: 15px; color: var(--gold); }
.pst-r { display: grid; grid-template-columns: 116px minmax(0, 1fr); gap: 12px; padding: 7px 0; border-top: 1px solid var(--line); font-size: 13.5px; line-height: 1.5; color: var(--tx); }
.pst-k { font: 600 10px var(--mono); letter-spacing: .1em; text-transform: uppercase; color: var(--gold); padding-top: 4px; } .pst-k.up { color: var(--up); } .pst-k.dn { color: var(--dn); }
.pst-legs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 10px; }
.pst-leg { padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg1); font-size: 13px; line-height: 1.5; color: var(--tx2); } .pst-leg b { color: var(--tx); } .pst-leg .fxm-fit { color: var(--gold); }
.pst-c { display: block; margin: 0 0 4px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--tx); font: 600 13px var(--sans); } .pst-c .up { color: var(--up); } .pst-c .dn { color: var(--dn); }
.pst-c:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.pst-foot { margin: 10px 0 0; font-size: 12px; }
@media (max-width: 700px) { .pst-r { grid-template-columns: minmax(0, 1fr); gap: 2px; } .pst-legs { grid-template-columns: minmax(0, 1fr); } }
`;
