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

// ---------------------------------------------------------------------------------------------------------------------
// THE WHOLE BOARD, NOT EIGHT TOPICS. Owner, 2026-12-14: "not just the french but all sorts of events which may impact the
// markets". The pinned TOPICS above were a watch list for G10 politics; the open board on 2026-12-14 held 1,500+ live
// events, and the macro ones among them were far bigger than the pinned list: $57m on how many Fed cuts in 2026, $84m on a
// US strike on Iran, $19m on Hormuz traffic returning to normal, $49m on a Taiwan invasion, plus direct price questions on
// crude and on gold. So the board is DISCOVERED, and the pinned topics stay only as a floor that never drops off.
//
// HOW IT IS KEPT HONEST, given a model is doing the sorting:
//   1. Noise is dropped by rule, not by judgement (sport, culture, celebrity, crypto price milestones: DROP / DROP_RX).
//   2. Every kept event is matched to a STORY by a hand-written regex. A story is the thing a desk would name in a
//      sentence. This matters more than it sounds: on 2026-12-14 the board held 73 separate Iran events, which are one
//      story, and ranked by volume alone they would have been the whole board.
//   3. What a story BEARS ON, and why, is written by hand in BEARS. A classifier may decide that an event is about Iran.
//      It does not get to decide what Iran means for the euro. Anything unmatched is dropped, not guessed at.
//   4. The number that reaches a reader is the CHANGE, not the level (see `movers`).

/** The stories, in order: the first whose regex matches the title and tags wins, so put the narrower ones first
 *  (Hormuz before Iran: a shipping-lane question is a supply story even when Iran is in its title). */
export const STORIES = [
  { key: 'hormuz', say: 'Hormuz and the shipping lanes', re: /\b(hormuz|bab el-?mandeb|tanker|blockade|shipping lane|suez)\b/i },
  { key: 'iran', say: 'Iran: strikes, the regime and the nuclear file', re: /\b(iran|iranian|khamenei|pahlavi|tehran|kharg)\b/i },
  { key: 'russia-ukraine', say: 'Russia, Ukraine and NATO', re: /\b(russia|russian|ukrain|putin|zelensk|crimea|nato|kremlin)\b/i },
  { key: 'venezuela', say: 'Venezuela', re: /\b(venezuela|maduro|machado|caracas)\b/i },
  { key: 'china-taiwan', say: 'China and Taiwan', re: /\b(china|chinese|taiwan|xi jinping|beijing)\b/i },
  { key: 'israel-gaza', say: 'Israel, Gaza and Lebanon', re: /\b(israel|gaza|hamas|hezbollah|lebanon|houthi)\b/i },
  { key: 'us-fed', say: 'The Fed', re: /\b(fed\b|fomc|federal reserve|powell|warsh|rate cut|rate hike|interest rate|basis points)\b/i },
  { key: 'us-fiscal', say: 'US fiscal and the data flow', re: /\b(government shutdown|shutdown|debt ceiling|appropriat|omnibus|default on (its|the|us) debt)\b/i },
  { key: 'trade', say: 'Trade and tariffs', re: /\b(tariff|trade (deal|war|agreement)|usmca|export ban|duty rate|section 232)\b/i },
  { key: 'growth', say: 'Growth and inflation', re: /\b(recession|inflation|cpi\b|gdp\b|unemployment|payroll|jobs report|stagflation)\b/i },
  { key: 'us-politics', say: 'US politics', re: /\b(trump|vance|congress|senate|midterm|impeach|supreme court|cabinet|insurrection|approval rating|democratic (presidential|nominee)|republican (presidential|nominee)|speaker of the house|presidential election winner)\b/i },
  { key: 'france', say: 'France', re: /\b(france|french|macron|le pen|bardella|lecornu|m[ée]lenchon)\b/i },
  { key: 'uk', say: 'The UK', re: /\b(uk\b|united kingdom|britain|british|starmer|farage|reform uk|downing street|gilt)\b/i },
  { key: 'germany', say: 'Germany', re: /\b(germany|german|chancellor|merz|bundestag)\b/i },
  { key: 'japan', say: 'Japan', re: /\b(japan|japanese|bank of japan|\bboj\b|\byen\b)\b/i },
  { key: 'energy', say: 'Oil and gas supply', re: /\b(oil|crude|wti\b|brent|opec|diesel|natural gas|\blng\b|refiner|gasoline)\b/i },
  { key: 'metals', say: 'Gold', re: /\b(gold|silver|bullion)\b/i },
  { key: 'ai-equity', say: 'AI and the equity cycle', re: /\b(ai bubble|largest company|nvidia|openai|anthropic|data cent|\bipo\b|circuit breaker|s&p ?500|nasdaq|market crash|bear market)\b/i },
];

