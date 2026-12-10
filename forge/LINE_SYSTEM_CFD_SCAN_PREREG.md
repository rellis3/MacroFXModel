# line-system-cfd-scan: Jordan's 8-line system on CFDs (FTSE, DAX, EUR/JPY and the futures markets' CFD twins)

**Pre-registered 2026-12-09, before any CFD outcome was computed.**

| | |
|---|---|
| ID / ledger id | `line-system-cfd-scan` |
| Branch | `ccr-2e7ffad7-k3ixh5` (PR #1804) |
| Owner go | 2026-12-09: "Jordan trades both CFD and futures", "indices like S&P 500, FTSE and Dow etc and other stronger FX". The JORDAN_STEPS step D (EUR/JPY, the fourth market Jordan trades) is answered here |
| Markets (15) | Seen (on futures): GOLD, NQ, EURUSD. New: EURJPY, SPX500, US30, US2000, UK100, DE30, GBPUSD, AUDUSD, NZDUSD, USDCAD, USDCHF, USDJPY |
| Data | OANDA M1 mid (research caches), London 00:00–22:00 weekdays, IS 2021–22, OOS 2023-01-01 → 2026-12-02. Ticks: Dukascopy (as the futures scan; UK100 = GBRIDXGBP, DE30 = DEUIDXEUR, EURJPY = EURJPY) |
| Seed | `20261210` |
| Scripts / outputs | `scripts/line-system-cfd-scan/{widths_c.py,run.py}` → `analysis/output/line-system-cfd-scan/` |

## Run brief (plain English)

The same system and the same tests as `line-system-portfolio-scan`, on CFDs. Three differences:
- **Price and VWAP.** The price is OANDA's, and VWAP is weighted by OANDA tick volume, because CFDs have no exchange volume.
- **Lines.** The same calc, fitted on CFD data.
- **Costs.** Each trade pays half of the real OANDA spread at its fill minute and half at its exit minute.

This answers two questions:
1. Do the markets the futures scan picked also work as CFDs (H3)?
2. Is there a CFD portfolio, including FTSE, DAX and EUR/JPY (H4, H5)?

## Definitions (fixed now)

- **System.** `line-system-tick-3mkt` arm `base`, unchanged, run through `run.py`:
  - Jordan's 8 lines;
  - `fill_any` arm-then-retest entry;
  - VWAP ± 0.5σ_v target;
  - S2 rolling median-MAE stop, 5-tick floor;
  - flat at 22:00 London.
- **VWAP and σ_v.** Computed exactly as the futures branch of `gold-line-target-stop` `sessions()`, with OANDA tick
  volume in place of exchange volume.
- **Costs.**
  - The engine runs at zero cost.
  - Net R = gross R − (½ spread at the fill minute + ½ spread at the exit minute) / stop.
  - The spread is ask_c − bid_c from `data/m1_bidask`, which ends 2026-10-19. After that, each minute uses the median
    spread for its London hour over the file's last 90 days.
  - There is no extra slippage, because OANDA standard accounts are spread-only. This is a stated limitation:
    real stop fills can be worse.
- **Lines.** `widths_c.py`: N7_ALL shadow widths on the CFD track, with each line's base arm from
  `js/ladderV2QlikeCfdParams.json`, walk-forward, extended to 2026-12-02. A rows check against the existing CFD build is
  printed.
- **Window pick, selection and statistics.** As `line-system-portfolio-scan` §3:
  - windows 1m / 2m / 3m, picked on IS (a tie goes to 2m);
  - P_sel = markets with IS net mean > 0 and IS n ≥ 30;
  - calendar block bootstrap;
  - 20 same-year shuffles per market and window.
- **Tick coverage.** Runs with `LS_NOFETCH=1` list their missing hours, `prefetch.py` fetches them, and the run is
  repeated. Results are reported only when every market's coverage is ≥ 97%, or with that market flagged.

## Claims and gates

| | Portfolio | Gates |
|---|---|---|
| **H3** | The futures scan's P_sel markets, as CFDs, at their CFD IS-picked windows | G1–G4 of the futures prereg |
| **H4** | The CFD P_sel | G1–G4 |
| **H5** | H4 restricted to markets other than GOLD, NQ and EURUSD | G1–G4 |

**Verdicts:**
- **VALIDATED** (CFD): H4 and H5 pass, with ≥ 100 OOS trades.
- **UNDERPOWERED:** H4 passes and H5 fails.
- **NULL:** otherwise.
- **H3:** reported as "replicates" (all gates pass) or "doesn't replicate". If the futures P_sel is empty, H3 isn't run.
- **Per market (descriptive):** BH at q = 0.10 over 15.

**Guess (labelled as a guess):** EUR/JPY and the FX crosses are NULL, on spread cost, as 6E. FTSE and DAX are the
most likely to show anything, because index spreads are small relative to their stops.

## Bug audit before any verdict

- Coverage.
- OANDA bar stamping: start-stamped, no shift. Spot-check the session VWAP against hlc3 on one day.
- The spread is real on ≥ 90% of trades up to 2026-10-19.
- Mean cost in R per market against `line-system-portfolio-scan`'s futures cost.
- No session after 2026-12-02.

## Amendments

**A2 (2026-12-10, before any CFD outcome).** The DAX CFD built no widths: the common sample was 0 sessions.
- **Cause.** The pre-open-hour RV input (22:00–24:00 London) is missing on every day, because the DAX doesn't trade
  then.
- **Fix (DE30 only).** A closed market has zero pre-open RV, so the existing floor (`FRESH_FLOOR × rv`) applies: the
  missing value is filled with 0 before the floor (`widths_c.py` `de30_fresh`).
- **Result.** DE30 C widths: 1,725 sessions, 2020-01-02 → 2026-12-02. Every other symbol is untouched.
- **Futures.** FDAX stays out of the futures scan (A1). Our NT8 FDAX file covers 07:00–21:00 London only, so the Asia
  RV input is missing as well, and filling that with 0 would invent a quiet Asia session.
