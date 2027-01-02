// js/terminal/worldStoryCore.js: THE WORLD STORY and WHY EACH CURRENCY IS WHERE IT IS, in sentences, for the top of Today.
// Owner, 2026-12-30: the terminal is "a macro dash which explains the markets. Currency and global happenings", "the dash to see the global, country and market data to make
// choices on what is happening and how to use it. The trade systems come later." Today said the euro was soft and never why: the reasons sat on four other tabs as numbers.
//
// HOW IT WRITES. By rule, no model: every figure is one another panel already prints, read from the same route, with its date. A sentence whose figure is missing is left out.
// WHAT IT DOES NOT DO. It does not say one thing caused another. For each currency it sets the facts beside the move and says which ones point the same way, which point the other
// way, and, when none does, that nothing on the site explains the move. No call, no forecast.
// Pure: no DOM, no fetch. Tested in worldStoryCore.test.mjs.
import { ccyPath, shapeOf, fits, whyNot, at as atTime } from '../core/reasonFit.js';
import { hourReason } from '../core/hourReason.js';
import { leadCcy } from './movedWhyCore.js';
import { lastSurprise, nextRelease, CCYS8 } from '../core/ccyLine.js';
import { laterVersion } from '../core/surpriseShown.js';
import { repriced } from './ratesRepricedCore.js';
import { causeScore } from '../officialNews.js';
import { sessionNow } from './shutDay.js';
import { oneJumpOf, jumpSay, jumpDay } from '../core/oneJump.js';
import { STRONG, FIRM } from './fxMorningCore.js';   // one rule for strong, firm, flat, soft and weak

