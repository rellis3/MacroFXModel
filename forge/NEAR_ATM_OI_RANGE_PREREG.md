# near-atm-oi-range — is a day with an unusually large near-expiry, near-the-money book wider or narrower than usual?

**Pre-registered 2026-12-22, before any outcome was paired with its own day.** Card Q1 of
`.claude/skills/research-director/agendas/oi-papers.md` (owner go 2026-12-22).

| | |
|---|---|
| ID / ledger id | `near-atm-oi-range` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `near-atm-oi-range` |
| Data | EURUSD, GBPUSD, USDJPY, AUDUSD, USDCAD, USDCHF, GOLD, NQ, SPX500, US30, US2000. **hist:** Databento monthly and quarterly CME options, 2021-03 → 2026-08-07, 9 markets. **own:** our nightly captures with weeklies, 2026-08-21 → 2026-12-11, 11 markets. OANDA M1 |
| Seed | `20261222` |
| Uncertainty | date-clustered moving blocks of 10 dates, B = 2000; the SE used is the larger of that and the spread of 400 time-shifted books |
| Scripts / outputs | `scripts/near-atm-oi-range/` → `analysis/output/near-atm-oi-range/` |
| Harness | own script; books from `scripts/oi-strike-cross-section/build.py` |

## 1. The claim (required)

Elms (2026, SSRN 6564078, read only through a summary) reports SPY days with high near-expiry at-the-money open interest run
about 16% wider. Our open candidate `oi-strike-cross-section-q2` says near-dated gamma is followed by smaller moves. The claim:
the near-expiry, near-the-money share of the book says something about the size of the day, in either direction, once implied vol
and recent range are known.

## 2. Why it is not already settled (required)

`oi-strike-cross-section-q2` scored the hour after a strike touch, not the day. `opex-cycle-range` scored the calendar around
expiry on indices, not how large the expiring book is. `gex-range-*` use the assumed dealer sign; this variable has no sign.
`gamma-real-iv` (null) used net gamma and the flip.

## 3. Definitions, fixed in advance (required)

- **Share** = open interest within one day-move of the 08:00 London price, expiring in 0 to 7 days, over all open interest.
  x = its percentile minus 0.5 (own: within the market's sample; hist: within its previous 120 qualifying days, at least 30).
  The coefficient is the bottom-to-top difference in log range.
- **hist** uses only days with an expiry inside a week, with a dummy for each day-to-expiry, so it compares large and small
  expiring books at the same point of the cycle.
- **Knowable when:** own = capture saved before 08:00 London (109 later captures dropped); hist = the book public before the session.
- **Outcome:** ln(high/low) from 08:00 to 22:00 London minus the mean of the same window over the previous 20 days.
- **Benchmark in the model:** market and weekday dummies, yesterday's and the last five days' range on the same scale, and
  ln(implied / 20-day realised vol). IV: the capture's own term structure (own); iv30, VIX or GVZ from the previous day (hist).
- **Data fault corrected:** QuikStrike's morning "DTE" is rounded up for index options (today's 16:00 expiry reads 1) and lands either
  side for gold. Index minus one; gold weeklies dated from the contract code (`fix_dte`).
- Highs and lows are OANDA M1 mid bars as stored, no filled bars; a window needs 80% of its minutes.

## 4. Hypotheses, expectation first (required)

Two scored cells: **hist** and **own**, full session, IV in the benchmark. Two-sided. Expectation: near zero, because implied vol
already prices expiries.

**THE GATE** (all): |estimate| ≥ 0.05, Holm p < 0.05, outside 95% of the time-shifted books, both halves the same sign → `VALIDATED`.
**THE MIRROR:** the 8 to 45 day share, same model. **NULL:** the whole interval lies inside ±0.10 (Elms's 16% is 0.148). Else `UNDERPOWERED`.

Descriptive only: without IV; 08:00-09:00 and 08:00-13:00 windows; the next session; by asset group; thirds.

## 5. Power — what this design can and cannot find (required)

From time-shifted books (no real pairing read):

| Cell | n / dates | shift sd | MDE | |
|---|---|---|---|---|
| hist | 2,747 / 682 | 0.024 | 0.067 | POWERED for a 10% or a 16% effect |
| own | 744 / 71 | 0.063 | 0.175 | **UNDERPOWERED BY DESIGN**, even for Elms's 16% |

hist has no weeklies, so it cannot speak for daily expiries on indices; own can, but not yet with power.

## 6. Multiplicity — how many cells, and the corrected bar (required)

2 cells, Holm. Everything else is descriptive and cannot promote.

## 7. What this does NOT test (required)

Direction, reactions at strikes, SPX or SPY books, 0DTE flow during the day.

## 7b. QA exemptions (only if this study is a deliberate exception)

**QA exemption:** MISALIGNED - owner rule "analysis shows all data": our own captures only begin on the lockbox date, so the own cell must use sessions after it
**QA exemption:** UNDERPOWERED - the own cell is registered as underpowered by design and will be named so

## 8. What each verdict changes (required)

Validated: a size-only near-dated read may be offered for the Options tab. Null on hist: no page may say a large expiring book widens
or calms the day, and `oi-strike-cross-section-q2` loses its support from monthlies. Own stays open until about 260 capture dates.

## Amendments

### A1 — 2026-12-22 — POST-HOC (results seen)
Audit faults, own captures only. F1: strike offsets were wrong around futures rolls (index 15-18 Sep and 14-15 Dec, FX 7-11 Sep and 7-11 Dec, by up to 2.7 day-moves); corrected
approximately from adjacent days. F2: index expiry dates now come from the contract codes, not "DTE minus one". Code: `scripts/near-atm-oi-range/audit/`. Same gate, no cell
changes verdict. The corrected numbers are the headline.
