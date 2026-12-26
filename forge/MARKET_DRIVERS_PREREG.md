# market-drivers: does a market's own driver explain more of its daily moves than the generic three, on sessions the fit has not seen?

**Pre-registered 2026-12-26, before any real candidate was scored against a market.** Only fake candidates were scored, for section 5.

| | |
|---|---|
| ID / ledger ids | `market-drivers-<market>`: usdcad, audusd, nzdusd, gold, nq, usdjpy, usdchf |
| Branch | `main` (laptop); this prereg is pushed to `research/market-drivers` first, so its date is on GitHub without a deploy |
| Register row | `plans/RESEARCH_REGISTER.md` → `market-drivers` |
| Data | Closes at 17:00 New York and the generic drivers exactly as `snr-state` (`scripts/snr-state/lib.py`). Candidates: WTI and copper (OANDA minutes, 2016-10 on), US 10-year real yield (FRED DFII10, 2003 on), VIX close (2000 on). Ends 2026-10-07; USD/CHF ends 2025-07-31 with its yields |
| Seed | `20261226` |
| Uncertainty | block bootstrap over 21-session windows, blocks of 6 windows (about half a year), B = 2000; the larger of its SE and the fakes' SD is used |
| Scripts / outputs | `scripts/market-drivers/` → `analysis/output/market-drivers/` |
| Harness | own scripts: a same-day explanation question, which `runStudy.mjs` does not handle |

## 1. The claim

C.OG's course gives markets their own characters: CAD follows oil; AUD and NZD follow China and commodity demand; JPY and CHF are havens; gold runs against real yields; growth stocks are sensitive to the discount rate.
The `state-horizon` engine uses the same three drivers everywhere (2-year yield or yield gap, dollar, risk mood) and calls what they miss "noise". If a market's own driver is missing, some of that noise is mislabelled.
Owner, 2026-12-26, asked for this plan, with the left-over move built on whichever drivers pass.

## 2. Why it is not already settled

- `relationship-map` (underpowered): same-day correlations, one driver at a time, full sample (Brent and USD/CAD -0.22, copper and AUD/USD +0.28, real yields and gold -0.24, VIX and USD/JPY -0.11). Nothing on whether they add to the generic three. These numbers were known when this was written.
- `which-gold` (context): gold on real yields and the dollar, share of significant windows, not explanation on unseen sessions. `which-gold-oil` is registered and not run; it asks a different question and is untouched.
- `snr-state-drivers` (validated in sample): the generic three only.
- Not tested: whether an own driver improves the explanation out of sample.

## 3. Definitions, fixed in advance

- **Generic set**: the engine's three drivers for that market. **New set**: the same three plus the candidate.
- **Fit and score**: fit both sets on 63 sessions, hold the coefficients, score the next 21 sessions using the drivers' actual moves on those days. Step 21, no overlap between scored windows. This is explanation, not forecasting.
- **Gain** = (squared error of the generic set - squared error of the new set) / total squared movement, each window in units of its own fit-window variance. +0.02 = two more points of movement explained on unseen sessions. A useless driver scores below zero.
- **Added, not swapped.** A first draft replaced the yield (gold, NQ) or risk mood (JPY, CHF). On fakes, a planted true driver was then missed in three of those four, so it was changed before registering.

| Market | Candidate | Held-out markets for the same idea |
|---|---|---|
| USD/CAD | WTI oil | AUDCAD CADCHF CADJPY EURCAD GBPCAD NZDCAD |
| AUD/USD | copper (stand-in for iron ore and China: no such series here) | AUDCAD AUDCHF AUDJPY EURAUD GBPAUD |
| NZD/USD | copper (same stand-in) | EURNZD GBPNZD NZDCAD NZDJPY |
| Gold | US 10-year real yield | SILVER |
| NQ | US 10-year real yield | SPX500 US30 US2000 |
| USD/JPY | VIX | AUDJPY CADJPY EURJPY GBPJPY NZDJPY |
| USD/CHF | VIX | AUDCHF CADCHF EURCHF GBPCHF |

## 4. Hypotheses and gate

Seven cells. Expectation: a gain above zero in each, from the course's mechanism; size not known.

**THE GATE**, all printed: (1) Holm p < 0.05 over 7, two-sided; (2) gain ≥ +0.02; (3) above at least 95% of 200 fakes; (4) above zero in both halves of the market's own sample; (5) above zero pooled over the held-out markets.
All five = `VALIDATED` (in sample). Fail with the 95% interval wholly below +0.02 and MDE ≤ 0.02 = `NULL`. Otherwise `UNDERPOWERED`.
**THE MIRROR**: the fake keeps the candidate's overlap with the generic three and moves everything of its own to other days. A gain that a fake also shows is not the driver.
**Positive control**: a planted driver worth 5 points must be recovered by the same code.

## 5. Power (fakes only, `analysis/output/market-drivers/power.json`)

MDE = 3.53 × SE (80% power at the Holm 7 level). Bar 0.020.

| Market | Windows | A useless driver scores | MDE | Planted 5 points: shows / found |
|---|---|---|---|---|
| USD/CAD | 110 | -0.009 | 0.011 | 0.048 / 95% |
| AUD/USD | 110 | -0.006 | 0.011 | 0.055 / 95% |
| NZD/USD | 110 | -0.007 | 0.011 | 0.051 / 100% |
| Gold | 241 | -0.011 | 0.012 | 0.062 / 100% |
| NQ | 277 | -0.014 | 0.012 | 0.057 / 100% |
| USD/JPY | 260 | -0.010 | 0.009 | 0.058 / 100% |
| USD/CHF | 255 | -0.007 | 0.007 | 0.065 / 100% |

The SE comes from fakes; a real driver whose strength comes and goes will be less certain, and the verdict uses the real interval.

## 6. Multiplicity

Scored: 7 cells, Holm 0.05. **Descriptive, never a pass**: the candidate replacing the driver it overlaps, each held-out market alone, five-year slices, and how many days change word (noise / part-led / driver-led) with the new set.
No candidate may be added after the results are seen without a new registration.

## 7. What this does NOT test

Direction, forecasting, any entry or size, or whether a driver moves first. Iron ore, China, dairy, breakevens, or a better driver set for oil and the European crosses. A pass does not mean the driver causes the move: oil and the Canadian dollar can answer to the same news.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02): a descriptive engine question, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **VALIDATED** → that driver joins that market in `state-horizon`, shown side by side with the current reading first; the owner approves the switch. The "noise" cut-off is recomputed for four drivers, since four fit luck better than three.
- **NULL or UNDERPOWERED** → the market keeps the generic three.
- **Either way** → the left-over move is built: over the 63 sessions, the market's move, the part the drivers account for (coefficients × the drivers' moves) and the remainder. Arithmetic, not a claim: the remainder is not said to come back (`residual-pca-*`, `rates-residual-catchup`, `fx-short-term-fair-value`).
- An independent audit runs before any NULL or UNDERPOWERED is reported.

## Amendments

### A1 — 2026-12-26 — POST-HOC (results seen)
Demotion only. USD/CAD (oil) passed the five registered gates, but its interval [+0.012, +0.063] reaches below the +0.020 bar, which the repo's QA check does not accept for `VALIDATED`. It is banked `UNDERPOWERED`, so no market changes drivers.
Also noted: WTI and copper enter the table on 2016-12-28, not 2016-10, because the dollar basket needs 63 sessions first and the two files start in October.
