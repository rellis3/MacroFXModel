# priced-in-rerun — does a decision the 2-year had already repriced for run a narrower decision day, once the lead-up window stops at the day before?

**Pre-registered 2026-12-27, before any outcome was computed.** Seen before registering: the banked `priced-in`
result (S6, run 2026-09-17) and the audit's description of the fault. Not seen: any outcome of the definitions below.

| | |
|---|---|
| ID / ledger id | `priced-in-rerun` (register row). Re-banks the existing ledger id `priced-in` |
| Branch | `main (laptop)` |
| Register row | `plans/RESEARCH_REGISTER.md` → `priced-in-rerun` |
| Data | FOMC decision dates from `js/fomcHistory.js`, 2016-01-27 → 2026-08-21; FRED `DGS2`; OANDA NY-close D1 (`fetchD1`) for EUR/USD, USD/JPY, XAU/USD, SPX500. Cut at the lockbox, 2026-08-21 |
| Seed | `20261227` |
| Uncertainty | as registered (MARKET_SENSE_TESTS S6): bootstrap over meetings, drawn independently within each tercile, B = 2000 (was 1000) |
| Scripts / outputs | `scripts/priced-in-rerun/` → `analysis/output/priced-in-rerun/` |
| Harness | own script: the S6 block and the table builder of the registered `analysis/market_sense_studies.mjs`, changed only where §3 says |

## 1. The claim

Unchanged from `MD files/MARKET_SENSE_TESTS.md` S6: "it is priced in". A decision the front end has already
repriced for moves markets less on the day.

## 2. Why it is not already settled

`priced-in` was banked NULL on 2026-09-17. The 2026-10-31 code audit graded it BUG and reopened it
(`VERDICT_AUDIT.csv`, row `priced-in`; `AUDIT_other.md` item 3): the lead-up was
`|us2y(decision day) − us2y(t−20)|`. `DGS2` for the decision day is the close after the 14:00 ET announcement, so the
"prior repricing" feature contained the decision-day move it was meant to precede. A decision that surprised the
2-year was sorted into the "already repriced" tercile.

Nearest entries: `priced-in-direction` (a different question: direction, on intraday reactions), `surprise-size`
(release size against range), `cb-tone-direction`. None measures the lead-up cleanly against the decision-day range.

## 3. Definitions, fixed in advance

Everything is as registered except the three numbered changes.

- **Population**: every FOMC decision day from 2016-01-27 with a bar on that date in the instrument.
- **Feature (change 1)**: `pre` = |DGS2(t−1) − DGS2(t−21)| in basis points, where t is the decision day's bar and
  t−1, t−21 are counted in the instrument's own bars (DGS2 forward-filled onto bar dates, as registered). Twenty
  sessions of repricing ending the day before the decision.
- **Outcome**: `day0` = decision-day (high − low) ÷ ATR14 of the prior bar. Unchanged.
- **Test**: top tercile of `pre` minus bottom tercile, per instrument. Unchanged.
- **Sample end (change 2)**: decision days ≤ 2026-08-21.
- **Bootstrap (change 3)**: B = 2000, seed 20261227. Same resampling scheme.
- **Bars**: OANDA daily bars closing 17:00 New York, built by `fetchD1`. Highs and lows are the broker's own.

## 4. Hypotheses, expectation first

| # | Question | Expectation |
|---|---|---|
| a | Top tercile of prior repricing → narrower decision day? | None stated. The banked differences were −0.11 to +0.07 ATR with intervals across zero, on a feature that included the decision day |
| b | The opposite sign (more repricing → wider day) | Reported as measured |

**Pass bar (as registered):** top-tercile range lower by ≥ 0.10 ATR with the 95% interval below zero.

**Verdict rule for `priced-in`:**
- **VALIDATED** if at least one instrument passes the bar and passes Holm at 0.05 across the four instruments
  (two-sided bootstrap p), and no instrument shows the opposite sign with an interval above zero;
- **NULL** if, on all four instruments, the lower end of the 95% interval is above −0.10 ATR (the claimed effect is
  ruled out everywhere);
