/**
 * The chain, today — Tier-1 brick.
 *
 * The textbook macro chain, one link at a time, with today's measured move at
 * both ends of every link and a verdict: is the link HOLDING (both ends moved,
 * in the direction the textbook says), BROKEN (both moved, the wrong way round),
 * QUIET (at least one end has not moved enough to say anything) or UNMEASURED
 * (a series is missing). The point is not prediction. It is the habit the page
 * exists to build: seeing that oil moved and asking, in order, what it did to
 * inflation expectations, to yields, to the real yield, to the dollar, to gold,
 * to the commodity currencies — and noticing where the textbook stopped working,
 * to look at first. Breaks are ordinary: over 709 past days the 20-session board had two on the median day and none on only one day in five (review 2026-12-25).
 *
 * Every input is a 20-session change (via seriesDeltas: sessions on a daily
 * series, calendar days on a slower one — the same rule the macro-change strip
 * uses, so a "20d" here spans what a "20d" there spans). The two ends of a link
 * are judged over a COMMON end date (the earlier of their last prints), so a
 * link never pairs one market's Thanksgiving session with another's Monday. Each node carries a noise floor below which it is "quiet": a
 * 2bp breakeven move is not a move, and a link cannot be judged on it.
 *
 * Pure: no fetch, no DOM. The page builds `vals` and renders; the AI prompt gets
 * the same links as text. Tested in js/macroChain.test.mjs.
 *
 * Evidence: ~ context. It explains; it does not predict. None of these links is
 * a validated signal in this repo, and several textbook links have already been
 * tested null as FORWARD predictors here (yields → FX, project_yield_asset_coupling).
 */

import { seriesDeltas } from './macroChange.js';
import { staleDaily, sessionsBehind } from './marketCalendars.js';

/**
 * WHERE EACH CHIP SITS in the chain graphic (today.html "The chain, today" and the newsletter's chain picture). One layout, read by both.
 * Found by analysis/chain_layout.mjs (simulated annealing on the scorer in js/chainLayout.js): 0 crossing links and 3 lines under an unrelated
 * chip across 32 chips and 35 links (2026-12-24, with the term premium added); the hand-laid layout it replaced had 14 and 16 across 24 chips. The top row, the oil -> inflation -> 10Y -> real-yield spine, kept
 * its place. Add a chip? Re-run the search and keep js/chainLayout.test.mjs green; do not just drop it in a free slot.
 */
export const CHAIN_LAYOUT = {   // [column, row] on a 6-column grid; causes sit left of effects where the links allow
  oil: [0, 0], bei: [1, 0], us10y: [2, 0], real: [3, 0], xlre: [4, 0], smh: [5, 0],
  crack: [1, 1], tp10: [2, 1], spx: [4, 1], nq: [5, 1],
  xle: [0, 2], usdcad: [1, 2], btc: [2, 2], gold: [3, 2], hy: [4, 2], ccc: [5, 2],
  copper: [0, 3], audusd: [1, 3], dxy: [2, 3], funding: [3, 3], vix: [4, 3], emoas: [5, 3],
  gbpusd: [0, 4], emdollar: [1, 4], us2y: [2, 4], usdjpy: [3, 4], move: [4, 4], eurusd: [5, 4],
  giltgap: [0, 5], us30y: [2, 5], jgbgap: [3, 5], bundgap: [5, 5],
};
/** The same chips on a wide page of the Letter: six columns, no line under another chip (CHAIN_LAYOUT has three, which a still picture cannot explain on hover). */
export const CHAIN_LAYOUT_PAGE = {
  smh: [0, 0], emoas: [1, 0], hy: [2, 0], vix: [3, 0], move: [4, 0], jgbgap: [5, 0],
  nq: [0, 1], ccc: [1, 1], spx: [2, 1], funding: [3, 1], usdjpy: [4, 1], us2y: [5, 1],
  xlre: [0, 2], us10y: [1, 2], real: [2, 2], dxy: [3, 2], btc: [4, 2], us30y: [5, 2],
  bei: [0, 3], tp10: [1, 3], gold: [2, 3], audusd: [3, 3], emdollar: [4, 3], giltgap: [5, 3],
  crack: [0, 4], oil: [1, 4], copper: [3, 4], bundgap: [4, 4], gbpusd: [5, 4],
  xle: [0, 5], usdcad: [1, 5], eurusd: [4, 5],
};
/** The same chips on four columns, for a phone (the Helix Letter, js/jarvis/chainMap.js). Found by analysis/chain_layout_tall.mjs: no crossing links, no line under another chip. */
export const CHAIN_LAYOUT_TALL = {
  copper: [0, 0], emdollar: [1, 0], btc: [2, 0],
  audusd: [0, 1], dxy: [1, 1], us2y: [2, 1], us30y: [3, 1],
  usdjpy: [0, 2], funding: [1, 2], gold: [3, 2],
  jgbgap: [0, 3], vix: [1, 3], spx: [2, 3], real: [3, 3],
  move: [0, 4], hy: [1, 4], nq: [2, 4],
  emoas: [0, 5], ccc: [1, 5], smh: [2, 5],
  usdcad: [0, 6],
  oil: [0, 7], bei: [1, 7], us10y: [2, 7], tp10: [3, 7],
  xle: [0, 8], crack: [1, 8], xlre: [2, 8], eurusd: [3, 8],
  gbpusd: [1, 9], giltgap: [2, 9], bundgap: [3, 9],
};

export const CHAIN_WINDOW_DAYS = 20;
// The windows the chain can be read over. The noise floors below are set for 20 days; at 1 and 5
// days they are scaled by sqrt(days/20) (random-walk scaling). That scaling is an assumption, not a
// tested result, and the tested hit-rates quoted in the link texts are 20-day windows only.
export const CHAIN_WINDOWS = [1, 5, 20];
// 'live' is the fourth window: the last COMPLETED daily close to now (js/chainLive.js, /api/chain-live). It takes the
// 1-day floors (sqrt(1/20)), because it is part of a day. A node priced from a bond CFD or an FX basket is IMPLIED
// (approximate, ~1-2bp drift), so an implied bp node never gets a floor under LIVE_MIN_IMPLIED_BP. A node with no live
// price (breakevens, credit, funding...) stays at its last print and a link needing it is NOT JUDGED ('notlive').
export const CHAIN_WINDOW_KEYS = ['live', 1, 5, 20];
export const LIVE_MIN_IMPLIED_BP = 3;
// Live, the dollar is a six-currency basket rebuilt from spot, which swings about 1.6 times as much as the Fed's broad index its floor was set on. At 0.11% the Chain said
// "the dollar has risen" on a day every other page called it flat (31 Dec 2026), so live it needs 0.2%, about half an ordinary day.
export const LIVE_MIN_BASKET_PCT = 0.2;
export const scaledFloor = (node, win = CHAIN_WINDOW_DAYS) => node.floor * Math.sqrt((win === 'live' ? 1 : win) / CHAIN_WINDOW_DAYS);
// While the FX week is shut the Desk Terminal's Live window is the FINAL SESSION (the close before the last one -> the last close), not "since the last close"
// (a zero against itself). The page that fetched that feed says so once here and every sentence below follows; today.html never calls it, so it is unchanged.
let _liveFrozen = false;
export const setLiveFrozen = on => { _liveFrozen = !!on; };
export const isLiveFrozen = () => _liveFrozen;
// 5 and 20 are SESSIONS on a daily series (js/macroChange.js seriesDeltas): say so, so a "20" here is the same 20 Insight counts
const _winWord = w => (w === 'live' ? (_liveFrozen ? 'the last session' : 'the live move') : w === 1 ? '1 day' : `${w} sessions`);
const _over = w => (w === 'live' ? (_liveFrozen ? 'over the last session' : 'since the last close') : `over ${_winWord(w)}`);
const _short = w => (w === 'live' ? (_liveFrozen ? 'last-session' : 'live') : w === 1 ? '1-day' : `${w}-session`);

