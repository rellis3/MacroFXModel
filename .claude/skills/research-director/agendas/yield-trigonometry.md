# Agenda: "trigonometry on yields" (cycles, angles and phase in rates)

Set 2026-12-07 by research-director. Prompt: Garin (VIP Discord, 2026-12-06, replying to a LinkedIn "role of pi in
capital markets" post) says layer 1 of his layering system "is nearly all trigonometry on yields". We don't know what
he means, so the agenda tests each meaning it could have, cheapest and most likely first.

Theme keywords for `evidence_map.mjs`: `yield cycle seasonal fourier spectral sine phase hilbert`. The paper shelf was
not read (no `RESEARCH_READ_TOKEN` in this session).

## The map (what the floor is)

- **The book has never tested periodicity in yields.** No entry uses a spectrum, a fitted sine, a Hilbert phase or
  a cycle length. This is new ground, so it starts exploratory.
- **What we know about yields as an FX input** (all 15 FX pairs, midnight London issue):
  - The only validated piece is the fast side: `macro-input-horizon-map-confirm-F5-h3`. A shock in the 2y yield gap
    (5-day change, |z| ≥ 1.5, held 3 days) nets +0.085 σ√3 [+0.026, +0.141], t ≈ 2.9, still in the shadow.
  - The slow side is NULL: the 63-day 2y gap change scores −0.028 OOS (`macro-input-horizon-map`).
  - `g10-2y-gap-l5h5` and `yield-ladder-eurusd` / `-nq` are UNDERPOWERED.
  - `yield-move-fx-range`: a big 10y day widens the next FX session by about +10%, but the effect sits on yield falls
    (risk-off).
- **The only real calendar cycles in rates are funding ones** (`basis-yearend-premium`, `basis-yearend-chf`:
  year-end costs more, much less since 2024). They say nothing about spot direction.
- **Base rates are against it.** Macro direction is 0 of 82 validated. A cycle model of yields that calls direction
  needs a strong reason to do better.

## The traps (why cycle results look good and aren't)

1. **Red noise.** The spectrum of any random-walk-like series (yield levels) rises towards low frequencies, so a
   "dominant 40-day cycle" shows up in pure noise. The null must be surrogates: AR(1)-fitted and phase-randomised
   series with the same autocorrelation. A flat white-noise null is wrong.
2. **End-point lookahead.** Centred filters (band-pass, Hilbert, wavelets, smoothers) use future bars at the last
   point. The phase in a backtest is then knowable only in hindsight. Every phase must come from a causal,
   expanding-window computation, recomputed bar by bar.
3. **Parameter freedom.** Period, phase and amplitude are fitted together, so a sine fits any short window. Fit on
   the past only, freeze it, then score the next window (walk-forward).
4. **Angles are slopes.** atan of a slope carries the same information as the slope, so "the angle of the yield
   trend" is the momentum we already tested. It only adds something if the angle is between two series (curve
   shape), not one.

## Ask Garin first (free, and it picks the card)

One question settles which card applies: *"When you say trigonometry on yields, is it (a) fitting cycles or sine
waves to yields, (b) the angle or phase of a move, e.g. the 2s10s curve as a direction in (Δ2y, Δ10y) space, or
(c) seasonal terms in the calendar? And what does layer 1 output: a direction, a timing window, or a regime?"*

### Q1. Curve-move angle as a regime — score 13/15

> Put the daily change in the 2y and the 10y on two axes and read the move as an angle (bull steepener, bear
> flattener and the rest are its quadrants) and a length. Condition on angle sectors when the length is extreme
> for its own last year. Sweep 1 to 20 sessions on the dollar pairs and the indices. Is the next move's distribution
> different by sector beyond what the 2y change alone already tells you?

