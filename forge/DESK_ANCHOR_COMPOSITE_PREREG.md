# desk-anchor-composite — Which composite should anchor the desk's currency direction?

**Pre-registered 2026-12-03, before any outcome was computed.** No hit rate, correlation or forward strength has been
computed for any arm. The availability audit in §3.5 counts dates only.

| | |
|---|---|
| ID / ledger id | `desk-anchor-composite` (one id; the scored cells are listed in §6) |
| Branch | `main` (shared working tree; the prereg and its register row go in their own commit, pushed before any run) |
| Register row | `plans/RESEARCH_REGISTER.md` → `desk-anchor-composite` |
| Data | Arms: KV `macro_scorecard_history_v1` (via `/api/macro-scorecard/history`), `bias_engine_<date>` / `bias_engine_index`, `bias_engine_v2_<date>` / `bias_engine_v2_index`, `desk_run_<date>` (reference only), and from the forward start the new daily anchor snapshot (§3.6). Outcome: OANDA mid candles for the 28 G8 pairs, D (17:00 New York close) and H1. Window: 2026-09-14 → the last NY close before the run, then forward. **Not cut at 2026-08-21**: every stored arm starts after the lockbox date, the lockbox guards the vol layers 3/5/6, and the owner's rule (2026-12-02) is that analysis shows all data. No trading rule is fitted |
| Seed | `20261203` (every script in this study) |
| Uncertainty | moving-block bootstrap of the per-issue-day statistic (Fama-MacBeth style), block = max(h, 21) issue days, B = 2000 |
| Scripts / outputs | `scripts/desk-anchor-composite/` → `analysis/output/desk-anchor-composite/` |
| Harness | own script (`score.mjs`): imports `js/ccyStrengthCore.js` `fitStrength` so the outcome is the core engine; `js/preregStats.js` for MDE / Holm / BH. Run at below-normal priority; OANDA key from the local env (free, read-only) |

## Run brief (plain English)

- **What we test:** each morning the desk gets a direction for each of the eight currencies. Today the Head's call is
  checked against the factor scorecard (carry, momentum, value, positioning, surprise): a strong disagreement with no
  stated overrule sets the call to flat. We test which of three "anchors" lines up best with what the currencies actually
  did next: (a) the factor scorecard, (b) the fundamental pillars (economic data only), (c) fundamentals first, with the
  factors allowed to flatten a call they clearly oppose. Bias engines V1 and V2 ride along as references.
- **Why it matters:** the anchor can silence the Head. If it points the wrong way (today JPY: fundamentals up, factors
  down), it overrules good calls. One desk voice needs an anchor chosen on evidence, not habit.
- **How we score it:** each morning, rank the eight currencies by each anchor, then measure how strong each currency
  actually was over the next 1, 5 and 20 trading days with the core strength engine (one engine, σ units). Score = rank
  agreement (Spearman) and how often the up/down side was right.
- **Pass rule (written now):** switch the anchor only if (b) or (c) beats (a) by at least 0.05 rank-agreement at 1 day
  (0.10 at 5 days, 0.20 at 20 days), with the gap surviving a correction for 6 tries (Holm) and showing in both halves of
  the record. Otherwise keep factors. Safety rule: if the factor anchor itself points the wrong way (its rank agreement
  clearly below zero after 125 days), it stops vetoing calls until the owner decides.
- **What each outcome leads to:** (b) or (c) passes → switch the anchor in `deskVoice.js` (one push, record split at
  the switch); neither passes → keep factors; factors fail the safety rule → factors become context only.
- **The honest catch:** the factor scorecard was never saved day by day, so (a) and (c) have no history. The head to
  head can only start once a daily snapshot is stored (one small server change, spec below). History exists for (b)
  (57 days) and V1/V2 (13 and 10 days): we can describe those now, but they are far too short to decide anything.
  At the bars above, a decision needs about 600 to 900 forward days (2.5 to 3.5 years). The likely near-term verdict is
  UNDERPOWERED. That is still useful: it tells us the anchor choice is a judgement call, and the record will catch an
  anchor that is clearly wrong long before it can prove one is right.
