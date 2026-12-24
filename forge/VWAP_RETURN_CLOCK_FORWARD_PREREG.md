# vwap-return-clock-forward: does the return-to-VWAP forecast hold on days it has not seen?

**Pre-registered 2026-12-24.** Nothing after 2026-08-21 has been scored.

| | |
|---|---|
| ID | `vwap-return-clock-forward` (confirms: `vwap-return-clock`, ledger id `vwap-return-clock-odds`) |
| Data | NQ, GC, 6E futures 1-minute, real volume, from the nightly NinjaTrader files (`analysis/output/nt8/continuous/*_1m_unadj.parquet`) |
| Scored days | 2026-08-24 to 2027-06-30 |
| Read | once, on or after 2027-07-01 |
| Seed / uncertainty | `20261224`; 20-session block bootstrap, B = 2000 |

**Frozen:** `scripts/vwap-return-clock/core.py`, and the M1 and volatility fits of 2026-12-24 in `analysis/output/vwap-return-clock/scores.json`. The base rate is the study's own: the return rate by stretch and horizon to 2020. Nothing is refitted.

**Pass, per market:** Brier skill over the frozen base rate above 0 with its 95% interval above 0, and forecast within 4 points of observed at every horizon (the study's 3, plus a point for a sample a sixth the size).
Holm over the three markets. **Fail:** skill at or below 0, or a miss of more than 4 points at two or more horizons. Anything else is UNDERPOWERED.

**Same read, live tool:** `scripts/vwap-return-clock/live_check.mjs` with the frozen `PARAMS`, GOLD and EURUSD, same days. A market that misses by more than 4 points at any horizon comes off Helix Live.

No trade is tested. A pass means the shown chance is honest, not that fading VWAP pays.