// unit: how the 20d change is expressed. pct = percent change of a price;
// bp = change in a percent-quoted rate ×100; pt = change in a level.
// floor: the smallest 20d change that counts as "moved".
export const CHAIN_NODES = {
  oil:    { label: 'Oil (WTI)',                       unit: 'pct', floor: 3,   dp: 1, what: 'Front-month crude in dollars. Energy is the first domino: it is in every input cost and every headline inflation print.' },
  bei:    { label: 'Inflation expectations',          unit: 'bp',  floor: 5,   dp: 0, what: 'The 10-year breakeven (T10YIE): nominal yield minus the TIPS real yield. What the bond market is pricing for average inflation over ten years. Tested 2026-09-17: it moves in the SAME window as oil (correlation 0.37 at lag 0, 0.09 at 20 sessions); a quiet breakeven after an oil move is a verdict, not a delay.' },
  us2y:   { label: 'US 2Y yield',                     unit: 'bp',  floor: 8,   dp: 0, what: 'The two-year Treasury yield (DGS2): the market\u2019s vote on what the central bank does over the next couple of years. It moves first, and hardest, on policy.' },
  tp10:   { label: 'Term premium (10Y)',              unit: 'bp',  floor: 8,   dp: 0, what: 'The extra yield investors ask for lending for ten years instead of rolling short bills: supply, deficits and uncertainty, not the Fed path. The Fed\u2019s Kim-Wright model estimate (THREEFYTP10), published about a week late, so its link is judged to its last print. It is one of the two parts of the 10-year yield, so it says WHICH part moved; it is not a separate market.' },
  us30y:  { label: 'US 30Y yield',                    unit: 'bp',  floor: 8,   dp: 0, what: 'The thirty-year (DGS30): the vote on inflation and fiscal credibility over a generation. When it moves against the front end, that is the story.' },
  us10y:  { label: 'US 10Y yield',                    unit: 'bp',  floor: 8,   dp: 0, what: 'The nominal 10-year Treasury yield (DGS10). It is the real yield plus expected inflation, so a move in it always has a cause on one side or the other.' },
  real:   { label: 'Real yield (10Y TIPS)',           unit: 'bp',  floor: 8,   dp: 0, what: 'The inflation-adjusted 10-year (DFII10). The true cost of money. Gold, the dollar and long-duration assets answer to this, not to the nominal.' },
  dxy:    { label: 'Dollar (broad index)',            unit: 'pct', floor: 0.5, dp: 1, what: 'The Fed’s trade-weighted broad dollar (DTWEXBGS). Up = the dollar bought against everything.' },
  gold:   { label: 'Gold',                            unit: 'pct', floor: 2,   dp: 1, what: 'Gold pays nothing, so its textbook enemy is a rising real yield. It rallies into falling real yields, a weaker dollar, or a loss of faith in the people who set rates.' },
  copper: { label: 'Copper',                          unit: 'pct', floor: 3,   dp: 1, what: 'The growth commodity. Up with global demand, down with a growth scare. Reads alongside the commodity currencies.' },
  audusd: { label: 'AUD/USD',                         unit: 'pct', floor: 1,   dp: 1, what: 'The commodity currency the market uses as its China-and-metals proxy. Dollar up or copper down normally means AUD down.' },
  usdcad: { label: 'USD/CAD',                         unit: 'pct', floor: 1,   dp: 1, what: 'Canada exports oil, so dearer oil normally means a stronger CAD, which is USD/CAD DOWN.' },
  usdjpy: { label: 'USD/JPY',                         unit: 'pct', floor: 1,   dp: 1, what: 'The haven pair. Fear normally means the yen is bought — USD/JPY DOWN — as carry trades funded in yen are closed.' },
  vix:    { label: 'Fear gauge (VIX)',                unit: 'pt',  floor: 3,   dp: 1, what: 'S&P 500 implied volatility. The price of insurance against the next 30 days.' },
  hy:     { label: 'Credit spreads (HY)',             unit: 'bp',  floor: 15,  dp: 0, what: 'High-yield OAS: the extra yield junk borrowers pay over Treasuries. Widening = lenders want more compensation = stress.' },
  nq:     { label: 'Growth stocks (Nasdaq)',          unit: 'pct', floor: 2,   dp: 1, what: 'NAS100: the long-duration equity. Its earnings sit far in the future, so a higher real yield discounts them hardest. Tested here 2026-09-17: a Nasdaq DOWN-week widens the next session (~+0.2 ATR); the yield move itself predicts nothing.' },
  spx:    { label: 'Broad stocks (S&P 500)',          unit: 'pct', floor: 2,   dp: 1, what: 'SPX500: the broad, blend-not-growth benchmark. Less duration exposure than the Nasdaq, so it answers to the real yield more slowly and less — which is exactly why it can sit quiet (the "milk in the grocery store" read) while the chain upstream of it is genuinely moving. A quiet SPX does not mean a quiet market; check nq, dxy and gold before concluding nothing is happening. Not yet tested for forward predictability here (nq has been; see above) — a natural next pre-registration, not yet run.' },
  funding: { label: 'Funding (SOFR − floor)',       unit: 'bp',  floor: 5,   dp: 0, what: 'Overnight repo (SOFR) against the rate the Fed pays on reserves — the floor. Cash is plentiful when repo trades a few points under the floor; when it rises through it, someone is paying up for overnight money. The one plumbing number in the chain: funding stress bids the dollar and sells risk, in the textbook. Described, not tested (P1 registered 2026-09-20).' },
  // ── added 2026-10-23 (analysis/chain_candidates.mjs: each one's link is judged in 20-47% of 20-day windows and the textbook holds 83-100% of those) ──
  smh:    { label: 'Semiconductors (SMH)',            unit: 'pct', floor: 5,   dp: 1, what: 'The semiconductor ETF. A handful of chip and AI names carry the Nasdaq, so when this moves a lot, the Nasdaq usually moves with it.' },
  xle:    { label: 'Energy stocks (XLE)',             unit: 'pct', floor: 3,   dp: 1, what: 'US energy companies. Their profits ride the oil price, so they normally follow crude.' },
  xlre:   { label: 'Real-estate stocks (XLRE)',       unit: 'pct', floor: 3,   dp: 1, what: 'US property companies. They borrow heavily and are priced like bonds, so they are sensitive to the 10-year yield.' },
  move:   { label: 'Bond-market fear (MOVE)',         unit: 'pt',  floor: 10,  dp: 0, what: 'The MOVE index: how much bond traders expect Treasury yields to swing. The bond market\u2019s version of the VIX.' },
  ccc:    { label: 'CCC credit spread (riskiest)',    unit: 'bp',  floor: 40,  dp: 0, what: 'The extra yield the riskiest companies (CCC rated) pay over Treasuries. The weakest borrowers feel tight credit first, so this is where stress shows earliest.' },
  emdollar: { label: 'EM currencies (dollar index)',  unit: 'pct', floor: 1,   dp: 1, what: 'The Fed\u2019s dollar index against emerging-market currencies. Up = emerging-market currencies are weaker against the dollar.' },
  emoas:  { label: 'EM credit spread',                unit: 'bp',  floor: 10,  dp: 0, what: 'The extra yield emerging-market companies pay over Treasuries (ICE BofA EM corporate OAS). Widening = lenders are nervous about borrowers outside the US.' },
  // The refiner's margin: fuel prices minus crude, per barrel. Tested 2026-09-21
  // (MD files/CRACK_SPREAD.md): adds to inflation pricing beyond crude (C2).
  crack:  { label: 'Crack spread (3-2-1)',            unit: 'usd', floor: 5,   dp: 0, what: 'What a refiner earns turning three barrels of crude into two of gasoline and one of diesel: ((2 x gasoline + heating oil) x 42 gallons - 3 x WTI) / 3, in dollars a barrel. Normal is $15-25; above $35 is the top tenth of its history. Crude and fuel are two markets: when crude falls but the crack widens, products are tight and the pump price does not follow crude down -- and tested here, the bond market’s inflation pricing does not take the relief either (partial correlation 0.19 after crude; disagreement windows +15bp of breakevens vs agreement).' },
  // The non-US yield legs: each gap is the foreign 10-year minus the Treasury
  // 10-year, in bp, so a rising gap means the foreign market is repricing faster.
  // Tested 2026-09-20 (MD files/NONUS_YIELDS.md): same-window textbook links, no
  // range or direction claim. The gilt link is the weakest on the board.
  giltgap: { label: 'Gilt − UST 10Y gap',           unit: 'bp',  floor: 10,  dp: 0, what: 'The 10-year gilt yield (Bank of England) minus the 10-year Treasury, in bp. Up = UK yields rising faster than US yields. The textbook says that pulls money into sterling; the record here says the pound follows it only 57% of 20-day windows [47-67] -- a coin flip -- and the famous exceptions (the September 2022 mini-budget: gap +45bp in a day, pound -1.3%) are the days the textbook breaks.' },
  bundgap: { label: 'Bund − UST 10Y gap',           unit: 'bp',  floor: 10,  dp: 0, what: 'The 10-year Bund yield (Bundesbank) minus the 10-year Treasury, in bp. Up = German yields rising faster: the ECB repricing, or a Treasury rally the euro area did not join. Holds with EUR/USD in 74% of 20-day windows [64-83], and on the euro’s best and worst days the Bund leg was the one moving (x1.8 and x2.4 the ordinary rate).' },
  jgbgap:  { label: 'JGB − UST 10Y gap',            unit: 'bp',  floor: 8,   dp: 0, what: 'The 10-year JGB yield (Japan MoF) minus the 10-year Treasury, in bp. Up = Japanese yields catching up: the BoJ letting go, or a Treasury rally. The yen leg of USD/JPY -- the strongest same-day link of the three (correlation -0.26) and the carry-unwind channel; holds with USD/JPY in 70% of 20-day windows [60-79].' },
  gbpusd:  { label: 'GBP/USD',                       unit: 'pct', floor: 1,   dp: 1, what: 'The pound. On this board it is the far end of the gilt link only; its dollar leg is the same dollar link every pair carries.' },
  eurusd:  { label: 'EUR/USD',                       unit: 'pct', floor: 1,   dp: 1, what: 'The euro. Here it is the far end of the Bund link; the broad dollar index is mostly euro already, so its dollar leg is not drawn twice.' },
  btc:    { label: 'Bitcoin',                         unit: 'pct', floor: 5,   dp: 1, what: 'Trades most days as a high-beta risk asset and, on the days the dollar story is about credibility, as the last stop on the anti-dollar chain. The loosest link here.' },
};