- **One concept to learn:** *rank IC* (information coefficient). Line up the eight currencies by the signal and by what
  happened, and correlate the two orders. +1 = perfect order, 0 = no information. With only eight currencies one day's IC
  is very noisy (±0.38 by chance), so it must be averaged over hundreds of days.
- **Cost / time:** the history part is about 10 minutes of compute on free OANDA bars (56 requests) and costs nothing.
  The forward part needs the snapshot built (about 1 hour of work, one push) and then runs on its own; checkpoints at
  125 and 250 forward days.
- **How this moves us toward the expected output:** the target is one desk voice whose direction is anchored on
  evidence. This study puts the three candidate anchors on the same scale, against the same outcome engine, and starts
  the record that will say which one deserves the veto.
- **Tool checks first (before any arm is read):** (1) positive control: a planted arm = forward strength + noise at a
  known IC of 0.30 must come back at 0.30 ± its bootstrap CI through the exact pipeline; (2) a placebo: each arm's
  signal moved to other dates in whole 21-day blocks (≥ 20 draws) must average an IC near 0; (3) the outcome engine
  check: `fitStrength` on one day's 1-day moves must give the same order as `/api/core/ccy-strength` FXDAY for that
  day where the windows match.

## 1. The claim

Owner decision 2026-12-03 (core brain migration, layer 2, `plans/CORE_BRAIN_ARCHITECTURE.md` tracker row
`fundamental-core`, Next: "Owner: which composite anchors the desk (today fx-factors)"). The desk rule today
(`js/deskVoice.js` `anchorToFactors`, prereg A24 of the desk run): a currency bias against a factor composite with
|z| ≥ 0.5 that does not name the factor overruled is set to 0. The 2026-12-02 compare found the core fundamental
composite and fx-factors agree only at rank rho 0.33, and JPY points opposite. The claim to test: one of the
composites lines up better with forward currency strength than the others, so it should hold the veto.

## 2. Why it is not already settled

- `fx-factor-stack`, `fx-factor-carry`, `fx-factor-momentum`, `fx-factor-value`, `fx-factor-surprise` (all UNDERPOWERED,
  2026-11-01): monthly factor books on 2005-2026, not the live fx-factors composite, not daily, and no fundamental arm.
- `bias-engine-backtest-*` (2026-11-16): a V1 replay **without** data momentum (the scorecard was not reconstructible),
  scored on London-session price direction per market, not on currency strength and not against the other composites.
- `forge/BIAS_SCOREBOARD_PREREG.md`: forward scoring of V1 / the Bias process per market. Different outcome (market
  direction) and no anchor comparison.
- `macro_scorecard_history_v1` was started precisely so the scorecard could "one day be tested" (`js/scorecardHistory.js`);
  it has never been scored.

This is a new question (which anchor, head to head, on a common currency-strength outcome), not a re-cut of a banked
null. Per the owner's rule, no prior null is used to predict this result.

Method lessons applied (`education/RESEARCH_METHOD_LESSONS.md`): #1 positive control before the run; #9 Fama-MacBeth
SEs (the per-day statistic's own time series, block bootstrap, its autocorrelation reported); #11 horizon-matched
outcomes (non-overlapping sensitivity at 5 and 20 days).

## 3. Definitions, fixed in advance

### 3.1 Universe and issue time

- Currencies: USD, EUR, GBP, JPY, CHF, CAD, AUD, NZD (`js/ccyStrengthCore.js` CCYS).
- **Issue day d** = a London weekday. **Issue time** = 06:00 London on d, or the arm's own stored `issuedAt` if later
  (V1 2026-11-16 was issued 07:04), rounded up to the next whole hour.

### 3.2 Arms: score and direction per currency (what was known at the issue time)

| Arm | Source on day d | Score (for rank) | Direction (for hit rate) |
|---|---|---|---|
| **a Factors** (incumbent) | forward only: the anchor snapshot's fx-factors `composite.z` per currency (§3.6) | `z` | +1 if z ≥ 0.25, −1 if z ≤ −0.25, else 0 (fx-factors' own `deadband` 0.25) |
| **b Fundamental pillars** | history: the `macro_scorecard_history_v1` row for **UTC day d−1** (last write of that day, so it was final before 00:00 UTC d); forward: the snapshot's `/api/core/fundamental-core` composite | composite `c` (= core composite; checked equal on 2026-12-03) | `dirOf(c, 0.15)` (`CORE_DEADBAND`, `js/core/fundamentalCore.js`) |
| **c Layered** | the a and b values of the same day | `zx(c) + 0.5 · zx(z)`, zx = standardise across the eight that day (mean 0, sd 1) | start from b's direction; set to 0 when b ≠ 0 and the factor z is opposite with \|z\| ≥ 0.5 (the desk's own `ANCHOR_Z`); factors never start a direction |
| V1 (reference) | `bias_engine_<d>` `currencies[c]` | `score` | BULLISH +1 / BEARISH −1 / NEUTRAL 0 |
| V2 (reference) | `bias_engine_v2_<d>` `variants.v2.currencies[c]` | `score` | as V1 |
| Head (reference, descriptive) | `desk_run_<d>` `head.book.currencies[c].bias` (−2..+2) | `bias` | sign(bias) |

