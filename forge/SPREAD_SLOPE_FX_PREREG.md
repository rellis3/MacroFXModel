# spread-slope-fx — Does the yield spread move the currency only when hedging the bond trade is unattractive?

**Pre-registered 2026-12-17, before any outcome was computed for this design.** Nothing in this study has been run.
No setup count, control SD or coefficient has been looked at; §5's power table is computed as amendment A1
(PRE-RESULTS) before any outcome is scored.

| | |
|---|---|
| ID / ledger id | `spread-slope-fx` (cells `spread-slope-fx-h20`, `-h40` for H1; `spread-slope-fx-direct-h20`, `-direct-h40` for H2) |
| Branch | `claude/blissful-mayer-abssby` |
| Register row | `plans/RESEARCH_REGISTER.md` → `spread-slope-fx` |
| Data | Daily 2y and 10y government yields and FRED H.10 noon New York FX, exactly the series `scripts/fx-short-term-fair-value/fetch.mjs` already downloads (read-only, keyless, latest vintage). **US** FRED `DGS2`/`DGS10`; **DE** Bundesbank 2y/10y; **JP** MoF 2y/10y; **CA** Bank of Canada Valet `BD.CDN.2YR.DQ.YLD`/`BD.CDN.10YR.DQ.YLD`; **AU** RBA F2 2y/10y; **GB** BoE `IUDSNPY` (a **5y par** yield, not a 2y) and `IUDMNZC`. FX: `DEXUSEU`, `DEXJPUS`, `DEXCAUS`, `DEXUSAL`, `DEXUSUK`. Scored from the first date both tenors exist per market (DE 1999-01-04, JP 1987-07-01, CA 2001-01, AU 2013-09, GB 1998-01) to the lockbox. All outcome windows end by **2026-08-21** |
| Seed | `20261217` |
| Uncertainty | Date-clustered stationary block bootstrap over dates, all markets resampled together by date, mean block = max(21, h) trading days, B = 5,000. Method lesson 9: the block is the only overlap correction; no effective-N haircut is stacked on top. Method lesson 11: the block is ≥ the outcome horizon because the targets overlap |
| Scripts / outputs | `scripts/spread-slope-fx/` → `analysis/output/spread-slope-fx/` |
| Harness | Own script (Python). The inputs are daily official yields and H.10 rates, not M1; no repo harness reads them. The `bull-steepener-fx` run used the same fetcher |
| Horizon authority | `plans/MACRO_HORIZON_CONTRACT.md` §2: G10 FX sits at 1.5 months average lag (Lesson 1 Figure 4), and Lesson 12's fund-reallocation channel is 1–4 weeks. Hence h = 20 and 40 trading days |

## 1. The claim

From **Lesson 12 of the 2026 course** (`education/QUANT_MACRO_COURSE_2026.md`). The lesson tests its own rule of thumb —
ten times the change in the US−DE 10y spread, sign reversed, against what EUR/USD did — and **reports it working in only
two of four episodes, with both failures being sign errors** (Sep–Dec 2024 confirmed, March 2025 confirmed, 4–11 April
2025 wrong sign, Aug–Sep 2022 wrong sign).

The mechanism the lesson gives for the failures is the claim tested here:

> hedged buyers respond to the difference between the two curves' *slopes*, not the spread, and hedged buying leaves the
> exchange rate alone because the forward sale cancels the purchase. **"So a wide spread does not mean money is pouring
> across the Atlantic."**

Read carefully, this is **not** a claim that curve slope predicts FX. It says cross-border bond flow is largely hedged,
hedged flow is FX-neutral, and the slope difference is what makes the *hedged* trade attractive. To a first
approximation the hedge cost is the short-rate differential, so

```
hedged pick-up  =  (US 10y − foreign 10y) − (US 2y − foreign 2y)  =  US 2s10s − foreign 2s10s
```

i.e. **the slope differential is the hedged pick-up**. The implication is an interaction, not a main effect: a widening
spread should only push the currency when the hedged version of the trade is unattractive, because then the yield can
only be taken unhedged, or not at all.

**Edge source** (method lesson 4): structural, not forecasting skill. The claim is not that we predict yields; it is
that a known, published yield configuration maps to FX pressure only in a state the simple spread reading ignores. Who
is on the other side: real-money bond buyers whose hedging decision is a mandate parameter, not a view. Why it would
persist: the hedge/unhedge split is not in any public spread series, so a reader of the spread alone cannot see it. What
would crowd it out: FX forwards and the cross-currency basis are liquid and widely watched, so the prior is low.