// Each link: from → to, and the sign the textbook expects between the two moves.
// +1 = they move together, −1 = they move opposite. `holds` is the sentence for a
// link that is holding; `broken` has one sentence per direction of the FROM node,
// because "oil up, breakevens down" and "oil down, breakevens up" are different
// stories. Written to teach the mechanism, never to forecast.
// `short` names the link in three words for summaries. `punch` is the one-line
// version of each read, shown on the row; the full sentence sits behind a click.
// A twelve-row panel of three-line paragraphs was unreadable in practice.
export const CHAIN_LINKS = [
  {
    id: 'oil-bei',
    short: 'oil → inflation pricing',
    punch: { holds: 'Oil is reaching the bond market’s inflation pricing.', up: 'Oil up, inflation pricing flat — the bond market calls the oil move temporary.', down: 'Oil down but inflation pricing up — inflation is coming from somewhere else.' }, from: 'oil', to: 'bei', sign: +1,
    textbook: 'Dearer oil lifts inflation expectations',
    holds: 'Energy is feeding through to what the bond market expects for inflation — the first domino is doing its job.',
    broken: {
      up:   'Oil rose but inflation expectations did not follow. The market is treating the oil move as temporary, or something bigger — a growth scare, a policy stand — is pulling expectations the other way. Tested here: breakevens move with oil in the same window, not after it (only 43% of ±10% oil moves get 5bp of breakeven within 20 sessions), so this is the bond market’s call, not a lag.',
      down: 'Oil fell but inflation expectations rose anyway. Inflation is being priced from somewhere other than energy: wages, tariffs, fiscal, or doubt about the central bank.',
    },
  },
  {
    id: 'bei-us10y',
    short: 'inflation pricing → yields',
    punch: { holds: 'Yields rising with inflation pricing — partly an inflation move.', holdsDown: 'Yields falling with inflation pricing — partly an inflation move.', up: 'Inflation pricing up, yields down — real yields collapsing: the stagflation shape.', down: 'Inflation pricing down, yields up — real yields doing all the work: tighter money.' }, from: 'bei', to: 'us10y', sign: +1,
    textbook: 'Higher expected inflation pushes nominal yields up',
    holds: 'Nominal yields are moving with inflation expectations — the yield move is at least partly an inflation move.',
    broken: {
      up:   'Inflation expectations rose but the 10-year yield fell. Real yields must have fallen by more: the market is pricing easier policy or weaker growth even as it prices more inflation. That is the stagflation shape.',
      down: 'Inflation expectations fell but the 10-year yield rose. Real yields are doing all the work: this is a tighter-money or a term-premium move, not an inflation move.',
    },
  },
  {
    id: 'us10y-real',
    short: 'nominal → real yield',
    punch: { holds: 'Real yields rose with nominal — money is genuinely tighter.', holdsDown: 'Real yields fell with nominal — money is genuinely looser.', up: 'Nominal up, real down — the whole rise is inflation compensation; money is looser.', down: 'Nominal down, real up — money tighter in real terms despite the lower headline.' }, from: 'us10y', to: 'real', sign: +1,
    textbook: 'A nominal yield move is usually mostly a real-yield move',
    holds: 'The real yield moved with the nominal — the market is repricing the cost of money, not just inflation.',
    broken: {
      up:   'Nominal yields rose while real yields fell: the entire rise is inflation compensation. Money is not getting tighter in real terms — it is getting looser, which is why gold and commodities can rally into it.',
      down: 'Nominal yields fell while real yields rose: inflation expectations collapsed faster than yields did. Money is tighter in real terms even as the headline rate falls — a disinflation or growth-scare shape.',
    },
  },
  {
    id: 'us2y-us30y',
    short: 'front end \u2192 long end',
    punch: { holds: 'Long end following the front end \u2014 the curve believes the policy path.', up: '2-year up, 30-year down \u2192 hard flattening: the market thinks tightening bites before inflation does.', down: '2-year down, 30-year up \u2192 bear steepening on easing: credibility, not policy, is being priced.' },
    from: 'us2y', to: 'us30y', sign: +1,
    textbook: 'A front-end repricing pulls the long end with it',
    holds: 'The long end is following the front end \u2014 the whole curve is repricing the policy path, and the market believes it. Front end leading is the policy read; long end leading is the credibility read.',
    broken: {
      up:   'The front end sold off but the long end rallied: a hard flattening. The market thinks the tightening will bite growth, or break something, before it lets inflation through \u2014 the "policy mistake" shape. Dollar-supportive near term, growth-negative after.',
      down: 'The front end rallied but the long end sold off: bear steepening on easing. Investors want MORE compensation to lend long even as policy eases \u2014 fiscal or inflation-credibility doubt. This is the rates-crisis shape: policy easing that the bond market refuses to pass along.',
    },
  },
  {
    id: 'us2y-dxy',
    short: 'Fed path \u2192 dollar',
    punch: { holds: 'Dollar following the front end: the Fed path is being priced in both.', up: 'Two-year up, dollar down \u2192 the rate rise is not attracting money, or other countries\u2019 rates rose more.', down: 'Two-year down, dollar up \u2192 a safety bid, or rates elsewhere fell further.' },
    from: 'us2y', to: 'dxy', sign: +1,
    evidence: ['yields-to-fx-direction'],
    textbook: 'A higher expected Fed path lifts the dollar',
    holds: 'The two-year yield and the dollar moved together: the market is repricing the Fed and the currency is going with it. In 20-session windows since 2021 the two moved the same way in about 80% of those where both moved. That is the same window, not a lead: yields do not call the dollar\u2019s next move in this desk\u2019s tests.',
    broken: {
      up:   'The two-year yield rose but the dollar fell. Either rates elsewhere rose by more (check the Bund, gilt and Japanese gaps) or investors want more for holding dollars, which is a confidence story and not a policy one.',
      down: 'The two-year yield fell but the dollar rose. Money is coming in for safety, or other central banks are being repriced lower still.',
    },
  },
  {
    id: 'tp10-us10y',
    short: 'term premium \u2192 10Y',
    punch: { holds: 'Term premium moved with the 10-year: part of the move is pay for holding long debt.', up: 'Term premium up, 10-year down \u2192 the expected Fed path fell by more.', down: 'Term premium down, 10-year up \u2192 the whole rise is the expected Fed path.' },
    from: 'tp10', to: 'us10y', sign: +1,
    textbook: 'A higher term premium lifts the 10-year yield',
    holds: 'The term premium moved the same way as the 10-year yield, so part of the move is what investors ask for holding long debt: supply, deficits, uncertainty. Expect this link to hold nearly always: the term premium is one of the two parts the model splits the 10-year into. A break is the informative case.',
    broken: {
      up:   'The term premium rose but the 10-year yield fell. The expected Fed path fell by more than the premium rose: a growth or policy move outweighing a supply one.',
      down: 'The term premium fell but the 10-year yield rose. The whole rise is the expected Fed path: the market is repricing policy, not supply or deficits.',
    },
  },
  {
    id: 'real-dxy',
    short: 'real yields → dollar',
    punch: { holds: 'Dollar following real yields — capital is being paid to come in.', holdsDown: 'Dollar following real yields down — capital is being paid less to come in.', up: 'Paid more to hold US assets, still not buying the dollar → risk premium, not carry.', down: 'Real yields down, dollar up → a safety bid, not a yield bid.' }, from: 'real', to: 'dxy', sign: +1,
    textbook: 'Higher real yields pull capital in and lift the dollar',
    holds: 'The dollar is following real yields — the carry version of a rate move. Capital is being paid to come in, and it is coming.',
    holdsDown: 'The dollar is following real yields down — the carry version of a rate move. Capital is being paid less to come in, and the dollar is softer for it.',
    broken: {
      up:   'Real yields rose but the dollar fell. Investors are demanding MORE to hold US assets and still not buying the currency: that is a risk-premium or credibility story, not a carry story. The 2022 gilt shape, on the dollar. Tested here (55 such breaks since 2008): over the next 20 sessions the dollar caught up 47% of the time and fell further 36%; the real yield gave back 40% and rose further 36% — history does not say which leg gives way.',
      down: 'Real yields fell but the dollar rose. Money is buying dollars for safety rather than for yield — the flight-to-quality shape.',
    },
  },
  {
    id: 'real-gold',
    short: 'real yields → gold',
    punch: { holds: 'Gold answering to the real yield, as usual.', up: 'Gold up INTO rising real yields → a bid for money with no counterparty: credibility doubt.', down: 'Real yields down and gold still down → forced selling, or a dollar bid overwhelming it.' }, from: 'real', to: 'gold', sign: -1,
    textbook: 'Higher real yields are gold’s headwind',
    holds: 'Gold is answering to the real yield, as it usually does — the opportunity cost of holding a zero-yield asset is doing the pricing.',
    broken: {
      up:   'Real yields rose and gold rose with them. Someone is paying up for gold despite being paid more to hold Treasuries: that is a bid for an asset with no counterparty — doubt about the currency, the fiscal path, or the people setting rates. The chain’s loudest tell. Tested here (45 such breaks): gold went on to gain 2%+ in 33% of cases and lose 2%+ in 29% — no resolution tendency either way.',
      down: 'Real yields fell but gold fell too. The usual support is there and it is not working — look for forced selling (gold sold to raise cash in a margin squeeze) or a dollar bid strong enough to overwhelm it.',
    },
  },
  {
    id: 'real-nq',
    short: 'real yields \u2192 growth stocks',
    punch: { holds: 'Growth stocks answering to the discount rate, as the textbook says.', up: 'Real yields up, Nasdaq up anyway \u2192 earnings or financing outrunning the discount rate; paying to ignore rates.', down: 'Real yields down, Nasdaq down \u2192 growth scare: rates fall because earnings will, not because money is easier.' },
    from: 'real', to: 'nq', sign: -1,
    textbook: 'Higher real yields hit growth stocks hardest',
    holds: 'Growth stocks are answering to the real yield \u2014 the discount rate is doing the pricing. Tested 2026-09-17 (analysis/growth_vs_yields_study.mjs): what this link does NEXT is nothing \u2014 a Nasdaq down-week widens the following session on its own, and the yield leg adds nothing to that. Read it as description.',
    broken: {
      up:   'Real yields rose and Nasdaq rose with them. The long-duration equity is ignoring its discount rate: either earnings and the financing story are beating it, or the rally is on borrowed time. Which one is a judgment; the break itself is a fact.',
      down: 'Real yields fell and Nasdaq fell too. Money got cheaper and growth stocks did not care \u2014 rates are falling because growth is expected to, the growth-scare shape. Watch credit and copper for confirmation.',
    },
  },
  {
    id: 'real-spx',
    short: 'real yields \u2192 broad stocks',
    punch: { holds: 'The broad market answering to the discount rate too, just more quietly.', up: 'Real yields up, SPX up anyway \u2192 earnings outrunning the discount rate across the whole index, not just growth.', down: 'Real yields down, SPX down \u2192 a growth scare wide enough to reach the blend index, not just duration names.' },
    from: 'real', to: 'spx', sign: -1,
    textbook: 'Higher real yields are a headwind for equities generally, the broad index included',
    holds: 'The broad market is answering to the real yield too \u2014 more slowly than the Nasdaq (less duration in the index), but the same direction. If this link and real\u2192nq both hold, the discount-rate story is market-wide, not a growth-stock story alone.',
    broken: {
      up:   'Real yields rose and the S&P 500 rose with them. Either broad earnings are outrunning the discount rate, or (check real\u2192nq) the index is being carried by the same handful of duration names everyone already watches \u2014 a quiet SPX print can still hide a real-yield fight happening entirely inside its growth cohort.',
      down: 'Real yields fell and the S&P 500 fell too. Cheaper money is not helping stocks broadly \u2014 a growth scare wide enough to reach value and cyclicals, not just the long-duration names. Watch credit and copper for confirmation, same as real\u2192nq.',
    },
  },
  {
    id: 'dxy-gold',
    short: 'dollar → gold',
    punch: { holds: 'Gold and dollar opposite, as a dollar-priced asset should be.', up: 'Dollar and gold both bid → havens bought together; the market is fleeing something else.', down: 'Dollar down, no gold bid → a risk-on dollar sell, not a credibility sell.' }, from: 'dxy', to: 'gold', sign: -1,
    textbook: 'A stronger dollar makes dollar-priced gold dearer abroad',
    holds: 'Gold and the dollar are moving opposite, as priced in dollars they should.',
    broken: {
      up:   'Dollar and gold both rose. Both are being bought as havens at once — the market wants out of something else (other currencies, risk) rather than out of the dollar.',
      down: 'Dollar and gold both fell. The dollar is weakening without the usual gold bid — a risk-on dollar sell (money leaving safety for risk), not a credibility sell.',
    },
  },
  {
    id: 'dxy-audusd',
    short: 'dollar → AUD',
    punch: { holds: 'AUD trading against the dollar, as a commodity currency should.', up: 'AUD up against a stronger dollar → a specific Aussie bid: metals, RBA or China.', down: 'Dollar down and AUD down too → a growth scare bigger than the dollar move.' }, from: 'dxy', to: 'audusd', sign: -1,
    textbook: 'A stronger dollar weighs on the commodity currencies',
    holds: 'AUD is moving against the dollar as a commodity currency should.',
    broken: {
      up:   'The dollar rose and AUD/USD rose too. Something specific is bidding the Aussie — metals, an RBA stand, or China — hard enough to beat the dollar.',
      down: 'The dollar fell and AUD/USD fell anyway. The dollar weakness is not reaching the commodity bloc: a growth scare (copper, China) is bigger than the dollar move.',
    },
  },
  {
    id: 'dxy-usdjpy',
    short: 'dollar → USD/JPY',
    punch: { holds: 'USD/JPY tracking the broad dollar, no yen story of its own.', up: 'Dollar up broadly, yen too strong to follow → check for BoJ/MOF intervention.', down: 'Dollar down broadly, yen still weak → a BoJ story, not a dollar story.' }, from: 'dxy', to: 'usdjpy', sign: +1,
    textbook: 'A broadly stronger dollar should show up against the yen too',
    holds: 'USD/JPY is moving with the broad dollar — no yen-specific story is overriding the dollar move.',
    broken: {
      up:   'The broad dollar rose but the yen did not weaken with it — too strong a yen for a dollar story. This is the shape a BoJ/MOF intervention leaves (the yen bought back against a dollar that is otherwise firm), not a fear bid (see fear → yen for that leg) and not the dollar strength reaching the yen the way it is reaching everything else in the chain.',
      down: 'The broad dollar fell but USD/JPY held up or rose — the yen is weak on its own terms (a BoJ-dovishness or carry-demand story), not following the dollar down. A dollar sell-off elsewhere in the chain (gold up, AUD up) alongside a stuck or rising USD/JPY is exactly the "intervention living alongside the dollar story" shape, not a contradiction of it.',
    },
  },
  {
    id: 'oil-usdcad',
    short: 'oil → CAD',
    punch: { holds: 'CAD trading as an oil currency.', up: 'Oil up, CAD not bid → rates or risk outweighing the oil channel.', down: 'Oil down, CAD holding → a rates or risk story carrying it.' }, from: 'oil', to: 'usdcad', sign: -1,
    textbook: 'Dearer oil supports the Canadian dollar (USD/CAD down)',
    holds: 'CAD is trading as an oil currency — the export channel is doing the pricing.',
    broken: {
      up:   'Oil rose but USD/CAD rose too: CAD is not getting its oil bid. The dollar side (rates, risk) is bigger than the commodity side, or the market doubts the oil move lasts.',
      down: 'Oil fell but USD/CAD fell anyway: CAD is holding up without oil. A rates or risk story is carrying it.',
    },
  },
  {
    id: 'copper-audusd',
    short: 'copper → AUD',
    punch: { holds: 'AUD moving with copper — one growth read.', up: 'Copper up, AUD down → dollar or rates overriding the growth signal.', down: 'Copper down, AUD up → the currency is ignoring a growth scare.' }, from: 'copper', to: 'audusd', sign: +1,
    textbook: 'Copper and the Aussie read the same growth story',
    holds: 'AUD is moving with copper — the growth read is consistent across the metal and the currency.',
    broken: {
      up:   'Copper rose but AUD fell. The growth signal in the metal is not reaching the currency — a dollar or rates story is overriding it.',
      down: 'Copper fell but AUD rose. The currency is ignoring a growth-scare signal from the metal — a rates or positioning story is carrying it.',
    },
  },
  {
    id: 'vix-usdjpy',
    background: 'In 20-session windows since 2021 where both moved, the yen went the textbook way in 45%, no better than a coin.',
    short: 'fear → yen',
    punch: { holds: 'The yen trading as the haven.', up: 'Fear up, yen not bid → a US-rates scare, or the yen has stopped being the haven.', down: 'Fear down, yen bid anyway → BoJ or intervention, not fear.' }, from: 'vix', to: 'usdjpy', sign: -1,
    textbook: 'Fear buys the yen (USD/JPY down)',
    holds: 'The yen is trading as the haven it usually is.',
    broken: {
      up:   'Fear rose but the yen did not get bid. Either the fear is a US-rates story (higher yields hold USD/JPY up even in a sell-off) or the yen has stopped being the market’s haven for now.',
      down: 'Fear fell but the yen strengthened anyway. Carry positions are being closed for a reason other than fear — a BoJ story or intervention.',
    },
  },
  {
    id: 'vix-hy',
    short: 'fear → credit',
    punch: { holds: 'Credit and equities agree on the fear.', up: 'Equity fear up, credit calm → credit calls it noise, and credit is usually right.', down: 'Fear down, credit widening → credit sees what equities ignore. Respect it.' }, from: 'vix', to: 'hy', sign: +1,
    textbook: 'Equity fear and credit stress rise together',
    holds: 'Credit and equities agree about how afraid to be.',
    broken: {
      up:   'Equity fear rose but credit spreads did not. Credit is calling it noise — usually the more reliable of the two.',
      down: 'Equity fear fell but credit spreads widened. Credit sees something equities are ignoring; this is the divergence that has historically been worth respecting.',
    },
  },
  // ── credit → equities: the plumbing order (added 2026-10-19) ────────────────
  // The Discord read: bonds are the reservoir, credit the pumps and pipes, FX the valves,
  // equities the tap. Lenders price the odds of not being repaid before shareholders price
  // growth, so credit should move FIRST. The chain scores the same 20-session window, so
  // these two arrows show agreement, not order. The ORDER is untested on this desk and is
  // tested 2026-10-19 (forge/CREDIT_LEADS_EQUITIES_PREREG.md): null, 0 of 12 cells. The holds text says so.
  {
    id: 'hy-nq',
    short: 'credit → growth stocks',
    punch: { holds: 'Credit and growth stocks agree: the pipes and the tap moving together.', up: 'Credit widening, Nasdaq up anyway → equities ignoring the lenders. Historically the lenders win.', down: 'Credit tightening, Nasdaq down → an equity-specific story, not a credit one.' },
    from: 'hy', to: 'nq', sign: -1,
    evidence: ['credit-leads-equities'],
    textbook: 'Wider credit spreads, lower growth stocks: the pumps slow before the tap does',
    holds: 'Credit spreads and the Nasdaq moved the textbook way round in the same window. Whether credit moved FIRST is not something this window can say, and the test says it does not: on 22 years of Moody’s spreads, credit does not lead the Nasdaq at 1–20 sessions in direction or in vol (tested 2026-10-19, forge/CREDIT_LEADS_EQUITIES_PREREG.md, 0 of 12 cells). Read it as agreement.',
    broken: {
      up:   'Credit widened but the Nasdaq rose. Lenders want more for the risk and shareholders do not care — the configuration the plumbing read says to be sceptical of, because the lenders are usually right.',
      down: 'Credit tightened but the Nasdaq fell. Credit is calm, so this is an equity story — earnings, a few names, positioning — not a funding or solvency story.',
    },
  },
  {
    id: 'hy-spx',
    short: 'credit → broad stocks',
    punch: { holds: 'Credit and the broad index agree.', up: 'Credit widening, S&P up → the broad market ignoring its lenders.', down: 'Credit tightening, S&P down → not a credit story.' },
    from: 'hy', to: 'spx', sign: -1,
    evidence: ['credit-leads-equities', 'mv-creditstack-range'],
    textbook: 'Wider credit spreads, lower broad equities',
    holds: 'Credit spreads and the S&P 500 moved the textbook way round in the same window. Same as credit → growth stocks: agreement, not order — tested 2026-10-19, credit does not lead at 1–20 sessions.',
    broken: {
      up:   'Credit widened but the S&P rose. The whole index, not just growth, is ignoring the lenders — rarer than the Nasdaq version and worth more attention.',
      down: 'Credit tightened but the S&P fell. An equity-specific move with credit calm.',
    },
  },
  {
    id: 'funding-dxy',
    background: 'In 20-session windows since 2021 both ends moved in only 11%, and the dollar then went the textbook way in 44% of them, no better than a coin.',
    short: 'funding → $',
    punch: { holds: 'Dearer funding and a bid dollar — the textbook plumbing move.', holdsDown: 'Cheaper funding and a softer dollar: the textbook plumbing move, the easy way round.', up: 'Repo up through the floor, dollar not bid — stress is local to funding, not a dollar shortage.', down: 'Repo easing, dollar still bid — a rates or haven story, not funding.' },
    textbook: 'Funding stress bids the dollar', from: 'funding', to: 'dxy', sign: +1,
    holdsDown: 'Overnight money is cheaper against the floor and the dollar is being sold: the scarce-dollar mechanism easing.',
    holds: 'Overnight money is dearer against the floor and the dollar is being bought — the scarce-dollar mechanism working as written.',
    broken: {
      up:   'SOFR rose through the floor but the dollar did not follow. Funding stress that stays in the repo market is a plumbing story — quarter-end, bill supply, dealer balance sheets — not a global dollar shortage.',
      down: 'Repo eased but the dollar strengthened anyway. The dollar bid is coming from rates or havens, not from a scramble for funding.',
    },
  },
  {
    id: 'funding-vix',
    background: 'In 20-session windows since 2021 both ends moved in only 6%, and fear then went the textbook way in 48% of them, no better than a coin.',
    short: 'funding → fear',
    punch: { holds: 'Funding stress showing up in the fear gauge.', holdsDown: 'Funding easing and the fear gauge falling with it.', up: 'Repo stress without fear — contained in the plumbing so far.', down: 'Fear rising with repo calm — this is not a funding event.' },
    textbook: 'Funding stress spills into risk', from: 'funding', to: 'vix', sign: +1,
    holdsDown: 'Cheaper overnight money and falling fear together: no stress in the plumbing or the options.',
    holds: 'Dearer overnight money and rising fear together — the 2019/2020 shape, where the plumbing leads the equity market.',
    broken: {
      up:   'Repo tightened but fear did not rise. The stress is technical (quarter-end, settlement) and equities are ignoring it — usually rightly.',
      down: 'Fear rose but funding is calm. Whatever the fear is about, it is not a shortage of money.',
    },
  },
  {
    id: 'crack-bei',
    short: 'crack → inflation pricing',
    punch: { holds: 'Fuel tighter than crude and inflation pricing following -- the pump-price channel.', holdsDown: 'Fuel easing against crude and inflation pricing falling with it -- the pump-price channel.', up: 'Crack widening but inflation pricing flat -- the bond market calls the fuel squeeze temporary.', down: 'Crack narrowing but inflation pricing up -- inflation is coming from somewhere other than fuel.' },
    textbook: 'A wider refining margin means dearer fuel at the pump whatever crude does, which lifts inflation expectations', from: 'crack', to: 'bei', sign: +1,
    holds: 'The crack and inflation pricing moved together. Tested here: the crack carries inflation pricing beyond crude (0.19 after crude, 2003-2026), so this link has its own standing, not just crude’s.',
    broken: {
      up:   'The crack widened but inflation expectations did not follow. The bond market is treating the fuel squeeze as temporary -- refinery outages, a seasonal blend switch -- or growth doubt is pulling expectations the other way.',
      down: 'The crack narrowed but inflation expectations rose. Fuel is not the source: wages, tariffs, fiscal, or doubt about the central bank.',
    },
  },
  {
    id: 'giltgap-gbpusd',
    short: 'gilt gap → pound',
    punch: { holds: 'UK yields repricing faster, pound following -- the textbook, a coin flip here.', holdsDown: 'UK yields losing ground to US yields, pound lower -- the textbook, a coin flip here.', up: 'Gilts off faster than Treasuries, pound falling -- the bad rise; rare, the days you remember.', down: 'UK yields falling faster, pound bid -- the dollar or risk is doing the work, not the gap.' },
    textbook: 'UK yields rising faster than US yields pull money into sterling', from: 'giltgap', to: 'gbpusd', sign: +1,
    holds: 'The gilt-Treasury gap and the pound moved together. Tested here: this happens in 57% of 20-day windows [47-67], so a holding gilt link is the coin landing heads, not a mechanism confirmed.',
    broken: {
      up:   'Gilts sold off faster than Treasuries and the pound fell anyway: yields rising for a bad reason -- fiscal doubt, a buyer strike -- rather than growth. Twelve such days in sixteen years, most of them 2022 and the mini-budget; they are exceptions, not a rule, and they do not predict the next day (50% [43-58]).',
      down: 'UK yields fell faster than US yields but the pound rose. The pound is trading the dollar or risk appetite, not the rate gap -- which is most days.',
    },
  },
  {
    id: 'bundgap-eurusd',
    short: 'bund gap → euro',
    punch: { holds: 'German yields repricing faster, euro following: the carry textbook, true in 7 of 10 past 20-day spells.', holdsDown: 'German yields losing ground to US yields, euro lower: the carry textbook, true in 7 of 10 past 20-day spells.', up: 'Bunds off faster, euro falling -- a risk-off or fragmentation day, not a rate story.', down: 'Bund yields falling faster, euro bid -- the dollar leg is doing the work.' },
    textbook: 'German yields rising faster than US yields lift the euro', from: 'bundgap', to: 'eurusd', sign: +1,
    holds: 'The Bund-Treasury gap and the euro moved together. Tested here: 74% of 20-day windows [64-83], and on the euro’s best and worst days the Bund leg was the one moving -- the textbook link that holds most often on this board.',
    broken: {
      up:   'Bunds sold off faster than Treasuries but the euro fell. Yields rising with the currency falling is the risk-off or periphery-stress shape (spreads widening inside the euro area), not an ECB repricing the market believes in.',
      down: 'German yields fell faster than US yields but the euro rose. The dollar leg is doing the work -- a broad dollar sale lifts the euro whatever Bunds do.',
    },
  },
  {
    id: 'jgbgap-usdjpy',
    short: 'JGB gap → yen',
    punch: { holds: 'Japanese yields catching up, yen bid: the carry-unwind channel, true in 7 of 10 past 20-day spells.', holdsDown: 'Japanese yields falling further behind US yields, yen sold: the same rate-gap channel the other way round, true in 7 of 10 past 20-day spells.', up: 'JGB yields rising faster, USD/JPY up -- the dollar or risk outran the BoJ story.', down: 'JGB yields falling faster, yen bid -- a haven bid, not a rate story.' },
    textbook: 'Japanese yields rising faster than US yields bring money home to the yen', from: 'jgbgap', to: 'usdjpy', sign: -1,
    holds: 'The JGB-Treasury gap rose and USD/JPY fell (or the reverse): the yen leg working as written. Tested here: 70% of 20-day windows [60-79], the strongest same-day link of the three gaps (correlation -0.26).',
    broken: {
      up:   'JGB yields rose faster than Treasuries but USD/JPY rose too. The dollar or risk appetite outran the BoJ story; the carry trade is not being closed.',
      down: 'JGB yields fell faster than Treasuries but the yen was bought. A haven bid, not a rate story -- fear, not the BoJ, is moving the yen.',
    },
  },
  {
    id: 'dxy-btc',
    short: 'dollar → bitcoin',
    punch: { holds: 'Bitcoin trading as the anti-dollar asset.', up: 'Dollar and bitcoin both up → bitcoin trading as risk, not anti-dollar.', down: 'Dollar down, bitcoin down → not a credibility story; risk is being sold.' }, from: 'dxy', to: 'btc', sign: -1,
    textbook: 'A weaker dollar is the anti-dollar trade’s tailwind',
    holds: 'Bitcoin is moving as the anti-dollar asset — the last link on the chain is connected today.',
    broken: {
      up:   'Dollar and bitcoin both rose. Bitcoin is trading as a risk asset rather than as an anti-dollar asset.',
      down: 'Dollar fell but bitcoin fell too. The dollar weakness is not a credibility story — or bitcoin is trading as risk, and risk is being sold.',
    },
  },
  // ── added 2026-10-23 ──
  {
    id: 'smh-nq',
    short: 'chips → Nasdaq',
    punch: { holds: 'Chips and the Nasdaq agree: the index is following its leaders.', up: 'Chips up, Nasdaq down → the rest of the index is selling harder than chips are rising.', down: 'Chips down, Nasdaq up → the index is being held up by something other than its chip leaders.' },
    from: 'smh', to: 'nq', sign: +1,
    textbook: 'The Nasdaq is led by a handful of chip and AI companies, so it moves with them',
    holds: 'Semiconductors and the Nasdaq moved the same way: the index is following its biggest names.',
    broken: {
      up:   'Chips rose but the Nasdaq fell. The weight of the other big names is overpowering the chip leaders.',
      down: 'Chips fell but the Nasdaq rose. Something other than the chip leaders is carrying the index.',
    },
  },
  {
    id: 'oil-xle',
    short: 'oil → energy stocks',
    punch: { holds: 'Energy stocks are following crude.', up: 'Oil up, energy stocks down → the market doubts the oil move will last.', down: 'Oil down, energy stocks up → the market is looking past the oil dip.' },
    from: 'oil', to: 'xle', sign: +1,
    textbook: 'Energy companies earn more when oil is dearer, so their shares follow crude',
    holds: 'Oil and energy stocks moved together: the market is treating the oil move as real money for the producers.',
    broken: {
      up:   'Oil rose but energy stocks fell. Shareholders do not believe the higher price will last, or something company-specific is weighing on them.',
      down: 'Oil fell but energy stocks rose. The market is looking through the dip, or something company-specific is lifting the sector.',
    },
  },
  {
    id: 'us10y-xlre',
    short: '10Y yield → property stocks',
    punch: { holds: 'Property stocks are responding to the 10-year yield.', up: 'Yields up, property stocks up → something else (rents, a takeover wave) is outweighing higher funding costs.', down: 'Yields down, property stocks down → worry about the economy is outweighing cheaper funding.' },
    from: 'us10y', to: 'xlre', sign: -1,
    textbook: 'Property companies borrow heavily and are priced like bonds, so higher yields hurt them',
    holds: 'Yields and property stocks moved opposite ways: the sector is behaving like the bond proxy it is.',
    broken: {
      up:   'Yields rose but property stocks rose too. Something other than funding costs is driving the sector.',
      down: 'Yields fell but property stocks fell as well. Worry about the economy is outweighing the help from cheaper funding.',
    },
  },
  {
    id: 'move-vix',
    short: 'bond fear → stock fear',
    punch: { holds: 'Bond-market fear and stock-market fear are moving together.', up: 'Bond fear up, stock fear down → stocks are calm while the bond market is nervous.', down: 'Bond fear down, stock fear up → the stress is an equity story, not a rates story.' },
    from: 'move', to: 'vix', sign: +1,
    textbook: 'When bond traders expect big yield swings, equity traders soon price bigger stock swings too',
    holds: 'Bond-market fear and the VIX moved the same way: one market\u2019s nerves are showing in the other.',
    broken: {
      up:   'Bond-market fear rose but the VIX fell. Stocks are calm while the bond market is nervous, a gap that has closed before by stocks catching up.',
      down: 'Bond-market fear fell but the VIX rose. The stress is in stocks, not in rates.',
    },
  },
  {
    id: 'hy-ccc',
    short: 'junk credit → riskiest credit',
    punch: { holds: 'The riskiest credit is moving with junk credit, and further.', up: 'Junk spreads wider, CCC tighter → the weakest borrowers are not being punished.', down: 'Junk spreads tighter, CCC wider → distress is concentrating in the weakest names.' },
    from: 'hy', to: 'ccc', sign: +1,
    textbook: 'The riskiest borrowers feel tight credit first and hardest, so their spread moves with junk credit and moves more',
    holds: 'Junk and CCC spreads moved the same way. The riskiest tier usually moves more, so a big CCC move is the part to read.',
    broken: {
      up:   'Junk spreads widened but CCC spreads tightened. The weakest borrowers are not being punished, which is unusual.',
      down: 'Junk spreads tightened but CCC spreads widened. Stress is concentrating in the weakest borrowers while the average looks fine.',
    },
  },
  {
    id: 'ccc-nq',
    short: 'riskiest credit → growth stocks',
    punch: { holds: 'The riskiest credit and growth stocks agree.', up: 'Distress in CCC, Nasdaq up anyway → shareholders are ignoring the weakest lenders.', down: 'CCC calm, Nasdaq down → an equity story, not a credit one.' },
    from: 'ccc', to: 'nq', sign: -1,
    evidence: ['credit-leads-equities'],
    textbook: 'Wider spreads on the riskiest credit and lower growth stocks tend to travel together',
    holds: 'CCC spreads and the Nasdaq moved the textbook way round in the same window. Whether credit moved FIRST is not something this window can say, and the desk\u2019s test says credit does not lead the Nasdaq.',
    broken: {
      up:   'CCC spreads widened but the Nasdaq rose. Lenders to the weakest companies want more, and shareholders do not care.',
      down: 'CCC spreads tightened but the Nasdaq fell. Credit is calm, so this is an equity story.',
    },
  },
  {
    id: 'dxy-emdollar',
    short: 'dollar → EM currencies',
    punch: { holds: 'Emerging-market currencies are following the dollar.', up: 'Dollar up, EM currencies stronger → the move is about emerging markets, not the dollar.', down: 'Dollar down, EM currencies weaker → emerging markets have their own problem.' },
    from: 'dxy', to: 'emdollar', sign: +1,
    textbook: 'A strong dollar means weak emerging-market currencies, because many of their debts are in dollars',
    holds: 'The broad dollar and the emerging-market dollar index moved the same way: emerging-market currencies are following the dollar.',
    broken: {
      up:   'The broad dollar rose but emerging-market currencies strengthened. The move is about emerging markets themselves.',
      down: 'The broad dollar fell but emerging-market currencies weakened. Emerging markets have their own problem.',
    },
  },
  {
    id: 'emdollar-copper',
    short: 'EM currencies → copper',
    punch: { holds: 'Copper and emerging-market currencies agree on global demand.', up: 'EM currencies weaker, copper up → supply or China is outweighing emerging-market weakness.', down: 'EM currencies stronger, copper down → copper has its own supply story.' },
    from: 'emdollar', to: 'copper', sign: -1,
    textbook: 'Emerging markets buy the world\u2019s copper, so weaker emerging-market currencies tend to come with weaker copper',
    holds: 'Emerging-market currencies and copper moved the textbook way round: one demand read across the two.',
    broken: {
      up:   'Emerging-market currencies weakened but copper rose. Supply, or Chinese buying, is outweighing emerging-market weakness.',
      down: 'Emerging-market currencies strengthened but copper fell. Copper has its own supply or inventory story.',
    },
  },
  {
    id: 'emoas-hy',
    short: 'EM credit → junk credit',
    punch: { holds: 'Emerging-market credit stress is showing in US junk.', holdsDown: 'Emerging-market and US junk credit are easing together.', up: 'EM credit wider, US junk tighter → the stress is staying outside the US.', down: 'EM credit tighter, US junk wider → the stress is a US story.' },
    from: 'emoas', to: 'hy', sign: +1,
    textbook: 'Nervous lenders pull back from emerging-market and US junk borrowers together',
    holds: 'Emerging-market and US junk spreads moved the same way: the same lenders are getting nervous in both places.',
    holdsDown: 'Emerging-market and US junk spreads both narrowed: the same lenders are getting more comfortable in both places.',
    broken: {
      up:   'Emerging-market credit widened but US junk tightened. The stress is staying outside the US for now.',
      down: 'Emerging-market credit tightened but US junk widened. The stress is a US story.',
    },
  },
];

