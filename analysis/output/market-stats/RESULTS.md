# market-stats: results (run 2026-12-12)

**Verdict: CONTEXT** (descriptive reference; no trade, no costs). Prereg `forge/MARKET_STATS_PREREG.md` (A1 null, A2
1-minute vol clock, demote-only). 34 OANDA CFDs, M1 mid, 2016-01-04 → 2026-12-03 (about 2,700–2,830 sessions each).
Seed 20261212. Page: `market-stats.html` (data `market-stats.json`). Book: `plans/MARKET_STATS_BOOK.md`.

## Checks before reading anything

| Check | Result |
|---|---|
| Mirror: Asia either-edge touch, EURUSD | real 99.7%, null 100.0% (within 2 pts) |
| Lines join and calibration, EURUSD | open matches `forecast_history` exactly; HL p50/p75/p90 reached 50.7% / 25.8% / 10.9% |
| Control: random-walk days fed in as "real" (EURUSD, NQ, GOLD) | 0 INFORMATIVE rows on both nulls; median absolute gap 0.7 pts, p95 3.2–4.1 pts |
| Null keeps the vol clock at the opens (A2) | 30-min slots failed (null 5-min opening range 18–61% too narrow); 1-min slots fix FX (EURUSD 1.00×). Indices stay 1.15–1.20× wider at the open with matched bar sizes: a real opening drive, not a fault |
| Real day range vs the shuffled day | FX real days travel 0–9% *less* than their shuffled bars (minute-level back-and-forth); US/EU indices 2–5% *more*. Every touch rate inherits this, so a small negative gap on an FX touch rate is not a finding |

Rows: 8,594 across 34 markets and both frames. Labels: 5,865 geometry, 898 structure, 2,058 unclear, 1,773 small n.
The structure rows concentrate in a few families, below.

## 1. The trader's numbers on our data (US cash day, CFDs)

| Statistic | NQ | SPX500 | Trader (NQ/ES futures) | vs random walk |
|---|---|---|---|---|
| IB (09:30–10:30) high or low taken by 16:00 | 96.2% | 98.0% | 98.2% | geometry (null 97.8 / 98.7) |
| …opening inside yesterday's IB | 94.9% | 98.0% | "even higher" | geometry: not higher on our data |
| After one IB side breaks, the other side goes too | 22.9% | 30.4% | 28% | NQ 4 pts *below* null (unclear); ES geometry |
| Opens inside Globex: touches its high or low | 95.8% | 95.2% | 97.6% / 98.2% | geometry (null 96.1 / 94.8) |
| Globex: after one side, the other side | 26.7% | 23.3% | (≈2% as said: not supported) | NQ **structure** +6.2 pts; ES +3.2 |
| Gap above prior RTH high: trades back to it | 65.4% | 61.8% | — | NQ **structure** +6.1 pts |
| Gap below prior RTH low: trades back to it | 66.9% | 67.4% | — | geometry |
| Cash day range, median / 1σ (avg + sd) | 1.25% / 2.48% | 0.90% / 1.99% | "first σ of the daily range" | size |
| IB width, median / 1σ | 0.72% / 1.36% | 0.46% / 1.00% | | size |

So his IB and overnight touch rates reproduce within about 2 points, and they are what a random walk with the same
bars gives: they are geometry. That does not make them useless. "If the IB is open, it will very likely be filled" is
a good target rule, as he uses it. But it is not evidence that the market targets the level.

## 2. Where the market is not a random walk (families of structure rows)

Counts are markets labelled structure out of the class (FX 27, US indices 4, EU indices 2, gold 1), all the same sign.

**A. Asia is compressed, so the rest of the day runs further than Asia suggests.** Real Asia ranges are 11–23%
narrower than a random walk of the same bars (EURUSD 0.89×, gold 0.86×, NQ 0.77×). Consequences:
- After the first Asia break, the run reaches 2× the Asia range on 44% of FX days vs 33% for the null (21/27 FX), 3× on
  17% vs 8% (23/27); gold 51% vs 40%; EU indices 3× 34% vs 24%.
- On a small Asia (bottom third vs last year) the day still reaches the p50 range line 40% vs 37% (FX, 11/27),
  45% vs 35% (US indices), 50% vs 36% (gold). A small Asia is not a small day.
- Mechanism: Asia chops (it is a quiet, mean-reverting session); the move comes later. This is about Asia's width, not
  about breakouts having momentum. Asia's *direction* still says nothing about the day (`asia-day-bias`, NULL).

**B. Once the day has a shape, it tends to keep it (vol arrives in bursts).**
- At 16:00 London with 0.5–0.8 of the p50 range used, a new day high or low comes later on 56% of FX days vs 65% for
  the null (20/27); gold 56% vs 67%. Days that have been quiet stay quiet into the close more than a random walk.
- At 08:00/10:00 London with less than half the p50 range used, the day still reaches the p75 range line more often
  than random (FX 13% vs 9%, 9/27; US indices at 10:00 17% vs 11%, 3/4; gold 17–20% vs 7–10%). Quiet mornings
  can turn into big days, usually on news.
- Conditional rows like these compare days that meet the condition in each world, so they are not paired day by day;
  read them as "given this state, what happened", not as a causal effect.

**C. Line touches lean to "break and stay" more than random.**
- After the high line p75 is touched, the 22:00 close is back below it 51% (FX) vs 55% null (13/27); US indices
  42% vs 50%; p90 40% vs 50%.
- US indices: once the low line p50 is touched after 16:00 London, the p75 low line follows 34% vs 21% (4/4); gold 28%
  vs 15%. Late selling extends.
- Overall FX line touch rates sit below the null (high line p50 touched 50.0% vs 54.5%) because FX days travel less
  than their shuffled bars; the lines themselves are calibrated (50% at p50).

**D. Opening ranges: the first break tends to hold.** London IB: after the low goes first, the high is also taken
58% vs 63% (14/27 FX); London 30-minute range both sides 68% vs 73% (11/27). US cash 15-minute range both sides
52% vs 59% (3/4). The A1 null overstated this by a lot (it was a null fault, fixed in A2); what remains is the
opening drive.

**E. Everything else is geometry.** All "touches the high or low" rates of Asia, London/NY IB, Globex, opening ranges
and the prior day; prior-close revisits (FX 90%, US cash 60%); gap fills below the prior low; the trader's IB and
overnight numbers.

## 3. What this changes

- The page gives the desk one reference sheet with honest base rates for targets and stops on all 34 markets.
- The structure families are **candidates for preregs, not strategies**: A (target 2× Asia after the first break,
  which was a losing fade but untested as a follow target with costs), B (stand-aside or trail rules late in quiet
  days), C (late-day low-line extension on indices and gold). Each needs an entry, costs and a holdout.
- Two claims from the transcript are not supported here: "opening inside yesterday's IB makes the IB break more
  likely" (no difference) and "after the overnight high goes, the low goes about 2%" (it is 23–27%, above the null).

## Files

`slot1/<INST>.json` (A2 numbers, used by the page), `<INST>.json` (A1, used only for the demote rule),
`slot1/control_null.json` and `control_null.json` (controls), `results.json` (pooled by class), `run.log`,
`slot1/run.log`. Rebuild: `MS_SLOT=1 python scripts/market-stats/run.py && python scripts/market-stats/run.py && python scripts/market-stats/summarise.py`.
