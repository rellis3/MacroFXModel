# Lesson log

A running record of lessons added or reworked, and source material waiting to be converted. Newest at the bottom.
Format: `YYYY-MM-DD — slug (full + micro) — category — source notes / why`.

## State at 2026-10-12

- `theory-lab/lessons/`: 176 full lessons + 176 `-micro` decks (every lesson has both). Reference pair:
  `kelly-criterion`.
- `cog/lessons/`: 12 files (10 Course Notes + 2 COG case study). See the `cog-knowledge` skill.
- Git history in cloud clones is shallow, so it can't show how past lessons were added. This log is the record from
  here on.

## Source material not yet turned into lessons

- `education/micro learning bank.md` (C.OG course outline)
- `education/progression-path-breakdown-notes.md`
- `education/macro-variable-context-relevance-notes.md`
- `education/mean-reversion-of-residuals-notes.md`
- `education/buy-and-hold-notes.md`
- `education/forecaster-portfolio-case-study/LESSON_0*.md`

## Added

- 2026-10-17: VARK layer added to all 175 full lessons (summary picture, two-voice spoken version, equation
  build-up, predict-first, scenario drill, Where this fits; style guide §5.20) plus a whiteboard for every lesson
  (133 new scene files). Three new paths (foundations, stochastic, quantml) put every non-institutional lesson
  on a path. New public capstones: capstone-systems.html, capstone-risk.html. Spaced review card (review.js).
  Corrected during the rollout: pca-factors eigenvalues/loadings, systemic-risk-networks round-2 h_B,
  correlation-networks-mst longest edge, numerical-integration 15^7 count, newton-raphson f(y1)/P'(y0),
  sde-numerical-schemes strong-error chart, hamiltonian-monte-carlo-nuts leapfrog (interior kicks were ε/2),
  institutional-kyle-obizhaeva-invariance scaling exponents, institutional-avellaneda-stoikov inventory sign.
- 2026-10-17 (second pass): four new lessons, fx-fixings-wm-reuters, fx-options-quoting-rr-bf, trade-management-exits
  and event-trading-playbook, each with a deck, whiteboard, drill and story. Every deck gained the picture, listen block
  and drill as slides. Every lesson gained a faded worked example (§5.23), drill sources, desk tool links and
  how-to-test notes (§5.24), and its static readouts were reconciled with its calculators (§5.25). New pages:
  practice.html, errors.html, checklist.html, journal.html, cheatsheet.html, replay.html (desk only); the hub's Today
  card (desk only). Recorded dialogues in theory-lab/audio (Kokoro, built locally by build_audio.py).
- 2026-10-24: cog Course Notes 2 (Quant & Macro) split from one 73-min page into an index (quant-macro-lessons.html), six full lessons qm-1..qm-6 each with a -micro deck, and qm-reference.html. Built in full house style except the two-voice spoken block and whiteboards (owner: skip). Glossary cards and stories.html entries NOT added yet. Read-time labels come from scripts/tl_read_times.mjs.
- 2026-10-24 (later): qm-2 and qm-6 (42 and 45 min) each split in two (qm-2 + qm-2b, qm-6 + qm-6b); course keeps the six-lesson numbering, so display is "Lesson 2, part 1 of 2". Index shows eight parts.
- 2026-12-05: reading-macro-research (Market Plumbing 3 of 3, CONCEPT) + -micro deck + whiteboard `readresearch` + narrated class. Checking someone else's macro research: two questions (compared with what, how many independent points) and four suspects (trending levels, too few points, the calendar, a premium that is the model's residual), on anonymised numbers from two real research pages; Yule 1926 and Granger-Newbold 1974 stories; drill 3 Nov 2025 (month-end SOFR 4.22% above the 4.00% SRF rate, $50.35bn take-up). Capstone of the new learning path "Macro Plumbing & Reading Research" (id `plumbing`, 9 lessons; SHORT label added in tree.js and library.js). Neighbours: fed-corridor and qe-qt kickers now "of 3"; qe-qt footer and deck teaser point here.
- 2026-12-12: two lessons from a C.OG Discord thread on repo stress (intake note `education/intake/cog/2026-12-12-vip-repo-stress-early-warning.md`). shadow-banking-repo-chain (Collateral, Funding & Rehypothecation 3, final; CONCEPT) + -micro deck + whiteboard `shadow_banking` + class: the money fund → dealer → hedge fund chain, GC vs specials, haircut = leverage and the forced-sale share 1 − h0/h1, September 2019 (FRED: SOFR 2.20 → 5.25, IOER 2.10, reserves ≈ $1.4tn), March 2020; desk stamps funding-stress, repo-stress-range, nbfi-rates-vol and an untested SOFR 99th-minus-median card. On the macro and plumbing paths. dark-pools-off-exchange-trading (Market Microstructure 7, final; CONCEPT) + -micro + whiteboard `dark_pools` + class; on the systems path. Class narration rendered in a cloud session but NOT committed (timing.json needs the R2 upload, which needs R2 keys): run build_class.py + upload_class_audio_r2.py on the laptop.