## 2. Why it is not already settled

Five banked entries have tested the spread's **level or change** against FX and all are NULL: `spread-leads-fx-hours`
(hourly 2012–26, +1h to +48h zero), `yields-to-fx-direction` ("real only in the same bar"), `price-vs-spread-divergence`
(20 sessions, which leg gives is a coin toss), `cog-spread-direction`, `g10-2y-gap-l5h20` (IC +0.007). Carry at 10 and 20
days is NULL on two samples (`macro-input-horizon-map-confirm-L-h10`, `-L-h20`).

None of them conditioned on the hedged pick-up. **This study does not re-run them: the main effect is already known to be
zero, and §4 predicts it stays zero.** What is new is the interaction term and the state variable that defines it.

Two adjacent curve-shape results, both discouraging, and both of which the mechanism explains:

- `bull-steepener-fx` (2026-12-07, **UNDERPOWERED**, MDE ~0.14): a *single country's* 2y/10y bull steepening → its
  currency vs the dollar over 5 days. Pooled −0.047σ, 3 of 6 markets the wrong sign, mirror wrong-signed. **The
  mechanism here predicts exactly that**: a one-country slope move carries no FX pressure, because the hedged flow it
  attracts is FX-neutral. That study is not this study's hypothesis; it is closer to this study's H2.
- `rate-curve-structure` (2026-10-11, **NULL**): shape of a repricing across the SOFR/ESTR futures curve → Nasdaq.
  Different asset, different curve, intraday. Its `use` line — "do not build curve-shape features" — is about Nasdaq
  features, and is a reason the prior here is low.

**The prior is low and is stated as such.** This is registered because the mechanism is published, specific, and names a
state variable nothing here has used — not because the family looks promising.

## 3. Definitions, fixed in advance

Per market, with `C` the non-USD currency. Everything is quoted so that **a rising `X` means the foreign currency is
rising and the dollar is falling**: `X = DEXUSEU`, `DEXUSUK`, `DEXUSAL` directly; `X = 1/DEXJPUS`, `1/DEXCAUS`.

- **Long spread** `LS_t = y10_US − y10_C` in bp (positive = dollars pay more at ten years).
- **Hedge cost / short spread** `SS_t = y2_US − y2_C` in bp.
- **Hedged pick-up** `HP_t = LS_t − SS_t` = US 2s10s − C 2s10s, in bp. Positive = a C-based investor earns more on
  FX-hedged US tens than on their own tens.