The layered rule's two numbers (0.5 weight, 0.5 veto) are fixed here and not tuned. The Head arm is already anchored to
factors since A24, so it is description only.

### 3.3 Outcome: forward currency strength (one engine)

- Bars: OANDA mid, D (17:00 New York) and H1, the 28 pairs in `PAIRS`.
- **Start price** per pair = close of the last H1 bar completed by the issue time (`priceAt`). **End price** = the D close
  of the h-th trading day, counting d as day 1 (h = 1: d's own 17:00 New York close).
- **raw** = log(end / start). **sigma** = the pair's median |log move| over h-day steps in the 500 daily bars **before**
  d (trailing only; buildStrength's `normalMoves` uses all history, which would be lookahead here).
- Strength = `fitStrength(obs)` → eight scores in σ, summing to zero. Horizons h = 1, 5, 20.
- **Sensitivity (described):** start at d's own 17:00 New York close instead (fully after issue, drops the issue day's
  session).
- Outcomes not yet complete at the run are not scored and are counted.

### 3.4 Metrics, controls, sample

- **Rank IC** per issue day = Spearman(arm score, forward strength) over the currencies with a finite score (at least 6;
  else the day is dropped and counted). The arm's statistic = mean over issue days. Head to head = mean of the paired
  daily difference on common days.
- **Sign hit rate** = share of (day, currency) with direction ≠ 0 where sign(direction) = sign(forward strength); its
  coverage (share non-flat) beside it; clustered by day in the bootstrap. Against 50%.
- **Uncertainty:** moving-block bootstrap of the daily series, block = max(h, 21), B = 2000, seed 20261203; the daily
  IC autocorrelation reported. Non-overlapping sensitivity at 5 and 20 days (every 5th / 20th issue day).
- **Placebo:** each arm's score series moved by whole 21-day blocks to other dates (≥ 20 draws); median and range.
- **Halves:** the forward record split at its midpoint date.
- **Data-fault exclusions (fixed now):** a scorecard row where any currency has fewer than 3 pillars scored (only
  2026-10-21 today, every currency at 1 pillar); a stored record that fails to parse. Price-move days are never dropped.
- **In-sample history vs forward:** everything before the snapshot's first issue day is **history** (b, V1, V2, Head
  only; descriptive). Everything from the first snapshot day is **forward** and carries the scored cells.

### 3.5 Data availability audit (2026-12-03; counts and dates only, no outcome read)

Read with GET from production on 2026-12-03.

