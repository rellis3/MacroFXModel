# daily-driver-horizon-map — do daily cross-market drivers (credit, risk, oil, DXY, real yields, liquidity, funding) call FX direction from a London-midnight entry?

**Pre-registered 2026-12-06, before any outcome was computed with these drivers.** No FX outcome has been joined to any of
these series in this repo before this file was committed.

| | |
|---|---|
| ID / ledger id | `daily-driver-horizon-map` (cells `daily-driver-horizon-map-<driver>-d<w>-h<h>`) |
| Branch | `ccr-3797e99a-x2xnyh` |
| Register row | `plans/RESEARCH_REGISTER.md` → `daily-driver-horizon-map` |
| Data | FX: the same 15 pairs and London-midnight panel as `macro-input-horizon-map` (Yahoo daily open = 00:00 London snapshot; `rows.json` from `scripts/midnight-daily-bias-backfill/run.mjs`). Drivers: Yahoo daily closes of HYG, LQD, ^VIX, ^GSPC, CL=F, DX-Y.NYB (adjclose where given); FRED DFII10, T10YIE, WALCL, WTREGEN, RRPONTSYD, SOFR, DTB3. All from 2018 |
| Window (owner: recent years only, "market conditions change") | Training (IS) 2020-01-01 → 2022-12-31. Test (OOS) 2023-01-01 → 2026-08-21, scored once. Nothing after the lockbox (2026-08-21). 2018-19 is warm-up for the standardising only |
| Seed | `20261206` |
| Uncertainty | Date-clustered moving-block bootstrap on the per-day portfolio, block = max(20, h), B = 2000 |
| Scripts / outputs | `scripts/daily-driver-horizon-map/` → `analysis/output/daily-driver-horizon-map/` |

## 1. The claim

The owner: slow macro sets the monthly/weekly bias, but something daily must say when to get in. Candidate daily
drivers are the ones that move every day: credit, equity risk, VIX, oil, DXY, real yields, breakevens, Fed net
liquidity and dollar funding. The question: does yesterday's move in any of them call the next 1, 3 or 5 days of FX
direction from a midnight entry, beyond random sides and price momentum?

## 2. Why it is not already settled

- `macro-input-horizon-map` and its confirm tested only 2y yield gaps, carry and surprises. F5-h3 (5-day 2y gap shock)
  is VALIDATED on 2005-15 but only CONTEXT on 2023-26. None of the drivers here were tested.
- Repo intraday tests (risk-on/off, VIX) were about ranges, not midnight direction.
- Literature: equity/credit returns lead commodity-currency returns by a day at most in some samples (lead-lag papers
  on AUD/JPY vs equities); oil leads CAD weakly; most of it is priced the same day. Expectation is near 0.

## 3. Definitions, fixed in advance

- **Day D, outcome:** as in `macro-input-horizon-map`: R_h = ln(o[D+h]/o[D]) / (sigma_D * sqrt(h)), h in {1, 3, 5}.
- **What is known at 00:00 London on D (no lookahead):**
  - Yahoo market series (HYG, LQD, VIX, SPX, oil, DXY): the last bar dated <= D-1 (its US close is before 23:00 London).
  - FRED daily series (DFII10, T10YIE, RRPONTSYD, SOFR, DTB3): the last value dated <= D-2 (published the next US day).
  - Weekly H.4.1 (WALCL, WTREGEN, as of Wednesday): usable from the Friday after that Wednesday (released Thursday 16:30 ET).
- **Drivers** (each signed so that a positive move = "risk-off" or "USD-positive" as labelled):
  | Driver | Series value x | Exposure vector e (per currency) |
  |---|---|---|
  | HY | −ln HYG (credit widening) | risk-off: JPY +1, USD +0.5, EUR 0, GBP −0.5, CAD −0.5, AUD −1 |
  | IG | −ln LQD | risk-off |
  | VIX | VIX level | risk-off |
  | SPX | −ln ^GSPC | risk-off |
  | OIL | ln CL=F | oil: CAD +1, AUD 0, JPY −0.5, others 0 |
  | DXY | ln DXY | USD +1, others 0 |
  | REAL | DFII10 | USD +1 |
  | BE | T10YIE | USD +1 |
  | NETLIQ | WALCL − WTREGEN − 1000·RRPONTSYD (USD bn·1000) | USD −1 |
  | FUND | SOFR − DTB3 | USD +1 |