const _dir = v => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
const _fmt = (v, unit, dp) => {
  if (v == null || !Number.isFinite(v)) return '—';
  const s = `${v > 0 ? '+' : ''}${v.toFixed(dp)}`;
  return unit === 'pct' ? `${s}%` : unit === 'bp' ? `${s}bp` : unit === 'usd' ? `${v > 0 ? '+' : v < 0 ? '-' : ''}$${Math.abs(v).toFixed(dp)}` : s;
};

/**
 * 20d change of a series in the node's unit. pts = ascending [{date, value}].
 * Returns { last, delta, asOf, refDate, refGapDays } or null.
 */
export function nodeDelta(pts, node, window = CHAIN_WINDOW_DAYS) {
  if (!node) return null;
  const s = seriesDeltas(pts, [window]);
  if (!s || s.d[window] == null) return null;
  const raw = s.d[window];
  const ref = s.last - raw;
  let delta;
  if (node.unit === 'pct') delta = ref ? (s.last / ref - 1) * 100 : null;
  else if (node.unit === 'bp') delta = raw * 100;
  else delta = raw;
  if (delta == null || !Number.isFinite(delta)) return null;
  const out = { last: s.last, delta, asOf: s.lastDate ?? null, refDate: s.refDate[window] ?? null, refGapDays: s.refGapDays[window] ?? null, span: s.basis };
  // the series rides along (not enumerable, so it never lands in a JSON snapshot) so evaluateChain can re-measure
  // this end over a link's common end date
  Object.defineProperty(out, 'pts', { value: pts, enumerable: false });
  return out;
}

