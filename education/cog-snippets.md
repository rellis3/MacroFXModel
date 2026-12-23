# COG Snippets

Short messages from C.OG (Colez Trades) and the Discord worth keeping: odd answers,
rules of thumb, worked examples. One entry per snippet, newest at the bottom.

Each entry has:
- **the snippet as posted**, verbatim, with names and channel;
- **the explanation**, which is ours and is kept separate so the original stays clean;
- **how it maps to this repo**, where it does.

The longer course material lives in `micro learning bank.md`. This file is for the
one-off messages.

Longer C.OG videos have their own notes files:
- `progression-path-breakdown-notes.md`: variance vs drift, the benchmark, paper
  trading, and prop-firm challenges net of costs
- `macro-variable-context-relevance-notes.md`: a macro series leading NQ, and the
  confirmation lag

---

## 1. Stop placement from an MAE table: "none of the above" (#Vip-Discussion, 2026-09-26)

**Context:** Jordan (CT) ran an MAE analysis on a forecast's trades and asked C.OG which
statistic to set the stop from: mean, median, P75 or P90.

![MAE table](cog_snippets/2026-09-26-mae-stop-table.png)

**The table as posted:**

| Instrument | Stop (ticks) | Mean | Median | P75 | P90 |
|---|---|---|---|---|---|
| GOLD | 75 | 43.8 | 33.8 | 76.3 | 86.8 |
| NQ | 150 | 107.7 | 114.0 | 161.4 | 185.1 |
| EURUSD | 12 | 10.9 | 12.2 | 14.5 | 18.2 |
| USDJPY | 12 | 10.1 | 12.0 | 13.8 | 16.8 |

**Jordan's question:** "Mean median p75 or p90?"

**C.OG's response (verbatim):**

> none of the above xD
>
> The correct approach:
> So model and test in the data what changes does actual yield any predictive power
> That's then going to be your noise threshold
> Anything below that you don't include
> Then past that threshold you're then going to have a noise threshold for each horizon type
> Let's say
> 2 weeks
> 1 month
> 1.5 months
> 2 months
> So on all the way up to maybe 6 or 12 months
> This will then give you a distribution of results so you can can then see what carried the best value

**The analogy that followed (verbatim):**

> The everyday analogy first: imagine you're deciding how many layers of clothing to wear
> tomorrow, and you only get to look at "the weather over the last N days" to decide. Look
> back just 1 day and you might catch a freak warm afternoon and underdress. Look back a
> full year and you'll always get "average" advice that ignores you're actually in the
> middle of a cold snap right now. Somewhere in between is a window long enough to smooth
> out random daily noise, but short enough to still notice "oh, it's actually gotten colder
> this month" before you're shivering. That's exactly the tradeoff being tuned here — just
> for stop-loss distance instead of jacket thickness.

### Reading the table

**MAE (maximum adverse excursion)** is how far each trade went against you, at its worst
point, before it finished. Each row summarises that across all of an instrument's
trades, in ticks:

| Column | What it means |
|---|---|
| **Stop (ticks)** | The stop distance currently in use |
| **Mean / Median** | The average and the middle trade's worst drawdown |
| **P75 / P90** | 75% / 90% of trades had an MAE no bigger than this |

