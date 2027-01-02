# swing-geometry-test — results (run 2027-01-02)

Prereg: `forge/SWING_GEOMETRY_TEST_PREREG.md` (registered and pushed 2027-01-01, commit cafd8daeb, before any outcome; amendments A1 and
A2 are fault fixes, both POST-HOC, both can only lower). Scorer: `scripts/swing-geometry-test/geometry.mjs`, seed 20270101, B 2000,
20-entry-date blocks. Calls: `scripts/swing-book-replay/replay.mjs` with `FXHL=1`, engine `js/core/swingBook.js` at the prereg commit.

**Question.** Taking the swing book's own calls as given, does trade geometry (entry zone, range target, trailing stop, the full
entry + target + kill set, vol sizing) lift the net result per call over the plain trade, beyond the same geometry on a coin-flip side?

**Verdict: UNDERPOWERED** (every fresh FX arm; the kill rule K is CONTEXT).

**Answer: no arm can be shown to help. Every fresh arm on FX is UNDERPOWERED; the kill rule is CONTEXT.** The lean underneath is still
≈ 0 after costs (FX 2023-26 −0.059σ a call), and no geometry turns it positive.

## Where the highs and lows come from

FX: OANDA London-midnight daily mid bars (`<dataDir>/fxhl`, the `swing-book-net-bench` A2 fault fix; real highs and lows, no Sunday
stubs, 0 bars with high/low not containing open/close). Metals, energy, indices: Yahoo `=F` daily OHLC; the loader sets close = the next
session's open (the banked replay's convention, the same one the book uses). Inside a daily bar the order is unknown: the **honest**
order (stop before target; on an entry-zone fill bar a stop counts and a target does not) is the headline, the optimistic order is shown.
Stops fill at the stop price and targets at the target price; a gap through either is not modelled, the same for every arm.

## Headline: FX, 2023-01-02 → 2026-08-21, cost 0.03σ + financing, honest order (n = 864 calls, none dropped)

Plain trade (R0): net −0.059σ a call [−0.243, +0.166], hit 46%. R0 reproduces the book's P&L on 864 of 864 calls.

| Arm | Net a call [95% CI] | Change vs R0, d [95% CI] | MDE of d | Coin-flip twin: mean d, p | Fill | Optimistic d | Verdict |
|---|---|---|---|---|---|---|---|
| E entry zone (0.5σ limit, 3 sessions) | −0.084 [−0.215, +0.061] | −0.025 [−0.162, +0.093] | 0.182 | +0.031, p 0.97 | 76% | −0.008 | UNDERPOWERED |
| T range target (1σ × √hold) | −0.082 [−0.220, +0.074] | −0.023 [−0.129, +0.056] | 0.132 | +0.004, p 0.89 | 100% | +0.014 | UNDERPOWERED |
| M trailing stop, 2 × hold | −0.095 [−0.346, +0.227] | −0.036 [−0.159, +0.121] | 0.200 | −0.040, p 0.47 | 100% | −0.036 | UNDERPOWERED |
| G entry zone + target + kill | −0.042 [−0.169, +0.091] | +0.016 [−0.141, +0.145] | 0.204 | +0.035, p 0.71 | 72% | +0.112 | UNDERPOWERED |
| K kill rule (thesis exit live) | −0.021 [−0.232, +0.225] | +0.038 [−0.024, +0.104] | 0.091 | +0.002, p 0.03 | 100% | +0.038 | CONTEXT (already seen) |

Gates (§4), every fresh arm: d CI low > 0 **fail**; Holm-adjusted p (all 1.0) **fail**; net CI low > 0 **fail**; twin p < 0.05 **fail**;
same sign in 2010-19: T and M pass, E and G fail; d CI low > 0 at 0.06σ **fail**. The MDE of d (0.13 to 0.20σ) is four to seven times
the useful bar (0.03σ), so none of these is a NULL: the design cannot tell "no help" from "a little help".
Every computed gate fails on every fresh arm.

- **The optimistic order flatters G by 0.10σ** (+0.112 vs +0.016): almost all of G's apparent gain is the same-bar fill-then-target
  assumption the audit flagged. The honest figure is the one to quote.
- **The coin-flip twin gains too** on E (+0.031) and G (+0.035): part of what the entry zone does is a payoff shape that lifts any side,
  not the lean meeting the geometry. Gate 3 is there for this.
- `Gk` (A2's other reading: the entry order stays live after a kill) gives d +0.010 [−0.144, +0.131]; the choice does not matter.

## 2010-19 (shown; overlaps the confirm samples of the rules the book uses)

FX n = 2,831. R0 net +0.032 [−0.063, +0.121]. d: E −0.036, T +0.017, M **+0.070 [−0.004, +0.150]** (twin p 0.003), K −0.014,
G −0.046. M was the best arm in this window and it does not carry into 2023-26 (−0.036).

## Vol sizing (S), FX, Sharpe of summed daily P&L, R0 trades

| Window | S0 equal notional | S1 equal risk (1/σ) | S2 S1 × confidence | S1 − S0 | S2 − S1 |
|---|---|---|---|---|---|
| 2023-26 | −0.64 | −0.55 | −0.58 | +0.09 [−0.56, +0.75] | −0.03 [−0.30, +0.28] |
| 2010-19 | +0.41 | +0.33 | +0.40 | −0.08 [−0.40, +0.24] | +0.07 [−0.03, +0.19] |

Sizing by vol or by the book's confidence changes nothing that can be seen; neither survives Holm. Sizing cannot rescue a lean whose
calls are ≈ 0: it only rescales them.

## Shown cells (not judged; metals, energy, indices)

Metals (n 113) and energy (n 110) in 2023-26 have MDEs of 0.28 to 0.77σ: nothing there can be read. Two cells passed their own d gate:

- **Indices, range target T, 2023-26:** d +0.132 [+0.107, +0.160], twin p 0.003, MDE 0.038; 2010-19 same sign (+0.046 [−0.150,
  +0.206]). The book still loses on these calls with the target (net −0.034 [−0.308, +0.317]), and indices are watch-only. A candidate
  for its own prereg ("does a 1σ·√hold target improve index swing calls on held-out years"), **never a result here**.
- **Energy, T and G, 2023-26:** d +0.27 and +0.29, CI low just above 0, but the coin-flip twin gains nearly as much (p 0.20, 0.48):
  a payoff shape, not the lean. In 2010-19 both were negative (−0.06, −0.24).

## What this changes

- The per-asset swing pages (owner decision 2027-01-01) carry **no trade geometry**: no entry zone, target, trailing stop or sizing
  rule from this framework. Section 4 of the spec is answered "tested on 2010-19 and 2023-26, after costs: it did not help the
  platform's own lean, and the test could not see a small gain".
- No engine change. The book's lean remains a Record item with its forward record, as decided.
- The index range-target cell is listed as a candidate for a new prereg on held-out years.

## Not tested here

The lean itself (banked), a bull/bear/range/chop regime label as a lean, DAX and FTSE (no history in this data), HAR / Yang-Zhang σ,
level-based entry zones, gaps through stops and targets, live slippage.

## Audit

Bug audit (independent, code and data only) run before this verdict: one fault (honest-order fill-bar target) and one specification gap
(kill before the fill), both fixed in A2 and re-run; R0 = book on 0 mismatches after A1. Placebo: 40 random-side books through the twin
test gave near-uniform p values. Dropped: 24 of 1,359 calls (2023-26) and 39 of 4,157 (2010-19) with no futures bar on the entry night;
no FX call dropped. E and G are charged financing from the call's entry date, not the fill (≈ 0.006σ a day against them).
