// js/terminal/todayPlain.js: TODAY IN PLAIN WORDS. The answer first; the dates, sources, counts and figures behind a "details" fold.
// Owner, 2026-12-30: Today was "too wordy ... not really informative analysis rather than oh look I did analysis on this", then "I want a page where I can see the details and it tells
// me the analysis, not I have to go figure it out" (plans/OWNER_DECISIONS.md).
//
// Nothing is worked out here that js/terminal/worldStoryCore.js why() and world() do not already hold: the same facts and the same sides, said in one sentence. When no fact
// points the way a currency moved, it says there is no clear reason; it never picks one. The full text, unchanged, is what the fold opens. Pure: no DOM, no fetch.
// Tested in todayPlain.test.mjs.
import { esc, NAME, BANK, whyHtml, pickHeadlines, bondsToday, why } from './worldStoryCore.js';
import { causeScore } from '../officialNews.js';
import { closuresBetween } from '../marketCalendars.js';
import { repriced } from './ratesRepricedCore.js';
import { sharesSay } from './marketsPlain.js';
import { plainName } from './releasePlain.js';
import { lastDay } from './shutDay.js';
import { oneJumpOf, jumpDay } from '../core/oneJump.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : ''), L = { timeZone: 'Europe/London' };
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${xs.slice(0, -1).some(x => /,/.test(x)) ? ',' : ''} and ${xs.at(-1)}`);
const dm = d => new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayL = ms => new Date(ms).toLocaleDateString('en-GB', { ...L, weekday: 'long', day: 'numeric', month: 'short' }).replace(',', ''), hm = ms => new Date(ms).toLocaleTimeString('en-GB', { ...L, hour: '2-digit', minute: '2-digit' });
const the = c => `the ${/^(USD|EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c] ?? c}`;
const EXPECT = 0.6, ADJ = { EUR: 'euro area', GBP: 'UK', JPY: 'Japanese', CHF: 'Swiss', CAD: 'Canadian', AUD: 'Australian', NZD: 'New Zealand' };

/** The count of the newest figures against forecasts, both sides of it: "3 of its 8 newest main figures missed forecasts" read as if five had beaten them (31 Dec 2026). */
export const countSay = r => { const up = (r.net === true ? r.side : r.net) > 0, o = up ? r.miss : r.beat, lv = r.n - (r.beat ?? 0) - (r.miss ?? 0); return `${up ? r.beat : r.miss} of its ${r.n} newest main figures ${up ? 'beat' : 'missed'} forecasts (${o ? `only ${o}` : 'none'} ${up ? 'missed' : 'beat'} them${lv > 0 ? `, ${lv} came in as expected` : ''})`; };
/** One fact in a few plain words, or null when it points neither way. */
export function plainFact(f, ccy) {
  const up = f.side > 0, wee = fin(f.bp) && Math.abs(f.bp) < 10 ? ' a little' : ''; if (!f.side) return null;
  if (f.k === 'rates' && f.oneDay?.day) return `${ccy === 'USD' ? 'US yields were' : 'its yields were'} ${f.oneDay.word}${ccy === 'USD' ? '' : ' against US ones'} for a month, then ${up ? 'jumped' : 'dropped'} on ${f.oneDay.day}`;
  if (f.k === 'rates') return ccy === 'USD' ? `US yields have ${up ? 'risen' : 'fallen'}${wee} over the past ${f.span}` : f.futures ? `expected ${ADJ[ccy] ?? NAME[ccy]} interest rates have ${up ? 'risen' : 'slipped'}${wee} against US ones over the past month` : `its yields have ${up ? `gained${wee}` : `lost ${wee ? 'a little ' : ''}ground`} against US ones over the past ${f.span}`;
  if (f.k === 'bonds') return `${ccy === 'USD' ? 'US yields are' : 'its yields are'} ${up ? 'up' : 'down'}${ccy === 'USD' ? '' : ' against US ones'} today`;
  if (f.k === 'shares') return `shares are ${f.up ? 'rising' : 'falling'}, which usually ${up ? 'helps' : 'hurts'} it`;
  if (f.k === 'oil') return `oil, which Canada sells, is ${up ? 'up' : 'down'} today`;
  if (f.k === 'oilimp') return `oil is ${f.up ? 'up' : 'down'} today, and Japan buys its oil from abroad`;
  if (f.k === 'metals' && f.tariff) return 'copper is up today (on a US import tax, so a weaker reason than usual)';
  if (f.k === 'metals') return `copper is ${up ? 'up' : 'down'} today, and Australia sells metals`;
  if (f.k === 'mood') return `the market mood of recent weeks usually ${up ? 'helps' : 'hurts'} it`;
  if (f.k === 'data' && f.net) return countSay(f);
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
// a print that came out at another time than the move is part of the background, not today's reason (js/core/reasonFit.js)
const late = x => x?.fitOf?.data === false;
export const dataOf = x => { const own = !flatToday(x) && !late(x) ? x?.facts?.find(f => f.k === 'data' && f.today && f.side && !f.later) : null, f = own ?? dataFact(x) ?? x?.facts?.find(g => g.k === 'data' && !(g.today && flatToday(x))) ?? null; return f?.today && late(x) ? { ...f, today: false } : f; };
const factsOf = x => { const d = dataOf(x); return d ? [...x.facts.filter(f => f.k !== 'data'), d] : x.facts; };
/** A headline that says the currency went the other way is not offered as the news behind a move ("Swiss Franc holds steady" beside a weak franc). */
const UPW = /\b(strengthens?|gains?|rises?|rall(y|ies)|jumps?|firms?|climbs?|recovers?|rebounds?|edges higher|advances?)\b/i, DNW = /\b(weakens?|falls?|drops?|slides?|slips?|softens?|tumbles?|dives?|declines?|edges lower|loses|sinks?)\b/i, STILL = /\b(steady|steadies|flat|unchanged|sideways|consolidates?)\b/i;
export const headFits = (t, dir) => !!dir && !STILL.test(t) && !(dir > 0 ? /\b(struggles?|fails? to|languish\w*|lows?)\b/i : /\bhighs?\b/i).test(t) && !(dir > 0 ? DNW.test(t) && !UPW.test(t) : UPW.test(t) && !DNW.test(t));
export const sharesFact = x => (SAFE[x?.ccy] && fin(x.sp) && Math.abs(x.sp) >= 0.5 ? { k: 'shares', side: Math.sign(x.sp) * SAFE[x.ccy], up: x.sp > 0 } : null);
/** Dearer oil and the yen, as the News tab teaches it (tabsPlain.js), so the two pages give one answer. Display only, like the shares fact: core macro-bias does not read it. */
export const oilFact = x => (x?.ccy === 'JPY' && fin(x.oil) && Math.abs(x.oil) >= 1 ? { k: 'oilimp', side: -Math.sign(x.oil), up: x.oil > 0 } : null);
/** Every fact a page may give for this currency, in the order they are said. */
//  Left out: a month's change in yields that turns on the day it starts from, and "its yields are up against US ones" when its own yields have not moved that way, which is US yields moving.
//  fit: false = the clock or the other currencies rule it out as today's reason, true = they do not, null = no path to test it with (js/core/reasonFit.js).
/** One jump is one reason: when today's move in US yields is nearly all of the month's, the month is not a second pull behind the dollar (31 Dec 2026: +15 of +12 points on the day itself). Display only. */
const oneJump = (f, x) => { const b = x?.facts?.find(g => g.k === 'bonds'); if (f.k === 'rates' && f.oneDay && b?.side === f.side) return true; return f.k === 'rates' && x.ccy === 'USD' && !!f.side && fin(f.bp) && fin(b?.bp) && Math.sign(b.bp) === f.side && Math.abs(f.bp - b.bp) < 10; };
export const displayFacts = x => {
  const s = sharesFact(x), o = oilFact(x), F0 = factsOf(x).map(f => (oneJump(f, x) ? { ...f, side: 0, oneDay: f.oneDay ?? true } : f)).filter(f => !(f.k === 'rates' && x.unsureRates && !f.futures) && !(f.k === 'bonds' && f.side && x.ccy !== 'USD' && x.ownYields !== undefined && x.ownYields !== f.side));
  return [...(s ? [s] : []), ...(o ? [o] : []), ...(s ? F0.filter(f => f.k !== 'mood') : F0)].map(f => ({ ...f, fit: f.k === 'data' ? null : x?.fitOf?.[f.k] ?? null }));
};
/** The facts of today that point the way of the move and that the test rules out as its reason. */
const ruledOut = x => displayFacts(x).filter(f => f.side && f.side === x.dir && f.fit === false);
/** Why each kind of fact moves a currency, in one line: the lesson under "The details". */
const HOW = { rates: 'Higher yields pay more for holding a currency, so money tends to move towards it; lower ones do the opposite.', shares: 'When shares fall, people move money out of riskier currencies such as the Aussie and kiwi and into the yen and franc, which are seen as safer. When shares rise it usually runs the other way.',
  data: 'Good data makes higher interest rates more likely, which usually helps the currency.', oil: 'Canada earns money by selling oil, so a higher oil price usually helps its dollar.', metals: 'Australia earns money by selling metals, so higher metal prices usually help its dollar.', tariff: 'Australia earns money by selling metals, so higher metal prices usually help its dollar. This rise comes from a US tax, not from more demand, so the help is weaker.', oilimp: 'Japan buys nearly all its oil from abroad and pays in dollars, so dearer oil means selling more yen.' };
export function howItWorks(x) {
  const F = displayFacts(x).filter(f => f.side && f.fit !== false), own = [...F.filter(f => isFresh(f) && f.side === x.dir), ...F.filter(f => f.side === x.dir), ...F], ks = [...new Set(own.map(f => (f.k === 'bonds' ? 'rates' : f.k === 'mood' ? 'shares' : f.k === 'metals' && f.tariff ? 'tariff' : f.k)))];
  return ks.map(k => HOW[k]).filter(Boolean).slice(0, 2).join(' ');
}

/**
 * One currency in one sentence: "The dollar is firm because X and Y." (owner, 2026-12-30: "to the point analysis instead of proof and reason. USD is strong because xyz"). x = why()'s
 * answer. "because" needs a fact on the side of the move; "partly because" when another fact stands against it; with none on its side it says there is no clear reason.
 * Today's move is only "because" of something that moved today (2026-12-31: "the franc is weak today because expected rates have slipped over the past month" explained nothing about
 * today). A pull that has built over weeks is said as the bigger picture behind it.
 */
const FRESH = new Set(['bonds', 'shares', 'oil', 'metals', 'oilimp']), isFresh = f => FRESH.has(f.k) || !!f.today;
const against = xs => (xs.length > 1 ? `${xs.length > 2 ? 'Three' : 'Two'} things point the other way: ${list(xs)}.` : `One thing points the other way: ${xs[0]}.`);
/** A currency that has not moved although something that usually moves it has: the half of the story the page used to leave out ("the dollar is flat" on a day US yields rose). */
const notShown = (f, ccy) => { const t = f && plainFact(f, ccy); return t ? ` ${cap(t)}, but that has not ${f.side > 0 ? 'lifted' : 'hurt'} it${/ today\b/.test(t) ? '' : ' today'}.` : ''; };
/** Why something that moved the helpful way today is not given as the reason, in one sentence. */
const missed = x => {
  const f = ruledOut(x)[0], sh = x.shape; if (!f || !sh) return ''; const t = plainFact(f, x.ccy);
  if (!sh.broad) return ` ${cap(t)}, but it is ${x.dir > 0 ? 'up' : 'down'} against only ${sh.same.length} of the other seven (${sh.same.join(', ')}), so this is more about them than about it.`;
  // over the same hours but not step by step is a possible reason, and the page says exactly that (31 Dec 2026)
  return x.offOf?.[f.k] === 'steps' ? ` ${cap(t)}, so that may be part of the reason, though the two did not move closely together.` : ` ${cap(t)}, but the two moved at different hours, so that is not the reason.`;
};
/** What a headline blames, in plain words, at most three: "Fed bets, Iran risks" -> bets on US interest rates, worry over Iran (31 Dec 2026: the pasted headline was the first thing in the box and
 *  needed decoding). [] when it names none of these, and then the headline itself is quoted; the headline used is always printed in the details. */
/** The two currencies money usually runs to did not both gain while this one fell: neither rose, or one of them clearly fell. h = [yen, franc], % over the move. */
const havenOff = h => !!h?.every(fin) && (h.every(v => v < 0.05) || h.some(v => v <= -0.1));
const BLAME = [[/\b(fed|fomc)\b[^,;]*\bminutes\b/i, 'the Fed\u2019s minutes'], [/\b(fed|fomc)\b[^,;]*\b(bets?|hikes?|hawkish|rates?|cuts?|dovish)\b/i, 'bets on US interest rates'], [/\biran\w*\b/i, 'worry over Iran'], [/\b(risk[- ](?:off|aversion)|flight to safety|safe[- ]haven)\b/i, 'people moving money to safety'], [/\b(oil|crude)\b/i, 'the oil price'], [/\b(policy|rate) divergence\b/i, 'interest rates going different ways in different countries'], [/\btariffs?\b/i, 'tariffs']];
export const blamed = t => (/\b(ahead of|awaits?|awaiting|before|despite)\b/i.test(String(t ?? '')) ? [] : BLAME.filter(([rx]) => rx.test(String(t ?? ''))).map(([, w]) => w).slice(0, 3));
/** Does a headline give a cause, or only say what the price did? */
const SAFE_CCY = new Set(['JPY', 'CHF']);
/** A headline about a week, a month or a year is not today's reason ("Euro heads for worst year since 2015"); "18-year lows" is a level and stays. */
const SPAN = /(?<![-\w])(weekly|weeks?|monthly|months?|years?|yearly|annual|quarter(?:ly)?)\b/i;
const CAUSED = /\b(as|after|following|amid|on|by|over)\b.*\b(fears?|worr(y|ies)|war|fed|fomc|boe|boj|ecb|rba|rbnz|boc|snb|minutes|data|tariffs?|strikes?|hikes?|cuts?|inflation|oil|election|budget|risk aversion|intervention)\b/i;
const NAMED = { USD: /\b(dollar|greenback|usd|dxy)\b/i, EUR: /\b(euro|eur)\b/i, GBP: /\b(pound|sterling|gbp)\b/i, JPY: /\b(yen|jpy)\b/i, CHF: /\b(franc|chf)\b/i, CAD: /\b(canadian dollar|loonie|cad)\b/i, AUD: /\b(australian dollar|aussie|aud)\b/i, NZD: /\b(new zealand dollar|kiwi|nzd)\b/i };
export const givesCause = t => causeScore(t) > 0 || CAUSED.test(String(t ?? ''));
export function plainParts(x) {
  if (!x) return null; const F = displayFacts(x), say = fs => fs.map(f => plainFact(f, x.ccy)).filter(Boolean), b = x.facts.find(f => f.k === 'bank'), bank = b && fin(b.prob) && Math.abs(b.prob) >= EXPECT ? { s: Math.sign(b.prob), t: `markets expect ${BANK[x.ccy]} to ${b.prob > 0 ? 'raise' : 'cut'} rates on ${dm(b.date)}` } : null;
  const nm = cap(the(x.ccy)), fresh = F.filter(f => f.side && isFresh(f)), slow = F.filter(f => f.side && !isFresh(f)), at = s => (bank?.s === s ? [bank.t] : []), bg = (s, all) => [...say(slow.filter(f => f.side === s)).slice(0, all ? 9 : at(s).length ? 1 : 2), ...at(s)];
  // two of today's movers that pull opposite ways are said together: "shares are falling, which usually helps it" on its own hid that oil was hurting it (the yen, 31 Dec 2026)
  const f0 = fresh[0], f1 = f0 && fresh.find(f => f.side === -f0.side && f.k !== f0.k), quiet = f1 ? ` ${cap(plainFact(f0, x.ccy))}, but ${plainFact(f1, x.ccy)}, which usually ${f1.side > 0 ? 'helps' : 'hurts'} it. Neither has moved it much today.` : notShown(f0, x.ccy);
  if (!x.dir) { const up = bg(1), dn = bg(-1), one = up.length && !dn.length ? up : dn.length && !up.length ? dn : null; return { quiet, a: `${nm} has barely moved`, b: quiet ? `.${quiet}` : one ? `, even though ${list(one)}.` : '.' }; }
  const flat = /^Flat today/.test(x.move), a = `${nm} is ${String(x.move).replace(/^(\w+) today(?:, (\w+) over the week)?.*$/, (_, w, k) => (w === 'Flat' && k ? `flat today and ${k} over the week` : `${w.toLowerCase()} today`))}`;
  const pull = bg(x.dir), opp = bg(-x.dir, true), rt = slow.find(f => f.k === 'rates' && f.side === x.dir);
  if (flat) {
    // a pull that has built over a month is behind the week only when it also ran that way this week; otherwise it is background, and the page says so
    if (rt && fin(rt.d5) && rt.d5 * x.dir <= -1) return { a, b: `. ${cap(plainFact(rt, x.ccy))}, but they have come ${x.dir < 0 ? 'back up' : 'back down'} a little this week, so rates explain only part of it.${quiet}`, quiet };
    if (pull.length) return { a, b: `${rt && fin(rt.d5) && rt.d5 * x.dir >= 3 ? `. Behind the week's move: ${list(pull)}.` : `, with no clear trigger for the week. In the background, ${list(pull)}, which ${x.dir > 0 ? 'supports' : 'weighs on'} it.`}${quiet}`, quiet };
    return { a, b: `, with no clear reason in the data.${opp.length ? ` ${against(opp.slice(0, 2)).replace('the other way', 'against the week\u2019s move')}` : ''}${quiet}`, quiet };
  }
  const on = fresh.filter(f => f.side === x.dir && f.fit !== false), now = say(on).slice(0, 2), no = [...say(fresh.filter(f => f.side === -x.dir)), ...opp], out = now.length ? '' : missed(x);
  // only today's yields or a print out today is a reason by itself; a commodity or the mood in shares is part of one
  if (now.length) return { keys: on.filter(f => plainFact(f, x.ccy)).slice(0, 2).map(f => f.k), a, b: `${on.every(f => f.tariff) && !hourHit(x, 'metals') ? ', perhaps' : ''} ${no.length || !on.some(f => f.k === 'bonds' || f.k === 'data') ? 'partly ' : ''}because ${list(now)}.${pull.length ? ` Behind it: ${list(pull.slice(0, 2))}.` : ''}${no.length ? ` Against it: ${list(no.slice(0, 2))}.` : ''}` };
  const hd = (x.heads ?? (x.head ? [x.head] : [])).find(h => !SPAN.test(h.title) && headFits(h.title, x.dir) && givesCause(h.title) && NAMED[x.ccy]?.test(h.title));
  // a headline is what somebody wrote, not a cause we can confirm; one about people running to safety is checked against the two currencies they usually run to
  const shy = hd && !SAFE_CCY.has(x.ccy) && /flight to safety|risk[- ](?:off|aversion)|safe[- ]haven/i.test(hd.title) && (havenOff(x.havens) || havenOff(x.havenDay)), hv = havenOff(x.havens) ? x.havens : x.havenDay, blame = hd ? blamed(hd.title) : [], said = hd ? ` ${blame.length ? `One headline puts it down to ${list(blame)}.` : `One headline says: \u201C${hd.title}\u201D.`} ${shy ? `That can only be part of it: ${hv.every(v => v < 0.05) ? 'the yen and the Swiss franc' : hv[0] < hv[1] ? 'the yen' : 'the Swiss franc'}, where money usually goes when people are nervous, did not rise ${hv === x.havens ? 'at the same time' : 'today'}.` : 'Our figures cannot prove the cause.'}` : '';
  if (pull.length) return { hd, shy: shy ? hv : null, a, b: `${hd ? '.' : ', with no clear trigger.'}${said}${out} The bigger picture points the same way: ${list(pull)}.${no.length ? ` Against it: ${list(no.slice(0, 2))}.` : ''}` };
  return { hd, shy: shy ? hv : null, a, b: `${hd ? '.' : ', with no clear reason in the data.'}${said}${out}${no.length ? ` ${against(no.slice(0, 3))}` : ''}` };
}
/** The turn inside the day: a currency called strong that has been slipping for four hours (the strength board's own 4H column) says so. */
/** Links on the Chain page whose two ends are both up or down today, but which today's currency sentence rules out as the reason: its line says so too, so the two pages agree. */
export function ruledOutLinks(i) {
  if (!i?.today) return []; const W = c => { const t = i.today[c]; return fin(t) ? why(c, { ...i, today: t, week: i.week?.[c], now: i.now }) : null; };
  const out = (c, k) => { const w = W(c); return !!w && ruledOut(w).some(f => f.k === k); };
  // a gap to US yields also moves when only US yields do, so it counts for that currency only when its own yields are a reason in its sentence
  const noGap = c => { const w = W(c); return !!w && !displayFacts(w).some(f => f.k === 'bonds' && f.side === w.dir && f.fit !== false); };
  return [...(out('USD', 'bonds') ? ['us2y-dxy', 'real-dxy'] : []), ...(noGap('EUR') ? ['bundgap-eurusd'] : []), ...(noGap('GBP') ? ['giltgap-gbpusd'] : []), ...(noGap('JPY') ? ['jgbgap-usdjpy'] : []), ...(out('CAD', 'oil') ? ['oil-usdcad'] : []), ...(out('AUD', 'metals') ? ['copper-audusd'] : [])];
}
/** A US tariff announced on its country: said beside the move with its usual effect, never as the proven reason. */
const tariffNote = x => (x?.tariff ? ` The US has also announced ${x.tariff.up ? 'higher' : 'lower'} tariffs on its goods, which usually ${x.tariff.up ? 'hurts' : 'helps'} it; we cannot tell how much that weighed.` : '');
const usdNote = x => (x?.shape?.againstUsd && !flatToday(x) ? ` Against the US dollar it is ${x.dir > 0 ? 'down' : 'up'}, though.` : x?.shape?.levelUsd && !flatToday(x) ? ' Against the US dollar it is about level.' : '');
/** When the move came: most of it in the last hour or so, or a turn over the last four. Then the dollar, when the currency has gone the other way against it. */
export const turnOf = x => usdNote(x) + (hourSay(x) || (x?.shape?.late && !flatToday(x) ? ' Most of the move came in the last hour or so.' : turned(x))) + tariffNote(x);
/** When most of a clear move came, from the currency's own path: only when it came in the later part of the day, against most of the others. */
export const afterSay = x => { const s = x?.shape; return s?.broad && s.since - s.s[0][0] >= 6 * 36e5 && s.end - s.since < 9 * 36e5 ? ` Most of the ${x.dir > 0 ? 'rise' : 'fall'} came after ${hm(s.since)} London.` : ''; };
/** The hour that made the day, and what else jumped in it. Said for every clear move, with a plain "nothing stood out" when that is the answer. */
const hourHit = (x, k) => !!x?.hour?.by?.some(b => b.k === k);
const DROVE = { metals: 'copper', oil: 'oil', shares: 'US shares' };
export const hourSay = x => {
  const h = x?.hour; if (!h || flatToday(x)) return ''; const span = `${hm(h.from)} to ${hm(h.to)} London`, v = b => `${Math.abs(b.move).toFixed(1)}%`;
  if (h.print) return ` Its biggest hour was ${span}, when ${plainName(h.print)} came out ${x.dir > 0 ? 'better' : 'worse'} than forecast.`;
  const b = h.by?.[0]; if (b) return ` Its biggest hour was ${span}, the same hour ${b.k === 'bonds' ? `its yields ${b.move > 0 ? 'jumped' : 'dropped'}` : `${DROVE[b.k]} ${b.move > 0 ? 'jumped' : 'dropped'} ${v(b)}`}.`;
  if (h.head && h.headKind === 'world') return ` Its biggest hour was ${span}. A headline from the same hour: \u201C${h.head}\u201D (${h.headSrc ? `${h.headSrc}, ` : ''}${hm(h.headMs)}). The timing matches, which is not proof it was the cause.`;
  return ` Its biggest hour was ${span}. ${h.head ? `The one headline about it then: \u201C${h.head}\u201D.` : 'Nothing we follow stood out in that hour.'}`;
};
/** How sure the reason is, in one word (owner, 1 Jan 2027: known, likely, or no clear reason). known = its own figure came out and it moved at once; likely = something it follows moved with it;
 *  none = we cannot say, which is said. '' for a currency that has not moved today. */
export const reasonLabel = x => (!x?.dir || flatToday(x) ? '' : x.hour?.print ? 'known' : x.hour?.by?.length || plainParts(x)?.keys?.length ? 'likely' : 'none');
const SURE = { known: ['Known', 'A scheduled figure for it came out and it moved at once, the way that figure usually pushes it.'], likely: ['Likely', 'Something it usually follows moved with it, in time. That is evidence, not proof.'], none: ['Not clear', 'Nothing we follow moved with it in time. Any headline shown is what somebody wrote, not something we can confirm.'] };
export const sureHtml = x => { const s = SURE[reasonLabel(x)]; return s ? ` <span class="sure ${reasonLabel(x)}" title="${esc(s[1])}">Reason: ${s[0].toLowerCase()}</span>` : ''; };
const turned = x => (!x?.dir || !fin(x.h4) || Math.abs(x.h4) < 0.95 || flatToday(x) || /^Flat today/.test(x.move) ? '' : Math.sign(x.h4) === x.dir ? (Math.abs(x.h4) >= 1.95 ? ` It has ${x.dir > 0 ? 'risen' : 'fallen'} hard over the last four hours.` : afterSay(x)) : ` It has ${Math.abs(x.h4) >= 1.95 ? (x.dir > 0 ? 'dropped back sharply' : 'bounced strongly') : x.dir > 0 ? 'slipped' : 'recovered some ground'} over the last four hours.`);
/** The reason in the order it is read, for the page and for every writer: what happened and why, the hour it moved, then the slower background. */
const inOrder = (x, p) => { const k = p.b.search(/ (?:The bigger picture points|Behind it:|Against it:|(?:One|Two|Three) things? points? the other way)/); return { now: k < 0 ? p.b : p.b.slice(0, k), hour: turnOf(x), back: k < 0 ? '' : p.b.slice(k) }; };
export const restOf = (x, p = plainParts(x)) => { const o = inOrder(x, p); return o.now + o.hour + o.back; };
export const plainWhy = x => { const p = plainParts(x); return p ? p.a + restOf(x, p) : ''; };
/** The same words as plainWhy, laid out to be read in order: the move and how sure the reason is, the reason, the hour it moved, then the slower background on its own quiet line. */
export const plainWhyHtml = x => {
  const p = plainParts(x); if (!p) return ''; const { now, hour, back } = inOrder(x, p);
  const s = sureHtml(x), end = s ? /^\.\s*/.exec(now) : null;
  return `<span class="fxm-x"><b>${esc(p.a)}</b>${end ? `.${s} ${esc(now.slice(end[0].length))}` : `${esc(now)}${s}`}${esc(hour)}${back ? `<span class="fxm-bg">${esc(back.trim())}</span>` : ''}</span>`;
};
/** Why a month's change in yields listed in the details is not used in the sentence. */
export const unsureNote = x => (x?.unsureRates ? ' <span class="muted">The month\u2019s change against US yields depends on which day the month is counted from, so it is not used as a reason.</span>' : '');
export const moreHtml = x => (!x ? '' : `<details class="tdy-n tdy-c" data-keep="ccy-${esc(x.ccy)}"><summary>The details</summary>${howItWorks(x) ? `<span class="fxm-x"><b>How it works.</b> ${esc(howItWorks(x))}</span>` : ''}${whyHtml({ ...x, fit: '' })}${unsureNote(x)}${(h => (h ? `<span class="fxm-x muted">The headline: \u201C${esc(h.title)}\u201D</span>` : ''))(plainParts(x)?.hd)}</details>`);

/** THE PAIR PAGE: which forces favour which currency today, whether they work together or against each other, and who is winning. s = pairStory()'s answer for a currency pair. */
/** The forces themselves, and which currency each favours: read by the sentence (pairFit) and by the picture (tugPicture.js), so the two cannot disagree. */
export function pairForces(s) {
  if (!s?.fx) return null; const KN = { rates: 'the past month\u2019s move in interest rates', data: 'the latest data', mood: 'the market mood', oil: 'the oil price', oilimp: 'the oil price', metals: 'the copper price', bonds: "today's yields" }, by = new Map(), off = (l, k) => l.dir && !flatToday(l) && l.facts && ruledOut(l).some(f => f.k === k), sh0 = s.legs.map(sharesFact), sh = s.legs.map((l, n) => (off(l, 'shares') ? null : sh0[n])), oi = s.legs.map(l => (off(l, 'oilimp') ? null : oilFact(l))), any = sh0.some(Boolean);
  // US yields alone are a reason only when the dollar has moved: a flat dollar's own card says they are not showing, and this line says the same (31 Dec 2026)
  const usd = s.legs.find(l => l.ccy === 'USD'), idle = v => v.k === 'bonds' && v.alone && usd && (!usd.dir || flatToday(usd)), quiet = s.votes.find(v => v.side && idle(v)), note = quiet ? ` US yields are ${quiet.side * (s.base === 'USD' ? 1 : -1) > 0 ? 'up' : 'down'} today, but the dollar has not followed, so they are not the reason.` : '';
  for (const v of s.votes) if (v.side && !idle(v) && !(v.k === 'rates' && (s.rate?.small || (s.rate?.jump && s.votes.some(b => b.k === 'bonds' && b.side === v.side)))) && !(v.k === 'rates' && s.legs.some(l => l.unsureRates)) && !(any && v.k === 'mood') && !(/^(oil|metals|bonds)$/.test(v.k) && s.legs.some(l => off(l, v.k)))) by.set(KN[v.k] ?? v.k, (by.get(KN[v.k] ?? v.k) ?? 0) + v.side);
  const on = (oi[0]?.side ?? 0) - (oi[1]?.side ?? 0); if (on) by.set(KN.oilimp, (by.get(KN.oilimp) ?? 0) + on);
  const n = (sh[0]?.side ?? 0) - (sh[1]?.side ?? 0); if (n) by.set(s.legs[0].sp > 0 ? 'rising shares' : 'falling shares', n);
  // what a currency's own card gives as today's reason is always one of the forces here, so this line can never deny it (oneReason.test.mjs, 31 Dec 2026)
  s.legs.forEach((l, n) => { if (l.facts && l.dir && !flatToday(l)) for (const f of displayFacts(l)) if (isFresh(f) && f.fit !== false && f.side === l.dir && !by.get(KN[f.k])) by.set(KN[f.k] ?? (l.sp > 0 ? 'rising shares' : 'falling shares'), f.side * (n ? -1 : 1)); });
  // a currency's own yields can fall while the other country's fall further: its card and the gap between the two then say different things, so the line says both
  let both = ''; s.legs.forEach((l, n) => { const own = l.facts && l.dir && !flatToday(l) && displayFacts(l).find(f => f.k === 'bonds' && f.fit !== false && f.side === l.dir), side = n ? -1 : 1; if (!own || Math.sign(by.get(KN.bonds) ?? 0) !== -own.side * side) return;
    const o = s.legs[1 - n], w = own.side > 0 ? ['up', 'helps'] : ['down', 'hurts']; by.delete(KN.bonds); both = ` Yields pull both ways today: ${l.ccy === 'USD' ? 'US' : ADJ[l.ccy]} ones are ${w[0]}, which ${w[1]} ${the(l.ccy)}, but ${o.ccy === 'USD' ? 'US' : ADJ[o.ccy]} ones are ${w[0]} more, which ${w[1]} ${the(o.ccy)}.`; });
  const f = d => [...by].filter(([, x]) => Math.sign(x) === d).map(([k]) => k); return { up: f(1), dn: f(-1), both, note, KN };
}
export function pairFit(s) {
  const F = pairForces(s); if (!F) return ''; const { up, dn, both, note, KN } = F, B = the(s.base), Q = the(s.quote), v = xs => (xs.length === 1 && !/^(interest rates|the latest data|rising shares|falling shares|today's yields)$/.test(xs[0]) ? 'favours' : 'favour'), m = s.dir ?? 0, win = m > 0 ? B : Q;
  if (up.length && dn.length) return `Against each other: ${list(up)} ${v(up)} ${B}, but ${list(dn)} ${v(dn)} ${Q}.${m ? ` Today ${win} side is winning.` : ' Today neither side is winning: the pair has barely moved.'}${both}${note}`;
  const a = up.length ? up : dn, d = up.length ? 1 : -1, W = d > 0 ? B : Q; if (!a.length && both) return `${both.trim()}${m ? ` So far ${win} is winning.` : ' The pair has barely moved.'}${note}`; if (!a.length) return `Nothing on this page clearly favours either currency${m ? ', so the move has no clear reason in the data' : ''}.${both}${note}`;
  return `${a.length > 1 ? `Working together: ${list(a)} ${v(a)}` : `${cap(a[0])} ${v(a)}`} ${W}${!m ? ', but the pair has barely moved today' : m === d ? ', and the pair is moving that way' : `, yet the pair is going the other way. Something else is in charge today`}.${m === d && a.every(x => x === KN.rates || x === KN.data) && !s.votes.some(v => v.today && v.side === d) ? ' That is background and not today’s trigger.' : ''}${both}${note}`;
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
    const W = { dollar: ['a softer dollar', 'a stronger dollar'], mood: ['the mood in markets over recent weeks', 'the mood in markets over recent weeks'], rates: ['the move in yields', 'the move in yields'], oil: ['the oil price', 'the oil price'], metals: ['the copper price', 'the copper price'], data: ['the latest data', 'the latest data'] };
    const g = s => [...by].filter(([, n]) => Math.sign(n) === s).map(([k]) => W[k]?.[s > 0 ? 0 : 1] ?? k), u = g(1), d = g(-1), t = [u.length ? `${list(u)} ${u.length > 1 ? 'help' : 'helps'} it` : '', d.length ? `${list(d)} ${d.length > 1 ? 'weigh' : 'weighs'} on it` : ''].filter(Boolean); if (r.lean === 'down') t.reverse();
    return t.length ? `${cap(t.join(', but '))}.` : 'Nothing points clearly either way.';
  }
  const KN = { rates: pair ? 'interest rates' : 'yields', data: 'the last data release on each side', mood: pair ? 'the market mood' : 'risk mood', oil: 'the oil price', metals: 'the copper price', dollar: 'the dollar' };
  const ks = s => [...by].filter(([, n]) => Math.sign(n) === s).map(([k]) => KN[k] ?? k), one = xs => xs.length === 1 && !/^(interest rates|yields|the latest data)$/.test(xs[0]);
  const side = s => { const xs = ks(s); return xs.length ? `${list(xs)} ${pair ? `${one(xs) ? 'favours' : 'favour'} ${the(s > 0 ? r.id.slice(0, 3) : r.id.slice(3))}` : `${one(xs) ? 'points' : 'point'} ${s > 0 ? 'up' : 'down'}`}` : ''; };
  const a = r.lean === 'down' ? -1 : 1, bits = [side(a), side(-a)].filter(Boolean); return bits.length ? `${cap(bits.join(', but '))}.` : 'Nothing points clearly either way.';
}

/** How today's forces work together or against each other, and why: at most two short lessons, each only when both of its sides have clearly moved. */
export function howItFits(v, i = {}) { return fitRows(v, i).map((r, n, a) => `${n && a[n - 1].k === r.k && r.k === 'Working together' ? 'Also together' : r.k}: ${r.t}`).join(' '); }
/** The same as rows, so Today can head each one: [{ k: 'Working together' | 'Against each other', t }]. */
export function fitRows(v, i = {}) {
  if (!v?.ok) return []; const sc = c => v.ccys.find(x => x.ccy === c)?.score, d = x => (fin(x) && Math.abs(x) >= 0.45 ? Math.sign(x) : 0), m = i.live?.markets ?? {}, sp = m.SPX500?.chgPct, out = [];
  const j = d(sc('JPY')), a = d(sc('AUD')), sh = fin(sp) && Math.abs(sp) >= 0.5 ? Math.sign(sp) : 0, T = t => out.push({ k: 'Working together', t }), A = t => out.push({ k: 'Against each other', t });
  const ob = m.BRENT?.chgPct, oj = fin(ob) && Math.abs(ob) >= 1 && -Math.sign(ob) === j && (!i.today || why('JPY', { ...i, today: i.today.JPY, week: i.week?.JPY }).fitOf.oilimp !== false);
  if (sh && j && a && j === -a && j === -sh) T(sh < 0 ? 'shares are down, the yen is up and the Australian dollar is down. That is what nervous days usually look like, as money moves to what feels safer.' : 'shares are up, the Australian dollar is up and the yen is down. That is what confident days usually look like, as money moves to what pays more.');
  else if (sh && j && j === sh) A(`shares are ${sh > 0 ? 'up, yet the yen is up' : 'down, yet the yen is down'} too. The two usually move in opposite directions. ${oj ? `${ob > 0 ? 'Dearer' : 'Cheaper'} oil is the likelier pull on the yen: Japan buys its oil from abroad.` : 'Something else is driving the yen.'}`);
  const y = i.rr?.data?.ccys?.USD?.y2, y20 = y && !(y.ageBd > 4) && fin(y.chg?.d20?.bp) && Math.abs(y.chg.d20.bp) >= 5 ? Math.sign(y.chg.d20.bp) : 0, u = d(sc('USD')), g = m.GOLD?.chgPct, gd = fin(g) && Math.abs(g) >= 0.3 ? Math.sign(g) : 0;
  if (sh < 0 && d(sc('CHF')) < 0 && j <= 0) A(`shares are down${gd > 0 ? ' and gold is up' : ''}, which looks like a nervous day, yet the Swiss franc is down and the yen ${j < 0 ? 'is down too' : 'has hardly moved'}. Those two usually gain when people are nervous, so fear alone does not explain the currencies.`);
  else if (gd > 0 && g >= 0.5 && j < 0 && d(sc('CHF')) < 0) A('gold is up, as it often is when people are nervous, yet the yen and the Swiss franc, which usually gain then too, are down.');
  // one jump is one reason here too: a month that is only today's move is not a slow pull (1 Jan 2027)
  const bt0 = bondsToday(i.bonds, 'USD'), jp = y20 ? oneJumpOf(y.chg) : null, jump = y20 && (!!jp || (bt0?.side === y20 && bt0.tenor === 2 && Math.abs(y.chg.d20.bp - bt0.bp) < 10));
  // the jump may be an earlier day's: then it is named, and never called today's
  const old = jp && !bt0?.side && jp.date !== i.live?.date ? jumpDay(jp.date, i.now ?? Date.now()) : '';
  // on the page the Rates row under this one already sets today's yields beside the dollar: one pair of facts, said once
  if (jump && u && !i.once) (u === y20 ? T : A)(`${old ? `US two-year yields ${y20 > 0 ? 'jumped' : 'dropped'} on ${old} after a flat month, and the dollar is ${u > 0 ? 'up' : 'down'} today` : `US two-year yields are ${y20 > 0 ? 'up' : 'down'} sharply today and the dollar is ${u > 0 ? 'up' : 'down'}${u === y20 ? ' too' : ''}`}. ${y20 > 0 ? 'Higher yields pay more for holding it, so the two often rise together' : 'Lower yields pay less for holding it, so the two often fall together'}${u === y20 ? ', though that is not proof of the cause' : '; something else is in charge today'}.`);
  else if (!jump && y20 && u && !(i.once && u === y20 && bondsToday(i.bonds, 'USD')?.side === u)) (u === y20 ? T : A)(u === y20 ? `US yields have ${u > 0 ? 'risen this past month and the dollar is up today. Higher yields pay more for holding it, so they are a slow pull behind it' : 'fallen this past month and the dollar is down today. Lower yields pay less for holding it, so they are a slow pull behind it'}, not proof of today's cause.${gd === -u ? ` Gold is ${u > 0 ? 'down: it pays no interest, so it looks worse when yields rise' : 'up: it pays no interest, so it looks better when yields fall'}.` : ''}`
    : `US yields have ${y20 > 0 ? 'risen' : 'fallen'} this past month, yet the dollar is ${u > 0 ? 'up' : 'down'} today. Yields usually lead it, so something else is in charge today.`);
  return out;
}

