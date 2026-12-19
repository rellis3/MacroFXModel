# ema-9-20-cross-3m — results

Prereg: `forge/EMA_9_20_CROSS_3M_PREREG.md` (committed in `6988e15d`, 2026-12-19, before the runner read an outcome).
Run 2026-12-19, seed 20261219, B = 2,000 date-clustered resamples, 500 placebo draws per control.
Branch `claude/exciting-ritchie-rgofvf`. Ledger id: `ema-9-20-cross-3m` (cells `E1`, `E2`).
Scripts: `scripts/ema-9-20-cross-3m/{run,audit}.py`, rule and scoring from `scripts/ema9-vwap-cross-3m/{core,study,engine}.py`.

## Verdict: UNDERPOWERED (both cells) — gate 0/7 each, nothing above a placebo

94 complete RTH sessions × 4 US index CFDs, 2026-07-28 → 2026-12-09 (each instrument's first session warms the EMA
recursion and is not scored), 1,978 crosses, honest next-bar-open fills, 0.68 bp round trip:

| Cell | n | Gross bp | **Net bp** | 95% CI | MDE (registered / realised SE) | Holm p | Win rate | Hold | Gate |
|---|---|---|---|---|---|---|---|---|---|
| **E1** always-in, reverse on the opposite cross | 1,978 | −0.480 | **−1.160** | [−2.940, +0.688] | 2.42 / **2.59** | 0.210 | 30.7% | 17.8 bars | **0/7** |
| **E2** the clip's close-through-EMA9 exit | 1,978 | −0.067 | **−0.747** | [−1.815, +0.476] | 1.63 / 1.64 | 0.201 | 31.7% | 6.5 bars | **0/7** |

Neither cell clears a single gate, and neither is Holm-significant. The word is `UNDERPOWERED` rather than `NULL`
because the registered pass bar is "net > 0" and both intervals still contain it: 94 sessions cannot exclude a
sub-basis-point edge. What the run **does** exclude is every edge at or above **+0.69 bp/trade (E1)** and
**+0.48 bp/trade (E2)**. Gross is −0.48 and −0.07: there is no pre-cost edge for the spread to eat in either reading.

**These numbers are the corrected ones.** An independent bug audit on 2026-12-19 found five defects, four of them in
this study's own code; they are listed in "Faults found after the first run" below, with the before/after figures. The
verdict word, every gate and every conclusion are unchanged.

## Scored cells

Gate, as registered, per cell (all seven needed): (1) CI above zero — **FAIL** both · (2) above the C4 shuffled-bar
p95 (+0.35 / +0.33) — **FAIL** both · (3) above the C3 random-EMA-pair p95 (+2.15 / +0.09) — **FAIL** both ·
(4) both halves positive — **FAIL** (E1 −0.73 / −1.59; E2 −0.66 / −0.84) · (5) ≥ 3 of 4 instruments positive —
**FAIL** (0 of 4 in both) · (6) positive at 1.5× cost — **FAIL** (−1.50 / −1.09) · (7) Holm across the two cells —
**FAIL** (p 0.210, 0.201). All seven are now **enforced** in the pass rule, which they were not on the first run
(fault F2).

Per instrument, net bp/trade: **E1** NQ −2.02, SPX500 −1.78, DOW −0.45, RUT −0.41. **E2** NQ −0.49, SPX500 −0.50,
DOW −0.43, RUT −1.61. 0 of 4 positive in both cells; the few positive gross figures are all inside the shuffled-bar
spread (sd 0.57–0.69).

## Controls

| Control | E1 | E2 | Reads as |
|---|---|---|---|
| **C1 mirror, re-run with the signal reversed** (not a negated column — fault F4) | gross **+0.480**, which is exactly −gross of the real rule | gross **−0.162**, net −0.84 — **not** the +0.067 a negated column would have shown | E1's exit is side-independent, so the identity holds and the sign accounting is proven. E2's exit is side-**dependent**, so its mirror is a different object — and it also loses gross. See the reading below |
| C2 random side (500 draws) | mean −0.66, real at 21st pctile | mean −0.67, real at 41st pctile | a random side pays exactly the spread; the rule is indistinguishable from it |
| **C3 random EMA pair** (500 draws, fast 3–30, slow fast+1–60) | mean **+0.568**, sd 1.08, p95 +2.18; **real 9/20 at the 4.6th percentile**; best draw (30, 39) **+2.69** | mean −0.433, p95 +0.21; real at the 18th pctile; best (30, 39) +0.70 | **9/20 is not special — it is near the bottom of the pairs tried.** See the reading below |
| C4 within-session shuffled bars (500 draws) | mean −0.72, p95 +0.40; real at 24th pctile | mean −0.65, p95 +0.31; real at 42nd pctile | the geometry null: the rule does the same on a path with the intraday structure destroyed |
| C5 always-long (09:33 → 16:00) | −9.8 bp per session | — | the honest benchmark is also negative: indices fell across this window |
| C6 perfect foresight, same entries/exits | +15.3 bp net | — | **tautological by construction** (it takes \|gross\|): it proves the summary, cost and bootstrap path prints a positive number, and says nothing about the signal. Flagged, not relied on (fault F4) |

