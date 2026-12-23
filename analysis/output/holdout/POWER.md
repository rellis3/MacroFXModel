# Can the sealed range test pass? (2026-12-23, before it is opened; data to 2026-08-20 only)

Script: `scripts/forecast_history/holdout_power.py`. The chosen line's walk-forward form (no implied vol) and the plain line, scored on every window of N sessions
(a new window each 5 sessions, 2020-08 to 2026-08). The windows overlap, so these shares are rough.

| condition of Amendment H1 | 93 sessions (open 2027-01-04) | 157 | 220 (about 2027-07-01) |
|---|---|---|---|
| ratio below 1 | 98% | 100% | 100% |
| 1. whole interval below 1 | 64% | 83% | 98% |
| 2. smaller regime miss than the plain line | 80% | 82% | 89% |
| 3. every class at most 1.005 | 75% | 83% | 94% |
| 4. stop crossing at most 5% in every class, both sides | **15%** | 21% | 16% |
| **all four (PASS as written)** | **9%** | 15% | 15% |
| all four, with 4 failed only when the crossing rate is clearly above 5% (95% interval) | 38% | 61% | 78% |

Why 4 fails: the minimum stops were chosen as the smallest distance crossed on at most 5% of days (HOW_MUCH_SPEC), so by construction they sit just under 5%
(3.7% to 4.8% on 2020-2026), and the test asks eight such rates to stay under it at once. It also measures the stop rule, not the range line. More data does not help.

The rehearsal (`REHEARSAL.md`) showed the same thing: currency crosses 5.1% on 2017-2026. The script itself was checked: its plain line, high-low and open-high equal
`analysis/output/forecast_history` on all 7,287 shared sessions of EURUSD, EURJPY and gold, and its largest 5-minute moves match `jumps/flags_seasonal.csv` (one is a log move, the other a simple one).

**No condition has been changed.** Any change is the owner's decision and has to be written as an amendment before the opening.
