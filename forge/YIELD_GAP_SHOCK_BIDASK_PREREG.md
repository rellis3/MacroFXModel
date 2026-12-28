# yield-gap-shock-bidask — does the frozen 5-day yield-gap shock rule still pay when it is filled at real bid and ask prices?

**Pre-registered 2026-12-28, before any outcome was computed.** Owner, 2026-12-28: "Run the bid/ask re-run of the yield-gap shock."

| | |
|---|---|
| ID / ledger id | `yield-gap-shock-bidask` (one scored cell) |
| Branch | main (laptop) |
| Register row | `plans/RESEARCH_REGISTER.md` → `yield-gap-shock-bidask` |
| Data | 15 FX pairs of USD/EUR/GBP/JPY/AUD/CAD (the list in `scripts/midnight-daily-bias-backfill/fetch.mjs`). Calls: the same panel as the parent studies (Yahoo London-midnight snapshots for sigma and the Yahoo arm, 2y yields from `js/yield2y.js` sources). Fills: OANDA M1 bid/ask, `data/m1_bidask/<pair>_m1.parquet`. Window: call dates 2016-11-01 → exits by the 2026-08-22 midnight (the parents' lock; sessions after 2026-08-21 are not scored) |
| Seed | `20261228` |
| Uncertainty | circular block bootstrap of the daily portfolio series, block max(20, h) = 20 days, B = 2000 (the parent's `boot`, unchanged); 500 random-side placebo draws |
| Scripts / outputs | `scripts/yield-gap-shock-bidask/run.py` → `analysis/output/yield-gap-shock-bidask/` |
| Harness | own script; it executes `scripts/macro-input-horizon-map/map.py` up to its scoring loop (as `confirm.py` does) so the panel, z-score, daily portfolio and bootstrap are the parent's code unchanged |

## 1. The claim
The rule frozen in `macro-input-horizon-map` and confirmed on 2005-15 in `macro-input-horizon-map-confirm` (cell F5-h3): at each London midnight D, for each pair, F5 = today's 2y yield gap (base minus quote, last observation dated before D) minus the gap five observations earlier; z = F5 / (sd of the pair's previous 250 F5 rows, at least 60); when |z| ≥ 1.5 take the side of z and hold three trading days, midnight to midnight. The claim scored here: **filled at OANDA's quoted bid and ask, the rule's mean net result per trade is above zero.** Nothing in the rule is changed or tuned.

## 2. Why it is not already settled
The banked entries (`macro-input-horizon-map-F5-h3` CONTEXT, `macro-input-horizon-map-confirm-F5-h3` VALIDATED, +0.085 on 2005-15) used Yahoo midnight snapshots and a flat 0.03 sigma round-trip cost. London midnight is 19:00 New York, a thin hour; the real spread there has never been measured against that 0.03. The Book's own use line says the trigger is "not live until t ≥ 3 or a bid/ask M1 re-run holds". This is that re-run. It is a different question from the parents: not "is there direction" but "does the cost assumption hold".

**What this cannot be.** OANDA bid/ask history starts 2016-10-23. So the scored window is 2016-11 → 2026-08, which is the parent's fitting period (2016-22, net +0.016 at 0.03 cost) plus the parent's seen out-of-sample period (2023-26, +0.131). It is **not new out-of-sample evidence of direction**. The decade that validated the rule (2005-15) has no bid/ask data and is not re-scored.

## 3. Definitions, fixed in advance
- **Calls**: rows of the parent panel with a finite z_F5 and |z_F5| ≥ 1.5, D from 2016-11-01, exit date E3 (the Yahoo bar three rows on) ≤ 2026-08-22. The parent's A1 screen (pair-days moving more than 8 trailing sigma) is applied as in `confirm.py`; the unscreened figure is printed beside it.
- **Entry bar**: the first M1 bar at or after 00:00 Europe/London on D. **Exit bar**: the first M1 bar at or after 00:00 Europe/London on E3. A call whose entry or exit bar is more than 30 minutes after midnight, or missing, is dropped and counted.
- **Honest fill (the headline)**: worst quote inside the bar. Long: buy at the entry bar's highest ask, sell at the exit bar's lowest bid. Short: sell at the entry bar's lowest bid, buy at the exit bar's highest ask. The signal is known before midnight (yields dated before D), so no decision uses the entry bar; the worst-in-bar quote covers not being first in the minute.
- **Optimistic fill (printed beside it)**: the bar's opening quotes (ask open / bid open).
- **Outcome unit**: side × ln(exit / entry) / (sig × √3), sig = the panel's trailing 20-day sd of Yahoo midnight-to-midnight moves — the parents' unit, so figures compare directly.
- **Daily portfolio**: the parent's `daily`: per call date, the mean over that date's calls. No further cost is subtracted in the bid/ask arms (the spread is in the fills).
- **Financing arm (printed, gated as a disclosure, see §4)**: honest fill minus OANDA financing for the nights held, from `data/costs/financing_daily.parquet` (annual % for long and short per instrument, the entry date's rate × calendar days held / 365; modelled before 2026-09-20). 
- **Measured cost**: per call, (Yahoo-arm gross outcome on OANDA mid opens) minus (honest outcome), in sigma × √3 units and re-expressed as a round trip in daily sigma for comparison with the flat 0.03.

## 4. Hypotheses
**Expectation (written before the run):** none stated as a prediction. The parent figures at flat cost on these years were +0.016 (2016-22) and +0.131 (2023-26); what real midnight spreads leave of that is the unknown this run measures.

**THE GATE (primary cell, alpha 0.05, one cell).** VALIDATED needs all of:
1. honest-fill net: bootstrap 95% CI lower bound > 0 (one-sided p ≤ 0.05);
2. honest-fill net > the 95th percentile of 500 random-side placebo books on the same calls and fills;
3. both halves positive (calls 2016-11-01 → 2021-09-30, and 2021-10-01 → lock);
4. **control passed** (below).
Otherwise: UNDERPOWERED if the CI upper bound ≥ 0.05 and the MDE (2.8 × CI half-width / 1.96) > 0.05; else NULL. (The parent's rule, unchanged.)

**Disclosed with the verdict, whatever it is** (computed checks are part of the record): the optimistic-fill net, the financing-arm net with its CI, the measured round-trip cost against 0.03, the count of dropped calls, the result by year and by pair, and the split 2016-22 / 2023-26.

**CONTROL (must pass before any verdict word is used).** On the same panel, the parent's own arithmetic (Yahoo outcome, flat 0.03) for the parent's OOS window (D ≥ 2023-01-01, E3 ≤ 2026-08-22) must give a net within ±0.03 of the banked +0.131, and the per-call outcome on OANDA mid opens must correlate ≥ 0.95 with the Yahoo outcome. If either fails the data are not the parents' data and the run is reported as a fault, not a result.

**THE MIRROR.** The reversed side (fade the shock) at honest fills is printed; a rule that pays both ways is a fill artefact.

**Descriptive arm (no verdict):** the same calls entered and exited at 07:00 London (first M1 bar at or after 07:00 on D and on E3), honest fills — a tighter-spread hour; if used later it needs its own prereg.

## 5. Power
The parent had about 5,200 calls per decade on these 15 pairs and CI half-widths of about 0.06 (2005-15) and 0.12 (2023-26, 3.6 years). This window is about 9.8 years, so a half-width near 0.06 and an MDE near 0.08 are expected: the design can see an effect the size of the 2005-15 one (+0.085) only marginally, and cannot confirm a smaller one. A CI that spans zero with an upper bound above 0.05 will be UNDERPOWERED, not NULL. The measured-cost figure does not depend on power: it is an average of about 5,000 spreads.

## 6. Multiplicity
One scored cell (F5, h = 3, |z| ≥ 1.5, honest fill), one alpha of 0.05. The optimistic, financing, mirror, 07:00 and split figures are disclosures, not cells. Trial count for the ledger: 1.

## 7. What this does NOT test
- Direction on unseen years: the window is fitting period plus seen out-of-sample.
- 2005-15 at real spreads: no bid/ask data; applying today's measured cost to that decade's gross is printed as arithmetic only, and spreads then were likely wider.
- Slippage beyond the quoted spread, size, or a live record. The forward shadow record is a separate step.
- Any other horizon, threshold or input.

## 8. What each verdict changes
- VALIDATED: the Book's condition "a bid/ask M1 re-run holds" is met; the trigger stays shadow-only until its forward record is opened (protocol step 7), with the caveat in §2 attached to every mention.
- NULL: the rule does not survive real midnight spreads on 2016-26; the parent entry gets that line, and the trigger is described as a gross effect that costs remove at this entry hour.
- UNDERPOWERED: the cost is measured and reported; the cell cannot say either way; the parent's status (shadow only) is unchanged.

## Amendments

**A1 — POST-HOC (results seen), 2026-12-28.** From the independent bug audit; it demotes and describes, it promotes nothing.
- "Yahoo London-midnight snapshots" in the Data row and §3 is wrong for summer: Yahoo's daily open is the 00:00 UTC price all year (01:00 London in BST). The fills and the signal are unaffected; the sigma scale moves gross by about 0.001. Recorded as a data fault.
- §1 says "mean net result per trade"; §3 fixes the daily portfolio (mean over the day's calls, then the mean of days), which is what was scored and bootstrapped. The per-call mean (+0.005) is printed beside the per-day headline (+0.034).
- The A1 screen inherited from the parent removed five real moves among six calls; the unscreened figure is printed and gives the same verdict.
