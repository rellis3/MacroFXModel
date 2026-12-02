# OI bots forward audit, 2026-12-02

**Exploratory, not pre-registered.** Every number here is in R (1R = the stop distance at entry). Account money is left
out on purpose: the repo is public.

**Why:** the owner shared a colleague's automated OI trade on NAS100. It broke up through a strong OI level, targeted
VWAP and closed at +2R. We don't have that bot's trade log. Our own three OI bots trade the same idea, and OI Gamma's
"break" mode has the same shape: buy once price is through the wall, with the stop on the other side. Their live demo
records are the nearest real trade log we have.

**Data:** `GET /api/trade-history` (read-only). These are the closed-trade rows the executors push from MT5, with the
stop at entry. 1,083 rows, minus 102 duplicates, gives 981 trades. Of those:

- 35 OI-Vol rows dated 2026-11-23/24 have paper-style ticket ids. They are excluded from the summary, which leaves
  **946 live trades with R**.
- For every row, R recomputed from fill, exit and entry stop matches the logged R exactly (max difference 0.000).
- No trade had its stop on the wrong side of its fill.

Script: `scripts/oi-bots-forward-audit/audit.py`, seed 20261202.

## 1. Mechanics checks

| Check | Finding |
|---|---|
| Duplicates | 102 duplicate rows (same ticket on two days). Removed. |
| Paper rows in the live history | 35 OI-Vol rows (2026-11-23/24, lower-case symbols, no stop). The paper executor wrote into the live history key. **Fix needed:** the paper run must not write to `oi_vol_bot_status` trade history. |
| R arithmetic | Logged R equals recomputed R on all 946 rows. |
| Entry fill vs level (fade/react) | Median 0.04-0.18R worse than the level. OI-Conf is consistently 0.18R worse, so its fills sit past the level by design. Outliers: one OI-Vol trade filled 9.8R away (a paper row). |
| Manual closes | OI Gamma 20, OI-Vol 5. They averaged +0.87R and +0.77R: the owner's interventions helped. |
| Size per 1R | OI Gamma varies 27× between the 10th and 90th percentile, so the account result is set by sizing more than by the rule. Judge the rules in R. |
| Executors | Not reporting on 2026-12-02. Last trades: OI Gamma 2026-11-27, OI-Vol 2026-11-24. OI-Conf traded only 2026-10-19 to 10-31. |

## 2. Results in R

Breakeven win % = 1 / (1 + the median target in R), from each trade's own stop and target.

| Bot / mode | Trades | Win % | Breakeven win % | Avg R | 95% CI |
|---|---|---|---|---|---|
| **OI Gamma** | 450 | 29.3 | 29.4 | −0.07 | [−0.22, +0.11] |
| · break | 26 | 34.6 | 30.0 | −0.27 | [−0.66, +0.17] |
| · fade | 97 | 37.1 | 37.7 | +0.14 | [−0.22, +0.55] |
| · max pain | 110 | 38.2 | 50.2 | −0.03 | [−0.28, +0.26] |
| · react | 62 | 24.2 | 28.2 | −0.31 | [−0.64, +0.06] |
| **OI-Vol** | 380 | 33.7 | 39.1 | −0.07 | [−0.22, +0.09] |
| · break | 52 | 46.6 | 46.8 | +0.01 | [−0.29, +0.30] |
| · fade | 121 | 33.3 | 42.4 | −0.19 | [−0.40, +0.03] |
| · react | 207 | 30.7 | 34.1 | −0.02 | [−0.25, +0.24] |
| **OI-Conf** (fade only) | 116 | 55.2 | 60.9 | −0.10 | [−0.25, +0.05] |
| **All live** | 946 | | | **−0.076** | **[−0.18, +0.03]**; date-clustered over 53 days [−0.20, +0.04] |

Without the manual closes: −0.10R [−0.20, +0.00] on 921 trades. Total −71.6R.

**In plain words:** each bot wins about as often as its stop and target need just to break even, and sometimes less.
That is what a level with no pull would produce. No mode or bot is clear of zero.

## 3. Splits (exploratory, many cuts, nothing here is a finding)

- **Session (London hour of entry):**
  - Asia 00-07 −0.29R [−0.46, −0.12] on 193 trades, driven by OI Gamma (−0.28) and OI-Vol (−0.37). Overnight entries lose.
  - London −0.09R, US morning +0.00R, US afternoon +0.01R.
- **Break mode by session** (the colleague's trade was a US-afternoon break):
  - US afternoon 18 trades, 55.6% wins, +0.10R [−0.41, +0.62];
  - US morning 45 trades, −0.07R.
  - Too few to say anything.
- **By instrument:**
  - OI Gamma on RUT (US2000) −0.56R [−0.74, −0.36] on 76 trades is clearly negative.
  - OI Gamma on Dow +1.09R comes from 21 trades, with most of it in the top 3.
  - Everything else is inside zero.
- **By month:** OI Gamma −0.24R (Sep) → −0.05 (Oct) → −0.01 (Nov). It improved after the September stop fixes, but it never went positive.

## 4. What this says about the colleague's trade

Our break-mode trades (78 across two bots) average about −0.1R, with a win rate at breakeven. One +2R break on a trend
afternoon fits a zero-edge rule. To tell whether the OI level adds anything, the next step is the placebo test below:
the same bot rules on levels moved 0.25-0.5σ, on the same days.

## 5. Next (registered separately)

`oi-bots-level-placebo`: replay the OI Gamma zone rules (fade / break / react) on the archived OI chains, with the real
levels and with levels shifted ±0.25/0.5σ. Same stops, targets and session filter. The question is whether the real
levels beat the shifted ones in R. Run brief first; it runs on the owner's go.
