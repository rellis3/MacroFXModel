# oi-gold-vanna: results (2026-11-30)

Prereg: `forge/OI_GOLD_VANNA_PREREG.md` (pushed 98ddc6f7 before scoring). Seed 20261130, moving-block bootstrap (block 5) B 2000, 500 within-year permutations. Script `scripts/oi-gold-vanna/vanna.py`; numbers in `results.json`, expiry windows in `charm_windows.csv`.

**Plain answer: no sign of vanna hedging moving gold.** On days gold's IV changes, the move implied by dealer vanna adds nothing to the day's return (V1, NULL). Yesterday's vanna flow and the charm flow into expiry both lean the predicted way but are far too weak to call (V2 and V3 UNDERPOWERED).

## Sample and controls
861 settlement dates and 860 day pairs. After the 60-row burn-in, 800 pairs were scored (2023-02-02 .. 2026-04-13). 5,871 expiry-days were dropped for no ATM IV or T < 1 day; these are mostly far-dated series with no usable settlement pair.
- Positive control: a planted c = 0.10 was recovered as 0.1008 [0.054, 0.145]. Passed. This also shows the real MDE is about 0.065, better than the prereg's 0.11 guess.
- Sign check: the sign of V tracks the OTM call share (correlation 0.68). Customer vanna was positive on 72% of days, because gold's book is call-heavy above spot.

## Gated cells
| Cell | Estimate | 95% CI | Halves | n | Verdict |
|---|---|---|---|---|---|
| V1 same-day vanna flow, beyond vol–spot | c = +0.0008σ per SD | [−0.046, +0.045] | +0.077 / −0.037 | 800 | **NULL** (CI inside ±0.05; permutation band [−0.022, +0.027]) |
| V2 yesterday's flow → next day | IC +0.026 | [−0.044, +0.096] | −0.026 / +0.067 | 799 | **UNDERPOWERED** |
| V3 charm, 5 days into monthly expiry | hit 58.5% (24/41) | Wilson [43.4%, 72.2%] | 55.0% / 61.9% | 41 | **UNDERPOWERED** |

V3 note: charm said "dealers buy" in 83% of windows, while gold rose in only 51% of them. The hit rate mostly reflects how often a "buy" call happened to meet an up week.

## Reported, not gated
- The plain vol–spot beta b is +0.012σ per SD of IV change. Gold's daily move barely co-moves with its own ATM IV.
- c by |V| tercile: low −0.043, mid −0.023, high +0.115. This is a hint only. It is one of three post-hoc reported splits, and the gated V1 is flat.
- Median |H| is about 32,000 oz a day (≈ 320 GC contracts). That is tiny next to gold's daily futures and OTC volume, which fits the null.

## What it changes
The OI Profile's vanna/charm flip lines get a "not validated on gold" note. There will be no further gold vanna work on monthly data. The high-|V| tercile hint and V2 only become worth a look if a better book (our own capture with weeklies and the real smile) shows something. Nothing goes live.
