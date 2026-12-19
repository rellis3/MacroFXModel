# ema-9-20-cross-3m — results

Prereg: `forge/EMA_9_20_CROSS_3M_PREREG.md` (committed in `6988e15d`, 2026-12-19, before the runner read an outcome).
Run 2026-12-19, seed 20261219, B = 2,000 date-clustered resamples, 500 placebo draws per control.
Branch `claude/exciting-ritchie-rgofvf`. Ledger id: `ema-9-20-cross-3m` (cells `E1`, `E2`).
Scripts: `scripts/ema-9-20-cross-3m/{run,audit}.py`, rule and scoring from `scripts/ema9-vwap-cross-3m/{core,study,engine}.py`.

## Verdict: UNDERPOWERED (both cells) — gate 0/7 each, nothing above a placebo

94 complete RTH sessions × 4 US index CFDs, 2026-07-28 → 2026-12-09, 1,985 crosses, honest next-bar-open fills,
0.68 bp round trip:

| Cell | n | Gross bp | **Net bp** | 95% CI | MDE | Holm p | Win rate | Hold | Gate |
|---|---|---|---|---|---|---|---|---|---|
| **E1** always-in, reverse on the opposite cross | 1,985 | −0.493 | **−1.173** | [−2.940, +0.662] | 2.42 | 0.202 | 30.7% | 17.8 bars | **0/7** |
| **E2** the clip's close-through-EMA9 exit | 1,985 | −0.099 | **−0.779** | [−1.858, +0.440] | 1.63 | 0.184 | 31.6% | 6.5 bars | **0/7** |

Neither cell clears a single gate, and neither is Holm-significant. The word is `UNDERPOWERED` rather than `NULL`
because the registered pass bar is "net > 0" and both intervals still contain it: 94 sessions cannot exclude a
sub-basis-point edge. What the run **does** exclude is every edge at or above **+0.66 bp/trade (E1)** and
**+0.44 bp/trade (E2)**. Gross is −0.49 and −0.10: there is no pre-cost edge for the spread to eat in either reading.

## Scored cells

Gate, as registered, per cell (all seven needed): (1) CI above zero — **FAIL** both · (2) above the C4 shuffled-bar
p95 (+0.35 / +0.33) — **FAIL** both · (3) above the C3 random-EMA-pair p95 (+2.15 / +0.09) — **FAIL** both ·
(4) both halves positive — **FAIL** (E1 −0.76 / −1.59; E2 −0.72 / −0.84) · (5) ≥ 3 of 4 instruments positive —
**FAIL** (0 of 4 in both) · (6) positive at 1.5× cost — **FAIL** (−1.51 / −1.12) · (7) Holm across the two cells —
**FAIL** (p 0.202, 0.184).

Per instrument, net bp/trade (gross in brackets): **E1** NQ −2.03 (−1.35), SPX500 −1.79 (−1.11), DOW −0.41 (+0.27),
RUT −0.49 (+0.19). **E2** NQ −0.48 (+0.20), SPX500 −0.52 (+0.16), DOW −0.48 (+0.20), RUT −1.68 (−1.00). The four
positive gross figures are all inside the shuffled-bar spread (sd 0.59–0.66).

## Controls

| Control | E1 | E2 | Reads as |
|---|---|---|---|
| C1 mirror | gross +0.493, net −0.19 | gross +0.099, net −0.58 | exactly −gross of the real rule: the accounting is symmetric |
| C2 random side (500 draws) | mean −0.656, real at 21st pctile | mean −0.674, real at 41st pctile | a random side pays exactly the spread; the rule is indistinguishable from it |
| **C3 random EMA pair** (500 draws, fast 3–30, slow fast+1–60) | mean **+0.559**, sd 1.08, p95 +2.15; **real 9/20 at the 4.8th percentile**; best draw (30, 39) **+2.63** | mean −0.498, p95 +0.09; real at the 20th pctile; best (30, 39) +0.57 | **9/20 is not special — it is near the bottom of the pairs tried.** See the reading below |
| C4 within-session shuffled bars (500 draws) | mean −0.674, p95 +0.35; real at 23rd pctile | mean −0.671, p95 +0.33; real at 44th pctile | the geometry null: the rule does the same on a path with the intraday structure destroyed |
| C5 always-long (09:33 → 16:00) | −9.78 bp per session [−27.6, +7.3] | — | the honest benchmark is also negative: indices fell across this window |
| C6 perfect foresight, same entries/exits | +15.3 bp net | — | the engine prints money when money is there |

**How to read C3, honestly.** The random-pair mean being positive for E1 is *not* evidence that other EMA pairs have
edge. The draw space reaches slow lengths of 60 on a 130-bar session, so a typical draw trades rarely and holds a long
time, and in a four-month window where every index fell, slower trend-following pairs caught the decline. That is one
trend, not an edge, and it is also why E1's gate-3 failure should not be read as "9/20 is uniquely bad". What C3 does
show cleanly is the **best-of-500 pair at +2.63 bp against a distribution with sd 1.08** — which is roughly what the
best of 500 noise draws looks like. That is exactly the object the clip's AI sweep hands back as "the most optimal
setup", and this study will not promote it (prereg §6: no length sweep, C3 is a control, nothing it finds may be
promoted).

**Concentration.** The top 1% (20 trades) carries the result in both cells. Without them: E1 **−2.96**
[−4.55, −1.41], E2 **−1.98** [−2.83, −1.11] — both CIs entirely below zero. Win rates 30.7% / 31.6%, median trades
−6.03 / −3.61 bp: many small losses, a few large wins that do not cover them.