- **Transform w in {1, 5}:** the change in x over the last 1 or 5 observations of that series known at D.
- **Pair signal:** s = Δ_w x × (e_base − e_quote). Pairs with e_base = e_quote have no signal for that driver.
- **Standardising:** z = s / sd of the pair's s over the previous 250 rows (>= 60), current row excluded.
- **Rule:** trade k·sign(z) when |z| >= q. k in {+1 (continuation), −1 (reversal)} and q in {0, 1.0, 1.5} are both picked
  on IS by the highest IS net per-trade edge (IS cell must have >= 100 active days), then frozen and applied once to OOS.
- **Portfolio, cost, benchmarks:** identical to `macro-input-horizon-map` (per-day mean over active calls; 0.03 sigma
  round trip = 0.03/sqrt(h) in R_h units; momentum = sign of the prior 20-day move; random-sign placebo, 500 draws).

## 4. Hypotheses, expectation first

- **Expectation:** most cells about 0. If anything shows: HY/SPX/VIX continuation on AUD and JPY pairs at h = 1, and
  DXY or REAL on USD pairs at h = 1-3.
- **THE GATE** (all on OOS): (1) net >= +0.05; (2) bootstrap 95% CI low > 0; (3) gross > placebo 95th pct; (4) net >
  momentum net at the same h; (5) IS net > 0 with the same k, q. Plus Holm (below).
- **THE MIRROR:** the placebo mean must sit near 0 (|mean| <= 0.01); the opposite k is reported for each cell.

## 5. Power

OOS is about 945 days. At h = 1 with all 15 pairs active the per-day SE is about 0.010 (from `macro-input-horizon-map`).
USD-only drivers use 5 pairs and their calls are correlated, so the SE is about 2x: about 0.02 (MDE ~0.056). At q >= 1
(about 30% of days) the SE is about 1.8x more. So: risk drivers at q = 0, h = 1 are powered; USD-only drivers and
thresholded cells at h >= 3 are mostly UNDERPOWERED by design. A cell that fails with MDE > 0.05 is `UNDERPOWERED`, not
`NULL`.

## 6. Multiplicity

60 scored cells: 10 drivers × 2 transforms × 3 horizons, each with its IS-chosen k and q. Holm alpha 0.05 over the 60 OOS
one-sided bootstrap p-values. Per-pair and per-year splits are descriptive only.

## 7. What this does NOT test

- Intraday timing (these drivers at 07:00 or 13:00): needs the laptop's M1 and is a follow-up.
- Combinations of drivers, and gating the slow bias with them: only from passing cells, own prereg.
- 2005-2019: the owner asked for recent years. A passing cell gets a longer-history confirm as its own prereg.
- Credit OAS: FRED's ICE OAS only goes back to 2023-12 here, so HYG/LQD prices stand in for credit spreads.
- CHF, NZD.

## 8. What each verdict changes

- **VALIDATED:** that driver becomes a daily entry trigger in the swing-bias engine, shadow only (|t| >= 3 for live).
- **All NULL/UNDERPOWERED:** daily cross-market moves don't time a midnight entry; the daily layer stays price/vol and
  the F5 yield shock.
- **CONTEXT:** noted on the reference page, nothing changes.

## Amendments

(none)

## RESULTS — run 2026-12-06

See `analysis/output/daily-driver-horizon-map/RESULTS.md`.
- 0 of 60 cells pass Holm: 59 UNDERPOWERED, 1 CONTEXT.
- CONTEXT: VIX 5-day rise (|z| >= 1), risk-off side, 5-day hold: OOS +0.129 [+0.019, +0.252], p 0.005, all 5 gates, every
  year positive; fails Holm.
- Risk drivers at 1 day had IS +0.11 to +0.18 (2020-22) and about 0 OOS.