/** One node's change between two dates, each read as the last print on or before that date: { last, delta, asOf, refDate } in the node's unit, or null. For ends that must cover the same days. */
export function nodeBetween(pts, node, from, to) {
  if (!node || !Array.isArray(pts) || !from || !to) return null;
  const at = d => pts.findLast(p => Number.isFinite(p?.value) && String(p?.date ?? '').slice(0, 10) <= d);
  const a = at(from), b = at(to); if (!a || !b || a.date >= b.date) return null;
  const delta = node.unit === 'pct' ? (a.value ? (b.value / a.value - 1) * 100 : null) : node.unit === 'bp' ? (b.value - a.value) * 100 : b.value - a.value;
  if (!Number.isFinite(delta)) return null;
  const out = { last: b.value, delta, asOf: b.date, refDate: a.date, refGapDays: Math.round((Date.parse(b.date) - Date.parse(a.date)) / 864e5) };
  Object.defineProperty(out, 'pts', { value: pts, enumerable: false });
  return out;
}

/** The series cut at `endDate` (inclusive): the window then ends on that date. */
const _cutAt = (pts, endDate) => (Array.isArray(pts) ? pts.filter(p => String(p?.date ?? '') <= endDate) : null);

/** Both ends measured from the earlier of their two start dates (left as they are when a start is undated or the series is not attached). */
function _sameStart(a, b, na, nb, end) {
  const ra = String(a?.refDate ?? '').slice(0, 10), rb = String(b?.refDate ?? '').slice(0, 10);
  if (!ra || !rb || ra === rb) return { a, b };
  const from = ra < rb ? ra : rb, fix = (v, n, own) => (own === from ? v : nodeBetween(v.pts, n, from, end) ?? v);
  return { a: fix(a, na, ra), b: fix(b, nb, rb) };
}

