# open-strike-forward: do the biggest same-day strikes, read before the open, say where the S&P goes that day?

**Pre-registered 2027-01-01, before the first forward session (4 Jan 2027). No outcome of this rule was computed.**

| | |
|---|---|
| ID / ledger id | `open-strike-forward` |
| Branch | main (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md`, `open-strike-forward` |
| Data | S&P same-day futures options: the free 15-minute capture (`scripts/ibkr-fop-capture/capture.py`, kept on the laptop and in R2 `fop_intraday/ES/`). Price: S&P 500 CFD minutes from `/api/ohlc-range` (SPX500_USD, M1: real highs and lows) |
| Seed | `20270101` |
| Uncertainty | whole-session bootstrap, B = 5000 |
| Scripts / outputs | rule: `js/optionMorning.js` (frozen, the same code the page shows); `scripts/open-strike-forward/lines.mjs` counts sessions; scorer `score.py`; `analysis/output/open-strike-forward/` |
| Harness | own script: option snapshots are outside the shared harness |

## 1. The claim
Owner, 2027-01-01, from an ASND Trading video on 31 Dec 2026: "Can it predict?" The video says the biggest put strike at the open showed where price would go and where it would finish, and that puts far outweighing calls meant a falling day.

## 2. Why it is not already settled
- `es-open-put-strike` (EXPLORATORY, 124 days): the biggest strike by **traded volume, from 10:30** was reached no more than any price as far away (-1.3 points [-7.9, +5.6]). Not the contracts already open, and not at the open.
- `oi-gold-magnet-m1` (NULL): the same design on gold. `expiry-cut-pin` (NULL): pinning in the last two hours, ten markets, SPX untested. `es-option-volume-balance` (UNDERPOWERED): an intraday trigger and a one-hour horizon.
- No study here has used same-day open interest before the open on the S&P.

## 3. Definitions, frozen
- **Reading:** `morningStrikes` on the ES snapshots stamped before 09:30 New York. Size = open contracts x gamma. Put strike: the largest at or below the future. Call strike: the largest at or above it.
- **Level on the index:** the future's price in the reading less the strike, taken from the CFD price at the reading's market time (its stamp less ten minutes).
- **Implied move (u):** the reading's at-the-money volatility x square root of (the time from 09:30 to 16:00 over a 365-day year) x the CFD price at 09:30.
- **Distance:** from the CFD price at 09:30 to the level, in u. A line with price already past it, or nearer than 0.15 or further than 1.5, is left out and counted.
- **Session:** 09:30 to 16:00 New York. Days New York closes early or is shut are left out.
- **Benchmark:** the same distance, same direction, measured from 09:30 on every **other** scored session, in that session's own u.

## 4. Hypotheses and THE GATE
| Cell | Question | Pass mark |
|---|---|---|
| H1 reach | Is the line touched before the close more often than the benchmark? Put and call lines pooled | at least **+10 points** |
| H2 finish | Is the close within 0.25 u of the line more often than the benchmark? Put and call lines pooled | at least **+10 points** |
| H3 direction | Do puts outweighing calls go with a falling day? Spearman correlation of log2(puts / calls) with the move from 09:30 to the close in u | **-0.20 or lower** |

Each needs ALL of: the mark met; its interval clear of zero after Holm over the three; the same sign in the first and second half of the sessions; for H1 and H2, the same sign on put lines and call lines alone.
The opposite sign of H3 is reported as a candidate only.

**One look:** after **195 sessions** with a reading, about mid-October 2027. Until then only the lines themselves and the number of sessions may be printed.

## 5. Power
At 195 sessions: H1 about 7 to 10 points (assumes a spread of 0.35 to 0.5 per session, a guess from the two lines being partly offsetting); H2 somewhat less, as finishing near is rarer; H3 a correlation of about 0.20.
A smaller true effect would be missed. If a gate fails: **NULL** when the interval excludes the pass mark, otherwise **UNDERPOWERED**.

## 6. Multiplicity
Three scored cells, Holm. The Nasdaq (its capture covers only about 165 points each side and holds few contracts), growth during the day, size of the biggest strike and days with puts at least double are description.

## 7. What this does NOT test
A trade with costs; whether big strikes matter beyond being round numbers; SPX options (the video's source; ours are ES); any reading after the open.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - forward record: every scored day is after the lockbox cut on purpose

## 8. What each verdict changes
- **Pass:** the page may say the line has been reached (or finished at) more than chance, with the number; a trade with costs gets its own prereg.
- **Null:** the lines stay as a map and the page says they were tested and do not forecast.
- **Underpowered:** the page says it is unproven; whether to run on is put to the owner.

## Amendments
- **2027-01-01, PRE-RESULTS** (before the first session). The scorer is written: `scripts/open-strike-forward/score.py`. It settles what section 3 and 4 left open:
  the look scores exactly the **first 195** usable sessions and can be taken once; a session needs at least 370 of its 390 minutes of price; the close is the last minute before 16:00; the intervals resample each
  session's gap from its benchmark, with the benchmark held fixed. Checked on made-up days only: it finds planted effects, and passes at most 2 of 120 cells when nothing is planted.
  The made-up days also showed a limit: if price were drawn to **one** of the two lines, H1 would barely move (half of all days carried to a line gave only +3.6 points), because it is drawn away from the other. H2 is the cell that sees that.