| | |
|---|---|
| Construct | θ = atan2(Δ10y, Δ2y), r = √(Δ2y² + Δ10y²), on 1-day and 5-day changes (FRED DGS2/DGS10, plus the 2y gap per pair) |
| Knowable when | FRED close of day t, scored from the next London midnight (same issue as `macro-input-horizon-map`) |
| Condition | r above its trailing 252-day 80th percentile; θ in 4 or 8 sectors fixed before looking |
| Horizons | 1, 3, 5, 10, 20 sessions |
| Noise threshold | sector-label shuffle within year, plus the date-shifted placebo |
| Outcome distribution | σ-scaled return and range by sector; MAE/MFE at 5 days |
| Benchmark / control / mirror | the Δ2y-only rule (F5-h3). The question is the increment θ adds. Mirror: the same build on Bund 2y/10y vs EUR crosses |
| Mechanism | curve-shape moves separate policy repricing (front end) from growth and term-premium repricing (long end); FX should care about the first more |
| Builds on | `macro-input-horizon-map-confirm-F5-h3` (validated fast 2y), `yield-move-fx-range` (range on falls), `yield-ladder-*` (decomposed drivers underpowered) |
| Data & power | FRED daily from 1976; 15 pairs × ~2,400 days 2016-2026-08-20 (lockbox after). Top-quintile r gives ~480 days, split into sectors of 60-120: powered for ~0.1σ |
| If yes → | θ becomes a second input next to the shadow 2y-gap shock in the swing bias |
| If no → | "trig" collapses into slope, which is already tested; stop saying the curve angle adds anything |
| Falsifier | the θ increment over Δ2y alone has a CI containing 0 at every horizon, or flips sign between halves |

Score: value 2, answerable 3, mechanism 2, novelty 3, cost 3. Seen data: it shares the 2016-2026 window and the
family with `macro-input-horizon-map`, so count it with that family for multiplicity.

### Q2. Is there any cycle in yields beyond red noise? — score 10/15

> Take daily changes in the US 2y, 10y and the 2y gaps. Read the periodogram against AR(1) and phase-randomised
> surrogates. Is any band above the surrogates' 95th percentile, stable across both halves of the sample, and the
> same across countries? Settle this before anyone forecasts with a cycle.

| | |
|---|---|
| Construct | Welch periodogram of Δy (changes, not levels) and of the detrended level, for periods of 5 to 500 days |
| Knowable when | not a trading rule; a descriptive test on 1990-2026-08-20 |
| Condition | none, then split by halves and by policy regime (ZIRP vs not) |
| Horizons | the period band itself |
| Noise threshold | 1,000 surrogates per series; Bonferroni across frequency bins |
| Outcome distribution | power by band vs the surrogate envelope; the peak period's stability across halves |
| Benchmark / control / mirror | the same test on USD/JPY and on a pure random walk with matched volatility (should show nothing) |
| Mechanism | possible real calendar cycles: auction and refunding schedule, month and quarter-end, FOMC spacing (~6.5 weeks), payroll monthly |
| Builds on | `basis-yearend-premium` (a real calendar cycle in funding); nothing on yields |
| Data & power | FRED from 1976, ~9,000 daily changes: powered for any stable band |
| If yes → | the band names a mechanism (FOMC spacing?), and Q3 gets a frequency fixed in advance |
| If no → | "cycles in yields" is red noise; tell the room so, with the chart |
| Falsifier | no band clears the surrogate envelope in both halves |

### Q3. Walk-forward sine forecast vs a random walk — score 7/15 (run only if Q2 finds a band)

> Fit a sine at the band Q2 found on the trailing window only, causally, re-fitting each day. Forecast the next 5
> to 20 days of the 2y yield and the 2y gap. Does it beat a random walk and AR(1) out of sample, and does its phase
> condition the pair's next move?

Benchmark: a random walk and AR(1) on yields; F5-h3 for FX. Falsifier: out-of-sample RMSE no better than a random
walk, or a phase effect inside the shuffled-phase placebo. Trap 2 (end-point lookahead) is the main risk.

### Q4. Calendar harmonics on yield changes — score 8/15

> Regress Δ2y and Δ10y on sin/cos terms for day-of-month, week-of-quarter and FOMC-cycle position, fitted before
> 2016 and scored after. Do the fitted calendar terms explain anything out of sample, beyond event dummies
> (auctions, FOMC, payrolls)?

Control: plain event-day dummies. If the harmonics add nothing beyond the dummies, the "cycle" is just the event
calendar, which we already handle.

## Parked

- **Garin's exact layer.** Re-card once he answers the question above; his output (direction, timing or regime) sets
  the benchmark.
- **Anything scored on 2026-08-21 onward**: lockbox, after the owner's lockbox evaluation.

## Owner calls

(none yet)