| Arm | Store | Dates | Issue days | Scoreable at 1d / 5d / 20d (to the 2026-12-02 close) | Gaps, point-in-time notes |
|---|---|---|---|---|---|
| a Factors | none: `/api/fx-factors` is a 15-minute in-memory cache; `desk_run_<date>` keeps only the overruled currencies (`head.book.voice.anchored`, 0 on 2026-12-03) | — | 0 | 0 / 0 / 0 | **no history**. A replay from inputs is possible in part (policy rates, 2y, OANDA closes, COT, surprise store) but not as the desk saw it (BIS REER vintages, OANDA retail book history, the surprise store dedupe of 2026-12-03). Not used; forward only |
| b Fundamental pillars | KV `macro_scorecard_history_v1` (`/api/macro-scorecard/history`) | rows 2026-09-11 → 2026-12-03, daily incl. weekends, 84 rows | 59 (2026-09-14 → 2026-12-03), 1 excluded (2026-10-22 issue, 2026-10-21 row at 1 pillar) | 57 / 53 / 38 | no missing days; 8 currencies every row; rows are the **last write of the UTC day** (every 2 h and after each boot), so day d uses row d−1; **26 distinct states in 60 weekday rows** (47 of 84 rows equal the previous one); 27 direction changes over 59 steps; non-flat currencies per day 3-7; stale-dimension count 0 (50 rows), 1 (18), 2 (16); rows carry **no code version**, so scorecard maths changes between Sep and Dec cannot be seen from the rows |
| c Layered | needs a and b | — | 0 | 0 / 0 / 0 | forward only |
| V1 | `bias_engine_<date>`, `bias_engine_index` | 2026-11-16 → 2026-12-03 | 14 (no weekday missing) | 13 / 9 / 0 | 2026-11-16 issued 07:04 (late; start price moves after it); others 05:30-05:36; driver gaps 4-10 per issue, currency coverage down to 0.40; one version (`bias-engine-v1`, `theory-v1`) |
| V2 | `bias_engine_v2_<date>`, `_index` | 2026-11-19 → 2026-12-03 | 11 (2 trial + 9 forward) | 10 / 6 / 0 (forward phase only: 8 / 4 / 0) | config hash changes at the forward start (2026-11-23), constant since; directions almost fixed (USD and GBP bullish, the rest neutral, all 11 days), so its hit rate covers ~2 currencies; issued 05:31-05:37 |
| Head (ref.) | `desk_run_<date>`, `desk_run_index` | 2026-11-03 → 2026-12-03 | 25 (incl. 2 Sundays) | — | finished 06:44-08:16 mostly; 2026-11-03 21:42, Sundays 11:15-11:38 (issue time = finishedAt); already anchored to factors (A24) |
| Outcome | OANDA D + H1, 28 pairs | live API, any date | — | — | free, read-only; last complete D close at the run; no stored dependency |

Common days for paired history: b with V1 13 (1d), b with V2 10. No pair with a or c.

### 3.6 Forward shadow capture (to be built; listed for the owner, not built here)

One write-once record per London weekday, at the end of the bias-engine V2 window (06:00-06:30 London, after
`bias_engine_<date>` exists, before the 06:45 desk run), so all arms share one issue time:

- **KV `desk_anchor_<date>`** (never overwritten, never back-issued; a missed window is a gap), index
  **`desk_anchor_index`** (date, issuedAt, per-currency a/b scores and directions, for cheap reads). Register both in
  `js/storeRegistry.js`.
- Contents:
  - `issuedAt`, `version` of each source;
  - `fxFactors`: per currency `composite.z`, `n`, `of`, every factor's z, plus `at`, `deadband`, `asOf` (per factor per
    currency) and `errors`, taken from the same build the desk reads (`_fxFactorsBuild` / `_fxfCache`, refreshed if older
    than 15 minutes);
  - `fundamentalCore`: per currency `composite`, `flat` mean, `dir`, `rank`, each pillar score and coverage, newest input
    date, stale dimensions, plus the envelope's `version`, `builtAt`, `asOf`, `stale`;
  - `v1` / `v2`: date keys only (they are already stored; no copy);
  - `layered`: not stored (computed in the scorer from the two arms, so the rule stays in the prereg, not in production).
- About 3-4 KB a day. Optional route `GET /api/desk-anchor?date=` / `?index=1` (then add it to `js/deskSnapshot.js`
  `FULL_EXCLUDED`); service through `svcInterval` with a flag in `js/serviceFlags.js`.
- **Minimum alternative** if the owner prefers no new store: save the `factors` map the desk run already fetches
  (`_deskFactorComposites(fxf.json)`) and the fundamental-core composites into each `desk_run_<date>` record. Issue time
  then becomes the desk run's (06:45-08:16), and the record has gaps on days without a run.
