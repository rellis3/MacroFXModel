// js/terminal/todayPlain.js: TODAY IN PLAIN WORDS. The answer first; the dates, sources, counts and figures behind a "details" fold.
// Owner, 2026-12-30: Today was "too wordy ... not really informative analysis rather than oh look I did analysis on this", then "I want a page where I can see the details and it tells
// me the analysis, not I have to go figure it out" (plans/OWNER_DECISIONS.md).
//
// Nothing is worked out here that js/terminal/worldStoryCore.js why() and world() do not already hold: the same facts and the same sides, said in one sentence. When no fact
// points the way a currency moved, it says there is no clear reason; it never picks one. The full text, unchanged, is what the fold opens. Pure: no DOM, no fetch.
// Tested in todayPlain.test.mjs.
import { esc, NAME, BANK, whyHtml, pickHeadlines } from './worldStoryCore.js';
import { closuresBetween } from '../marketCalendars.js';
import { sharesWhy } from './marketsPlain.js';
import { plainName } from './releasePlain.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), L = { timeZone: 'Europe/London' };
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const dm = d => new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayL = ms => new Date(ms).toLocaleDateString('en-GB', { ...L, weekday: 'long', day: 'numeric', month: 'short' }).replace(',', ''), hm = ms => new Date(ms).toLocaleTimeString('en-GB', { ...L, hour: '2-digit', minute: '2-digit' });
const the = c => `the ${/^(USD|EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c] ?? c}`;
const EXPECT = 0.6, ADJ = { EUR: 'euro area', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', CAD: 'Canadian', AUD: 'Australian', NZD: 'New Zealand' };

/** One fact in a few plain words, or null when it points neither way. */
export function plainFact(f, ccy) {
  const up = f.side > 0; if (!f.side) return null;
  if (f.k === 'rates') return ccy === 'USD' ? `US yields have ${up ? 'risen' : 'fallen'} over the past ${f.span}` : f.futures ? `expected ${ADJ[ccy] ?? NAME[ccy]} interest rates have ${up ? 'risen' : 'slipped'} against US ones over the past month` : `its yields have ${up ? 'gained' : 'lost ground'} against US ones over the past ${f.span}`;
  if (f.k === 'bonds') return `${ccy === 'USD' ? 'US yields are' : 'its yields are'} ${up ? 'up' : 'down'}${ccy === 'USD' ? '' : ' against US ones'} today`;
  if (f.k === 'shares') return `shares are ${f.up ? 'rising' : 'falling'}, which usually ${up ? 'helps' : 'hurts'} it`;
  if (f.k === 'oil') return `oil, which Canada sells, is ${up ? 'up' : 'down'} today`;
  if (f.k === 'metals' && f.tariff) return 'copper is up today (on a US import tax, so a weaker reason than usual)';
  if (f.k === 'metals') return `copper is ${up ? 'up' : 'down'} today, and Australia sells metals`;
  if (f.k === 'mood') return `the market mood of recent weeks usually ${up ? 'helps' : 'hurts'} it`;
  if (f.k === 'data' && f.net) return `${f.side > 0 ? f.beat : f.miss} of its last ${f.n} data releases ${up ? 'beat' : 'missed'} forecasts`;
  if (f.k === 'data') return `its last data ${up ? 'beat' : 'missed'} forecasts`;
  return null;
}
/** Today's own mood, from US shares since 00:00 London (x.sp, %): the yen and franc usually gain when shares fall, the Aussie and kiwi usually fall with them. Half a percent or more. It
 *  stands in for the mood of recent weeks on this page only: why() and the macro bias, whose rule is frozen, do not read it. */
const SAFE = { JPY: -1, CHF: -1, AUD: 1, NZD: 1 };
/** The Economy tab's count of an economy's newest prints (x.prints) stands in for the single newest print, so the two tabs give one answer; a print out today keeps its own words. */
const dataFact = x => { const p = x?.prints; return p?.n && Math.abs(p.net) >= 2 ? { k: 'data', net: true, side: Math.sign(p.net), n: p.n, beat: p.beat, miss: p.miss } : null; };
/** THE ONE ANSWER ON THE DATA, for every page (31 Dec 2026): a clear beat or miss out today, else the count of the newest prints, else the single newest print. The Economy card reads this too.
 *  A print out today says nothing about a week's move, so a currency that is flat today goes by the count. */
export const flatToday = x => /^(Flat|Little moved) today/.test(x?.move ?? '');
export const dataOf = x => (flatToday(x) ? null : x?.facts?.find(f => f.k === 'data' && f.today && f.side)) ?? dataFact(x) ?? x?.facts?.find(f => f.k === 'data' && !(f.today && flatToday(x))) ?? null;
const factsOf = x => { const d = dataOf(x); return d ? [...x.facts.filter(f => f.k !== 'data'), d] : x.facts; };
/** A headline that says the currency went the other way is not offered as the news behind a move ("Swiss Franc holds steady" beside a weak franc). */
const UPW = /\b(strengthens?|gains?|rises?|rall(y|ies)|jumps?|firms?|climbs?|recovers?|rebounds?|edges higher|advances?)\b/i, DNW = /\b(weakens?|falls?|drops?|slides?|slips?|softens?|tumbles?|dives?|declines?|edges lower|loses|sinks?)\b/i, STILL = /\b(steady|steadies|flat|unchanged|sideways|consolidates?)\b/i;
export const headFits = (t, dir) => !!dir && !STILL.test(t) && !(dir > 0 ? DNW.test(t) && !UPW.test(t) : UPW.test(t) && !DNW.test(t));
export const sharesFact = x => (SAFE[x?.ccy] && fin(x.sp) && Math.abs(x.sp) >= 0.5 ? { k: 'shares', side: Math.sign(x.sp) * SAFE[x.ccy], up: x.sp > 0 } : null);
/** Why each kind of fact moves a currency, in one line: the lesson under "The details". */
const HOW = { rates: 'Higher yields pay more for holding a currency, so money tends to move towards it; lower ones do the opposite.', shares: 'When shares fall, people move money out of riskier currencies such as the Aussie and kiwi and into the yen and franc, which are seen as safer. When shares rise it usually runs the other way.',
  data: 'Good data makes higher interest rates more likely, which usually helps the currency.', oil: 'Canada earns money by selling oil, so a higher oil price usually helps its dollar.', metals: 'Australia earns money by selling metals, so higher metal prices usually help its dollar.' };
export function howItWorks(x) { const ks = [...new Set([...(sharesFact(x) ? ['shares'] : []), ...factsOf(x).filter(f => f.side).map(f => (f.k === 'bonds' ? 'rates' : f.k === 'mood' ? 'shares' : f.k))])]; return ks.map(k => HOW[k]).filter(Boolean).slice(0, 2).join(' '); }

/**
 * One currency in one sentence: "The dollar is firm because X and Y." (owner, 2026-12-30: "to the point analysis instead of proof and reason. USD is strong because xyz"). x = why()'s
 * answer. "because" needs a fact on the side of the move; "partly because" when another fact stands against it; with none on its side it says there is no clear reason.
 * Today's move is only "because" of something that moved today (2026-12-31: "the franc is weak today because expected rates have slipped over the past month" explained nothing about
 * today). A pull that has built over weeks is said as the bigger picture behind it.
 */
const FRESH = new Set(['bonds', 'shares', 'oil', 'metals']), isFresh = f => FRESH.has(f.k) || !!f.today;
export function plainParts(x) {
  if (!x) return null; const sf = sharesFact(x), F0 = factsOf(x), F = sf ? [sf, ...F0.filter(f => f.k !== 'mood')] : F0, say = fs => fs.map(f => plainFact(f, x.ccy)).filter(Boolean), b = x.facts.find(f => f.k === 'bank'), bank = b && fin(b.prob) && Math.abs(b.prob) >= EXPECT ? { s: Math.sign(b.prob), t: `markets expect ${BANK[x.ccy]} to ${b.prob > 0 ? 'raise' : 'cut'} rates on ${dm(b.date)}` } : null;
  const nm = cap(the(x.ccy)), side = s => [...say(F.filter(f => f.side === s)).slice(0, bank?.s === s ? 1 : 2), ...(bank?.s === s ? [bank.t] : [])];
  if (!x.dir) { const up = side(1), dn = side(-1), one = up.length && !dn.length ? up : dn.length && !up.length ? dn : null; return { a: `${nm} has barely moved`, b: one ? `, even though ${list(one)}.` : '.' }; }
  const same = side(x.dir), opp = side(-x.dir), a = `${nm} is ${String(x.move).replace(/^(\w+) today(?:, (\w+) over the week)?.*$/, (_, w, k) => (w === 'Flat' && k ? `flat today and ${k} over the week` : `${w.toLowerCase()} today`))}`;
  if (same.length && !/^Flat today/.test(x.move)) {
    const on = F.filter(f => f.side === x.dir), now = say(on.filter(isFresh)).slice(0, 2), bg = [...say(on.filter(f => !isFresh(f))).slice(0, 1), ...(bank?.s === x.dir ? [bank.t] : [])];
    const pull = F.find(f => f.k === 'rates' && f.side === -x.dir), against = on.some(f => f.k === 'bonds') && pull ? ` That goes against the past month, when ${plainFact(pull, x.ccy).replace(/ over the past month$/, '')}.` : '';
    return { a, b: now.length ? ` ${opp.length ? 'partly ' : ''}because ${list(now)}.${bg.length ? ` Behind it: ${list(bg)}.` : ''}${against}` : `, with no clear trigger. The bigger picture points the same way: ${list(bg)}.` };
  }
  // flat today, moved over the week: a pull that has built over a month is behind the week, not the cause of it (2026-12-31: "soft over the week because ... over the past month")
  if (same.length) { const on = F.filter(f => f.side === x.dir), rt = on.find(f => f.k === 'rates'); if (rt && fin(rt.d5) && rt.d5 * x.dir <= -1) return { a, b: `. ${cap(plainFact(rt, x.ccy))}, but they have come ${x.dir < 0 ? 'back up' : 'back down'} a little this week, so rates explain only part of it.` }; const old = say(on.filter(f => !isFresh(f))).slice(0, 2), bg = [...old, ...(bank?.s === x.dir ? [bank.t] : [])]; return { a, b: bg.length ? `. Behind the week's move: ${list(bg)}.` : ', with no clear reason in the data.' }; }
  const ag = opp.slice(0, 2);
  return { a, b: `${ag.length ? `, even though ${list(ag)}` : ', with no clear reason in the data'}.${x.head && !/^Flat today/.test(x.move) && headFits(x.head.title, x.dir) ? ` The news: \u201C${x.head.title}\u201D.` : ''}` };
}
/** The turn inside the day: a currency called strong that has been slipping for four hours (the strength board's own 4H column) says so. */
export const turnOf = x => (!x?.dir || !fin(x.h4) || Math.abs(x.h4) < 0.95 || Math.sign(x.h4) === x.dir || /^Flat today/.test(x.move) ? '' : ` It has ${x.dir > 0 ? 'slipped' : 'recovered some ground'} over the last four hours.`);
export const plainWhy = x => { const p = plainParts(x); return p ? p.a + p.b + turnOf(x) : ''; };
export const plainWhyHtml = x => { const p = plainParts(x); return p ? `<span class="fxm-x"><b>${esc(p.a)}</b>${esc(p.b + turnOf(x))}</span>` : ''; };
export const moreHtml = x => (!x ? '' : `<details class="tdy-n tdy-c" data-keep="ccy-${esc(x.ccy)}"><summary>The details</summary>${howItWorks(x) ? `<span class="fxm-x"><b>How it works.</b> ${esc(howItWorks(x))}</span>` : ''}${whyHtml({ ...x, fit: '' })}</details>`);

/** THE PAIR PAGE: which forces favour which currency today, whether they work together or against each other, and who is winning. s = pairStory()'s answer for a currency pair. */
export function pairFit(s) {
  if (!s?.fx) return ''; const KN = { rates: 'interest rates', data: 'the latest data', mood: 'the market mood', oil: 'the oil price', metals: 'the copper price', bonds: "today's yields" }, by = new Map(), sh = s.legs.map(sharesFact), any = sh.some(Boolean);
  for (const v of s.votes) if (v.side && !(any && v.k === 'mood')) by.set(KN[v.k] ?? v.k, (by.get(KN[v.k] ?? v.k) ?? 0) + v.side);
  const n = (sh[0]?.side ?? 0) - (sh[1]?.side ?? 0); if (n) by.set(s.legs[0].sp > 0 ? 'rising shares' : 'falling shares', n);
  const f = d => [...by].filter(([, x]) => Math.sign(x) === d).map(([k]) => k), up = f(1), dn = f(-1), B = the(s.base), Q = the(s.quote), v = xs => (xs.length === 1 && !/^(interest rates|the latest data|rising shares|falling shares|today's yields)$/.test(xs[0]) ? 'favours' : 'favour'), m = s.dir ?? 0, win = m > 0 ? B : Q;
  if (up.length && dn.length) return `Against each other: ${list(up)} ${v(up)} ${B}, but ${list(dn)} ${v(dn)} ${Q}.${m ? ` Today ${win} side is winning.` : ' Today neither side is winning: the pair has barely moved.'}`;
  const a = up.length ? up : dn, d = up.length ? 1 : -1, W = d > 0 ? B : Q; if (!a.length) return `Nothing on this page clearly favours either currency${m ? ', so the move has no clear reason in the data' : ''}.`;
  return `${a.length > 1 ? `Working together: ${list(a)} ${v(a)}` : `${cap(a[0])} ${v(a)}`} ${W}${!m ? ', but the pair has barely moved today' : m === d ? ', and the pair is moving that way' : ', yet the pair is going the other way. Something else is in charge today'}.`;
}
/** One line on how a market that is not a currency pair usually works. */
const MARKET = [[/^(GOLD|SILVER|PLATINUM|PALLADIUM)$/, 'Metals like gold pay no interest, so rising yields and a strong dollar usually weigh on them. Fear can lift gold even then.'], [/^(NQ|SPX500|US30|US2000|DE30|UK100|JP225|EU50|AU200|HK33)$/, 'Higher interest rates make borrowing dearer and future profits worth less, so rising yields usually weigh on shares, unless they are rising because the economy is strong.'],
  [/^(WTI|BRENT)$/, 'Oil follows how much is pumped against how much is used. Strong growth lifts it; bigger stocks or a slowdown pull it down.'], [/^COPPER$/, 'Copper goes into building and factories, so it usually rises when the world economy looks stronger.'], [/^BTCUSD$/, 'Bitcoin usually trades like a risky share: it does better when people are confident and money is easy.']];
export const marketHow = id => MARKET.find(([rx]) => rx.test(id ?? ''))?.[1] ?? '';

/** Why a market leans, from its votes (core macro-bias): which kinds of fact favour which side. null when the row carries no votes, so the caller prints the facts. */
export function plainLean(r) {
  if (!Array.isArray(r?.votes)) return null; if (!r.votes.length) return 'Nothing points clearly either way.';
  const pair = /^[A-Z]{6}$/.test(r.id) && NAME[r.id.slice(0, 3)] && NAME[r.id.slice(3)], by = new Map(); for (const v of r.votes) by.set(v.k, (by.get(v.k) ?? 0) + v.side);
  // a market that is not a pair: "the dollar points down" read as a falling dollar (2026-12-31), so the push is said as help or weight on the market itself
  if (!pair) {
    const W = { dollar: ['a softer dollar', 'a stronger dollar'], mood: ['easier borrowing for companies in recent weeks', 'dearer borrowing for companies in recent weeks'], rates: ['the move in yields', 'the move in yields'], oil: ['the oil price', 'the oil price'], metals: ['the copper price', 'the copper price'], data: ['the latest data', 'the latest data'] };
    const g = s => [...by].filter(([, n]) => Math.sign(n) === s).map(([k]) => W[k]?.[s > 0 ? 0 : 1] ?? k), u = g(1), d = g(-1), t = [u.length ? `${list(u)} ${u.length > 1 ? 'help' : 'helps'} it` : '', d.length ? `${list(d)} ${d.length > 1 ? 'weigh' : 'weighs'} on it` : ''].filter(Boolean); if (r.lean === 'down') t.reverse();
    return t.length ? `${cap(t.join(', but '))}.` : 'Nothing points clearly either way.';
  }
  const KN = { rates: pair ? 'interest rates' : 'yields', data: 'the latest data', mood: pair ? 'the market mood' : 'risk mood', oil: 'the oil price', metals: 'the copper price', dollar: 'the dollar' };
  const ks = s => [...by].filter(([, n]) => Math.sign(n) === s).map(([k]) => KN[k] ?? k), one = xs => xs.length === 1 && !/^(interest rates|yields|the latest data)$/.test(xs[0]);
  const side = s => { const xs = ks(s); return xs.length ? `${list(xs)} ${pair ? `${one(xs) ? 'favours' : 'favour'} ${the(s > 0 ? r.id.slice(0, 3) : r.id.slice(3))}` : `${one(xs) ? 'points' : 'point'} ${s > 0 ? 'up' : 'down'}`}` : ''; };
  const a = r.lean === 'down' ? -1 : 1, bits = [side(a), side(-a)].filter(Boolean); return bits.length ? `${cap(bits.join(', but '))}.` : 'Nothing points clearly either way.';
}

/** How today's forces work together or against each other, and why: at most two short lessons, each only when both of its sides have clearly moved. */
export function howItFits(v, i = {}) {
  if (!v?.ok) return ''; const sc = c => v.ccys.find(x => x.ccy === c)?.score, d = x => (fin(x) && Math.abs(x) >= 0.45 ? Math.sign(x) : 0), m = i.live?.markets ?? {}, sp = m.SPX500?.chgPct, out = [];
  const j = d(sc('JPY')), a = d(sc('AUD')), sh = fin(sp) && Math.abs(sp) >= 0.5 ? Math.sign(sp) : 0;
  if (sh && j && a && j === -a) out.push(j === -sh ? (sh < 0 ? 'Working together: shares are down, the yen is up and the Australian dollar is down. That is what nervous days usually look like, as money moves to what feels safer.' : 'Working together: shares are up, the Australian dollar is up and the yen is down. That is what confident days usually look like, as money moves to what pays more.')
    : `Against each other: shares are ${sh > 0 ? 'up, yet the yen is up' : 'down, yet the yen is down'} too. The two usually move in opposite directions, so something else is driving the yen.`);
  const y = i.rr?.data?.ccys?.USD?.y2, y20 = y && !(y.ageBd > 4) && fin(y.chg?.d20?.bp) && Math.abs(y.chg.d20.bp) >= 5 ? Math.sign(y.chg.d20.bp) : 0, u = d(sc('USD')), g = m.GOLD?.chgPct, gd = fin(g) && Math.abs(g) >= 0.3 ? Math.sign(g) : 0;
  if (y20 && u) out.push(u === y20 ? `${out.length ? 'Also together' : 'Working together'}: US yields have ${u > 0 ? 'risen this past month and the dollar is up, because higher yields pay more for holding it' : 'fallen this past month and the dollar is down, because lower yields pay less for holding it'}.${gd === -u ? ` Gold is ${u > 0 ? 'down: it pays no interest, so it looks worse when yields rise' : 'up: it pays no interest, so it looks better when yields fall'}.` : ''}`
    : `Against each other: US yields have ${y20 > 0 ? 'risen' : 'fallen'} this past month, yet the dollar is ${u > 0 ? 'up' : 'down'} today. Yields usually lead it, so something else is in charge today.`);
  return out.join(' ');
}

/** Which big stock markets are shut or close early today, in a sentence; '' on an ordinary day. The site's own list of exchange days (js/marketCalendars.js), the one the Calendar prints. */
export function shutToday(now = Date.now()) {
  const d = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), xs = closuresBetween(d, d); if (!xs.length) return '';
  const early = c => /^early/.test(c.kind), nm = c => `the ${String(c.market).replace(/^the /i, '')}`, t = xs.map(c => (early(c) ? `${nm(c)} closes early${/\(([^)]+)\)/.test(c.kind) ? ` (${/\(([^)]+)\)/.exec(c.kind)[1]})` : ''}` : `${nm(c)} is shut`));
  return `Not a normal day: ${list([...new Set(t)])}. With fewer people trading, small news can move prices further than usual.`;
}

/** The answer at the top of the page: [{ k, text }], each one or two sentences, a missing figure's line left out. v = fxMorningCore build(), i = storyData inputs. */
export function brief(v, i = {}) {
  const out = [], now = i.now ?? Date.now(), top = v?.ok ? v.pairs?.[0] : null, a = v?.ccys?.[0], z = v?.ccys?.at(-1);
  if (v?.ok && a && z) {
    // the strength board's own rule names a leader only when it is clear of the next currency (ccyStrengthRead.js endsOf, passed as i.ends), so this line and that board agree (2026-12-31)
    const b = v.ccys[1], y = v.ccys.at(-2), E2 = i.ends, two = (p, q, s) => (q && Math.sign(q.score) === s && Math.abs(q.score) >= 0.45 && q.ccy !== p.ccy ? `${the(p.ccy)} and ${the(q.ccy)}` : the(p.ccy)), hi = a.score >= 0.45, lo = z.score <= -0.45, clearHi = !E2 || E2.leader, clearLo = !E2 || E2.laggard;
    const ends = !hi && !lo ? 'No currency stands out today.' : clearHi && clearLo ? (hi && lo ? `${cap(the(a.ccy))} is the strongest currency today and ${the(z.ccy)} the weakest.` : hi ? `${cap(the(a.ccy))} is the strongest currency today; none stands out as weak.` : `${cap(the(z.ccy))} is the weakest currency today; none stands out as strong.`)
      : `${cap([hi ? (clearHi ? `${the(a.ccy)} is the strongest currency today` : `${two(a, b, 1)} ${two(a, b, 1) === the(a.ccy) ? 'is' : 'are'} the firmest today, though not clearly ahead`) : '', lo ? (clearLo ? `${the(z.ccy)} is the weakest` : `${two(z, y, -1)} ${two(z, y, -1) === the(z.ccy) ? 'is' : 'are'} the softest, though not clearly behind`) : ''].filter(Boolean).join('; '))}.`;
    const rng = !top ? '' : top.usedPct >= 100 ? ', and it has already had more than a normal day\'s range' : top.usedPct != null && top.usedPct <= 40 ? ', with only a small range so far' : '';
    out.push({ k: 'Currencies', text: `${ends}${top ? ` The clearest pair is ${top.base}/${top.quote}: ${top.dir} today${rng}.` : ' No pair stands out.'}` });
  }
  // the News tab's own two or three stories in their short form (2026-12-31: a pasted headline said nothing about copper up 11% or why oil was up); a headline only when it has none
  const st = (i.story ?? []).filter(r => r.short); if (st.length) out.push({ k: 'The story', text: st.slice(0, 3).map(r => r.short).join(' ') });
  const h = st.length ? null : pickHeadlines(i.news, { now, max: 1 })[0]; if (h) out.push({ k: 'The story', text: `\u201C${h.title}\u201D`, link: h.link });
  const m = i.live?.markets ?? {}, sp = m.SPX500?.chgPct, mo = i.risk?.data?.components?.spxTrend?.ret20Pct, w = x => (Math.abs(x) < 0.1 ? 'flat' : `${x > 0 ? 'up' : 'down'} ${Math.abs(x).toFixed(1)}%`);
  if (fin(sp)) { const o = [['GOLD', 'gold'], ['BRENT', 'oil']].filter(([k]) => fin(m[k]?.chgPct)).map(([k, n]) => `${n} is ${w(m[k].chgPct)}`); const y = Math.abs(sp) >= 0.2 ? sharesWhy(i.news, Math.sign(sp), now, 18) : ''; out.push({ k: 'Markets', text: `US shares are ${w(sp)} today${y ? `; the headlines point to ${y}` : fin(mo) && Math.abs(mo) >= 1 && Math.abs(sp) >= 0.1 && Math.sign(mo) !== Math.sign(sp) ? `, against a month that has been ${mo > 0 ? 'good' : 'poor'} for them` : ''}.${o.length ? ` ${cap(list(o))}.` : ''}` }); }
  const J = howItFits(v, i); if (J) out.push({ k: 'How it fits', text: J });
  if (i.together) out.push({ k: 'Together', text: i.together });
  const s = i.rates?.summary, nx = (i.priced?.rows ?? []).filter(r => BANK[r.ccy] && fin(r.market?.next?.prob) && Math.abs(r.market.next.prob) >= EXPECT && Date.parse(r.market.next.date) > now - 864e5).sort((p, q) => Date.parse(p.market.next.date) - Date.parse(q.market.next.date))[0];
  const dir = fin(s?.hiking) && fin(s?.cutting) ? (s.hiking > s.cutting * 1.5 ? 'More central banks are raising rates than cutting.' : s.cutting > s.hiking * 1.5 ? 'More central banks are cutting rates than raising.' : 'Central banks are split between raising and cutting.') : '', ex = nx ? `Markets expect ${BANK[nx.ccy]} to ${nx.market.next.prob > 0 ? 'raise' : 'cut'} on ${dm(nx.market.next.date)}.` : '';
  if (dir || ex) out.push({ k: 'Rates', text: [dir, ex].filter(Boolean).join(' ') });
  const LB = { funding: 'overnight dollar borrowing', credit: 'company credit', basis: 'borrowing dollars abroad', em: 'emerging markets', liquidity: 'Fed liquidity', tp: 'long-dated US debt' }, red = (i.stress?.tiles ?? []).filter(t => t.level === 'stress').map(t => LB[t.id] ?? String(t.label).toLowerCase());
  if (red.length) {
    const T = i.stress.tiles, amb = T.filter(t => t.level === 'watch').map(t => (t.id === 'cycle' ? 'the world rate cycle' : LB[t.id] ?? String(t.label).toLowerCase())), calm = T.find(t => t.id === 'risk')?.level === 'ok', only = red.length === 1 && T.find(t => t.id === 'funding')?.level === 'stress', ye = /-(12-2[0-9]|12-3[01]|03-(2[5-9]|3[01])|06-(2[5-9]|30)|09-(2[5-9]|30))$/.test(new Date(now).toISOString().slice(0, 10));
    out.push({ k: 'Watch', text: `${only ? `Banks are paying more than usual to borrow dollars overnight${ye ? ', which is common as a quarter or year ends' : ''}.` : `There is strain in ${list(red)}.`}${calm && amb.length ? ` ${amb.length === 1 ? 'One other warning light is' : `${['', '', 'Two', 'Three', 'Four', 'Five'][amb.length] ?? amb.length} other warning lights are`} amber: ${list(amb)}. The rest are green.` : calm ? ' It has not spread: the other warning lights are green.' : ''}` });
  }
  if (i.shut) out.push({ k: 'Trading', text: i.shut });
  const d = (i.cal ?? []).filter(r => fin(r.ms) && r.ms > now && r.kind !== 'holiday' && r.tier === 1).sort((p, q) => p.ms - q.ms)[0];
  if (d) { const td = dayL(d.ms) === dayL(now), nm = plainName(d); out.push({ k: 'Next', text: td ? `The next big release is today at ${hm(d.ms)}: ${nm}.` : `No big release until ${dayL(d.ms)}: ${nm}${d.certainty === 'expected' ? ' (date expected, not confirmed)' : ''}.` }); }
  return out;
}
export function briefHtml(rows, more = '') {
  if (!rows?.length) return more;
  const t = h => (h.link && /^https?:/.test(h.link) ? `<a href="${esc(h.link)}" target="_blank" rel="noopener">${esc(h.text)}</a>` : esc(h.text));
  return `<div class="card fxm wst tdy"><div class="fxm-h"><span class="lbl">Today in short</span></div>${rows.map(r => `<div class="wst-r tdy-r"><span class="wst-k">${esc(r.k)}</span><span class="wst-t">${t(r)}</span></div>`).join('')}${more ? `<details class="tdy-n" data-keep="world"><summary>The world in detail: figures, dates and headlines</summary>${more}</details>` : ''}</div>`;
}
export const CSS = `
.tdy-r { grid-template-columns: 116px minmax(0, 1fr); font-size: 16px; } .tdy-r .wst-k { padding-top: 7px; }
.tdy-n { margin-top: 10px; } .tdy-n > summary { width: fit-content; cursor: pointer; font: 400 12.5px/1.5 var(--sans); letter-spacing: 0; text-transform: none; color: var(--pur2); } .tdy-n > summary:hover { color: var(--tx); } .tdy-n > summary:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.tdy-n .fxm-foot b { color: var(--tx); } .tdy-n > .card { margin: 10px 0 0; }
.fxm-said .fxm-cw { flex-direction: column; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); } .fxm-said .fxm-cw.up { border-color: rgba(var(--uprgb), .55); } .fxm-said .fxm-cw.dn { border-color: rgba(var(--dnrgb), .55); }
.fxm-said .fxm-cw > .fxm-ccy { border: 0; background: none; } .fxm-said .fxm-cw > .fxm-ccy[aria-pressed="true"] { background: var(--purbg); }
.fxm-said .fxm-ccy .fxm-x { font-size: 14.5px; padding-right: 100px; } .fxm-said .fxm-ccy .fxm-x b { font-size: 14.5px; }
.tdy-c { margin: 0 12px 10px 142px; } .tdy-c .fxm-x { display: block; margin-top: 6px; padding: 0; font: 400 13px/1.55 var(--sans); color: var(--tx2); } .tdy-c .fxm-tx { display: inline; } .tdy-c .fxm-fit { color: var(--gold); }
@media (max-width: 700px) { .fxm-said .fxm-w, .fxm-said .fxm-d, .fxm-said .fxm-cw:not(.up):not(.dn) .fxm-a { display: none; } .tdy-r { grid-template-columns: minmax(0, 1fr); } .tdy-c { margin-left: 12px; } .fxm-said .fxm-ccy .fxm-x { padding-right: 0; } }
`;
