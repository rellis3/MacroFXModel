// js/dataCatalogue.js — every series this desk pulls, why it is here, and what it proved.
//
// WHY THIS EXISTS. Asked what else was worth pulling from FRED, I suggested four series
// the repo was ALREADY pulling -- DCPF3M among them -- and separately claimed the desk had
// no FX implied-vol feed when EVZCLS has been configured all along (dead since 2025-03-11,
// but configured). Nobody could see the inventory, so the inventory kept getting
// re-proposed. A list of ids in six different constants is not a catalogue.
//
// The point is NOT the id list -- that can be grepped. It is the three columns a grep
// cannot give you:
//
//   why       what question this series was added to answer
//   verdict   what happened when that question was tested (ids into js/deskEvidence.js)
//   trap      how this particular feed lies, learned the hard way
//
// A series with no verdict is a candidate for study, not a gap in the data. That
// distinction is the whole value: on 2026-10-01 the honest answer to "what should we pull
// next" was "nothing -- test T10Y2Y, which you have had all along and have never scored".
//
// PARTLY KEPT HONEST BY A TEST, AND KNOW THE LIMIT. js/dataCatalogue.test.mjs checks both
// directions -- fetched-but-undocumented and catalogued-but-unfetched -- but only across a
// hard-coded list of NINE files and only for a regex enumerating the id families already
// catalogued. It therefore rediscovers what it already knows and cannot find anything new.
// Twenty-eight engines in js/ reference FRED; three of them are on that list. Found
// 2026-10-02: js/laborMarketEngine.js (~30 series incl. PAYEMS, UNRATE, CIVPART, JOLTS),
// js/ismEngine.js and js/econTrendEngine.js are all invisible to the guard, and the whole
// labour-market block is missing from this file while the `growth` group holds exactly one
// entry. The header used to claim the test made drift impossible. It does not. Widening it
// means scanning every FRED-touching engine and dropping the id allowlist -- until that is
// done, TREAT THIS CATALOGUE AS INCOMPLETE rather than as the inventory.
//
// Pure data. No fetch, no DOM.

/** Where a series comes from, and what that costs. */
export const SOURCES = {
  fred:  { label: 'FRED (St. Louis Fed)', keyed: 'optional', note: 'fredgraph.csv needs no key and is what most of this uses; the keyed API is only for series the CSV endpoint will not serve.' },
  cboe:  { label: 'CBOE daily index CSVs', keyed: false, note: 'Free, no key, back to 2014. Blocks some non-browser clients -- it works from Railway and may 403 from a laptop, which is not the feed being down.' },
  oanda: { label: 'OANDA v3', keyed: true, note: 'Price data. Candles are stamped with the session OPEN (17:00 New York), so the date on a daily bar is the session BEFORE the one it closes in.' },
  boe:   { label: 'Bank of England IADB', keyed: false, note: 'Free CSV download (js/boeSeries.js, js/intlYields.js). Bank Rate IUDBEDR and the gilt curve; daily, published same day.' },
  nyfed: { label: 'New York Fed Markets API', keyed: false, note: 'Reference rates with percentiles and volume, and the Fed’s repo / reverse-repo operations. Free JSON, history to 2018 (rates) and 2014 (RRP).' },
  ofr:   { label: 'OFR short-term funding monitor', keyed: false, note: 'Repo by segment (DVP, GCF, tri-party) and money-market-fund holdings. Free JSON. Preliminary prints are revised; the archive keeps the first print beside the revision.' },
  treasury: { label: 'US Treasury (TreasuryDirect, Daily Treasury Statement)', keyed: false, note: 'Auction results and the TGA. Free JSON.' },
  cbanks: { label: 'G10 central banks and finance ministries', keyed: false, note: 'BoC Valet, RBA tables, Riksbank SWEA, Norges Bank, ECB Data Portal, Japan MoF. Free; RBNZ blocks automated downloads (403).' },
  yahoo: { label: 'Yahoo Finance', keyed: false, note: 'Sector ETFs and single names. Proven keyless; no history guarantee.' },
  cme:   { label: 'CME settlements / QuikStrike', keyed: false, note: 'Scraped nightly into OI Data/. The option book and six years of recoverable implied vol.' },
  cftc:  { label: 'CFTC public reporting (Socrata)', keyed: false, note: 'Weekly COT/TFF. Tuesday positions published Friday 15:30 ET; contracts get renamed (Treasuries in 2022), so feeds stitch old and new names.' },
  bis:   { label: 'BIS SDMX API (stats.bis.org)', keyed: false, note: 'Free, no key. Locational Banking Statistics quarterly, ~4 months after quarter end; latest vintage only, so back quarters revise (js/bankCredit.js).' },
  imf:   { label: 'IMF SDMX API (api.imf.org)', keyed: false, note: 'Free, no key. COFER currency composition of world FX reserves, quarterly, about one quarter behind; the dataset revises back quarters.' },
  ibkr:  { label: 'Interactive Brokers (local TWS)', keyed: true, note: 'Needs TWS/Gateway open on the owner’s machine (scratchpad/ibkr_stir_pull.py); cannot run from Railway or a cloud session. ~6 months of 15-min history per request.' },
};

/**
 * One row per series.
 *
 * `why`      the question it was added to answer
 * `readBy`   which parts of the desk consume it
 * `evidence` ledger ids in js/deskEvidence.js, or [] when the question has never been put
 * `trap`     how this feed misleads, where that has been learned
 */
