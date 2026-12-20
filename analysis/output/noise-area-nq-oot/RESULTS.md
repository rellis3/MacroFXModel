# noise-area-nq-oot — results

Prereg: `forge/NOISE_AREA_NQ_OOT_PREREG.md` (pushed `0ebc693f8`, 2026-12-20, before any 2005-2015 outcome). Run
2026-12-20, seed 20261220, B = 2,000 week-clustered bootstrap, 200 within-day permutation draws. Script
`scripts/noise-area-nq-oot/run.py` (banked engine imported unchanged); control `control.py`; decomposition
`decompose.py` (post-hoc, descriptive). Ledger id `noise-area-nq-oot`.

## Verdict: NULL

Noise-area momentum V3 on the NAS100 CFD, 2005-01-03 → 2015-12-24 (2,756 days never used to build or choose it), at
the banked cost of 0.725 points a round trip: **net Sharpe −0.12, 95% CI [−0.72, +0.47]**; mean −0.71 bp a day
[−4.19, +2.90]; halves −0.41 / +0.19. The CI's upper end (0.47) is below the registered NULL line of 0.58 (half the
banked 1.15).

| Gate item (C1, 0.725 pt) | Number | Pass |
|---|---|---|
| (a) Sharpe above the 97.5th pct of its permutation null | −0.12 vs p97.5 −1.24 (100th pct) | yes |
| (b) mean daily net CI above 0 | [−4.19, +2.90] bp | no |
| (c) both halves > 0 | −0.41 / +0.19 | no |
| (d) at 2× cost, CI above 0 | [−10.74, −3.57] bp | no |

**At OANDA CFD spread (C2, printed beside):** Sharpe −0.48 [−1.10, +0.13], mean −2.88 bp [−6.40, +0.78]; NULL by
the same rule. 2,251 of 2,756 days had no measurable spread (OANDA history shows bid = ask before 2012) and were
charged the 2012-13 median, 1.0 point. V2 at 1× (the banked P1 cell): Sharpe −0.09 [−0.69, +0.47].

Why (a) passes while the rest fails: permuted days trade more and lose more after costs (null median −1.58), so
beating the null says the real rule chooses better than chance, not that it makes money.

## Bug audit

- **Control (the builder).** The same new day builder on the same OANDA file over the banked window (2015-12-28 →
  2026-08-21) gives V3 net Sharpe **1.10** against the banked futures 1.15 on the same days, daily correlation **0.98**
  (2,671 common days). The builder, session clock and engine wiring reproduce the banked result. `control_banked_window.json`.
- **Alignment / lookahead.** Engine unchanged (decision at the close of the check bar, held to the next check; σ14 and
  leverage from prior days). OANDA bars are open-stamped UTC, converted to New York with DST, as the banked CFD fill.
- **Data.** 250-256 full days a year; 373 median bars a day in 2005, 388 in 2006, 390 after; gaps inside the session
  carried (H = L = C), as the banked builder. Highs and lows feed only the band's VWAP (H+L+C) and the prop MAE.
- **NaN.** Scored days all have σ14 and a band at 10:00.
- **Costs.** C1 = the banked rule unchanged. It is a fixed number of index points, which matters (below).

The audit is clean, so the null stands.

## Decomposition (post-hoc, descriptive; cannot change the verdict)

| | 2005-2015 (OOT) | 2015-2026 (banked) |
|---|---|---|
| Gross Sharpe (no cost) | **0.99** | 1.44 |
| Gross mean, bp a day | **+5.86** [+2.41, +9.23] | +8.33 |
| Cost at 0.725 pt, bp a day | **6.56** | 1.58 |
| Trades (units) a day | 1.84 | 1.70 |

- **The signal itself held out of time; the cost ate it.** Before cost the rule made +5.9 bp a day with a CI above 0,
  and gross was positive in 9 of 11 years (negative 2009, 2010). A fixed 0.725 point on an index at 1,500-2,000 is
  ~4-5 bp a round trip (13.2 bp a day in 2005, 2.9 in 2015) against ~0.4 bp at today's ~21,000.
- Net by year: 2005 −10.9, 2006 −6.6, 2007 +5.6, 2008 +4.4, 2009 −8.2, 2010 −7.6, 2011 +3.5, 2012 +5.6, 2013 −3.2,
  2014 +2.4, 2015 +7.4 bp a day. 2008 is not the driver.
- Sides (gross, % of account summed): long +70%, short +91%.

This is a reusable candidate only ("gross signal persisted 2005-2015"), not a result: it was seen after the gate, and
a cost-in-basis-points re-test on these same years would be decided by numbers already on this page.

## Prop re-run with year-scale blocks (prereg §4a, descriptive)

Block 250 days, FTMO 2-step and Goat, system vs zero-edge twin (funded / EV per challenge, % of account):

| Series | FTMO 0.5% | FTMO 1% | Goat 0.5% |
|---|---|---|---|
| Banked 2015-2026 | 75% vs 17%, +5.73 vs +0.13 | **74% vs 30%, +10.92 vs +1.47** | 77% vs 19%, +2.04 vs −0.18 |
| OOT 2005-15, CFD spread | 8% vs 25%, −0.31 vs +0.72 | 17% vs 30%, +0.40 vs +1.55 | 9% vs 28%, −0.37 vs −0.08 |
| OOT 2005-15, 0.725 pt | 16% vs 22%, +0.07 vs +0.48 | 25% vs 29%, +1.03 vs +1.37 | 19% vs 25%, −0.23 vs −0.13 |

Year-scale blocks barely move the banked numbers (FTMO 1%: 78% → 74% funded). On the unseen years the system does
worse than its own zero-edge twin.

## What this changes

- `noise-area-momentum-NQ` stays a screen pass on one window that does not confirm out of time at the era's costs.
  No system we have built is a confirmed funded-account edge. A challenge bought on it is a bet on 2016-2026 repeating
  and on today's low cost per trade, not on a confirmed rule.
- The decomposition says what the remaining honest test is: a **forward record on the CFD at the live spread** (the
  rule frozen, today's costs measured, not assumed). That needs a prereg and owner go.
