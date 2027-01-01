# Lesson candidates (the Teach route)

Explanations clear enough to become a Theory Lab lesson. Read by the `theory-lab-lessons` skill when the owner asks for
a lesson. One line per item, newest at the bottom: concept · source · why it's good · what a lesson must add.

- **Credit default swaps from zero** (2026-12-03) · Jessinskip, [note](../intake/informational/jessinskip/2026-12-03-credit-default-swaps-explained.md) ·
  builds bond → credit risk → protection buyer/seller → spread in bp → read by level, speed, curve, with real Nov 2026
  quotes (MSFT 49, NVDA 143, ORCL 371 bp) · a lesson must add the credit triangle (spread ≈ PD × (1 − R)), current yield vs
  yield to maturity (her 6.6% is current yield; YTM ≈ 8.5%), and link the existing `bond-pricing-ytm` and
  `systemic-risk-networks` (AIG) lessons. No CDS lesson exists yet.

### How to write a macro morning note (2026-12-06, Nicholas Crown, informational)
Teach the owner to write the letter themselves: rank what matters, join positioning, gamma, macro and chart into one view, state the level and what invalidates it, then score it. Built on the desk's own inputs.
Source: [note](../intake/informational/crown/2026-12-06-crown-macro-letter-origin.md)

### Shadow banking and the repo chain: where the leverage actually sits (2026-12-12, C.OG, cog)
C.OG's point that reserves are the wrong place to look, because the leverage and collateral sit with non-banks. A
lesson would trace one dollar: MMF → tri-party repo → dealer → hedge fund basis trade, with rehypothecation re-using the
collateral, and show where it breaks (Sep 2019, Mar 2020). Add GC vs specials properly (today one paragraph in
`collateral-margin-repo-markets`) and the desk's results (`nbfi-rates-vol`, `tff-basis-*`). Link, don't repeat, `rehypothecation-collateral-chains` (Lehman, MF Global, the re-use multiplier), which already covers that link of the chain. Dark pools fit a separate
market-structure lesson, not this one.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)

### The SOFR distribution, not just the print (2026-12-12, C.OG / Garin, cog)
A short addition to `fed-corridor-iorb-srf-discount-window`: SOFR is a volume-weighted median with published 1st, 25th,
75th and 99th percentiles. Level against IORB (where the market sits in the corridor) and dispersion (99th minus median:
whether some borrowers pay far more) are different questions. Add the dispersion result once `funding-plumbing` Q1 runs.
Source: [note](../intake/cog/2026-12-12-vip-repo-stress-early-warning.md)

### Concept vs strategy, and the trading process (2026-12-20, MatFinOg, technical)
MC's clearest explanations:
- **Concept vs strategy:** a concept is not a strategy, and an untested stack of concepts is a "Frankenstein".
- **"Be the casino":** research → validation → execution. Pair it with a win-rate vs expectancy caveat: his "7/10" has no benchmark.
- **Market maker P&L:** spread vs inventory.
- **Spec drift:** the YouTube Turtle (hourly NQ) is not the published Turtle rules (20/55-day daily breakouts). A good example of spec drift and a missing benchmark.

Sources: [concept vs strategy](../intake/technical/matfinog/2026-12-20-concept-vs-strategy.md),
[grandma](../intake/technical/matfinog/2026-12-20-trading-explained-grandma.md),
[market makers](../intake/technical/matfinog/2026-12-20-market-makers-exposed.md),
[turtles](../intake/technical/matfinog/2026-12-20-turtles-simple-strategy.md)
- 2026-12-23 Quant Guild: dice market making (mid = expectation, spread = edge, too wide = no fills) as the on-ramp to option pricing; add adverse selection and the "118,000 trades to see a 0.13 edge on a 14.23 call" example. [note](../intake/technical/quant-guild/2026-12-23-full-course-8h.md)
- 2027-01-01 Jessinskip: four markets, four questions (stocks = mood, Treasuries = demands, options = uncertainty, prediction markets = expectations), an opener for "How Markets Talk to Each Other". Must add a worked day, breakeven vs real yield for the "why", and the right order for Fed hikes and a flat curve (she reverses it). [note](../intake/informational/jessinskip/2027-01-01-four-markets-one-puzzle.md)
