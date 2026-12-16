# Misc studies

Studies that belong to no programme (not C.OG, not the OI book, not rates): retail playbooks from videos, one-off
desk questions. Each row points at its register row in `plans/RESEARCH_REGISTER.md`, which stays the source of
truth for status; this file is the index for the misc family, so later tests can find earlier ones and reuse their
components. Add a row when you claim a misc study; update the verdict and reusable components when it is banked.

| ID | Source | Question (short) | Verdict | Reusable components found | Prereg |
|---|---|---|---|---|---|
| ema9-vwap-cross-3m-oot | same clip, owner 2026-12-16 ("run it on the ten years with real volume") | The same rule on ten years of index M1 with a real volume-weighted VWAP, out of time to 2026-07-25 | registered 2026-12-16, awaiting the laptop run (needs `portfolioBacktest/cache`) | — | `forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md` |
| ema9-vwap-cross-3m | YouTube/Vela clip, "$255k in October, 3-minute EMA9 + VWAP" (owner, 2026-12-16) | US indices: long/short on the EMA9 x session-VWAP cross on 3-min RTH bars, exit when a candle closes back through the EMA9 | **UNDERPOWERED, claim-sized effect excluded** (2026-12-16): -0.853 bp/trade net [-2.148, +0.581], gross -0.176, n 1,055; gate 0/6; = the shuffled-bar null (43rd pctile); October 2026 -0.577 | none: direction a coin flip at every horizon, and the EMA exit is worse than any fixed time exit | `forge/EMA9_VWAP_CROSS_3M_PREREG.md` |
| daily-open-fib-retest | YouTube @Jay-ColezTrades, "My Daily Open Strategy Explained" (owner, 2026-10-27) | Gold: after an impulse off the 18:00 NY open, sell/buy the return to the fib 1, stop 1.2, target 0 (5R), BE at 1R | **NULL** (2026-10-28): bid/ask −0.72R/trade [−0.82, −0.63]; mid gross −0.05R, 14 of 28 shifted opens | gold none; EURUSD and NQ, see below | `forge/DAILY_OPEN_FIB_RETEST_PREREG.md` | `forge/DAILY_OPEN_FIB_RETEST_PREREG.md` |
| daily-open-fib-tracker | owner, 2026-10-29 | Forward record of the same rule, every night, 20 instruments, bid/ask (`daily-open-fib.html`) | display only (verdict stays NULL) | — | none |
| value-migration-nq | Fabio Valentini NQ auction method (owner, 2026-11-10) | NQ: value migration (POC/VAH/VAL drift between 15-min boxes) for direction, delta and absorption for confirmation, 1:1 scalps or box-trailing exits | **NULL** as a strategy (0/24, 2026-11-10); POC lean CONTEXT; delta/VA proxy NULL; absorption, combo UNDERPOWERED | NQ POC-migration continuation lean, see below | `forge/VALUE_MIGRATION_NQ_PREREG.md` |
| gold-night-range-breakout | Trader YouTube video, TradingView gold strategy (owner, 2026-12-08) | Gold: buy/sell stops at the 21:00-04:00 GMT+3 range, stop 0.5% of price, out at 17:00 | **NULL** (2026-12-08): -0.022R [-0.067, +0.023] net, n 2,558; = shifted boxes (23rd pctile); only 2024-26 longs pay (gold drift) | none: break direction, stop survival and gross R all match the shifted boxes | `forge/GOLD_NIGHT_RANGE_BREAKOUT_PREREG.md` |

Related earlier work on the same playbook family (not in the register): `DailyOpenResearch/` (FINDINGS.md: the 23:00 UK
open across gold, NQ, EURUSD: profile, ORB, fib pullbacks, swing retests, VWAP, Asia range).

## Reusable components found

Inputs for later preregs, never results. Each beat both the random walk and the 28 shifted opens, on the same side in both halves, after BH q 0.10 (`analysis/output/daily-open-fib-retest/RESULTS.md` §4).

| From | Instrument | Component | Numbers (real vs shifted-open mean) | Use |
|---|---|---|---|---|
| daily-open-fib-retest | EURUSD | After an impulse off the 18:00 NY open, the first return to the opening extreme **holds better than chance** | P(sweep to 1.618 before the 0) 0.51 vs 0.60; P(the 0 before the 1.2) 0.188 vs 0.159; primary gross +0.09R [−0.01, +0.20], beats all 28 shifts | a location/rejection fact; unaffordable at a 0.2-leg stop (cost ~0.8R); test with wider legs or as context for other EURUSD entries |
| daily-open-fib-retest | NQ | After the same retest, price **stalls**: fewer runs far past the 1 and fewer runs to the 0 | P(1.618 first) 0.55 vs 0.61; P(0 before 1.2) 0.127 vs 0.144 | a compression/range fact at the reopen, not a direction; candidate input for range or time-exit studies |
| daily-open-fib-retest | Gold | none: return, sweep and depth all match the shifted opens | e.g. P(0 before 1.2) 0.151 vs 0.153 | — |
| value-migration-nq | NQ | After an hour of one-way POC migration (15-min boxes, 1-min profiles), price **continues slightly** over 5-30 min | +0.019 sigma at 15 min [+0.010, +0.029] vs session-shift placebos -0.002 (all 20 below); IS +0.011 / OOS +0.026; price twin +0.0105 (increment +0.009, n.s.) | a small momentum conditioner (about 0.5 NQ pts per signal 2020-25, below a 0.73-pt round trip); input for later NQ continuation preregs, not a trade |
| noise-area-momentum | NQ, ES (futures) | After the first half-hour check beyond the 14-day noise band (and beyond VWAP), **holding to 16:00 earns more than the same rule on shuffled-minute days** | gross per first entry: NQ +7.26 bp (halves 5.98 / 8.51), ES +3.44 bp (3.76 / 3.13), both above 99.5% of 200 shuffled histories; ES next-30-min +1.10 bp (96.5%); the band + VWAP exits add nothing beyond chance (64-72%). YM, RTY: no | candidate input for an NQ forward record and any intraday hold-to-close rule; not a result |
| noise-area-momentum | Zarattini, Aziz & Barbon (2024) 'Beat the Market' SSRN 4824172 (owner, 2026-11-13) | Noise-band intraday momentum (14-day mean move from open by minute, :00/:30 checks, band + VWAP trailing stop, flat at 16:00, 2% vol target) on ES/NQ/YM/RTY futures | **UNDERPOWERED** x3 (2026-11-13): NQ V2 net Sharpe 1.23 [0.78, 1.69] passes every gate part; ES 0.47 [-0.04, 0.98] misses (costs take half); 4-index book 0.39; tighter stop adds no return. Build matches the paper's monthly table rho 0.94 | breach of the band held to the close (ES, NQ); ES entry 30-min continuation | `forge/NOISE_AREA_MOMENTUM_PREREG.md` |