- **Spread move** `ΔLS_t = LS_t − LS_{t−20}` (20 trading rows of that market's own yield series).
- **Standardising:** `ΔLS_z` and `HP_z` are each divided by the standard deviation of the same market's own series over
  the previous 250 rows (minimum 60). Nothing uses a later value. Trailing, never full-sample (data-rules item 4).
- **Control** `MOM_z`: the pair's own 20-day log return over its trailing 250-row sd, included because price momentum
  correlates with the spread change and is separately known to be ≈ 0 here.
- **Outcome** `R_h = ln(X_{t+h} / X_t) / (σ_t · √h)`, with `σ_t` the standard deviation of the 20 daily log returns of
  `X` ending at `t`. `h ∈ {20, 40}` trading days.
- **The model**, pooled over markets, one row per market-day:

```
R_h  =  a  +  b1·ΔLS_z  +  b2·HP_z  +  b3·(ΔLS_z × HP_z)  +  b4·MOM_z  +  e
```

- **Primary statistic:** `b3`. **Secondary, pre-registered as a prediction of null:** `b2`.
- **Primary pool:** DE, JP, CA, AU — the four markets with a true 2y leg. **GB is descriptive only**, because
  `IUDSNPY` is a 5y par yield, so its `HP` is a 5s10s differential and not the same variable. **EUR/USD is also
  reported on its own**, as the lesson's own pair, descriptively (it is inside the pool).
- **Robustness arm, fixed now:** the same regression with `HP` in raw bp/100 instead of a trailing z, because `HP` is a
  persistent level. Reported beside the primary; it does not get its own scored cell and cannot change the verdict.
- **Trading arm (descriptive):** call = `−sign(ΔLS_z)` on `X` when `HP_z` is in its bottom tercile, held `h` days, cost
  0.03σ a round trip = `0.03/√h` in `R_h` units. Reported for interpretation only; the verdict is the regression.
- **Bars** (owner rule, 2026-12-13): nothing in this study reads a high, a low, a touch or a stop. Outcomes are
  close-to-close on published daily fixings, so the bar-builder fault class does not apply here. Stated rather than
  assumed.

**Positive control, from outside the pipeline** (method lesson 1): before scoring, the same pipeline is run on a
synthetic panel built by the closed-form process `R = 0.15·ΔLS_z·(1 − HP_z) + noise` at the panel's real `ΔLS_z`/`HP_z`
and real noise scale, and must recover `b3 ≈ −0.15` within its CI; and on a known-zero panel (`R` independent of both),
where every coefficient's CI must contain 0 and the placebo mean must sit within ±0.01. The assumption most likely to
break: that `HP` built from two on-the-run benchmark yields is a usable proxy for the actual hedged pick-up, which
depends on the cross-currency basis and the forward tenor the investor rolls — neither is in this data.

## 4. Hypotheses, expectation first

- **Expectation.** `b1 ≈ 0` (five banked nulls say so). `b2 ≈ 0` (the mechanism says hedged flow is FX-neutral, and
  `bull-steepener-fx` found nothing). If anything shows it is `b3`, and most likely at h = 40 rather than h = 20, since
  the reallocation channel is 1–4 weeks and the pension channel 2–6 months.
- **H1, primary, directional.** `b3 > 0`: a more positive hedged pick-up weakens the spread's effect on the currency,
  because the flow goes hedged. **Pass requires all of:**
  1. `b3` point estimate positive and its bootstrap 95% CI entirely above 0;
  2. `|b3| ≥ 0.05` in `R_h` σ-units per unit z-interaction (the desk's standing effect bar);
  3. it beats the 95th percentile of the **sign-shuffle placebo** (sign of `ΔLS_z` permuted within market, 500 draws)
     and of the **state-shuffle placebo** (`HP_t` permuted across dates within market, 500 draws);
  4. same sign in both halves (first half to 2012-12-31, second 2013-01-01 → lockbox);
  5. the positive control recovered its planted coefficient and the known-zero case returned zero;
  6. `|b3| > MDE` from §5 / A1.
  Every one of these is an **enforced** gate (owner rule, 2026-12-13): each is printed with its pass or fail in
  RESULTS.md, and a failure of any one blocks `validated` whatever the headline says.
- **H2, secondary, a registered prediction of null.** `b2`'s CI contains 0. **If `b2`'s CI excludes 0, the mechanism as
  the course states it is wrong**, and the result is reported that way — as a direct slope→FX effect the hedging story
  does not explain — not as support for it. This is written down now so it cannot be read either way afterwards.
- **The mirror.** `b3` is a coefficient, so its opposite sign is the same test; the reported mirror is the placebo
  distribution, which must centre within ±0.01 of zero. A placebo mean outside that means the design is biased and no
  verdict is banked.

## 5. Power — what this design can and cannot find

**Stated plainly: this design is likely to be underpowered, and that is the most useful thing in this section.**

Rough a-priori count before A1 measures it. DE 1999→2026 is ~7,000 trading days, JP ~9,700, CA ~6,400, AU ~3,300:
~26,000 market-days. Outcomes at h = 20 overlap, so the independent unit is a block of ≥ 20 days: ~1,300 blocks across
four markets, and the four are strongly correlated through the dollar factor, so the effective count is nearer
~350–450. At h = 40 it roughly halves. For a σ-unit coefficient that puts the SE around **0.05 at h = 20 and 0.07 at
h = 40**, so the MDE at 80% power (2.8 SE) is about **0.14 and 0.20** — against an effect bar of 0.05.

**So a true interaction of the bar size cannot be detected by this sample, and the honest verdict for a miss is
`UNDERPOWERED`, never `NULL`.** Only an effect three to four times the bar would be found. A1 replaces these estimates
with measured control-sample SDs from 500 random-sign draws on the same active days, before any real outcome is scored,
and records the MDE per cell. The MDE is consulted whether or not a gate fails (owner rule, 2026-12-13).

What would make a future version powered, and is deliberately **not** attempted here: Bundesbank and JGB history before
the fetcher's current start, more markets (CH, SE, NO), and a monthly non-overlapping panel over a longer span.

## 6. Multiplicity — how many cells, and the corrected bar

**Four scored cells:** H1 at h = 20 and h = 40, H2 at h = 20 and h = 40. Holm over the four OOS bootstrap p-values at
alpha 0.05, so the smallest bar is 0.0125.

Everything else is descriptive and marked as such: per-market coefficients, GB, EUR/USD alone, the raw-bp robustness
arm, the trading arm, and any split by year or by regime. Per-market splits are reported at BH q = 0.10 and a surviving
slice is a candidate for its own prereg, never a result.

No threshold, weight or window in §3 is fitted on the outcome, so the whole sample is the test and the halves are a
stability gate rather than a train/test split. There is nothing to overfit and correspondingly no second sample held in
reserve — which is itself a limit, recorded in §7.

## 7. What this does NOT test

- **The hedged share of flow**, which is the actual mechanism. `HP` is a proxy built from two benchmark yields; the
  real pick-up depends on the cross-currency basis, the forward tenor rolled and each investor's hedge ratio. None of
  that is in this data. A CIP/basis version is a separate study.
- **Intraday or next-day effects.** Closed and null (`spread-leads-fx-hours`).
- **The spread's main effect.** Already banked null five times; `b1` is reported for completeness only.
- **Whether any of this is tradeable.** The trading arm is descriptive, on noon-NY fixings with a flat cost, not
  bid/ask fills.
- **CHF, SEK, NOK, NZD** — no long 2y history in the fetcher.
- **A held-out sample.** Nothing is fitted, so none is reserved; a confirmation would have to come from markets or
  decades this run did not touch.

## 8. What each verdict changes

- **H1 VALIDATED:** the macro engine gains its first conditional FX rule — the spread speaks only in the bottom tercile
  of hedged pick-up — at a 20 or 40-day horizon, entered in `plans/MACRO_HORIZON_CONTRACT.md` §3 and shadow-only with a
  forward record, per step 7 of the protocol. It stays "validated in sample" until that record is scored.
- **H1 UNDERPOWERED** (the expected outcome): the hedging interaction is not detectable at this sample size. The
  contract records the MDE so nobody re-runs the same design, and the follow-up is the longer-history monthly panel
  named in §5, not another pass at this one.
- **H1 NULL** (only if the CI excludes the bar): the course's own explanation for why its rule fails does not itself
  show up in FX. The spread family closes, including its conditional form, and the engine states the spread as a reading
  with no lean at any horizon.
- **H2's CI excluding 0:** a direct slope→FX effect exists that the hedging story does not predict. The mechanism is
  recorded as wrong as stated, `bull-steepener-fx` is re-read against it, and the finding gets its own prereg before any
  page says it.

## Amendments

### A1: 2026-12-17, PRE-RESULTS (the power table, and a units fix)

Run by `scripts/spread-slope-fx/power.py`, seed 20261217, 500 draws, output
`analysis/output/spread-slope-fx/a1_power.json`. **No outcome has been scored.** The script never fits the
regression on unpermuted signs, so no real `b1`, `b2` or `b3` exists anywhere; every number below comes from the
null sampling distribution or is a control-sample count.

**A1.1 — a units fix to §3, made before any outcome was computed.** §3 defined `z = input / sd of the previous 250
rows`. For a *change* variable whose mean is near zero (`ΔLS`, `MOM`) that is a z-score. For a persistent *level*
like `HP` it is not: the first run measured **sd(HP_z) = 4.97 with a mean near 5**. Two consequences, both bad.
`b1` would have been the spread's effect at `HP_z = 0`, a state that never occurs, so the interaction would have
absorbed the main effect; and the §4 bar of 0.05 would not have been in per-standard-deviation units, so a "0.05"
coefficient would have meant 0.25σ per one-SD pair. **Fixed: every regressor is now `(x − trailing mean) / trailing
sd` over the same strictly-previous 250 rows.** Measured after the fix: sd(ΔLS_z) 1.08, sd(HP_z) 1.49 (a trailing z
of a trending level ranges wider than unit variance, as expected). §4's bar now reads as intended: **σ of `R_h` per
one-SD move in each regressor.**

**A1.2 — the null is unbiased.** Across all six cells the null means are within **±0.003** of zero (`b1` −0.0030 to
+0.0022, `b2` −0.0014 to +0.0028, `b3` −0.0005 to +0.0006), inside §4's ±0.01 mirror bar.

**A1.3 — block length does not drive the SE.** At h = 20 the registered block of 21 days only just exceeds the
20-day outcome overlap, so the clustered SE of `b3` was recomputed on the primary pool at blocks of 20, 21, 40, 60,
100 and 252 days: **0.0040 to 0.0054**, with no trend. At h = 40, blocks of 21 to 252 days give 0.0036 to 0.0051.
The registered block stands.

**A1.4 — two SE estimates, the larger used.** A block sign-flip null (signs shared across markets on a date, so both
serial and cross-market correlation are preserved) and a block-clustered sandwich SE computed on permuted data
(whose null residuals bound the real ones, so it is conservative). The two agree to within 10% in every cell. The
MDE uses the larger.

**A1.5 — the power table.** MDE = 2.8 × SE (80% power, alpha 0.05, two-sided), in σ of `R_h` per one-SD regressor
move. The bar is 0.05.

| Cell | Rows | Dates | Blocks | Span | sd(R) | MDE `b3` (H1) | MDE `b2` (H2) | MDE `b1` |
|---|---|---|---|---|---|---|---|---|
| **primary-h20** (DE, JP, CA, AU) | 25,291 | 9,765 | 465 | 1986-11-04 → 2026-07-24 | 1.153 | **0.036 — POWERED** | 0.065 | 0.064 |
| **primary-h40** | 25,211 | 9,745 | 244 | 1986-11-04 → 2026-06-25 | 1.189 | **0.041 — POWERED** | 0.097 | 0.076 |
| eurusd-h20 (DE alone) | 6,685 | 6,685 | 319 | 1999-04-30 → 2026-07-24 | 1.105 | 0.061 — under | 0.090 | 0.100 |
| eurusd-h40 | 6,665 | 6,665 | 167 | 1999-04-30 → 2026-06-25 | 1.150 | 0.063 — under | 0.122 | 0.118 |
| gb-h20 (descriptive) | 6,913 | 6,913 | 330 | 1998-04-30 → 2026-07-24 | 1.147 | 0.083 — under | 0.092 | 0.119 |
| gb-h40 (descriptive) | 6,893 | 6,893 | 173 | 1998-04-30 → 2026-06-25 | 1.125 | 0.078 — under | 0.123 | 0.121 |

Rows per market in the pool at h = 20: JP 9,388 · DE 6,685 · CA 6,177 · AU 3,041. The pool starts **1986-11-04**,
earlier than §3's market list implies, because the JP leg runs from 1986; §3's per-market start dates are unchanged
and correct, the pooled span is simply the union.

**A1.6 — what this changes in the registered design.**

1. **§5 was wrong, and in our favour.** It estimated MDE ≈ 0.14 at h = 20 and ≈ 0.20 at h = 40 and said the study
   was "likely to be underpowered". That reasoning treated `b3` as a per-trade mean in σ units, where the effective
   count is one observation per block; `b3` is a regression slope, which is also identified by regressor variation
   *within* a block, so the information is several times larger. **The primary cells are POWERED at the 0.05 bar**,
   with a margin of about 1.4× at h = 20 and 1.2× at h = 40. The thin margin at h = 40 is stated now, not after.
2. **H2 cannot be tested at the bar.** Its MDE is 0.065 (h20) and 0.097 (h40), both above 0.05. So a `b2` whose CI
   contains zero is `UNDERPOWERED`, **not** a confirmation of the hedging mechanism, and §4's wording — "if `b2`'s
   CI excludes 0 the mechanism is wrong" — stands only in that one direction. The reverse inference is not
   available from this sample, and §8's H2 line is read accordingly.
3. **`b1` likewise.** MDE 0.064–0.076, so this design cannot rule out a bar-sized main effect either. `b1` stays
   reported for completeness, and its five existing banked nulls remain the evidence on it, not this run.
4. **The single-market cells are underpowered and stay descriptive**, as §6 already required. EUR/USD alone — the
   lesson's own pair — cannot reach the bar, which is worth saying plainly: the lesson's claim is not testable at
   the bar on the lesson's own pair, only on the pool.
5. Holm over the four scored cells is unchanged.

