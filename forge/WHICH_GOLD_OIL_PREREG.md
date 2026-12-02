# which-gold-oil — Which gold is trading now, and is oil a third leg?

**Pre-registered 2026-12-02, before any outcome was computed.**

| | |
|---|---|
| ID / ledger id | `which-gold-oil` |
| Branch | `main` (shared working tree; committed locally, pushed once with the results) |
| Register row | `plans/RESEARCH_REGISTER.md` → `which-gold-oil` |
| Data | OANDA XAU_USD and XAG_USD daily closes (London-day alignment), FRED DFII10, DTWEXBGS, DCOILBRENTEU; 2010-10 → latest common close (late Nov 2026). **Not cut at 2026-08-21**: the question is about Oct–Nov 2026, which the banked run never saw, and the owner's rule is that analysis shows all data (2026-12-02). Descriptive study; no trading rule is fitted, so the lockbox layers are not touched |
| Seed | `20261202` |
| Uncertainty | circular block shuffle of gold returns against the driver rows, block 20 sessions, B = 500 |
| Scripts / outputs | `scripts/which-gold-oil/run.mjs` → `analysis/output/which-gold-oil/` |
| Harness | own script (extends `analysis/four_golds_study.mjs` G2; run via `python scratchpad/runstudy.py` for the OANDA key) |

## Run brief (plain English)

- **What:** every 5 sessions, take the last 60 sessions and ask which of three things gold's daily moves have been
  following: the real yield, the dollar, or oil. The t-stat (|t| ≥ 2) of each one in a single regression decides it.
- **Why:** the bias engine weights gold 25% real yield and 25% dollar every day. If, most of the time, neither is what gold
  is following, or oil is doing the work, those fixed weights and the macro chain's gold links are wrong. The page we
  learned from says the real-yield link died in October and oil took over.
- **Rule:** a leg "drives" a window when its t-stat clears 2. We count how often that happens by chance by shuffling gold's
  returns in 20-session blocks (keeping its own clustering) and re-running 500 times. A leg is only real if it clears 2
  more often than the shuffled version does (95th percentile).
- **Outcomes:** (a) oil adds a leg: the chip and the chain get an oil state, and a V2 shadow switch for driver-weighted gold
  becomes worth building; (b) oil only re-labels "dollar" windows: no new link, the dollar already carries it;
  (c) oil is inside the noise: the page's oil story was 2026-only description. Either way we get today's label.
- **Tool check first:** the two-leg version on 2010-10 → 2026-08-21 must reproduce the banked G2 shares (rates 19%, dollar
  18%, both 16%, neither 45%, ±1pp); if it doesn't, stop and find out why before reading anything new.

## 1. The claim

"The Refinancing Wall" page (`education/intake/informational/pasted-explainers/2026-11-30-refinancing-wall.md`):
weekly gold correlation with Δ real yield −0.51 (Jan–Sep 2026) → +0.08 (Oct–Nov); with the dollar −0.42 → −0.62; with
Brent −0.32 → −0.54. "In 2026, weeks when Brent rose were usually weeks when gold fell." `gold-drivers` Q1.

## 2. Why it is not already settled

`which-gold` (CONTEXT, 2026-09-21) labelled windows on two legs only and ended 2026-09-10. It has no oil leg and has not
seen Oct–Nov. `oil-to-breakevens` (NULL) is about oil → breakevens timing, not gold. This adds a leg and new data; it does
not re-cut a null.

## 3. Definitions

- **Rows:** London-day sessions where gold, DFII10, DTWEXBGS and Brent all have a value on that date and the previous
  row. g = 100·Δlog gold; dr = 100·Δ DFII10 (bp); dd = 100·Δlog dollar; dO = 100·Δlog Brent. Same-day changes (description, no lead).
- **Window:** 60 rows, stepped by 5. OLS g ~ 1 + dr + dd + dO, plain t-stats.
- **Labels per leg:** real drives if t_real ≤ −2; dollar if t_dxy ≤ −2; oil− if t_oil ≤ −2 (the page's 2026 sign); oil+ if
  t_oil ≥ 2 (the inflation-hedge sign). A wrong-sign real/dollar (t ≥ 2) is reported separately. A window can carry several.
  "Neither" = no leg drives in either direction.
- **Collinearity:** the rolling correlation of dd and dO and the VIF of each leg per window, reported.
- **Knowable when:** the window's last close. Nothing forward-looking is scored.

## 4. Hypotheses

- **THE GATE (H1):** over all 60-session windows, the share with |t_oil| ≥ 2 exceeds the shuffle's 95th percentile of
  that share.
- **H2 (description):** shares by year and for every window ending Sep–Nov 2026; the latest label.
- **H3 (does oil take from dollar?):** of the windows where oil drives, the share where dollar also drives, against the
  shuffle.
- **THE MIRROR:** the same on silver (XAG_USD). Real legs should show on both metals; a gold-only oil leg is suspect.
- **Sensitivity:** 20- and 120-session windows, described only.

## 5. Power

With 60 rows, |t| ≥ 2 corresponds to a partial correlation of about 0.26, so only a leg explaining about 7% of daily gold
variance in a window is seen. The shuffle sets the false-label rate empirically (about 5% per tail expected). With
~800 windows, a 3pp excess over the shuffle's p95 is visible. Smaller, real links will read as "neither": that is the
design's floor, as it was in `which-gold`.

## 6. Multiplicity

One gated test (H1, oil leg, 60 sessions). H2, H3, the mirror and the 20/120 windows are description and carry no verdict
of their own.

## 7. What it does NOT test

Whether any label forecasts gold's direction or range (that is `gold-drivers` Q2), or anything intraday.

## 8. What each verdict changes

- **CONTEXT, oil leg present** (H1 passes): add an oil state to the which-gold chip and propose an oil → gold chain link;
  `gold-drivers` Q2 uses the 3-leg label.
- **CONTEXT, no oil leg** (H1 fails): the chip stays two-legged; the page's oil sentence is filed as 2026 description.
- Either way, the latest label and the 2026 path go on the gold card. The best verdict is CONTEXT (descriptive).

## Amendments
