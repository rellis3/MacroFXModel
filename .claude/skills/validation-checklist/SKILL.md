---
name: validation-checklist
description: The 11-check validation checklist every system or backtest result passes before anyone calls it sound, validated, tradeable or worth taking to a prop firm. Covers multiple testing (deflated Sharpe over every trial in the search), out of time by year, regime and side split, doubled costs, sample size, a named benchmark, trade-sequence clustering of drawdowns (C.OG's point), style family and its mirror, exit families, a parameter neighbourhood instead of optimisation, and counting every variant. Use it whenever a result comes back positive, a system is about to be called VALIDATED, promoted to the desk, sized, or sent to a prop challenge; when the owner asks "is this sound", "can we trust this backtest", "should we trade it", "check this system", or pastes a strategy idea to try in several styles. Runs alongside bug-audit (code faults), not instead of it.
---

# Validation checklist

Owner, 2026-12-19/20: "a checklist that we run things through to validate backtests and analysis, to make sure the
information is sound", and "review each system for different entry/exit levels plus different trading styles".

**How it relates to the other checks.**
- `bug-audit` asks whether the **code** is right (alignment, lookahead, costs wired), and runs before a null.
- This checklist asks whether a **result** that the code produces is sound, and runs before anything is called
  validated, sized or taken to a prop firm.
- `results-honesty` governs how either is then described.

**Order.** Run `bug-audit` first when the code is new. A sound-looking result from faulty code is worth nothing.

## The rule that keeps it honest

Styles, exits and levels are looked at **as a lens, never a sweep**. Every variant you try goes into the trial count
(check 11), and the trial count goes into check 1. Twenty styles × ten settings is 200 tries, and at the usual 5%
false-positive bar about 10 of them pass with no edge at all. Write the pass marks in the prereg **before** running
(research-protocol).

## The 11 checks

The pass marks below are the defaults (first registered in `forge/VALIDATION_NOISE_AREA_NQ_PREREG.md`). A prereg may set
others, before the run, with a reason.

| # | Check | Default pass mark |
|---|---|---|
| 1 | **Multiple testing**: deflated Sharpe (Bailey & López de Prado 2014) at N = every trial in the search that picked this system (its variants × markets, plus any screen it came out of) | DSR ≥ 0.95 at the full N; also report N = own variants only |
| 2 | **Out of time**: net by calendar year, halves, concentration | ≥ 70% of full years positive; both halves Sharpe > 0; best year ≤ 50% of total net |
| 3 | **Regime and side**: terciles of a vol state known before the trade; longs vs shorts | net > 0 in every tercile and each side (a one-sided system says so and is judged against drift) |
| 4 | **Costs ×2** | mean net at double cost, clustered CI lower bound > 0 |
| 5 | **Sample size** | mean net CI (week-clustered, B 2,000) excludes 0; ≥ 200 trades |
| 6 | **Benchmark, named**: random walk on the vol clock, a permutation/shuffled-path null, or a zero-edge twin; never "beats zero" alone | ≥ 97.5th pct of the null, or gap to the twin > 0 |
| 7 | **Trade sequence** (C.OG 2026-12-18): Ljung-Box and runs test on trade R; longest losing streak vs shuffles; max drawdown and duration vs i.i.d. shuffle and 20-day block bootstrap; next-20-trade mean after in-drawdown entries vs others | descriptive. Flag **CLUSTERED** if max DD > 95th pct of i.i.d. shuffles: then sizing and prop Monte Carlo must use block or real-path resampling |
| 8 | **Style family and its mirror**: declare the family (trend / momentum, mean reversion / fade, intraday reversal, breakout, event, carry, vol / options, regime switch, cross-sectional, pairs, order flow, ML, range / how-far). Mirror = the opposite expression at the same times (fade ↔ breakout) | system CI clear of the mirror's. If **both** fail, the signal carries "how far", not "which way": hand it to the range books |
| 9 | **Exit families**: three or four fixed families chosen up front: σ-scaled target/stop (Jordan's way), time stop / session end, a structural level (VWAP, opposite line), the system's own | edge in ≥ 3 of 4 (or all but one); never fine-tuned inside a family |
| 10 | **Neighbourhood, not optimisation**: move each main parameter about ±25% (3 × 3 grid) | ≥ 7 of 8 neighbours net > 0 and median neighbour ≥ 0.5 × centre. Collapse = a lucky point |
| 11 | **Every variant counted**: write N and where it came from | written down before check 1 runs |

**Overall.** Sound **in sample** only if 1–6 and 8–11 pass. Check 7 decides the risk model, not the verdict. Even a full
pass says "sound in sample", never "works". The forward or out-of-time record (research-protocol step 7) still decides
that. Report every failed check with its number, in the Evidence Book `result` string as well.

**Verdict word.** A checklist run on an already banked result is an audit: bank it as `context`, and point the banked
entry's use line at it. A checklist run inside a new study is that study's gate and takes the study's verdict.

## How to run it

Generic functions: `scripts/validation/checks.py`.
- `deflated_sharpe`, `out_of_time`, `cluster_boot`, `trade_sequence` (Ljung-Box, runs, streaks, drawdown vs i.i.d. and
  block shuffles, after-drawdown expansion), `drawdown_stats`.
- Inputs: a daily net return series (0 on flat days) with dates, and a per-trade R series in trade order.

Each system gets an adapter `scripts/validation/run_<system>.py`. The adapter owns the system's engine calls (2× cost,
mirror, exits, the neighbourhood grid) and writes `analysis/output/validation-<system>/results.json` + `RESULTS.md`.
Copy `run_noise_area_nq.py`. Before trusting the adapter, it must reproduce the banked headline number (assert it).
Run it at below-normal priority (the adapter sets it).

Register a row and write a short prereg with the pass marks first (`research-protocol`), then QA and bank as `context`.

## Gap map by style (evidence-check, 2026-12-20)

These are keyword counts over the 995 Evidence Book entries, so treat them as sizes, not exact tallies. Most tested:
range / how-far (583, mostly validated), vol / options (136), order flow / positioning (135), momentum (123), mean
reversion / fade (114, mostly null). Thinnest, once misfires are stripped:

| Family | About how many | Note |
|---|---|---|
| Regime as a live on/off or direction switch | ~5 | |
| Carry | ~8 | G10 FX monthly only |
| Price breakout | ~10 | |
| Classic two-leg pairs | 0 | |
| Straddle / vol-arb P&L | 0 banked | paper bot running to 2027-06-30 |

Use this when choosing which style lens to apply to a system, and when the research director is looking for
under-tested families.

## Record of runs

| Date | System | Result |
|---|---|---|
| 2026-12-20 | noise-area momentum V3, NQ (the only prop-screen pass) | 9 of 10 gated pass; **fails check 1** (DSR 0.916 at N = 91, 0.995 at N = 7). Check 7 CLUSTERED (max DD 30.3% at 97.8th pct of i.i.d.), no trade-level clustering, no expansion after drawdown (−2.8 bp, 14th pct). `analysis/output/validation-noise-area-nq/RESULTS.md` |