MAE values run past the stop (EURUSD's P90 is 18.2 against a 12-tick stop). That means
it was measured on the **forecast's path**, as if no stop had been hit, which is what you
need for this question.

**Where each current stop sits in its own distribution:**

| Instrument | Stop vs MAE | Roughly how many trades breach the stop | Read |
|---|---|---|---|
| GOLD | 75 ≈ P75 (76.3) | ~25% | The mean (43.8) is far above the median (33.8): most trades barely go against you, a minority go a long way |
| NQ | 150, between median (114) and P75 (161) | ~30–35% | Mean below median: MAE bunches toward the high side |
| EURUSD | 12 ≈ median (12.2) | **~50%** | The stop sits in the middle of normal adverse movement |
| USDJPY | 12 = median (12.0) | **~50%** | Same |

**What stands out:** the FX stops are at the median MAE. Half of all trades, winners and
losers alike, touch the stop at some point. On those two pairs a 12-tick stop is mostly
measuring noise, not being wrong.

**A units caveat:** "ticks" on EURUSD could mean pipettes (0.1 pip, so 12 ticks = 1.2 pips)
or pips. At 1.2 pips the stop sits inside the spread plus ordinary jitter, which would
explain the median MAE landing exactly on it. Worth confirming.

### Why "none of the above"

Picking the mean, median, P75 or P90 treats the stop as a **description** of past
drawdowns. Every percentile is arbitrary unless you know what an adverse move of a given
size **tells you about the trade's outcome**. Two problems with reading the table
directly:

1. **Winners and losers are mixed together.** The useful question isn't "how far do
   trades go against me?" but "beyond what distance does going against me predict the
   trade will lose?" A stop should sit where adverse movement stops being normal noise and
   starts being information. Classic MAE analysis (John Sweeney) splits the MAE of
   **winners** from **losers** for this reason. If winners almost never go beyond X
   against you, a stop just past X cuts losers without killing winners.
2. **One distribution hides the time dimension.** The size of "noise" depends on the
   volatility regime, which depends on how far back you measure.

### What C.OG is describing, step by step

1. **Find the noise threshold.** For a range of stop distances, test in the data whether an
   adverse move of that size changes the trade's expected outcome. Below the threshold,
   adverse moves have **no predictive power**: winners and losers look the same, so it's
   noise and the stop must sit beyond it. Where adverse excursion starts to predict a worse
   outcome is the noise threshold.
2. **Repeat per look-back horizon.** Estimate that threshold from trailing windows of
   2 weeks, 1 month, 1.5 months, 2 months, and so on up to 6–12 months. That's the
   weather analogy: 1 day overreacts to a freak afternoon, a year ignores the cold snap
   you're in.
3. **Compare the distribution of results across horizons.** For each look-back, run the
   strategy with the stop set by that look-back's threshold and look at the whole
   distribution of results (expectancy, drawdown, win rate), not one number. Pick the
   window that carried the best value.
4. **Guard against overfitting.** Choose the window in-sample and confirm it
   out-of-sample. With ~10 windows × 4 instruments tried, some will look good by chance.
   (This last step is ours, not in the message, but it follows the same discipline.)

The natural result is a stop that **adapts**: "k × the recent noise level measured over
the chosen window", rather than a fixed 12 or 75 ticks.

### How it maps to this repo

- Every backtest results card here already exports **MAE per trade** (the house CSVs:
  `Date,Return %,MAE %` and `date,R,MAE (R)`). MAE must come from the real intra-trade
  path (CLAUDE.md). So the raw input for this analysis already exists for every engine.
- **R-multiples** already express MAE in risk units. That's the vol-adjusted version of
  "ticks", so thresholds compare across instruments and regimes.
- **Not yet built:** a stop-distance sweep that finds the noise threshold per look-back
  window and compares expectancy across windows. It would be a natural reusable brick:
  trade log with the MAE path in, noise threshold and results by look-back out.

## 2. Dealer-hedging chart preview: ES strike map (#Vip-Discussion, 2026-10-18)

**Observed (screenshots, 15:41–15:44 UK).** C.OG posted a chart of ES Dec-26 (ESZ2026) options: open interest per
strike (puts yellow left, calls blue right), two fans of per-strike curves labelled "PUTS IV LESS ATM −2 pt … +4 pt" and
"CALLS IV LESS ATM +4 pt", a white line on the left, and these levels: spot 7,811.54, major wall 7,800, max pain (Oct 12)
7,750, total gamma flip level ~7,745, zero gamma ~7,725.22, flip (zero crossing) ~7,859.12. Then four price charts with
7,800 and 7,725 marked (a bounce near 7,725 on the 15th, a stall and chop at 7,800 overnight, then a break down
through 7,725 to ~7,680) and two example trades: long 7,725 → 7,800 (stop 7,712.50); short 7,800 → 7,615
(stop 7,820.25).

> This is an insight into dynamic hedging requirements, conditional feedback loops and market flows
> And a lot more factors at play that I'll be showing very soon
> ( this can be used on a day to day basis and will be extremely beneficial for system developments)
> Don't worry if this makes no sense just yet as I'll be explaining it all in significant detail within the content

**Not stated by C.OG (open):** whether the curves are delta or gamma, which expiries feed it, the IV source, and how
"flip (zero crossing)", "total gamma flip" and "zero gamma" differ.

**Inference (ours).** The fans look like each strike's exposure re-priced at hypothetical spots under IV shifts; the white
line looks like an aggregate hedging requirement against price. The circles were drawn after the move, and the same level
read as support (bounce) and as acceleration (break), so the screenshots cannot test anything. Prior verdicts that apply:
gamma-sign → next-day range is REAL on NQ; walls/flips as levels are NULL (wall placebo, G3, ripple walls). Rebuilt as
the "Dealer hedging map" (05c) on `oi-dashboard-v2.html` (engine `js/hedgingScenario.js`), 2026-10-18.

## 3. VVIX vs Nasdaq "pricing ratio" (Discord, 2026-10-23)

**Observed (screenshot, 12:03–12:08 UK).** Jordan asked C.OG for insights ("anything at this point", posting a chart of
gold against an inverted US 10Y yield, 15-min). C.OG replied:

> Take a look at the ratio between how vvix and Nasdaq are pricing in information
> So model it as a ratio and say for every % Nasdaq prices in what is the relative priced in % of vix all per unit time
> and then you want to create a time series of that ratio and see how it looks over time and when that ratio is at an extreme
> What then happens
> Will be very interesting
> Might even just get yourself a system idea from this

**Not stated by C.OG (open):** whether "priced in" means realised moves or implied vol; whether the second leg is VVIX or
VIX (he names VVIX, then writes "vix"); the unit of time; what "extreme" means; what to look at afterwards.

**Inference (ours).** Three readings, registered as separate constructions in `forge/VVIX_NASDAQ_RATIO_PREREG.md`:
(a) realised: % move of VVIX per % move of Nasdaq over a window (ratio of realised vols); (b) the same with VIX;
(c) implied: VVIX ÷ VXN (vol-of-vol priced per unit of Nasdaq vol). Jordan's gold-vs-inverted-10Y chart is the known
same-day real-yield link (ledger `which-gold`, context); it is drawable on cog-chart.html (preset "Gold vs inverted US 10y
real yield").

### 3b. The same thread, clarified (Discord, 2026-10-23, 12:21–12:45 UK)

**Observed.** Garin described VVIX as "expected volatility of VIX itself, derived from VIX options"; C.OG: "This is a good
explanation". C.OG then (to Jordan, about calculus: bond cash flows as integrals, Brownian motion accumulating over time):

> How quickly the ratio is changing could be modelled as dR/dt
> Where R is the relative change of vix % at time t / the relative change of Nasdaq % at time t
> Just make sure to factor in the sign as they're negatively correlated

**What this settles (stated by C.OG):** the ratio is **VIX** (not VVIX) % change over Nasdaq % change, **signed**; and its
rate of change dR/dt is of interest. **Still open:** the time step, how to handle a near-zero Nasdaq move in the
denominator, what "extreme" means.

**Inference (ours).** Over a window, a signed % change ratio is the slope (beta) of VIX % changes on Nasdaq % changes
(normally negative; it equals the unsigned ratio of the first test x the VIX-Nasdaq correlation). Tested as a follow-up,
`forge/VIX_NASDAQ_BETA_PREREG.md`: the beta level and its rate of change at extremes.

**Garin's intraday version (2026-10-23).** Rich shared Garin's own study of this ratio: VIX % per 1% index move since 10:00 ET, read hourly, outcome to 16:55, in-sample 2016-2020. ES shows a small lean up when the VIX reacts hard (4/5 and 5/5 years); NQ shows no pattern, and he found dR/dt hourly to be noise. The screenshots, numbers and how it sits next to our daily tests are in `education/friend-vix-ratio-intraday/NOTES.md`; it was tested out of sample in `forge/VIX_CALCULUS_PREREG.md` part D.

### 3c. The calculus thread (VIP Discord, 2026-10-23, 12:15-12:56 UK; screenshots shared by Rich)

> **Garin 12:15** (forwarded, his own earlier answer): VIX spot is an index, you can't trade it I believe - whereas VIX futures are tradeable contracts and they price where VIX is expected to be instead of where it's at now - they usually sit above spot (which means contango) so backtesting spot VIX could possibly overstate whats actually able to capture. I may be wrong tho there. So double check with the big dog
>
> **C.OG 12:21:** This is a good explanation
>
> **Garin 12:21:** VVIX is volatilty of VIX ... **12:23:** Yes, expected volatility of Vix itself, derived from VIX options
>
> **C.OG 12:24:** Are you familiar with stuff like differentiation and integration?
>
> **C.OG 12:25:** That will be very useful. An example is when @Garin speaks about bonds. Within the bond structure pricing the discounted cash flows can be represented as integrals when payments are continuous. Same with stuff like brownian motion and stochastic modeling they use integrals to describe how random processes accumulate over time. I don't know to write this in discord as the proper notion but for this
>
> **C.OG 12:29:** How quickly the ratio is changing could be modelled as dR/dt. Where R is the relative change of vix % at time t / the relative change of Nasdaq % at time t. Just make sure to factor in the sign as they're negatively correlated
>
> **Jordan 12:45:** like this? [card: "Nasdaq move priced in, per Δt: VXN · √Δt | VIX move priced in, per Δt: VVIX · √Δt | VIX % per 1% Nasdaq: R = VVIX / VXN"]
>
> **C.OG 12:56:** I'll try figure out how to put formulas into discord

**Tested (ours):** `forge/VIX_CALCULUS_PREREG.md` turns each idea into a test, with results on `vix-calculus.html`:

- (A) is IV·√Δt calibrated (Jordan's card);
- (B) integrals: variance risk premia, accumulated unexplained fear;
- (C) d²R/dt² and dR/dt of VVIX/VXN;
- (D) Garin's intraday rule on 2021-2026;
- (E) Garin's futures point, with the VIX give-back held on VX futures.

## 4. "Options, rates, commodities and liquidity, in one feed": a possible new release (Discord, 2026-10-25)

**Observed (26-second promo video posted by C.OG, 11:08 UK; screenshots shared by Rich).** No message text came with it
in the screenshots, and nothing says it is a product, a price or a date, so "release" is Rich's reading, not C.OG's.
Seven terminal-style screens on a dark background, with these captions (verbatim):

![feed overview](cog_snippets/2026-10-25-feed-overview.jpg) ![rates](cog_snippets/2026-10-25-feed-rates.jpg)
![liquidity](cog_snippets/2026-10-25-feed-liquidity.jpg) ![correlations](cog_snippets/2026-10-25-feed-correlations.jpg)
![commodities](cog_snippets/2026-10-25-feed-commodities.jpg)

> Options, rates, commodities and liquidity, in one feed.
>
> **Rates** — Eleven tenors, five years of history. The US Treasury curve as a surface, with any date or tenor pulled out.
>
> **Liquidity** — The Fed balance sheet, weekly. Treasury General Account, reverse repo, bank reserves and net liquidity.
>
> **Cross-asset** — Rolling correlations between markets. S&P 500, Treasury yields, the dollar, crude and gold.
>
> **Commodities** — Sixteen markets, ranked by z-score. Where each market sits in its own two-year range.

What the screens show (small and blurred, so read loosely):

- **Rates:** the 3D curve surface (tenor × week) with two slice panels: the picked week's curve, and the picked
  tenor's history. The instructions read "click a point on the surface to update the two charts at the right; arrow keys
  move the pick; Esc closes the pane". A tab row reads roughly "the curve · credit · equities · currencies · liquidity ·
  positioning · rates · sectors", with tenor and time-window pickers (1M … 10Y; 1Y/2Y/5Y).
- **Liquidity:** a table with columns latest / week / z of the move / month / year / source, rows Fed balance sheet,
  TGA, reverse repo (RRP), bank reserves, net liquidity, and a SOFR-less-IORB style spread in bp. One-line read under it
  ("net liquidity rose on the week with the TGA draining and the RRP falling …").
- **Cross-asset:** a grid of pairwise rolling-correlation strips 2024–2026 (blue above zero, amber below), pairs such as
  S&P 500 × broad dollar, S&P 500 × gold, UST 10Y yield × WTI crude, broad dollar × WTI crude, latest value at the right.
- **Commodities:** a 16-row heat map over two years (platinum, a commodity basket, silver, copper, gold, heating oil,
  RBOB, WTI, Brent, wheat, corn, soybeans, natural gas, …), with a side pane for the picked row: "its standing now",
  "on the week", "in its window" (% of the way from its low to its high over 104 weeks), its standing through the window,
  and its price level. Data appear weekly.
- **Options:** 3D surfaces in the opening montage (expiry × strike style); no caption of its own.

**Not stated by C.OG (open):** whether this is a paid product, the members' feed or content for a video; data sources
(the liquidity table's source column looks like FRED); whether "z-score" is mean/sd or a range position (the side pane
reads as a range %); the correlation window; whether any of it carries a tested signal or is a read only.

**Inference (ours).** This is the "one chapter per market complex" shape this repo already borrowed from him, now
packaged as one feed. Almost every panel has a counterpart here, and two have verdicts that should travel with it:

| His panel | Ours | What the evidence says |
|---|---|---|
| Rates surface, any date/tenor pulled out | `surface-lab.html` (rates surface "the way COG draws it"), `yield-curve.html`, level/slope/curvature split in `js/chapterEngine.js` | a way of looking; the surface itself is not a signal |
| Fed balance sheet, TGA, RRP, reserves, net liquidity | `global-liquidity.html`, `liquidity-pulse.html` (daily TGA/RRP vs NQ), the liquidity chapter in `chapters.html` | **NULL** as direction: G1 net-liquidity tide, OOS hit 51.9/49.5/51.5% at 1/5/20d, and standalone net liquidity t −0.14 (`references/verdicts.md`) |
| Rolling cross-asset correlations | `correlations.html`, `scripts/build_corr_history.py` | context; no verdict banked on correlation level as a signal |
| 16 commodities by z / two-year range | receipts (robust z + percentile in window) in `js/chapterEngine.js`; FRED energy series in `js/dataCatalogue.js` | **gap**: we have no commodities chapter or 16-market heat map; range position as a signal is untested here (z-score/range-position indicator options on the Fed funds strip were null, 2026-10-16) |
| Options surfaces | `oi-dashboard-v2.html`, dealer hedging map (snippet 2) | G2 GEX → next-day **range** on NQ is REAL; walls/flips as levels NULL |

The useful build, if one is wanted, is the commodities chapter (the only missing panel), with the evidence line saying
it is a read, not a tested signal.

**Built 2026-10-25:** `feed.html` ("The Feed") brings all five panels onto one page in his style, with each panel's
verdict beside it. New on it: the sixteen-commodity range map, the weekly liquidity table (week / month / year, z of the
week, SOFR − IORB) and his five-leg cross-asset correlations (API `/api/feed`, maths `js/feedCore.js`). Rates and options
reuse Surface Lab; OI dashboard v2 is linked, not changed.

---

## 5. Time stop or z-score hard stop? Map the distribution first (#Vip-Discussion, 2026-10-31)

**Context (tier 1, observed).** Earlier the same day C.OG shared Chris's model with @Quantitative & Macro VIPs:
"Amazing work here from Chris, definitely something everyone should hav…" (truncated in the screenshot). Chris runs a
PCA residual model from the micro bank (q1, mean reversion of residuals) on a demo account.

> **Chris (13:10):** Hi C.OG I am looking to firm up the model, it is based on the z score and half life expectancy,
> I am looking at adding a time stop or a z score hard stop. Do you have any recommendation on what would be best?
> Or if anyone else has any opinions happy to hear them
>
> **C.OG (13:20):** First what I would map out before anything is your actual current trade distribution which would
> allow you to also have full mfe and mae analysis
>
> This means that rather than just testing a stop idea we can actually engineer this to your systems distribution

**Explanation (ours).** It's the same method as snippet #1: a stop is engineered from the system's own MAE/MFE
distribution (where adverse excursion starts to predict a loser), not picked as a round number and then tested.

**How it maps to this repo (ours, 2026-10-31).** `analysis/output/residual-pca-stops/RESULTS.md` (exploratory) did this
for the micro bank model on 2016–2026 data:
- Threshold trades (enter |z| ≥ 1.5, exit at home) hold for a median of about 28 days.
- There is no MAE noise threshold inside 4 residual sd: holding on after any adverse move still paid on average.
- Every time stop hurt. A z stop at 2.0 halved the result; at 3.0 it was neutral.
- Side lead: the FX-only threshold book ran net Sharpe +0.43 / +0.38 by half. It needs a pre-registered forward
  record before anything is said about it (metals version negative).

---

## 6. "Target a basket of equities rather than Nasdaq alone" (DM to Rich, 2026-07-28)

**Context (DM screenshot shared by Rich, processed 2026-11-03).** Rich (the owner) had sent C.OG his gate-system
write-up: "Not great and think it won't work, backtesting looks amazong but a couple of forward tests ive left going its
terrible"; "The 35% cagr was based off a momentum system…" (cut off in the screenshot).

**C.OG (19:41), verbatim:**

> The best thing to do would be to target a basket of equities
> Rather than Nasdaq alone
> Probability of success is much much higher with this and will relatively easy to expand to

**Reading (ours).** A system tested on one index has one path of history; a basket gives many partly independent
paths, so a real edge shows up more often and a lucky one less often, and adding names later is cheap. He doesn't say
which equities, how many, or whether he means single stocks or other indices. It came as a reply to a backtest that
looked strong in-sample and failed forward, which is the case where breadth helps most.

### How it maps to this repo

- The gate system (`cog/lessons/cog-gate-system.html`, COG 2) and the cog shadow are NQ-only. The NQ/ES pairing on
  the GEX line (`gex-range` / `gex-range-es`) is the nearest thing to a second market, and the agenda notes ES and NQ
  are "not two votes" (same sign on 82.5% of dates), so two indices are not the basket he means.
- **Not built:** a cross-sectional equity basket. The micro bank's eight-instrument residual model (snippet 5,
  `education/mean-reversion-of-residuals-notes.md`) is the closest multi-instrument frame here.

## 7. System vs portfolio; "pinning vs acceleration … open interest" (DM to Rich, 2026-08-18)

**Context (DM screenshot shared by Rich).** Two replies the same evening. The first answers Rich's list of things tried:
"Distance from daily open (σ-bands), Range-budget remaining, Distance from forecast/median li…" (cut off). The second
answers "Would you give up some of your secret sauce and help give me some direction on how to d…" (cut off).

**C.OG (19:57), verbatim:**

> From this I'm guessing you already have a system with a solid baseline and you're trying to add a function or
> improve it even more
> That is a good idea but an even better option would be to instead spread out into new system construction and then
> run everything at a portfolio level
> This will open significantly more doors for you and then the risk diversification benefit is very real

**C.OG (20:02), verbatim:**

> But if you did specially want to do this, using variance and volatility intraday may be too noisy
>
> What you'll need is possibly an external factor that has predictive power towards forecasting pinning vs
> acceleration
> The place most people begin with that is open interest

**Reading (ours).** Two pieces of advice. (1) Before polishing one system with more filters, build more systems and
run them together; diversification across systems is worth more than a further function on one. (2) If you do want
to improve the intraday one, the price-derived inputs Rich listed (σ distance from the open, range budget, distance
from the median line) are "possibly too noisy"; the missing input is a variable from outside the price series that
forecasts whether price will *pin* (stay near a level, range contracts) or *accelerate* (range extends), and open
interest is where most people start. "Pinning vs acceleration" is a range/vol question, not a direction question.

### How it maps to this repo

- **This is the origin of the OI / GEX-range line.** Dealer gamma from open interest as a forecast of how far price
  travels: Evidence Book `gex-range` (NQ) and `gex-range-es` (ES), and the agenda
  `.claude/skills/research-director/agendas/gex-range.md` (`gex-range` UNDERPOWERED, `gex-range-es` VALIDATED). The
  pinning side is the informative one: long gamma is quieter than a vol-matched baseline (DR 0.89-0.93); short gamma
  (DR 1.08-1.14) is ordinary movement, so "acceleration" overstates it. About half the raw effect is recent falls; the
  gamma part after controls is ~+0.15 (post-hoc). Walls/flips as *levels* are NULL (snippet 2), so the useful reading
  is range, as he framed it.
- The portfolio point maps to `education/forecaster-portfolio-case-study/` and the Cross-Asset Synthesis page's
  "Portfolio construction" section; no multi-system portfolio of our own engines is built.

## 8. Why SOFR and €STR: the legs, contract months, and how much data (DM to Rich, 2026-10-08)

**Context (DM screenshot shared by Rich).** Rich: "Its not the 'doing', I guess which is hard its the knowledge about
the why. Like how the hell did you know that sofr3 - ice spresd together would cause something to show…" (cut off).

**C.OG (20:01), verbatim:**

> Sofr is to capture the us side of the leg
> And then estr is to capture the ecb/€ side of the leg
> And then a differential between those could potential have data that may not be filled priced into evenly between
> all market types
> They're both short term rate benchmarks and a growth/tech stock like the Nasdaq is very sensitive to rates

Rich then: "I already tried to, connected to ikbr trading system earlier and pulled the intrday data, bit only had 6 …"
(cut off).

**C.OG (20:22-20:23), verbatim:**

> You see all the / U / Z / H / M / That's just different contract months
>
> 6 months is also enough already to start doing some testing
> It most likely doesn't go back further because of a contract roll potentially
> So you can request a continuous series
> Or try probe contract by contract

**Reading (ours).** He explains the blue line mechanism-first: name what each leg captures (SOFR = US policy-rate
side, €STR = ECB/euro side), then why the *differential* might carry information (it "may not be … priced into evenly"
across markets), then why it should touch the target (Nasdaq is rate-sensitive). U/Z/H/M are the Sep/Dec/Mar/Jun
quarterly codes. Six months of intraday futures data is enough to start; the short history is probably a roll limit,
so either ask the vendor for a continuous series or pull contract by contract and stitch.

**Correction this forces (2026-11-03).** Our notes said C.OG never named ESTR and that €STR was our inference. He did:
"estr is to capture the ecb/€ side of the leg" (20:01, this snippet). Five days later (2026-10-13) he pointed to
`I2!`, ICE 3-month Euribor futures ("Try sofr and i2!"), which is what his shared Pine uses. Both are euro short-rate
benchmarks; the Pine (Euribor) is what the line is built from.

### How it maps to this repo

- Reconstruction: `analysis/output/cog_video_0918/RECONSTRUCTION.md` (§10 identifies I2!), the Pine
  `pine/C.OG — Euribor vs SOFR Rate Spread.txt`; the line is not reconstructed (cog-knowledge `references/verdicts.md`).
- Open item in cog-knowledge `references/open-questions.md`: "Rerun S1/S3 using real SR3 − €STR short-rate futures"; his
  "6 months is also enough" supports starting on the IBKR pull rather than waiting for a year of data.
- Corrected the same day in cog-knowledge `references/open-questions.md` (Q1) and `references/concepts.md` (blue line).

## 9. Sizing against the theoretical ceiling (#Vip-Discussion, ~early October 2026)

**Context (Discord search screenshot shared by Rich; shown as "~1 mo" ago on 2026-11-03; the member's post is not in
the screenshot).** C.OG, consecutive messages, verbatim:

> What I would be most interested in is how close the position sizing is to the theoretical ceiling
> There could be soemtbung very valuable there that would also then close in that max dd
> And even possibly increase returns
> What do the returns look like relative to …

(the last line is cut off)

**Reading (ours).** The "theoretical ceiling" is most likely the growth-optimal (Kelly-type) size implied by the
system's own return distribution; his word is "ceiling", and he doesn't name Kelly. His point: before changing the
signal, check where the current sizing sits against that ceiling, because sizing alone can cut the max drawdown and
may raise return. Sizing is a separate dimension from the entry rule.

### How it maps to this repo

- Not built as a standard check. Results cards report R and MAE per trade, from which the distribution-implied sizing
  could be computed; the Prop Firm Toolkit and the Cross-Asset Synthesis page ("Risk contribution … vol-adjusted
  sizing") are the nearest material.

## 10. Pinned: the distribution of outcomes; don't try to remove the losses (#Vip-Discussion pins, 2026)

**Context (pins screenshot shared by Rich; dates not shown, within six months of 2026-11-03).** Two pinned C.OG
messages, both cut off in the screenshot, verbatim:

> If we know that within all systems, we have a distribution that includes both positive and negative returning
> positions
> Rather than thinking okay how do I now completely remove the losses( this will never work and you'll overfit and end
> up killing the model)
> You should instead understand okay I …

> Yes I can see exactly how that output was concluded and it won't be based on anything you'll be able to infer from
> the nq chart or movement
> Within all systems, there's a distribution of outcomes and that consists of both winning positions and losing
> positions
> The things we care about is …

Also pinned (verbatim): "Also @everyone this is really important information to be aware of and understand / It will
come in very handy for you all when making systems / As a independent trader you actually have some real world
benefits over hedge funds"; and "What would you all think of an implementation of a longer term holding system alongside
what we currently run. I'm also working on the other systems I've mentioned so that is also be added to the group".

**Reading (ours).** Losses are part of the distribution, not defects to be filtered out one by one; adding rules until
the losing trades disappear fits the history and kills the model. The second message adds that a system's output
can't be judged from the NQ chart. What "we care about" is cut off; from snippets 1 and 5 it is probably the shape of
the distribution (expectancy, tails, MAE/MFE).

### How it maps to this repo

- Same rule as snippets 1 and 5 (engineer from the distribution) and the overfitting rules in the `data-rules` and
  `research-protocol` skills (multiple testing, lockbox). Rich's gate system (snippet 6) is the case in point: filters
  added to remove losers, strong in-sample, poor forward.

## 11. "Information hierarchy" and the calculus fragments (#Vip-Discussion, October 2026)

**Context (Discord search screenshot shared by Rich).** About a month before 2026-11-03, after a member's yield-spread
chart, C.OG wrote (cut off), verbatim:

> Using historic data like this is extremely good and a very good step in a strong direction
> This is using a yield spread
> Yields are the return on bonds and information hierarchy means that in …

The brownian-motion/integration lines from the VVIX thread ("Are you familiar with stuff like differentiation and
integration?" … "Same with stuff like brownian motion and stochastic modeling they use integrals to describe how random
processes accumulate over time") are already filed verbatim in snippet 3c and are not repeated here.

**Reading (ours).** "Information hierarchy" is the course's ordering of which markets price news first: the
Cross-Asset Synthesis page's "Information Flow Hierarchy" (rates/sovereign bonds "first to price macro shifts", then
credit, FX, equity indices) and the Fixed-Income page ("Information cascades through hierarchy: Policy → Bonds → FX →
Equities"). The cut-off sentence most likely says bonds price information before equities, which is why a yield spread
can lead the index. That last step is ours.

### How it maps to this repo

- Same rationale as the blue line (snippet 8) and context relevance (`education/macro-variable-context-relevance-notes.md`).
  Course text: `education/bank-verbatim/Cross-Asset-Synthesis/PAGE_TEXT.md`, `education/bank-verbatim/Fixed-Income/PAGE_TEXT.md`.
- Cut off (ask Rich for the rest): "information hierarchy means that in …", "What do the returns look like relative
  to …" (§9), and the two pinned endings (§10).

## 12. EV modeler video: prop challenges as short-term ROI (course video, Nov 2026)

**Context:** a C.OG walkthrough video, transcript pasted by Rich on 2026-11-15. Full note:
`education/intake/cog/2026-11-16-ev-modeler-roi.md` (raw text gitignored).

> "We know that 81% of the accounts we buy with this example system will reach the funded stage. 78% actually cover
> the fee of the account bought."

**Explanation (ours).** The long-term aim is a validated system; the short-term aim is "EV modeling": buy prop
challenges only when the simulated payouts exceed the fees. His upgraded toolkit now reports EV per challenge bought,
P(any withdrawal), days from pass to first withdrawal and payouts by week. The catch we found earlier: a zero-edge copy
of the same trades also clears the FTMO fee, so EV must be read against that copy.

### How it maps to this repo

- Already run: `overnight-hold-toolkit`, `portfolio-book-prop` (both CONTEXT). Check pack for his tool:
  `analysis/output/prop-toolkit-check/COMPARE.md`. Questions: `research-director/agendas/prop-ev.md`.

---

## 13. "The best forecaster will not result in the best system" (Jordan (CT), relayed by the owner, 2026-11-19)

**Context:** the owner had spent the day racing σ forecasts for the daily ladder (ladder-v2) and testing whether the
lines work as reversal or trade levels. Jordan, a fellow C.OG group member, sent this to the owner as a clue. It is
Jordan's remark, not C.OG's.

> Clue
> The best forecaster will not result in the best system

### Explanation (ours)

How good a forecast is (calibration, pinball) and how good a system is (net P&L, Sharpe) are different objectives.
The forecast sets distances, stops, targets and size. The system's edge has to come from the entry, timing and
context, and the forecast should be **chosen by what it does to the system's net result**. Calibration score is the
wrong yardstick for that choice. A deliberately wider or faster σ can make the better system even when it is the
worse forecast.

### How it maps to this repo

- The ladder-v2 races picked σ on calibration and reached the luck floor (`ladder-v2-*`, `ladder-mix-2020s`).
- Trading the lines alone lost after costs (`trade-at-lines`, NULL).
- The lines are not turning levels (`turn-at-lines`, `reversal-zones`).
- **Next step this points to:** a system-level race. Existing line-using systems (NQ noise-area momentum, rule A
  rich-day breaks, Jordan's impulse / VWAP findings as entries) are run with each forecast variant, and the variant
  is scored on system net R.


---

## 14. "Expected change in vol… you don't even need to price an expected direction" (DM to Rich, 2026-12-01)

**Context (DM screenshot shared by Rich).** Rich sent a short summary of the vol term structure work (vol distribution
5m-4w, derivatives, short-vs-long gaps at the forecast lines; size predictable, direction not from vol alone, second
derivative noisy) with next-step options, and asked whether the forecast levels might be "off".

> **C.OG (21:00):** This is all very very good
>
> **C.OG (21:01):** I think option one here / Is the best first route to take / Expected change in vol is still very
> valuable / Because you don't even need to price an expected direction at all / And can still have very positive
> returns without it

**Reading (ours).** "Option one" = build "expected change in volatility" (his 28/09 state variable, snippet source
`education/cog_inbox/2026-09-28-market-movers-vol-forecaster-as-a-layer.md`) from the forecaster rather than the raw
rate of change of realised vol. The returns he describes come without a direction view. Programme:
`plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` §16.

## 15. "Always leave holdouts… compare forecasts vs actual… what do I have statistical evidence for above a control variable?" (DM to Rich, 2026-12-03)

**Context (DM screenshots shared by Rich, 22:03-22:11).** Rich asked how to know he is not pushing a result that is
overfit, and said it may be an experience thing or a run book run across many analyses.

> **C.OG (22:03):** Very easy solution to this / 1) always leave holdouts / If you overfit / It won't hold up on the
> holdout/walkforward
>
> **C.OG (22:04):** You want to compare forecasts vs actual / And then look at the residuals between them / If all of
> the residuals on a scatter plot are around 0 / Very good sign / If not, then we can do targeted recalibration /
> Control variables and benchmarks are also incredibly important
>
> **C.OG (22:05):** And for context, the project we were speaking about would take a least a few weeks to setup / And
> at first it also leads to a dead end, that's sort of how the game goes / But that's then where you taken your data
> that you have so far and reset and view / What do I have that I have statistical evidence to support above a control
> variable / What am I missing to translate this into a form of system / Then once you can answer those questions, you
> can act on them / And that's where it all starts coming together very very well
>
> **C.OG (22:11):** Llms can help with answering those questions / Because many people out there have ran into similar
> issues and then posted their results into research papers / All you need to do initially is to connect the pieces

**Reading (ours).** Three working rules: (1) a holdout or walk-forward for every claim; (2) a residual check of
forecast vs actual, recalibrating only where the residuals drift from 0; (3) every result judged against a control
variable and a benchmark. Then the reset: list what beats the control, list what is missing for a system, and use the
research literature to connect the pieces. Programme response: `plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` §27.

## 16. "An actual vol distribution … from 1-5 min all the way to 1-4 weeks" (DM to Rich, 2026-11-29)

**Context.** Rich asked whether C.OG trades the forecast as fades and continuations and whether his direction call is
probability-based on historical analytics mixed with yields/credit/macro. Filed 2026-12-05 (was quoted only in the vol
book §0.1). Rich's question is in the book; C.OG's reply verbatim:

> **Cog**
> The way I actually translate it into a system
> Isn't just by a simple continuation/fade
> I use the forecaster as a single layer within a several layer structure
>
> So rather than the actual ' alpha engine' it's more of an information layer
>
> And rather than just the vol zones, I create an actual vol distribution
> So from 1-5 min all the way to 1-4 weeks
> Then you can also do first derivatives
> So rather than saying volatility is x
> We can say what is the rate of change of volatility
> And then second derivative
> How fast is the rate of change in volatility itself actually changing
> So rather than the alpha coming from the fades/ continuations
> The change between volatility regimes offers big opportunities
> If there's a significant increase in short term volatility relative to the longer term baseline
> Then you have an indication of a developing vol event
> So you're potentially pre positioning before large breakouts or large mean reversion
> Then from all of the above you can solve historically for what tends to lead to what
>
> As certain characteristics you can now define will point to a mean reversion opportunity vs continuation opportunity

**Reading (ours).** The forecaster is an information layer, not the alpha engine. Build vol at every horizon, its first
and second derivatives, and treat a short-vs-long vol jump as a developing vol event; the opportunity is in regime
changes, pre-positioning before big breakouts or reversions, and solving historically for which characteristics lead to
reversion vs continuation. Programme: `plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md` (claims M1-M8 in §0.2).

## 17. "Identifying vol event coming … options structures where direction doesn't matter at all" (DM to Rich, 2026-12-09)

Rich sent a progress summary (vol distribution built; short-vs-long jump raises big-move odds; 1st derivative best on the
forecaster's expected change; 2nd derivative = burst-peaking cue; burst layer better at "nothing coming"; size and timing,
not direction; stress test against plain recent vol under way). Verbatim (owner screenshot, 21:58-21:59; the last line was
cut off in the screenshot):

> **C.OG (21:58):** Now that alone is extremely valuable / The identifying vol event coming / Because you know you can
> have options structures where direction doesn't matter at all / Purely the volatility / And you can profit from that
> directly
>
> **C.OG (21:59):** Overall this is all looking amazing / [cut off]

**Reading (ours).** The use he has in mind is a direction-free options position (long straddle / strangle style): it pays
when the move that comes is bigger than the move the option price already allows for. So the test that matches him is not
"realised beats our forecast" but "realised beats implied": does the vol-event signal pick hours/days where the move exceeds
what implied vol charged? That is a harder bar, because options already price recent vol (clustering), which is exactly
what the strong-control rerun (book §38) measures.

### 17b. "A pure volatility position … a long straddle … delta neutral long vega" (DM to Rich, 2026-12-14, 20:14-20:22)

Rich asked (20:13): "Is that like buying a call and a put from the known forecast point to ignore the direction but as you know
an event is coming you know one will be profitable?" Verbatim (owner screenshots, 20:21-20:32):

> **C.OG (20:14):** So essentially what we're looking for is a pure volatility position / I'll use long vol as an example / So
> through options you can do something called a long straddle / Which is quite well known / All you do is buy 1 ATM call and
> 1 ATM put / Same strike price and also the same expiry / It works because if the underlying goes up significantly the call
> gains / Vice versa for the put, underlying down alot then the put gains / But because I know you I know you wouldn't want
> something too simple / So what you can look into is a delta neutral long vega / So you'd instead have a portfolio with long
> call, long put / But you'd adjust the quantities or hedge with the underlying to make the portfolio delta ~0 / So delta ~0,
> gamma negative, vega positive, theta negative
>
> **Rich (20:19):** Thats what I thought but my brain couldnt comprehend this as it feels like call/put cancel each other out.
> So your hoping the move is big enough to take out the loss and give profit.
>
> **C.OG (20:20):** So you don't care whether the market goes up or down because you benefit from the large movements in either
> direction / But you lose money from time decay if volatility stays low and price movement doesn't move alot
>
> **C.OG (20:22):** If you buy an atm call and put, in theory both options can increase in value simultaneously when implied
> volatility rises / higher implied volatility increases the probability of a large move in either direction so then it's
> likely the market will just price both the call and the put more expensively

**Reading (ours).** Confirms snippet 17: the structure is the long straddle (or its delta-hedged form), paid for by implied
vol, profitable when realised movement or a rise in implied exceeds what was paid. Two ways to win: the move itself (gamma)
or implied repricing (vega). One slip in his Greeks line: a long call plus a long put is **long gamma**, not "gamma negative";
delta ~0, gamma +, vega +, theta − is the long straddle. (Gamma − with vega + describes a calendar spread, which is theta +.)
The test that matches this is O1 (book §49 item 7): realised against implied, where the vol layer beats a 30-day implied at
one day (wrong tenor, mostly recent realised vol) and nothing beats it at one to two weeks. Worked example on 14 Dec levels
(GC and 6E quotes from the IBKR capture) given to the owner in chat the same evening; stage 2 (paper straddle book) needs
short-dated implied from the FOP capture.

## 18. "Repo market stress does tend to be more an early warning sign … especially spreads" (#Vip-Discussion, 2026-12-12)

**Context (owner screenshots, 21:14-21:28).** Garin (member) described the squeeze loop: short reserves make overnight
money hard to find and dear, so repo and SOFR jump, overnight-funded positions pay more or can't roll, some are sold;
"would the fed have to step in?". Jordan (member) asked what a dark pool is.

> **C.OG (21:14):** Have you also ever looked into the different types of repo, general repo / special repo etc? / […]
> repo market stress does tend to be more an early warning sign of possible larger scale stress / Then if that stress
> continued to a much more significant level that's then when you could see moves from the fed
>
> **C.OG (21:19):** The biggest potential challenge when modelling all of this stuff is that people tend to focus on bank
> reserves etc when a lot of the leverage and collateral sits outside the traditional banking system / Links a lot to the
> derivatives markets, shadow banking, dark pools, rehypothecation and so on
>
> **C.OG (21:28, to Garin's "SOFR/IORB spreads or top end sofr minus the median or SRF usage?"):** And yes it could be
> really useful to look at things like this / Especially spreads

### How it maps to this repo
SOFR − IORB, SOFR 99th − IORB and SRF usage are all tested: `repo-stress-range` CONTEXT (month-end plumbing),
`funding-stress` NULL (mid-month tax dates; SRF drawn on 31% of sessions, tape calmer after), both on next-5-session
range. Not tested: SOFR 99th minus the median (dispersion) and escalation over weeks, which is his actual claim. Carded
as `research-director/agendas/funding-plumbing.md` Q1/Q2. Non-bank leverage: `nbfi-rates-vol`, `tff-basis-*`
UNDERPOWERED. Full note: `education/intake/cog/2026-12-12-vip-repo-stress-early-warning.md`.

## 19. "Autocorrelation and serial dependence … losses tend to show clustering" (relayed by the owner, 2026-12-19)

**Context.** The owner pasted this as C.OG's words on 2026-12-19. Asked what the opening "Something closer linked to
**this**" referred back to, the owner answered: *"The message was autocorrelation and serial dependence"* — i.e. the
exchange was already on that subject, and this is C.OG adding the loss-clustering point to it. The preceding message is
not recorded verbatim, and the channel and the date posted are not known; add them as a dated line below if they turn up.
Speaker tagged as C.OG on the owner's say-so; not screenshotted here.

**C.OG (verbatim, as relayed):**

> Something closer linked to this is autocorrelation and serial dependence
>
> In a lot of financial models losses tend to show clustering so rather than a reversion it's a continued weaker period

### Reading (ours)

Two claims, and they are not the same claim, which is the part worth keeping separate:

1. **Serial dependence exists in financial series.** Uncontroversial, and the direction depends entirely on *what* is
   serially dependent. Volatility is strongly persistent; signed returns mostly are not.
2. **Losses cluster, so a weak period continues rather than reverts.** This is the sharper claim and the one that would
   change how a book is run. Note what it is really about: not "do returns trend", but the behaviour of the *loss
   process* — drawdowns, losing streaks, the equity curve. A strategy whose losses cluster has a fatter drawdown
   distribution than its per-trade statistics imply, even when the per-trade mean is unchanged.

The practical consequence, if 2 holds, is about **sizing and stopping, not direction**: a loss raises the odds of the next
one, so flat-sizing through a weak period understates risk, and "it is due to revert" is the wrong instinct. It bears
directly on this desk's exit rule (hold to the tested horizon) and on the swing book's group risk budget — if drawdowns
cluster across correlated calls, one bet one budget is doing more work than the correlation number alone suggests.

Worth separating from **volatility** clustering, which this desk has already measured and leans on heavily (see below).
"Losses cluster" and "vol clusters" overlap but are not equivalent: vol clustering alone produces clustered *large* moves
of either sign, which is not the same as clustered losses for a given position.

### How it maps to this repo

Checked against the whole record on 2026-12-19 (Evidence Book 994 entries, `plans/RESEARCH_REGISTER.md`, `forge/`,
`analysis/output/`). The two halves of his message land in completely different places.

**The vol half is the most validated family we have.** Serial dependence in the *size* of moves is not a hypothesis on
this desk, it is what the daily lines are built on: `forecast-pick` [validated] persistence 0.980 [0.974, 0.985],
`vol-layer-rv5-increment` [validated] 0.9884 across all 34 instruments, `vol-layer-feedback-confirm-persist` [validated]
(today's realised-vol miss carries yesterday's, slope 0.465 [0.397, 0.534], 34/34 instruments),
`vol-layer-feedback-confirm-morning` [validated] (big morning → big afternoon, 0.487 [0.412, 0.574]),
`tape-speed-persistence` [validated] (monotonic in 68 of 68 cells). `plans/STYLIZED_FACTS.md` (2026-10-06, 34
instruments) puts numbers on it directly: GARCH(1,1) α+β **0.968**, vol-shock half-life **25 days**, ACF of |return| at
lags 1/20/60 **0.175 / 0.066 / 0.049**.

**The direction half is measured and null.** Same file: lag-1 autocorrelation of daily returns median **−0.025**, and its
own conclusion is *"the size of moves has memory … direction has almost none"*. `direction-baseline-audit` (EXPLORATORY,
NULL, 1,200 cells, 10 series, 2016-2026) is the direct test, and it carries the finding that matters most here: the 85
FX 20-60-day **reversal** cells are **what shuffled returns with no serial dependence at all already produce** (placebo
mean 57, 20% of placebos ≥ real), because overlapping windows bias past-against-future sign toward reversal. Momentum
came in *below* chance (4 real vs placebo mean 24). `pa-bias-model-long` [context] adds the one durable structure:
reversal and continuation must be **signed by asset class** — indices revert, FX and rates continued, and FX/rates trend
has been about flat since 2006.

**His actual claim has never been tested here.** Not vol clustering, not return autocorrelation: *losses* clustering —
drawdown persistence, losing streaks, a weak period staying weak. **Zero** banked entries (0 of 994 on every phrasing
of streak / consecutive loss / drawdown persistence / weak period), zero preregs, zero register rows. "Max consecutive
losses" exists only as a descriptive reporting metric (`analysis/trade_analyzer.py`, the grading scripts) and as a live
pause rule (`backtestSystem/risk.py`). Nobody has asked whether a loss raises the odds of the next one.

**And the machinery to answer it is already built and unread.** `js/backtestStats.js` computes `acf1`, the lag-1
autocorrelation of daily strategy returns, with the comment *"the SIGN that explains block vs IID: <0 ⇒ mean-reverting
(block shallower); >0 ⇒ momentum/clustering (block deeper)"* — and it already runs a stationary **block**-bootstrap
max-drawdown Monte Carlo (`mcMaxDDBlock`) beside the **IID** one (`mcMaxDD`). That pair *is* C.OG's claim, operationalised:
if losses cluster, the block distribution is deeper than the IID one. `acf1` is emitted on every backtest card across the
fleet and **no study has ever read it across systems, and no Book entry cites it**.

**Two things measured but never banked** (a future session will not find them by searching the ledger):
`plans/STYLIZED_FACTS.md` has no ledger id and no register row, and the Hurst A/B
(`MD files/ANALYTICS_ENGINE_DESIGN.md`, RESOLVED 2026-07-25, **DROP** — median OOS |IC| 0.026 incumbent / 0.010 DFA,
0 of 10 instruments cleared the bar, `featureHurst` removed from `js/rangeBiasCore.js`) is in neither the Book nor the
register. Live and descriptive only: `GET /api/autocorrelation` (`js/autocorr.js`) computes return ACF to lag 10 with
heteroskedasticity-robust SEs, Lo-MacKinlay variance ratios at 5 and 20 days and |return| ACF, BH-corrected at 10% — its
own header reads **"DESCRIPTION, NOT A SIGNAL"** and a test enforces that the view keeps saying so. Nothing from it is banked.

## 20. "They're currently just a thesis before costs" (platform walkthrough video, pasted by the owner 2026-12-20)

**Context.** A member video touring the rebuilt platform: the prop EV simulator, the data terminal, and a new
forecast terminal that plots the HL and OC p50/p75 lines for gold, EURUSD and Nasdaq (CFDs) with a day replay. The
speaker is not named in the transcript; filed as C.OG on the owner's instruction. No URL was supplied.

> We're going to take one of these as they're currently just a thesis before costs. […] having a main engine overlaid
> with a bid/ask-derived costing engine so we can walk everything through the book
>
> we'll be covering in lectures exactly what the rules are, exactly what the system itself is doing
>
> there is a slight cap on the forecast days […] just to ensure that everything stays proprietary

### How it maps to this repo
The terminal ships example systems built on his forecast lines (one day shown: gold and Nasdaq shorts tied to the OC
p75 line). He states no rules and says the numbers are before costs, so they are not results. Our tests of trading at
his lines are null (`cog-knowledge/references/verdicts.md`: fade at his line, setups A/B, `regime-picks-rule-*`);
whether his systems are the same rules is unknown until the promised lectures. Nothing new on how the lines are
built. He also recommends simple over compounded returns and percent over R. Full note:
`education/intake/cog/2026-12-20-platform-forecast-terminal-walkthrough.md`.

## 21. "Essentially a three ledger accounting system" (Market Movers group, 2026-12-23)

**Context.** Jordan (CT) joked that C.OG could forget about his personal portfolio "for another year or so". C.OG answered that it is ready.
Transcribed from the owner's screenshot; the start of the thread and Jordan's 16:11 reply are cut off.

> **C.OG (16:07):** It's actually ready now
>
> The dev side for the executor and ledger and just all of that side is what took the longest
>
> Literally months
>
> **C.OG (16:09):** What I run is essentially a three ledger accounting system
>
> The executor holds a ledger, the broker itself hold one, and then the system engine produces an expected ledger
>
> Those 3 should reconcile +/- a small error term for slight costing differences
>
> but getting that structure in place is a lot of work and really intricate type of work
>
> Plus all of the system to monitor signal decay and expected distributions etc

### Reading (ours)
Three independent records of the same trades: what the rules said, what our code sent, what the broker did. Which pair disagrees says where the
fault is. Decay monitoring asks the same question over time: are live results still inside the range the test expected? This is control and
protection, not a source of return, and he makes no performance claim here.

### How it maps to this repo
Parked as an approach at the owner's request: `plans/PORTFOLIO_PROTECTION_PARKED.md` (when to start, what each disagreement means, build order,
what exists). Nearest existing piece: the Signal Copier's daily reconciliation (`js/signalCopierRecon.js`). Nothing to test.