## Bug audit (`AUDIT.json`, clean on all checks)

1. **Clock** — 09:30 New York appears at both 13:00 UTC (EDT) and 14:00 UTC (EST). All 95 cached sessions hold 130
   bars; 94 are scored per instrument because the first session's carried EMAs are cold.
2. **Bars** — a 3-minute high/low is the max/min of its three M1 highs/lows (owner's 2026-12-13 rule); `high ≥ low`
   and `high ≥ max(open, close)` everywhere. Only the wick-exit variant reads a high or low.
3. **Indicators** — EMA9 and EMA20 both match `pandas.ewm(adjust=False)` to 1e-9.
4. **The cross set, against an independent computation — this check fired and was traced.** A pandas recomputation
   over each instrument's continuous RTH series found 515 / 478 / 525 / 484 within-session crosses against the
   engine's 511 / 471 / 521 / 482 trades. The whole difference is **17 crosses printed by a session's final bar**,
   which cannot be entered (the fill would be the 16:00 close the position is being flattened at); the engine skips
   them correctly and the audit now counts them separately. Tradeable flips match the engine exactly, 0 difference on
   all four instruments.
5. **Lookahead** — honest minus optimistic fill is 0.012 bp (E1) and 0.017 bp (E2), so no part of either result lives
   inside the signal bar. Both cells enter on identical bars, as they must.
6. **NaN / dtypes / bookkeeping** — no NaN or inf in 3,970 trades; every exit after its entry; sides ±1 only.
7. **Costs** — gross − net = 0.680 bp exactly in both cells, once per round trip.
8. **Placebos behave** — C1, C2 and C6 above.

## Decomposition (`decomposition.json`, owner's rule)

| Part | Number | Reading |
|---|---|---|
| **P1 direction call** from the cross, gross: 5 / 10 / 20 / 40 bars | +0.22 [−0.61, +1.18] · −0.60 [−1.64, +0.42] · −0.45 [−1.61, +0.85] · −0.50 [−2.09, +1.34] | hit rates 48.2–49.2%, i.e. **below a coin flip at every horizon**. At 20 and 40 bars the real value is at the 5th percentile of 20 shuffled passes — worse than no structure |
| to the 16:00 close | +0.16 [−1.39, +1.82] | nothing |
| **P2 the exit** (net, same entries): E1 / E2 / fixed 5 / 10 / 20 / 40 / to close | −1.17 · −0.78 · −0.39 · −1.28 · −1.13 · −1.18 · −0.52 | unlike the VWAP rule, **no exit rescues this one**. Every time exit is negative too; the entry is the problem here, not the exit |
| **P3 cost drag** | E1 gross −0.49, cost 0.68, net −1.17; E2 gross −0.10, net −0.78 | there is no gross edge, so zero cost does not make either cell a winner |

**No reusable component.** Nothing beat both the shuffled null and zero, so by the misc-family rule there is nothing
to carry into a later prereg.

## Descriptive (not part of the verdict)

- **The two rules are genuinely different** (prereg §4f): only **357 of 1,985** 9/20 crosses (18.0%) fall within
  ±2 bars of an EMA9 × VWAP cross in the same session. The 9/20 cross also fires about twice as often (5.3 per
  session per instrument against 2.8).
- Variants, all pre-listed, none scored: optimistic fill −1.19 / −0.80; **session-reset EMAs −1.52 / −1.16** (worse
  than carrying them, as expected — re-seeding throws away the first hour); wick exit (E2 only) **−1.69**
  [−2.56, −0.71]; cost ×1.5 −1.51 / −1.12; cost ×3 −2.53 / −2.14; zero cost −0.49 / −0.10.
- E1 holds 17.8 bars (≈ 53 min) against E2's 6.5 (≈ 20 min), which is why E1 carries more variance per trade and has
  the worse MDE.

## Deviations from the prereg

None. Both scored cells, all six variants and all six controls ran as registered, at the registered draw counts, with
the registered seed. The audit's cross-count check was fixed after it fired (it was the audit's own counter that was
wrong, not the engine) and the figure it produced is reported above rather than removed.

## Limits of this run (registered in §7 and §7b)

- **94 sessions.** The MDE is 2.42 / 1.63 bp a trade, so only a large effect was findable, and a `NULL` was never
  available. That is a property of the window, registered before the run, not a reading of the result.
- **All after the 2026-08-21 lockbox cut** (QA exemption registered; no lockbox layer is touched).
- **Index CFDs, not SPY/QQQ options.** The underlying direction is the generous upper bound.
- **One window, one trend.** Every index fell across it, which is why always-long is −9.8 bp a session and why slow
  EMA pairs look good in C3.

## What this changes

- The owner's question is answered on this window: **the 9/20 cross is not the missing piece of the clip's
  strategy.** Both readings of it lose, neither beats a shuffled path, the direction call is below a coin flip at
  every horizon tested, and 9/20 sits near the bottom of 500 random EMA pairs rather than standing out from them.
- Unlike the EMA9 × VWAP rule, **no exit saves this one** — there the close-through-EMA9 exit was the damage and a
  fixed 20-bar exit was positive; here every exit tested is negative. That difference is the one new thing the study
  found.
- **What would settle it:** `ema-9-20-cross-3m-oot`, registered in the same push — the identical code path on the
  ten-year store (`--source forge --end 2026-07-25 --by-year`), ≈ 50,000 trades a cell, MDE ≈ 0.3–0.5 bp, under the
  round-trip cost, where a `NULL` is reachable. It needs the laptop clone.
