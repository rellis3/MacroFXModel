# oi-hedge-bot — RESULTS (run 2026-12-27)

Prereg: `forge/OI_HEDGE_BOT_PREREG.md` (registered and pushed before the run; amendment A1 post-hoc after the bug audit). Seed 20261227.

**Verdict: NULL.** A bot trading the textbook dealer-hedging playbook at our option levels lost money after the spread, and did no better than the same bot at lines moved off the option levels.

Sample: our nightly captures, 813 market-days on 88 dates, 2026-08-21 to 2026-12-24, 11 markets, 358 trades. R = result over the entry-to-stop distance, bid/ask fills, spread included.
Highs and lows come from OANDA one-minute bid and ask bars; a bar that reaches both stop and target counts as the stop.

| Gate | Result | Pass |
|---|---|---|
| G1 mean R above zero | -0.144 R [-0.258, -0.033] | no |
| G2 above shifted lines | -0.037 R [-0.151, +0.078] (shifted lines -0.108 R, 2,279 trades) | no |
| G3 both halves | -0.261 / -0.038 | no |
| G4 spread charged twice | -0.276 | no |
| G5 without the best market (US30, 7 trades) | -0.165 | no |

The top of the interval (-0.033) is below the +0.10 R bar and below zero, so NULL by the registered rule although the design's MDE was 0.20 R. 40.5% of trades made money; exits: 188 stop, 122 target, 48 time.
Borrowed-day levels (40 runs): mean -0.158 R; the real levels sit at their 65th percentile.

Descriptive (BH q 0.10 over 23 cells: none passes in the positive direction):

| Cell | n | mean R | minus shifted |
|---|---|---|---|
| wall fade | 45 | -0.092 [-0.439, +0.296] | -0.024 |
| flip break | 56 | -0.197 [-0.550, +0.145] | -0.167 |
| put-wall break | 90 | -0.222 [-0.466, +0.011] | -0.144 |
| pin | 167 | -0.099 [-0.240, +0.036] | +0.062 |
| currencies | 211 | -0.173 [-0.326, -0.023] | +0.019 |
| gold | 36 | -0.401 [-0.668, -0.131] | -0.377 |
| indices | 111 | -0.007 [-0.254, +0.257] | -0.028 |
| without the volatility flag | 694 | -0.110 [-0.196, -0.023] | -0.013 |

Pointers only: US30 +0.89 R on 7 trades; pin sells +0.05 R, +0.17 over shifted lines [-0.02, +0.35].

## Controls
Placebo: the same bot at eight shifted line sets (-0.108 R) and at levels borrowed from other days (-0.158 R). The real levels are not distinguishable from either.

## Bug audit
Independent audit (bug-audit agent, code and data only): no lookahead (all 819 level sets re-derived, 355 of 355 trades reproduced from the minute bars by a separate simulator). Faults found and fixed in A1: tight-spread
bars after 6 Dec (costs), Dow weeklies removed by the quarterly filter, three unbooked trades on half days, blackout and last-30-minute tests on the signal minute, gold monthly and holiday-week days to expiry, ten late forecasts.
First run -0.133 R [-0.244, -0.028], n 355; corrected -0.144 R [-0.258, -0.033], n 358. The verdict did not move.

## Decomposition (owner's rule)
No part beats both zero and its shifted-line twin: every trade type's interval includes its twin. The nearest is the pin trade against shifted lines (+0.062 [-0.088, +0.205]), which still loses money outright.

## What it does not show
Index levels are CME futures options only (no SPX, SPY, QQQ book). The intraday strike-volume rule was not tested. No parameter was tuned. One autumn of data.

## What changes
The trades are drawn on the OI Replay tab ("Bot trades") with this record beside them, as a worked example of the playbook. Nothing else on the site changes.
