# g10-carry-book: results (2026-12-12)

Prereg `forge/G10_CARRY_BOOK_PREREG.md` (owner approved as written 2026-12-12). Laptop, below-normal priority. 260 monthly holds,
2005-02-01 → 2026-10-01. 10 currencies. Seed 20261211. Scripts `scripts/g10-carry-book/` (code frozen at the commit before this file).

**Verdict: A0 plain carry UNDERPOWERED; A1 trend-filtered carry UNDERPOWERED and worse than plain carry. Neither is tradeable on
CFD at OANDA's financing markup.**

## Headline (Case 1: measured spreads, interbank carry)

| | A0 plain carry | A1 trend-filtered |
|---|---|---|
| Net Sharpe 2005-26 [95% CI] | **+0.24 [−0.20, +0.68]** | −0.00 [−0.44, +0.42] |
| Holm p (Sharpe ≤ 0) | 0.31 | 0.54 |
| Return a year at 10% vol target | +2.5% | −0.0% |
| 2005-15 / 2016-26 Sharpe | −0.02 / **+0.55** | −0.08 / +0.07 |
| 2018-26 Sharpe | +0.54 | +0.16 |
| Max drawdown / worst 3 months | 33% / −23% (2008) | 47% / −14% |
| Placebo (random ranks) mean / p95 | −0.06 / 0.27 (not beaten) | −0.21 / 0.08 |
| Mirror (sides reversed) | −0.25, fails (as it should) | −0.04, fails |
| Gross of cost / 2× spreads | +0.24 / +0.23 | +0.02 / −0.03 |
| **Case 2, CFD markup 1.09 pp on gross** | **−0.05** | −0.22 |
| Months flat (a leg empty) | 0 | 48 |
| Average gross leverage | 2.8× | 1.9× |
| Correlation / beta to dollar basket | 0.27 / 0.33 | 0.11 / 0.12 |

A1 − A0: −2.5% a year [−5.8%, +0.8%]. The filter cut the worst 3 months (−14% vs −23%) and gave up the premium with it.
Dollar basket (long the nine vs USD): Sharpe −0.13.

## Reading

- **Plain carry looks like the published premium, and is just as hard to prove.** +0.24 Sharpe over 22 years, all of it after 2016
  (+0.55); 2005-15 is flat because 2008's carry crash (−23% in 3 months) took back the decade. The CI spans 0 and the NULL bar (0.3),
  and the score does not beat random rankings' 95th percentile. The power estimate in the prereg (SE ~0.21) was right: 300 random worlds
  gave SD 0.211.
- **The trend filter does not help.** It removed the premium (Sharpe 0.24 → 0.00) and left the book flat 48 months. By the prereg it
  fails its own condition (A1 must be at least A0).
- **On CFD the premium is gone.** At 2.8× gross leverage the 1.09 pp markup costs about 3% a year, more than the 2.5% the book earns.
  Carry on CFDs is the broker's, not ours. Only forwards/futures-level financing could keep it.
- **Bug audit (before reading):** hold returns match price change + independently summed accrual (gap 4e-16); weights dollar-neutral;
  costs match a hand recompute; every entry after its rebalance; planted carry world → VALIDATED (Sharpe 1.22); 300 random worlds
  centre on −0.004. Note: the planted world plants carry only, so A1 (filter on real trends) came back UNDERPOWERED there, as expected.

## What it changes (as pre-registered)

- Neither arm is NULL, so the prereg routes them to a forward record. Because every input is public monthly data re-fetchable later
  (OANDA closes, FRED/OECD rates without vintages), the forward record is the **frozen script re-run** on later data: no recorder,
  no route, no live change. Amendment A1 in the prereg fixes the judge dates.
- No page, no bot, no desk input. Not tradeable on the owner's CFD accounts on these numbers.
