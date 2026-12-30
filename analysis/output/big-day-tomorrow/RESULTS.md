# big-day-tomorrow — results

Prereg: `forge/BIG_DAY_TOMORROW_PREREG.md` (committed in `b2ba04ad2`, 2026-12-30). Run 2026-12-30, seed 20261230, B = 2000. Branch `main`. Ledger id: `big-day-tomorrow`.

## Verdict: UNDERPOWERED

A big day IS followed by a bigger one: after a day at 1.5 times its forecast median or more, the next day's range is 1.10 times its own 60-day median, against 0.97 after other days. But the chosen forecast already
raises its lines for it: 1.11 times against 0.97. What is left over is +2.2% [-0.6, +5.3] (7,467 cases on 1,227 dates, 34 markets, 2020-08 to 2026-08), under the 5% bar, not clear of zero, and with
opposite signs in the two halves (-0.5% and +4.8%). MDE 4.2%. The prereg's own rule (gate failed, MDE under 5%) reads NULL, but the interval still reaches the 5% bar, so a leftover of that size is not ruled out: the house QA rule asks for UNDERPOWERED and that is the word used.

## Scored cells

| Cell | n | Estimate | 95% CI | MDE | Pass bar | p | Cell verdict |
|---|---|---|---|---|---|---|---|
| next day against its own forecast, after a big day | 7,467 | +2.2% | [-0.6, +5.3] | 4.2% | 5% | 0.14 | UNDERPOWERED |

## Controls

- Positive control: the plain forecast, which does not know yesterday, is beaten by +10.3% [+6.8, +14.6] after big days. The test sees carry-over where it exists.
- Placebo (flags moved in time, 500 times): 97.5th percentile +2.4%; the real value sits at the 96.6th.
- Independent audit: flags on permuted dates 0.000; an injected +8% read as +9.8% [6.9, 13.2]; first-touch and ranges recomputed from M1, no mismatch.

## Deviations from the prereg

Amendment A1 (post-hoc): the first run used today's forecast settings on old sessions (a look-ahead). It gave +1.6% [-1.0, +4.7]. Corrected here; the gate still fails. First run kept in `as-first-run/`.
Not corrected: the FX implied vol of the evening before may be published after 00:00 London. Lagging every implied vol one more day gives +1.6% [-1.1, +4.8].

## Descriptive (BH q 0.10, not results; candidates for their own prereg)

- Big Friday to Monday: +7.3% [+2.2, +13.0], n 1,557. Inside the week: +0.8% [-1.8, +3.8].
- Days at 2 times or more: +5.8% [+0.6, +12.0], n 2,118.
- Dollar majors +4.3% [+0.6, +8.4]; indices -1.1% [-5.1, +3.2].
- Next day with no scheduled event: +4.0% [+0.7, +7.6], n 3,422 (cut added after the results were seen).
- The 3-in-4 line was passed on 25.8% of days after a big day, 23.6% after others.

## What this changes

The morning sheet says, after a big day, that today's lines already allow for it. The lines are not touched. It says nothing about direction.
