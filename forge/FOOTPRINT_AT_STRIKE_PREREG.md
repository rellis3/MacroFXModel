# footprint-at-strike: when price reaches a big same-day option strike, does futures flow against the move say it will hold?

**Pre-registered 2027-01-01, before the first forward session (4 Jan 2027). No outcome was computed.**

| | |
|---|---|
| ID / ledger id | `footprint-at-strike` |
| Branch | main (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md`, `footprint-at-strike` |
| Data | S&P (ES) and Nasdaq (NQ), sessions from 4 Jan 2027. Options: the free one-minute capture (`scripts/ibkr-fop-capture/minute.py`), timed by the market, not by arrival. Futures trades: the NinjaTrader recorder's one-minute day files (`footprint/days/`), side from the bid and ask at each trade. Price: the same futures trades |
| Seed | `20270101` |
| Uncertainty | whole-day bootstrap, both markets of a day drawn together, B = 5000 |
| Scripts / outputs | `scripts/footprint-at-strike/`, `analysis/output/footprint-at-strike/` (scorer to be written before the look, from this file) |
| Harness | own script: option minutes and footprints are outside the shared harness |

## 1. The claim
Owner, 2027-01-01, on reading the futures footprint with the same-day option strikes. The usual reading: price arrives at a strike, sellers hit it (or buyers lift it) hard, the strike does not give, so it holds.
Does flow **against** the arriving move, at the strike, raise the chance that the strike holds?

## 2. Why it is not already settled
- `orderflow-lead` and `orderflow-lead-aggressor` (NULL): flow does not lead price in general, no level involved.
- `footprint-absorption` (NULL): heavy flow against a bar's own close, no level involved.
- `delta-at-line-against-hidden` (UNDERPOWERED): the nearest. Flow against the move at a **forecast** line, EURUSD and USDJPY, +7.8 points on 98 signals.
- `wall-placebo`, `oi-strike-cross-section` (NULL): strikes alone hold no better than other prices. No flow in them.
No study here has read futures flow at an option strike.

## 3. Definitions, frozen
- **Big strike:** at each minute, the three strikes with the most same-day option size so far today (contracts traded x gamma, calls and puts added), within 40 points of price on ES and 160 on NQ.
- **Touch:** a one-minute close within 1.5 points (NQ 6) of a big strike, after a close at least 7.5 points (NQ 30) away from it that day. The strike must be big at the minute **before** the touch.
  First touch of each strike each day, 10:00 to 15:20 New York. The side price came from is the side of that earlier close.
- **Flow (x):** futures contracts bought less sold, over all contracts traded, in the touch minute and the four after it, at prices within 2.5 points (NQ 10) of the strike. Signed so that **positive is against the arriving move**.
  Fewer than 200 contracts (NQ 60): not read, counted as missing.
- **Decision time:** the end of the fifth minute. If either barrier below was hit before that, the touch is left out and counted.
- **Outcome (y):** from the next minute, which comes first: price 6 points (NQ 24) back on the side it came from (**hold**), or 6 points (NQ 24) through the strike (**break**). Measured from the strike, on trade
  highs and lows. Both in one minute: a break. Neither by 15:55: left out and counted.
- **Move already made (c):** the strike to the price at decision time, signed the same way, in barrier units.

## 4. Hypothesis and THE GATE
**H1:** the hold rate when x is above its median, less the hold rate when x is below it, after taking out c and the market (linear regression of y on the above-median flag, c, c squared and a Nasdaq flag). Medians
are per market, over all scored touches.

A pass needs ALL FOUR:
1. the difference is at least **+10 points** and its 95% interval is above zero;
2. it is above zero in the first half and the second half of the sessions;
3. it beats the **placebo**: the same rule at prices that are not strikes (each big strike moved by 12.5 points on ES, 50 on NQ, away from the nearest 25 and 100), 95% interval of the gap above zero;
4. it is above zero on each market alone.

**The mirror**, flow against the move saying the strike will **break** (-10 points, same conditions), is read from the same interval and reported, as a candidate only.

**One look:** after **195 sessions** with both markets recorded, about mid-October 2027. No peeking before: until then only counts of sessions and touches may be printed.

## 5. Power
Touch rate counted on the 124 days of ES options already held, **with no outcome read**: 2.75 first touches a day (8% of days have none). Nasdaq is assumed the same, and as half independent of the S&P; both are
guesses. That gives about 800 effective touches at 195 sessions, before those left out.

| Effective touches | Smallest difference seen 80% of the time |
|---|---|
| 400 | 14 points |
| 600 | 11 points |
| 800 | 10 points |

Gate 3 needs more than this, so a true effect of 10 points may still not pass. If a gate fails: **NULL** when the interval of H1 ends below +10 points, otherwise **UNDERPOWERED**.

## 6. Multiplicity
One scored cell. Everything else (each market, time of day, calls or puts, size of strike) is description.

## 7. What this does NOT test
A trade with costs; the full order book (empty for these markets in our recorder); gold and FX; open-interest walls; which strike price goes to; big single prints.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - forward record: every scored day is after the lockbox cut on purpose

## 8. What each verdict changes
- **Pass:** the live gamma chart may say that flow at a strike has tested support, and a trade with costs gets its own prereg.
- **Null:** the futures flow switch stays as a picture, and its note says this was tested at strikes too.
- **Underpowered:** the note says it is unproven; whether to run on is put to the owner.

## Amendments