/**
 * Re-measure both ends of a link over the same end date (the earlier of the two last prints). Each node ends on its
 * own last print, and those differ: the broad dollar index lags about a week, FRED credit a day or two, and a US
 * holiday closes Cboe and FRED while OANDA prints. Without this the 1-day "HY -> Nasdaq" link paired HY's 23->24 Nov
 * with Nasdaq's Thanksgiving session. Then the START: each window is counted back in that series' own prints, so with one
 * end date the starts can still differ (20 dollar prints began 19 Nov, 20 gold prints 20 Nov, and gold's +3.4% was +0.9%
 * from the dollar's start: a false BROKEN, 25 Dec 2026). The end with the later start is re-measured from the earlier one. Returns { a, b, end } (aligned vals; end = the common end date), or
 * { mismatch: true } when the dates differ and an end cannot be re-measured (no series attached).
 */
export function alignPair(va, vb, na, nb, window) {
  if (!va || !vb || window === 'live' || !va.asOf || !vb.asOf) return { a: va, b: vb, end: va?.asOf ?? vb?.asOf ?? null };
  const da = String(va.asOf).slice(0, 10), db = String(vb.asOf).slice(0, 10);
  if (da === db) return { ..._sameStart(va, vb, na, nb, da), end: da };
  const end = da < db ? da : db;
  const fix = (v, n, own) => (own === end ? v : (v.pts ? nodeDelta(_cutAt(v.pts, end), n, window) : undefined));
  const a = fix(va, na, da), b = fix(vb, nb, db);
  if (a == null || b == null) return { a: va, b: vb, end: null, mismatch: true };
  return { ..._sameStart(a, b, na, nb, end), end };
}