- **UNDERPOWERED** otherwise.

**Checks that can fail the result, all printed with pass or fail:**
1. **Alignment control.** Mean `day0`-style range at bar offsets −1, 0 and +1 around the decision. The decision day
   (offset 0) must be the widest of the three on at least three of the four instruments. If not, the bars are not
   aligned to the decision and the result is not interpretable.
2. **The audit's point, shown.** Correlation between the old feature and the new one, and how many meetings change
   tercile. Descriptive.
3. **Both halves.** The sign of the difference in each half of the sample (split at the median meeting date), for
   any cell that passes.
4. **Mirror.** The same test with the lead-up shifted a further 20 sessions back (t−41 to t−21), which should carry
   less information about the decision. Reported beside the main cells; a pass on the mirror as large as the main
   cell counts against a VALIDATED.

## 5. Power

From the banked run's intervals; no new outcome computed.

| Cell | Planned n | Interval half-width in the banked run | MDE (≈ 1.43 × half-width) | Pass bar | Verdict |
|---|---|---|---|---|---|
| each instrument, top minus bottom tercile | about 85 meetings, 28 per tercile | about 0.22 ATR (EUR/USD: −0.11 [−0.32, +0.11]) | about 0.31 ATR | 0.10 | UNDERPOWERED by design |

The design can find a difference of about 0.3 ATR and cannot find 0.10. A NULL therefore needs the interval itself
to exclude −0.10 on all four instruments, which the banked half-width makes unlikely. This is registered knowing
that: the banked entry says "null" on a feature that was wrong, and the honest word after the fix has to come from
the interval, not from the old label. The sample cannot be made longer; there are about eight meetings a year.

## 6. Multiplicity

Four instruments, one horizon, one feature: 4 cells, Holm at 0.05. The mirror's 4 cells and the offset control are
descriptive.

## 7. What this does NOT test

- Direction on or after the decision (`priced-in-direction`).
- Pricing measured from fed funds futures or OIS, which is the cleaner measure of "priced". The 2-year change is the
  registered proxy and is kept.
- Other central banks, intraday windows, or the week after.
- It does not change the bar date labelling of the registered loader; the alignment control is there to catch it.

## 8. What each verdict changes

- **VALIDATED**: the entry and the desk line say a repriced decision runs a narrower day, with the size.
- **NULL**: the entry stays null and loses its "reopened" caveat.
- **UNDERPOWERED**: the entry is demoted from null. Lessons stop saying prior repricing "does not" calm the day and
  say it is too small a sample to tell; the fact that decision days run about a third wider than a normal day is a
  separate description and stays.

In every case the lessons, slide decks and classes that quote `priced-in` are rewritten to the new entry.

## Amendments

### A1 — 2026-12-27 — POST-HOC (results seen)

The as-registered run came back UNDERPOWERED (kept in `analysis/output/priced-in-rerun/results_as_registered.json`),
and its registered alignment control failed on 3 of 4 instruments. The bug audit checked the bars against hourly
candles: they are aligned (a bar dated D runs 17:00 New York on D−1 to 17:00 on D and contains the 14:00 decision).
The control fails because the session after the decision is as wide or wider, not because of a dating fault. §4 said
a failed control makes the result not interpretable; the script did not enforce that. Three fixes:

1. A failed alignment control gates the verdict: nothing but UNDERPOWERED can be banked on it.
2. `fetchD1` returns weekend-dated stub bars, which shifted t−21 and deflated ATR for a few 2019 meetings. Fix: bars
   dated Saturday or Sunday are dropped.
3. The lead-up was an unrounded float compared with the cut-points, so ties at 7bp and 15bp were split by float
   noise. Fix: the lead-up is rounded to whole basis points.

The control as registered was too strict a test of alignment: it assumed the decision day would be the widest of the
three, and a 14:00 decision leaves three hours of its own bar. That is recorded as a design fault of this prereg, not
explained away. Being post-hoc, the corrected run can describe or demote only.
