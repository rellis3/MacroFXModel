# es-strike-concentration: when buying or selling piles up at one S&P strike, does price then move towards it or away from it?

**Pre-registered 2026-12-30, before any outcome was computed.** Only event counts and the spread of wrong-day prices had been read.

| | |
|---|---|
| ID / ledger ids | `es-strike-concentration`; banked as `es-strike-bought` (S1) and `es-strike-sold` (S2) |
| Branch | main (laptop), first pushed on `research/es-strike-concentration` so the live site is not restarted for a rules file |
| Register row | `plans/RESEARCH_REGISTER.md`, `es-strike-concentration` |
| Data | Databento ES option trades owned already, expiring the same day, 29 Jun to 23 Dec 2026, 124 days. Price: OANDA SPX500 M1 mid |
| Seed | `20261230` |
| Uncertainty | whole-day bootstrap, B = 2000; every outcome ends the same day |
| Scripts / outputs | `scripts/es-strike-concentration/`, `analysis/output/es-strike-concentration/` |
| Harness | own script: signed option trades by strike are outside the shared harness |

## 1. The claim
Owner, 2026-12-30: which way price goes should follow from the concentration of buys and sells. Mechanism: dealers on the other side hedge, and the pressure gathers
around the busy strike. **S1:** strikes where BUYING piles up. **S2:** strikes where SELLING piles up. Does price move towards or away over the next hour?

## 2. Why it is not already settled
`es-option-flow-close` (null) and `es-option-volume-balance` (underpowered) added all strikes together, on these same days. No study has looked at traded volume strike by
strike. `expiry-cut-pin`, `oi-gold-magnet-m1`, `oi-max-pain` and `wall-placebo` (all null) used open interest. The days are not new, but this question was never asked of them.

## 3. Definitions
- **The owner's point, built in:** price touching a strike makes it trade, so a whole-day view would "find" that price goes to busy strikes. Every event uses only the half
  hour before it.
- **Checkpoints:** 10:00 to 15:00 New York, every 30 minutes. Trades from the 30 minutes before.
- **Eligible strike:** 0.10 to 0.75 of the day's sigma from price, and price not within 2 points of it (minute closes) in those 30 minutes.
- **Piled up:** its share of the eligible volume is at least 3 times the usual share for the same distance, side, time of day and roundness (100s, 50s, 25s, other) over the
  previous 20 sessions (10 to start), and at least 100 contracts traded.
- **Bought / sold:** calls and puts together, (buyer-led less seller-led) / total at least +20% / at most -20%. One of each per checkpoint, the most unusual.
- **Outcome:** move over 60 minutes from one minute after the checkpoint, TOWARDS the strike = positive, in units of the day's forecast sigma.
- **Control:** same events on another day's prices, whole days shuffled, 2,000 times.

## 4. Hypotheses and THE GATE
Two-sided: towards or away. Each judged alone; a pass needs ALL SIX, in the direction found:
1. beyond 98.75% of the shuffles (2.5% per test, two-sided); 2. 95% interval clear of zero; 3. both halves the same way; 4. same way after removing the last half hour's move,
the move since the open and the move since the previous close; 5. same way without its three best days; 6. above zero after 0.75 points of cost.

Expectation: none stated. **The mirror** is the other direction, and it is in the test.

## 5. Power (wrong-day prices only)
| Cell | Planned n | Noise sd | MDE | Bar | |
|---|---|---|---|---|---|
| S1 | 310 events, 107 days | 0.011 | 0.034 | 0.05 | POWERED |
| S2 | 425 events, 111 days | 0.010 | 0.029 | 0.05 | POWERED |

0.05 is about 4 index points. The run restates the MDE with the larger of the shuffle and bootstrap errors. If a gate fails: **NULL** when that MDE is within the bar and the
whole interval lies inside plus or minus 0.05, otherwise **UNDERPOWERED**.

## 6. Multiplicity
Two scored cells, Bonferroni. Described only: 30 minutes and to the close; busy strikes whatever the side; the whole-day HINDSIGHT version, run on purpose to show the skew;
and when a strike's trading happens relative to price first reaching it.

## 7. What this does NOT test
Who the dealer is; whether price stops or turns AT the strike; later expiries; SPX or SPY options; how big the day is.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12): option trades were never fitted on any date and the lockbox guards other layers

## 8. What each verdict changes
- **Pass:** "validated in sample" only, then a forward record on the free one-minute capture. No desk change.
- **Null:** the desk does not present a busy strike as a target. No more data is bought for it.
- **Underpowered:** said with the size that could still be hiding. No purchase is proposed.

An independent bug audit runs before any verdict is reported.

## Amendments

### A1 - 2026-12-30 - POST-HOC (results seen)
The run broke one of its own rules in a small way: the gap between the option strikes and the index was a whole-day median, not one known at the checkpoint (typically 0.3
points out, 2.9 at most), and 14 and 15 Jul used the 16 Jul sigma. The audit re-ran it with gaps known at the time; both verdicts stay NULL. Both sets of numbers are in RESULTS.md.
Not said above: strategy (multi-leg) trades are left out.
