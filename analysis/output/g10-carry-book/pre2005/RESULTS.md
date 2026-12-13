# g10-carry-book-pre2005: results (2026-12-12)

Prereg `forge/G10_CARRY_BOOK_PRE2005_PREREG.md` (committed before scoring). The frozen A0 rule of `g10-carry-book`, imported unchanged,
on FRED H.10 prices and OECD rates, 240 monthly holds 1985-02 → 2005-02. 9 currencies to 1999, 10 from 2000 (EUR needs 252 days of
history after its 1999 launch). Verdict case 2× measured spreads.

**Verdict: VALIDATED. On 20 years no study here had used, the frozen carry rule earned a net Sharpe of +0.88 [+0.41, +1.45].**

| | 1985-2004 |
|---|---|
| Net Sharpe [95% CI], 2× spreads | **+0.88 [+0.41, +1.45]**, one-sided p 0.0005 |
| Halves 1985-94 / 1995-2004 | +0.59 / +1.17 |
| Return a year at 10% vol / max drawdown / worst 3 months | +10.1% / 26% / −14% |
| 1× / 4× spreads | +0.89 / +0.86 |
| **CFD markup case (1.09 pp on 2.6× gross)** | **+0.63** |
| Placebo (random ranks) mean / p95 | −0.06 / 0.30 (beaten) |
| Mirror (sides reversed) | −0.91 |
| **Pooled 1985-2026 (500 months; 2005-26 already seen)** | **+0.56 [+0.25, +0.93]**, p 0.0015 |

Controls before reading: return identity gap 8e-17, weights dollar-neutral, costs match a hand recompute, entries after rebalances;
planted world VALIDATED (1.19); 300 random worlds −0.02 ± 0.20.

## Bug audit (after the result, before banking)

- **Where the return comes from:** +9.1% a year interest gap, +1.2% price (price-only Sharpe 0.11), −0.2% costs. This is the carry
  premium as the literature defines it: high-rate currencies did not fall by their rate gap.
- **Largest daily moves are real events and hurt the book:** NZD Dec 1985 (−8%, long), NOK devaluation May 1986 (long), SEK float Nov
  1992 (long), the yen carry unwind Oct 1998 (short JPY). The 1984 NZD devaluation (−21%) is before the window. No data spikes found.
- **Not driven by one year:** without 1985 the Sharpe is +0.95; 17 of 21 calendar years positive (2005 is one January hold).
- Book held: short JPY all 240 months, short CHF 220; long NZD 192, AUD 140, NOK 132, GBP 128.

## Reading

- **Carry is a premium, not a decade.** Pre-registered, frozen rule, unseen years: it passes clearly. Over 42 years pooled the Sharpe
  is +0.56 with a CI above 0. The 2005-15 flat spell (the 2008 crash) is part of the premium's cost, not proof it is gone.
- **The trade is a crash-risk premium.** Worst 3 months −14% here, −23% in 2008. Sizing, not a filter (the trend filter failed in
  `g10-carry-book`), is the lever.
- **Tradeability is the open question.** On 1985-2004 the CFD markup case is still +0.63; on 2005-26 it is −0.05 (rate gaps were
  small for a decade). Whether carry pays on CFD depends on how wide G10 rate gaps are. Gross leverage 2.6× is what makes the markup bite.
- Not shown here and not claimed: that carry will pay in the next year. The premium had a 10-year flat spell inside this sample.

## What it changes (as pre-registered)

Carry is confirmed as a premium on unseen years. It is still not a desk call and not live. The forward re-run of `g10-carry-book` (A1)
continues. Any carry book on the owner's accounts would need its own design for CFD financing (lower gross, or only when rate gaps are
wide), pre-registered, and an owner yes.
