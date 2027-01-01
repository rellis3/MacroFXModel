// js/terminal/optionsLeadCore.js: THE LINE THE OPTIONS TAB OPENS ON, and the joined positioning row (site map step 7, 2.19 and 2.20; owner, 2026-12-30: "Yes to all six,
// continue with the build order" and "All with the focus of the main direction in mind").
// The tab's one question is "how is the crowd placed, and where does the option book sit (a lens, never a signal)" (owner, 2026-11-04: "Options are a lens on positioning,
// never a signal on their own"). The panels each answered a part of it; nothing said it in one sentence for the market the reader arrived with.
//   leadLine(o)     "So, today": how far options say price can go, the dealers' estimated gamma state, the one headline wall each side, and how the crowd is placed
//   posRow / posRows  one joined line per market: funds (CFTC), retail (OANDA clients), the trend the CFTC read is set against, options skew. Side by side, never added up
//   cotAge(o)       the one age of the CFTC report, in calendar days (the COT card and the joined line both print this one)
//   handoffs(o)     where the next question is answered: Pair (how far against the forecast day), Positioning (who is crowded), OI Replay, Calendar, Record
// IT WORKS NOTHING OUT. Every figure is one a panel on these tabs already prints: the core option book's headline levels (js/optionLevels.js levelsOf: the headline wall is the
// largest strike on its side, owner 2026-12-29), its gamma state, core range used, /api/cot-state, the OANDA position book and the options skew pull. It names no direction
// of its own, no entry, stop or target, and it never joins the three positioning reads into a score.
// Pure: no fetch, no DOM. Tested in js/terminal/optionsLeadCore.test.mjs.
import { levelsOf, namedAt, mainNow, rrSide } from '../optionLevels.js';