**How to read C3, honestly.** The random-pair mean being positive for E1 is *not* evidence that other EMA pairs have
edge. The draw space reaches slow lengths of 60 on a 130-bar session, so a typical draw trades rarely and holds a long
time, and in a four-month window where every index fell, slower trend-following pairs caught the decline. That is one
trend, not an edge, and it is also why E1's gate-3 failure should not be read as "9/20 is uniquely bad". What C3 does
show cleanly is the **best-of-500 pair at +2.63 bp against a distribution with sd 1.08** — which is roughly what the
best of 500 noise draws looks like. That is exactly the object the clip's AI sweep hands back as "the most optimal
setup", and this study will not promote it (prereg §6: no length sweep, C3 is a control, nothing it finds may be
promoted).

**What the true E2 mirror adds.** Reversing E2's signal gives gross **−0.162**, i.e. the rule *and* its mirror both
lose before costs. A close-through-EMA9 exit bleeds whichever side it is applied to, because it is a stop placed where
price has just been. That is a finding the negated-column version of this control could not have produced, and it is
the clearest statement of why E2's entry cannot be rescued by its exit.

**Concentration.** The top 1% (20 trades) carries the result in both cells. Without them: E1 **−2.95**
[−4.55, −1.39], E2 **−1.95** [−2.80, −1.09] — both CIs entirely below zero. Win rates 30.7% / 31.7%, median trades
−6.00 / −3.59 bp: many small losses, a few large wins that do not cover them.

## Bug audit (`AUDIT.json`, clean on every check after the fixes)

1. **Clock** — 09:30 New York appears at both 13:00 UTC (EDT, 70 sessions) and 14:00 UTC (EST, 28–29); 2026-10-30 and
   2026-11-02, either side of the DST change, each still hold 130 bars. All 95 cached sessions hold 130 bars; 94 are
   scored per instrument, the first being warm-up only.
