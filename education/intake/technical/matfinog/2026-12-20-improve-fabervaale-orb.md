# How to improve the FaberVaale strategy (opening range breakout + delta, then volatility-scaled size)

| | |
|---|---|
| Lane / source | technical / matfinog |
| Speaker(s) | MC = Matteo Conti (MatFinOg; says ex-bank market maker 7 yrs, now runs an automated hedge fund; sells "The Institutional Protocol" community and a prop desk). FV = Fabio Valentini (FaberVaale), whose strategy is tested; his words are only relayed by MC |
| URL | https://www.youtube.com/watch?v=wm6XQFw1GHI |
| ReelScribe id | j57em3yeetfbk8161wwdgw2med8me9z6 · 20:23 |
| Recorded | unknown (channel started 2025-05; data run "2021 to today") |
| Processed | 2026-12-20 |

## Lesson
MC takes FV's NY opening range breakout on Nasdaq futures (first 30 min of the cash session, long only, enter when a
5-minute bar closes above the range high with bar delta ≥ +200 contracts, stop under the range low, target 1R, flat at
15:00 ET, one trade a day) and backtests it 2021 to "today" at 1 contract. He then (1) drops the delta filter because it
helps in only one of two halves, and (2) changes the sizing from 1 contract to the same dollar risk on every trade
(contracts = fixed $ / (entry − stop)), which he calls volatility targeting after Moreira & Muir. Return over max
drawdown goes 7.2 → 8.7 on the full sample and improves in both halves. The method lesson is good (strip a
parameter that is not specified, judge a change by a risk-adjusted ratio on both halves, remember that sizing is a
third component). The evidence is one in-sample backtest with no interval, no out-of-sample period and no cost stated
in this video.

## Approach
- **Question**: does a published-looking intraday rule hold up, and can it be improved without adding entry/exit
  conditions? Target = net P&L / max strategy drawdown ("the number every change needs to beat").
- **Mechanism first**: he traces the rule to Gao, Han, Li & Zhou (2018, JFE) "Market intraday momentum" (first half
  hour predicts the last half hour), and treats a paper link as the reason to trust it over other influencer rules.
- **Evidence**: one MultiCharts backtest, NQ (instrument implied: "Nasdaq"), 2021-01 → recording date, 846 trades.
  An earlier Short (not in this pass) claims 20,000 Monte Carlo runs and profit after commission and slippage; this
  video's numbers do not say whether costs are in.
- **Controls he runs**: (a) a "trend up only" version to check it is not just beta (it lost money vs base → he concludes
  real intraday edge); (b) a mirrored short leg (no edge, not catastrophic) → keep long only; (c) split-half test for
  each change: a real addition must improve both halves.