export const CATALOGUE = [
  // ── The curve ─────────────────────────────────────────────────────────────
  { id: 'DGS1MO', source: 'fred', group: 'curve', label: 'US 1-month', why: 'The front of the curve, where the policy path is priced.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS3MO', source: 'fred', group: 'curve', label: 'US 3-month', why: 'The 10y-3m recession spread’s short leg.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS6MO', source: 'fred', group: 'curve', label: 'US 6-month', why: 'Fills the gap between bills and the 1-year.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS1',   source: 'fred', group: 'curve', label: 'US 1-year',  why: 'Policy expectations one year out.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS2',   source: 'fred', group: 'curve', label: 'US 2-year',  why: 'Almost purely a vote on the central bank between now and then; the leg the FX spread sleeve trades (yield-spread-sleeve, banked CONTEXT).', readBy: ['chapters', 'drill', 'weekMap', 'rates', 'nowcast'], evidence: ['yield-spread-sleeve', 'front-end-shock'] },
  { id: 'DGS3',   source: 'fred', group: 'curve', label: 'US 3-year',  why: 'Belly of the policy path.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS5',   source: 'fred', group: 'curve', label: 'US 5-year',  why: 'Hinge between policy and inflation pricing.', readBy: ['chapters', 'drill'], evidence: ['fred-untested-range'] },
  { id: 'DGS7',   source: 'fred', group: 'curve', label: 'US 7-year',  why: 'Curve shape, for the level/slope/curvature split.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS10',  source: 'fred', group: 'curve', label: 'US 10-year', why: 'The world’s discount rate; the long leg of nearly every spread here.', readBy: ['chapters', 'drill', 'weekMap', 'rates', 'nowcast'], evidence: ['multi-spread-sleeve', 'yield-move-fx-range', 'yields-to-fx-direction'] },
  { id: 'DGS20',  source: 'fred', group: 'curve', label: 'US 20-year', why: 'Completes the long end for the curve surface.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DGS30',  source: 'fred', group: 'curve', label: 'US 30-year', why: 'The inflation and deficit vote, least tied to the next meeting.', readBy: ['chapters', 'drill', 'weekMap', 'rates'], evidence: ['fred-untested-range'] },
  { id: 'T10Y2Y', source: 'fred', group: 'curve', label: '10y minus 2y', why: 'The classic recession spread.', readBy: ['netLiquidity', 'liquidityGate'], evidence: ['curve-inversion'],
    trap: 'Fifty years of daily data collapse to TEN independent inversion episodes. Any statistic computed per DAY on this series is counting one event hundreds of times -- which is how the folk version survives. Tested 2026-10-01: the tradeable half is null.' },
  { id: 'THREEFYTP10', source: 'fred', group: 'curve', label: '10y term premium (ACM)', why: 'Splits the 10-year into expectations and the premium paid to hold duration.', readBy: ['rates', 'weekMap'], evidence: [], trap: 'Lags by days -- judge freshness on its own cadence, not the daily one.' },
  { id: 'SOFR3', source: 'ibkr', group: 'curve', label: 'SOFR 3-month futures, 15-min (SR3U6/Z6/H7/M7)', why: 'The short-rate leg on C.OG’s screen (SR3U2026 vs a euro short-rate future, plotted over NQ / EURUSD): the front of the policy path, which re-prices on data and Fed-speak before the 2y. Bond CFDs carried no lead (plans/STUDY_BOOK_2026-10-08.md); this is the untested input.', readBy: ['rates_residual'], evidence: [], trap: 'IBKR serves only ~6 months at 15 min, so analysis/output/stir/ is an archive that each run of scratchpad/ibkr_stir_pull.py merges into -- deleting it loses history IBKR will not give back. The front contract (U6) is mostly fixed and moves in single 0.0025 ticks intraday; the later months carry the information.' },
  { id: 'EUR_STIR', source: 'ibkr', group: 'curve', label: 'Euro short-rate futures, 15-min (Euribor I, ESTR ER3 / ST3 / CME ESTR)', why: 'The euro leg of the same spread; which ticker C.OG uses is unknown, so every IBKR-listed 3-month euro short-rate future is pulled.', readBy: ['rates_residual'], evidence: [], trap: 'ICE and Eurex may need their own IBKR market-data subscription; a resolved contract with no bars is that, not missing data. Front contracts only -- they roll.' },
  { id: 'ZQ_FEDFUNDS', source: 'ibkr', group: 'policy', label: 'Fed funds 30-day futures, 15-min (ZQ, 12 consecutive months)', why: 'The only feed that gives a per-FOMC-MEETING probability -- ZQ settles to the average effective fed funds rate over its month, so a meeting’s priced move is the difference between the month containing it and the month before, pro-rated by the meeting date. This is the CME FedWatch calculation.', readBy: ['stir_archive'], evidence: [],
    trap: 'MONTHLY AND CONSECUTIVE, unlike the quarterly SOFR legs -- a gap and the meeting between cannot be isolated. Back months are thin; check volume before reading a 15-minute bar at 9-12 months out. Replaces the 2-year-yield PROXY on rates.html and the window-not-meeting caveat on fed-path.html once wired.' },

  // ── Real yields and inflation pricing ─────────────────────────────────────
  { id: 'DFII5',  source: 'fred', group: 'inflation', label: '5y TIPS real yield', why: 'Nominal = real + breakeven; the real half is the genuine discount-rate hit.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'DFII10', source: 'fred', group: 'inflation', label: '10y TIPS real yield', why: 'The single biggest driver of gold and long-duration equities, and the one leg that separates a tightening from a repricing.', readBy: ['chapters', 'drill', 'weekMap', 'rates', 'netLiquidity', 'nowcast'], evidence: ['which-gold', 'fear-gold', 'broken-link-resolution'],
    trap: 'Stored to two decimals, so 5-session changes quantise to whole basis points -- coarser than the nominals, which matters when matching pre-event states.' },
  { id: 'T5YIE',  source: 'fred', group: 'inflation', label: '5y breakeven', why: 'What the market expects inflation to average over five years.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'T10YIE', source: 'fred', group: 'inflation', label: '10y breakeven', why: 'A breakeven move with a flat real yield is the market changing its mind about prices, not policy.', readBy: ['chapters', 'drill', 'weekMap', 'rates', 'nowcast'], evidence: ['oil-to-breakevens', 'crack-inflation-channel'] },
  { id: 'T5YIFR', source: 'fred', group: 'inflation', label: '5y5y forward', why: 'Inflation expected over five years starting five years out -- the leg least anchored to what has already printed.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'USEPUINDXD', source: 'fred', group: 'macro', label: 'US policy uncertainty (daily)', why: 'How much the US press is writing about policy and uncertainty together, day by day (Baker, Bloom, Davis).', readBy: ['policy-uncertainty-board'], evidence: ['fred-untested-range'], trap: 'daily and news-based, so it spikes on events and elections and the last few days can be revised' },
  { id: 'USEPUINDXM', source: 'fred', group: 'macro', label: 'US policy uncertainty (monthly)', why: 'The monthly version of the US index, with a longer and steadier history.', readBy: ['policy-uncertainty-board'], evidence: ['fred-untested-range'], trap: 'monthly series, published with a lag of a few weeks, so the last point is never this month' },
  { id: 'GEPUCURRENT', source: 'fred', group: 'macro', label: 'Global policy uncertainty (monthly)', why: 'The same idea across the largest economies, GDP-weighted.', readBy: ['policy-uncertainty-board'], evidence: [], trap: 'monthly, with GDP weights at current prices, and it lags the US daily index by weeks' },
  { id: 'EPUTRADE', source: 'fred', group: 'macro', label: 'Trade-policy uncertainty (monthly EPU category)', why: 'The share of articles on policy uncertainty that are about trade, the tariff-news gauge.', readBy: ['policy-uncertainty-board'], evidence: ['fred-untested-range'], trap: 'monthly; the category index runs far above the headline index, so compare it with itself' },
  { id: 'CPIAUCSL',      source: 'fred', group: 'inflation', label: 'CPI', why: 'What actually printed, against what was expected.', readBy: ['chapters'], evidence: ['surprise-size'] },
  { id: 'CPILFESL',      source: 'fred', group: 'inflation', label: 'Core CPI', why: 'The series policy actually reacts to.', readBy: ['chapters'], evidence: ['surprise-size'] },
  { id: 'PCEPILFE',      source: 'fred', group: 'inflation', label: 'Core PCE', why: 'The Fed’s stated target measure.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'PPIFIS',        source: 'fred', group: 'inflation', label: 'PPI final demand', why: 'Upstream price pressure before it reaches CPI.', readBy: ['chapters'], evidence: ['fred-untested-range'] },
  { id: 'CES0500000003', source: 'fred', group: 'inflation', label: 'Average hourly earnings', why: 'The wage leg of the inflation picture.', readBy: ['chapters'], evidence: ['event-impact-map'] },

  // ── Policy and funding ────────────────────────────────────────────────────
  { id: 'DFEDTARU', source: 'fred', group: 'policy', label: 'Fed funds target (upper)', why: 'The anchor every other rate is priced against.', readBy: ['rates', 'weekMap'], evidence: ['post-fomc-usd-drift', 'fed-two-moves'] },
  { id: 'SOFR', source: 'fred', group: 'policy', label: 'SOFR', why: 'Secured overnight funding -- where plumbing stress shows first.', readBy: ['rates', 'weekMap'], evidence: ['repo-stress-range', 'funding-stress'],
    trap: 'CALENDAR, NOT STRESS. The 99th percentile over the floor fires on a quarter of sessions (month-end balance sheets); take month-end out and 12 of the remaining 15 episodes land on the 14th-18th, which is mid-month tax and settlement -- corporate tax dates and Treasury settlement pull cash out of money market funds, the funds raise it in repo, and the bid for cash lifts the overnight rate. Tested twice, null both times. The daily FRED series is only the published reference rate -- the NY Fed API carries the percentiles a stress read actually needs.' },
  { id: 'EFFR', source: 'fred', group: 'policy', label: 'Effective fed funds', why: 'Where unsecured overnight money actually trades versus the target.', readBy: ['rates', 'weekMap'], evidence: ['fred-untested-range'] },
  { id: 'IORB', source: 'fred', group: 'policy', label: 'Interest on reserve balances', why: 'The floor the whole corridor sits on.', readBy: ['rates', 'weekMap'], evidence: [] },
  { id: 'IOER', source: 'fred', group: 'policy', label: 'Interest on excess reserves (retired)', why: 'The pre-2021 floor, spliced to IORB at 2021-07-29 so the history is continuous.', readBy: ['weekMap'], evidence: [],
    trap: 'Ends 2021-07-28 BY DESIGN. It is a historical leg, not a dead feed -- weekMapBuild splices it.' },
  { id: 'RPONTSYD',  source: 'fred', group: 'policy', label: 'Standing repo facility', why: 'The backstop that caps funding stress.', readBy: ['rates', 'weekMap'], evidence: ['funding-stress'],
    trap: 'THIS SERIES COUNTS TEST OPERATIONS. Most positive days since 2021 are $1-2M tests, and positives before 2021-07-28 predate the facility: never read "non-zero" as "drawn". Real take-up ($1bn or more, total series RPONTTLD) is 35 of 1,265 sessions since the facility opened, 11 episodes, all from 2024-09-30 (funding-stress, re-run 2026-12-27: too few to tell).' },
  { id: 'RRPONTSYD', source: 'fred', group: 'policy', label: 'Reverse repo', why: 'Drains reserves; one of the three legs of net liquidity.', readBy: ['rates', 'weekMap', 'netLiquidity', 'liquidityGate'], evidence: ['repo-stress-range'] },
  { id: 'WLCFLPCL',  source: 'fred', group: 'policy', label: 'Discount window', why: 'Who is borrowing at the penalty rate, which is a stress tell.', readBy: ['rates', 'weekMap'], evidence: ['fred-untested-range'],
    trap: 'THE LEVEL, NEVER THE USAGE FLAG. 94.7% of the 1,242 weeks since 2002 are non-zero, so "the discount window was used" means nothing -- the same trap RPONTSYD sets with its test operations. The level is the signal: 152.9bn in 2023-03 (SVB) and 110.7bn in 2008-10 against single-digit billions in a normal week. Untested here. Unlike the SRF its history spans two real bank crises, which is the gap funding-stress named and could not fill.' },
  { id: 'DTB3',   source: 'fred', group: 'policy', label: '3-month T-bill', why: 'Bill supply and the front end of the money curve.', readBy: ['weekMap'], evidence: ['fred-untested-range'] },
  { id: 'DTWEXEMEGS', source: 'fred', group: 'fx', label: 'Dollar index, emerging-market currencies', why: 'How much the dollar buys against emerging-market currencies: the other half of the broad dollar, and the half that carries the dollar-funding stress.', readBy: ['chain'], evidence: ['fred-untested-range'],
    trap: 'A trade-weighted index, so it lags a currency pair by a day or two. As a chain chip its link from the broad dollar held 100% of the windows where both moved (2026-10-23 screen). Descriptive, not a forecast.' },
  { id: 'DCPF3M', source: 'fred', group: 'policy', label: '3-month commercial paper', why: 'Unsecured corporate funding -- CP minus bills is a bank-stress spread.', readBy: ['weekMap'], evidence: ['fred-untested-range'],
    trap: 'Already pulled. I proposed adding it as a gap, which is the mistake this catalogue exists to prevent.' },

  // ── Balance sheet and liquidity ───────────────────────────────────────────
  { id: 'WALCL',   source: 'fred', group: 'liquidity', label: 'Fed balance sheet', why: 'The tide everything is meant to float on.', readBy: ['netLiquidity', 'liquidityGate', 'weekMap'], evidence: ['repo-stress-range', 'stock-bond-flip'] },
  { id: 'WTREGEN', source: 'fred', group: 'liquidity', label: 'Treasury general account', why: 'Drains or adds reserves as the Treasury spends.', readBy: ['netLiquidity', 'liquidityGate', 'weekMap'], evidence: ['fred-untested-range'] },
  { id: 'WRESBAL', source: 'fred', group: 'liquidity', label: 'Reserve balances', why: 'What is actually in the system after the drains.', readBy: ['weekMap'], evidence: ['fred-untested-range'] },
  { id: 'TOTBKCR', source: 'fred', group: 'liquidity', label: 'Bank credit', why: 'Whether the banking system is lending.', readBy: ['weekMap'], evidence: ['fred-untested-range'], trap: 'Weekly, and lagged about two weeks behind the daily board. Judge its freshness on its own cadence -- reading it against a daily series makes it look permanently broken.' },
  { id: 'NFCI',    source: 'fred', group: 'liquidity', label: 'Chicago Fed financial conditions', why: 'One composite to sanity-check the hand-built liquidity read.', readBy: ['netLiquidity'], evidence: ['fred-untested-range'], trap: 'Weekly, published Wednesdays for the prior week. It is a composite of 105 indicators, so it moves AFTER the things this desk already watches -- useful as a check, useless as a lead.' },

  // ── Credit ────────────────────────────────────────────────────────────────
  { id: 'BAMLH0A0HYM2', source: 'fred', group: 'credit', label: 'High-yield OAS', why: 'Lenders price the odds of not being repaid, a harder question than what a share is worth.', readBy: ['chapters', 'drill', 'weekMap', 'netLiquidity', 'liquidityGate', 'macro'], evidence: ['mv-creditstack-range', 'stock-bond-flip'],
    trap: 'ONLY ~3 YEARS OF HISTORY, AND IT IS A LICENSING LIMIT, NOT AN ENDPOINT ONE. FRED serves the ICE BofA OAS series from 2023-10-02 -- 786 observations -- and the KEYED api returns exactly the same 786, while VIXCLS returns 9,285 from 1990 on the same call. There is no FRED route to more. The pages do NOT mislabel it: chapterEngine derives its window from the actual point count, so Chapter H prints "2.2-year range" rather than claiming five. The limit is what the number can MEAN -- a credit percentile over a window containing no crisis cannot say whether spreads are historically wide, only whether they are wide for the last two years. For anything needing a cycle use Moody’s AAA10Y/BAA10Y (10,935 and 10,188 observations, back to the 1980s), which is why js/creditStressEngine.js moved to them in 2026-07; note they are yields-minus-Treasury, not OAS, so the levels are not interchangeable.' },
  { id: 'BAMLC0A0CM',   source: 'fred', group: 'credit', label: 'Investment-grade OAS', why: 'The top of the stack; IG moving without HY says something different from both moving.', readBy: ['chapters', 'drill', 'weekMap'], evidence: ['mv-creditstack-range'], trap: 'Same ~3-year FRED window as the high-yield leg -- see BAMLH0A0HYM2.' },
  { id: 'BAMLH0A3HYC',  source: 'fred', group: 'credit', label: 'CCC OAS', why: 'The bottom of the stack -- where stress shows first.', readBy: ['chapters', 'drill'], evidence: ['mv-creditstack-range'], trap: 'Same ~3-year FRED window as the high-yield leg -- see BAMLH0A0HYM2.' },
  { id: 'BAMLEMCBPIOAS', source: 'fred', group: 'credit', label: 'Emerging-market corporate OAS', why: 'The extra yield emerging-market companies pay over Treasuries: lenders\u2019 nerves about borrowers outside the US.', readBy: ['chain'], evidence: [],
    trap: 'Descriptive only. As a chain chip its link to US junk spreads held 100% of the windows where both moved (2026-10-23 screen, analysis/chain_candidates.mjs), but those windows were 21% of the total and the series carries only ~3 years on FRED. Not a forecast.' },
  { id: 'AAA10Y', source: 'fred', group: 'credit', label: 'Moody’s Aaa minus 10y', why: 'The long-history credit leg. Exists because the ICE OAS series below only carry ~3 years, which is not a cycle.', readBy: ['creditStress'], evidence: ['fred-untested-range'] },
  { id: 'BAA10Y', source: 'fred', group: 'credit', label: 'Moody’s Baa minus 10y', why: 'The credit spread proper, and with Aaa gives the quality slope. 10,188 observations against the ICE series’ 787.', readBy: ['creditStress'], evidence: ['fred-untested-range'] },

  // ── Volatility ────────────────────────────────────────────────────────────
  { id: 'VIXCLS', source: 'fred', group: 'vol', label: 'VIX', why: 'What the market charges for equity insurance.', readBy: ['drill', 'weekMap', 'netLiquidity', 'macro', 'chapters'], evidence: ['vix-inversion', 'mv-vixterm-range', 'fear-gold'] },
  { id: 'GVZCLS', source: 'fred', group: 'vol', label: 'Gold implied vol (GVZ)', why: 'The only live option-implied vol this desk has for a tradeable it actually trades.', readBy: ['cvol', 'ivForecast'], evidence: ['iv-over-rv-wider'] },
  { id: 'EVZCLS', source: 'fred', group: 'vol', label: 'EUR/USD implied vol (EVZ)', why: 'The one FX option-implied vol feed -- what the market pays to hedge the euro.', readBy: ['cvol', 'volForecastBench'], evidence: [],
    trap: 'DEAD: last print 2025-03-11. /api/cvol flags it stale and the brief ignored that for months, narrating a 570-day-old 10.68 at "84.8th percentile" against today’s realized vol. Fixed 2026-10-01. Replacing the feed is unfinished business -- CBOE still computes EVZ.' },
  { id: 'OVXCLS', source: 'fred', group: 'vol', label: 'Oil implied vol (OVX)', why: 'Insurance on crude, the other commodity that drives this board.', readBy: ['chapters'], evidence: ['fred-untested-range'] },

  // ── FX ────────────────────────────────────────────────────────────────────
  { id: 'DTWEXBGS', source: 'fred', group: 'fx', label: 'Broad dollar index', why: 'The unit everything else is priced in.', readBy: ['drill', 'weekMap', 'chapters'], evidence: ['post-fomc-usd-drift'] },
  { id: 'DEXUSEU', source: 'fred', group: 'fx', label: 'USD/EUR', why: 'Official daily FX fixings, for macro work where OANDA’s intraday tape is the wrong granularity.', readBy: ['regime'], evidence: ['fred-untested-range'], trap: 'H.10 release -- lags several days. Not a live quote.' },
  { id: 'DEXJPUS', source: 'fred', group: 'fx', label: 'JPY/USD', why: 'Official daily yen fixing — the carry leg, and the one policy divergence shows up in first.', readBy: ['regime'], evidence: ['fred-untested-range'] },
  { id: 'DEXUSUK', source: 'fred', group: 'fx', label: 'USD/GBP', why: 'Official daily sterling fixing, for month-scale regime work rather than the live tape.', readBy: ['regime'], evidence: ['fred-untested-range'] },
  { id: 'DEXCAUS', source: 'fred', group: 'fx', label: 'CAD/USD', why: 'Official daily CAD fixing — the commodity-dollar leg of the regime table.', readBy: ['regime'], evidence: ['fred-untested-range'] },
  { id: 'DEXSZUS', source: 'fred', group: 'fx', label: 'CHF/USD', why: 'Official daily CHF fixing — the haven leg, and the one that moves on SNB rather than growth.', readBy: ['regime'], evidence: ['fred-untested-range'] },
  { id: 'DEXUSAL', source: 'fred', group: 'fx', label: 'USD/AUD', why: 'Official daily AUD fixing — the China-and-growth proxy of the majors.', readBy: ['regime'], evidence: ['fred-untested-range'] },
  { id: 'DEXUSNZ', source: 'fred', group: 'fx', label: 'USD/NZD', why: 'Official daily NZD fixing — the smallest and most carry-sensitive of the majors.', readBy: ['regime'], evidence: ['fred-untested-range'] },
  { id: 'DEXCHUS', source: 'fred', group: 'fx', label: 'CNY/USD', why: 'The managed rate, as a policy signal rather than a trade.', readBy: ['regime'], evidence: ['fred-untested-range'] },

  // ── Commodities ───────────────────────────────────────────────────────────
  { id: 'DCOILWTICO', source: 'fred', group: 'commodity', label: 'WTI crude', why: 'Load-bearing for inflation expectations and every commodity currency.', readBy: ['crack', 'weekMap', 'brief'], evidence: ['oil-to-breakevens', 'crack-inflation-channel'],
    trap: 'Prints badly: +16.6% on 2026-09-28 and -16.1% on 2026-04-08 with no matching OANDA move, 2 such days in 125. Holidays are EMPTY (not zero) and parseFloat drops them. js/sourceConflict.js now names it when it misbehaves.' },
  { id: 'DGASNYH',  source: 'fred', group: 'commodity', label: 'RBOB gasoline', why: 'The refined leg of the 3-2-1 crack.', readBy: ['crack'], evidence: ['crack-inflation-channel', 'crack-blowout-range'] },
  { id: 'DHOILNYH', source: 'fred', group: 'commodity', label: 'Heating oil', why: 'The distillate leg of the crack.', readBy: ['crack'], evidence: ['crack-inflation-channel'] },
  { id: 'DHHNGSP',  source: 'fred', group: 'commodity', label: 'Henry Hub natural gas', why: 'The energy leg that is not oil, for the scan board.', readBy: ['drill'], evidence: ['fred-untested-range'] },
  { id: 'DGORDER',  source: 'fred', group: 'growth', label: 'Durable goods orders', why: 'A real-economy leg for the growth read.', readBy: ['chapters'], evidence: ['fred-untested-range'] },

  // -- Foreign rates: the legs of the one validated directional sleeve --------
  // OECD monthly series, which is exactly why the sleeve trades a z-scored SPREAD and
  // not a level: a monthly leg cannot carry a daily signal.
  { id: 'IRLTLT01DEM156N', source: 'fred', group: 'foreign', label: 'Germany 10y', why: 'The bund leg of the US-vs-foreign 10-year spread.', readBy: ['fredDash', 'yieldSpread'], evidence: ['multi-spread-sleeve', 'nonus-yield-gap-label'] },
  { id: 'IRLTLT01GBM156N', source: 'fred', group: 'foreign', label: 'UK 10y', why: 'The gilt leg -- and gilts leading Treasuries is a signal in its own right.', readBy: ['fredDash', 'yieldSpread'], evidence: ['multi-spread-sleeve', 'nonus-yield-gap-range'] },
  { id: 'IRLTLT01JPM156N', source: 'fred', group: 'foreign', label: 'Japan 10y', why: 'The JGB leg, and the anchor of the global carry trade.', readBy: ['fredDash', 'yieldSpread'], evidence: ['multi-spread-sleeve', 'yen-into-yields'] },
  { id: 'IRLTLT01AUM156N', source: 'fred', group: 'foreign', label: 'Australia 10y', why: 'The AUD long leg of the spread sleeve.', readBy: ['fredDash', 'yieldSpread'], evidence: ['multi-spread-sleeve'] },
  { id: 'IRLTLT01CAM156N', source: 'fred', group: 'foreign', label: 'Canada 10y', why: 'The CAD long leg of the spread sleeve.', readBy: ['fredDash', 'yieldSpread'], evidence: ['multi-spread-sleeve'] },
  { id: 'IRLTLT01CHM156N', source: 'fred', group: 'foreign', label: 'Switzerland 10y', why: 'The CHF long leg of the spread sleeve.', readBy: ['fredDash', 'yieldSpread'], evidence: ['multi-spread-sleeve'] },
  { id: 'IRSTCI01DEM156N', source: 'fred', group: 'foreign', label: 'Germany short rate', why: 'The 2-year-equivalent leg; the front end is where the validated version of the sleeve trades.', readBy: ['fredDash', 'yieldSpread'], evidence: ['yield-spread-sleeve'] },
  { id: 'BOE_IUDBEDR_M', source: 'boe', group: 'foreign', label: 'UK Bank Rate (BoE IADB IUDBEDR, monthly mean)', why: 'Sterling short leg for the front-end spread, curve and carry. Replaced IR3TIB01GBM156N (FRED/OECD), which stopped printing in 2026-01.', readBy: ['fredDash', 'yieldSpread', 'yieldCurve', 'carry', 'econTrend', 'mve'], evidence: ['yield-spread-sleeve'] },
  { id: 'IRSTCI01JPM156N', source: 'fred', group: 'foreign', label: 'Japan short rate', why: 'The yen short leg -- the carry trade’s funding cost.', readBy: ['fredDash', 'yieldSpread'], evidence: ['yield-spread-sleeve'] },
  { id: 'IR3TIB01AUM156N', source: 'fred', group: 'foreign', label: 'Australia 3-month interbank', why: 'AUD short leg for the front-end spread.', readBy: ['fredDash', 'yieldSpread'], evidence: ['yield-spread-sleeve'] },
  { id: 'IRSTCI01CAM156N', source: 'fred', group: 'foreign', label: 'Canada short rate', why: 'CAD short leg for the front-end spread.', readBy: ['fredDash', 'yieldSpread'], evidence: ['yield-spread-sleeve'] },
  { id: 'IR3TIB01CHM156N', source: 'fred', group: 'foreign', label: 'Switzerland 3-month interbank', why: 'CHF short leg for the front-end spread.', readBy: ['fredDash', 'yieldSpread'], evidence: ['yield-spread-sleeve'],
    trap: 'A REPLACEMENT. The original CHF short series was discontinued 2024-03 and USDCHF’s z silently went null until this was swapped in on 2026-07-21. A dead foreign leg does not error -- it just stops producing signals for that one pair.' },
  { id: 'BAMLH0A1HYBB', source: 'fred', group: 'credit', label: 'BB OAS', why: 'The top of junk, for the quality spread within high yield.', readBy: ['fredDash'], evidence: [], trap: 'Same ~3-year FRED window as the rest of the ICE stack -- see BAMLH0A0HYM2.' },
  { id: 'VXVCLS', source: 'fred', group: 'vol', label: 'VIX 3-month (FRED route)', why: 'The 3-month leg of the VIX term structure, for the inversion read.', readBy: ['fredDash'], evidence: ['vix-inversion', 'mv-vixterm-range'],
    trap: 'A SECOND ROUTE to the same number -- the drill bundle takes VIX3M straight from CBOE. Two sources for one series is how they end up disagreeing.' },

  // -- The carry sleeve's own funding legs (server.js CARRY_PAIRS) ------------
  // A SECOND set of short-rate series, overlapping the dashboard's: the carry read keys
  // every currency to the IR3TIB01 3-month interbank family so the legs are comparable,
  // where the dashboard mixes IRSTCI01 and IR3TIB01 by availability. Same economics,
  // different series, and worth knowing before anyone compares the two numbers.
  { id: 'IR3TIB01USM156N', source: 'fred', group: 'foreign', label: 'US 3-month interbank', why: 'The funding leg every carry pair is quoted against.', readBy: ['carry'], evidence: ['yield-spread-sleeve'] },
  { id: 'IR3TIB01EZM156N', source: 'fred', group: 'foreign', label: 'Euro-area 3-month interbank', why: 'EUR funding leg for the carry read.', readBy: ['carry'], evidence: ['yield-spread-sleeve'] },
  { id: 'IR3TIB01JPM156N', source: 'fred', group: 'foreign', label: 'Japan 3-month interbank', why: 'JPY funding leg -- the short side of most carry.', readBy: ['carry'], evidence: ['yield-spread-sleeve'] },
  { id: 'IR3TIB01CAM156N', source: 'fred', group: 'foreign', label: 'Canada 3-month interbank', why: 'CAD funding leg for the carry read.', readBy: ['carry'], evidence: ['yield-spread-sleeve'] },
  { id: 'IR3TIB01NZM156N', source: 'fred', group: 'foreign', label: 'New Zealand 3-month interbank', why: 'NZD funding leg -- historically the long side of the classic carry pair.', readBy: ['carry'], evidence: ['yield-spread-sleeve'] },

  // -- Implied vol, which is NOT a FRED series and is why it kept getting missed --------
  // The catalogue was FRED-shaped and these were invisible in it, so I twice recommended
  // building an FX implied-vol feed that has been running nightly all along. They are
  // listed here precisely so the next search for "do we have IV" ends at this file.
  { id: 'oi_store.ivTermStructure', source: 'cme', group: 'vol', label: 'IV term structure (CME settles)',
    why: 'THE live implied-vol source. oi_recon/ captures CME QuikStrike settles every night and ivTermStructure() computes a per-expiry curve onto oi_store for 41 instruments, with day-over-day change. Collapse it with constantMaturityIV() for an iv30 comparable with the IV forecast ladder.',
    readBy: ['volIntelligence', 'morningBrief', 'ivLadderExport', 'oi'], evidence: ['iv-over-rv-wider'],
    // NOTE: the 2026-09-23 finding that settlement-derived IV beats realized vol 7/7 was
    // never banked into js/deskEvidence.js -- it exists only as a note. Cited here would
    // be a ghost id, which the catalogue test correctly refused.
    trap: 'Quote iv30, NOT the front expiry: IV is per CALENDAR day, so a 1-3 DTE expiry spanning a weekend reads artificially low -- EUR/USD on 2026-10-02 showed a 14.32% front at 1 DTE against an iv30 of 7.46%.' },
  { id: 'oi_store.riskReversal', source: 'cme', group: 'vol', label: 'Risk reversal (CME settles)',
    why: 'The FX skew read -- which side the market is paying up to hedge. Present only on days the per-strike chain was captured, not every day.',
    readBy: ['volIntelligence', 'morningBrief'], evidence: [],
    trap: 'Positioning and SIZE only. No validated directional read from skew on this desk, and absence on a given day is a capture gap, not a flat market.' },
  { id: 'js/data/cmeCvolEod.json', source: 'cme', group: 'vol', label: 'CME CVOL (static export)',
    why: 'ATM, skew and convexity for 7 FX/gold products back to 2016. Useful HISTORY for research (js/fxVolCarryEngine.js builds the VRP backtest on it).',
    readBy: ['impliedVolCore', 'fxVolCarry'], evidence: [],
    trap: 'NOT A FEED. A manual parquet conversion (scripts/convertCmeCvol.py), last run 2026-08-21, and CME’s own endpoints 403 so it cannot be automated. For TODAY’s implied vol use oi_store.ivTermStructure above -- the brief was pointed at this file by mistake on 2026-10-02 while a same-day term structure sat beside it.' },

  // -- The CBOE vol surface, pulled daily and largely unexamined -------------
  // _CBOE_EXTRA in server.js fetches these straight from CBOE's daily CSVs into the drill
  // bundle. They were in no catalogue and no ledger entry, which is how a teaching clip
  // ended up pointing at two series this desk already had.
  { id: 'cboe:VIX3M', source: 'cboe', group: 'vol', label: 'VIX 3-month', why: 'The back leg of the VIX term structure. VIX above it is the inversion the desk trades as a RANGE signal.', readBy: ['drill', 'chapters', 'marketView'], evidence: ['vix-inversion', 'mv-vixterm-range'] },
  { id: 'cboe:VIX9D', source: 'cboe', group: 'vol', label: 'VIX 9-day', why: 'The front of the term structure — what is priced for this week specifically, which is where an event sits.', readBy: ['drill'], evidence: [] },
  { id: 'cboe:VIX6M', source: 'cboe', group: 'vol', label: 'VIX 6-month', why: 'The far end, for the full curve shape rather than a single slope.', readBy: ['drill'], evidence: [] },
  { id: 'cboe:SKEW', source: 'cboe', group: 'vol', label: 'CBOE SKEW index', why: 'The cost of TAIL puts relative to at-the-money — the asymmetry the VIX level cannot show. 1,505 daily observations from 2020-10.', readBy: ['drill'], evidence: [],
    trap: 'PULLED DAILY, NEVER TESTED, NEVER DISPLAYED. The desk has three vol LEVEL findings validated and the two series describing the SHAPE of the surface (this and VVIX) sitting unexamined. Any test of it must disentangle SKEW from the VIX level first -- they co-move, and the control is the study.' },
  { id: 'cboe:VVIX', source: 'cboe', group: 'vol', label: 'VVIX (vol of vol)', why: 'What the market pays for optionality ON volatility — how unstable the vol estimate itself is.', readBy: ['drill'], evidence: [], trap: 'Same as SKEW: 1,506 daily observations, no verdict, not displayed.' },
  { id: 'cboe:VXN', source: 'cboe', group: 'vol', label: 'Nasdaq volatility (VXN)', why: 'The VIX for the Nasdaq — lets an equity vol read separate tech from the broad index.', readBy: ['drill'], evidence: [] },
  { id: 'cboe:RVX', source: 'cboe', group: 'vol', label: 'Russell volatility (RVX)', why: 'Small-cap implied vol, the leg a VIX-only read misses entirely.', readBy: ['drill'], evidence: [] },
  { id: 'cboe:DSPX', source: 'cboe', group: 'vol', label: 'CBOE Dispersion Index', why: 'Implied spread between single-name and index volatility — the crowded-into-one-trade shape. Free, no key, back to 2014; FRED does not carry it.', readBy: ['drill', 'marketView'], evidence: ['dispersion-crowded-week', 'dispersion-reset', 'mv-dispersion-range'] },
  { id: 'cboe:COR1M', source: 'cboe', group: 'vol', label: 'Implied correlation, 1 month', why: 'Dispersion read from the other side: the option-implied correlation of the S&P’s largest names. Added 2026-10-19 from the Crown "calm is not safe" clip, which names it as the screen series; 4th percentile of twenty years that day. OHLC file (CLOSE taken by header), 2006→.', readBy: ['drill', 'marketView'], evidence: [], trap: 'Same object as DSPX in another unit — do not count the two as independent confirmation.' },
  { id: 'cboe:COR3M', source: 'cboe', group: 'vol', label: 'Implied correlation, 3 months', why: 'The three-month leg of the same measure, so the term structure of implied correlation can be read beside the VIX curve. 2006→.', readBy: ['drill'], evidence: [] },
  { id: 'cboe:VIXEQ', source: 'cboe', group: 'vol', label: 'Single-name implied vol (VIXEQ)', why: 'The weighted average implied vol of the S&P constituents; VIXEQ − VIX is the spread the clip puts on the screen. 2014→, same CSV family as DSPX.', readBy: ['drill', 'marketView'], evidence: [], trap: 'VIXEQ − VIX and DSPX are two formulas on the same inputs; corr ≈ 1. One is enough for a test.' },
  { id: 'yahoo:^MOVE', source: 'yahoo', group: 'vol', label: 'ICE BofA MOVE (bond vol)', why: 'The VIX of the Treasury market — the one series the 2026-10-02 clip audit found the desk deciding it needed (a 0.6-weight factor in the COG risk gate abstaining for want of it) and not pulling. Daily close 2002-11→ on the keyless Yahoo chart path. Wired 2026-10-19 by owner decision into the drill bundle and the COG risk gate.', readBy: ['drill', 'marketView', 'cogRiskGate'], evidence: [], trap: 'Yahoo quotes the index close only; intraday “Treasury vol through the roof” claims cannot be checked against it.' },
  { id: 'bis:LBS_USD_XB', source: 'bis', group: 'liquidity', label: 'Cross-border USD bank credit, 4Q FX-adjusted growth (BIS LBS)', why: 'The bank-lending leg of the money chain: how fast banks are lending dollars across borders (Bruno-Shin risk-taking channel). Added 2026-10-20 from the BIS file C.OG shared.', readBy: ['bankCredit', 'today'], evidence: ['bank-credit-dollar-dxy', 'bank-credit-dollar-nasdaq'],
    trap: 'Arrives ~4 months after the quarter and back quarters are revised; only the latest vintage is served, so history carries revision lookahead. bank_credit_v1 records the date each quarter was first seen. Use FX-adjusted flows (measure F), never stock changes: a moving dollar fakes euro/yen growth.' },
  { id: 'bis:LBS_NBFI', source: 'bis', group: 'liquidity', label: 'Cross-border credit to non-bank financials + Cayman USD (BIS LBS)', why: 'Who is borrowing: hedge funds, money funds and fund vehicles (the Treasury basis / repo footprint). Sector split only from 2014.', readBy: ['bankCredit'], evidence: [] },
  { id: 'bis:LBS_JPY_XJP', source: 'bis', group: 'liquidity', label: 'Yen lent to borrowers outside Japan (BIS LBS)', why: 'The yen carry-funding footprint by borrower country: where an unwind like August 2024 would bite.', readBy: ['bankCredit'], evidence: [] },
  { id: 'SWPT', source: 'fred', group: 'liquidity', label: 'Fed central-bank liquidity swaps drawn (H.4.1 weekly)', why: 'The direct weekly read of an offshore dollar shortage: foreign central banks borrowing dollars from the Fed (2008, 2011, 2020). Added 2026-10-21 with the funding archive.', readBy: ['fundingRead', 'deskWatch'], evidence: ['fred-untested-range'] },
  { id: 'SOFRVOL', source: 'fred', group: 'liquidity', label: 'SOFR volume (repo market size)', why: 'How much leverage is financed overnight in Treasury repo.', readBy: ['fundingRead'], evidence: ['fred-untested-range'] },
  { id: 'NDFFRIW027SBOG', source: 'fred', group: 'liquidity', label: 'Foreign-related banks: net due to related foreign offices (H.8 weekly)', why: 'Dollars moving between foreign banks’ US branches and their head offices: a weekly read of offshore dollar flows.', readBy: ['fundingRead'], evidence: ['fred-untested-range'], trap: 'H.8 revises every week and the seasonally adjusted series moves on re-estimation; ALFRED vintages only start in 2012.' },
  { id: 'WMTSECL1', source: 'fred', group: 'liquidity', label: 'Foreign-official Treasury custody holdings at the Fed (H.4.1 weekly)', why: 'Reserve managers selling Treasuries, usually to defend a currency or raise dollars.', readBy: ['fundingRead', 'deskWatch'], evidence: ['fred-untested-range'] },
  { id: 'cftc:TFF_UST_LEV', source: 'cftc', group: 'liquidity', label: 'Leveraged-fund net Treasury futures, 2Y+5Y+10Y+bond, $bn face (TFF)', why: 'The size of the Treasury cash-futures basis trade; its unwinds spiked Treasury vol in 2020 and 2025.', readBy: ['fundingRead', 'deskWatch'], evidence: ['nbfi-rates-vol'], trap: 'Face value, not duration-weighted; a week counts only when all four contracts reported. Contract names changed in 2022.' },
  // 2026-11-27, js/macroCapture.js (plans/DATA_CAPTURE_G10.md): the G10 rates / funding / repo / auction / intraday-vol capture. Archived from the first run; no reader yet.
  { id: 'archive:g10_yields', source: 'cbanks', group: 'foreign', label: 'G10 government yields, daily (CA, AU, SE, NO, EA AAA, DE, JP, UK gilts)', why: 'The G10 system needs every currency’s own curve daily, not the monthly OECD series: 2y for policy expectations, 10y for term premium, the spread to US for the rate differential behind each pair.', readBy: ['archive'], evidence: [], trap: 'Different sources fix at different times (Tokyo, Sydney, London, Toronto close), so a same-date join mixes time zones. EA is the ECB AAA fitted curve, not Bunds; DE_2Y/5Y/10Y (Bundesbank par yields, from 1997, added 2026-12-22) are the Bunds.' },
  { id: 'archive:nyfed', source: 'nyfed', group: 'liquidity', label: 'SOFR / BGCR / TGCR / EFFR / OBFR with 1st-99th percentiles and volume; ON RRP take-up', why: 'Funding stress shows first in the tails: SOFR 99th percentile above IORB, or the SOFR-TGCR gap widening, before the median moves.', readBy: ['archive'], evidence: [] },
  { id: 'archive:ofr', source: 'ofr', group: 'liquidity', label: 'Repo rates and volumes by segment (DVP, GCF, tri-party); money-fund holdings', why: 'Where the repo is: cleared dealer repo (DVP/GCF) against tri-party cash lenders, and how much money-fund cash sits in Treasuries, repo and the Fed RRP.', readBy: ['archive'], evidence: [], trap: 'Preliminary prints, revised; MMF holdings are monthly and arrive about 5 weeks after month end.' },
  { id: 'archive:ust_auctions', source: 'treasury', group: 'curve', label: 'Treasury auction results (yield, bid-to-cover, indirect / direct / dealer shares)', why: 'Demand for duration at the point of sale: a weak indirect share or a high dealer take-down is the supply pressure the term premium prices later.', readBy: ['archive'], evidence: [], trap: 'No when-issued yield is published, so the tail cannot be computed from this alone.' },
  { id: 'archive:i15', source: 'yahoo', group: 'vol', label: '15-minute MOVE, DXY, US yields, Treasury and STIR futures, VIX, credit and bank ETFs', why: 'Intraday bond vol and dollar: whether a rates shock happened in the US session, and how fast. Yahoo keeps about 60 days, so it is lost unless captured.', readBy: ['archive'], evidence: [], trap: 'MOVE prints only in US cash hours (about 26 bars a day); futures are the front month and jump at the roll.' },
  { id: 'yahoo:DX-Y.NYB', source: 'yahoo', group: 'fx', label: 'ICE US dollar index (DXY), daily', why: 'The real DXY close, beside the Fed broad index (weekly release) and the desk’s rebuilt DXY (js/dxyIce.js).', readBy: ['archive'], evidence: [] },
  // 2026-11-28, js/g10FreeCapture.js (plans/DATA_CAPTURE_G10.md §3 phase 3): the free G10 sources. Archived from the first run; no reader yet.
  { id: 'archive:boe_glc', source: 'boe', group: 'foreign', label: 'BoE fitted gilt curves: nominal, real, implied inflation and SONIA OIS spot, 0.5y to 40y, daily', why: 'The whole UK curve, not three points: the gilt term premium and the real / breakeven split behind GBP, from 1979 (nominal), 1985 (real) and 2009 (OIS).', readBy: ['archive'], evidence: [], trap: 'Fitted (Anderson-Sleath spline), not traded yields, and published the next morning; the long end beyond 25y only exists from 2016. Real and inflation are RPI-linked.' },
  { id: 'archive:boe_iadb_g10', source: 'boe', group: 'foreign', label: 'UK gilt zero-coupon nominal / real / implied inflation 5, 10, 20y (BoE IADB)', why: 'The long daily UK real-yield and breakeven history in one cheap pull, back to 1982-85.', readBy: ['archive'], evidence: [] },
  { id: 'archive:sonia_tails', source: 'boe', group: 'liquidity', label: 'SONIA 10th / 25th / 75th / 90th percentiles and volume', why: 'Sterling funding stress shows in the tails and the volume before the rate moves, as SOFR’s 99th percentile does in dollars.', readBy: ['archive'], evidence: [], trap: 'Percentiles only from the 2018-04-23 reform; the BoE publishes the 10th/90th, not the 1st/99th the NY Fed gives.' },
  { id: 'archive:boe_weekly', source: 'boe', group: 'liquidity', label: 'BoE weekly report: reserves, notes, APF loan, TFSME, repo operations (Wednesday)', why: 'UK quantitative tightening and reserve scarcity: reserves falling as the APF runs down, and how much the banks borrow back through the repo facilities.', readBy: ['archive'], evidence: [], trap: 'Several lines stop on 21 Sep 2022 when the report was restated (the short-term OMO series among them); a stop there is the restatement, not a feed failure.' },
  { id: 'archive:snb', source: 'cbanks', group: 'foreign', label: 'Swiss Confederation yields 2/5/10y and SARON (SNB data portal)', why: 'The CHF leg of the G10 rate differentials, daily; SARON for the overnight leg.', readBy: ['archive'], evidence: [], trap: 'rendoeid lists only bonds still outstanding, so 2y/5y interpolated from it start in 2025/2022; the long history is the SNB spot curve (1988 to 2025-07-31, discontinued, pulled on the deep fill). rendoeid is published monthly, a month behind.' },
  { id: 'archive:ecb_money', source: 'cbanks', group: 'liquidity', label: '€STR percentiles, volume, banks and transactions; M3; loans to firms and households; Bank Lending Survey', why: 'The euro funding tails and the euro credit cycle (money, loan growth, banks’ own view of standards and demand) for the EUR leg.', readBy: ['archive'], evidence: [], trap: 'BLS quarters are dated the first day of the survey quarter, published in that quarter’s first month; loans are adjusted for sales and securitisation; M3 and loans are in EUR millions.' },
  { id: 'archive:tona', source: 'cbanks', group: 'policy', label: 'TONA (BoJ uncollateralised overnight call rate): average, high, low', why: 'The JPY overnight leg, daily, from the BoJ itself rather than a monthly OECD mirror.', readBy: ['archive'], evidence: [] },
  { id: 'archive:tic_mfh', source: 'treasury', group: 'liquidity', label: 'TIC major foreign holders of Treasuries by country, monthly from 2000', why: 'Who is buying or selling Treasuries: Japan, China, the UK custody centres, and the foreign-official total.', readBy: ['archive'], evidence: [], trap: 'Custody-based: UK, Belgium, Luxembourg and Cayman hold other countries’ bonds; about seven weeks late; the 2011 benchmark revision gives June 2011 twice (the revised column is kept).' },
  { id: 'imf:country_money', source: 'imf', group: 'foreign', label: 'IMF IIP and BOP: net position abroad, current account, foreign buying of shares and bonds, 13 economies, quarterly (with World Bank yearly GDP)', why: 'How strong each country stands against the rest of the world and whether foreign money is still arriving (owner, 2027-01-01): the slow pull behind a currency.', readBy: ['country-money'], evidence: [], trap: 'Three to six months late and revised; the net position moves with share prices and exchange rates as well as with flows, so a rise is not new saving; shares and bonds leave out factories and bank loans; World Bank GDP is the last full year.' },
  { id: 'archive:cofer', source: 'imf', group: 'fx', label: 'IMF COFER: world FX reserves by currency (USD, EUR, JPY, GBP, CNY, AUD, CAD, CHF), $ and share', why: 'The slow structural demand for each reserve currency: the de-dollarisation question, quarterly from 1999.', readBy: ['archive'], evidence: [], trap: 'Shares are of ALLOCATED reserves only; AUD/CAD start 2012, CNY 2016; exchange-rate moves change the shares with no flow.' },
  { id: 'archive:cftc_tff', source: 'cftc', group: 'liquidity', label: 'CFTC TFF by trader group for G10 + EM FX, Treasury, SOFR, fed funds, Eurodollar, €STR and SOFR swap futures, weekly from 2006', why: 'Asset managers against leveraged funds against dealers in each currency and rate future: who holds the trade, not just its size.', readBy: ['archive'], evidence: [], trap: 'Contracts renamed in Feb 2022; each market stitches its old and new names. Futures only (no options). The live COT table (archive/tables/cot/) takes the FIRST name that returns data, so its GBP, NZD, TU, TY, US and USD history starts in 2022; this table is the full one.' },
  { id: 'yahoo:gilt_etfs', source: 'yahoo', group: 'foreign', label: 'UK gilt ETFs IGLT.L, INXG.L, VGOV.L: daily and 15-minute', why: 'A traded, intraday read of gilts and linkers while the Long Gilt future has no feed (IBKR needs an ICE Europe subscription).', readBy: ['archive'], evidence: [], trap: 'Prices in GBP pence-or-pounds as Yahoo quotes them, LSE hours only, and ETF NAV drifts with coupons and rolls: use returns, not yields.' },
];

export const byId = id => CATALOGUE.find(c => c.id === id) ?? null;
export const byGroup = g => CATALOGUE.filter(c => c.group === g);
export const GROUPS = [...new Set(CATALOGUE.map(c => c.group))];

/** Series with a known trap — the ones that have already cost something. */
export const withTraps = () => CATALOGUE.filter(c => c.trap);

/**
 * Pulled, displayed, and never actually tested.
 *
 * This is the list the question "what else should we pull?" should be answered from. On
 * 2026-10-01 it held T10Y2Y -- the most famous spread in macro, in the repo for months,
 * never scored.
 */
export const untested = () => CATALOGUE.filter(c => !c.evidence?.length);
