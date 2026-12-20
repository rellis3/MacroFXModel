# kronos-zero-shot-range: Kronos foundation model, zero-shot, against the clock and the Multiverse cloud

**Exploratory, not pre-registered.** Register row `kronos-zero-shot-range` (EXPLORATORY, 2026-12-18). Owner: "have a read of how we
could use shiyu-coder/Kronos" (2026-12-18), then "Go, run the screen". Script: `scripts/kronos-zero-shot-range/screen.py`. Seed 20261218.

## Question

Does the open-weights Kronos K-line foundation model (github.com/shiyu-coder/Kronos, AAAI 2026, MIT), used zero-shot on CPU, forecast
the rest of the London session better than the plain clock and the Multiverse cloud? Scored exactly as the Multiverse walk-forward
(`scripts/multiverse-engine/walkforward.py`, banked as multiverse-cloud-range): at 07:00, 12:00 and 15:00 London (28, 48, 60 completed
15-minute slots) the remaining range and the 22:00 close, in sigma_pt units, CRPS skill = 1 - CRPS(model) / CRPS(benchmark), 95% CI from a
20-date block bootstrap (B = 2000), plus 90% coverage and PIT. Cloud and clock come from the scorer unchanged; Kronos is a third forecaster on
the same rows. Screen rule set before running: a prereg on all 34 markets follows only if Kronos beats the clock with the CI above zero.

## What Kronos saw

The last 128 fifteen-minute OHLCV bars (OANDA tick volume) that closed at or before the checkpoint, z-scored per column over that window as
the repo's `predict_batch` does, London-time calendar stamps, and 12 sampled paths of the remaining bars to 22:00 (T = 1.0, top_p = 0.9, the
README defaults). The repo's inference code is used line for line except that the individual sampled paths are kept instead of their mean.
Each path gives a close, a high and a low from the checkpoint price, in sigma_pt units, with the same clamps as `common.futures`.

Markets: NQ, DE30, US2000, EURUSD, GOLD. Window 2025-09-01 to 2026-12-11, after the model's likely training cutoff (the paper's corpus runs
to mid-2025; anything earlier would be in-sample for the model however out-of-sample for us).