const fin = v => typeof v === 'number' && Number.isFinite(v);
export const LABEL = 'A description of what this tab already shows. Options are a lens on positioning, never a signal on their own: this says how far and where, never which way.';
export const dp = p => (!fin(p) ? 2 : Math.abs(p) >= 1000 ? 1 : Math.abs(p) >= 100 ? 2 : Math.abs(p) < 10 ? 4 : 2);
const px = (p, d) => (fin(p) ? (+p).toFixed(d ?? dp(p)) : '\u2013');
const sgPct = v => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(2)}%`;
const sg = (v, d = 2) => `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toFixed(d)}`;
const nth = n => { const k = Math.round(n), t = k % 100; return `${k}${t >= 11 && t <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][k % 10] ?? 'th'}`; };
/** "30 Dec" from 2026-12-30. */
export const dayMon = d => (/^\d{4}-\d\d-\d\d/.test(String(d ?? '')) ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '');
const londonDay = now => new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

/** The one age of the CFTC report: whole calendar days from the positions' date to today in London. { days, words } or null. */
export function cotAge(reportDate, now = Date.now()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(String(reportDate ?? ''))) return null;
  const days = Math.round((Date.parse(`${londonDay(now)}T12:00:00Z`) - Date.parse(`${reportDate}T12:00:00Z`)) / 864e5);
  return fin(days) ? { days, words: `positions ${days} day${days === 1 ? '' : 's'} old` } : null;
}

/** The headline levels of a core market at this price: the one wall each side, the whole book's gamma sign change and max pain (js/optionLevels.js). */
export function headline(C, now = Date.now()) {
  const sp = fin(C?.spot) ? C.spot : null, ls = levelsOf(C, { now }).filter(l => l.headline && fin(l.price)), of = k => ls.find(l => l.kind === k) ?? null;
  const one = l => (l ? { ...namedAt(l, sp), pct: sp ? (l.price / sp - 1) * 100 : null } : null);
  return { spot: sp, put: one(of('put_wall')), call: one(of('call_wall')), flip: one(of('gamma_switch')), pain: one(of('max_pain')) };
}

/** A speculator read in words: "net short 9.4% of open interest, 0th percentile of 3 years". c: one /api/cot-state instrument. */
export function fundsWords(c) {
  // the side is the sign of the net share of open interest, as the COT card reads it (the stored `side` is set only at an extreme)
  const side = +c?.share > 0 ? 'long' : +c?.share < 0 ? 'short' : c?.side ?? null; if (!c || !side) return null;
  const share = fin(+c.share) ? ` ${Math.abs(+c.share).toFixed(1)}% of open interest` : '';
  return { side, share: fin(+c.share) ? +c.share : null, crowded: c.crowd === 1 || c.crowd === -1, pct: fin(c.pct) ? c.pct : null, trend: c.trend > 0 ? 'up' : c.trend < 0 ? 'down' : null,
    text: `net ${side}${share}${fin(c.pct) ? `, ${c.pct <= 1 ? 'about the lowest in 3 years' : c.pct >= 99 ? 'about the highest in 3 years' : c.pct <= 10 || c.pct >= 90 ? `${nth(c.pct)} percentile of 3 years` : (side === 'long') === (c.pct >= 50) ? c.pct > 30 && c.pct < 70 ? 'about its usual' : `more ${side} than usual` : c.pct > 30 && c.pct < 70 ? 'about its usual' : `but less ${side} than usual`}` : ''}` };
}
/** A retail read: r = one OANDA position-book instrument ({ latest: [ms, price, % long, ...], change24h: { delta } }). */
export function retailWords(r) {
  const long = r?.latest?.[2]; if (!fin(long)) return null;
  const d = r?.change24h?.delta;
  return { long, at: fin(r.latest[0]) ? r.latest[0] : null, d24: fin(d) ? d : null, text: `${Math.round(long)}% of retail clients long` };
}
/** A skew read: s = one /api/options-skew row. Call vol minus put vol for the pair as traded (the site's one sign). */
export function skewWords(s) {
  const rr = fin(s?.pairRr) ? s.pairRr : null; if (rr == null) return null;
  const tenor = { '1w': '1-week', '3m': '3-month' }[s.tenor] ?? '1-month';
  return { rr, tenor, side: rr < -0.005 ? 'puts' : rr > 0.005 ? 'calls' : null, text: `${rrSide(rr).replace(/^Puts are/, 'puts are').replace(/^Calls are/, 'calls are').replace(/^Neither/, 'neither')} (${sg(rr)}, ${tenor})` };
}

/**
 * The line. o: { name, core (one /api/core/oi market), used (core range used, 1 = the whole median day), today ({ opt, fc }: one standard deviation of today's move from the
 * options and from the forecast, in %, the bar's own two figures), cot (one cot-state instrument), cotDate, retail (one position-book instrument), skew (one skew row), now }.
 */
export function leadLine(o) {
  const C = o.core ?? null, now = o.now ?? Date.now(), parts = [], H = headline(C, now), d = dp(H.spot ?? 1);
  // 1. how far: the options' own figure for today when the tab holds it, else the move priced to the main expiry (named as that, never as a day)
  const em = C?.expectedMove, mn = C ? mainNow(C, now) : null, t = o.today ?? null;
  const far = fin(t?.opt) ? `Options price about \u00b1${t.opt.toFixed(2)}% for today${fin(t.fc) ? ` (the forecast: \u00b1${t.fc.toFixed(2)}%)` : ''}`
    : fin(em?.pct) && !mn?.over ? `Options price \u00b1${em.pct.toFixed(2)}% to the main expiry${fin(mn?.dte) ? `, ${mn.dte} day${mn.dte === 1 ? '' : 's'} away` : ''}: not one day's move` : null;
  const used = fin(o.used) ? `${Math.round(o.used * 100)}% of the median day used so far` : null;
  parts.push({ key: 'far', tone: fin(o.used) && o.used >= 1 ? 'gold' : '', text: [far, used].filter(Boolean).join('; ') || `How far: no option book for ${o.name ?? 'this market'} today` });
  // 2. the dealers' state: a position, with the price it turns at. No effect is implied (the tested range statement is the S&P tile's; nothing carries on FX)
  const g = C?.gamma;
  if (g?.state === 'long' || g?.state === 'short') parts.push({ key: 'gamma', tone: '', text: `Dealers estimated ${g.state} gamma${H.flip ? `, turning at ${px(H.flip.price, d)} (${sgPct(H.flip.pct)})` : ''}: a position, not a forecast` });
  // 3. where the book sits: the one headline wall each side
  const wall = (h, word) => (h ? `${h.itm ? h.short : word} ${px(h.price, d)} (${sgPct(h.pct)})` : null);
  const walls = [wall(H.put, 'put wall'), wall(H.call, 'call wall')].filter(Boolean);
  if (walls.length) parts.push({ key: 'walls', tone: '', text: `Largest strikes: ${walls.join(', ')}. Places to look: tested no better than chance` });
  // 4. the crowd: funds, retail and the skew side by side
  const f = fundsWords(o.cot), r = retailWords(o.retail), s = skewWords(o.skew);
  const crowd = [f ? `funds ${f.text}${f.crowded ? ' (crowded)' : ''}${o.cotDate ? `, report of ${dayMon(o.cotDate)}` : ''}` : null, r ? r.text : null, s ? `in options ${s.text}` : null].filter(Boolean);
  parts.push({ key: 'crowd', tone: f?.crowded ? 'gold' : '', text: crowd.length ? `Crowd: ${crowd.join('; ')}` : 'Crowd: no CFTC, retail or skew read is held for this market' });
  return { parts, text: `${parts.map(p => p.text).join('. ')}.`, label: LABEL };
}