/**
 * Evaluate every link. vals: { <nodeKey>: {delta, last, asOf, ...} | null }.
 * Returns links in chain order, each with both ends described and a verdict.
 */
export function evaluateChain(vals = {}, links = CHAIN_LINKS, nodes = CHAIN_NODES, window = CHAIN_WINDOW_DAYS, { today = null } = {}) {
  const scaled = window !== CHAIN_WINDOW_DAYS;
  const end = (key, v = vals[key]) => {
    const n0 = nodes[key];
    if (!n0) return null;
    // a value can name its own series: on the short windows the dollar is the DXY rebuilt from daily closes, not the Fed's weekly index (js/terminal/chainBoard.js)
    const n = vals[key]?.label ? { ...n0, label: vals[key].label } : n0;
    if (!v || v.delta == null || !Number.isFinite(v.delta)) return { key, label: n.label, unit: n.unit, delta: null, moved: false, dir: null, text: '—', asOf: null, window };
    const basis = v.basis ?? null;
    let floor = scaledFloor(n, window);
    if (window === 'live' && n.unit === 'bp' && typeof basis === 'string' && basis.startsWith('implied')) floor = Math.max(floor, LIVE_MIN_IMPLIED_BP);
    if (window === 'live' && basis === 'implied basket') floor = Math.max(floor, LIVE_MIN_BASKET_PCT);
    const moved = Math.abs(v.delta) + 1e-9 >= floor;   // a move exactly on its floor counts: 4.9999...bp is 5bp
    // a scaled floor is a smaller number: keep a decimal so it never prints as ±0
    const fdp = scaled && floor < 10 ? Math.max(n.dp, floor < 1 ? 2 : 1) : n.dp;
    return { key, label: n.label, unit: n.unit, delta: v.delta, last: v.last ?? null, moved, dir: _dir(v.delta), text: _fmt(v.delta, n.unit, n.dp), asOf: v.asOf ?? null, refDate: v.refDate ?? null, basis, closed: !!v.closed, floorText: _fmt(floor, n.unit, fdp).replace('+', '±'), floor, window };
  };
  return links.map(l => {
    // a0/b0: each node's own latest move (what its chip shows); a/b: both ends re-measured to a common end date
    const a0 = end(l.from), b0 = end(l.to);
    const al = alignPair(vals[l.from], vals[l.to], nodes[l.from], nodes[l.to], window);
    const realigned = !al.mismatch && al.end != null && (al.a !== vals[l.from] || al.b !== vals[l.to]);
    const a = realigned ? end(l.from, al.a) : a0, b = realigned ? end(l.to, al.b) : b0;
    const assumed = window === 'live' && [a, b].find(e => typeof e?.basis === 'string' && /assumed/.test(e.basis));
    // Live, the real yield is the 10Y's move with breakevens held flat. Only the link from the 10Y to it is true by construction, so only that one
    // is not judged. The other real-yield links are judged on the stand-in and marked approximate: over 2021-2026 the daily 10Y move had the
    // same sign as the TIPS 10Y move 94% of days (correlation 0.86, FRED DGS10 vs DFII10; owner decision 2026-11-28).
    const byConstruction = assumed && [l.from, l.to].includes('us10y');
    let verdict, read, punch = '', approx = false;
    // What the textbook expected the TO end to do, given what the FROM end did.
    const expected = (a && a.moved) ? (l.sign > 0 ? a.dir : a.dir === 'up' ? 'down' : 'up') : null;
    // THE STALE RULE (owner, 2026-12-27; js/marketCalendars.js staleDaily): on daily closes an end whose last print is more than 4 finished trading days old is not judged.
    // It was judged on whatever it last printed, so a feed that stopped went on agreeing or breaking for weeks. today = the reader's date; without it nothing is ruled out.
    const old = today && window !== 'live' ? [a, b].find(e => e?.asOf && staleDaily(e.asOf, today)) : null;
    if (!a || !b || a.delta == null || b.delta == null) { verdict = 'unmeasured'; read = 'A series this link needs is not loaded, so it is not judged.'; }
    else if (old) { verdict = 'unmeasured'; read = `${old.label} last printed on ${old.asOf}, ${sessionsBehind(old.asOf, today)} trading days ago: too old to judge this link on.`; punch = `${old.label}: stale (${old.asOf})`; }
    else if (window === 'live' && (a.basis === 'last-print' || b.basis === 'last-print')) {
      // a link is only judged live when BOTH ends are priced live (or implied from a live price)
      verdict = 'notlive';
      const stale = a.basis === 'last-print' ? a : b;
      read = `${stale.label} has no live price (its last print is ${stale.asOf ?? 'undated'}), so this link is not judged live. Switch to 1D to judge it on closes.`;
      punch = `${stale.label}: last print, not live`;
    }
    else if (byConstruction) {
      verdict = 'assumed';
      read = `${assumed.label} has no live price of its own: live it is the 10Y's move with breakevens assumed flat, so this link holds by construction. Not judged live; switch to 1D to judge it on closes.`;
      punch = `${assumed.label}: assumed from the 10Y, not measured`;
    }
    else if (l.background) {
      // shown so the reader sees the textbook wiring, never counted as held or broken: the pair does not move together often enough for either word to mean anything (owner 2026-12-24)
      verdict = 'quiet';
      read = `Shown for background, never counted as holding or broken. ${l.background}`;
      punch = 'background only, not judged';
    }
    else if (!a.moved || !b.moved) {
      verdict = 'quiet';
      const still = !a.moved && !b.moved ? 'neither end' : !a.moved ? a.label : b.label;
      read = `${still === 'neither end' ? 'Neither end has' : `${still} has not`} moved past its noise floor ${_over(window)}, so there is nothing to judge the link on.`;
      punch = !a.moved ? `${a.label} inside its floor (${a.floorText})` : `${b.label} inside its floor (${b.floorText})`;
    }
    else {
      const agree = Math.sign(a.delta) * Math.sign(b.delta) === l.sign;
      verdict = agree ? 'holding' : 'broken';
      if (!scaled) {
        // a link can hold with the first end falling: a sentence written for the rising case is then false ("Japanese yields catching up, yen bid" beside a gap
        // down 13bp and USD/JPY up 2.0%, 2026-12-30), so a one-way sentence carries its mirror in holdsDown
        const mirror = agree && a.dir === 'down';
        read = agree ? (mirror ? l.holdsDown ?? l.holds : l.holds) : l.broken[a.dir];
        punch = agree ? ((mirror ? l.punch?.holdsDown : null) ?? l.punch?.holds ?? '') : (l.punch?.[a.dir] ?? '');
      } else {
        // the mechanism and hit-rate sentences are written and tested on 20-day windows: do not
        // present them as if they described this shorter one
        read = agree
          ? `Both ends moved the textbook way ${_over(window)}. The hit-rates quoted for this link on this desk are 20-day windows; there is no ${_short(window)} test of it.`
          : `Both ends moved, the wrong way round, ${_over(window)}. The mechanism and hit-rates for this link are written for 20-day windows; a ${_short(window)} break can be noise, and none of it has been tested here.`;
        punch = '';
      }
    }
    // The two ends can print on different days (the broad dollar index lags a
    // week; OANDA closes are yesterday). A verdict across a wide gap is still a
    // verdict, but the reader should see the gap rather than assume one date.
    if (assumed && !byConstruction && (verdict === 'holding' || verdict === 'broken')) {
      approx = true;
      read += ` Approximate: live, ${assumed.label} is the 10Y's move with breakevens held flat (on closes since 2021 that has the real yield's direction about 9 days in 10).`;
    }
    const ta = Date.parse(a?.asOf ?? ''), tb = Date.parse(b?.asOf ?? '');
    const dateGapDays = (Number.isFinite(ta) && Number.isFinite(tb)) ? Math.round(Math.abs(ta - tb) / 864e5) : null;
    return { id: l.id, short: l.short ?? l.id, textbook: l.textbook, sign: l.sign, evidence: scaled ? [] : (l.evidence ?? []), a, b, a0, b0, alignedTo: realigned ? al.end : null, expected, verdict, background: !!l.background, read, punch, approx, dateGapDays, window };
  });
}