/** Which big stock markets are shut or close early today, in a sentence; '' on an ordinary day. The site's own list of exchange days (js/marketCalendars.js), the one the Calendar prints. */
export function shutToday(now = Date.now()) {
  const day = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), d = day(now), xs = closuresBetween(d, d), clock = hm(now);
  // the next weekday's closures too: on New Year's Eve the page named only the next release, four days off (2026-12-31)
  let n = now + 864e5; while ([0, 6].includes(new Date(`${day(n)}T12:00:00Z`).getUTCDay())) n += 864e5;
  const nd = day(n), early = c => /^early/.test(c.kind), nm = c => `the ${String(c.market).replace(/^the /i, '')}`, at = c => /\(([^)]+)\)/.exec(c.kind)?.[1] ?? '', done = c => { const m = /^(\d{2}:\d{2}) London$/.exec(at(c)); return !!m && clock >= m[1]; };
  const t = xs.map(c => (early(c) ? `${nm(c)} ${done(c) ? 'closed' : 'closes'} early${at(c) ? ` (${at(c)})` : ''}` : `${nm(c)} is shut`)), off = [...new Set(closuresBetween(nd, nd).filter(c => !early(c)).map(nm))];
  return [t.length ? `Not a normal day: ${list([...new Set(t)])}. With fewer people trading, small news can move prices further than usual.` : '', off.length ? `${nd === day(now + 864e5) ? 'Tomorrow' : dayL(n)} ${list(off)} ${off.length > 1 ? 'are' : 'is'} shut.` : ''].filter(Boolean).join(' ');
}