/** What each story bears on, and why. WRITTEN BY HAND, and the reason the sweep is allowed to run at all: the machine
 *  finds the market, a person says what it means. `on` names the desk's own instrument families. A story with no entry
 *  here is dropped from the board, so adding a story is a deliberate act. */
export const BEARS = {
  hormuz: { on: ['OIL', 'GOLD', 'JPY'], why: 'About a fifth of seaborne crude passes Hormuz: a closure is the shortest route there is from a headline to an oil price, and from there to the havens.' },
  iran: { on: ['OIL', 'GOLD'], why: 'Iran is a supply story first. Strikes, a change of regime or a nuclear deal move the crude risk premium, and gold with it.' },
  'russia-ukraine': { on: ['EUR', 'OIL', 'GOLD'], why: 'Europe pays this war in energy prices and defence budgets; a NATO clash is the euro\'s tail risk rather than a slow fundamental.' },
  venezuela: { on: ['OIL'], why: 'Venezuelan supply, and US action against it, is a crude story and a heavy-barrel one specifically.' },
  'china-taiwan': { on: ['AUD', 'JPY', 'indices', 'GOLD'], why: 'A Taiwan clash is the one event that would reprice Asian risk, the semiconductor chain and the yen at the same time.' },
  'israel-gaza': { on: ['OIL', 'GOLD'], why: 'Regional escalation reaches markets through crude and the safe havens, not through the growth data.' },
  // `held` names a core dataset that already covers this story from a DEEPER market. Checked on 2026-12-14: Polymarket
  // put the January 2027 FOMC at an 80% chance of a 25bp hike and March at 56%; our own ZQ fed funds strip (core
  // cb-pricing, from the laptop's IBKR feed) had the same meetings at +22bp and +17.7bp, which is 88% and 71% of a hike.
  // They agree, and the futures strip is the better instrument: continuous, regulated and far deeper. So a `held` story is
  // never presented as news. What Polymarket has that we hold nowhere else is the UNSCHEDULED risk below it.
  'us-fed': { on: ['USD', 'indices', 'GOLD'], held: 'cb-pricing', why: 'The path of the funds rate is the largest standing input to the dollar, and gold trades the real rate off it. Our ZQ strip prices the same meetings more finely: read this as a cross-check, not as new information.' },
  'us-fiscal': { on: ['USD'], why: 'A shutdown stops the data the whole desk reads, and has moved the dollar and the front end on its own.' },
  trade: { on: ['USD', 'indices', 'AUD'], why: 'A tariff is a price shock and a growth shock at once, and it lands first on the dollar bloc and the open economies.' },
  growth: { on: ['USD', 'indices'], why: 'The cycle question sitting behind every rate path: the crowd\'s odds on a recession or an inflation print.' },
  'us-politics': { on: ['USD', 'indices'], why: 'Who holds Congress and the cabinet sets tax, tariffs and who is appointed to the Fed.' },
  france: { on: ['EUR'], why: 'France is the euro area\'s second economy and its politics have moved the OAT-Bund spread before: a shift in who is likely to govern is a shift in the fiscal risk priced into the euro.' },
  uk: { on: ['GBP'], why: 'UK politics prices through gilts and sterling together: 2022 is the reason a fiscal event in London is an FX event.' },
  germany: { on: ['EUR'], why: 'Germany sets the bloc\'s fiscal stance: how much borrowing and defence spending the whole euro area does.' },
  japan: { on: ['JPY'], held: 'cb-pricing', why: 'The yen trades on whether a government leans on the Bank of Japan to stay easy. BoJ meetings are priced in our own strips too; the political half (who leads, and what they demand of the bank) is not.' },
  energy: { on: ['OIL', 'CAD'], why: 'A direct question on the price or the supply of crude and gas.' },
  metals: { on: ['GOLD'], why: 'A direct price question on the metal the desk trades.' },
  'ai-equity': { on: ['indices'], why: 'The index is an AI-capex trade: what the crowd pays on that cycle is close to what it pays on the index.' },
};