const fin = v => typeof v === 'number' && Number.isFinite(v);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5, MOVE = FIRM, GAP_BP = 3, MONTH_BP = 5;
const dm = d => { const t = Date.parse(`${String(d ?? '').slice(0, 10)}T12:00:00Z`); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''; };
const ldn = (ms, o) => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', ...o });
const hm = ms => ldn(ms, { hour: '2-digit', minute: '2-digit' }), dayL = ms => ldn(ms, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
const pts = bp => `${(Math.abs(bp) / 100).toFixed(2)} points`;
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${xs.slice(0, -1).some(x => /,/.test(x)) ? ',' : ''} and ${xs.at(-1)}`);
export const pc = p => { const n = Math.round(Math.abs(p) * 100); return n >= 100 ? 'a near-certain chance' : `${n === 8 || n === 11 || n === 18 || (n >= 80 && n < 90) ? 'an' : 'a'} ${n}% chance`; };
const cap = s => { const t = String(s ?? ''); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
export const NAME = { USD: 'Dollar', EUR: 'Euro', GBP: 'Pound', JPY: 'Yen', CHF: 'Swiss franc', CAD: 'Canadian dollar', AUD: 'Australian dollar', NZD: 'New Zealand dollar', NOK: 'Norwegian krone', SEK: 'Swedish krona' };
export const BANK = { USD: 'the Fed', EUR: 'the ECB', GBP: 'the Bank of England', JPY: 'the Bank of Japan', CHF: 'the Swiss National Bank', CAD: 'the Bank of Canada', AUD: 'the Reserve Bank of Australia', NZD: 'the Reserve Bank of New Zealand' };
const tierOf = h => h?.read?.tier ?? h?.tier ?? 9;
export const cleanTitle = t => String(t ?? '').replace(/\s+[-–|]\s+(Reuters|Bloomberg|FXStreet|CNBC|Yahoo[^-]*)$/i, '').trim();
export const srcOf = h => cap(String((Array.isArray(h.sources) && h.sources.length ? h.sources[0] : h.source) ?? '').split('/').at(-1));

/** The day's headlines worth quoting: tier 1 first, then the newest, never two led by the same subject, at most `max`. A headline is quoted, never paraphrased. */
export function pickHeadlines(items, { now = Date.now(), max = 3, hours = 24 } = {}) {
  const xs = (items ?? []).filter(h => h?.title && fin(h.ms) && now - h.ms < hours * 36e5 && h.ms <= now + 6e4 && tierOf(h) <= 2).sort((a, b) => (tierOf(a) === 1 ? 0 : 1) - (tierOf(b) === 1 ? 0 : 1) || Math.sign(causeScore(b.title)) - Math.sign(causeScore(a.title)) || b.ms - a.ms);
  // two headlines sharing two or more of their longer words are the same story told twice ("traders await Fed Minutes")
  const words = t => new Set(String(t).toLowerCase().match(/[a-z]{4,}/g) ?? []), told = [];
  const seen = new Set(), out = [];
  for (const h of xs) { const ws = words(h.title); if (told.some(o => [...ws].filter(x => o.has(x)).length >= 2)) continue; const k = leadCcy(h.title) ?? Object.keys(h.read?.impact ?? {})[0] ?? h.title.split(/\s+/).slice(0, 2).join(' '); if (seen.has(k)) continue; seen.add(k); told.push(ws); out.push({ title: cleanTitle(h.title), src: srcOf(h), ms: h.ms, link: h.link ?? null }); if (out.length >= max) break; }
  return out;
}

/** The world in a few lines. Each: { k, text, go } (go = the tab that holds the evidence). */
/** The countries' main share indices, as the World monitor lists them (closes; owner, 2026-12-30: "should we include a few other countries' indices?"). */
export const COUNTRIES = [['SPX500', 'the US'], ['EU50', 'the euro zone'], ['UK100', 'the UK'], ['JP225', 'Japan'], ['HK33', 'Hong Kong'], ['AU200', 'Australia']];
export function world({ rates, priced, risk, stress, yields, live, monitor, news, official, cal, drivers, now = Date.now() } = {}) {
  const out = [], s = rates?.summary, P = (priced?.rows ?? []).filter(r => r.market?.next || r.market?.m12);
  if (fin(s?.hiking) && fin(s?.cutting)) {
    const n = s.banks ?? null, dir = s.hiking > s.cutting * 1.5 ? 'Interest rates are rising around the world' : s.cutting > s.hiking * 1.5 ? 'Interest rates are falling around the world' : 'Central banks are split';
    const nx = P.filter(r => fin(r.market.next?.prob) && Math.abs(r.market.next.prob) >= 0.5).sort((a, b) => Date.parse(a.market.next.date) - Date.parse(b.market.next.date))[0];
    const cuts = P.filter(r => r.market.m12?.bp <= -15), ups = P.filter(r => r.market.m12?.bp >= 15), odd = cuts.length && ups.length ? (cuts.length <= ups.length ? cuts : ups) : [];
    out.push({ k: 'Central banks', go: 'rates', text: `${dir}: ${n ? `of ${n} central banks, ` : ''}${s.hiking} are raising and ${s.cutting} cutting.${nx ? ` Markets see ${pc(nx.market.next.prob)} that ${BANK[nx.ccy]} ${nx.market.next.prob > 0 ? 'raises' : 'cuts'} on ${dm(nx.market.next.date)}.` : ''}${odd.length && odd.length <= 2 ? ` ${cap(list(odd.map(r => BANK[r.ccy])))} ${odd.length === 1 ? 'is' : 'are'} the exception, priced to ${odd === cuts ? 'cut' : 'raise'} over the next year.` : ''}` });
  }
  // the S&P's month is the 20 sessions every other panel counts; the risk state's own figure counts Sunday evenings as days, and on 31 Dec 2026 the two had opposite signs
  const c = risk?.data?.components, dirn = risk?.data?.direction, s20 = drivers?.ok ? drivers.data?.moves?.SPX500?.d20 : null, mv20 = risk?.data?.move;
  if (dirn) {
    const bits = [fin(c?.vixLevel?.level) ? `the VIX fear gauge is ${c.vixLevel.level} (${dm(c.vixLevel.asOf)})${c.vixLevel.pct1y <= 25 ? ', low for the past year' : c.vixLevel.pct1y >= 75 ? ', high for the past year' : ''}` : '', fin(s20?.all) ? `the S&P 500 is ${s20.all >= 0 ? 'up' : 'down'} ${Math.abs(s20.all).toFixed(1)}% over 20 sessions` : fin(c?.spxTrend?.ret20Pct) ? `the S&P 500 is ${c.spxTrend.ret20Pct >= 0 ? 'up' : 'down'} ${Math.abs(c.spxTrend.ret20Pct)}% in about three weeks` : '', fin(mv20?.level) ? `the bond fear gauge (MOVE) is ${Math.round(mv20.level)}${fin(mv20.pct1y) && mv20.pct1y >= 75 ? ', high for the past year' : fin(mv20.pct1y) && mv20.pct1y <= 25 ? ', low for the past year' : ''}${fin(mv20.chg5) && Math.abs(mv20.chg5) >= 8 ? ` and ${mv20.chg5 > 0 ? 'up' : 'down'} ${Math.abs(Math.round(mv20.chg5))} in five days` : ''}` : ''].filter(Boolean);
    const T = stress?.tiles ?? [], LB = { funding: 'overnight dollar borrowing', credit: 'company credit', basis: 'borrowing dollars abroad', em: 'emerging markets', liquidity: 'Fed liquidity', tp: 'long-dated US debt' }, lab = t => LB[t.id] ?? t.label.toLowerCase(), red = T.filter(t => t.level === 'stress').map(lab), amb = T.filter(t => t.level === 'watch' && t.id !== 'cycle').map(lab);
    out.push({ k: 'Mood', go: 'risk', text: `The mood in markets is ${dirn}${bits.length ? `: ${bits.join(', and ')}` : ''}.${red.length ? ` The strain underneath is in ${list(red)}${amb.length ? `, with ${list(amb.slice(0, 2))} on watch` : ''}.` : amb.length ? ` On watch underneath: ${list(amb.slice(0, 3))}.` : ''}` });
  }
  const us = (yields?.rows ?? []).find(r => r.ccy === 'USD'), m = live?.markets ?? {}, mv = [['GOLD', 'gold'], ['BRENT', 'Brent oil'], ['SPX500', 'the S&P 500']].filter(([k]) => fin(m[k]?.chgPct)).map(([k, n]) => `${n} ${m[k].chgPct > 0 ? 'up' : m[k].chgPct < 0 ? 'down' : 'flat'} ${Math.abs(m[k].chgPct).toFixed(1)}%`);
  if (fin(us?.y10)) out.push({ k: 'Markets', go: 'yields', text: `The US 10-year yield is ${us.y10.toFixed(2)}% (${dm(us.y10AsOf ?? us.asOf)})${fin(us.chg10y20d) && Math.abs(us.chg10y20d) >= 3 ? `, ${us.chg10y20d > 0 ? 'up' : 'down'} ${pts(us.chg10y20d)} in a month` : ', little changed in a month'}.${mv.length ? ` Today: ${list(mv)}.` : ''}` });
  const rowsM = new Map((monitor?.sections ?? []).flatMap(x => x.rows ?? []).map(r => [r.id, r])), st = COUNTRIES.map(([id, n]) => ({ n, r: rowsM.get(id) })).filter(x => x.r?.ok && !x.r.stale && fin(x.r.w1)).sort((a, b) => b.r.w1 - a.r.w1);
  if (st.length >= 3) {
    const wd = x => `${x.n} ${x.r.w1 >= 0 ? '+' : '\u2212'}${Math.abs(x.r.w1).toFixed(1)}%`, nUp = st.filter(x => x.r.w1 > 0).length, d = st.map(x => x.r.asOf).sort().at(-1);
    out.push({ k: 'Shares', go: 'world', text: `Over the past week share markets ${nUp === st.length ? 'rose everywhere on this list' : nUp === 0 ? 'fell everywhere on this list' : nUp > st.length / 2 ? 'mostly rose' : nUp < st.length / 2 ? 'mostly fell' : 'were split'}: ${list(st.map(wd))} (closes to ${dm(d)}).` });
  }
  const H = pickHeadlines(news, { now });
  if (H.length) out.push({ k: 'Headlines', go: 'news', heads: H, text: H.map(h => `\u201C${h.title}\u201D (${h.src ? `${h.src}, ` : ''}${dayL(h.ms) === dayL(now) ? '' : `${dayL(h.ms)} `}${hm(h.ms)})`).join(' ') });
  // what the authorities said themselves (js/officialNews.js), one line a source, newest first: quoted, or the figure read from the release
  const off = [], seenSrc = new Set(); for (const x of official?.items ?? []) { if (seenSrc.has(x.src) || now - x.ms > 6 * DAY || off.length >= 3) continue; seenSrc.add(x.src); off.push({ title: x.say ?? x.title, src: x.who, ms: x.ms, link: x.link, day: true }); }
  if (off.length) out.push({ k: 'From the source', go: 'news', heads: off, text: off.map(h => `${h.src}: ${h.title} (${dayL(h.ms)})`).join('. ') });
  const due = (cal ?? []).filter(r => fin(r.ms) && r.ms > now && r.kind !== 'holiday' && r.tier === 1).sort((a, b) => a.ms - b.ms)[0];
  if (due) out.push({ k: 'Next', go: 'cal', text: `${dayL(due.ms) === dayL(now) ? 'Today' : dayL(due.ms)} at ${hm(due.ms)} London: ${due.ccy} ${due.event}.${due.certainty === 'expected' ? ' The date is not confirmed.' : ''}` });
  return out;
}

/**
 * THE STAND-IN FOR AN OLD 2-YEAR YIELD (2026-12-30). The UK, Swiss and Australian 2-year yields the site can get for free run days to weeks late, so the page could not say anything
 * about rates there. The rate futures it already holds for those banks (/api/cb-expectations, the Rates tab's "what repriced") are a day old. This is the move in the rate each
 * country's futures expect about a year out, less the same move for the other country: { d5, d20, to } in bp, or null when either is missing or the pull is over four days old.
 * A different measure from a 2-year yield, and said so on screen.
 */
export function futuresGap(cbx, a, b, now = Date.now()) {
  const at = Date.parse(cbx?.asOf ?? ''); if (!Number.isFinite(at) || now - at > 4 * 864e5) return null;
  const R = repriced(cbx, now), x = R[a], y = R[b]; if (!x || !y || !fin(x.w4) || !fin(y.w4)) return null;
  return { d20: x.w4 - y.w4, d5: fin(x.w1) && fin(y.w1) ? x.w1 - y.w1 : null, to: [x.on, y.on].filter(Boolean).sort()[0] ?? String(cbx.asOf).slice(0, 10) };   // the day of the older price, not of the pull
}
/**
 * TODAY'S move in yields, from the bond futures (/api/bond-futures `today`, js/bondFutures.js): one country's own (b null), or a less b. A pair of two-year futures where both exist
 * (Germany, the US), else the ten-years (UK). { bp, tenor, at, side } or null. Under 2bp counts for neither side.
 */
const FUT = { USD: { 2: 'ZT', 10: 'ZN' }, EUR: { 2: 'FGBS', 10: 'FGBL' }, GBP: { 10: 'R' } }, WHO = { USD: 'US', EUR: 'German', GBP: 'UK' };
export function bondsToday(bonds, a, b = null) {
  const m = bonds?.today, both = r => r && !(r.official && !fin(r.live)) /* a gap keeps both sides on futures: an official figure alone is not set against one */, t = [2, 10].find(x => m?.[FUT[a]?.[x]] && (!b || (both(m[FUT[a][x]]) && both(m[FUT[b]?.[x]])))); if (!t) return null;
  const x = m[FUT[a][t]], y = b ? m[FUT[b][t]] : null, bp = b ? (x.live ?? x.bp) - (y.live ?? y.bp) : x.bp; if (!fin(bp)) return null;
  return { bp, tenor: t, official: !b && !!x.official, at: Math.min(x.at, y?.at ?? x.at), side: Math.abs(bp) >= 2 ? Math.sign(bp) : 0, text: `${WHO[a]} ${t}-year yields ${Math.abs(bp) >= 2 ? `have ${bp > 0 ? 'risen' : 'fallen'} about ${pts(bp)}${b ? ` against ${WHO[b]} ones` : ''} today` : `have barely moved${b ? ` against ${WHO[b]} ones` : ''} today`} (${!b && x.official ? 'official figure' : `bond futures, ${hm(Math.min(x.at, y?.at ?? x.at))}`})` };
}
/**
 * Why one currency is where it is. inputs: today / week = strength scores, rr = core rates-read, priced = /api/priced-vs-desk, sz = core surprise-z, cot = core cot, news, cal.
 * out: { ccy, move, facts [{ k, text, side }], fit, text }. side: +1 the fact usually goes with a stronger currency, -1 a weaker one, 0 neither. fit says which facts point the way the
 * currency has moved: a side-by-side reading, not a proof.
 */
/** The month's change in the gap to US yields, set beside each country's own change. When they give different answers the month's figure turns on which day it starts from (27 Nov or 1 Dec 2026,
 *  with a jump in US yields between), so a page does not offer it as the reason. */
export function unsureMonth(R, US) {
  const g = R?.gap?.chg?.d20?.bp, a = R?.y2?.chg?.d20?.bp, u = US?.y2?.chg?.d20?.bp; if (![g, a, u].every(fin)) return false;
  const s = v => (Math.abs(v) >= MONTH_BP ? Math.sign(v) : 0); return s(g) !== s(a - u) && Math.abs(g - (a - u)) >= 8;
}
/** A headline that prints a price nowhere near the market ("New Zealand Dollar softens below 0.6500" with NZD/USD at 0.533, 31 Dec 2026) is not offered as the news behind a move. Only a number
 *  on the scale of the currency's own dollar rate is judged; one about another pair, or with no live price, is left alone. */
export function levelOff(title, ccy, live) {
  const M = live?.markets ?? {}, p = M[`${ccy}USD`]?.last ?? M[`USD${ccy}`]?.last, pair = /\b([A-Z]{3})\/([A-Z]{3})\b/.exec(String(title)); if (!fin(p) || (pair && !pair.slice(1).includes('USD'))) return false;
  return (String(title).match(/\b\d{1,3}\.\d{2,5}\b(?!\s?%)/g) ?? []).map(Number).some(n => n > p / 2 && n < p * 2 && Math.abs(n / p - 1) > 0.03);
}
/** A US tariff change announced from the White House in the last two days that names this currency's country: { up } (raised or added, or cut), or null. It was filed under USD only, so the
 *  Canadian dollar's own card never mentioned a tariff on Canadian cars (31 Dec 2026). A candidate said beside the move, never counted as its reason. */
const LAND = { EUR: /\b(European|EU|German|French|Italian)\b/, GBP: /\b(British|UK|United Kingdom)\b/, JPY: /\bJapan(ese)?\b/, CHF: /\b(Swiss|Switzerland)\b/, CAD: /\bCanad(a|ian)\b/, AUD: /\bAustralian?\b/, NZD: /\bNew Zealand\b/ };
export function tariffOn(official, ccy, now = Date.now()) {
  const x = (official?.items ?? []).find(h => h.src === 'White House' && now - h.ms < 1.75 * DAY && h.ms <= now + 36e5 && LAND[ccy]?.test(h.title) && /\btariffs?\b/i.test(h.title)); if (!x) return null;
  const up = /\b(increas\w*|rais\w*|impos\w*|higher|new)\b[^.]*\btariffs?\b/i.test(x.title), dn = /\b(reduc\w*|lower\w*|cut\w*|remov\w*|suspend\w*|paus\w*|exempt\w*)\b[^.]*\btariffs?\b/i.test(x.title); return up === dn ? null : { up, ms: x.ms, title: x.title };
}
/** The official US 2-year yield in place of the futures estimate once today's figure is out, so one number for the day's move stands on every page (31 Dec 2026: 0.12 here, 0.15 on Curve).
 *  Only the dollar's own line uses it: a gap between two countries keeps both sides on futures (`live`). */
export function withOfficial(bonds, rr, now = Date.now()) {
  const y = rr?.data?.ccys?.USD?.y2, d = y?.chg?.d1, zt = bonds?.today?.ZT; if (!y?.official || !fin(d?.bp) || d.toDate !== new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) || (zt && Math.sign(d.bp) !== Math.sign(zt.bp))) return bonds;
  // no future held for the day (IBKR refused US futures from 1 Jan 2027): the Treasury's own move still stands. It has no path through the day, so it is never said to have moved in time with anything
  if (!zt) return { ...(bonds ?? {}), today: { ...(bonds?.today ?? {}), ZT: { bp: d.bp, official: true } } };
  return { ...bonds, today: { ...bonds.today, ZT: { ...zt, bp: d.bp, live: zt.bp, official: true } } };
}
/** The headline to set beside the hour a currency moved, when nothing we follow stood out in it. Taken by time: from ten minutes before the hour to its end. Best first: one the server has
 *  already frozen for this currency and hour (`pin`); one led by the currency; one that names or touches it; then a world story led by no other currency. A note that reads the other way to
 *  the move is passed over. kind says which, so the page can say plainly that the same hour is not proof of cause (owner 2027-01-01). */
export function hourHead(hour, ccy, news, { live = null, dir = 0 } = {}) {
  if (!hour) return null; const inH = (news ?? []).filter(x => x?.title && fin(x.ms) && x.ms >= hour.from - 6e5 && x.ms <= hour.to && !levelOff(x.title, ccy, live));
  const kind = x => { const lead = leadCcy(x.title), c = causeScore(x.title), t = tierOf(x), imp = x.read?.impact?.[ccy]; if (fin(imp) && imp * dir < 0) return null;
    return lead === ccy && t <= 2 ? 0 : (lead === ccy || imp || x.touches?.includes(ccy)) && (t <= 2 || c > 0) ? 1 : !lead && (t <= 2 || c > 0) ? 2 : null; };
  const pin = inH.find(x => x.pin?.[ccy] === hour.from), h = pin ?? inH.map(x => [kind(x), x]).filter(r => r[0] != null).sort((a, b) => a[0] - b[0] || tierOf(a[1]) - tierOf(b[1]) || causeScore(b[1].title) - causeScore(a[1].title) || a[1].ms - b[1].ms)[0]?.[1];
  return h ? { title: cleanTitle(h.title), src: srcOf(h), ms: h.ms, id: h.id ?? null, kind: ['own', 'named', 'world'][kind(h) ?? 2], held: !!pin } : null;
}
export function why(ccy, { today, week, rr, priced, sz, cot, live, news, official, cal, cbx, risk, bonds, prints, h4, dollar, now = Date.now() } = {}) {
  const at = sessionNow(live, now);   // the day the prices are from: a move is set beside its own day's news. The sides and the counting windows keep the real clock (the frozen macro bias reads them)
  const word = v => (!fin(v) || Math.abs(v) < MOVE ? 'flat' : v >= STRONG ? 'strong' : v > 0 ? 'firm' : v <= -STRONG ? 'weak' : 'soft'), t = word(today), w = word(week), sg = v => (!fin(v) || Math.abs(v) < MOVE ? 0 : Math.sign(v));
  const dir = sg(today) || sg(week), move = t === 'flat' && w === 'flat' ? 'Little moved today or this week' : t === 'flat' ? `Flat today, ${w} over the week` : w === 'flat' ? `${cap(t)} today, flat over the week` : sg(today) === sg(week) ? `${cap(t)} today and ${w === t ? 'all week' : `${w} over the week`}` : `${cap(t)} today, but ${w} over the week`;
  const facts = [], R = rr?.data?.ccys?.[ccy], P = (priced?.rows ?? []).find(r => r.ccy === ccy)?.market;
  // rates: the 2-year gap to the US over five sessions and over about a month (the dollar: its own 2-year yield). When the two disagree the fact counts for neither side
  const g = R?.gap, y = R?.y2, usd = ccy === 'USD', C5 = usd ? y?.chg?.d5?.bp : g?.chg?.d5?.bp, C20 = usd ? y?.chg?.d20?.bp : g?.chg?.d20?.bp, age = usd ? y?.ageBd : g?.ageBd;
  const stale = !usd && (!g?.ok || !fin(g.bp) || (fin(age) && age > 4)), fg = stale ? futuresGap(cbx, ccy, 'USD', now) : null;
  if (fg) { const s = Math.abs(fg.d20) >= MONTH_BP ? Math.sign(fg.d20) : 0; facts.push({ k: 'rates', side: s, futures: true, span: 'month', bp: fg.d20, to: fg.to, text: s ? `the rate markets expect a year from now has ${s > 0 ? 'risen' : 'fallen'} ${pts(fg.d20)} against the US one in four weeks (rate futures to ${dm(fg.to)}; its 2-year yield is not current)` : `the rate markets expect a year from now has moved in step with the US one (rate futures to ${dm(fg.to)}; its 2-year yield is not current)` }); }
  else if (usd ? !fin(C5) && !fin(C20) : !g?.ok || !fin(g.bp)) facts.push({ k: 'rates', side: 0, none: true, text: usd ? 'no fresh US 2-year yield is held' : `no 2-year yield is held for it` });
  else if (fin(age) && age > 4) facts.push({ k: 'rates', side: 0, none: true, text: `the newest 2-year yield held is from ${dm(usd ? y.level?.date ?? y.date : g.date)}, too old to explain this week` });
  else {
    const s5 = fin(C5) && Math.abs(C5) >= GAP_BP ? Math.sign(C5) : 0, s20 = fin(C20) && Math.abs(C20) >= MONTH_BP ? Math.sign(C20) : 0, who = usd ? 'US 2-year yields' : 'its 2-year yield', vs = usd ? '' : ' on the US one', up = usd ? ['risen', 'fallen', 'rose', 'fell', 'have', 'have'] : ['gained', 'lost', 'gained', 'lost', 'has', 'has'];
    const mo = s20 ? `${who} ${up[4]} ${s20 > 0 ? up[0] : up[1]} ${pts(C20)}${vs} in about a month` : '', wkT = s5 ? `${who} ${s5 > 0 ? up[2] : up[3]} ${pts(C5)}${vs} in five sessions` : '';
    // one day's jump is one reason: the month is said as what it was before that day, and the page does not count it again beside the day's own move. The side stays, for the frozen macro bias
    const j = s20 ? oneJumpOf(usd ? y.chg : g.chg) : null, one = j ? `${usd ? 'US 2-year yields were' : 'its 2-year yield was'} ${j.word}${usd ? '' : ' against the US one'} ${jumpSay(j, now).slice(j.word.length + 1)}` : '';
    facts.push({ ...(j ? { oneDay: { ...j, day: jumpDay(j.date, now) } } : {}), k: 'rates', to: (usd ? y?.date ?? y?.level?.date : g?.date) ?? null, side: s5 && s20 && s5 !== s20 ? 0 : s20 || s5, mixed: !!(s5 && s20 && s5 !== s20), month: s20, d5: C5, bp: s20 ? C20 : C5, span: s20 ? 'month' : 'week', text: one ? one : s5 && s20 ? (s5 === s20 ? mo : `${mo}, though it ${s5 > 0 ? up[2] : up[3]} ${pts(C5)} back in the last five sessions`) : mo || wkT || (usd ? 'US 2-year yields have barely moved in a month' : 'its yields have moved in step with US ones') });
  }
  // today's own move in yields, where a bond future is held (US, Germany, UK)
  const bt = bondsToday(bonds, ccy, usd ? null : 'USD'); if (bt) facts.push({ k: 'bonds', side: bt.side, bp: bt.bp, text: bt.text });
  // does each of today's movers fit the currency's own move, in time and against most currencies? (js/core/reasonFit.js). For the pages only: `facts` is what the frozen macro bias counts
  // US yields are the dollar's reason, never another currency's: "US yields are up" explained every currency that fell, so it explained none (31 Dec 2026)
  // what the country sells: a fact beside the move, never a proof
  const EX = { CAD: ['BRENT', 'oil', 'Canada sells oil'], AUD: ['COPPER', 'metals', 'Australia sells metals'] }[ccy], ex = EX && live?.markets?.[EX[0]]?.chgPct;
  if (fin(ex) && Math.abs(ex) >= 1) facts.push({ k: EX[1], side: Math.sign(ex), ...(EX[0] === 'COPPER' && ex > 0 && (news ?? []).some(h => at - h.ms < DAY && /\bcopper\b/i.test(h.title) && /\btariffs?\b/i.test(h.title)) ? { tariff: true } : {}), text: `${EX[2]}, and ${EX[0] === 'BRENT' ? 'Brent' : 'copper'} is ${ex > 0 ? 'up' : 'down'} ${Math.abs(ex).toFixed(1)}% today` });
  // the mood: the currencies that usually rise when markets are calm, and the two that usually rise when they are not. The word is the core risk state's own
  const rd = String(risk?.data?.direction ?? ''), mood = rd.endsWith('-on') ? 1 : rd.endsWith('-off') ? -1 : 0, MS = { AUD: 1, NZD: 1, JPY: -1, CHF: -1 }[ccy];
  if (mood && MS) facts.push({ k: 'mood', side: mood * MS, text: `the mood in markets is ${risk.data.direction}, which usually goes with a ${mood * MS > 0 ? 'stronger' : 'weaker'} ${NAME[ccy].replace('Yen', 'yen')}` });
  if (P?.next?.date && fin(P.next.prob)) { const p = Math.round(Math.abs(P.next.prob) * 100); facts.push({ k: 'bank', side: 0, prob: P.next.prob, date: P.next.date, text: p < 15 ? `no change is expected from ${BANK[ccy]} on ${dm(P.next.date)}` : `markets see ${pc(P.next.prob)} that ${BANK[ccy]} ${P.next.prob > 0 ? 'raises' : 'cuts'} on ${dm(P.next.date)}` }); }
  // data: the newest print with a forecast, when it is under a week old
  const L = sz ? lastSurprise(sz.data?.releases, ccy) : null;
  if (L && now - L.ms < 7 * DAY && L.ms <= now) { const s = L.beat === 'inline' || !fin(L.z) || Math.abs(L.z) < 0.5 ? 0 : Math.sign(L.z); facts.push({ ...(laterVersion({ ...L, ccy }, sz.data.releases) ? { later: true } : {}), k: 'data', side: s, today: dayL(L.ms) === dayL(at), text: s ? `the last data ${s > 0 ? 'beat' : 'missed'} forecasts (${String(L.event).toLowerCase().replace(/\b(gdp|cpi|ppi|pmi|pce|ism)\b/g, x => x.toUpperCase())}, ${dayL(L.ms)})` : 'the last data came in about as forecast' }); }
  const C = cot?.data?.markets?.[ccy]; if (fin(C?.pct) && (C.pct <= 10 || C.pct >= 90)) facts.push({ k: 'positioning', side: 0, text: `speculators are ${fin(C.netPctOI) && Math.abs(C.netPctOI) < 5 ? `only slightly net ${C.netPctOI < 0 ? 'short' : 'long'}, but the ${C.pct <= 10 ? 'lowest' : 'highest'} in three years` : `already ${C.pct <= 10 ? 'heavily short' : 'heavily long'}`} (${dm(C.reportDate)})` });
  // the authority's own word, when it is under a week old: the intervention figure, else the newest policy item
  const mine = (official?.items ?? []).filter(x => x.ccy === ccy && now - x.ms < 7 * DAY && (x.kind === 'intervention' || x.kind === 'policy')), ofi = mine.find(x => x.kind === 'intervention') ?? mine[0] ?? null;
  if (ofi) facts.push({ k: 'official', side: 0, text: ofi.say ? `${ofi.say} (${ofi.who.replace(/^The /, 'the ')}, ${dayL(ofi.ms)})` : `${ofi.who} published \u201C${ofi.title}\u201D on ${dayL(ofi.ms)}` });
  const hs = (news ?? []).filter(x => x?.title && fin(x.ms) && dayL(x.ms) === dayL(at) && x.ms <= at + 6e4 && tierOf(x) <= 2 && leadCcy(x.title) === ccy && !levelOff(x.title, ccy, live)).sort((a, b) => tierOf(a) - tierOf(b) || causeScore(b.title) - causeScore(a.title) || b.ms - a.ms);
  // every headline of the day about it, best first: the sentence quotes the first one that gives a cause and fits the move, not only the first one (31 Dec 2026: the dollar's was passed over)
  const heads = hs.map(h => ({ title: cleanTitle(h.title), src: srcOf(h), ms: h.ms })), head = heads[0] ?? null;
  const twice = f => f.oneDay && facts.some(b => b.k === 'bonds' && b.side === f.side), same = facts.filter(f => dir && f.side === dir && !twice(f)).map(f => f.k), opp = facts.filter(f => dir && f.side === -dir && !twice(f)).map(f => f.k), mixed = facts.some(f => f.mixed), KN = { data: 'the data', mood: 'the mood', bonds: "today's bond market" };
  const nm = ks => list(ks.map(k => KN[k] ?? k)), pt = ks => (ks.length > 1 || ks[0] === 'rates' || ks[0] === 'metals' ? 'point' : 'points');
  const both = mixed && dir ? 'Rates point both ways. ' : '';
  const fit = !dir ? '' : both + (same.length && !opp.length ? `${cap(nm(same))} ${pt(same)} the same way as the move.` : same.length ? `${cap(nm(same))} ${pt(same)} the same way as the move; ${nm(opp)} ${pt(opp)} the other.` : opp.length ? `${cap(nm(opp))} ${pt(opp)} the other way: ${head ? 'the headline is the only lead' : 'the site holds no reason for this move'}.` : head ? (both ? 'The headline is the other lead.' : 'No figure here explains it; the headline is the only lead.') : both ? 'Nothing else here explains the move.' : 'Nothing on the site explains this move.');
  const nx = Array.isArray(cal) ? nextRelease(cal, ccy, now) : null, next = nx ? `Next: ${nx.event}, ${dayL(nx.ms) === dayL(now) ? `today ${hm(nx.ms)}` : dayL(nx.ms)}.` : '';
  const M = live?.markets ?? {}, sd = m => (fin(m?.chgPct) ? Math.sign(m.chgPct) : 0), shape = sg(today) ? shapeOf(ccy, M, sg(today)) : null, own = bt ? bondsToday(bonds, ccy) : null;
  // its own two-year or ten-year yields: either one going with the currency is enough
  const yf = own?.side ? [2, 10].map(t => bonds.today[FUT[ccy]?.[t]]).filter(r => r && Math.sign(r.bp) === own.side).map(r => fits(shape, r, own.side)) : [];
  const fitOf = { shares: fits(shape, M.SPX500, sd(M.SPX500)), oil: fits(shape, M.BRENT, sd(M.BRENT)), oilimp: fits(shape, M.BRENT, sd(M.BRENT)), metals: fits(shape, M.COPPER, sd(M.COPPER)), bonds: yf.includes(true) ? true : yf.includes(false) ? false : null, data: L && shape ? shape.broad && L.ms <= shape.till && L.ms >= shape.since - 36e5 : null };
  const yo = own?.side && fitOf.bonds === false ? [2, 10].map(t => bonds.today[FUT[ccy]?.[t]]).filter(r => r && Math.sign(r.bp) === own.side).map(r => whyNot(shape, r, own.side)) : [];
  const offOf = { shares: whyNot(shape, M.SPX500, sd(M.SPX500)), oil: whyNot(shape, M.BRENT, sd(M.BRENT)), oilimp: whyNot(shape, M.BRENT, sd(M.BRENT)), metals: whyNot(shape, M.COPPER, sd(M.COPPER)), bonds: yo.includes('steps') ? 'steps' : yo[0] ?? null };
  // the hour it made its biggest move, and what else happened in that hour (js/core/hourReason.js): what jumped with it then is a reason for today, whatever the rest of the day looked like
  const hour = sg(today) ? hourReason(ccy, M, sg(today), { releases: sz?.data?.releases ?? [], yields: [2, 10].map(t => bonds?.today?.[FUT[ccy]?.[t]]).filter(Boolean) }) : null;
  for (const b of hour?.by ?? []) fitOf[b.k] = true; if (hour?.print) fitOf.data = true;
  if (hour && hour.label === 'none') { const h = hourHead(hour, ccy, news, { live, dir: sg(today) }); if (h) Object.assign(hour, { head: h.title, headKind: h.kind, headSrc: h.src, headMs: h.ms, headId: h.id, headHeld: h.held }); }
  return { ccy, move, dir, facts, fit, offOf, hour, tariff: tariffOn(official, ccy, at), head, heads, havens: ['JPY', 'CHF'].map(c => { const s = ccyPath(c, M)?.s; return s ? s.at(-1)[1] - (shape ? atTime(s, shape.since) : s[0][1]) : null; }), havenDay: ['JPY', 'CHF'].map(c => { const s = ccyPath(c, M)?.s; return s ? s.at(-1)[1] - s[0][1] : null; }), next, shape, fitOf, ownYields: own?.side ?? null, unsureRates: unsureMonth(R, rr?.data?.ccys?.USD), prints: prints?.[ccy] ?? null, h4: h4?.[ccy] ?? null, sp: live?.markets?.SPX500?.chgPct ?? null, oil: live?.markets?.BRENT?.chgPct ?? null, text: facts.length ? `${cap(facts.map(f => f.text).join('; '))}.` : 'The rates and data reads have not loaded.' };
}
export const whys = (scores, week, inputs) => Object.fromEntries((scores ?? CCYS8.map(c => ({ ccy: c }))).map(s => [s.ccy, why(s.ccy, { ...inputs, today: s.score, week: week?.[s.ccy] })]));

const GO = { rates: 'Rates', risk: 'Risk & markets', yields: 'Curve & yields', news: 'News', cal: 'Calendar', world: 'World' };
export function worldHtml(rows, { at = '' } = {}) {
  if (!rows?.length) return '';
  return `<div class="card fxm wst"><div class="fxm-h"><span class="lbl">What is happening in the world</span><span class="r muted">${esc(at)}</span></div>${rows.map(r => `<div class="wst-r"><span class="wst-k">${esc(r.k)}</span><span class="wst-t">${r.heads ? r.heads.map(h => `${h.link && /^https?:/.test(h.link) ? `<a href="${esc(h.link)}" target="_blank" rel="noopener">${esc(h.title)}</a>` : `<b>${esc(h.title)}</b>`} <span class="muted">${esc([h.src, h.day ? dayL(h.ms) : hm(h.ms)].filter(Boolean).join(', '))}</span>`).join('<br>') : esc(r.text)}</span><button type="button" class="fxm-why wst-go" data-ws-go="${esc(r.go)}" title="Opens ${esc(GO[r.go] ?? '')}, where these figures live">${esc(GO[r.go] ?? 'more')} \u203A</button></div>`).join('')}</div>`;
}
/** One currency's explanation, under its strength. */
export const whyHtml = x => (!x ? '' : `<span class="fxm-x"><b>${esc(x.move)}.</b> <span class="fxm-tx">${esc(x.text)}</span>${x.fit ? ` <b class="fxm-fit">${esc(x.fit)}</b>` : ''}${x.head ? ` <span class="muted">\u201C${esc(x.head.title)}\u201D (${esc([x.head.src, hm(x.head.ms)].filter(Boolean).join(', '))})</span>` : ''}${x.next ? ` <span class="muted">${esc(x.next)}</span>` : ''}</span>`);
export const CSS = `
/* on a phone each currency gives its answer first: three lines of the facts, then what they say; the whole of it is behind "why" (2026-12-30) */
@media (max-width: 700px) { .fxm-tx { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; } }
.wst { margin-bottom: 14px; }
.wst-r { display: grid; grid-template-columns: 116px minmax(0, 1fr) auto; gap: 4px 12px; align-items: start; padding: 9px 0; border-top: 1px solid var(--line); font-size: 14px; line-height: 1.5; color: var(--tx); }
.wst-r:first-of-type { margin-top: 10px; }
.wst-k { font: 600 10px var(--mono); letter-spacing: .12em; text-transform: uppercase; color: var(--gold); padding-top: 5px; }
.wst-t a { color: var(--tx); font-weight: 600; text-decoration: none; } .wst-t a:hover { color: var(--pur2); }
.wst .wst-go { position: static; white-space: nowrap; }
@media (max-width: 700px) { .wst-r { grid-template-columns: minmax(0, 1fr) auto; } .wst-t { grid-column: 1 / -1; grid-row: 2; } }
`;