/** How big the moves are in plain per cent: "strong" is against a usual day, and on a quiet or holiday day a strong currency has still hardly moved. '' without prices. */
const MAJ = ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'AUDUSD', 'NZDUSD'];
export function sizeSay(live, full = false) {
  const xs = MAJ.map(k => [k, live?.markets?.[k]?.chgPct]).filter(([, v]) => fin(v)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); if (xs.length < 5) return '';
  const [k, v] = xs[0], p = `${k.slice(0, 3)}/${k.slice(3)}`, a = Math.abs(v).toFixed(1); return Math.abs(v) < 0.4 && full ? ` In per cent the moves are small, because currencies have been quiet lately: the biggest against the dollar is ${p}, ${v > 0 ? 'up' : 'down'} ${a}%.` : Math.abs(v) < 0.4 ? ` These are small moves: the biggest against the dollar is ${p}, ${v > 0 ? 'up' : 'down'} ${a}%.` : ` The biggest move against the dollar is ${p}, ${v > 0 ? 'up' : 'down'} ${a}%.`;
}
const MAYBE = { bonds: s => `${s > 0 ? 'higher' : 'lower'} yields`, shares: (s, f) => `${f.up ? 'rising' : 'falling'} shares`, oil: s => `${s > 0 ? 'dearer' : 'cheaper'} oil`, oilimp: s => `${s > 0 ? 'cheaper' : 'dearer'} oil`, metals: s => `${s > 0 ? 'dearer' : 'cheaper'} copper` };
/** "possibly helped by higher yields": the reason that went the same way over the same hours without moving in step, named and still not called proven. */
const maybeSay = x => { const f = ruledOut(x)[0], n = f && MAYBE[f.k]?.(f.side, f); return n ? `possibly ${x.dir > 0 ? 'helped' : 'hurt'} by ${n}` : 'with no proven reason'; };
/** The headline half of the short reason, naming what it blames: "with one headline blaming worry over Iran" (it said "with only a headline to explain it" and not which, 1 Jan 2027). */
const headShort = x => { const p = plainParts(x), h = p?.hd, sh = p?.shy ? ` (not the whole story: ${p.shy.every(v => v < 0.05) ? 'the yen and the Swiss franc' : p.shy[0] < p.shy[1] ? 'the yen' : 'the Swiss franc'} did not gain)` : '', b = h ? blamed(h.title) : []; return !h ? '' : b.length ? `with one headline putting it down to ${list(b)}${sh}` : 'with only a headline to explain it'; };
/** One currency in one line, for a list on another page. */
export const oneLine = w => {
  const p = plainParts(w), s = whyShort(w, true), t = w?.tariff ? ` ${w.tariff.up ? 'Higher' : 'Lower'} US tariffs on its goods usually ${w.tariff.up ? 'hurt' : 'help'} it${!w.dir && displayFacts(w).some(f => /^(oil|metals)$/.test(f.k) && f.side === (w.tariff.up ? 1 : -1)) ? '; we cannot tell how much that weighed' : ' too'}.` : ''; if (!p) return ''; if (s) return `${p.a}${/^(with|possibly|perhaps)/.test(s) ? ', ' : ' '}${s}.${t}`;
  // one that has hardly moved: the whole of what Today says about it, or its first sentence when it is flat today after a week of moving ("no clear reason" stood here while Today named the forces, 1 Jan 2027)
  const first = w.dir ? /^(?:[^.]|\.\d)*\./.exec(p.b)?.[0] ?? '.' : ''; return `${p.a}${w.dir ? `${first}${p.quiet ?? ''}` : p.b}${t}`;
};
/** The kinds of fact the sentence gives as today's reason, or as a possible one: what the picture on Currencies draws bright. [] when it gives none. */
export const reasonKeys = x => { const p = x?.dir && !flatToday(x) ? plainParts(x) : null; return !p ? [] : p.keys ?? (/that may be part of the reason/.test(p.b) ? ruledOut(x).slice(0, 1).map(f => f.k) : []); };
/** The reason in a few words, cut from the currency's own sentence so the two cannot differ: "partly because copper is up today", or "with no clear trigger". '' without a sentence. */
export function whyShort(x, full = false) { const b = x?.dir && !flatToday(x) ? plainParts(x)?.b ?? '' : ''; const m = /^,? ((?:perhaps )?(?:partly )?because (?:[^.(]|\.\d)*?)( \([^)]*\))?\./.exec(b); return m ? `${m[1].trim()}${full ? m[2] ?? '' : ''}`.replace(/ today(?=$| \()/, '') : headShort(x) || (/that may be part of the reason/.test(b) ? maybeSay(x) : '') ? [headShort(x), /that may be part of the reason/.test(b) ? maybeSay(x) : ''].filter(Boolean).join(', and ') : /^, with no clear/.test(b) ? 'with no clear trigger' : ''; }
/** What US yields did today and what it means for the dollar, one copy for Today and Rates: { yl, fx, sudden }, '' where there is nothing to say. us = the dollar's strength today. */
export function yieldsSay(i, us, now = Date.now()) {
  const bt = bondsToday(i.bonds, 'USD'), ud = fin(us) && Math.abs(us) >= 0.45 ? Math.sign(us) : 0, uw = ud && ud === bt?.side && i.today ? why('USD', { ...i, today: us, week: i.week?.USD, now }) : null, ub = uw ? displayFacts(uw).find(f => f.k === 'bonds') : null, ubOff = uw?.offOf?.bonds, yl = bt?.side ? `US ${bt.tenor === 10 ? 'ten' : 'two'}-year yields are ${bt.side > 0 ? 'up' : 'down'} about ${(Math.abs(bt.bp) / 100).toFixed(2)} points today${bt.official ? '' : ', by our live estimate'}. That makes borrowing ${bt.side > 0 ? 'dearer, which usually weighs on shares and lifts' : 'cheaper, which usually helps shares and weighs on'} the dollar${fin(us) ? ud === bt.side ? (ub?.fit === false ? `, and the dollar is ${ud > 0 ? 'up' : 'down'} too${ubOff === 'steps' ? '. They did not move closely together, so yields are a possible reason and not a proven one' : ', but the two moved at different hours, so yields do not explain it'}` : `, and the dollar is ${ud > 0 ? 'up' : 'down'}`) : ud ? `, yet the dollar is ${ud > 0 ? 'up' : 'down'}, so something else is in charge of it` : ', but the dollar is flat, so it is not showing yet' : ''}.` : '';
  // what else moved with them: the market's own pricing of the Fed (the figure Rates and Changed print), and the minutes when they are a day old. Set beside the move, never given as its proven cause
  const fd1 = i.cbx ? repriced(i.cbx, now).USD?.d1 : null, mins = (i.official?.items ?? []).some(x => /minutes of the federal open/i.test(x.title ?? '') && now - x.ms < 1.75 * 864e5), fx = bt?.side && fin(fd1) && Math.abs(fd1) >= 5 && Math.sign(fd1) === bt.side ? `Markets also expect ${fd1 > 0 ? 'higher' : 'lower'} US rates a year out than they did a day ago, by ${(Math.abs(fd1) / 100).toFixed(2)} points${mins ? '; the Fed\u2019s newest minutes came out in that time, which may be part of it' : ''}.` : '';
  const d20 = i.rr?.data?.ccys?.USD?.y2?.chg?.d20?.bp, sudden = bt?.side && bt.tenor === 2 && fin(d20) && Math.abs(bt.bp) >= 8 && Math.abs(d20 - bt.bp) < 10 ? 'Until then yields had hardly moved in a month.' : '';
  return { yl, fx, sudden };
}
/** The answer at the top of the page: [{ k, text }], each one or two sentences, a missing figure's line left out. v = fxMorningCore build(), i = storyData inputs. */
export function brief(v, i = {}) {
  const out = [], now = i.now ?? Date.now(), top = v?.ok ? v.pairs?.[0] : null, a = v?.ccys?.[0], z = v?.ccys?.at(-1);
  if (v?.ok && a && z) {
    // the strength board's own rule names a leader only when it is clear of the next currency (ccyStrengthRead.js endsOf, passed as i.ends), so this line and that board agree (2026-12-31)
    const say = c => (i.today && i.live ? whyShort(why(c.ccy, { ...i, today: i.today[c.ccy] ?? c.score, week: i.week?.[c.ccy], now }), true) : '');
    const whys = cs => { const t = cs.map(c => [the(c.ccy), say(c)]).filter(e => e[1]).map(([n, s]) => `${n} is ${cs.find(c => the(c.ccy) === n).score > 0 ? 'up' : 'down'}${/^(with|possibly|perhaps)/.test(s) ? ',' : ''} ${s}`); return t.length ? ` ${cap(t.join('; '))}.` : ''; };
    const b = v.ccys[1], y = v.ccys.at(-2), E2 = i.ends, two = (p, q, s) => (q && Math.sign(q.score) === s && Math.abs(q.score) >= 0.45 && q.ccy !== p.ccy ? `${the(p.ccy)} and ${the(q.ccy)}` : the(p.ccy)), hi = a.score >= 0.45, lo = z.score <= -0.45, clearHi = !E2 || E2.leader, clearLo = !E2 || E2.laggard;
    const level = (p, q, r) => !!r && Math.abs(p.score - q.score) < 0.3 && Math.abs(q.score - r.score) >= 0.8;
    const ends = !hi && !lo ? 'No currency stands out today.' : clearHi && clearLo ? (hi && lo && !say(a) && !say(z) ? `${cap(the(a.ccy))} is the strongest currency today and ${the(z.ccy)} the weakest.` : hi && lo ? `${cap(the(a.ccy))} is the strongest currency today${say(a) ? `, ${say(a)}` : ''}. ${cap(the(z.ccy))} is the weakest${say(z) ? `, ${say(z)}` : ''}.` : hi ? `${cap(the(a.ccy))} is the strongest currency today; none stands out as weak.` : `${cap(the(z.ccy))} is the weakest currency today; none stands out as strong.`)
      : `${cap([hi ? (clearHi ? `${the(a.ccy)} is the strongest currency today` : `${two(a, b, 1)} ${two(a, b, 1) === the(a.ccy) ? 'is' : 'are'} the firmest today, ${level(a, b, v.ccys[2]) ? 'about level and well ahead of the rest' : 'though not clearly ahead'}`) : '', lo ? (clearLo ? `${the(z.ccy)} is the weakest` : `${two(z, y, -1)} ${two(z, y, -1) === the(z.ccy) ? 'is' : 'are'} the softest, though not clearly behind`) : ''].filter(Boolean).join('; '))}.${whys([...(hi ? (clearHi ? [a] : two(a, b, 1) === the(a.ccy) ? [a] : [a, b]) : []), ...(lo ? (clearLo ? [z] : two(z, y, -1) === the(z.ccy) ? [z] : [z, y]) : [])])}`;
    const rng = !top ? '' : top.usedPct >= 100 ? ', and it has already had more than a normal day\'s range' : top.usedPct != null && top.usedPct <= 40 ? ', with only a small range so far' : '';
    out.push({ k: 'Currencies', text: `${ends}${top ? ` The clearest pair is ${top.base}/${top.quote}: ${top.dir} today${rng}.` : ' No pair stands out.'}${(z => (top && z.includes(`${top.base}/${top.quote}`) && !/small/.test(z) ? '' : z))(sizeSay(i.live, top?.usedPct >= 100))}` });
  }
  // the News tab's own two or three stories in their short form (2026-12-31: a pasted headline said nothing about copper up 11% or why oil was up); a headline only when it has none
  const st = (i.story ?? []).filter(r => r.short); if (st.length) out.push({ k: 'The story', text: st.slice(0, 3).map(r => r.short).join(' ') });
  const h = st.length ? null : pickHeadlines(i.news, { now, max: 1 })[0]; if (h) out.push({ k: 'The story', text: `\u201C${h.title}\u201D`, link: h.link });
  const m = i.live?.markets ?? {}, sp = m.SPX500?.chgPct, mo = i.drivers?.data?.moves?.SPX500?.d20?.all ?? i.risk?.data?.components?.spxTrend?.ret20Pct, w = x => (Math.abs(x) < 0.1 ? 'flat' : `${x > 0 ? 'up' : 'down'} ${Math.abs(x).toFixed(1)}%`);
  if (fin(sp)) { const told = st.slice(0, 3).map(r => r.short).join(' '), o = [['GOLD', 'gold'], ['BRENT', 'oil']].filter(([k, n]) => fin(m[k]?.chgPct) && !new RegExp(`\\b${n} (?:is|was) (?:up|down)`, 'i').test(told)).map(([k, n]) => `${n} is ${w(m[k].chgPct)}`); const y = sharesSay(i.news, m, now, bondsToday(i.bonds, 'USD')); out.push({ k: 'Markets', text: `US shares are ${w(sp)} today${y.why ? y.why : fin(mo) && Math.abs(mo) >= 1 && Math.abs(sp) >= 0.1 && Math.sign(mo) !== Math.sign(sp) ? `, against a month that has been ${mo > 0 ? 'good' : 'poor'} for them` : ''}.${o.length ? ` ${cap(list(o))}.` : ''}` }); }
  const FR = fitRows(v, { ...i, once: true }); for (const k of ['Working together', 'Against each other']) { const t = FR.filter(r => r.k === k).map(r => cap(r.t)).join(' '); if (t) out.push({ k, text: t }); }
  if (i.together) out.push({ k: 'Usual links', text: i.together });
  const s = i.rates?.summary, nx = (i.priced?.rows ?? []).filter(r => BANK[r.ccy] && fin(r.market?.next?.prob) && Math.abs(r.market.next.prob) >= EXPECT && Date.parse(r.market.next.date) > now - 864e5).sort((p, q) => Date.parse(p.market.next.date) - Date.parse(q.market.next.date))[0];
  const dir = fin(s?.hiking) && fin(s?.cutting) ? (s.hiking > s.cutting * 1.5 ? 'More central banks are raising rates than cutting.' : s.cutting > s.hiking * 1.5 ? 'More central banks are cutting rates than raising.' : 'Central banks are split between raising and cutting.') : '', ex = nx ? `Markets expect ${BANK[nx.ccy]} to ${nx.market.next.prob > 0 ? 'raise' : 'cut'} on ${dm(nx.market.next.date)}.` : '';
  const { yl, fx, sudden } = yieldsSay(i, v?.ccys?.find(c => c.ccy === 'USD')?.score, now);
  if (yl || dir || ex) out.push({ k: 'Rates', text: (yl ? [yl, sudden, ex] : [dir, ex]).filter(Boolean).join(' ') }); if (yl && (fx || dir)) out.push({ k: 'More on rates', text: [fx, dir].filter(Boolean).join(' ') });
  const LB = { funding: 'overnight dollar borrowing', credit: 'company credit', basis: 'borrowing dollars abroad', em: 'emerging markets', liquidity: 'Fed liquidity', tp: 'long-dated US debt' }, red = (i.stress?.tiles ?? []).filter(t => t.level === 'stress').map(t => LB[t.id] ?? String(t.label).toLowerCase());
  if (red.length) {
    const T = i.stress.tiles, amb = T.filter(t => t.level === 'watch').map(t => (t.id === 'cycle' ? 'the world rate cycle' : LB[t.id] ?? String(t.label).toLowerCase())), calm = T.find(t => t.id === 'risk')?.level === 'ok', only = red.length === 1 && T.find(t => t.id === 'funding')?.level === 'stress', ye = /-(12-2[0-9]|12-3[01]|03-(2[5-9]|3[01])|06-(2[5-9]|30)|09-(2[5-9]|30))$/.test(new Date(now).toISOString().slice(0, 10));
    out.push({ k: 'Watch', text: `${only ? `Banks are paying more than usual to borrow dollars overnight${ye ? ', which is common as a quarter or year ends' : ''}.` : `There is strain in ${list(red)}.`}${calm && amb.length ? ` ${amb.length === 1 ? 'One other warning light is' : `${['', '', 'Two', 'Three', 'Four', 'Five'][amb.length] ?? amb.length} other warning lights are`} amber: ${list(amb)}. The rest are green.` : calm ? ' It has not spread: the other warning lights are green.' : ''}` });
  }
  if (i.shut && !lastDay(i.live, now)) out.push({ k: 'Trading', text: i.shut });
  const d = (i.cal ?? []).filter(r => fin(r.ms) && r.ms > now && r.kind !== 'holiday' && r.tier === 1).sort((p, q) => p.ms - q.ms)[0];
  if (i.far) out.push({ k: 'How far', text: i.far });   // the next session's usual size, from the site's forecast lines (js/terminal/howFar.js)
  if (d) { const td = dayL(d.ms) === dayL(now), nm = plainName(d); out.push({ k: 'Next', text: td ? `The next big release is today at ${hm(d.ms)}: ${nm}.` : `No big release until ${dayL(d.ms)}: ${nm}${d.certainty === 'expected' ? ' (date expected, not confirmed)' : ''}.` }); }
  return out;
}
/** The currencies row, one thing a line: who leads, then each one's reason, then the clearest pair (it was one sentence of four, 1 Jan 2027). Same words, same order. */
const ccyLines = s => String(s).split(/; (?=the )|(?<=\.) (?=The )/).map(x => `<span class="tdy-l">${esc(cap(x.replace(/\.$/, '')))}.</span>`).join('');
export function briefHtml(rows, more = '') {
  if (!rows?.length) return more;
  const t = h => (h.link && /^https?:/.test(h.link) ? `<a href="${esc(h.link)}" target="_blank" rel="noopener">${esc(h.text)}</a>` : esc(h.text));
  const isBack = r => r.k === 'Usual links' || r.k === 'More on rates', back = rows.filter(isBack), row = r => `<div class="wst-r tdy-r"><span class="wst-k">${esc(r.k)}</span><span class="wst-t">${t(r)}</span></div>`; rows = rows.filter(r => !isBack(r));
  return `<div class="card fxm wst tdy"><div class="fxm-h"><span class="lbl">Today in short</span></div>${rows.map(r => `<div class="wst-r tdy-r"><span class="wst-k">${esc(r.k)}</span><span class="wst-t">${r.k === 'Currencies' ? ccyLines(r.text) : t(r)}</span></div>`).join('')}${back.length ? `<details class="tdy-n" data-keep="links"><summary>More on rates, and how the markets usually move together</summary>${back.map(row).join('')}</details>` : ''}${more ? `<details class="tdy-n" data-keep="world"><summary>The world in detail: figures, dates and headlines</summary>${more}</details>` : ''}</div>`;
}
export const CSS = `
.fxm-bg{display:block;margin-top:5px;color:var(--tx2);font-size:.93em}
.sure{display:inline-block;margin-left:6px;padding:1px 8px;border:1px solid var(--line2);border-radius:999px;font:600 11px/1.5 var(--mono);color:var(--tx2);white-space:nowrap;vertical-align:1px}.sure.known{border-color:var(--up);color:var(--up)}.sure.likely{border-color:var(--pur2);color:var(--pur2)}.sure.none{border-style:dashed}
.tdy-l { display: block; } .tdy-l + .tdy-l { margin-top: 5px; }
.tdy-r { grid-template-columns: 116px minmax(0, 1fr); font-size: 16px; } .tdy-r .wst-k { padding-top: 7px; }
.tdy-n { margin-top: 10px; } .tdy-n > summary { width: fit-content; cursor: pointer; font: 400 12.5px/1.5 var(--sans); letter-spacing: 0; text-transform: none; color: var(--pur2); } .tdy-n > summary:hover { color: var(--tx); } .tdy-n > summary:focus-visible { outline: 2px solid var(--pur2); outline-offset: 2px; }
.tdy-n .fxm-foot b { color: var(--tx); } .tdy-n > .card { margin: 10px 0 0; }
.fxm-said .fxm-cw { flex-direction: column; border: 1px solid var(--line); border-radius: 10px; background: var(--bg2); } .fxm-said .fxm-cw.up { border-color: rgba(var(--uprgb), .55); } .fxm-said .fxm-cw.dn { border-color: rgba(var(--dnrgb), .55); }
.fxm-said .fxm-cw > .fxm-ccy { border: 0; background: none; } .fxm-said .fxm-cw > .fxm-ccy[aria-pressed="true"] { background: var(--purbg); }
.fxm-said .fxm-ccy .fxm-x { font-size: 14.5px; padding-right: 100px; } .fxm-said .fxm-ccy .fxm-x b { font-size: 14.5px; }
.tdy-c { margin: 0 12px 10px 142px; } .tdy-c .fxm-x { display: block; margin-top: 6px; padding: 0; font: 400 13px/1.55 var(--sans); color: var(--tx2); } .tdy-c .fxm-tx { display: inline; } .tdy-c .fxm-fit { color: var(--gold); }
@media (max-width: 700px) { .fxm-said .fxm-w, .fxm-said .fxm-d, .fxm-said .fxm-cw:not(.up):not(.dn) .fxm-a { display: none; } .tdy-r { grid-template-columns: minmax(0, 1fr); } .tdy-c { margin-left: 12px; } .fxm-said .fxm-ccy .fxm-x { padding-right: 0; } }
`;