/** Dropped by rule before anything else is asked. Sport and culture are most of the board by event count; the crypto and
 *  AI-rental price ladders are dropped because a "will X hit $150k" rung is a price target, not an event risk. */
export const DROP_TAGS = /^(sports?|soccer|nfl|nba|mlb|nhl|ucl|champions league|epl|la ?liga|mls|football|basketball|baseball|hockey|tennis|golf|f1|boxing|ufc|olympics|culture|movies|tv|music|awards|celebrity|aliens|netflix|gaming|esports|rookie of the year|super ?bowl|team futures|nfl gameday|ucl matchday|weather|pandemics|space|crypto|crypto prices|bitcoin|ethereum|pre-market|fdv)$/i;
export const DROP_RX = /\b(champion|super ?bowl|world cup|rookie|grossing movie|stranger things|jesus christ|aliens exist|album|oscar|grammy|emmy|\bmvp\b|playoff|gameday|hottest year|measles|hantavirus|pandemic|starship|epstein|maxwell|andrew tate|prince andrew|bitcoin|ethereum|satoshi|stablecoin|metamask|opensea|token launch|what price will|hit \$?[\d.]+k? (by|in)|all[- ]time high by|fdv above|rental price|mayor of|governing mayor|city council|borough|state senate|school board)\b/i;

/** Under these a price is an artefact, not an opinion: shown, marked thin, never spoken. `minBoardVolume` is the floor for
 *  a discovered event (higher than a pinned one: a pinned topic is on the board because we asked for it). */
export const LIQUID = { minEventVolume: 50_000, minVolume: 5_000, maxSpread: 0.05, minBoardVolume: 250_000, minLeadVolume: 50_000 };

/**
 * A row whose dearest live rung is at or above this is SETTLED: the answer is known and the market is waiting out the
 * clock. Found on 2026-12-14 by reading the board a day after it went live: of 31 rows, "How many Fed rate cuts in 2026?"
 * sat at 99.5% on zero, "Bank of Japan Decision in December?" at 99.8% on a hike and "Largest Company end of December
 * 2026?" at 98.6% on Apple. Each took a slot on a 31-row board and told the desk nothing it did not know. A settled row is
 * still marked rather than deleted, because a pinned watch list legitimately shows one; the discovered board drops it.
 */
export const SETTLED_P = 0.97;

