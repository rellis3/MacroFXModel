# vol-line-bracket: long vol on CFD, a breakout bracket when the big-move odds are high

**Verdict: NULL** (exploratory, not pre-registered; the rule and the "worked / didn't" marks were committed in 612be0269 before the run).
Owner go 2026-12-20, from C.OG's long-straddle messages: the nearest CFD/futures copy of buying a straddle.

## Rule
At a vol-line touch whose big-move-next-hour odds (`big`, walk-forward) are >= 0.50: buy stop at touch-bar close + 0.10 x hl_p50,
sell stop at - 0.10 x hl_p50, live 60 min. First fill cancels the other; the other level is the stop; exit at 60 min. One bracket at a
time per market. Cost: PAIR_COST_PCT round trip once + half of it per stop fill. Units: day-ranges (hl_p50).

## Result (40 markets, 1,600 dates, 2020-10 to 2026-12)
| Bracket | trades | net a trade [95%] | before costs |
|---|---|---|---|
| odds >= 0.50 (the rule) | 94,969 | -0.0422 [-0.0441, -0.0404] | +0.0001 |
| before 2023-11 / from 2023-11 | 44,249 / 50,720 | -0.0393 / -0.0448 | -0.0018 / +0.0017 |
| odds < 0.20 | 141,949 | -0.0355 | +0.0016 |
| every touch | 322,948 | -0.0386 | +0.0010 |
| base odds only >= 0.50 | 68,374 | -0.0423 | +0.0016 |
| same hour, random day | 82,792 | -0.0403 | +0.0010 |
| hindsight (bigout = 1) | 105,335 | -0.0241 | +0.0158 |

- Net negative on 40 of 40 markets, both halves. Gross positive on 21 of 40 (median +0.001): coin-flip.
- High minus low: -0.0067 [-0.0087, -0.0046]. High minus clock: -0.0019 [-0.0038, 0.0000]. MDE 0.0027 against costs of ~0.04.
- Marks: "didn't" met on both counts (net range below 0; high minus low not above 0).
- Six size x stop variants: none positive net; best gross +0.0012 (+/-0.05, other-side stop). The touch-price stop variants lose
  before costs mostly because the 5-minute worse-order rule books a tight bracket's fill bar as stopped whenever it spans the touch
  price; read them as a lower bound, not a market finding. The primary and every comparison share that rule.

## Decomposition (scripts/vol-line-bracket/decomp.mjs, 8 markets)
| next 60 min after the touch | odds >= 0.50 | odds < 0.20 |
|---|---|---|
| range (day-ranges, median) | 0.356 | 0.229 |
| abs net move (median) | 0.146 | 0.095 |
| net move / range (median) | 0.448 | 0.452 |
| became a big move | 67.4% | 11.8% |

The size read is real and large. The moves are no more one-way, so a linear bracket's wins and losses scale up together and its gross
stays at zero. Even with foresight of the big move it grosses +0.016 and loses after costs on 30 of 40 markets. Monetising size alone
needs an option (the paper straddle bot, forge/STRADDLE_PAPER_PREREG.md). No reusable component for CFD direction.

## Checks
- Bug audit (independent agent, code and data only): AUDIT CLEAN on all seven points; rebuilt GOLD, NQ and GBPNZD with its own code
  and matched exactly. Notes, no number affected: pooled `fill_pct` reads 100 (label only; per-market fill 79-86%); the h1/h2
  fill_pct uses the full-sample armed count; the clock placebo can draw the same day and the pooled clock uses draw 0 only; stop
  slippage is 0.5 x cost (same for every arm); gap-through bars are 0-5 a market.
- Bars: h/l/c are real 5-minute extremes from OANDA minute bars, cumulative from the open in 0.001% units (u1_levels.py `enc`).
- Run 1 had a units fault (odds stored in thousandths compared with 0.50: every touch was "high"); fixed before reading any verdict,
  rule unchanged. Run 1's log is kept outside the repo.
- Eight markets use the asset-class default cost (CADCHF, NZDCAD, SILVER, COPPER, WTI, BRENT, PLATINUM, PALLADIUM).

## Not used
OI: history from 2026-08 only and the strike cross-section was banked NULL; not a layer on a base that shows nothing.
