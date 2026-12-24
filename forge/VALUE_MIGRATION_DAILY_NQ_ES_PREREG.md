# value-migration-daily-nq-es — does value moving up or down from day to day call the next cash session on NQ and ES?

**Pre-registered 2026-12-24, before any signed outcome was computed.**

| | |
|---|---|
| ID / ledger ids | `value-migration-daily-nq-es` (bias), `value-migration-daily-edge` (first touch of the prior value edge) |
| Branch | `main` (prereg also pushed to `research/value-migration-daily-nq-es` before the run) |
| Register row | `plans/RESEARCH_REGISTER.md` → `value-migration-daily-nq-es` |
| Data | NQ and ES, NT8 continuous 1-minute futures with real volume, unadjusted, `analysis/output/nt8/continuous/{NQ,ES}_1m_unadj.parquet`. Window 2015-01-01 → 2026-08-21 (lockbox cut) |
| Seed | `20261225` |
| Uncertainty | session-block bootstrap, block 20 sessions, B = 2000 |
| Scripts / outputs | `scripts/value-migration-daily-nq-es/` → `analysis/output/value-migration-daily-nq-es/` |
| Harness | own script: the setup needs minute-level volume profiles, which the shared harness does not build |

## 1. The claim
Faiz SMC, gamma and order-flow course (`education/intake/informational/faiz-smc/2026-12-24-gamma-gex-orderflow-course.md`), at 23:00: "we had point of
control over here. And then, on the next day, we had point of control higher than this day. So, our bias for this day is going to be bullish … the point of
control and the entire value is below the value of this day. So, our bias for this day is going to be bearish." With a bias, the prior value area low
(bullish) or high (bearish) is "our very strong key level". Examples only, picked in hindsight; no sample or win rate.

## 2. Why it is not already settled
- `value-migration-nq-poc` CONTEXT, `-va` NULL, `-strategy` NULL: 15-minute profiles inside one session, NQ only, next 5 to 60 minutes.
- `slow-bias-clock-dir` UNDERPOWERED, `pa-bias-model-b-index` UNDERPOWERED: price only, 1 to 12 months or five sessions.
- `confluence-levels-trade` NULL: value edges on FX and gold at forecast lines, no index futures. `tpo-ib-follow` / `-fade` NULL: the same day's first hour.
None scores one cash session's profile against the last as a call for the next.
**Mechanism**: weak. Accepted prices might draw trade back; the price twin shows whether volume adds anything to price.

## 3. Definitions, fixed in advance
- **Session**: 09:30 to 15:59 New York. A session needs 385 cash and 600 overnight minutes. Day D uses the two full sessions before it (D-1, D-2), each no more than 5 calendar
  days after the last and all on one futures contract; other days are dropped (2,725 of 2,855 remain, half days are skipped over).
- **Profile**: each minute's volume spread evenly from its low to its high, in rows of 0.025 day-moves (about 6 NQ points, 1 ES point). POC = busiest row. Value area = 70% of volume grown from it.
- **POC rule**: long if D-1's POC is above D-2's, short if below. **Value rule**: the same, only when POC, value area high and value area low all moved that way.
- **Knowable / entry**: known at 16:00 on D-1; entry at the 09:30 open of D; exit 15:59.
- **Outcome**: signed move in day-moves (mean 1-minute RMS of the previous 20 cash sessions x sqrt 390; about 231 NQ and 43 ES points recently), after 0.725 NQ / 0.59 ES points a round trip.
- **Drift control**: signed mean minus (average side x average move of all days), so a long-heavy rule gets no credit for a rising index. Every circular shift of the labels is reported beside it.
- **Price twin**: the same rule on the 15:59 closes of D-1 and D-2, on the same days.
- **Edge test**: with the POC rule's side, the first touch (09:30-14:59) of D-1's value area low (long) or high (short), when the open is on the trade side of it. Entry at the next minute's open, never in the
  touch bar. Outcome: does price go 0.25 day-moves with the trade before 0.25 against (tie or neither = half)? Control: the same line moved by ±0.25 and ±0.5 day-moves.