2. **Bars** — a 3-minute high/low is the max/min of its three M1 highs/lows (owner's 2026-12-13 rule); `high ≥ low`
   and `high ≥ max(open, close)` everywhere. Two of 12,350 bars are built from 2 M1 rows rather than 3 (NQ 2026-11-23
   slot 0, SPX500 2026-10-12 slot 89), in both cases the slot's first minute, so only `open` is affected and no trade
   fills on either bar.
3. **Indicators** — EMA9 and EMA20 both match `pandas.ewm(adjust=False)` to 1e-9.
4. **The cross set, against an independent computation** — a pandas recomputation over each instrument's continuous
   RTH series gives 513 / 477 / 522 / 483 within-session crosses; subtract the **17 printed by a session's final bar**
   (which cannot be entered, since the fill would be the 16:00 close the position is being flattened at) and the
   engine's trade counts match exactly: 509 / 470 / 518 / 481, difference 0 on all four instruments.
5. **Lookahead** — honest minus optimistic fill is 0.011 bp (E1) and 0.016 bp (E2) on the scored cells, and an
   independent reimplementation that prices every fill itself reproduced both cells trade-for-trade (max \|difference\|
   5.7e-14). The one in-bar fill in the family is the optimistic wick variant, fault F3 below; no scored cell reads it.
6. **NaN / dtypes / bookkeeping** — no NaN or inf in 3,956 trades; every exit after its entry; sides ±1 only; both
   cells enter on identical bars. No overlapping positions (0 of 1,978).
7. **Costs** — gross − net = 0.680 bp exactly in both cells, once per round trip; a flip is charged two round trips,
   because a reversal turns over two units of notional.
8. **Population accounting** — 99 session dates seen → 95 kept by the ≥130-bar completeness filter (2026-09-07 Labor
   Day, 2026-11-26 Thanksgiving, 2026-11-27 half day, 2026-12-10 where the cache ends at 10:58 NY; all four
   instruments drop the identical four dates, so no cross-instrument misalignment) → 94 scored, the first being
   warm-up. 2,000 within-session sign changes → 1,978 trades, the difference being the 17 final-bar crosses and the
   warm-up session's own. Zero unresolved positions (374 E1 and 144 E2 session-close exits), zero `dropna`.
9. **Placebos behave** — C2 pays exactly the spread, the re-run mirror reproduces −gross on E1 exactly, and an
   independently seeded 30-draw shuffled control lands at −0.70 / −0.54 against −cost = −0.68.

## Faults found after the first run (independent audit, 2026-12-19)

The first run of this study was published on 2026-12-19 and audited the same day by a `bug-audit` agent briefed with
the code, the data and the prereg's §3 only — not with the result. It found five defects. All are fixed, the study was
re-run, and **the verdict word, all seven gates and every conclusion are unchanged**; the numbers moved in the third
decimal.

| # | Fault | Where | Effect on the published numbers |
|---|---|---|---|
| **F1** | The first session was dropped **before** the EMA recursion ran, so the first *scored* session was itself cold: EMA9 = EMA20 = `c[0]` at bar 0, which made bar 1 print a spurious cross. The prereg's drop achieved nothing. Failing case: NQ 2026-07-28 had cold signs `[0, +1, −1, …]` against warm `[−1, −1, −1, …]` and the engine booked a side +1 trade at −36.4 bp. | `scripts/ema-9-20-cross-3m/run.py` (the `sess[1:]` slice) | **n 1,985 → 1,978**; E1 net −1.173 → **−1.160**, E2 −0.779 → **−0.747**. Fixed by `study.run_rule(warm_sessions=1)`: the session now warms the recursion and books nothing. |
| **F2** | `decide()` built the pass rule from gate keys `1_`–`6_` only, so `7_holm` (and `8_majority_of_years_positive` on the ten-year path) were computed, printed beside the verdict and **never enforced** — the owner's 2026-12-13 "every computed gate is an enforced gate" rule. Demonstrated: `decide()` with gates 1–6 true and Holm false returned **`validated`**. | `scripts/ema9-vwap-cross-3m/study.py` | No number changes; the pass rule now matches any `<digit>_` key and records which gates it enforced. **No banked verdict was affected** — see the sweep below. |
| **F3** | The wick exit decides on `low ≤ EMA` / `high ≥ EMA` and fills **at the EMA value**, a level knowable only at that bar's close, assuming the touch came first: in-bar lookahead (data-rules item 4). | `scripts/ema9-vwap-cross-3m/core.py` | Descriptive variant only, no scored cell. Kept and renamed `V3_wick_exit_optimistic` (−1.685) with an honest sibling `V3b_wick_exit_honest` (next-bar-open fill, **−0.357**). Note the defective fill produced the *worse* number, so the earlier figure was not flattering — it was wrong in method either way. |
| **F4** | C1 negated the PnL column instead of re-running with the signal reversed, and C6 takes `\|gross\|`. Neither control could fail the check the prereg asks it to make. | `scripts/ema-9-20-cross-3m/run.py` | C1 is now a genuine reversed-signal re-run. For E1 it reproduces −gross exactly (+0.480); **for E2 the true mirror is −0.162, not the +0.067 the negated column showed**, because E2's exit is side-dependent — a real finding the old control hid. C6 is now labelled tautological. |
| **F5** | My own fix for the audit's power point: the "implied design effect" I added divided by the MDE's 2.8 factor, overstating it 7.8×. | `scripts/ema-9-20-cross-3m/run.py` | Removed rather than corrected: its value depends on whether you divide by the unsigned control SD or the signed estimator SD, and the two disagree materially. The bootstrap SE (0.926 / 0.584 bp) and the MDE implied by it are reported instead. |

**Power, restated honestly.** The registered MDE uses the design effect 0.35 stipulated in prereg §5. The bootstrap SE
actually observed implies **2.59 bp for E1** against the registered 2.42 — about 7% worse — and 1.64 for E2 against
1.63. Both figures are now in `results.json`; the registered one is kept because it is what was registered, and the
realised one is the honest figure where they differ.

**Did F2 ever change a verdict?** Checked, not assumed: every `results.json` in `analysis/output/` was swept for a
gate block carrying a gate beyond 6. Five exist (`ema9-vwap-20bar` Q1 and Q2, `ema9-vwap-cross-3m-oot`, and this
study's two cells) and **all five already had `passed: false` with at least one of gates 1–6 also failing**, so the
unenforced gate never flipped a result. It was a live defect that had not yet fired, and the ten-year re-run of this
same script was where it would have.

## Decomposition (`decomposition.json`, owner's rule)

| Part | Number | Reading |
|---|---|---|
| **P1 direction call** from the cross, gross: 5 / 10 / 20 / 40 bars | +0.26 · −0.56 · −0.40 · −0.52 | hit rates 48.2–49.1%, i.e. **below a coin flip at every horizon**. At 20 and 40 bars the real value is at the 5th percentile of 20 shuffled passes — worse than no structure |
| to the 16:00 close | +0.13, hit 49.1% | nothing |
| **P2 the exit** (net, same entries): E1 / E2 / fixed 5 / 10 / 20 / 40 / to close | −1.16 · −0.75 · −0.42 · −1.24 · −1.08 · −1.20 · −0.55 | unlike the VWAP rule, **no exit rescues this one**. Every time exit is negative too; the entry is the problem here, not the exit |
| **P3 cost drag** | E1 gross −0.48, cost 0.68, net −1.16; E2 gross −0.07, net −0.75 | there is no gross edge, so zero cost does not make either cell a winner |

**No reusable component.** Nothing beat both the shuffled null and zero, so by the misc-family rule there is nothing
to carry into a later prereg.

## Descriptive (not part of the verdict)

- **The two rules are genuinely different** (prereg §4f): only **357 of 1,985** 9/20 crosses (18.0%) fall within
  ±2 bars of an EMA9 × VWAP cross in the same session (18.1%). The 9/20 cross also fires about twice as often (5.3 per
  session per instrument against 2.8).
- Variants, all pre-listed, none scored: optimistic fill −1.17 / −0.76; **session-reset EMAs −1.52 / −1.16** (worse
  than carrying them, as expected — re-seeding throws away the first hour); wick exit (E2 only) −1.69 optimistic /
  **−0.36 honest**; cost ×1.5 −1.50 / −1.09; cost ×3 −2.52 / −2.11; zero cost −0.48 / −0.07.
- E1 holds 17.8 bars (≈ 53 min) against E2's 6.5 (≈ 20 min), which is why E1 carries more variance per trade and has
  the worse MDE.

## Deviations from the prereg

No change to the registered design: both scored cells, every pre-listed variant and all six controls ran as
registered, at the registered draw counts, with the registered seed. Amendment A1 (2026-12-19, post-hoc, describes
only) records the five implementation faults above and the corrected figures; it changes no definition, no gate and no
verdict word. Two audit checks were themselves wrong and were fixed, with their figures kept: the cross counter
(it counted final-bar crosses that cannot be entered) and the mirror assertion (it asserted `mirror == −gross` for
E2, whose exit is side-dependent, which is what made that control vacuous).

## Limits of this run (registered in §7 and §7b)

- **94 sessions.** The MDE is 2.42 / 1.63 bp a trade as registered, 2.59 / 1.64 on the realised bootstrap SE, so only
  a large effect was findable, and a `NULL` was never available. That is a property of the window, registered before the run, not a reading of the result.
- **All after the 2026-08-21 lockbox cut** (QA exemption registered; no lockbox layer is touched).
- **Index CFDs, not SPY/QQQ options.** The underlying direction is the generous upper bound.
- **One window, one trend.** Every index fell across it, which is why always-long is −9.8 bp a session and why slow
  EMA pairs look good in C3.

## What this changes

- The owner's question is answered on this window: **the 9/20 cross is not the missing piece of the clip's
  strategy.** Both readings of it lose, neither beats a shuffled path, the direction call is below a coin flip at
  every horizon tested, and 9/20 sits near the bottom of 500 random EMA pairs rather than standing out from them.
- Unlike the EMA9 × VWAP rule, **no exit saves this one** — there the close-through-EMA9 exit was the damage and a
  fixed 20-bar exit was positive; here every exit tested is negative, and the true mirror of E2 loses gross too
  (−0.162), so the close-through-EMA9 stop bleeds on either side. That is the one new thing the study found.
- **What would settle it:** `ema-9-20-cross-3m-oot`, registered in the same push — the identical code path on the
  ten-year store (`--source forge --end 2026-07-25 --by-year`), ≈ 50,000 trades a cell, MDE ≈ 0.3–0.5 bp, under the
  round-trip cost, where a `NULL` is reachable. It needs the laptop clone.