- Forward start = the first stored day. Nothing before it is back-filled.

## 4. Hypotheses, expectation first

| # | Question | Pre-registered expectation |
|---|---|---|
| H1 | b − a, mean daily rank IC, at 1 / 5 / 20 days (forward) | No expectation of sign; small (\|diff\| < 0.05 at 1 day) |
| H2 | c − a, same | Same |
| H3 | Each arm's own IC and sign hit rate, each horizon (history + forward) | Near 0 / near 50% at 1 day; any edge, if real, larger at 20 days |
| **THE GATE (switch)** | X ∈ {b, c} replaces a when, at one horizon or more: X − a ≥ that horizon's bar (0.05 / 0.10 / 0.20) **and** passes Holm over the 6 cells **and** has the same sign in both halves **and** X's own IC CI excludes 0 **and** no horizon has X − a with CI upper < 0. If both pass, the one passing more horizons; then the larger 5-day difference | |
| **SAFETY (demote)** | At ≥ 125 forward days, if a's own rank IC at 1 or 5 days has CI upper < 0, the factor anchor stops vetoing (context only) pending the owner | one-sided harm rule, not a pass |
| **THE MIRROR** | The anchors' signs reversed must lose by the same amount (a check that the pipeline is symmetric), and the date-block placebo must sit near 0 | |

Bars: 0.05 is the size of a published FX factor's IC; the 5- and 20-day bars scale about with √h (a persistent signal's
IC grows with the horizon), rounded to 0.10 and 0.20.

## 5. Power

Null SD of one day's Spearman over 8 currencies = 1/√7 = 0.378 (independent ranks; no outcome read). A paired difference
has SD 0.378 · √(2(1 − r)), r = correlation of the two arms' daily ICs, taken as their signal rank correlation:
fundamental-core vs fx-factors 0.33 (compare, 2026-12-02) → 0.44; vs V1 0.72 → 0.28. Design effect = h for overlapping
windows. `mdeMeanDiff`, 80% power, α 0.05 two-sided (Holm worst case α/6 in brackets).

| Cell | n issue days | Design effect | MDE | Bar | Verdict |
|---|---|---|---|---|---|
| History, b alone, 1d | 57 | 1 | 0.14 | 0.05 | UNDERPOWERED |
| History, b alone, 5d | 53 | 5 | 0.33 | 0.10 | UNDERPOWERED |
| History, b alone, 20d | 38 | 20 | 0.78 | 0.20 | UNDERPOWERED |
| History, V1 alone, 1d | 13 | 1 | 0.29 | 0.05 | UNDERPOWERED |
| History, V2 alone, 1d | 10 | 1 | 0.34 | 0.05 | UNDERPOWERED |
| History, b − V1, 1d (r 0.72) | 13 | 1 | 0.22 | 0.05 | UNDERPOWERED |
| Forward b − a, 1d (r 0.33), 125 days | 125 | 1 | 0.11 (0.14) | 0.05 | UNDERPOWERED |
| Forward b − a, 1d, 250 days | 250 | 1 | 0.08 (0.10) | 0.05 | UNDERPOWERED |
| Forward b − a, 5d, 250 days | 250 | 5 | 0.17 (0.22) | 0.10 | UNDERPOWERED |
| Forward b − a, 20d, 250 days | 250 | 20 | 0.35 (0.43) | 0.20 | UNDERPOWERED |
| Forward b − a, n for MDE = bar | 1d 601 (928); 5d 752 (1,160); 20d 752 (1,160) | | = bar | | powered at that n |

So the history can only describe, and the forward head to head is powered after about 600-900 issue days at r 0.33
(sooner if c and a correlate more: c contains a). **Read schedule:** checkpoints at 125 and 250 forward issue days
(descriptive, verdict UNDERPOWERED unless the gate passes outright); the formal read when the Holm-worst MDE at 1 day
falls to 0.05, recomputed at each checkpoint from the arms' observed signal rank correlation (no outcome), or
2029-12-31, whichever is first. The safety rule (§4) can fire from 125 days (single-arm MDE ≈ 0.09 at 1 day).

## 6. Multiplicity

