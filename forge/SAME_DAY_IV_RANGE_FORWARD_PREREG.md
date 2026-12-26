# same-day-iv-range-forward — does the price of an option expiring today improve today's range forecast, once we know it is a US news day?

**Pre-registered 2026-12-26, before any forward session existed.** Owner 2026-12-26: "Yes" to registering the follow-up, with no change to the live lines.

| | |
|---|---|
| ID / ledger id | `same-day-iv-range-forward` |
| Branch | `main` (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` → `same-day-iv-range-forward` |
| Data | Nine markets: EURUSD GBPUSD USDJPY AUDUSD USDCAD GOLD NQ SPX500 US2000. Scored sessions from 2026-12-28 only; earlier captures (2026-07-31 → 2026-12-22) are training rows |
| Seed | `20261228` |
| Uncertainty | session-block bootstrap, all markets kept together, block 5 sessions, B = 5000 |
| Scripts / outputs | `scripts/same-day-iv-range-forward/score.py` (frozen) → `analysis/output/same-day-iv-range-forward/` |
| Harness | own script: the shared harness has no option term archive |

## 1. The claim
The at-the-money straddle of an option expiring today is the market's own price for today's move. Our lines use realised volatility and a roughly 30-day option figure, so they may miss what is priced for one day.

## 2. Why it is not already settled
Never tested (evidence check 2026-12-25). Nearest: `iv-forecast`, `iv-ladder`, `iv-ladder-gold`, `forecast-pick` (validated, 30-day or at least 5 days to expiry); `vol-curve-front` (validated, 9-day VIX);
`one-range-forecast` (null, 9-day VIX flags on top of 30-day); `vts-o1-realised-vs-implied` said 30 days is the wrong tenor for one day and stopped for lack of short-dated data.

**The exploratory look (2026-12-25, sessions to 2026-12-22, not registered).** 45 scored sessions: +8.5% [2.4, 15.8] without news flags; +5.7% without 10 December (US CPI); +3.3% [-0.2, 7.0] with news flags in both
models. The independent audit found no lookahead or alignment fault, and one small one: the 30-day figure was about 3% too high on Mondays (corrected here). The frozen script on the same period, with the correction, news flags and
the forecasts stamped late put back in: **+5.2% [-0.4, +9.9]** on 55 sessions. Those numbers chose this design, so they count for nothing in the verdict.

## 3. Definitions, fixed in advance
- **Outcome**: log of the high-low range, 00:00-22:00 London, as % of the open, mid M1 bars.
- **L**: log of the stored live median range for that date (`ladder_flat.hl_p50`). It uses completed daily bars, so a same-day recomputation before 22:00 is allowed; any leak favours this baseline. If the live line's method changes, the study keeps reading the stored line and says so.
- **M**: log daily vol from the expiry nearest 30 days (20-45), total vol / sqrt(days from settlement to expiry).
- **S**: log total vol to the expiry on the session date, Black-76 on the archive's strike, future and straddle. Two expiries on the day: the larger straddle.
- **News flags** (in both models): any US flag in the stored forecast; and CPI, NFP or FOMC rate.
- **Baseline** = market intercepts + L + M + flags. **Test** = baseline + S. One slope across markets, least squares, refitted before each session on all earlier sessions.
- **Knowable when?** S is the previous evening's settlement. Our capture usually lands about 06:30 London, so this is a test of the information, not of a midnight line. The range still to come after 07:00 is reported beside it.
- **Dropped**: stale captures, no expiry that day, no stored forecast, under 600 minute bars, or a capture quoting the wrong product (USD_JPY on 2026-08-19 held GBP/USD data).
- **Score**: cut in squared log error, baseline to test, %. One look: the first 200 forward sessions, on or after 2027-10-01. If 2027-12-31 passes first, score what exists.

## 4. Hypotheses, expectation first
| # | Question | Expectation |
|---|---|---|
| a | S cuts the error of a baseline that knows the news day | Positive but smaller than the exploratory figure |
| **GATE** | All four: G1 95% interval above 0; G2 both halves above 0; G3 above 0 without the best three days; G4 the previous session's S in place of S has an interval reaching 0 and under half the gain | |
| **MIRROR** | None for a range question; G4 is the control | |

**Verdict**: all gates → VALIDATED. Otherwise NULL if the top of the interval is below 5%, else UNDERPOWERED.

## 5. Power
Exploratory daily loss differences, recentred to a planted gain and resampled in 5-session blocks (300 runs a cell); G1 only.

| Sessions | true 3% | true 4% | true 5% |
|---|---|---|---|
| 120 | 35% | 56% | 77% |
| **200** | 48% | 77% | **92%** |
| 250 | 62% | 86% | 96% |

MDE at 200 sessions is about 4.2% against a 5% bar: POWERED for 5%, not for 3%. The spread comes from 55 sessions of one autumn, so it is itself rough.

## 6. Multiplicity
One scored cell. Each market, non-news days, no news flags, flags alone and the range after 07:00 are descriptive; markets are read with BH q 0.10 and are never a result.

## 7. What this does NOT test
Direction, any trade or its costs, the intraday option captures, the p75 or p90 lines, or whether the live line should be rebuilt.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - forward study: every scored session is after the 2026-08-21 cut on purpose, and none existed when this was registered

## 8. What each verdict changes
- **Pass** → bank it, then ask the owner about a morning layer on the range read. Nothing goes live from this file alone.
- **Null** → bank it; the 30-day figure plus news flags is enough for the day.
- **Underpowered** → bank it and say how many more sessions would settle it.

## Amendments
None.