/**
 * THE TAB'S ANSWER in plain words (owner, 2026-12-30/31): how far options expect it to go and how much is used, whether the crowd is stretched and what that can do, and where
 * the biggest strikes sit. The same figures as leadLine, said once; the line itself is the fold under it. Same o. Returns [{ key, text }].
 */
export function plainLead(o) {
  // distances are from the live price when there is one: the book is read once in the morning, and by the evening +0.67% was really +0.34% (31 Dec 2026)
  const C = o.core ?? null, H0 = headline(C, o.now ?? Date.now()), sp = fin(o.live) && fin(H0.spot) && Math.abs(o.live / H0.spot - 1) < 0.1 ? o.live : H0.spot, re = x => (x && fin(sp) ? { ...x, pct: (x.price / sp - 1) * 100 } : x), H = { ...H0, spot: sp, put: re(H0.put), call: re(H0.call) }, d = dp(H.spot ?? 1), n = o.name ?? 'this market', out = [], em = C?.expectedMove, mn = C ? mainNow(C, o.now ?? Date.now()) : null;
  const used = fin(o.used) ? (o.used >= 1 ? `Measured a different way, from today's high to its low, it has already covered more than a normal day (${Math.round(o.used * 100)}%).` : `Measured a different way, from today's high to its low, it has covered ${Math.round(o.used * 100)}% of a normal day.`) : '';
  const far = fin(o.today?.opt) ? `Going by option prices, ${n} should end within ${o.today.opt.toFixed(2)}% of where it starts on about two days in three.` : fin(em?.pct) && fin(mn?.dte) && !mn.over ? `Options expect ${n} to move about ${em.pct.toFixed(1)}% either way over the next ${mn.dte} day${mn.dte === 1 ? '' : 's'}.` : '';
  if (far || used) out.push({ key: 'far', text: [far, used].filter(Boolean).join(' ') });
  const f = fundsWords(o.cot), s = skewWords(o.skew);
  const crowd = f?.crowded ? `Big funds are heavily ${f.side} compared with the last three years. If price goes against them they may have to ${f.side === 'long' ? 'sell' : 'buy back'}, which can make that move faster. In our tests price was no more likely to turn, or to carry on, after a crowd like this.` : f ? `Big funds are net ${f.side}, but not to an extreme.` : '';
  const dear = s?.side ? `Traders are paying more to protect against a ${s.side === 'puts' ? 'fall' : 'rise'} than a ${s.side === 'puts' ? 'rise' : 'fall'}.` : '';
  // the dealers' state is the whole book's; the band the price stands in can be the other colour on the chart (gold, 31 Dec 2026: short overall, a green band at the price)
  const gs = C?.gamma?.state; if (gs === 'short' || gs === 'long') out.push({ key: 'dealers', text: `Option dealers are estimated to be ${gs} gamma overall. In theory their hedging then makes moves ${gs === 'short' ? 'bigger' : 'smaller'}; we have too little data to confirm it, and it gives no direction.` });
  if (crowd || dear) out.push({ key: 'crowd', text: [crowd, dear].filter(Boolean).join(' ') });
  // a strike further off than options price to the main expiry is not worth a reader's morning: it stays in the figures
  const near = x => !fin(x.pct) || !fin(em?.pct) || Math.abs(x.pct) <= em.pct, w = [H.put, H.call].filter(x => x && near(x)).sort((a, b) => a.price - b.price).map(x => `${x.itm ? '' : x === H.put ? 'the put wall at ' : 'the call wall at '}${px(x.price, d)} (${fin(x.pct) ? sgPct(x.pct) : '\u2013'})`);
  // a smaller strike of the same expiry can sit much closer than the biggest: the day-ahead drawing shows it, so this line names it (gold, 31 Dec 2026: 3588.8 beside a price of 3585)
  const nr = C && fin(H.spot) ? levelsOf(C, { now: o.now ?? Date.now() }).filter(l => l.headline === false && l.book === 'main' && /_wall$/.test(l.kind) && fin(l.price) && (l.kind === 'call_wall' ? l.price > H.spot : l.price < H.spot) && Math.abs(l.price / H.spot - 1) <= 0.01 && ![H.put, H.call].some(x => x && Math.abs(x.price / l.price - 1) < 2e-4)).sort((a, b) => Math.abs(a.price - H.spot) - Math.abs(b.price - H.spot))[0] : null;
  const close = nr ? ` A smaller ${nr.kind === 'call_wall' ? 'call' : 'put'} wall sits closer, at ${px(nr.price, d)} (${sgPct((nr.price / H.spot - 1) * 100)}).` : '';
  if (w.length || close) out.push({ key: 'walls', pins: [...[H.put, H.call].filter(x => x && !x.itm && near(x)).map(x => ({ side: x === H.put ? 'put' : 'call', price: x.price, big: true })), ...(nr ? [{ side: nr.kind === 'call_wall' ? 'call' : 'put', price: nr.price, big: false }] : [])], text: !w.length ? `${close.trim()} In our tests price behaved no differently there, so treat it as where the bets sit and not as a barrier.` : `The big option price${w.length === 1 ? ' in reach is' : 's in reach are'} ${w.join(' and ')}${fin(o.live) && sp === o.live ? ', measured from the price now' : ''}.${close} In our tests price behaved no differently at ${w.length > 1 || close ? 'them' : 'it'}, so treat ${w.length > 1 || close ? 'them' : 'it'} as where the bets sit and not as a barrier.` });
  return out;
}