- **Scored cells (6):** b − a and c − a at 1, 5, 20 days, forward only. Holm at α 0.05 (`holm`), p from the bootstrap CI
  (`pFromCI`, normal approximation).
- **Descriptive:** each arm's own IC and hit rate, all history cells, V1/V2/Head, the 17:00-start sensitivity, the
  non-overlapping sensitivity, the placebo. Per-currency slices: Benjamini-Hochberg q 0.10 with `chanceBaseline`; a
  survivor is a candidate for its own prereg, never a result.
- **Promotion bar:** the anchor gates a published call, not a position. A switch on the ledger's `validated` (|t| ≥ 2
  after Holm) is allowed; sizing or trading on it needs |t| ≥ 3.

## 7. What this does NOT test

- Whether any anchor makes money (no costs, no trades, no sizing).
- Pair calls or non-FX markets (currencies only; pairs follow from the currency biases by `derivePairCards`).
- Whether the Head is better with or without an anchor (the Head arm is descriptive and already anchored).
- Cause: a composite that ranks well may do so through one pillar; the pillar split is described, not gated.
- Intraday timing beyond the issue-time start price.

## 8. What each verdict changes

- **VALIDATED (b or c passes the gate):** owner decision to point `anchorToFactors` at the winning composite (one
  push; the desk record and the Head arm split at the switch date, CORE_BRAIN rule 5); tracker row `fundamental-core`
  updated.
- **NULL (powered and the gate fails):** factors stay the anchor; the page and the core-brain doc say "anchor chosen by
  design; no composite ranks currencies better".
- **UNDERPOWERED (the expected verdict until ~600-900 forward days):** no switch on evidence; the anchor stays a
  judgement call by the owner; the forward record keeps running; the safety rule stays live.
- **Safety rule fires:** factors become context only (no veto) until the owner rules; banked as a note on this id.
- **History cells:** banked as CONTEXT (description of b, V1, V2 over 2026-09 → 2026-12), never as a verdict on the
  switch.

## Amendments

Implementation notes for the history run (2026-12-03). None changes a rule above; each fills in something the text left open.

- **A1 (2026-12-03, PRE-RESULTS).** Block bootstrap: block = max(h, 21) as written, capped at floor(n/2) when the series
  is shorter than two blocks (V1, V2, b at 20 days). Without the cap a circular block as long as the series returns the
  same mean every draw (a zero-width interval). Circular moving blocks.
- **A2 (2026-12-03, PRE-RESULTS).** The 17:00 New York daily close is taken from H1 bars (close of the hour ending at
  17:00 New York, `priceAt`), because `/api/ohlc-range` serves D bars aligned to London midnight, not 17:00 New York, and
  no local OANDA key exists. Same price as the D close. Trading days = New York weekdays with at least 10 EUR_USD H1
  bars in the 24 hours before the close.
- **A3 (2026-12-03, PRE-RESULTS).** 17:00-start sensitivity: start = d's own 17:00 New York close, end = the close h
  trading days after it.
- **A4 (2026-12-03, PRE-RESULTS).** Placebo: each arm's dated signal is moved back by k x 21 London weekdays
  (k = 1..30, 30 draws) onto older outcomes, same clock time, same pipeline. Tool-check bar set before the run: the draws'
  mean within ±0.05 and their 2.5-97.5% range spans 0.
- **A5 (2026-12-03, POST-HOC, results of the first tool-check run seen, arms not yet read).** Positive control: CI
  coverage over 200 replicate runs added as a diagnostic. It found the bootstrap CIs undercover (75-84% instead of 95%).
  Describes only; it promotes nothing.

## RESULTS

History part (descriptive) run 2026-12-03: `analysis/output/desk-anchor-composite/RESULTS.md`. Verdict for the
history cells: CONTEXT. The six scored cells (b − a, c − a) are forward only and not yet read.

**2026-12-06 (owner, judgement call, not a verdict):** the desk run's anchor becomes layered from 2026-12-07 (forge/DESK_ANALYST_PIPELINE_PREREG.md
A25: pillars added beside the factor check, factors veto). The test itself is unchanged: arms a, b and c are scored as registered; the Head
reference arm is now anchored to both, so it stays description only.
