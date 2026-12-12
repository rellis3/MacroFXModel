# Multiverse engine: results of the pre-registered checks

Prereg: `forge/MULTIVERSE_ENGINE_PREREG.md`, with amendments A1 to A5.

The checks ran on the laptop on 2026-12-12, on the registered M1 libraries:
- 34 markets (NZDCHF has no M1 file);
- sessions from 2016-11 to 2026-10-19;
- Q3 and Q4 scored from 2023-01-02 to 2026-08-21.

Everything ran at below-normal priority.

| Check | Verdict | Number |
|---|---|---|
| **Q1** realism: do the made-up histories pass for real? | **FAIL** | Detector AUC < 0.60 on 71% of markets (need 80%). The \|r\| ACF lags 1-5 sit inside the real band on 100%. |
| **Q2** oracle: does the lie detector work? | **PASS** | Clean false-alarm rate 3.8% (band 2-9%). A leaky harness is caught 100% of the time. An injected effect of 0.10 is recovered within 25%, at power 1.00. |
| **A2** noise floor (recorded before Q4) | recorded | Clock against clock: +0.03% [+0.01%, +0.05%]. The MDE (about 0.02%) is far below the +1% bar. |
| **Q3** calibration: is the 90% band right 90% of the time? | **PASS** | 90.2% pooled (band 87-93%). By market, 88.4% (UK100) to 91.8% (CADJPY). |
| **Q4** skill against a clock, remaining range | **PASS** | CRPS skill +6.4% [+4.9%, +8.1%]. Positive on 34/34 markets, in both halves (+5.5% / +7.2%). |
| Q4 side read: 22:00 close | (not a gate) | +0.42% [+0.26%, +0.62%]. Positive on 33/34 markets. |
| Q5 forward | running | Scored every evening on the live server. |
| Q6 book river, Q7 chosen path | running | Forward, 60 sessions each. |

## What this means

**The live river (Q3 + Q4): VALIDATED for width.**

Conditioning on today's volatility state, the range used so far, the calendar and the weekday forecasts the rest of today's range better than a plain clock on every market. The clock gets the same past sessions, scaled to today's sigma, with equal weights.

- **Indices gain most:** SPX500 +11.1%, NQ +9.6%, DE30 +8.8%.
- **USD/JPY:** +9.0%.
- **Crosses gain least:** NZDCAD +2.9%, GBPCAD +3.1%.
- **The 90% band is calibrated.**

The gain on the 22:00 close is small: +0.4%, from width alone, because the river is symmetric. It says how far the market can still travel, not which way.

**The benchmark is the clock, not our other range forecasters.** Beating the QLIKE / HAR vol forecasts is a separate question, and it has not been tested.

PIT deciles lean slightly high (8,930 in the lowest decile, 10,517 in the 8th). The close lands a little above the middle of the cloud more often than below it. That is the drift the mirrored cloud leaves out by design. Coverage is unaffected.

**The universes (Q1 FAIL, Q2 PASS).** The oracle catches leaks and recovers effects. But a gradient-boosting detector can tell 20-session windows of made-up history from real ones on 10 of 34 markets:

| Market | AUC |
|---|---|
| US30 | 0.73 |
| GOLD | 0.71 |
| NQ | 0.67 |
| SPX500, DE30 | 0.65 |
| EURGBP | 0.64 |
| EURAUD | 0.64 |
| USDCAD | 0.62 |
| UK100 | 0.62 |
| US2000 | 0.60 |

The gate failed as registered. Until a new generator passes its own registered test, oracle results are trusted on the markets that passed Q1, mostly FX.

## Bug audit of the Q1 fail (`q1_audit.json`, `scripts/multiverse-engine/q1_audit.py`; EXPLORATORY)

No code fault. Eight markets were re-run (five that fail, one borderline, two that pass), looking at the detector one feature at a time and with mirroring switched off.

1. **The main tell is the spread of log realised volatility within a 20-session window.** On its own it scores 0.58 to 0.68 on every market, including EURUSD, which passes overall.
   - The stationary bootstrap joins blocks of about 10 sessions taken from different dates. Real volatility moves slowly (long memory), so the joins put jumps in volatility that real history does not have.
   - Drawdown and kurtosis carry little: AUC 0.40 to 0.57.
2. **Mirroring adds to the tell on some markets but not others:**

   | Market | Mirrored | Unmirrored |
   |---|---|---|
   | US30 | 0.73 | 0.62 |
   | GOLD | 0.71 | 0.66 |
   | DE30 | 0.65 | 0.58 |
   | EURGBP | 0.64 | 0.58 |
   | SPX500 | 0.65 | 0.65 |
   | USDCAD | 0.62 | 0.62 |
   | NQ | 0.67 | 0.64 |

   Mirroring is what makes the universes direction-free (A1), so it stays.
3. **The possible fix is a new design, not a rescue:** longer blocks, or joining blocks only where volatility levels match. It needs its own registered Q1. This gate's verdict stands.

## Files
- `realism.json` (Q1)
- `power_oracle_demo.json` (Q2)
- `walkforward_mde.json` (A2)
- `walkforward.json` (Q3/Q4)
- `q1_audit.json` (audit)
- `swingbook-stress/README.md` (stress tool on the swing book, CONTEXT)
