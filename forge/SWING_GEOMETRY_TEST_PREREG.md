# swing-geometry-test — does trade geometry (entry zone, range target, trailing stop, kill rule, vol sizing) make the swing book's own lean pay better after costs?

**Pre-registered 2027-01-01, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `swing-geometry-test` (cells: `-E`, `-T`, `-M`, `-G`, `-K`, `-S`; one per arm below) |
| Branch | `main` (laptop session, worktree) |
| Register row | `plans/RESEARCH_REGISTER.md` → `swing-geometry-test` |
| Data | The `swing-book-net-bench` data (`C:\tmp\swing-book-data`, fetched 2026-12-11 by `scripts/swing-monitor-test3/fetch.sh`): FX with `FXHL=1` (OANDA London-midnight daily mid bars, real highs and lows: the A2 fault fix), metals / energy / US indices from Yahoo `=F` daily OHLC. Windows `2010-01-04 → 2019-12-31` (shown) and `2023-01-02 → 2026-08-21` (headline). Ends at the lockbox cut. |
| Seed | `20270101` (every script in this study) |
| Uncertainty | 20-session block bootstrap on entry date, B = 2000 (`scripts/swing-noise-stop/noise.mjs` `boot`, seed overridden to 20270101) |
| Scripts / outputs | `scripts/swing-geometry-test/` → `analysis/output/swing-geometry-test/` |
| Harness | own script: it re-walks the trade list of `scripts/swing-book-replay/replay.mjs` (the same replay the banked swing studies used) |

Owner 2027-01-01: "Can we do your suggestion but plug in historical data and see how it worked", after being told the per-asset
swing pages would carry no lean, entry, target or sizing until a test earned them (`plans/OWNER_DECISIONS.md`, same date).
The spec those pages came from asks for entry zones, invalidation, range or momentum targets, vol-driven sizing and kill criteria
on top of a swing lean. This study asks whether that geometry, applied to the lean the platform already has, would have helped.

## 1. The claim (required)

Taking the swing book's own daily calls as given (`js/core/swingBook.js` frozen at this commit, replayed point in time), each
geometry arm below changes **only how the trade is entered, exited or sized**, never its side or its day. The claim is that an arm
lifts the net result per call over the book's plain trade (next-session entry, 2.5σ stop, tested hold), by more than chance and by
more than the same geometry lifts a coin-flip side.

## 2. Why it is not already settled (required)

The lean itself is settled and is not re-tested here: `swing-book-net-bench` (UNDERPOWERED every class, FX net ≈ long hold 2023-26),
`swing-blend-test2` / `-improves` (UNDERPOWERED / NULL), `bias-engine-backtest-*` (UNDERPOWERED), `slow-bias-clock-*`, `fx-factor-*`,
`swing-engine-gap-test` (momentum ≈ 0). What has never been scored is the geometry on swing holds (evidence check 2027-01-01):
no study scores an entry zone, a range target or a trailing (momentum-continuation) stop on the book's trades. Adjacent:
`river-stops` (NULL, stop placement on M1), `swing-noise-stop` (UNDERPOWERED, stop width), `swing-monitor-test3` (CONTEXT, daily exits
vs fixed hold). The kill rule (arm K) is the book's own thesis exit, whose shadow result is **already visible** in the replay
(2023-26 +0.05σ vs the hold, 2010-19 −0.04σ): K is therefore scored but can only be CONTEXT, and it enters arm G as given.

## 3. Definitions, fixed in advance (required)

Per call: `entry` = the book's entry price, `side` = ±1, `σ` = the call's `sigmaPct` (20-day daily σ, % of price), `stop` = the book's
stop price (`stopPct`, 2.5σ ceiling or the validated noise stop), `hold` = the call's tested hold in sessions, `exitDate0` = the
session on which the plain trade's hold ends. P&L in entry σ: `side × (exit/entry_fill − 1) × 100 / σ`, minus costs.