- 2026-12-16: cog Course Notes 7 (open-interest-course.html) rewritten against the course's **December 2026 edition**, which corrects its own October one. 57 edits, no new lesson. Withdrawn: the "walls run out of fuel" mechanism (at the strike delta ≈ 0.50, so a dealer who sold the calls is HALF hedged and keeps buying through it; resistance needs dealers to OWN the calls) — its intuition box, the amber "misconception" box, the call/put-wall traces, the mental-model table and self-test Q9/Q10/Q11 all rewritten two-sided. Corrected: market scale ($846T notional ≈ 2.66×, $22T market value = 7%, was "$700T ≈ 7×"); max-pain formula (sums over FINISH prices, not `max(0, strike − price)`); heatmap shading is per-column; gamma grows as 1/√t and FALLS away from the strike; CME is not the largest exchange; free login now required; UK publication hours; weekday-coded weeklies; monthly expiry is not reliably the third Friday; the 10-minute quote-delay trap; JPY basis sign; index CFDs come in two kinds. Added: the carry sum as a check on a measured basis, break-even win rates on F1/F3/F2 (18%/38%/46%), each framework's dealer assumption (F1 and F3 assume opposite things about the same wall), and the brake-vs-accelerator test. **Honesty fix:** the old amber takeaway said "none of the five frameworks have been run through the harness" — untrue. Replaced with the desk's three nulls (wall-placebo, oi-max-pain, gamma-regime-trades-fx −0.081 R [−0.124, −0.039]) inside DESK markers, plus the note that the wall test's first audit failed on exactly Lesson 03's two traps (missing futures–CFD basis, missing call/put swap on inverted pairs). Verbatim sources refreshed in `education/bank-verbatim/Lesson-0*-*/PAGE_TEXT.md` (October kept as `PAGE_TEXT_2026-10-20.md`); digest `education/open-interest-course-notes.md` leads with a 19-row table of what changed. Pitfall learned: this page uses literal Unicode (— ≈ × →), not HTML entities, so entity-based edits silently match nothing.
- 2026-12-27: twelve new lessons, each full + -micro + class. New hub category and skill-tree route **Trader Foundations** (route id `trader`): fx-market-basics (also Core lesson 1, so it is the first lesson a new learner is offered), leverage-margin-order-types, stops-volatility-targeting, risk-on-risk-off-dollar-smile, trend-following-momentum, carry-trade. Macro & FX Theory 5 to 10: inflation-cpi-pce-data-releases, balance-of-payments-terms-of-trade, real-yields-term-premium, positioning-cot-report, fx-intervention, cross-currency-basis. implied-vol-smile-skew brought up to the house standard. Whiteboards added the same day (fxbasics, margin, sizing, dollarsmile, trendrule, carryunwind, basemonth, twobooks, twocuts, crowdedexit, reserveclock, swapdollar, smilelean). Spoken dialogues recorded; **class narration NOT rendered** (needs the R2 upload): on the laptop run `python education/tools/build_class.py --models DIR <slugs>` then `railway run python scripts/upload_class_audio_r2.py <slugs>`. Until then the class page uses the browser's voice.
- 2026-12-27 (second batch): twelve lessons, each full + -micro + class + whiteboard, fact-checked by a separate reader before recording, in four new hub categories and four new routes. **Hands-On Analyst** (`handson`): python-first-analysis, hypothesis-testing-p-values (also added to Core before multiple-testing). **Futures & Commodities** (`futures`): futures-contracts-ticks-margin, futures-curve-roll, gold-what-drives-it, oil-energy-markets. **Data & Releases** (`releases`): jobs-report-payrolls, growth-gdp-pmi, fed-funds-futures-rate-expectations. **Shares, Credit & the Trading Day** (`markets`): equity-indices-basics, credit-spreads-cds, intraday-patterns-volume. New page lab.html (ten checked exercises on frozen public data). The skill tree shows each lesson's level, read from its hub pill; in these four categories the level is set per lesson. Dated facts to refresh in 2027: December 2026 gold, oil, stock and OPEC+ figures, November 2026 jobs, Q3 2026 GDP.
