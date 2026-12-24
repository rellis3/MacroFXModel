# vwap-pullback-nq-es — after a trending overnight, does the first New York pullback to VWAP pay on NQ and ES?

**Pre-registered 2026-12-24, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `vwap-pullback-nq-es` |
| Branch | `main` (prereg also pushed to `research/vwap-pullback-nq-es` before the run) |
| Register row | `plans/RESEARCH_REGISTER.md` → `vwap-pullback-nq-es` |
| Data | NQ and ES, NT8 continuous 1-minute futures with real volume, unadjusted, `analysis/output/nt8/continuous/{NQ,ES}_1m_unadj.parquet`. Window 2015-01-01 → 2026-08-21 (lockbox cut). No session mixes two contracts |
| Seed | `20261224` |
| Uncertainty | session-block bootstrap, block 20 sessions, B = 2000 |
| Scripts / outputs | `scripts/vwap-pullback-nq-es/` → `analysis/output/vwap-pullback-nq-es/` |
| Harness | own script: the setup needs a full Globex session, which the shared harness does not cut |

## 1. The claim
Chris Drysdale, TanukiTrade interview (`education/intake/informational/tanukitrade/2026-12-24-gex-vwap-chris-drysdale.md`), his "VWAP bounce":
"overnight here, we were rallying. We pretty much followed that upper standard deviation band the entire night … The VWAP bounce play is when
we have price discovery and it's the first pullback to the VWAP. That is generally the long spot." He also says he does not "just buy the VWAP
whenever it pulls back": he wants a nearby option level that holds. No win rate or sample is given.

## 2. Why it is not already settled
- `MD files/VWAP_REVERSION_FINDINGS.md`: `vwap_bounce` and `band_follow` lost on 26 of 26 FX pairs, with tick volume and no trend condition.
- `fqt-vwap-band`, `jordan-vwap-band-tp`, `futures-exhaustion-vwap`, `vwap-extension-fade`: all fade a stretch away from VWAP. This trades with the trend from VWAP.
- `noise-area-momentum` / `noise-area-nq-oot`: breakouts of a noise band with VWAP as a stop. `ema9-vwap-cross-3m-oot` NULL: a moving-average cross.
- `close-window-momentum`, `tpo-ib-follow`: other continuation rules, neither conditioned on the overnight or entered at VWAP.
None enters at VWAP, on index futures, on days picked by a trending overnight.

## 3. Definitions, fixed in advance
- **Session**: 18:00 New York the evening before to 15:59. Bars are end-stamped and moved back one minute. Kept if at least 600 overnight and 385 cash minutes exist (2,852 of 2,982).
- **VWAP and band**: volume-weighted mean and SD of (H+L+C)/3 from 18:00. The line used in minute j is as of the close of minute j-1.
- **Trending overnight**: T = share of minutes 20:00-09:29 closing above VWAP + 1 band, minus the share below VWAP - 1 band. Trending = |T| at or above
  the 2/3 quantile of the previous 250 sessions (min 120). Direction = sign of T.
- **Setup**: trending, price on the trend side of VWAP at the 09:29 close, and the first cash-session minute (09:30-14:59) that trades at or through VWAP.
- **Knowable when / entry**: known at the close of the touch minute; entry at the open of the next minute, in the overnight direction.
- **Outcome**: signed move to 60 minutes and to the 15:59 close, after costs, in day-moves (mean 1-minute RMS of the previous 20 cash sessions x sqrt 390; NQ about 230 points and ES about 43 recently).
- **Costs**: NQ 0.725, ES 0.59 points a round trip (1 tick a side + $4.50), the repo's figures.
- **Controls**: (a) the same trade at VWAP shifted by ±0.25 and ±0.5 band; (b) the same minute and side on 20 random non-setup sessions within 125 sessions;
  (c) holding the overnight direction from 09:30 on every trending day; (d) the same pullback on ordinary days.
- **One setup per session**, so no overlap. **Halves** split at 2020-12-31.

## 4. Hypotheses, expectation first
| # | Question | Expectation |
|---|---|---|
| a | Net move after the touch is above zero (60 min, close) | No |
| b | VWAP beats lines shifted off it | No |
| c | It beats the same minute on other days | No |
| **GATE** | Per cell, all six: G1 net > 0 with Holm p < 0.05; G2 beats the mean of the shifted lines (95% CI above 0); G3 beats the same-minute control (CI above 0); G4 mean above holding the overnight direction; G5 net > 0 in both halves; G6 net > 0 at double cost | |
| **MIRROR** | The opposite trade, reported | |

**Verdict rule.** All six gates → VALIDATED. Otherwise NULL if the top of the net 95% interval is below the pass bar, else UNDERPOWERED. The study is VALIDATED if
any cell is, NULL if all four are NULL, else UNDERPOWERED.

## 5. Power
SDs come from non-setup sessions only (`count.json`); no setup outcome was read.

| Cell | Planned n | Outcome SD (control) | Design effect | MDE (80%, α 0.0125) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| NQ-60 | 641 | 0.565 | 1 | 0.074 | 0.08 | POWERED |
| NQ-close | 641 | 1.043 | 1 | 0.138 | 0.15 | POWERED |
| ES-60 | 638 | 0.491 | 1 | 0.065 | 0.08 | POWERED |
| ES-close | 638 | 1.068 | 1 | 0.141 | 0.15 | POWERED |

The bars are roughly the average a trade needs for a yearly Sharpe near 1 at about 56 trades a year. They sit just above the MDE, so a smaller real effect could be missed.
Pipeline control on synthetic prices (`control.py`): nothing planted → differences near zero; a 0.15 bounce planted → recovered, although the difference against shifted lines
reads about a third low, because those lines are touched near the same moment.

## 6. Multiplicity
- **Scored cells: 4** (NQ and ES x 60 minutes and close), Holm at 0.05.
- **Secondary, one family, BH at q = 0.10**, never a pass: long and short apart, 15 and 30 minutes, trending minus ordinary days, holding above the band from 09:30 instead (his
  "discovery continuation"), holding the overnight direction, a resting limit at VWAP instead of the next open, a confirmed entry (first close a quarter band back on the trend side within
  30 minutes), a stop one band beyond VWAP (net R), and the race to ±0.25 day-moves against the shifted lines.
- These double as the component breakdown the owner asks for after a null.

## 7. What this does NOT test
His discretion, his nearby option level (we have no history of same-day SPX or QQQ levels), the initial-balance target, other markets, or a pullback after a cash-session trend.

## 8. What each verdict changes
- **Pass** → a research-only candidate and a forward record. Nothing goes live from this.
- **Null** → VWAP stays a target line and is not used as an entry on index futures.
- **Underpowered** → reported as such; daily-bias Q15 records what sample would settle it.

## Amendments
None.