- **Kill rule**: an addition that improves only one half is "a coin toss" and is removed.
- **Habit**: prefer removing an unspecified parameter to optimising it ("rather than trying to optimize 50 different
  levels of the delta, we are better off just removing it").
- **Honest caveats he states**: the edge is concentrated in 2021+, back to 2015 the profit per trade is "much smaller";
  after 2019 Nasdaq "behaved far more like a trend-following instrument"; regimes change.

## Numbers (all in-sample, 1 contract unless stated, cost treatment not stated)
| Version | Net profit | Max DD | Net / DD | Other |
|---|---|---|---|---|
| Base (delta ≥ 200) | $181–182k | $25.3k (17.6%) | 7.2 | 846 trades, win 58%, PF 1.33 |
| No delta filter | ~$170k | $26.5k | ~6.4 | |
| First half (2021-01 → 2023-05), delta off / on | $54k / $52k | — | — | delta hurts in half 1 |
| No delta + equal-$-risk sizing | $317k | ~$36k (implied) | ~8.7 | same trades, win 58% |
| Half 1: fixed / vol-sized | $55k / $96k | $25k / $29k | ~2.0 / 3.3 | |
| Half 2: fixed / vol-sized | $115k / $221k | $26.5k / $37k | 4.3 / 6.0 | |

Per trade at 1 contract: $181k / 846 ≈ $214, about 10.7 NQ points (if NQ mini at $20/pt). A round-trip cost of 1 tick
each side + commission is ~$15, so costs would not erase the base result if the fill assumptions hold.

## Claims
| # | Claim (speaker) | Type | On file? |
|---|---|---|---|
| 1 | NY 30-min ORB long only on Nasdaq, 1R target, flat 15:00 ET: 846 trades, PF 1.33, $182k, 2021→ (MC) | trading | UNTESTED as this rule. Nearby: `opening-range-break` NULL (London first-hour range, 8 instruments: break back inside within 60 min 83–86%); market-stats §5 US 15-min range "first break holds more than random" (both sides 52% vs 59%, `plans/MARKET_STATS_BOOK.md`), but fixed first-break templates are cost-bound (1,247/1,460 cells negative after costs). None is a 30-min NQ RTH ORB with 1R/15:00 exit |
| 2 | The edge is the Gao et al. (2018) first-half-hour → rest-of-day momentum (MC) | mechanism | PARTLY ON FILE, against: `close-window-momentum` NULL: first half hour → last half hour on NT8 NQ −0.014 [−0.032, +0.004], ES −0.019 [−0.044, +0.004], 2016-01 → 2026-08. Differs: Gao's target is the last 30 min, MC's hold is 10:00 → 15:00; so the paper does not carry his rule on our data, but the rule itself is not tested |
| 3 | Bar delta ≥ 200 adds nothing; the breakout bar already holds the information (MC, split-half) | trading | SUPPORTS `value-migration-nq-delta-proxy` NULL (OHLCV delta proxy adds nothing on NQ). MC used platform delta (likely real aggressor volume), which our proxy test explicitly could not settle, so this is a second, independent, weak (no CI) data point on real delta |
| 4 | Short leg has no edge; long only is right (MC, agrees with FV's long/short asymmetry) | trading | UNTESTED for this rule. His beta control is weak: the right benchmark is a long-only hold 10:00 → 15:00 ET on the same days (or random entry after 10:00 with the same stop/target), not a trend filter |
| 5 | Equal-dollar-risk sizing raises net/DD 7.2 → 8.7 (+20%), both halves (MC, citing Moreira & Muir; "Impact of Volatility Targeting") | method / trading | PARTLY ON FILE: `vol-target` VALIDATED (σ sizing steadies risk, same Sharpe; "a smaller worst month, not more return"), `vol-layer-sizing-confirm-a` VALIDATED OOS (risk claim, not return), `noise-area-momentum-book` ("vol targeting raises return, not Sharpe"). Differs: MC sizes by **today's** range width (the stop distance), not past σ. That is equal-R weighting, which also over-weights narrow-range days. If narrow opening ranges have better R outcomes, the gain is a conditioning effect, not vol targeting. Untested here |
| 6 | Edge concentrated 2021+, smaller back to 2015; Nasdaq more trend-like after 2019 (MC) | mechanism | UNTESTED as stated; our NQ intraday work runs 2016+ (NT8). Regime-dependence warning is consistent with `noise-area-momentum-spy-post` UNDERPOWERED after publication |
| 7 | Of the retail-influencer strategies MC tested, "almost every single one fell apart"; FV's survived 20,000 MC sims + costs (MC) | method | Not checkable (the other tests and the 20,000-run setup are not shown). Note MC sells the course that runs this process |

## What we could learn
- **Remove an unspecified parameter rather than optimise it** → ALREADY DO (prereg fixes thresholds before testing;
  "threshold chosen before testing on it" in RESEARCH_METHOD_LESSONS, Already do). Independent confirmation.
- **An addition must help in both halves** → ALREADY DO (halves are a standard control in every prereg; `systemReview.js`
  "honest test" chooses on half 1, scores on half 2). MC's version is weaker: totals per half, no CI, both halves
  in-sample, and the delta decision is made on the same data the final rule is reported on.
- **Net / max DD as the headline** → DISAGREE as a decision metric. Max DD is one path's extreme, very noisy, and grows
  with window length (his halves give 2.0–6.0, the full sample 7.2–8.7, so the same rule reads very differently by
  window). We use Sharpe / mean with a bootstrap CI and report drawdown beside it. Worth keeping as a display.
- **Sizing is the third component; test it separately from entries** → ALREADY DO (`vol-target`, vol-layer sizing
  confirms, the Size slot). What we add: when the size is set by **today's stop distance** (equal-R), the comparison
  must be split into (a) the conditioning effect (do narrow-range days earn more R?) and (b) the pure risk-shaping
  effect. Close to lesson #27 (trade management judged against a placebo): run equal-R sizing on random entries; the
  ratio gain should vanish if it is only risk shaping. **DO WORSE** (we have not written this as a rule for
  equal-R sizing).
- **Beta control for a long-only intraday rule** → ALREADY DO better (mirrored rule, shuffled/random-entry control,
  buy-and-hold over the same window, `results-honesty` §2). MC's "trend-up only" control does not isolate beta.
- **A paper link as the reason to trust a rule** → DO WORSE on his side, not ours: we tested the paper on our data and
  it is NULL (`close-window-momentum`). Lesson: a cited paper is a hypothesis to re-run, not support (fits lesson #4
  "name the edge source").

## Research ideas
- **NY 30-min ORB, long only, on NQ futures, with equal-R sizing split from conditioning.** Variable: close of a 5-min
  bar above the 09:30–10:00 ET high, stop range low, 1R or 15:00 ET exit; range width tercile (vs trailing 20-day
  median) as the condition · horizons: exit at 1R / 11:00 / 13:00 / 15:00 ET · noise threshold: mean R CI and a
  shuffled-day / random-entry-after-10:00 control with the same stop/target · benchmark: long 10:00 → 15:00 ET same
  days (beta) and the mirrored short · what it changes: if the R edge sits in narrow-range days, equal-R sizing is a
  disguised filter and should be tested as one; if the edge is the long hold, it is beta. Data: NT8 NQ 1-min 2016 →
  2026-08-21 (lockbox), net of 1 tick each side + $4.50. Proposed for a new agenda `index-intraday.md`, or as a
  card under `daily-bias.md` if the owner prefers not to open one. Not carded (shared file).

## Routes
- Method → RESEARCH_METHOD_LESSONS: equal-R sizing must be split into conditioning vs risk shaping (DO WORSE, near #27);
  net/max-DD as headline (DISAGREE); paper-as-support (near #4).
- Test → candidate card above (NQ NY ORB, equal-R split).
- Knowledge → `education/knowledge/` (index intraday): "FV's ORB rule as MC states it; delta filter adds nothing in his
  split-half; Gao first-half-hour effect is NULL on our NQ/ES" (proposed; not filed by this pass).
- Supports `value-migration-nq-delta-proxy` (real-delta caveat partly addressed, weakly).

## Quotes
- "The number that I cared the most about is the return over the drawdown ... the number that every change we make to this strategy needs to beat." (MC)
- "Run the same strategy back to 2015, and the profit per trade is much smaller." (MC)
- "If in both of them there is an improvement in the performance, including the delta filter means that the addition to the edge is real. If it is not the case, it's like a coin toss." (MC)
- "Every single trading strategy is built from three components, an entry condition, an exit condition, and position sizing." (MC)
