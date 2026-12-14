// js/polymarket.js: what the world is paying for political risk (Polymarket public market data, no key, no cost).
// Pure: the route half is js/polymarketRoutes.js. Owner 2026-12-14: "what the world is thinking of the French elections,
// to analyse and use as a directional edge".
//
// WHAT THIS IS, AND WHAT IT IS NOT. A Polymarket price is a probability the market will pay for: 0.42 on Le Pen means
// traders will pay 42 cents for a contract worth a dollar if she wins. That is a fact about a crowd, not a forecast of the
// euro, and nothing in this file turns one into the other. It is CONTEXT, on the same footing as the Kalshi release odds
// (js/eventOdds.js): a number to read beside a move, never a lean. Whether a jump in a political price explains the next
// day's FX move is a question for a pre-registered study with its own benchmark, and no such study has been run.
//
// THE USABLE NUMBER IS THE CHANGE, NOT THE LEVEL. A level is mostly a standing fact about a country. What can move a
// currency is news, and news shows up as a CHANGE in the priced probability, so every row carries its 1-day, 1-week and
// 1-month move in percentage points beside the level.
//
// LIQUIDITY. Polymarket lists markets with no book at all. A price with a wide spread or no volume is not an opinion, it
// is an artefact, so every row is gated the way the Kalshi odds are: under the floors it is still shown, marked thin, and
// never spoken.

/** The political risk worth watching for G10 FX. `slug` is the event's own id on Polymarket; `query` is the fallback when a
 *  slug is retired, so the list heals itself rather than quietly emptying. `ccy` is the currency the topic bears on, and
 *  `why` is written by hand: a model does not get to guess what a political outcome means for a currency. */
export const TOPICS = [
  { key: 'france-president', kind: 'who', slug: 'next-french-presidential-election', query: 'next french presidential election', ccy: 'EUR',
    say: 'the 2027 French presidential election',
    why: 'France is the euro area\'s second economy and its politics have moved the OAT-Bund spread before: a shift in who is likely to win is a shift in the fiscal and EU-membership risk priced into the euro.' },
  { key: 'france-pm', kind: 'who', slug: null, query: 'next french prime minister', ccy: 'EUR', say: 'who is French prime minister',
    why: 'A government that cannot pass a budget is the live form of French fiscal risk between elections.' },
  { key: 'germany-chancellor', kind: 'who', slug: null, query: 'next chancellor of germany', ccy: 'EUR', say: 'the next German chancellor',
    why: 'Germany sets the euro area\'s fiscal stance; a change of chancellor is a change in how much borrowing and defence spending the bloc does.' },
  { key: 'uk-election', kind: 'when', slug: null, query: 'next uk general election', ccy: 'GBP', say: 'when the next UK general election is held',
    why: 'UK politics prices through gilts and sterling together: the 2022 crisis is the reason a fiscal event in London is an FX event.' },
  { key: 'uk-pm', kind: 'who', slug: null, query: 'next uk prime minister', ccy: 'GBP', say: 'who is UK prime minister',
    why: 'Leadership risk at the Treasury shows up in sterling before it shows up in the data.' },
  { key: 'japan-pm', kind: 'who', slug: null, query: 'next japanese prime minister', ccy: 'JPY', say: 'who is Japanese prime minister',
    why: 'The yen trades on whether a government leans on the Bank of Japan to stay easy.' },
  { key: 'fed-chair', kind: 'who', slug: null, query: 'fed chair', ccy: 'USD', say: 'who runs the Fed',
    why: 'Who runs the Fed is the single largest standing political question for the dollar.' },
  { key: 'us-shutdown', kind: 'when', slug: null, query: 'government shutdown', ccy: 'USD', say: 'a US government shutdown',
    why: 'A shutdown stops the data the whole desk reads, and has moved the dollar and front-end rates on its own.' },
];
// Most of these are open only while the question is: on 2026-12-14 the French presidential market was the one deep live
// book ($204m), the Fed chair, Japanese and UK leadership questions had all resolved and closed, and the UK election and
// German chancellor markets were worth a few thousand dollars. A topic with nothing open reports found:false and comes
// back on its own when a market opens: the list never invents a price to fill a row.

/** Under these a price is an artefact, not an opinion: shown, marked thin, never spoken. */
export const LIQUID = { minEventVolume: 50_000, minVolume: 5_000, maxSpread: 0.05 };

export const POLY_NOTE = 'Polymarket public market data (mid of best bid and ask, in probability). A price is what a crowd will pay, not a forecast of any currency: CONTEXT to read beside a move, never a lean. Thin markets (under $5,000 traded or a spread over 5 points) are shown but never spoken. Untested as a predictor of FX moves — no study has been pre-registered or run.';

const fin = v => typeof v === 'number' && Number.isFinite(v);
const num = v => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const r4 = v => (fin(v) ? Math.round(v * 1e4) / 1e4 : null);
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null);

