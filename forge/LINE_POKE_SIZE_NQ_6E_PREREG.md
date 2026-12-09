# line-poke-size-nq-6e: Jordan's poke-size task on NQ and 6E (gold was done in `gold-line-poke-size`)

**Pre-registered 2026-12-09, before any NQ or 6E poke arm was run.**

| | |
|---|---|
| ID / ledger id | `line-poke-size-nq-6e` |
| Branch | `ccr-2e7ffad7-k3ixh5` (PR #1804) |
| Source | Jordan to Ken, 2026-11-27: "what's the rule defining poke and arm for each instrument? … set a value for the poke … don't overfit … IS and OOS too … try poke as a % of stop size too". `plans/JORDAN_STEPS.md` step C |
| Owner go | 2026-12-09: "Do all other analysis" |
| Base (unchanged) | `line-system-tick-3mkt` arm `base` on our widths extended to 2026-12-02 (as `line-system-portfolio-scan`): Jordan's 8 lines, arm-then-retest (`fill_any`), VWAP ± 0.5σ_v, rolling median-MAE stop (NQ 2m, 6E 1m), 5-tick floor, 1 tick in / out / commission, Dukascopy tick paths |
| Layer | **Poke size only**: how far past the line price must trade before the stop order arms. Cancel stays at 1.2× stop beyond the line |
| Data | NQ, 6E NT8 M1 + Dukascopy ticks. IS 2021–22, OOS 2023-01-01 → 2026-12-02 |
| Seed | `20261209` |
| Uncertainty | 63-session block bootstrap, B = 2000, 90% CI; differences by day blocks |
| Scripts / outputs | `scripts/line-poke-size-nq-6e/run.py` → `analysis/output/line-poke-size-nq-6e/` |

## Arms (10, fixed now, the same as gold)

- **% of the line's stop:** 5%, **10% (base)**, 20%, 35%, 50%.
- **Fixed ticks:** 3, 6, 10, 15 and 25 ticks. These are gold's $0.30–$2.50 expressed in GC ticks.

## Selection and test (as `gold-line-poke-size`)

1. **Pick on IS only:** the arm with the highest IS mean net R per trade, among arms with ≥ 150 IS trades.
2. **Judge the pick on OOS:**
   - G1: OOS mean net R > 0 with the CI lower bound > 0.
   - G2: OOS beats the base (10%), with the CI of the difference above 0.
   - G3: OOS total R without the best 1% of trades > 0.
3. **If the pick is the base:** the answer is "keep 10%", and the base is reported against G1 and G3.

**Verdict ceiling:** UNDERPOWERED. The NQ and 6E OOS years have been seen in earlier studies. All gates pass →
UNDERPOWERED; any gate fails → NULL. Each market is judged on its own.

**Guess (labelled as a guess):** NULL on both markets. Gold was NULL, and NQ and 6E are near zero or negative before costs on the base.

## Descriptive

Every arm's IS and OOS mean, trade count, gross, and tick coverage.
