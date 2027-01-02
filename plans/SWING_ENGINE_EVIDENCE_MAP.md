# Swing-engine evidence map — the owner's 7-engine design against what the repo has already tested

Owner's design (session brief 2026-12-05): seven engines → walk-forward weighted forecast → calibrated probability →
midnight issue, two clocks (A: swing thesis at 5/10/20/40 sessions; B: intraday monitor that confirms or invalidates),
lifecycle states with hysteresis. Three tests: (1) each engine alone at 1/5/10/20/40 days, (2) the weighted combination
vs momentum, macro alone, old desk bias, equal weight, (3) monitoring vs holding the midnight bias.

Built 2026-12-06 from `plans/RESEARCH_REGISTER.md` and `js/deskEvidence.js`, so the next tests fill gaps instead of
re-running banked work.

## Test 1 — each engine alone

| Engine | Already tested (verdict, horizon) | Gap |
|---|---|---|
| 1 Macro & fair value | `macro-input-horizon-map(-confirm)`: 5-day 2y gap shock h3 VALIDATED 2005-15, carry level 10/20d NULL 2005-15, rate trend lost 1-20d. `growth-inflation-quadrant` 1-8w: USD/indices NULL, gold leans right (UNDERPOWERED). `fx-short-term-fair-value` 5-20d: UNDERPOWERED/NULL. `residual-fx8-carry-forward`: forward shadow running | 40d; currency-level macro pillars (no daily history) |
| 2 Carry & momentum | `fx-factor-stack` monthly carry/momentum/value: UNDERPOWERED. `slow-bias-clock` 1/3/12m trend + carry as a daily bias: NULL. `g10-2y-gap-momentum` 5/20d: NULL; 20d price momentum reverses. `cot-trend-filter`: trend system Sharpe 0.10 since 2017 vs 0.49 before | Vol-scaled 1/3/12m and 12-1 momentum per pair at 5/10/20/40d on recent years |
| 3 Positioning | `cot-crowding-programme`: state D (crowded trend pulling back, crowd leaving → trend resumes) VALIDATED 4w on held-out markets; most other cells UNDERPOWERED/NULL. `cot-extreme-duration`: positioning lags price 1-2 months. `positioning-flow-inputs` (book, RR, VRP): UNDERPOWERED/NULL | None worth repeating; state D is the usable piece |
| 4 Price structure | `hold-day-one-confirm` 1-5d NULL; `roc-stall-trend-filter` NULL; `level-context-engine` NULL | Weeks-scale structure (low prior) |
| 5 Volatility & regime | `regime-picks-rule` NULL (regime = day size, not side); `stress-filter-hold` NULL; `overnight-vol-regime` flat | Risk regime (VIX level/trend) as a 5-40d side for risk-sensitive pairs |
| 6 Cross-asset | `coherence-conviction` (agreement as a conviction multiplier — the Clock B role): powered NULL/UNDERPOWERED. `daily-driver-horizon-map` 1-5d: VIX 5-day rise → risk-off, 5d hold CONTEXT; rest ~0 | 20-day driver trends at 5-40d |
| 7 Asset-specific | Gold quadrant lean (UNDERPOWERED); indices mostly untested at swing horizons | Index/gold models (later; FX first) |

## Test 2 — the combination

- `bias-learner`: walk-forward regularised learner over ~15 readings, 13 instruments, same-day to +5: FX NULL (powered).
- `fx-factor-stack` equal-risk blend monthly: UNDERPOWERED. `desk-anchor-composite` 1/5/20d: CONTEXT.
- `bias-engine-backtest` (old desk bias, 1/5/20d): UNDERPOWERED, FX 20d wrong-sign lean.
- **Gap:** a walk-forward weighted blend of the engine pieces that have shown anything (F5 shock, carry, COT state D,
  VIX risk-off, momentum if it passes) at 5-40d, with calibration (Brier, reliability), vs the four baselines.

## Test 3 — monitoring

- `bias-engine-backtest` held 5/20d; `midnight-daily-bias-backfill` hold-until-flip with a single slow input: ~0.
- **Gap:** the same midnight entries held for the horizon vs exit on invalidation (bias inside the exit band, or a
  Clock B shock against), on identical entries.

## Order

1. Test 1 gaps: `swing-engine-gap-test` (momentum family, risk regime, 20-day cross-asset trends; 5/10/20/40d; fit 2020-22, score 2023-26).
2. Test 2: walk-forward blend + calibration, own prereg.
3. Test 3: hold vs monitored exit on the Test 2 entries, own prereg.

## Update 2026-12-06 — `swing-engine-gap-test` done

- Engine 2: 12m and 12-1 momentum about 0 at 5-40d; 1-month momentum reverses (underpowered); carry 40d underpowered.
- Engines 5/6: risk-off month → risk-ON FX for 2-8 weeks. VIX 20d rise → risk-on, 40d: VALIDATED by a hair, fragile;
  S&P 20d fall → risk-on 10/40d: CONTEXT. Next: 2005-19 confirm, then Test 2.

## Update 2026-12-06 — `risk-reversal-confirm` done

The risk-off-month → risk-on reversal and the 5-day VIX continuation do NOT hold on 2005-19 (2008 −0.8). They are
2023-26-only and stay out of Test 2 as validated inputs.

## Update 2026-12-06 — Test 2 (`swing-blend-test2`) done

Walk-forward blend of engines 1, 2, 3, 5/6 (2010-26): worse than a coin flip on probabilities (overconfident) and worse
than equal-weight, macro-alone and momentum-alone; trading about 0; works only 2018-26. No blend becomes Clock A.

## Update 2026-12-06 — indices, metals, oil/copper (`cross-asset-swing-test`)

Walk-forward 2008-26 from the 23:00 London futures open, drift removed. Test 1: no validated input in any class;
indices nothing; CONTEXT: dollar 20d → metals (against), breakevens → oil/copper (with), 3-month 2y rise → oil/copper
(against). Test 2 blend fails in every class.

## Update 2026-12-06 — Test 3 (`swing-monitor-test3`) and held-out commodity confirm (`commodity-rules-heldout`)

- Test 3, identical midnight entries, 9 exits (hold, bias-band, Clock B shock, combined, hold-while-bias-holds), fit
  2020-26, confirm 2005-19: 0 of 18 cells where daily exits beat holding. Metals: holding is better (CONTEXT). FX shock
  entry earns +0.022-0.030 sigma/day held; exit choice within ±0.011. Exits only cut losses on losing entries.
- Held-out: dollar 20d → platinum and 3-month 2y → Brent/natgas VALIDATED (thin, t ≈ 2.5); breakevens → energy
  UNDERPOWERED.

## Update 2027-01-02 — trade geometry on the book's own calls (`swing-geometry-test`)

- Entry zone (0.5σ limit), range target (1σ × √hold), trailing stop over 2 × hold, the entry + target + kill set, and vol or confidence
  sizing, each applied to the swing book's replayed calls (FX headline 2023-26, after 0.03σ + financing, honest bar order, coin-flip twin):
  **UNDERPOWERED on every fresh arm** (changes −0.036 to +0.016σ a call; MDE 0.13-0.20σ vs a 0.03σ bar). Kill rule CONTEXT. Sizing changes
  nothing visible. Geometry does not rescue a lean that is ≈ 0 after costs.
- Candidate for a new prereg (not a result): a 1σ × √hold range target on US index calls, 2023-26 +0.132σ [+0.107, +0.160], twin p 0.003,
  same sign 2010-19; the book still loses on those calls with it.
