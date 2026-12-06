# commodity-rules-heldout — RESULTS (run 2026-12-06)

Prereg `forge/COMMODITY_RULES_HELDOUT_PREREG.md` (pushed in 238c9eb5 before scoring). Seed 20261206, B = 2000, 500
placebo draws. Script `scripts/swing-monitor-test3/heldout.py`. Threshold fitted on GC/SI/CL/HG 2020-26 (q = 1.5 for
all three), then scored on held-out platinum, Brent and natgas 2005-19. Outcome 20 sessions from the 23:00 London
open, drift removed, cost 0.03/sqrt(20).

## Answer: 2 of 3 rules hold on markets they never saw

| Rule | Held-out | Net 2005-19 [95% CI] | p (Holm thr) | Gross / placebo 95th | 2005-11 / 2012-19 | Held-out 2020-26 | Verdict |
|---|---|---|---|---|---|---|---|
| Dollar up 20d → metals down 20d | PL | **+0.242** [+0.042, +0.487] | 0.009 (0.025) | +0.249 / +0.093 | +0.246 / +0.240 | +0.194 [−0.16, +0.62] | **VALIDATED** |
| 3-month 2y rise → energy down 20d | BZ + NG | **+0.223** [+0.061, +0.387] | 0.005 (0.017) | +0.229 / +0.048 | +0.364 / +0.141 | +0.008 [−0.27, +0.28] | **VALIDATED** |
| Breakevens up 5d → energy up 20d | BZ + NG | +0.046 [−0.115, +0.220] | 0.293 | +0.053 / +0.062 | +0.009 / +0.085 | −0.046 | UNDERPOWERED |

- Rates rule works on both markets: Brent +0.165, natgas +0.181.
- Breakevens rule: Brent +0.097, natgas +0.001. Breakevens is weak beyond oil/copper.

## Caveats (concentration, read before using)

- **Thin samples.** Platinum: 420 active days in 15 years (q = 1.5 fires rarely), so about 30 separate episodes.
  8 of 14 years positive; 2007 (+1.68), 2011 (+0.94), 2014 (+0.92) and 2017 (+0.83) carry most of it.
- **Rates → energy:** 9 of 13 years positive, with 2010-11 negative. On held-out markets in 2020-26 it is about 0.
- **Power:** MDE 0.23-0.32, so the CIs are wide. t is about 2.4-2.6, below the |t| >= 3 bar for anything live.
- Yahoo continuous front month: the 8-sigma screen removes the worst natgas roll gaps.

## What it changes

- Dollar → metals and 3-month rates → energy become **shadow swing inputs** for metals (gold, silver, platinum) and
  energy (WTI, Brent, natgas, copper), side as tested, 20-session hold (Test 3: for the dollar rule, hold, don't exit on
  a weakening bias). Not live until a forward record or t >= 3.
- Breakevens → energy stays context.
