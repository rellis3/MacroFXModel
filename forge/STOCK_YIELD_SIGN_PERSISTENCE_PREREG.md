# stock-yield-sign-persistence: does the sign of the 20-day stock/2y-yield correlation carry into the next 20 days, and does it tell you which way stocks go on a CPI or Fed day?

**Pre-registered 2026-12-14, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `stock-yield-sign-persistence` (H1 persistence, H2 event-day direction) |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `stock-yield-sign-persistence` |
| Data | FRED keyless latest vintage: DGS2 (US 2y, % ), NASDAQCOM (from 2000-01-03), SP500 (FRED holds ~10 years: 2016-12 →). Window → last common date (about 2026-12-11). All data used, no holdout (owner rule: analysis shows all data). Events: `data/calendar/ff_calendar_2007_2025.csv`, USD rows `CPI m/m` and `Federal Funds Rate`, date = the date part of the local timestamp, deduplicated, 2007-01 → 2025-12 |
| Seed | `20261214` |
| Uncertainty | H1: moving-block bootstrap over consecutive block pairs, block length 6 pairs, B = 2000; shuffled-order null, 2000 draws. H2: day-level bootstrap B = 2000 (events are ≥ 2 weeks apart) |
| Scripts / outputs | `scripts/stock-yield-sign-persistence/` → `analysis/output/stock-yield-sign-persistence/` |
| Harness | own script (two daily series and an event list; the harness is built for intraday features) |

Source: Marilee Cordova clip 2026-12-13 (`education/intake/informational/marilee-cordova/2026-12-13-rates-up-stocks-up-growth-not-inflation.md`).
Disclosed before the run: while checking that clip I computed the *current* 20-day and 126-day correlations (SPX +0.52 /
+0.12, Nasdaq +0.54 / +0.14, and the 20-day had been about −0.4 seven weeks earlier). No persistence or event-day number has been computed.

## 1. Claim
MC: the sign of the stocks/2y link tells you what the market is reacting to (positive = growth, negative = inflation).
For that to be useful, the sign has to last. Testable form: the sign of the 20-day correlation in one block predicts the
sign in the next, non-overlapping 20-day block, beyond the base rate; and on a CPI or Fed day the sign going in tells you
which way stocks move given the day's 2y move.

## 2. Why this is not already settled
- `stock-bond-flip` CONTEXT: negative 20-day episodes since 2008 last a median 5 sessions (p75 17). That counts runs of a
  *rolling* window, which overlap day to day; it does not ask whether one block predicts the next, and it scores no events.
- `rates-follow-through-regimes` CONTEXT and `credit-leads-equities` NULL are about direction after a spread/credit move,
  not about the stability of the coupling itself. Nothing on file tests the coupling's persistence or event-day use.

## 3. Definitions
- r_t = log(close_t / close_{t-1}) of the index; dy_t = DGS2_t − DGS2_{t-1} (pp). Days where either is missing are dropped
  (inner join on dates, then differences on the joined series, so a gap never spans a holiday in one series only).
- Blocks: consecutive non-overlapping 20-day blocks from the first joined day. c_k = Pearson(r, dy) in block k; s_k = sign(c_k).
- Event day e: the 20-day correlation over days e−20 … e−1 (known before the event), sign s_e. Prediction: sign(r_e) = s_e · sign(dy_e).
  Days with dy_e = 0 are dropped.

## 4. Hypotheses
**H1 persistence (primary; Nasdaq primary, SPX replicate).**
P_same = share of pairs (k, k+1) with s_{k+1} = s_k. Base = p² + (1−p)², p = share of blocks with s > 0.
Excess = P_same − Base. Also reported: autocorrelation of c_k across blocks, and P(c_{k+1} > 0 | c_k ≥ +0.5) (her case).
- **THE GATE**: Nasdaq excess ≥ +0.10 with the 95% block-bootstrap CI above 0, and the real excess above the 95th percentile of the shuffled-order null.
- **THE MIRROR**: SPX excess has the same sign and its CI lower bound > −0.05 (shorter sample, so not required to clear 0).

**H2 event-day direction (secondary).** Pooled CPI + Fed days, Nasdaq (SPX replicate on 2016+).
Hit rate of the prediction vs 50%. Comparison rule: the same prediction with the sign of the 252-day correlation instead
(the slow regime), to see whether the 20-day sign adds anything.
- **GATE**: hit rate 95% CI above 50% **and** hit rate − slow-rule hit rate > 0 with CI above 0.
- Verdicts. H1: VALIDATED if the gate and mirror pass, NULL if the CI of excess includes 0 with n ≥ 150 pairs,
  UNDERPOWERED if n < 150. H2: VALIDATED / NULL as above, UNDERPOWERED if fewer than 150 event days.

## 5. Power
Nasdaq 2000 → 2026 ≈ 6,700 days → ≈ 335 blocks → ≈ 334 pairs. SE of a share near 0.5 ≈ 0.027 (iid), roughly 0.04–0.05
after blocking, so an excess of 0.10 is about 2 SE: detectable. SPX ≈ 125 pairs: replicate only. Events: ≈ 225 CPI + ≈ 150 Fed
≈ 375 days, SE of a hit rate ≈ 0.026; a 56% hit rate is detectable, 53% is not.

## 6. Multiplicity
Two scored questions (H1, H2), each on one primary series. The SPX runs, the ≥ +0.5 conditional, and CPI-only / Fed-only
splits are descriptive and cannot carry a verdict.

## 7. What this does NOT test
Whether either sign predicts the *direction* of stocks over the next days or weeks (no claim made); credit spreads (her
second point, whose lead version is NULL on file); intraday timing on event days (close-to-close only).

## 8. What each verdict changes
- H1 VALIDATED: build the "growth-led / inflation-led" line on the terminal (BUILD_IDEAS 2026-12-13) with the measured
  carry-over rate, labelled CONTEXT.
- H1 NULL: don't build the label; bank that a 20-day stock/yield sign does not carry into the next month.
- H2 VALIDATED: the day card may say, on CPI/Fed days, which way stocks have tended to take the 2y move given the coupling
  going in (context, at its hit rate). H2 NULL: say nothing.

## Amendments
- 2026-12-14, POST-HOC (results seen): the §4 verdict rule did not name the case "excess CI above 0 but below the +0.10 bar".
  Nasdaq H1 landed there (+0.063 [+0.005, +0.115]). Mapped by the protocol's table ("statistical but not economic") to
  CONTEXT; the gate is reported as failed. Demotes from what a reader might take as a pass; promotes nothing.
- 2026-12-14, POST-HOC (results seen): added a non-event-day control for H2 (same rule on every non-CPI/Fed day 2007-2025).
  It describes only and changes no verdict: 58.6% (20-day) vs 59.7% (252-day) on ordinary Nasdaq days.