/** Polymarket serves some fields as JSON inside a string ("[\"Yes\", \"No\"]"). Parse either shape, [] on anything else. */
export function arr(v) {
  if (Array.isArray(v)) return v;
  if (typeof v !== 'string') return [];
  try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
}

/** Mid of best bid and ask in 0..1; null when one side is missing or the book is empty (a 0/1 quote is not a market). */
export function midOf(bid, ask) {
  const b = num(bid), a = num(ask);
  if (!fin(b) || !fin(a) || a <= 0 || b >= 1 || a < b) return null;
  return (b + a) / 2;
}

/** One Polymarket market (a candidate, or a yes/no question) as a row. Price falls back to the last trade when the book is empty. */
export function outcomeOf(m) {
  if (!m) return null;
  const bid = num(m.bestBid), ask = num(m.bestAsk), mid = midOf(bid, ask), last = num(m.lastTradePrice);
  const prices = arr(m.outcomePrices).map(Number), names = arr(m.outcomes);
  // a two-way market's "Yes" price, for an event with no candidate grouping
  const yes = names.length === 2 && fin(prices[0]) ? prices[0] : null;
  const p = mid ?? last ?? yes;
  if (!fin(p)) return null;
  const vol = num(m.volumeNum) ?? num(m.volume), spread = fin(bid) && fin(ask) ? ask - bid : num(m.spread);
  return {
    name: m.groupItemTitle || (names.length === 2 ? 'yes' : m.question) || m.slug || '?',
    question: m.question ?? null, slug: m.slug ?? null, tokenId: arr(m.clobTokenIds)[0] ?? null,
    p: r4(p), bid: r4(bid), ask: r4(ask), spread: r4(spread), fromBook: mid != null,
    volume: fin(vol) ? Math.round(vol) : null, liquidity: fin(num(m.liquidityNum)) ? Math.round(num(m.liquidityNum)) : null,
    // the moves, in PERCENTAGE POINTS of probability: the number a reader can put beside a price move
    d1: r1(num(m.oneDayPriceChange) * 100), d7: r1(num(m.oneWeekPriceChange) * 100), d30: r1(num(m.oneMonthPriceChange) * 100),
    thin: !(fin(vol) && vol >= LIQUID.minVolume) || !(fin(spread) && spread <= LIQUID.maxSpread),
  };
}

/**
 * A Polymarket event, as the page and the desk read it: the topic it answers, how much has traded on it, and its outcomes
 * biggest first. `top` keeps the leaders; the rest are summed into `othersP` so the probabilities still account for the
 * whole event rather than quietly dropping the tail.
 */
export function normalise(ev, topic = null, { top = 6 } = {}) {
  if (!ev) return null;
  const all = (ev.markets ?? []).filter(m => m && m.closed !== true && m.closed !== 'True' && m.archived !== true)
    .map(outcomeOf).filter(Boolean);
  // THE GATE COMES FIRST. A big event carries dozens of markets nobody has ever traded, and an untraded market quotes
  // 0.50 with a one-dollar spread. Ranked by price alone those artefacts sit on top: on 2026-12-14 the French event put
  // "Other 50%" and two placeholder candidates above Le Pen at 42%. So the outcomes shown are the ones with a real book,
  // and the rest are counted, not listed: there is nothing to say about a price nobody has paid.
  const live = all.filter(o => !o.thin).sort((a, b) => b.p - a.p);
  const vol = num(ev.volume), liq = num(ev.liquidity);
  const kept = live.slice(0, top), rest = live.slice(top);
  // A LADDER OF DEADLINES reads differently from a field of candidates. The topic says which it expects, but the event
  // picked may not be the one pinned, so the shape is also read off the data: two or more live rungs whose every label is
  // a date is a ladder whatever the topic says. Its headline is the nearest rung STILL IN DOUBT — the nearest rung alone
  // is usually one about to expire at 0% or 100%, which carries no news, while "32% by 20 March" is a reader's number.
  const dated = kept.map(o => ({ o, t: Date.parse(o.name) })).filter(x => Number.isFinite(x.t)).sort((a, b) => a.t - b.t);
  const ladder = (topic?.kind === 'when' || (kept.length >= 2 && dated.length === kept.length)) && dated.length > 0;
  const open2 = dated.filter(x => x.o.p >= 0.05 && x.o.p <= 0.95);
  const lead = ladder ? (open2[0] ?? dated[0]).o : (kept[0] ?? null);
  return {
    key: topic?.key ?? ev.slug, kind: ladder ? 'when' : 'who', ccy: topic?.ccy ?? null, say: topic?.say ?? ev.title, why: topic?.why ?? null,
    title: ev.title ?? null, slug: ev.slug ?? null, endDate: ev.endDate ?? null,
    volume: fin(vol) ? Math.round(vol) : null, liquidity: fin(liq) ? Math.round(liq) : null,
    nOutcomes: all.length, nLive: live.length, outcomes: kept, othersP: rest.length ? r4(rest.reduce((t, o) => t + o.p, 0)) : null,
    lead, thin: !(fin(vol) && vol >= LIQUID.minEventVolume) || !lead,
  };
}

