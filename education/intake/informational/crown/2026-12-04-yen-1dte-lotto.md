# "Short-dated upside in yen futures": the $250 one-day lotto ticket

| | |
|---|---|
| Lane / source | informational / crown |
| Speaker(s) | NC = Nicholas Crown |
| URL | https://www.facebook.com/share/r/1KqJ1CEiUB/ |
| ReelScribe id | j5712v0rr9x5peck3ws8hygzj58kfrk4 · 30 s |
| Recorded | posted 2026-12-03 18:06 UTC (Thursday), the day before November payrolls (Fri 4 Dec, 13:30 GMT) |
| Processed | 2026-12-04 (owner pasted the link: "transcribe, analyse, store and verify if true") |

## Lesson
A one-day option on yen futures (CME, ¥12.5m a contract) costs a few hundred dollars because it has one day of time
value, not because it is mispriced. NC suggests buying yen upside (a bet that USD/JPY falls) the day before payrolls,
with USD/JPY near 161 and Japan warning it may intervene. He calls it a lotto ticket with "your hand on the scale".
The truthful parts are the mechanics and the setup. The part that would make it a trade, that the odds favour the
buyer, is not shown, and the usual evidence on event options points the other way.

## Approach
- **Question**: framed as cost (dollars at risk), not price (implied vol against the likely move).
- **Evidence**: the calendar ("headline-driven two days") and, implicitly, one-sided intervention risk.
- **Kill rule**: none stated. The size is the risk control: you can lose $250 and no more.
- **Habit worth keeping**: cap the loss on an event bet by buying the option instead of holding spot. **Habit to avoid**:
  judging an option cheap by its dollar price. A one-day option is always cheap in dollars.

## Claims (verified 2026-12-04)
| # | Claim (speaker) | Type | Verdict |
|---|---|---|---|
| 1 | "This stuff is usually so expensive the average person can't buy it" (NC) | mechanism | **MISLEADING.** An option's price scales with roughly √time. At ~10% vol a one-month at-the-money yen call is about 0.4 × 0.10 × √(1/12) × $77,600 ≈ **$900**; a one-day one is about √21 ≈ 4.6 times cheaper. Short-dated yen options are always cheap in dollars. Being cheap in dollars says nothing about value. |
| 2 | "Right now there is a 1 DTE option available… you basically just risk 250 bucks per option" (NC) | mechanism | **TRUE, but not special to now.** CME lists weekly yen options expiring every weekday (Monday to Friday series, European exercise, ¥12.5m, $12.50 a tick), so a one-day option exists on most days. $250 is 20 ticks = 0.000020 $/¥, 0.32% of the futures price (~0.006211 at USD/JPY 161). If at the money, that implies about **13% annualised vol** for the day (0.0032 / 0.4 × √252), above a typical USD/JPY level of about 9–11%: the event premium is already in the price. Break-even for an at-the-money buyer is USD/JPY about **0.5 yen lower** (≈52 pips) by expiry (09:00 CT Friday, 90 minutes after payrolls). |
| 3 | "We are approaching one of the most headline-driven two days in dollar yen" (NC) | context | **TRUE as a setup** (a date, not a score): Thursday–Friday 3–4 Dec 2026. USD/JPY traded near 161, a 20-month dollar high, into Friday's payrolls. Finance Minister Katayama said Japan is ready to take "decisive action" in FX. A joint US–Japan intervention in September pushed the pair toward 150. A December BoJ hike is seen as priced, and the Fed meets next week. |
| 4 | "Kind of like a lotto ticket, but your hand is kind of on the scale tipping it just a little bit in your direction" (NC) | trading | **UNVERIFIED and doubtful.** The asymmetry is real: intervention only ever moves USD/JPY down, by several yen. But the market knows that. Event days are priced with a higher implied vol (claim 2), and USD/JPY risk reversals usually charge more for yen calls than for yen puts. For the buyer to have an edge, the chance of a 0.5+ yen fall by Friday morning has to be above what the 13% vol already pays for. Nothing on file says it is. Across asset classes, short-dated and event options are on average overpriced (the variance risk premium; see the Theory Lab lesson on the variance risk premium). The desk's own variance-risk-premium tests are on direction and range, not option P&L. |

**Screened:** `evidence_map "yen JPY event options lottery variance premium"` returned 0 entries. Nearest on file:
`yen-funding-squeeze-usdjpy` UNDERPOWERED, `overnight-hold-usdjpy` UNDERPOWERED, `event-vol-ramp` UNDERPOWERED
(NQ/SPX: the pre-event ramp in front-month implied vol adds about +0.03 to +0.04 SD of range, not shown), and
CROWN_WATCH 2026-09-18 (USD/JPY and intervention, which added the `dxy-usdjpy` link). No test of FX event-option P&L exists.

## What we could learn
- **Price options in vol and break-even, not dollars** (ALREADY DO in the vol pages). Worth one line in the Theory Lab
  options lessons: "a one-day option is cheap because it is short, not because it is good value".
- **One-sided jump risk is a real reason to buy optionality**, but only if the jump is not already priced. The desk
  has no FX risk-reversal record to check that.

## Research ideas
Not carded: the question ("does USD/JPY's realised payroll-day move beat CME's implied one-day move, and more so near
intervention levels?") needs implied vol for each event. Our CME implied-vol archive (`analysis/output/iv_term/iv_term_daily.csv`)
only starts on 2026-07-30, about four payroll days. Park it until the archive holds at least 30 payroll days (~2029),
or until a licensed CVOL history is available.

## Routes
- **Knowledge** → `education/knowledge/vol.md`: why a one-day option is cheap in dollars, and how to turn a premium
  into implied vol and a break-even move.
- **Call** → `MD files/CROWN_WATCH.md` (Calls to score): long one-day yen upside into 4 Dec payrolls. Score after the
  09:00 CT Friday 4 Dec expiry. It counts as a hit only if 6J futures settle above the call's strike plus 0.000020
  (for an at-the-money strike: USD/JPY about 0.5 lower than when it was bought on Thursday).
- **Reasoning** → Approach above: buying a defined-loss option instead of holding spot is the sound part.
- **Test**: not carded (the data starts 2026-07-30, see above).

## Quotes
- [7.6] "this stuff is usually so expensive the average person can't buy it"
- [11.1] "right now there is a 1 DTE option available, and you basically just risk 250 bucks per option"
- [17.4] "we are approaching one of the most headline-driven two days in dollar yen"
- [23.2] "It's kind of like a lotto ticket, but your hand is kind of on the scale tipping it just a little bit in your direction"

Sources for the checks: CME Chapter 253A (weekly yen options, Monday to Friday series) and the CFTC filing listing them;
FXStreet, Investing.com and Commerzbank coverage, 3–4 Dec 2026 (USD/JPY ~161, Katayama, the September intervention).
