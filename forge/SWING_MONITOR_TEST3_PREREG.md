# swing-monitor-test3 — on the same London-midnight entries, does deciding every day (exit on invalidation, or hold while the daily bias holds) beat holding to a fixed horizon?

**Pre-registered 2026-12-06, before any outcome was computed for these entries with these exits.** Test 3 of the owner's
7-engine swing brief (`plans/SWING_ENGINE_BRIEF.md`, source `plans/SWING_ENGINE_BRIEF_SOURCE.txt` §12 and §16 "Test 3").
Owner, 2026-12-06: "meant to be an intraday swing system which can hold for multiple days, but more reactive than a 5 or
20 day hold. I want the bias to be calculated daily and decisions made" (slow macro data for the slower shifts, daily
data that moves faster drives the bias).

| | |
|---|---|
| ID / ledger id | `swing-monitor-test3` (cells `swing-monitor-test3-<entry>-h<h>`) |
| Branch | `ccr-3fcd63ad-cc43v9` |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-monitor-test3` |
| Data | FX: Yahoo daily FX, open = London-midnight price, 15 pairs as `scripts/midnight-daily-bias-backfill/fetch.mjs`, 2004 →. 2y yields USD/EUR/GBP/JPY/CAD/AUD from the issuers (FRED DGS2, ECB, BoE GLC, MoF, BoC, RBA), `scripts/swing-monitor-test3/build_y2.py`. Futures: Yahoo continuous front month ES NQ YM RTY NIY GC SI CL HG, daily open = 23:00 London evening open (as `cross-asset-swing-test`). Drivers: Yahoo ^VIX, DX-Y.NYB; FRED T10YIE, WALCL, WTREGEN, RRPONTSYD (latest vintage) with the lags of `cross-asset-swing-test`. Window: entries 2005-01-01 → exits by 2026-08-21 (lockbox) |
| Periods | **Fit (recent): 2020-01-01 → 2026-08-21. Confirm (older, untouched for this question): 2005-01-01 → 2019-12-31, includes 2008.** A trade belongs to the period of its entry date; trades whose exit would pass the period end are dropped (in every variant alike) |
| Seed | `20261206` |
| Uncertainty | Paired moving-block bootstrap over entry dates (20-session calendar blocks, all trades entered in a block move together; variant and HOLD read the same resample), B = 2000 |
| Scripts / outputs | `scripts/swing-monitor-test3/` → `analysis/output/swing-monitor-test3/` |
| Harness | own script (position-by-position simulation; the study harnesses score one position per day, not a trade path) |

## 1. The claim

Test 3 asks whether monitoring improves the trading result, not whether the bias calls direction (Test 1). Each entry
rule below opens a trade at a London midnight. Every variant takes **the same trades**; only the exit differs. Does any
daily-decided exit earn more per day at risk, after costs, than holding the trade to its horizon?

## 2. Why this isn't already settled

- `exit-on-fixed-entries` (BANKED NULL): six intraday exits on the signal bot's day trades, closed at 21:00. Same-day
  exits, no multi-day hold, no bias recompute. Different question.
- `midnight-daily-bias-backfill` (exploratory): hold-until-flip on one slow input, about 0; no hold-to-horizon
  comparison on identical entries.
- `bias-engine-backtest`: fixed 5/20-day holds only. `hold-day-one-confirm`: day 1 to 5 hold vs close, one desk entry.
- Test 2 blends failed (`swing-blend-test2`, `cross-asset-swing-test`), so the brief's "Test 2 entries" don't exist.
  The entries here are the pieces that have shown something (one VALIDATED, three CONTEXT) plus the two best index
  reads, all frozen from banked work. Nothing here re-cuts a banked null: the exit rule is the variable.

Method lessons applied (`education/RESEARCH_METHOD_LESSONS.md` / data-rules): identical entries across exits; costs on
every round trip; exits decided only at a midnight with data known then (no in-bar look); fit and confirm periods
separate, confirm older; every variant listed here before it runs.

## 3. Definitions, fixed in advance

### Entry rules (frozen; z = value / trailing 250-row sd of the instrument's series, >= 60 rows, current row excluded)

| Entry id | Class / instruments | Signal z at midnight t | Side | Threshold |
|---|---|---|---|---|
| `fx-f5` | FX, 15 pairs | F5 = 5-obs change in the 2y gap (base − quote), last yield obs dated before t | with (sign z) | abs z >= 1.5 (VALIDATED rule `macro-input-horizon-map-confirm`) |
| `metal-dxy20` | GC, SI | 20-day change in log DXY, lag 1 day | against | abs z >= 1.0 |
| `comm-be5` | CL, HG | 5-day change in 10y breakevens (T10YIE), lag 2 days | with | abs z >= 1.0 |
| `comm-us2y63` | CL, HG | 63-obs change in US 2y, lag 2 days | against | abs z >= 1.0 |
| `idx-netliq20` | ES, NQ, YM, RTY, NIY | 20-obs change in Fed net liquidity (WALCL − TGA − RRP), lag 2 days | with | abs z >= 1.0 |
| `idx-mom21` | ES, NQ, YM, RTY, NIY | own 21-day log return | with | abs z >= 1.0 |

Non-FX inputs and lags are exactly those of `scripts/cross-asset-swing-test/run.py` (sides = the majority side picked
there; indices have no evidenced input, so those two entries ask whether exits can make a no-edge entry tradeable).
Threshold 1.0 for non-FX is fixed here (middle of that study's grid), not fitted, so entries are identical in fit and
confirm.

**Trade start (identical for every variant):** a trade opens at midnight t when the signal is armed (abs z >= threshold,
side s) and was not armed on the same side at t−1 (onset, or a side flip). sigma_e = sd of the 20 daily open-to-open
log moves ending at t (as every earlier swing study). Trades in the same instrument may overlap in time; each is scored
on its own path.

### Exit variants (decided only at a midnight t' > t, with data known at t'; the trade earns s·ln(o[t'']/o[t])/sigma_e)

| Variant | Exit at the first midnight t' where … | cap |
|---|---|---|
| `HOLD` | t' = t + h (the baseline) | h |
| `BIAS0` | the bias has flipped: s·z(t') < 0 | h |
| `BIAS05` | the bias is inside the exit band: s·z(t') < 0.5 (hysteresis: enter at 1.0/1.5, leave below 0.5) | h |
| `SHOCK15` | Clock B shock against: last day's move s·ln(o[t']/o[t'−1])/sigma_e <= −1.5, **or** the fast driver's 1-day z against <= −1.5 | h |
| `SHOCK20` | as SHOCK15 at −2.0 | h |
| `COMB05_15` | BIAS05 or SHOCK15 | h |
| `COMB0_20` | BIAS0 or SHOCK20 | h |
| `DAILY0` | no horizon: hold while the daily bias holds, exit when s·z(t') < 0 | 60 |
| `DAILY05` | no horizon: exit when s·z(t') < 0.5 | 60 |

Fast drivers (1-day change, z by trailing 250-row sd): `fx-f5` the 1-obs 2y-gap change; `metal-dxy20` DXY 1-day,
against the trade = s·(−dDXY) < 0; `comm-be5` T10YIE 1-day; `comm-us2y63` US 2y 1-day (rate up is against a long);
indices VIX 1-day (VIX up is against a long). Horizons: FX h ∈ {3, 5, 10}; others h ∈ {5, 10, 20}. A trade whose path
holds a non-positive price or a move above 8 sigma_20 is dropped from every variant.

**Cost:** 0.03 sigma_e per round trip on every trade (same as every earlier swing study), charged once per trade.

### Metrics

- **Primary: E = net edge per day at risk** = Σ(trade net P&L in sigma_e) / Σ(days held), over the period's trades.
  ΔE = E(variant) − E(HOLD-h). This is the "more reactive" question: a variant that exits early must keep the edge per
  day it holds the risk.
- Secondary (all reported): net per trade, mean days held, hit rate, annualised Sharpe of the daily class P&L (sum of
  open trades' daily P&L / number of instruments, flat days 0), max drawdown of that series, trades per year.

### Fit then confirm

For each entry and h, on the **fit period (2020-26)** pick the variant with the highest E among the 8 non-HOLD
variants. The **confirm test** is that one pick vs HOLD-h on 2005-19. 6 entries × 3 h = **18 confirm tests**.
Every variant's numbers on both periods are reported (descriptive).

## 4. Hypotheses and gates

- **H1 (monitoring beats holding), per cell, VALIDATED when all hold on 2005-19:** ΔE >= +0.01 sigma per day; paired
  CI low > 0; ΔE > 0 in both 2005-11 and 2012-19; ΔE > 0 on the fit period; Holm over the 18 one-sided p-values.
  CONTEXT: CI low > 0 and both halves > 0 but fails Holm or the bar. UNDERPOWERED: CI half-width ×1.43 (MDE) > 0.01
  and not VALIDATED/CONTEXT. NULL otherwise.
- **THE MIRROR (holding beats monitoring):** the same cell with CI high < 0 and both halves < 0 is reported as CONTEXT
  "hold is better" (the desk keeps a fixed hold for that entry).
- **Verdict for the question as a whole:** VALIDATED if any cell is; else CONTEXT if any cell is CONTEXT either way;
  else UNDERPOWERED if most cells are; else NULL.

## 5. Power

Expected trades on 2005-19: FX about 1,000-2,000 onsets; metals, oil/copper and indices a few hundred each. The paired
ΔE has far less noise than either E (same trades, same early days), so the SE of ΔE should be about 0.003-0.008 sigma
per day for FX and 0.01-0.02 for the futures classes. FX cells should be powered at the 0.01 bar; most futures cells
will be UNDERPOWERED by design. Stated now.

## 6. Multiplicity

8 variants per cell are compared only on the fit period; one pick per cell goes to confirm. Holm over 18 confirm
tests. Descriptive tables carry no verdict.

## 7. Not tested

- Intraday reviews (06:00, 08:00, 12:00, 14:30, 18:00, 21:00): needs M1 for every asset back to 2005; not in this
  container (the laptop M1 study is separate). This test decides once a day, at midnight.
- Entries from a blended Clock A (Test 2 failed); COT crowding state D (weekly, own study); DAX/FTSE (no history);
  structure exits from engine 4 (untested as an input).
- Intraday stop-loss fills (a shock exit is taken at the next midnight, not at the stop price: honest, no in-bar look).

## 8. What each verdict changes

- VALIDATED for an entry: that entry's lifecycle in `js/core/swingBias.js` uses the picked exit (shadow first).
- Mirror CONTEXT: that entry keeps a fixed hold; daily recompute is shown as information only.
- NULL/UNDERPOWERED: the daily recompute is shown but drives no exit; holding stays the default.

## Amendments

(none)