/** Of several candidate events for a topic, the one to use: open, with markets, most traded. */
export function pickEvent(events, { minVolume = 0 } = {}) {
  const open = (events ?? []).filter(e => e && e.closed !== true && e.closed !== 'True' && e.archived !== true && (e.markets ?? []).length);
  const ok = open.filter(e => (num(e.volume) ?? 0) >= minVolume);
  return (ok.length ? ok : open).sort((a, b) => (num(b.volume) ?? 0) - (num(a.volume) ?? 0))[0] ?? null;
}

const pp = v => `${v > 0 ? '+' : ''}${v.toFixed(1)} point${Math.abs(v) === 1 ? '' : 's'}`;
/** A probability in words. A price of 0.004 is not "0%" and 0.998 is not "100%": a market never says certain. */
const pctOf = p => (p > 0 && p < 0.005 ? '<1%' : p < 1 && p > 0.995 ? '>99%' : `${Math.round(p * 100)}%`);

/**
 * One row in plain words. It states the price, what has changed, and the fact that it is a crowd's price. It never says
 * what the currency will do: the `why` line says why a reader might care, which is a different claim.
 */
export function rowWords(row) {
  if (!row?.lead) return row?.say ? `Nothing is trading on ${row.say} right now.` : '';
  const L = row.lead, pct = pctOf(L.p);
  // the question named is POLYMARKET'S OWN TITLE, not the hand-written label: the label is for the page heading, and only
  // the market's own words can be trusted to say what the price is actually on
  const q = row.title ? ` on "${row.title}"` : '';
  const head = row.kind === 'when' ? `Polymarket prices a ${pct} chance by ${L.name}${q}.` : `Polymarket prices ${L.name} at ${pct}${q}.`;
  const moves = [fin(L.d1) && Math.abs(L.d1) >= 0.5 ? `${pp(L.d1)} in a day` : null, fin(L.d7) && Math.abs(L.d7) >= 0.5 ? `${pp(L.d7)} in a week` : null,
    fin(L.d30) && Math.abs(L.d30) >= 0.5 ? `${pp(L.d30)} in a month` : null].filter(Boolean);
  const mv = moves.length ? ` ${moves.join(', ')}.` : ' Barely moved in a month.';
  const size = fin(row.volume) ? ` $${row.volume >= 1e6 ? `${(row.volume / 1e6).toFixed(1)}m` : `${Math.round(row.volume / 1e3)}k`} traded on the question.` : '';
  const thin = row.thin ? ' Thin: shown for completeness, not to be read as a market view.' : '';
  return head + mv + size + thin;
}

/** The whole board in one line for the desk: the biggest movers by absolute weekly change, thin rows left out. */
export function boardLine(rows, { n = 3, minMove = 2 } = {}) {
  const live = (rows ?? []).filter(r => r?.lead && !r.thin && fin(r.lead.d7));
  const movers = live.filter(r => Math.abs(r.lead.d7) >= minMove).sort((a, b) => Math.abs(b.lead.d7) - Math.abs(a.lead.d7)).slice(0, n);
  if (!movers.length) return live.length ? 'No political-risk price on the watch list has moved more than 2 points this week.' : '';
  return `Political risk, by what the crowd pays: ${movers.map(r => `${pctOf(r.lead.p)} ${r.kind === 'when' ? `by ${r.lead.name}` : `on ${r.lead.name}`} for ${r.say} (${pp(r.lead.d7)} this week)`).join('; ')}. Prices, not forecasts.`;
}

/**
 * A price history into one point per UTC day (the last trade of each day), so a political probability can be joined to a
 * daily FX series. Points come from data-api.polymarket.com/v2/prices-history as [{ timestamp (seconds), price }].
 * Returns [{ date: 'YYYY-MM-DD', p }] ascending, each date once.
 */
export function dailySeries(points) {
  const by = new Map();
  for (const x of points ?? []) {
    const t = num(x?.timestamp), p = num(x?.price);
    if (!fin(t) || !fin(p)) continue;
    const date = new Date(t * 1000).toISOString().slice(0, 10);
    const prev = by.get(date);
    if (!prev || t >= prev.t) by.set(date, { t, p });
  }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, v]) => ({ date, p: r4(v.p) }));
}

/** Day-on-day changes of a daily series, in percentage points: the variable a study would actually use. */
export function dailyMoves(series) {
  const out = [];
  for (let i = 1; i < (series?.length ?? 0); i++) {
    const a = series[i - 1], b = series[i];
    if (fin(a?.p) && fin(b?.p)) out.push({ date: b.date, p: b.p, dp: r1((b.p - a.p) * 100) });
  }
  return out;
}
