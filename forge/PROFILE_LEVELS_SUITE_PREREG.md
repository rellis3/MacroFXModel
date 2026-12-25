# profile-levels-suite: does price do anything at a prior POC, value area edge or naked POC that it does not do at a made-up line nearby?

**Pre-registered 2026-12-25, before any outcome at a real level was computed.** Only shifted (made-up) lines were read for §5.

| | |
|---|---|
| ID / ledger ids | `profile-levels-suite-reject`, `-size`, `-drift` (five level types each), `profile-levels-suite-eighty` |
| Branch | `main` (laptop); this prereg is pushed to `research/profile-levels-suite` first so its date is on GitHub without a deploy |
| Register row | `plans/RESEARCH_REGISTER.md` → `profile-levels-suite` |
| Data | NT8 1-minute futures with real volume, roll-adjusted by ratio: NQ, ES, GC, 6E, CL, 2015-01-01 → 2026-12-23. Held out for leads: SI, HG, 6J, 6B, 6A, ZN, FDAX |
| Seed | `20261225` |
| Uncertainty | calendar-month cluster bootstrap shared by all markets, real and made-up lines resampled together, B = 2000; 40 made-up-line draws. The larger SD is used |
| Scripts / outputs | `scripts/profile-levels-suite/` → `analysis/output/profile-levels-suite/` |
| Harness | own scripts: the unit is a level touch, which `runStudy.mjs` does not handle |

## 1. The claim

Owner, 2026-12-24: "a lot of impact happened from poc / naked poc / value area high and value area low ... run an analysis suite over the levels and
what happens to price when it reaches a level and the follow on moves over day, time, sessions, regimes". The common teaching adds that value edges reject
price, naked POCs act as magnets, and an accepted return into value travels to the other side 80% of the time.

## 2. Why it is not already settled

- `value-migration-daily-edge` (null, NQ/ES): first cash-session touch of the prior VAL/VAH, on one side only, chosen by a value-migration bias.
- `value-migration-daily-nq-es`, `value-migration-nq*` (null/context): next-day direction from where value moved, not a reaction at the level.
- `confluence-levels-effect`: profile levels only where they sat on a volatility line, tick volume.
- `level-p2-identity` (null): the chance of REACHING a level by its type, not the reaction.
- Evidence check 2026-12-24: no standalone test of a prior POC or naked POC on real volume, of level age, or of the size of the move after a touch.

Method lessons applied: positive control through the same code; strata matched by hour (a lesson of `confluence-levels-effect`); placebo is many draws and
is gated on its percentile; a grid is compared with the count the same grid gives on made-up lines.

## 3. Definitions, fixed in advance

- **Session**: 18:00 → 17:00 New York. **σ**: sd of the last 20 session returns before the session, times the last close. Levels are used only in sessions with ≥ 600 minutes.
- **Profile**: each minute's volume spread evenly over the rows between its low and high; row 0.025σ; POC = the largest row (nearest the centre on a tie); value area = 70%, grown a row at a time.
- **Levels** (all from earlier sessions): `dPOC`, `dEdge` (VAH and VAL) of the session before; `nPOC`, a session POC not traded since that session ended, followed from
  2 to 60 sessions; `wPOC`, `wEdge` of the week before.
- **Touch**: the first minute whose high/low reaches the level, with the level 0.10σ to 2σ from the session open. One per session (weekly: one per week; naked: one ever). A later touch
  (secondary) needs price to have moved 0.25σ away first. Highs and lows are the traded extremes in the NT8 bars; a missing minute carries the last close and cannot make a new extreme.
- **Outcomes**, measured from the level: **reject** = 0.25σ back before 0.25σ through (within 1,380 minutes; neither = 0.5; in the touch minute only "through" can
  count). **size** = |move| 60 minutes later. **drift** = move away from the level, back the way price came, 1,380 minutes (a day) later.
- **Made-up lines**: every level moved 0.25 to 0.75σ up or down at random (VAH and VAL together), 40 draws, not within 0.05σ of a real daily or weekly level in force,
  and put through the same touch and naked rules. Compared like with like: market × hour of touch × distance from the open (thirds) × age group for naked POCs.
- **Second control** (daily and weekly levels): the real distance from the open taken from another random session, 20 draws.
- **80% rule** (`eighty`): cash day 09:30–16:00 New York, prior cash day's value area. Open outside it, two half-hour closes in a row inside, far edge not yet reached, before 15:30.
  Outcome: the far edge is reached by 16:00. Control: the same value area shifted, matched on market, distance to go and time left.