/** Below this a price is a TAIL: the honest reading is "the crowd pays almost nothing for this", not "the crowd expects". */
export const TAIL_P = 0.05;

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
 * A rung label as a timestamp, or null. NEVER use bare Date.parse here: V8 accepts arbitrary strings on an
 * implementation-specific path, and on 2026-12-14 `Date.parse("Above 4.5%")` returned a valid 2001 timestamp, which made
 * every inflation BUCKET ladder read as a ladder of dates. A year-less label ("December 31") also parses as 2001, so the
 * year is resolved to whichever of this year or next puts the date nearest `now`.
 */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export function rungDate(label, now = Date.now()) {
  const t = String(label ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) { const v = Date.parse(`${t}T00:00:00Z`); return Number.isFinite(v) ? v : null; }
  const m = /^([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?$/i.exec(t);
  if (!m) return null;
  const mi = MONTHS.findIndex(x => x.startsWith(m[1].toLowerCase()));
  const day = Number(m[2]);
  if (mi < 0 || !(day >= 1 && day <= 31)) return null;
  if (m[3]) return Date.UTC(Number(m[3]), mi, day);
  const y = new Date(now).getUTCFullYear();
  const cand = [Date.UTC(y - 1, mi, day), Date.UTC(y, mi, day), Date.UTC(y + 1, mi, day)];
  return cand.sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
}

/**
 * A rung label as a NUMBER on a scale, or null: "Above 4.5%", "Below 3%", "↑$5,000", "↓ $3,000", "2 (50 bps)", ">40-50%".
 *
 * This is the third rung shape, and it was missing. A date ladder ("by December 31") and a field of candidates ("Le Pen")
 * were both handled; a LEVEL ladder was read as a field, which ranks it by price, and on 2026-12-14 that produced two rows
 * a desk would have been right to distrust: "How high will inflation get in 2026?" led with "Above 10%" (at 1.4%, the
 * dearest of five dead rungs) and "What will Gold (GC) hit by end of December?" led with "↓ $3,000" at 1.0%. Both read as
 * the crowd's expectation and were the exact opposite: the highest price among rungs the year had already ruled out.
 *
 * Only the magnitude is returned, for ordering. A comparator is required, or a bracketed unit as the count buckets use
 * ("0 (0 bps)"), so that a candidate called "John 3:16" or a year in a title is not mistaken for a level.
 */
export function rungLevel(label) {
  const t = String(label ?? '').trim();
  if (rungDate(t) != null) return null;                                    // a date is a date; the date ladder owns it
  const m = /^(above|below|under|over|at least|at most|more than|less than|[↑↓><≥≤+-])\s*\$?\s*([\d,]+(?:\.\d+)?)/i.exec(t)
    || /^\$?\s*([\d,]+(?:\.\d+)?)\s*(?:\([^)]*\)|%|k|m|bn|bps)/i.exec(t);
  if (!m) return null;
  const v = Number(String(m[2] ?? m[1]).replace(/,/g, ''));
  return Number.isFinite(v) ? v : null;
}

/**
 * A Polymarket event, as the page and the desk read it: the topic it answers, how much has traded on it, and its outcomes
 * biggest first. `top` keeps the leaders; the rest are summed into `othersP` so the probabilities still account for the
 * whole event rather than quietly dropping the tail.
 */
export function normalise(ev, topic = null, { top = 6, now = Date.now() } = {}) {
  if (!ev) return null;
  const all = (ev.markets ?? []).filter(m => m && m.closed !== true && m.closed !== 'True' && m.archived !== true)
    .map(outcomeOf).filter(Boolean);
  // THE GATE COMES FIRST. A big event carries dozens of markets nobody has ever traded, and an untraded market quotes
  // 0.50 with a one-dollar spread. Ranked by price alone those artefacts sit on top: on 2026-12-14 the French event put
  // "Other 50%" and two placeholder candidates above Le Pen at 42%. So the outcomes shown are the ones with a real book,
  // and the rest are counted, not listed: there is nothing to say about a price nobody has paid.
  const live = all.filter(o => !o.thin).sort((a, b) => b.p - a.p);
  const vol = num(ev.volume), liq = num(ev.liquidity);
  let kept = live.slice(0, top), rest = live.slice(top);
  // A LADDER OF DEADLINES reads differently from a field of candidates. The topic says which it expects, but the event
  // picked may not be the one pinned, so the shape is also read off the data: two or more live rungs whose every label is
  // a date is a ladder whatever the topic says.
  //
  // The rungs are read over EVERY live outcome, not the six kept for display. A top-six-by-price cut throws away exactly
  // the rungs that matter: checked on 2026-12-14, the Israel-Iran ceasefire ladder had eleven live rungs and its six
  // dearest were all the near dates at 96% to 99.6%, about to expire, while the informative rung was the furthest date.
  //
  // WHICH RUNG LEADS. A ladder runs in one of two directions and the data does not say which: "happens BY date X" rises
  // with the date, "continues THROUGH date X" falls with it. So the rung picked is the one CLOSEST TO EVEN ODDS, which is
  // the rung the crowd is least sure about and reads naturally either way, deepest book breaking a tie. The old rule took
  // the nearest rung in doubt, which on a "continues through" ladder picks one expiring tomorrow at 99.6%.
  const rungsOf = f => live.map(o => ({ o, t: f(o.name, now) })).filter(x => Number.isFinite(x.t)).sort((a, b) => a.t - b.t);
  const datedAll = rungsOf(rungDate);
  // A MAJORITY of dated rungs, not all of them: a real ladder often carries one "Other" or one named rung alongside the
  // dates, and requiring every label to be a date made those events read as a field of candidates, so the row said
  // "prices December 31 at 3%" instead of "a 3% chance by December 31".
  // A MAJORITY of dated rungs, and ONE IS ENOUGH. A ladder expires rung by rung, so by the time a desk reads it most are
  // closed and the live remainder is often a single date: "NATO x Russia military clash by...?" had eight rungs and one
  // still open on 2026-12-14. Requiring two made those read as a field of candidates, so the row said "prices December 31
  // at 3%" rather than "a 3% chance by December 31". A "yes"/candidate label is not a date, so this stays off those.
  const ladder = (topic?.kind === 'when' || (datedAll.length >= 1 && datedAll.length >= live.length * 0.6)) && datedAll.length > 0;
  // THE DEEPEST RUNG THAT IS STILL IN DOUBT, and failing that the deepest rung at all. Depth has to come before
  // uncertainty: the US-shutdown ladder on 2026-12-14 held $466k on this month's rung and $16k on a 2027 one, and ranking
  // by uncertainty alone handed the headline to the $16k book. When nothing is in doubt the deepest rung is still the
  // honest answer — "a <1% chance by December 31, down 24.6 points in a week" is the news that the December shutdown came
  // off the board, which is exactly what a desk wants to hear.
  // A LEVEL LADDER ("Above 4.5%", "↑$5,000") is read the same way, on the same majority rule, but only when it is not
  // already a date ladder: both shapes are ordered by their own scale, and only the field of candidates is ordered by price.
  const levelAll = ladder ? [] : rungsOf(rungLevel);
  const level = !ladder && levelAll.length >= 1 && levelAll.length >= live.length * 0.6;
  const rungs = ladder ? datedAll : level ? levelAll : [];
  const byDepth = (a, b) => (b.o.volume ?? 0) - (a.o.volume ?? 0);
  const deep = rungs.filter(x => (x.o.volume ?? 0) >= LIQUID.minLeadVolume);
  const doubt = deep.filter(x => x.o.p >= TAIL_P && x.o.p <= 0.95);
  const pick = [...doubt].sort(byDepth)[0] ?? [...deep].sort(byDepth)[0] ?? [...rungs].sort(byDepth)[0];
  const lead = rungs.length ? (pick?.o ?? null) : (kept[0] ?? null);
  // a ladder is shown on its own scale: dates in order read as a schedule, levels in order as a scale; either of them
  // ranked by price reads as nothing at all
  if (rungs.length) kept = rungs.slice(0, top).map(x => x.o);
  // SETTLED: the dearest live rung is at or above SETTLED_P, so the question is answered and the row is waiting out the
  // clock. SPENT: a level ladder with no rung left in doubt, which means the calendar has answered it — unlike a date
  // ladder, where a near-zero tail is itself the news ("the December shutdown came off the board, down 24.6 in a week").
  // SETTLED is read off THE RUNG THAT LEADS, not the dearest outcome on the event. A date ladder always carries near rungs
  // at ~100% — the Israel-Iran ceasefire held December 15 at 99.6% while the rung the row is actually about, December 31,
  // sat at 90.5% — so "dearest outcome >= 0.97" would have retired every live ladder on the board. Caught by the route test.
  const topP = lead?.p ?? null;
  return {
    key: topic?.key ?? ev.slug, kind: ladder ? 'when' : level ? 'level' : 'who', ccy: topic?.ccy ?? null, say: topic?.say ?? ev.title, why: topic?.why ?? null,
    title: ev.title ?? null, slug: ev.slug ?? null, endDate: ev.endDate ?? null,
    volume: fin(vol) ? Math.round(vol) : null, liquidity: fin(liq) ? Math.round(liq) : null,
    nOutcomes: all.length, nLive: live.length, outcomes: kept, othersP: rest.length ? r4(rest.reduce((t, o) => t + o.p, 0)) : null,
    lead, thin: !(fin(vol) && vol >= LIQUID.minEventVolume) || !lead,
    settled: fin(topP) && topP >= SETTLED_P, spent: level && !doubt.length && !rungs.some(x => x.o.p >= TAIL_P),
    tail: !!lead && fin(lead.p) && lead.p < TAIL_P,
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
 * Which story a raw Polymarket event belongs to, and what that story bears on. null when it is noise, when no story
 * matches, or when the matched story has no hand-written BEARS entry (an unmapped story is dropped, never guessed at).
 */
export function classify(ev) {
  if (!ev) return null;
  const tags = (ev.tags ?? []).map(t => String(t?.label ?? t?.slug ?? ''));
  const title = String(ev.title ?? '');
  if (tags.some(t => DROP_TAGS.test(t)) || DROP_RX.test(title)) return null;
  const hay = `${title} ${tags.join(' ')}`;
  const st = STORIES.find(s => s.re.test(hay));
  const b = st ? BEARS[st.key] : null;
  return st && b ? { story: st.key, say: st.say, on: b.on, why: b.why, held: b.held ?? null } : null;
}

/**
 * The discovered board: every open event the sweep keeps, biggest book first, at most `cap` per story.
 *
 * The cap is the point of this function. On 2026-12-14 the open board held 73 Iran events and 63 US-politics ones, and
 * ranked by volume alone the board would have been those two stories and nothing else. One deep book per story says the
 * same thing and leaves room for the other sixteen.
 */
/**
 * A VOTE: a row that is an election rather than a standing risk, with the date its market settles on and how far off it is.
 *
 * WHY THIS IS SEPARATE FROM EVERYTHING ELSE (owner, 2026-12-14: "what about the presidential elections etc and the impact
 * of those like the french markets as my example"). An election is the one political event that is both dated and far off,
 * and the desk could see neither half of that:
 *
 *   - `js/core/catalysts.js` reads the week's economic calendar and keeps what falls inside 20 sessions. A vote in April
 *     2027 is 90-odd sessions out, so it is not in the window on any day until four weeks before, by which time the
 *     positioning that matters has been on for months.
 *   - Our calendar does not hold it anyway. `calendar_events.csv` has 102,760 rows and 28 of them mention an election: US
 *     and UK only, no French, German, Japanese, Italian or Canadian vote in twenty years of data, and every one of the 28
 *     is tiered `Standard`, the lowest of the three, so even the ones we have rank below a routine Moderate print. The
 *     forward file holds exactly one (a Spanish general election). The live feed rates Nasdaq rows against ForexFactory's
 *     names and drops what it cannot match.
 *
 * So on 2026-12-14 the Polymarket board was the only place in the whole model that knew a French presidential election was
 * coming. That is the gap this fills, and it is a DATE gap, not a probability one: the board supplies the date and the
 * field, and nothing here claims to know what a given winner would do to the euro.
 *
 * `by` is the market's own resolution date from the source, NOT the date of the vote. For the French event those are close
 * (resolves 2027-04-19; the source's description says the vote is "expected to be held around April 2027"), but they are
 * not the same thing and this never calls it a vote date.
 */
export const ELECTION_RX = /\b(presidential election|general election|parliamentary election|legislative election|federal election|election winner|presidential nominee|snap election|election called|second round|runoff)\b/i;

export function voteOf(row, now = Date.now()) {
  if (!row || !ELECTION_RX.test(String(row.title ?? row.say ?? ''))) return null;
  // A FIELD OF CANDIDATES ONLY. "UK election called by...?" matches the words and is not a vote: it is a date ladder on
  // the RISK of one being called, and read as a vote its field came out as "December 31, 2026 4%", a deadline dressed as
  // a candidate. The risk of a snap election is undated risk and belongs in the other half, which is where it now stays.
  if (row.kind && row.kind !== 'who') return null;
  const by = Date.parse(String(row.endDate ?? ''));
  if (!Number.isFinite(by)) return null;
  return { by: new Date(by).toISOString().slice(0, 10), days: Math.round((by - now) / 864e5), note: 'market resolution date, not the date of the vote' };
}

/**
 * The DATED half of the political board: the elections on it, furthest-out first by date, each with its field.
 *
 * This is the third category the desk carries, and the three are deliberately kept apart: scheduled releases inside 20
 * sessions (`events`, which size the expected range), undated risk (`unscheduled`, a standing tail that has or has not
 * re-priced), and this — dated, months out, and nowhere near a release-day multiplier. Like `unscheduled` it stays out of
 * `byCcy` and the high/medium counts.
 */
export function scheduled(rows, { now = Date.now(), horizonDays = 900, top = 3 } = {}) {
  const votes = (rows ?? [])
    .filter(r => r?.lead && !r.thin && r.vote && r.vote.days >= -7 && r.vote.days <= horizonDays)
    .map(r => ({
      // the TITLE, not the story: two US 2028 markets (the nominee race and the election itself) are both `us-politics`,
      // and labelled by story they read as the same vote listed twice
      key: r.key, story: r.story, say: r.title ?? r.storySay ?? r.say, title: r.title, by: r.vote.by, days: r.vote.days,
      on: r.on ?? [], volume: r.volume, why: r.why,
      field: (r.outcomes ?? []).slice(0, top).map(o => ({ name: o.name, p: o.p, d7: o.d7 })),
    }))
    .sort((a, b) => a.days - b.days);
  const one = v => `${v.say} (${v.days} days, by ${v.by}): ${v.field.map(f => `${f.name} ${pctOf(f.p)}`).join(', ')}${v.on.length ? `, bears on ${v.on.join('/')}` : ''}`;
  const line = votes.length
    ? `Dated political risk, beyond the release window: ${votes.map(one).join('; ')}. The field is what a crowd pays, not a forecast, and nothing here says what a given winner would do to the market named.`
    : '';
  return { line, nVotes: votes.length, votes, horizonDays };
}

export function sweep(events, { cap = 2, floor = LIQUID.minBoardVolume, top = 6, now = Date.now() } = {}) {
  const rows = [];
  for (const ev of events ?? []) {
    if (!ev || ev.closed === true || ev.closed === 'True' || ev.archived === true) continue;
    if ((num(ev.volume) ?? 0) < floor) continue;
    const c = classify(ev);
    if (!c) continue;
    const row = normalise(ev, { key: ev.slug, ccy: null, say: ev.title ?? c.say, why: c.why }, { top, now });
    if (!row?.lead || row.thin) continue;                       // no live book: nothing has been paid, so there is no view
    if (row.settled || row.spent) continue;                     // the answer is already known: a slot spent saying nothing
    rows.push({ ...row, story: c.story, storySay: c.say, on: c.on, held: c.held, pinned: false, vote: voteOf(row, now) });
  }
  return capStories(rows, cap);
}

/** The deepest `cap` books per story, biggest first. Split out so a sweep can run PAGE BY PAGE and cap once at the end:
 *  a 100-event page of the Polymarket board is about 8.6 MB, and holding six of them to sort them cost this server its
 *  memory the last time something did that (project_railway_memory_malloc). */
export function capStories(rows, cap = 2) {
  const out = [...(rows ?? [])].sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0));
  const n = new Map();
  return out.filter(r => { const k = n.get(r.story) ?? 0; if (k >= cap) return false; n.set(r.story, k + 1); return true; });
}

/**
 * What the crowd RE-PRICED, which is the only part of this feed that carries news. A level is mostly a standing fact
 * about a country; a change is something having happened. `d1` is the day's move in percentage points, `d7` the week's.
 */
export function movers(rows, { minD1 = 3, minD7 = 5, n = 6, minLeadVolume = 250_000 } = {}) {
  // The floor is on the LEADER'S OWN book, not the event's. An event can have $600k across its rungs and $20k on the rung
  // that jumped; a 4-point day on $20k is two people trading, not the crowd changing its mind.
  const live = (rows ?? []).filter(r => r?.lead && !r.thin && (r.lead.volume ?? 0) >= minLeadVolume);
  return live.filter(r => (fin(r.lead.d1) && Math.abs(r.lead.d1) >= minD1) || (fin(r.lead.d7) && Math.abs(r.lead.d7) >= minD7))
    .map(r => ({ ...r, move: biggestMove(r.lead) })).sort((a, b) => Math.abs(b.move.v) - Math.abs(a.move.v)).slice(0, n);
}

/** Whichever of the day's or the week's move is the larger, with the window it belongs to, so a row never claims a week's
 *  re-pricing while quoting a day's number. A week is compared on half weight: 5 points over a week is a day's 2.5. */
export function biggestMove(lead) {
  const d1 = fin(lead?.d1) ? lead.d1 : null, d7 = fin(lead?.d7) ? lead.d7 : null;
  if (d1 == null && d7 == null) return { v: 0, over: null };
  if (d7 == null || (d1 != null && Math.abs(d1) >= Math.abs(d7) / 2)) return { v: d1, over: 'day' };
  return { v: d7, over: 'week' };
}

/**
 * The board as the core's catalysts engine reads it: the UNSCHEDULED risk, grouped by what each story bears on.
 *
 * Scheduled catalysts have a date and a consensus, so they can be sized. These cannot: nothing says when a strike or a
 * resignation happens, which is exactly why they sit in their own block and never join the release counts that drive the
 * expected range. The `moved` list is what to actually read; `standing` is the rest, there so a reader can see the level
 * a change happened from.
 */
export function unscheduled(rows, { minD7 = 5, minD1 = 3 } = {}) {
  const live = (rows ?? []).filter(r => r?.lead && !r.thin);
  const mv = movers(live, { minD1, minD7, n: 99 });
  const mvK = new Set(mv.map(r => r.key));
  const byMarket = {};
  for (const r of live) for (const m of r.on ?? []) {
    (byMarket[m] ??= { moved: [], standing: [] })[mvK.has(r.key) ? 'moved' : 'standing']
      .push({ key: r.key, story: r.story, say: r.storySay ?? r.say, title: r.title, p: r.lead.p, name: r.lead.name, d1: r.lead.d1, d7: r.lead.d7, volume: r.volume, held: r.held ?? null, why: r.why });
  }
  for (const v of Object.values(byMarket)) { const by = (a, b) => Math.abs(b.d7 ?? 0) - Math.abs(a.d7 ?? 0); v.moved.sort(by); v.standing.sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)); }
  // A story we already hold from a deeper market (see BEARS.held: the Fed, from our own ZQ strip) is a cross-check, not
  // news, so it is kept off the headline and said separately. The headline is for risk we have no other feed for.
  const own = mv.filter(r => !r.held), xc = mv.filter(r => r.held);
  const one = r => { const m = r.move ?? biggestMove(r.lead); return `${r.storySay ?? r.say} ${pctOf(r.lead.p)} on ${r.lead.name} (${pp(m.v)} in a ${m.over ?? 'day'}, bears on ${(r.on ?? []).join('/')})`; };
  const line = own.length
    ? `Unscheduled risk, by what the crowd re-priced: ${own.slice(0, 3).map(one).join('; ')}. Prices, not forecasts: untested as a predictor of any of these markets.`
    : live.length ? `No unscheduled risk on the board has moved more than ${minD7} points this week (${live.length} live books read).` : '';
  const crossCheck = xc.length ? `Also re-priced, but held better by our own data: ${xc.slice(0, 2).map(r => `${one(r)}, which core ${r.held} prices from futures`).join('; ')}.` : '';
  return { line, crossCheck, nLive: live.length, nMoved: mv.length, byMarket, thresholds: { minD1, minD7 } };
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
