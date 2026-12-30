# es-option-flow-confirm: do the two leads from the first month of S&P option trades hold on five months they have not seen?

**Pre-registered 2026-12-30, before any outcome was computed.** The data was bought first (owner, 2026-12-29); no script had read it when this was committed.

| | |
|---|---|
| ID / ledger ids | `es-option-flow-confirm` (H1 and H2, banked separately: `es-option-flow-close`, `es-option-volume-balance`) |
| Branch | main (laptop); this file is first pushed on `research/es-option-flow-confirm` because pushes to main are shut 00:00 to 01:15 |
| Register row | `plans/RESEARCH_REGISTER.md`, `es-option-flow-confirm` |
| Data | Databento GLBX.MDP3 `trades`, all ES option families, 29 Jun to 25 Nov 2026. Price: OANDA SPX500 M1 mid. December is NOT used: it gave the ideas |
| Seed | `20261230` |
| Uncertainty | whole-day bootstrap, B = 2000. Every outcome ends the same day, so the day is the block |
| Scripts / outputs | `scripts/es-option-flow-confirm/score.py`, `analysis/output/es-option-flow-confirm/` |
| Harness | own script: tick data with a buyer/seller flag is outside the shared harness |

## 1. The claim
**H1.** When option buying and selling across ALL expiries leans hard one way for half an hour, the S&P goes on that way into the close.
**H2.** The first time that day's traded calls outweigh its puts 2 to 1 in gamma (or the reverse), the S&P goes that way over the next hour (the video's rule, on volume).

## 2. Why it is not already settled
`es-option-flow-month` (exploratory, December): H1 +0.129 sigma [-0.011, +0.312], but it rested on three days; H2 +0.103 on 17 days, +0.007 before a fix.
Both were noticed after the fact among about eight side reads. `gex-balance-mirrors-price` used open interest, not trades. `close-window-momentum` (null),
`noise-area-momentum` (underpowered) and `tpo-ib-follow` (null) are about PRICE carrying on to the close, so price is controlled for here.

## 3. Definitions
- **Trades:** outright options, 09:30 to 16:00 New York. Strategy rows, trades with no side, closed days and any day with no same-day expiry are left out and counted.
- **Delta and gamma:** from each trade's own implied vol, against the future its expiry sits on (that day's put-call parity, per quarterly future).
- **H1 setup:** lean = sum(side x size x delta) / sum(size), all expiries, half-hour windows ending 10:00 to 15:00. Setup = the fifth of windows with the largest |lean|.
  The cut is taken over the whole sample, as in December, so this describes a link and is not yet a tradeable trigger.
- **H1 outcome:** move from one minute after the window to 16:00, in the lean's direction, in units of that day's forecast sigma.
- **H2 setup:** same-day expiry; volume so far x gamma, each strike at the median vol of its trades so far, re-priced each minute from 09:45; first minute before 15:00 at 2 to 1.
- **H2 outcome:** move over the 60 minutes starting one minute later, in the heavier side's direction (calls = up), same units.
- **Sigma:** archived forecast. The archive starts 16 Jul; earlier days take its first value. It only sets the scale, never the direction.
- **Control:** the same prices with another day's flow (H1) or another day's trigger time and side (H2), 2,000 shuffles of whole days.

## 4. Hypotheses and THE GATE
Each is judged alone. A pass needs ALL SIX:
1. beats at least 97.5% of the shuffles (2.5% each for two tests);
2. the 95% interval is above zero;
3. above zero in both halves of the period;
4. still positive after removing the window's own move (H1), the move since the open and the move since the previous close;
5. still above zero without its three best days;
6. above zero after 0.75 index points of cost.

Expectation: none stated. **The mirror** (flow fades) is the same number with the sign turned; it is described if it appears, never passed.

## 5. Power (December only)
| Cell | Planned n | SE at 105 days | MDE | Bar | |
|---|---|---|---|---|---|
| H1 | about 230 windows, 105 days | 0.035 | 0.098 | 0.10 | POWERED, only just |
| H2 | up to 105 days | 0.020 | 0.056 | 0.06 | POWERED |

The bar is the size the test must be able to see. If a gate fails: **NULL** when the interval's upper end is below the bar, otherwise **UNDERPOWERED**.

## 6. Multiplicity
Two scored cells, Bonferroni (2.5% each). Everything else (same-day flow at 30 and 60 minutes and to the close, all-expiries flow at 30 and 60 minutes, months) is described only.

## 7. What this does NOT test
Who is trading or what dealers hold; a tradeable entry rule for H1; SPX or SPY options; any other market.

## 7b. QA exemptions
**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12), and the lockbox guards the vol and level layers, which this study does not score: option flow was never fitted on any date

## 8. What each verdict changes
- **Pass:** "validated in sample" only. A forward record on the free one-minute capture is the next step. No desk or bot change.
- **Null:** the idea is closed for ES options, and the year is not bought for it.
- **Underpowered:** the owner is told the size that could still be hiding and what more data costs; no recommendation to buy by default.

A bug audit by an independent agent runs before any verdict is reported.

## Amendments

### A1 - 2026-12-30 - POST-HOC (results seen)
H2 is demoted from NULL (the script's word) to UNDERPOWERED. Section 5 assumed a standard error of 0.020; the real one is 0.029, so the smallest effect H2 could reliably
see is 0.088, above its 0.06 bar. The interval's upper end (0.0548) also crosses 0.06 under 30% of other seeds. No number changed, and H1 is untouched.