- **Halves** split at 2020-12-31. One trade a session, no overlap (the two-session horizon overlaps by one day; the 20-session blocks carry it).

## 4. Hypotheses, expectation first
| # | Question | Expectation |
|---|---|---|
| a | The bias earns more than zero after costs | No |
| b | It beats the price twin | No |
| c | The prior value edge holds more often than lines beside it | No |
| **GATE bias** | Per cell, all five: G1 net > 0 with Holm p < 0.05; G2 excess over drift, CI above 0; G3 beats the price twin, CI above 0; G4 net > 0 in both halves; G5 net > 0 at double cost | |
| **GATE edge** | Per cell, all three: E1 hold rate above the shifted lines, Holm p < 0.05; E2 in both halves; E3 net move over 60 minutes, CI above 0 | |
| **MIRROR** | The opposite bias, reported | |

**Verdict rule, for each ledger id on its own cells.** All gates → that cell is VALIDATED. Otherwise NULL if the top of its 95% interval (net move, or hold-rate difference) is below the pass bar, else
UNDERPOWERED. The id is VALIDATED if any cell is, NULL if all are NULL, else UNDERPOWERED.

## 5. Power
From `count.json`, which reads counts and the spread of unsigned moves only.

| Cell | Planned n | Outcome SD | Design effect | MDE (80%, α 0.05/6) | Pass bar | Verdict |
|---|---|---|---|---|---|---|
| NQ-poc | 2706 | 1.144 | 1 | 0.077 | 0.08 | POWERED |
| NQ-value | 2283 | 1.144 | 1 | 0.083 | 0.09 | POWERED |
| ES-poc | 2708 | 1.110 | 1 | 0.074 | 0.08 | POWERED |
| ES-value | 2254 | 1.110 | 1 | 0.081 | 0.09 | POWERED |
| NQ-edge | 775 | 0.5 | 1 | 0.063 | 0.07 | POWERED |
| ES-edge | 773 | 0.5 | 1 | 0.063 | 0.07 | POWERED |

The bias bars are about what a yearly Sharpe near 1 needs at these trade counts. The POC rule and its price twin agree on 80% of days, so the twin comparison can see about 0.07.
A smaller real effect could be missed.
Synthetic checks (`control.py`, `control_edge.py`), run before this: profile matches a slow hand loop; scrambling day D changes nothing used on day D; nothing planted → nothing found;
0.15 planted on the POC → excess +0.15, +0.12 to +0.15 across seeds, and it beats the twin; 0.15 planted on closes → the twin wins; edge minus shifted lines on random walks -0.007 ± 0.006.

## 6. Multiplicity
- **Scored cells: 6** (four bias, two edge), one Holm family at 0.05.
- **Secondary, one family, BH at q = 0.10**, never a pass: both rules to 10:30, 12:00, over two sessions, and held from the 18:00 open; long and short apart; the price twin itself; value areas fully separate;
  the largest third of POC moves (trailing 250 sessions); two moves in a row; POC on single-tick rows and by time instead of volume; days when POC and price disagree; the slope on POC move given the
  close-to-close move; the edge trade held to the close.
- These double as the component breakdown after a null.

Method lessons applied: positive control before the run, simple baseline first (price twin), ablation (POC alone, whole value area), quantities reported per component.

## 7. What this does NOT test
His order-flow entries, his option levels, profile shape, merged multi-day profiles, his discretion, other markets.

## 8. What each verdict changes
- **Pass** → a research-only candidate and a forward record. Nothing goes live from this.
- **Null** → day-to-day profile migration is not used for bias, and the prior value edge is not called a strong level on index futures.
- **Underpowered** → reported as such; daily-bias Q16 records what sample would settle it.

## Amendments
None.