/** Presentation only (the chip tint on Today). Size of a measured move against its own noise floor, 0.18-1; null when there is no move to show. */
export function tintStrength(e) {
  if (!e || e.delta == null || !Number.isFinite(e.delta) || e.delta === 0 || !(e.floor > 0)) return null;
  return Math.max(0.18, Math.min(1, Math.abs(e.delta) / e.floor));
}

/** Share of its floor an end must reach before a QUIET link is drawn as 'leaning'. */
export const LEAN_MIN_SHARE = 0.25;
/**
 * Presentation only: 'with' | 'against' | null. A QUIET link whose two ends both moved at least a quarter
 * of their floors, so the line can be drawn faintly the textbook way or against it. It is NOT a verdict:
 * nothing here changes evaluateChain, the counts, the headline or the prompt.
 */
export function leanOf(l) {
  if (!l || l.verdict !== 'quiet' || l.background) return null;
  const a = l.a, b = l.b;
  if (!a || !b || a.delta == null || b.delta == null || !(a.floor > 0) || !(b.floor > 0)) return null;
  if (Math.abs(a.delta) < LEAN_MIN_SHARE * a.floor || Math.abs(b.delta) < LEAN_MIN_SHARE * b.floor) return null;
  return Math.sign(a.delta) * Math.sign(b.delta) === l.sign ? 'with' : 'against';
}

/** Ends printed more than this many days apart get a visible note. */
export const CHAIN_DATE_GAP_NOTE_DAYS = 3;

/** Counts and a one-line headline over an evaluated chain. */
export function summariseChain(links, window = CHAIN_WINDOW_DAYS) {
  const n = { holding: 0, broken: 0, quiet: 0, unmeasured: 0, notlive: 0, assumed: 0 };
  for (const l of links) n[l.verdict] = (n[l.verdict] ?? 0) + 1;
  const judged = n.holding + n.broken;
  const brokenIds = links.filter(l => l.verdict === 'broken').map(l => l.id);
  const brokenShort = links.filter(l => l.verdict === 'broken').map(l => l.short ?? l.id);
  let headline;
  if (judged === 0) headline = n.unmeasured === links.length ? 'Nothing measured yet.' : `Quiet: no link has both ends moving ${_over(window)}. The textbook is not being tested ${window === 'live' ? (_liveFrozen ? 'in the last session' : 'live') : 'today'}.`;
  else if (n.broken === 0) headline = `${n.holding} of ${judged} testable link${judged === 1 ? '' : 's'} holding.`;
  else headline = `${n.broken} of ${judged} testable link${judged === 1 ? '' : 's'} broken: ${brokenShort.join(', ')}.`;
  if (window === 'live' && n.notlive) headline += ` ${n.notlive} link${n.notlive === 1 ? '' : 's'} need${n.notlive === 1 ? 's' : ''} a series with no live price and ${n.notlive === 1 ? 'is' : 'are'} not judged.`;
  if (window === 'live' && n.assumed) headline += ` Nominal → real is not judged live (the real yield is the 10Y with breakevens flat, so it holds by construction).`;
  const approx = links.filter(l => l.approx).length;
  if (window === 'live' && approx) headline += ` ${approx} real-yield verdict${approx === 1 ? ' is' : 's are'} approximate (the 10Y stands in for the real yield).`;
  return { ...n, approx, judged, brokenIds, brokenShort, headline };
}

/** Compact text for an AI prompt: one line per judged link, broken ones with the mechanism. */
export function chainForPrompt(links, window = CHAIN_WINDOW_DAYS) {
  const lines = [];
  for (const l of links) {
    if (l.verdict === 'unmeasured') continue;
    const tag = e => (window !== 'live' ? '' : e.basis === 'last-print' ? ' (last print, NOT live)' : typeof e.basis === 'string' && e.basis.startsWith('implied') ? ' (implied, approximate)' : '');
    const ends = `${l.a.label} ${l.a.text}${tag(l.a)} → ${l.b.label} ${l.b.text}${tag(l.b)}`;
    if (l.verdict === 'notlive') { lines.push(`- ${l.textbook}: NOT JUDGED (${ends}; an end has no live price)`); continue; }
    if (l.verdict === 'assumed') { lines.push(`- ${l.textbook}: NOT JUDGED (${ends}; the live real yield is assumed from the 10Y, breakevens flat)`); continue; }
    if (l.background) { lines.push(`- ${l.textbook}: BACKGROUND, NOT JUDGED (${ends}; this pair has not moved together reliably, never call it holding or broken)`); continue; }
    if (l.verdict === 'quiet') { lines.push(`- ${l.textbook}: QUIET (${ends})`); continue; }
    const gap = l.dateGapDays > CHAIN_DATE_GAP_NOTE_DAYS ? ` [ends printed ${l.dateGapDays} days apart: ${l.a.asOf} vs ${l.b.asOf}]` : '';
    const al = l.alignedTo ? ` [both ends measured to ${l.alignedTo}]` : '';
    lines.push(`- ${l.textbook}: ${l.verdict.toUpperCase()} (${ends})${al}${gap}${l.verdict === 'broken' ? ` — ${l.read}` : ''}`);
  }
  return lines.join('\n');
}