## 4. Hypotheses and gate

Two-sided; no expectation is stated for any cell. 16 scored cells: reject, size, drift × five level types, plus `eighty`. Pooled over five markets.

**THE GATE**, all printed: (1) Holm p < 0.05 over 16; (2) |effect| ≥ the bar in §5; (3) outside all but 5% of the 40 made-up draws; (4) same sign before and from 2021-01-01;
(5) same sign against the second control where it exists; (6) same sign pooled over the seven held-out markets.
Fail with the 95% interval inside ± the bar and MDE ≤ bar = `NULL`; otherwise `UNDERPOWERED`.
**THE MIRROR**: levels hit from below and above are pooled in the score and split in the grid.

## 5. Power (made-up lines only)

MDE = 3.8 × SD (80% power at the Holm 16 level). Bars were set to what the sample can find, so the weekly ones are looser.

| Level | n | reject: MDE / bar | size: MDE / bar | drift: MDE / bar |
|---|---|---|---|---|
| dPOC | ~6,100 | 2.3 / 3 points | 5.1 / 6% | 0.051 / 0.06σ |
| dEdge | ~11,100 | 1.7 / 3 | 3.5 / 6% | 0.036 / 0.06σ |
| nPOC | ~4,800 | 2.5 / 3 | 5.3 / 6% | 0.052 / 0.06σ |
| wPOC | ~1,370 | 4.7 / 5 | 10.1 / 10.5% | 0.089 / 0.09σ |
| wEdge | ~2,680 | 3.4 / 4 | 6.7 / 7% | 0.059 / 0.06σ |
| eighty | ~1,900 | 3.8 / 5 points | | |

All POWERED by the made-up lines. If the real bootstrap SD is larger, the MDE is restated from it and rules the verdict word. Control means are 0.000 in every cell.
Code checks (`check.py`): touches, naked rule and race against slow twins, 0 differences; a changed future moves no earlier level; the profile equals the earlier study's code.
**Planted signal**: 6% of a made-up draw's failed rejections turned into rejections must be found by the scorer (reported in RESULTS).

## 6. Multiplicity

- Scored: 16 cells, Holm 0.05.
- **Grid, never a pass**: the three outcomes × five types within each split: market; part of day (New York 18–19, 19–01, 01–08, 08–12, 12–17); weekday; volatility (5d/60d under 0.8,
  0.8–1.2, over 1.2); approach with, against or without the 20-day trend (±0.5); speed of the last hour (thirds); open inside or outside prior value; hit from below or above;
  touch 1, 2, 3+; age of a naked POC (2–5, 6–20, 21–60); VAH or VAL, met from inside or outside. BH q = 0.10 with the same sign in both halves, and the number of survivors is set beside the number
  the same grid gives when a made-up draw plays the real level. A survivor is a **lead**, and is then read once on the held-out markets.
- **Magnet**: is a level reached in the session more often than a made-up line at the same distance? Five rows, BH.
- Descriptive only: furthest move back and through and the signed move at 15 min, 1 h, 4 h, 1 day, 5 days; barriers of 0.10σ and 0.50σ; the hour-by-hour table; by year.

This grid is the registered decomposition of a null.

## 7. What this does NOT test

A trade, an entry, a stop or anything after costs. Profiles of the cash session only (outside `eighty`), composite profiles, high/low-volume nodes, today's developing POC, order flow at the touch, scheduled news,
levels combined with other levels. Cause. CFD tick-volume profiles.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02): descriptive study of price at levels, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **Pass** → the level type goes into a `tech-profile` engine with its measured size, and a trade test with costs is registered next.
- **Null** → the engine may draw the level as a reference line but may not call it support, resistance or a target; its odds are the ordinary odds of a line at that distance and hour.
- **Underpowered** → drawn only, and the results say what sample would settle it.

## Amendments

### A1 — 2026-12-25 — POST-HOC (results seen)
Faults found by the independent audit, fixed and rerun. No scored estimate or verdict changed.
- Second control: weekly levels now use the first touch of the week, as registered (sign unchanged in all six cells).
- Grid: time bins put back to the registered 18–19 and 19–01; weekly re-arm rule enforced across sessions; sessions without a prior value area left out of the inside/outside split.
- Added descriptive checks, which can only demote: finer matching (`posthoc_match.py`), POC reach odds against made-up lines on the same side of the open (`posthoc_magnet.py`).
- Banked under five ids, not four: the naked POC cells get their own entry (`profile-levels-suite-naked`) because their verdict word differs.