/** Which market the laptop's 15-minute option capture covers: desk market -> its future (/api/fop-intraday). */
export const FOP_OF = Object.freeze({ GOLD: 'GC', SILVER: 'SI', NQ: 'NQ', NAS100: 'NQ', SPX500: 'ES', US2000: 'RTY', EURUSD: 'EUR' });
/**
 * HOW OLD THE TWO KINDS OF OPTION DATA ARE (owner, 31 Dec 2026: "why is the book 2 days old? Can we have a date/when the pull was done"). o = { id, asOf: the day the open interest is for,
 * savedAt: when we pulled it, fop: /api/fop-intraday's `last` }. Open interest is one figure a day from the exchange; prices and volume are the 15-minute runs. '' when nothing is held.
 */
export function datesLine({ id, asOf, savedAt, fop = null, now = Date.now() } = {}) {
  const T0 = Date.parse(savedAt ?? ''), Z = { timeZone: 'Europe/London' }, day = t => new Date(t).toLocaleDateString('en-CA', Z), hm = t => new Date(t).toLocaleTimeString('en-GB', { ...Z, hour: '2-digit', minute: '2-digit' });
  const dm = t => new Date(t).toLocaleDateString('en-GB', { ...Z, weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''), when = t => (day(t) === day(now) ? `today at ${hm(t)}` : `on ${dm(t)} at ${hm(t)}`), out = [];
  const shut = d => [0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay()) || /-(12-25|01-01)$/.test(d), prev = t => { let d = day(t); do { d = new Date(Date.parse(`${d}T12:00:00Z`) - 864e5).toISOString().slice(0, 10); } while (shut(d)); return d; };
  if (/^\d{4}-\d{2}-\d{2}$/.test(asOf ?? '') && fin(T0)) { const due = prev(T0); out.push(`Open interest is ${dm(Date.parse(`${asOf}T12:00:00Z`))}'s, pulled ${when(T0)}.${asOf < due ? ` The exchange had not put out ${dm(Date.parse(`${due}T12:00:00Z`))}'s by then.` : ''}`); }
  else if (fin(T0)) out.push(`Open interest was pulled ${when(T0)}.`);
  const root = FOP_OF[id], f = Date.parse(fop?.[root] ?? ''); if (fop) out.push(!root ? 'This market has no 15-minute run.' : fin(f) ? `Option prices and volume come every 15 minutes, the last ${when(f)}.` : 'No 15-minute run is held for this market yet.');
  return out.join(' ');
}

/** The next question and the tab that answers it. */
export function handoffs({ name }) {
  return [
    { key: 'pair', go: 'pair', label: `How far, against the forecast day: ${name ?? 'Pair'}`, title: `The Pair page for ${name ?? 'this market'}: the forecast lines, the median day and how much of it is used, beside what options price` },
    { key: 'pos', go: 'pos', label: 'Who is crowded: Positioning', title: 'Funds, retail and options skew, one line per market: the Positioning tab' },
    { key: 'replay', go: 'oireplay', label: 'Did the lines matter on past days: OI Replay', title: 'The option book on past days, with the real lines against shifted ones: the OI Replay tab' },
    { key: 'due', go: 'cal', label: 'Due: Calendar', title: 'What prints today and this week, and how big it usually is: the Calendar' },
    { key: 'record', go: 'g:record', label: 'Were the reads right: Record', title: 'How the calls and the lines have done: the Record tab' },
  ];
}

// ── the joined positioning line (site map 2.20 and section 4 item 11) ──
/** The OANDA position-book key of a desk market: EURUSD -> EUR_USD, GOLD -> XAU_USD, SILVER -> XAG_USD. null for a market the book does not hold. */
export const retailKey = (id, book = {}) => { const k = id === 'GOLD' ? 'XAU_USD' : id === 'SILVER' ? 'XAG_USD' : /^[A-Z]{6}$/.test(id) ? `${id.slice(0, 3)}_${id.slice(3)}` : null; return k && book[k] ? k : null; };
const NAME = { GOLD: 'Gold', SILVER: 'Silver', NQ: 'Nasdaq 100', SPX500: 'S&P 500', US30: 'Dow', US2000: 'Russell 2000', WTI: 'WTI crude' };
export const niceName = id => NAME[id] ?? (/^[A-Z]{6}$/.test(id) ? `${id.slice(0, 3)}/${id.slice(3)}` : id);
const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
/** The two currencies of a pair of the eight, else none. */
export const legsOf = id => (/^[A-Z]{6}$/.test(id) && CCYS.includes(id.slice(0, 3)) && CCYS.includes(id.slice(3)) ? [id.slice(0, 3), id.slice(3)] : []);

/**
 * One row per market that at least two of the three sources hold. cot: /api/cot-state; book: the position book's instruments; skew: /api/options-skew;
 * skewId(row) maps a skew row to a desk market id. Order: the markets where funds are furthest from the middle of their own history first.
 */
export function posRows({ cot = null, book = null, skew = null, skewId = r => r?.id } = {}) {
  const C = cot?.instruments ?? {}, B = book ?? {}, S = Object.fromEntries((skew?.rows ?? []).map(r => [skewId(r), r]).filter(([k]) => k));
  const ids = [...new Set([...Object.keys(C), ...Object.keys(S)])];
  return ids.map(id => { const bk = retailKey(id, B), funds = fundsWords(C[id]), retail = bk ? retailWords(B[bk]) : null, sk = skewWords(S[id]);
    return { id, name: niceName(id), legs: legsOf(id), funds, retail, skew: sk, lean: S[id]?.lean ?? null, held: [funds, retail, sk].filter(Boolean).length }; })
    .filter(r => r.held >= 2)
    .sort((a, b) => Math.abs((b.funds?.pct ?? 50) - 50) - Math.abs((a.funds?.pct ?? 50) - 50) || Math.abs((b.retail?.long ?? 50) - 50) - Math.abs((a.retail?.long ?? 50) - 50));
}
/** The sentence above the rows: how many markets have funds at an extreme, named. A count of what the rows show. */
export function posHeadline(rows) {
  const x = rows.filter(r => r.funds?.crowded);
  return x.length ? `Funds are at an extreme of their own three years in ${x.length} of ${rows.length} markets: ${x.map(r => `${r.name} (net ${r.funds.side})`).join(', ')}` : `Funds are at an extreme of their own three years in none of the ${rows.length} markets`;
}

/** The same rows in plain words (owner, 2026-12-30, the plain-words rule): who is crowded where, what a crowd usually means, and where small traders stand against them. */
export function posPlain(rows) {
  if (!rows?.length) return []; const x = rows.filter(r => r.funds?.crowded), and = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), on = s => x.filter(r => r.funds.side === s).map(r => r.name);
  if (!x.length) return ['No market is crowded: big funds are inside their usual range everywhere on this list.'];
  const S = on('short'), L = on('long'), opp = x.filter(r => r.retail && fin(r.retail.long) && (r.funds.side === 'short' ? r.retail.long >= 55 : r.retail.long <= 45)).map(r => r.name);
  return [`${[S.length ? `Big funds' bets against ${and(S)} are unusually large` : '', L.length ? `${S.length ? 'and so are their bets' : "Big funds' bets"} on ${and(L)}${S.length ? '' : ' are unusually large'}` : ''].filter(Boolean).join(', ')}, compared with their own last three years.${(z => (z.length ? ` The bet on ${and(z)} is small in size, though: ${z.length > 1 ? 'each is ' : ''}under 3% of open contracts.` : ''))(x.filter(r => fin(r.funds.share) && Math.abs(r.funds.share) < 3).map(r => r.name))}`,
    `Why it matters: when most big funds are already on one side, few are left to join. If news goes against them they may all rush out together, which can make that move faster. It does not say which way price goes next: in our tests, price was no more likely to turn, or to carry on, after a crowd.${opp.length ? ` Small traders lean the other way in ${and(opp)}.` : ''}`];
}

// the first screen's two columns: the live chart, and The read beside it on a wide screen. Scoped to the Options tab.
export const CSS = `.opt-stage{display:grid;gap:0 16px;grid-template-columns:minmax(0,1fr);align-items:start}.opt-stage>.opt-col{min-width:0}
@media (min-width:1280px){.opt-stage{grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}.opt-stage .oprd-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
#options [data-opt-say]{margin:12px 0 8px;max-width:110ch}#options [data-opt-say] p{margin:0 0 6px;font-size:16px;line-height:1.5;color:var(--tx)}#options [data-opt-say] .opt-say2{font-size:14.5px;color:var(--tx2)}#options [data-opt-lead] .pp-line{margin:10px 0 12px}#options [data-opt-hand] .pp-hand{margin:12px 0 4px}
#opt-mkt-bar [data-opt-linked]{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0}#opt-mkt-bar .opt-how>summary{cursor:pointer;color:var(--tx3);font-size:11.5px}#opt-mkt-bar .opt-how[open]{flex-basis:100%}
@media (min-width:1100px){#opt-mkt-bar .omb-spot{max-width:350px}}`;
if (typeof document !== 'undefined' && !document.getElementById('optionsLeadCss')) { const st = document.createElement('style'); st.id = 'optionsLeadCss'; st.textContent = CSS; document.head?.appendChild(st); }