| Arm | Rule |
|---|---|
| **R0** reference | the book's trade as replayed: fill at `entry`, stop, hold end close |
| **E** entry zone | limit at `entry × (1 − side × 0.5σ/100)`, live for the first 3 sessions of the hold. Filled when the bar trades through it (long: low ≤ limit); fill price = the limit, or the open if the open is already beyond it. Unfilled → no trade (P&L 0, counted). Same stop price, same `exitDate0` |
| **T** range target | take profit at `entry × (1 + side × σ × √hold / 100)` (one expected σ over the hold). Same stop, same `exitDate0` |
| **M** momentum continuation | no target; the stop trails at 2.5σ behind the best close since entry (never loosens), and the hold extends to `2 × hold` sessions |
| **K** kill rule | the book's thesis exit taken live (close at the last close the day the thesis input falls inside its band or flips); calls with no validated input are unchanged |
| **G** full geometry | E, then T, then K (the spec's entry zone + target + kill, together) |
| **S** sizing | not a per-call arm: the daily book return with (S0) equal notional per call vs (S1) equal risk per call (size ∝ 1/σ, the vol-driven sizing) vs (S2) S1 scaled by the book's confidence (HIGH 1, MEDIUM 0.75, LOW 0.5). Metric: annualised Sharpe of summed daily P&L, S1 − S0 and S2 − S1 |

- **Bar order inside a bar (honest fill is the headline):** if one daily bar touches both stop and target, the stop is taken. On the
  E fill bar, a stop touch in the same bar counts as filled-and-stopped. The optimistic order (target first, no same-bar stop after
  a fill) is shown beside it, never as the headline.
- **Costs:** 0.03σ a round trip plus CFD financing 1.09 pp a year on notional per calendar day held (the `swing-book-net-bench` A1
  rule); 0.06σ as the sensitivity. An unfilled E call pays nothing.
- **Classes:** FX (headline), metals, energy (book classes), US indices (watch-only: shown, not judged). DAX and FTSE have no history
  in this data (the replay runs them flat), so they make no calls and cannot be scored here.
- **Random-side twin:** for every call, both sides are walked under each arm; 2000 draws pick a side by fair coin
  (seed 20270101). p = share of draws whose class mean of (arm − R0 on the same coin side) ≥ the actual (arm − R0).

## 4. Hypotheses, expectation first (required)

- Expectation (a guess, labelled so): E and T raise the hit rate and lower the mean (they cut winners on a lean with little edge);
  M raises the mean only if the lean carries trend; none of them will clear the bar on FX because the lean itself is ≈ 0 net.
- **THE GATE (per arm, FX, 2023-26, 0.03σ, honest order):** all of
  1. d = net(arm) − net(R0) per call: block-bootstrap 95% CI low > 0, and its p survives **Holm α = 0.05 over the four fresh arms E, T, M, G**;
  2. net(arm) CI low > 0 (the arm makes money, not only less loss);
  3. random-side twin p < 0.05 (the gain comes from the lean meeting the geometry, not from the geometry alone);
  4. d > 0 in 2010-19 (same sign);
  5. d CI low > 0 at 0.06σ.
- **THE MIRROR:** the random-side twin in (3). If the geometry lifts coin-flip sides as much as the book's, the geometry is a payoff
  shape, not an edge, and the verdict cannot be VALIDATED whatever (1) says.
- **Comparative vs absolute:** if (1) passes and (2) fails, the arm is reported as "improves the book, the book still does not pay":
  the comparison stands, no absolute claim.

## 5. Power — what this design can and cannot find (required)

From the banked replay (fault-fixed): 2023-26 FX 864 calls, metals 125, energy 115, indices (watch) 255; 2010-19 FX 2,831. The banked
block-bootstrap CI on the FX book's own net mean was ±0.09σ (2010-19, n 2,825), so any absolute bar on metals or energy is
**UNDERPOWERED by design**. The paired d (same calls, two exits) has a much smaller spread; its MDE is computed from the run's own
paired CI and printed per cell (`mde = 2.8 × CI half-width / 1.96`). Useful improvement bar set here: **+0.03σ a call** (one round-trip
cost). A cell whose d MDE exceeds 0.03σ is UNDERPOWERED, never NULL. Computed before any arm is walked: only call counts.

## 6. Multiplicity — how many cells, and the corrected bar (required)

Scored cells: 4 fresh arms (E, T, M, G) × FX = 4, Holm α = 0.05. Shown cells: the same arms on metals, energy, indices, the 2010-19
window, K, and S (Holm over S1−S0 and S2−S1 separately, α = 0.05). Shown cells cannot be VALIDATED; a shown cell that would have
passed its own gate is a candidate for a new prereg, never a result. Variants counted for the trial ledger: 6 arms × 4 classes × 2
windows × 2 costs × 2 bar orders = 192 (one family).

## 7. What this does NOT test (required)

- The lean: side and day are the book's; no new inputs, no re-fit, no threshold change.
- A bull/bear/range/chop regime label as a swing lean (not tested anywhere; needs its own prereg).
- DAX, FTSE (no history in this data), gold vs silver separately (metals pooled), HAR or Yang-Zhang σ (the book's 20-day σ is used
  for every arm, so the arms differ only in geometry).
- Structural-level entry zones (swing lines, POC): E is a σ-distance zone; level studies are intraday and banked NULL.
- Live slippage beyond the cost model; intraday order inside a bar beyond the honest / optimistic pair.

## 7b. QA exemptions

**QA exemption:** MISSING_CONTROL - the control is the random-side twin defined in §3 and gated in §4 (3); the long hold is already scored for these calls in `swing-book-net-bench`.

## 8. What each verdict changes (required)

- **VALIDATED (an arm, FX):** that geometry may be shown on the per-asset pages as "tested on history", with its numbers, and a
  FORWARD row opens for it; the trade geometry section still waits for that record (owner decision 2027-01-01). No engine change
  without a plain owner yes.
- **NULL:** the per-asset pages carry no trade geometry; the spec's section 4 is answered "tested, did not help".
- **UNDERPOWERED:** as NULL for the pages; the forward record of the book is the only route to more power.
- **CONTEXT (K, shown cells):** reported, changes nothing.

## Amendments

### A1 — 2027-01-02 — POST-HOC (results seen): scorer fault fix, found by the R0 check
The scorer's own check that R0 reproduces the book's P&L call by call failed on 232 of 4,118 calls (2010-19) and 68 of 1,335
(2023-26). Cause: the scorer counted a hold in bars; `swingBook.updateBook` counts it in nights (the replay's EUR_USD calendar), so a
US holiday inside a metals, energy or index hold was one bar too long. Every mismatch was outside FX. Fix: the hold ends at the last
bar dated before night `entry + hold` (and `entry + 2·hold` for M), as in the book. Arms, gates and costs unchanged; all cells re-run.
This can only correct, never promote: the first run's FX cells were unaffected and were UNDERPOWERED on every fresh arm.

### A2 — 2027-01-02 — POST-HOC (results seen): bug-audit fixes
The independent bug audit (code and data only) found: (1) in the honest order a target could be taken on the same bar that filled the
E limit, though the touch may have come before the fill; this flattered G (FX 2023-26 d +0.033 as coded vs +0.008 fixed). Fixed: in the
honest order a target counts only from the bar after the fill (the optimistic order keeps it). (2) §3 did not say whether a kill that
comes before the E fill cancels the order; it now does (a thesis already gone is not entered), and the other reading is shown as `Gk`.
(3) A cell that passes d and Holm but fails the twin or the absolute gate is labelled CONTEXT (described, never promoted), not
UNDERPOWERED; no cell was in that case. Also noted by the audit, unchanged: E/G financing starts at the call's entry date, not the
fill (about 0.006σ a day, against E and G); 24 of 1,359 calls (2023-26) and 39 of 4,157 (2010-19) are dropped because the futures series
has no bar on the entry night (no FX call dropped). Both fixes can only lower or describe; no gate is loosened.

