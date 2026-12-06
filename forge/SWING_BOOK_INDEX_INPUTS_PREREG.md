# Pre-registration: swing-book index inputs (held-out 2005-09)

Registered 2026-12-06, before any 2005-09 index outcome of these inputs was computed. Register row `swing-book-index-inputs`.

## Why
Owner, 2026-12-06: the Swing Book uses too little data, and the indices have no input that has passed a test. v2 added index inputs as small votes on
priors: 1-month trend, HY spread 20d, US 10y real yield 20d, US 2y 5d, VIX 5d, VXN 5d (NAS100), VIX/VIX3M term structure, and dollar 5d.
In the exploratory replay (`analysis/output/swing-book-replay/RESULTS.md`, v2) the index calls went from −0.34/−0.46σ to +0.06/+0.10σ a trade.
That replay looked at 2010-19 and 2023-26, so those years cannot confirm the inputs. This test uses years it has not seen.

## Frozen design
- Engine: `js/core/swingBook.js` at VERSION `core-swingbook-2`, run unchanged through `scripts/swing-book-replay/replay.mjs`. No weight, threshold or
  input changes after registration.
- Window: London nights 2005-01-03 to 2009-12-31 (held out; includes 2008). Inputs missing early (VIX3M starts Dec 2007, HY history 2023+) read as
  absent, as the engine already handles.
- Markets: US500 (ES), NAS100 (NQ), US30 (YM), US2000 (RTY) from Yahoo futures. DE40, UK100, JP225 have no history here and are excluded.
- Trades: every index call the engine makes (LOW, 5-session hold, 2.5σ stop), scored in daily σ per trade, before costs (~0.03σ).
- Primary: mean σ per trade over all index calls, with a block bootstrap 95% CI (blocks of 20 nights, 10,000 draws, seed 20261206).

## Verdict words
- VALIDATED: mean > 0, the CI excludes 0, and US500 and NAS100 are each > 0. Then the index composite becomes a full vote (MEDIUM at most) and
  indices leave watch-only, with the owner's yes.
- NULL: CI includes 0 with n ≥ 300 trades. Indices stay watch-only; the forward record decides.
- UNDERPOWERED: n < 300.
- A negative mean with the CI below 0 is reported as NULL (wrong sign): the index inputs come out.