**Deviations from the brief, all for CPU time** (no GPU on the laptop; the model re-encodes the whole window at every step, and other work
held two thirds of the CPU): 15-minute bars instead of 5-minute (they are the library's slots, so the scoring aligns exactly), a 128-bar
context instead of 512, 12 paths instead of 20, and a subsample of sessions. Kronos-small (24.7M, the model in the brief) costs about 140 s a
session for the three checkpoints; Kronos-mini (4.1M) about 27 s. Every session on five markets with Kronos-small would have taken a week.

| Run | Model | Sessions | Rows | Status |
|---|---|---|---|---|
| mini | Kronos-mini, top_p 0.9 | every 2nd (164-167 a market) | 2,487 | complete |
| small | Kronos-small, top_p 0.9 | every 5th (66-67 a market) | 1,002 | complete |
| mini_topp1 | Kronos-mini, top_p 1.0 (no tail truncation) | every 10th, NQ + EURUSD | 203 | complete (sensitivity) |

## Result: no. Kronos is far worse than the plain clock, on every market, at every checkpoint, in both halves

CRPS skill of Kronos against the benchmark (negative = Kronos worse), pooled across the five markets, mini run:

| Target | vs clock | vs cloud | fair-CRPS vs clock | fair-CRPS vs cloud |
|---|---|---|---|---|
| remaining range | **-61.6%** [-72.4, -50.1] | -75.0% [-86.3, -63.8] | -58.8% [-69.5, -47.5] | -72.0% [-82.4, -60.2] |
| 22:00 close | **-20.4%** [-24.0, -17.2] | -21.2% [-24.6, -18.1] | -17.0% [-20.7, -14.0] | -17.7% [-21.3, -14.5] |

Halves (to / after 2026-04-30): range -61.1% / -62.1%; close -20.8% / -20.0%. Share of markets with Kronos ahead: 0 of 5 on both targets.

| Market (mini) | range vs clock | close vs clock | Kronos 90% band covers the close | median forecast range / realised |
|---|---|---|---|---|
| NQ | -63.6% | -21.3% | 37% | 0.55 |
| DE30 | -45.9% | -18.1% | 51% | 0.67 |
| US2000 | -101.2% | -20.1% | 35% | 0.47 |
| EURUSD | -66.0% | -21.8% | 42% | 0.62 |
| GOLD | -28.8% | -20.5% | 47% | 0.73 |

By checkpoint (range vs clock): 07:00 -85.9%, 12:00 -67.6%, 15:00 -22.5% (n = 829 each). The further ahead it has to look, the worse.

**Why it loses: its paths are far too narrow.** The median Kronos range forecast is half to three quarters of the realised range, and its
90% band holds the realised close 42% of the time (the cloud: 92%). The PIT histogram is a deep U (849 and 752 of 2,487 in the two outer
deciles; the cloud's is flat, 180 to 286 a bin). Mean PIT is 0.44 to 0.51 a market, so it is not leaning one way; it simply does not spread.

**The same with Kronos-small (the model in the brief; 1,002 rows, 5 markets, every 5th session):** range **-46.7%** [-64.2, -41.1] vs
clock (fair CRPS -43.1% [-60.7, -37.8]), close **-26.9%** [-32.5, -23.1]; vs cloud range -60.4%, close -28.0%. Halves: range -37.5% / -54.4%,
close -27.1% / -26.7%. 0 of 5 markets ahead. Coverage 36% (NQ 29%, DE30 39%, US2000 31%, EURUSD 37%, GOLD 42%); PIT deciles
[318, 41, 25, 26, 27, 56, 27, 39, 55, 388]; median forecast range / realised 0.50 (US2000) to 0.83 (DE30). By checkpoint: 07:00 -64%,
12:00 -50%, 15:00 -20%. Per market, range vs clock: NQ -56%, DE30 -22%, US2000 -79%, EURUSD -48%, GOLD -19%. The larger model is a little
less narrow than mini on DE30 and GOLD and no better anywhere on the close. Cloud-vs-clock control in these rows +8.5% [+6.5, +11.4].

**Sensitivity, full-tail sampling (top_p 1.0, mini, NQ + EURUSD, 203 rows):** range -42.0% [-50.4, -26.3] vs clock, close -13.3%
[-21.0, -10.0]; coverage 44%; median forecast range 0.69 to 0.71 of realised. Removing the nucleus truncation widens the paths a little and
recovers about a third of the deficit; most of the narrowness is the model, not the sampling setting.

Control inside the same rows: the cloud beats the clock by +7.7% [+5.4, +10.1] on range and +0.7% [+0.2, +1.1] on close, with 92% coverage and
a flat PIT, in line with the banked Multiverse Q4 (+6.4% on 34 markets). The scorer is wired as banked.

## Bug audit (bug-audit agent, briefed with code and data only): CLEAN

Alignment: on all 2,487 rows the last context bar opens exactly 15 minutes before the checkpoint and its close equals the library's base
price to 2e-16; London DST handled in both seasons. Lookahead: no context bar opens at or after the checkpoint; z-scoring uses the context
only; y_close and y_range recomputed from the bars match the stored values within the 1/1000 quantisation. Indexing: 166/164/166/167/166
sessions x 3 checkpoints, keys unique; clock and cloud CRPS recomputed from the library reproduce the stored values exactly. Types and NaN:
none. Costs: not applicable (a forecast score, no trade arm). Control: as above.

Three reading notes from the audit, none of which comes near closing the gap:
- Plain CRPS penalises a 12-member ensemble by about 11% against a dense forecast; the fair CRPS (Ferro) corrects it and is reported too.
- The 90% coverage as coded (np.quantile on 12 samples) scores a perfectly calibrated 12-member ensemble at about 0.78, not 0.90; read
  Kronos's 0.42 against 0.78, the cloud's 0.92 against 0.90.
- A calibrated 12-member ensemble puts 15% in each outer PIT decile from discreteness alone; the observed 34% and 30% are well beyond that.
- DE30 in GMT: the CFD stops at 21:00 London, so Kronos is asked to forecast four bars that never trade; that can only widen its range,
  i.e. it works against the observed deficit.

## Route 1 (owner 2026-12-19, "try the sigma-scaled paths route"): no. Scaled, Kronos is worse still, and worse than a random walk

Setup (`scripts/kronos-zero-shot-range/scaled.py`, rules in its docstring written before any scaled number): Kronos-mini re-run on every 4th
session with every sampled path stored (1,245 rows, 5 markets, the same settings as the mini run). Kronos supplies shape only: each path is
multiplied by one factor per row so the 12 paths' spread of the 22:00 close equals the clock's spread at that checkpoint (library days strictly
before the day). Pre-set reading: "Kronos shape helps" needs the scaled paths to beat the clock AND a 12-path Gaussian random walk scaled by the
same rule, both intervals above zero.

| Forecaster (all scaled to the clock's close spread) | range CRPS skill vs clock | close CRPS skill vs clock | 90% band covers the close |
|---|---|---|---|
| **KS-clock: Kronos paths, scaled (primary)** | **-192%** [-242, -154] | -51% [-64, -42] | 83% |
| RW-clock: random walk, scaled the same way (control) | -13% [-17, -9] | -7% [-10, -5] | 89% |
| KS-clock against RW-clock | -157% [-198, -131] | -41% [-51, -34] | |
| KS-cloud: scaled to the cloud's spread, vs the cloud | -206% [-260, -175] | -51% | 83% |
| KS-const: one constant per market from half 1, half 2 only (603 rows) | -229% [-334, -159] | -57% | 84% |
| Kronos unscaled, same rows (for reference) | -61% [-76, -48] | -19% [-23, -16] | 42% |

Scale factors needed (clock close std / Kronos close std), median per market: DE30 2.5, GOLD 2.8, EURUSD 2.9, NQ 3.7, US2000 3.9.
0 of 5 markets positive on any line; both halves alike; every checkpoint alike.

**Why scaling makes it worse: the shape is wrong, not just the size.** Kronos's paths are jagged. They wander far relative to how far they
end up: median path range / close std is 2.2 to 2.4 on every market, against 1.3 for the clock's real sessions and 1.45 for a Gaussian random
walk. Stretch them until the close spread is right and the ranges come out two to three times too wide. Each ensemble also carries a small
drift (median |mean close| 0.12 to 0.15 sigma, mean about zero across days), which the stretch multiplies by three and which is not
informative, so the close score collapses too. A path cloud that wanders more than a random walk and leans at random is, after scaling, a
worse forecast than the random walk.

Two POST-HOC variants (results seen; descriptive only): scaling the deviations around the ensemble mean, drift kept (KD-clock), range -70%
[-93, -54], close -11% [-15, -8], coverage 90%; matching the clock's median range instead of the close spread (KR-clock), range -9%
[-10, -6], close -20%, coverage 67%. Neither reaches the clock, and both leave the random-walk control ahead.

**Pictures.** `figures/<INST>_<date>_k<k>.png` (six sessions): the twelve raw Kronos paths (left), the same paths scaled (right), the clock's
5-95% and 25-75% bands of the close through the rest of the session, and what the day actually did with its high-low shading. The raw paths
sit inside the clock's inner band and then fork at random; the scaled paths cover the band but wander across it.

**Where this leaves routes 2 and 3.** Fine-tuning (route 2) is the only route that could change the shape, and it needs paid GPU time and a
training cutoff before the scored window; a realism generator (route 3) is already answered in the negative for this model by the
range-to-close ratio, which a classifier would see at once. Neither is proposed.

## What this does and does not say

- **Says:** as shipped, zero-shot, Kronos's path cloud is not a usable range or band forecast for these markets at these horizons. It is
  systematically under-dispersed and loses to a plain clock by a wide margin, on every market, in both halves, with either model size and
  with or without tail truncation. The screen's pass bar (beats the clock, CI above zero) is missed by 50 to 70 percentage points; no prereg follows.
- **Does not say:** that Kronos has no use in any form. Of the three routes named on 2026-12-19, route 1 (sigma-scaled paths) was run the same
  day and failed (section above); route 2 (fine-tuning, paid GPU) and route 3 (realism generator) are not proposed.
- **Direction** was not scored as a trade; the close CRPS (-20%) is a forecast score, and its mean PIT near 0.5 says no directional lean.
- Power: with 2,487 rows the interval on range skill is about +-11 points, on close +-3; the result is far outside it. The small-model
  interval (201 rows) is wider but equally one-sided.
- Not a result about trading edge: nothing here was traded, costed or benchmarked as a P&L.

## Files

- `summary_mini.json`, `summary_mini_topp1.json`, `summary_small.json`, `summary_minipaths.json`, `scaled_minipaths.json` (route 1), `figures/`, `results.json`; per-row scores `rows_*.json`
  (git-ignored, on the laptop); 15-minute bars `_bars/` (git-ignored); logs `_logs/` (git-ignored).
- Environment: venv `C:/Users/relli/.venvs/kronos` (torch 2.16 CPU), repo clone `C:/Users/relli/.venvs/kronos-src`, weights in the
  Hugging Face cache. Repro: `.venvs/kronos/Scripts/python scripts/kronos-zero-shot-range/screen.py --all --model mini --stride 2 --samples 12 --context 128`.
