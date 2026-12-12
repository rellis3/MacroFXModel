# evidence-live-audit: results (2026-11-28)

A code-level audit of VALIDATED Evidence Book entries that had no audit status, starting with the ones a live surface
depends on. Audit, not a study: no study was re-run. Each row comes from reading the study code against data-rules
(point in time, date alignment, sessions and bars, units, population, multiple testing, lockbox, benchmark).

- Rows: `analysis/output/evidence-live-audit/LIVE_AUDIT.csv`, written by `scripts/evidence-live-audit/rows.mjs`.
- Merged into `js/evidenceAudit.js` by `scripts/repo-review/build_evidence_audit.mjs`, which now reads later audit
  batches after the 2026-10-31 CSV. Each new row carries its own date (2026-11-28). `citable()` in `js/deskEvidence.js`
  now quotes that date in the prompt tag, not the 2026-10-31 batch date.
- On the site, the status shows wherever the audit is already read: Evidence Book grades (`evidence.html` via
  `evidenceGrade.gradeAll`), and the `[tag]` on every entry in the AI prompts (`server.js` evidenceBrief: end-of-day
  review, Head of Research, research proposals).

## Scope

There were 152 VALIDATED entries with no audit status: 28 study entries and 124 per-instrument `ladder-v2-*` /
`exhaustion-v2-*` cells. Live dependency was found by grepping js/, server.js and the pages for each id and for the
logic each one supports. Note: every entry reaches a live surface in one sense, because `server.js` puts the whole
Evidence Book into the end-of-day and research prompts with its `citable()` tag.

**Covered: 33 of 152.** That is all 28 non-ladder entries plus a sample of 5 ladder/exhaustion cells.
**Not covered: 119** ladder-v2 / exhaustion-v2 cells (the sample covers the engine they share, `scripts/ladder-v2/ladder.py`
and `scripts/exhaustion-v2/`, but each cell's own report was not read).

| Status | n | Ids |
|---|---|---|
| stands | 18 | hedge-finder-book-es, hedge-method-comparison, hedge-today-pick, pre-release-ranging, pre-release-ranging-share, gold-calc-upgrades, ladder-v2-gold, ladder-v2-nq-fut, ladder-v2-gbpusd, exhaustion-v2-spx500, exhaustion-v2-lockbox, noise-area-momentum-spy, noise-area-build-wf, vol-layer-feedback-confirm-{persist, morning, qlike-plain, qlike-chosen, cov75} |
| reopened | 3 | bias-fast-lag (DESIGN), fqt-p90-follow (DESIGN), gold-line-system-base-mae (FRAGILE) |
| unverified | 12 | vol-layer-rv5-increment, vol-layer-state-confirm-{over, error}, vol-layer-jumps-confirm-touch, vol-layer-stops-confirm-{skill, steady}, vol-layer-features-confirm-{tod, fr, eq}, vol-layer-sizing-confirm-{a, b, e} |

## Live-dependent entries

| Id | Live surface | Status | One line |
|---|---|---|---|
| hedge-finder-book-es | Desk Terminal hedge card | stands | Hedge picked by the live `corrMath.bookHedges` from data up to the day before; random-candidate placebo; lockbox respected |
| hedge-method-comparison | Desk Terminal Hedges tab (EWMA beside OLS60) | stands | Every weight uses returns before t; one NY-close clock; BH across methods |
| hedge-today-pick | Desk Terminal hedge Today mode | stands | Session weights from earlier sessions and the previous NY close; positive control passes |
| bias-fast-lag | Through the day lag flag (`biasFastCore.LAG_FLAG`) | **reopened** | Fails the prereg's own BH on the statistic its verdict rests on (see below) |
| pre-release-ranging | Desk Terminal release-day card | stands | Matched same-clock controls, pseudo-event DiD, point-in-time HAR sigma, date-cluster bootstrap |
| pre-release-ranging-share | Desk Terminal release-day card | stands | Computation sound; the entry already says it is mostly mechanical and is not separate evidence |
| fqt-p90-follow | Forecast Reversion style `j_p90_follow` | **reopened** | No drift benchmark for a direction-follow trade; 90% interval, no correction across 4 parts; entry-bar stop not checked |
| gold-calc-upgrades | Pre-open shadow export, vol-forecast-v3 | stands | A3 lookahead fix verified in code; live module uses the same definitions |
| gold-line-system-base-mae | gold-line-system.html (no live change) | **reopened** | Shares the simulator whose same-minute retouch fills carry the edge on M1 |
| ladder-v2-gold, -nq-fut, -gbpusd | ladder-v2 shadow export | stands (sample) | Sigma known before 00:00 London; per-year fits; winner re-selected in every bootstrap draw |
| exhaustion-v2-spx500, -lockbox | exhaustion odds on the shadow export | stands (sample) | Touch features from bars before the touch; vol clock and model per test year; one-shot holdout |

## Defects found (reopened)

### bias-fast-lag (DESIGN)
The mechanics are point in time: betas from the 120 sessions before, the call at the slot, the outcome from the slot
forward, the same module as the live shadow. The defect is in the inference. Amendment A2 found that the prereg's
session-mean statistic looks ahead, through its weights, and rests every verdict on the call-weighted statistic. On
that statistic the three hypotheses have p = 0.094 (H1), 0.218 (H2) and 0.040 (H3). The prereg's BH at q = 0.10
across H1-H3 rejects nothing: 0.040 > 0.033, 0.094 > 0.067, 0.218 > 0.10. The BH pass in the results applies only to the
contaminated statistic. The "dollar pairs only" scope is also a post-hoc per-market split of a pooled gate. That gate
needed 8 of 12 markets positive and got exactly 8 (7 dollar pairs and SPX500). Reading: an UNDERPOWERED lead for the
dollar pairs. **Live impact:** the Through the day lag flag on the FX pairs should be labelled a candidate with a forward
record, not a validated finding. The flag logic itself needs no change.

### fqt-p90-follow (DESIGN)
The lines are point in time: the QLIKE arm is picked per line by a yearly walk-forward. Three problems with the word
VALIDATED:
1. It is a direction-follow trade judged against zero in a rising 2020-26 sample, with no same-time same-direction
   random-entry benchmark. The split is upside +0.115R and downside -0.009R.
2. The pass rests on a 90% interval (lower +0.007R), with no correction across parts A-D. This was registered that
   way, but it is a weak bar.
3. The simulator does not check the stop on the entry bar. The exit loop starts at bar k+1, so an M1 bar that
   triggers p90 and falls back to p75 is not stopped. This is an optimistic bias of unmeasured size.

**Live impact:** the Forecast Reversion style button calls it "pre-registered". It should carry "reopened: no drift
benchmark" until the drift-controlled confirm runs.

### gold-line-system-base-mae (FRAGILE)
`scripts/gold-line-system-jordan/run.py` imports the base study's simulator. Its A1 entry-rule switch shows the
same-minute retouch fills carry +210R of +226R, and ignoring them gives +0.032R. The simulator fills in the poking
minute only when that minute closes back through the line, which is a favourable selection that M1 bars cannot avoid.
The 18-line base shares this simulator, and its edge sits in the smallest stops and the top 1% of trades, the pattern
this effect would leave. NQ/EURUSD replication also failed (7f72fb37). **Live impact:** none on live calcs (the entry
says no live change). The gold-line-system page should note the same-minute caveat; that page belongs to the session
running gold-line-system, so it was not edited here.

## Unverified (why)
- vol-layer-rv5-increment: the features are lagged and the folds embargoed. But the feature is scaled by
  `live_sig_daily`, the live estimator, whose per-instrument settings were chosen on data to 2025-08. This is the same
  settings-choice leak the vol-layer review found in stage 3. Its size was not measured.
- The 11 vol-layer stage-4 cells (state, jumps, stops, features, sizing): only the headers were read. They show a frozen
  discovery, one scoring of 2023-01 to 2026-08-20, the point-in-time sigma as primary, and an M1 cut before the
  lockbox. The cell mechanics were not traced. None drives a live calc; they show on the vol-layer research page and in
  the prompts.

## Notes that are not defects
- pre-release-ranging: the matched controls include later weeks, which is fine for a description. A coverage filter
  reads post-release bars, but it is applied to events and controls alike.
- hedge-finder-book-es: H.10 noon FX against the 16:00 NQ close is a timing mismatch. It applies to the fit and to the
  P&L alike.
- exhaustion-v2-lockbox: parameters were frozen before the holdout according to the prereg. That freeze was not
  re-verified by hash.
- ladder-v2 cells: the quintile edges of the regime variable are cut on the pooled test rows. They are used as a
  grouping, never as a forecast input.

## Not done
- 119 ladder-v2 / exhaustion-v2 cells were not audited individually.
- No study was re-run, so no defect has been sized.
- No page text was changed. The live-impact wording above is for the owner or the owning sessions to apply.

## Batch 2 (live-audit-2, 2026-12-11)

Scope: the 10 VALIDATED entries banked on 2026-12-11 by the unbanked-prereg sweep, the 12 left UNVERIFIED above, and
`reversal-hour` (validated on a memory note, NOT-REPRODUCIBLE on 2026-10-31, contradicted by IEP Stage 3). Code read,
checklist of point in time, alignment, population, units/costs, selection and multiplicity, benchmark, and match to the
prereg. No study re-run: the row-level inputs (rangebook JSON, NT8 exports, IEP data, forecast_history) are gitignored.
Rows appended to `LIVE_AUDIT.csv` with batch `live-audit-2`; `js/evidenceAudit.js` rebuilt.

**23 entries: 18 stand, 5 reopened.** All 12 earlier unverified vol-layer cells now stand.

| Id | Audit | Status | Finding | Re-test |
|---|---|---|---|---|
| break-ivrv | DESIGN | REOPENED | Checklist 1-7 done. Point in time is clean: IV/RV comes from the CVOL row dated strictly before the London trade date (break_ivrv_test.py:16-18), the tercile edges are from 2016-22, a 2-day IV lag gives the same number, and the fills are conservative (stop is checked before target, R is net of one spread). The defect is the design. The lead (IV/RV split of the same BREAK trades, every year 2016-2026) was seen before the prereg. Check 4 (bottom below top in all 4 cells) restates that seen table (ASYMMETRIC_TRADES_RESULTS.md:15-19: e.g. 0.1σ 10R low -0.180 / high +0.159). Checks 2, 3 and 5 are subsets of those same trades. Check 1 swaps the IV source but uses the same trades, the same RV and only 2020-09 onwards, the strong period. So the 5/5 PASS adds almost no independent evidence. On top of that it is fragile: the best 1% of trades carry 64% (median trade -1.09R), 2016-19 is -0.070R, the edge is about one spread (+1 spread leaves +0.005R), and the later pre-2020 test is null (rule-a-pre2020). The entry's use text admits most of this, but the verdict word VALIDATED for 'make money after spread' is not supported. | Score the fixed rule (CVOL/iv30 edges 1.05/1.27, 0.1/0.2σ x 5R/10R, entries 00:00-10:00 London) on data the lead never saw: the forward paper record from 2026-08-21 (post-lockbox), with a pre-set n (MDE about 0.1R needs roughly 2,000+ trades at this R variance), instrument-day clustered CI and one extra spread of slippage. Until then bank it as CONTEXT/UNDERPOWERED, not VALIDATED. |
| range-book-eurusd-reach-event | PLAUSIBLE | STANDS | Checklist 1-7 done. The train/test split is by date (2016-03 to 2022-12 / 2023-01 to 2026-08-20, inside the lockbox). Cell tables are fitted on train only, with back-off at n<50 and Laplace smoothing. BSS is against the base table on the same test rows, with a 1,000x bootstrap over days. Pre-day features are checked by future-scramble. The known in-sample issue: the frozen ladder (last walk-forward fold, through 2025) sets line positions and the σ unit, and its event multiplier (forecastLadder.js:102,111) uses data from the test years. Both the base table and base+event read the same lines, and the multiplier is a frozen per-tag constant. So a leaked multiplier would shrink the event residual left for the table, not create a train-to-test agreement. That does not favour the +event model. Minor points: the calendar proxy ends 2026-07-02, so test days after that are tagged 'none' (dilutes the effect, doesn't inflate it). There are 34 variable tests across Books A/B/C with no correction, but event's lower bound of +0.0039 (about 3.9 SE) would survive Bonferroni at 34. |  |
| approach-book-eurusd-info | DESIGN | REOPENED | Checklist 1-7 done. Point in time is clean: features come only from bars before the pass bar (future-scramble check), folds are walk-forward by year with about 5 trading days of embargo, and the Brier day bootstrap is correct. The defect: the GBM's context columns include dc and df (approach_score.py:98), the distances in σ from the passed line to the continue target and the fade target (seq_build.mjs:33). The outcome is exactly the race between those two lines, so dc/df carry most of the gambler's-ruin geometry (P(cont) is roughly df/(dc+df)). They are not among the prereg's registered context features (prereg :29-31), and the base model (line family x pass x hour) does not get them. So the +0.0458 BSS may come mainly from race geometry, not from 'how price arrives'. The claim and the use text ('volume, momentum shift the odds') credit the approach. The descriptive rel-volume split (43% vs 29% test) suggests the approach features do carry some information, but the banked number does not isolate it. | Re-run Test 2a with the same folds as three models: (i) the base table, (ii) a GBM on the context features alone (fam, side, pass, londonMin, used, dc, df), (iii) context + approach features. Score (iii) vs (ii) with the 1,000x day bootstrap. The claim stands only if that interval is above 0. Data is not in the repo (eurusd_approach.json is gitignored), so regenerate with approach_build.mjs first. |
| crosspair-range-book-pooled | PLAUSIBLE | STANDS | Checklist 1-7 done. The leave-one-out pool is built from the other 15 instruments' TRAIN counts only (crosspair_score.py:47-49). Pooled and own are scored on the same test rows of the target pair. Buckets and back-off are identical to the EURUSD book, and the bootstrap is over days within one pair, which is correct here. The ladder widths fitted with folds reaching 2025 affect own and pooled equally, so they don't favour either. The test matches the prereg (CI upper bound >= 0 on >= 13/16). One design limit, not a reopen: 'no worse' is shown as 'not significantly worse' with no equivalence margin. The intervals are narrow (about +/-0.008), many pairs are significantly better, and only USDJPY Book A is worse (-0.010). |  |
| crosspair-range-book-bigday | PLAUSIBLE | STANDS | Checklist 1-7 done. The features are point in time: every rolling realised feature is shift(1), and CVOL is the latest row dated strictly before the day (daytable.py:33-41). Walk-forward by year 2023-26 with a 5-day embargo and settings fixed from the EURUSD prereg. EURUSD is excluded from the count. The benchmark 'lines' quantile is log(hl90/hl50) from the frozen in-sample widths, which favours the lines, so beating them is conservative. Bug found: the pooled interval resamples pair/date groups (crosspair_model.py:41,49-52; daytable.py:64-71), not dates, so it ignores same-day correlation across the 6 USD/gold series and is too narrow. It does not change this verdict: M3 beats the lines on 6/6 (5/6 individually significant), and even fully correlated pairs would widen the pooled interval to about the single-pair width (+/-0.04), leaving roughly [+0.007, +0.087] around +0.047, still above 0. The 6 pairs are new, but the years 2023-26 are the same ones the EURUSD finding came from. |  |
| crosspair-range-book-iv | BUG | REOPENED | Checklist 1-7 done. The model is point in time and walk-forward like bigday. The bug: the pooled M3-vs-M2 interval comes from a bootstrap over pair/date groups. The 6 series are stacked as independent days, so same-date co-movement (CVOL and range shocks are largely shared across USD pairs and gold) is ignored. The pooled half-width (+/-0.013) is about the single-pair half-width (about +/-0.03) divided by sqrt(6), i.e. the independence assumption exactly. Only 2 of 6 pairs are individually significant. With same-day correlation of the loss differentials around 0.5 or more, a date-clustered interval would reach about +/-0.024 to 0.03 and could include 0. The gate (pooled interval above 0) may not hold. | Recompute the pooled M3-vs-M2 0.90 pinball skill with the bootstrap resampling DATES (group = date, summing the 6 instruments' losses per date) on the same walk-forward predictions. It stands if the lower bound stays above 0. Cheap: regenerate the per-pair records (eurusd_build.mjs) and change one groups argument. |
| futures-vol-intraday | PLAUSIBLE | STANDS | Checklist 1-7 done. Every regressor for session t comes from sessions <= t-1, the HAR is refit causally, smearing uses only earlier out-of-sample residuals, and widths are fitted on each fold's training rows. The C0/A0 integrity gate (1.0004) shows the harness reproduces the incumbent. The pass rule (CI upper < 1, both halves, >= 9/12 roots, exceed-rate 0.20-0.30) is coded as registered, and only C1 is pass/fail. Minor points: the authors looked at NQ/ES before the full run (disclosed). The futures OOS runs to 2026-10, past 2026-08-21, but the futures archive is not the OANDA H-A lockbox and no frozen layer is scored. Inputs (analysis/output/nt8, gitignored) are local only. The later vol-layer-rv5-increment study (34 CFD instruments, about 1.2% gain) points the same way, but it is itself unverified. |  |
| futures-vol-cfd | PLAUSIBLE | STANDS | Checklist 1-7 done. Date alignment is correct: load_daily's naive-UTC session start is re-keyed to the London date before the inner join, and both sigmas for date t use sessions <= t-1. B2 and B4 vs B0 are scored on the same CFD rows under the registered four rules, and Steps 2 and 2b were each registered before their numbers. Wording caveat, not a defect: the 'live CFD daily HAR' control is forge's HAR on london22 GK bars, not the live sigma. The live sigma is NY-close bars (data-rules item 2), and vol-forecast-v3 is persistence + IV. So 'beats the live sigma' was not literally tested. The control used matches the target session, which makes it a fair and likely stronger benchmark. Inputs are local only. |  |
| iep-time-hour-cons | PLAUSIBLE | STANDS | Checklist 1-7 done. The state, sigma, barrier unit and vol-time profile are all point in time: the profile is from the pre-2022 discovery block. M0 and M0+hour are fitted walk-forward by year and scored on complete test rows. The credit rule and Holm over 12 are coded as registered. One thing to note: M0 and M0+hour are fitted on different random 300k training subsamples (shared RNG, iep_time.py:104-105), which adds noise but no bias. The known concern is real. Stage 2 had already found hour-band x state interactions on CONS on the same 2022-24 block before IEP-TIME was registered, so the hypothesis was not formed blind to the test data, and this is not independent confirmation (disclosed in the prereg and the entry). I do not reopen it. The effect is a large-sample clock effect: +1.05% [0.85, 1.26], positive in all 3 years and all 4 classes, unchanged without the DST-mismatch weeks. It is the kind of structure that block reuse does not create. A test-block-informed selection would inflate size, not create a 3-year, 4-class sign. |  |
| iep-time-extension-all | FRAGILE | REOPENED | Checklist 1-7 done. The mechanics are point in time: the extension flag and untouched-at-h use first-touch minutes before h*60. The pass rests on a coarse distance control. Inside a z-decile x v_left-tercile bin, rows already past p50 are high-realised-vol days. Refining the same control (z40 x hour x class) takes the effect to +3.14 +/-1.13, with a lower bound near 2.0pp, under the registered 3pp size bar. Adding range used, which is part of the prereg's own M0, takes it to +2.4-2.5pp, below the bar. The registered spec was a logistic with continuous z; the code ran a binned LPM instead, an undisclosed deviation. The registered size gate is met only under the coarsest control, so the effect is small and mostly realised vol already known by h. | Re-score H4d on 2022-24 with the registered logistic (continuous z_up75, log v_left) plus the full M0 (used50x included), date-clustered. Bank VALIDATED only if the effect's 95% interval lower bound clears 3pp; otherwise re-bank as CONTEXT ('about 2.5pp beyond geometry and range used'). |
| reversal-hour | FRAGILE | REOPENED | No code or data underlies the entry. I searched scripts/, forge/ and SessionResearch/ and found no script producing '+10pp at 21:00' or 'XAU +7.6pp', so the existing 2026-10-31 row (NOT-REPRODUCIBLE) still holds. New since then, registered and coded evidence contradicts the claim. IEP Stage 3's late stratum (h 19-21 London, about the 20-22 UTC window) shows reversal in crosses and majors in 2022-24 but none in gold (-1.0 +/-6.7, against the entry's gold +7.6pp). In 2025-26 the sign flips to continuation: majors +5.5 +/-4.8, an interval excluding 0. The IEP prereg itself concludes late-day reversal is unsupported as a rule. The metric differs (CONT\/res after large moves vs 50%, not '+pp above base'), but the direction claim fails across periods. The entry is period-dependent and should not be quoted as validated. | Rebuild the claim in code: reversal share of moves starting 20:00-22:00 UTC vs the same-instrument share at other hours (the stated base), date-clustered CI, EURUSD and GOLD plus the 34-instrument set, reported by year 2016-2026 to 2026-08-21. Re-bank as CONTEXT or NULL unless the sign holds in every period, including 2025-26. |
| vol-layer-rv5-increment | PLAUSIBLE | STANDS | Checklist 1-7 done. rv1 = log(sqrt rv5 / live_sig_daily) shifted 1 session within instrument, rv5m its 5-session mean; betas per class and widths per instrument refit per fold on dates before the fold minus a 5-session embargo; scoring identical to forecast-pick; no lockbox row. The leak question: the script forces --live, so the base sigma of BOTH arms (F.BASE = live_sig_used) and the RV feature's denominator are the fold-5 spec (trained through 2025-08-19) applied to every day. The scored window 2020-08-24 to 2026-08-20 therefore overlaps the settings-choice window on folds 0-4 (about 5/6 of the 52,486 rows); fold 5 (2025-08-20 on) is leak-free because there live_sig_used equals pit_sig_used. Bound from the repo's own output: the leak-free fold 5 gives 0.9912 on all 34 (gain 0.88%, above the 0.5% tie bar) inside the 0.9858-0.9910 spread of the leaky folds, so the leak does not manufacture the effect; the analogous pit-vs-live pair in forecast_fix (B 0.976 pit vs 0.980 live) also shows residual-correction gains no smaller on the honest base. Not bounded: no fold-5 interval is in the repo, and IV-13 fold 5 is 0.9956 (gain 0.44%, under the bar), so the size is closer to about 0.9-1.2% and the IV-13 board pass leans on leaky folds. The VALIDATED word needs only one board, and the all-34 board survives. | Cheap settle: rerun rv5_increment.py without --live (BASE = pit_sig_used, rv1 = log(sqrt rv5 / pit_sig_daily)), and also report the fold-5-only ratio with its date-block interval on the existing --live run. STANDS if the all-34 pit ratio's 95% upper bound is < 1 with gain > 0.5%; mark the IV-13 board CONTEXT if its fold-5 or pit gain is under 0.5%. |
| vol-layer-state-confirm-over | PLAUSIBLE | STANDS | Checklist 1-7 done. Statistic = mean(hl / sigma) in the lowest within-instrument sigma fifth minus the highest, sigma = live_sig_used known at the open, range London 00:00-22:00 from M1, window cut 2023-01-01 to 2026-08-20 with D.date <= LOCK_END asserted. Two traps checked and both closed by outputs: (1) the fifths are cut over the scored window (a sort that uses future sigma values, not outcomes), but the past-only fifths (rank against own previous 252 sessions, run.py:199-210) give +0.246, still above the 0.17 bar; (2) live_sig_used carries the fold-5 settings leak for 2023-01 to 2025-08, but pit_sig_used gives +0.327 vs +0.317. Placebo uses month-block outcome reshuffles (calibrated by construction), lag/terciles/deciles/years all as registered; log-HAR and GARCH-vt are near flat on the same check, so it is not a pure errors-in-variables artefact of any noisy forecast. |  |
| vol-layer-state-confirm-error | PLAUSIBLE | STANDS | Checklist 1-7 done. F5c = EWMA (half-life 10) of e = 0.5 log rv5 - log chosen sigma, shifted 1 within the non-NaN series, minus the expanding mean (>= 20) through t-1: point in time. Chosen sigma comes from line_reaction.lines_chosen, which imports forecast_fix without --live, so its base is pit_sig_used and the fold loop is walk-forward with embargo: no settings leak (unlike rv5-increment). Outcome hl / chosen sigma for session t; lag uses F5c from t-2 (+0.144). Fifths are cut on F5c over the scored window (no past-only version reported for C), a mild sort-on-future-feature, not on outcomes. Caveats, not defects: the S-vs-SI arm choice came from forecast-pick over 2020-26 (already listed by the prereg), and the cell is one family with vol-layer-feedback-confirm-persist (prereg says not to count both). |  |
| vol-layer-jumps-confirm-touch | PLAUSIBLE | STANDS | Checklist 1-7 done. Events read setup columns only; burst threshold from the previous 500 sessions (jump-after). Times converted to ns UTC and London via tz-aware stamps (run.py:75-90). Entry at the close of the last M1 bar inside the burst slot (checked to start within the slot), path from bar j+1, long stop hit on bid low and short on ask high, 60-minute window cut at 22:00 (0% cut). Benchmark 2 Phi(-d/sqrt V) from a discovery-only intraday profile; controls post-stratified on instrument x hour; date-block bootstrap; per-moment shuffle null. Sound. Limits already in the entry: controls are ordinary-session near-burst bars, so the excess includes local vol clustering on burst days and spread widening after bursts (bid/ask path), not a jump-specific effect; bursts in strata with no control keep full weight in the burst mean. sigma = live_sig_used (settings leak) scales both groups equally. |  |
| vol-layer-stops-confirm-skill | PLAUSIBLE | STANDS | Checklist 1-7 done. Both M_full and the M_sigma benchmark are frozen from discovery (frozen_model.json coef) and scored once on 2023-01-02 to 2026-08-20; entries are seeded random minutes, both sides, bid/ask excursions in sigma units from bars after entry; holds ending after 2026-08-20 dropped; date-cluster bootstrap. Step 0 reproduced discovery exactly. The skill is mostly the vol clock (dropping it costs 33% Brier), i.e. a model that knows entry time and horizon variance beats one that knows only d and horizon, which is what the claim says. Both models share live_sig_used, so its settings leak largely cancels; lag sigma gives +4.76%. The model is miscalibrated in level (CITL -0.87pp, cal UNDERPOWERED), which the use text already carries. |  |
| vol-layer-stops-confirm-steady | PLAUSIBLE | STANDS | Checklist 1-7 done. x = hit - 2 Phi(-d/sqrt V) per entry, monthly mean, SD over 44 months, whole-month cluster bootstrap. Fixed stop = L_eod >= d x s_fix/s with s_fix the trailing 252-session median sigma through t-1 (past only); subtracting the sigma-stop random walk from both arms is right for a steadiness-of-risk claim. The claim is close to mechanical for any sigma that tracks vol, but it is what is worded. sigma = live_sig_used, in-sample settings for about 32 of 44 months; not measured in this study, but the sister sizing-confirm cell (same steadiness question, pit primary) moved only from -0.075 (pit) to -0.080 (live), and the effect here (+3.86pp, lag +3.58) is far above that scale. The CI low end (+1.85) is under the +2.0 bar; the gate used the point, as registered. |  |
| vol-layer-features-confirm-tod | PLAUSIBLE | STANDS | Checklist 1-7 done. M1 bid/ask mid on a London grid (tz_convert Europe/London), ffill at most 30 min, leave-own-out signed dollar factor, beta from sessions t-20..t-1 (rolling sum shifted 1), share = out-of-sample R2 by bucket. USDCAD sign flip fixed in the prereg from discovery. Window cut, Holm, plateau, lag, years and 7/7 pairs as registered. Caveat, not a defect: one full-session beta (weighted to the busy hours) is applied to both buckets, so if a pair's true Asia beta differs, its Asia share is understated and the gap is partly beta mismatch. That is the share a single-beta dollar budget would see, which is the stated use. |  |
| vol-layer-features-confirm-fr | PLAUSIBLE | STANDS | Checklist 1-7 done. Per-session 7x7 second moments on 5-minute bars where all 7 exist, activity deciles within year (a contemporaneous description, not a forecast), pooled top-3 vs bottom-3 deciles, FR correction with delta = mean of the two legs' variance ratios; A1 (pre-results) fixed the control and keeps the bar conservative (a dollar-only rise gives F > 0). The claim as worded holds. Flag on the use text, not the claim: the study's own raw correlation rises on loud days (0.546 to 0.612, +0.066 [+0.017, +0.115]), and the corrected rho with mean delta 2.66 is a construct, so 'a dollar-cluster cap need not tighten on loud days' overreaches; what is shown is that loud days are not a pure dollar takeover (raw 0.612 vs 0.764 for dollar-only). |  |
| vol-layer-features-confirm-eq | PLAUSIBLE | STANDS | Checklist 1-7 done. Big move: /x//sigma above the 60-session mean of prior sessions' daily 90th percentile (rolling, shift 1); split with the point-in-time beta and the leave-own-out factor over the same 15 minutes (known at t); entry at the grid minute after formation (one minute later), exits t+1+60 and 21:59, follow in sigma; bootstrap resamples sessions, so cross-pair clustering on one date is kept. TOST at the registered half-round-trip margins, all 26 neighbours, lag and 4/4 years inside. sigma = live_sig_used is only a scale here. Sound for an equivalence claim on mid; it says nothing about direction, as the entry states. |  |
| vol-layer-sizing-confirm-a | PLAUSIBLE | STANDS | Checklist 1-7 done. Primary sigma is pit_sig_used (out of sample on the whole window); every size input shifted so it is known before the open; hard cut at the window end with an assert before the lockbox. z = r_ocs / size, scaled by its own per-instrument window SD (a constant, as registered); the frozen discovery-SD version (-0.120), random sign (-0.071) and live sigma (-0.080) all agree. Whole-month sigma-shuffle mirror and plateau/lag/years pass. Correctly labelled a near-replication of vol-target, and a risk claim, not a return claim. |  |
| vol-layer-sizing-confirm-b | PLAUSIBLE | STANDS | Checklist 1-7 done. RV20 = sqrt(mean r_ocs^2 over the 20 sessions before t), shifted; TOST at the registered +/-0.02 with a month bootstrap; lag and years inside. RV20 was named from discovery (where it was -0.001), so the pass is for RV20 by name, as the entry says (RV10 -0.010, RV40 +0.041). Live-sigma sensitivity upper bound 0.019 is close to the margin; frozen-scale -0.001 and random-sign +0.004 agree. Equivalence on steadiness only. |  |
| vol-layer-sizing-confirm-e | PLAUSIBLE | STANDS | Checklist 1-7 done. Same loader and scaling as (a): MM = sigma^2 vs F = sigma (pit), paired by instrument-month, month bootstrap; plateau (sigma^1.75, ^2.25), lag, 4/4 years, 34/34 instruments; live sigma +0.092, frozen scale +0.150, random sign +0.099 all agree. Sound. |  |

Text fix from this batch: `vol-layer-features-confirm-fr` use line said a dollar-cluster cap need not tighten on loud
days; the study's own raw correlation rises (+0.066 [+0.017, +0.115]), so the line now says what was shown.

Live surfaces of the reopened five: `break-ivrv` backs the rich-vol rule (`js/paperRecordCore.js`, `js/dailyReadCore.js`,
paper-record.html); `reversal-hour` is listed in the FX & carry chapter evidence (`js/chapterSpec.js:120`). The other
three reach the AI prompts only. Their tags now read REOPENED, so `citable()` no longer quotes them as settled.

## Batch live-audit-3 (2026-12-12), group G5: 10 entries, 8 stand, 2 reopened

Code read on every entry, checklist 1-7; no study re-run (the inputs are on the laptop). Rows in LIVE_AUDIT.csv.

- STANDS (PLAUSIBLE): surprise-size-pooled-fx, surprise-size-pooled-us-risk, level-p2-reach, cboe-vol-range-ovx-wti-1d,
  cboe-vol-range-ovx-wti-5d, cboe-vol-range-ovx-brent-1d, cboe-vol-range-ovx-brent-5d, macro-input-horizon-map-confirm-F5-h3.
  The surprise-size study reads only the ForexFactory archive CSV (2016-01-05 to 2025-04-07); the live surprise store's
  Apr 2025-Sep 2026 hole and the two swapped payroll prints are after its sample.
- REOPENED, FRAGILE: swing-engine-gap-test-VIX20-h40. p 0.0010 vs Holm 0.00102 from a 40-day block bootstrap over 103
  active days (about 3 blocks per draw, scripts/macro-input-horizon-map/map.py:66-74); the margin is below the Monte Carlo
  error of p, and the required 2005-19 confirm (risk-reversal-confirm) failed at -0.050.
- REOPENED, DESIGN: commodity-rules-heldout. Sides were chosen on gold, silver, WTI and copper over 2003-2025; the "held-out"
  legs Brent and platinum are near-copies of selection legs over the same years. Natgas (+0.181) is the only clean leg.
  Live: js/core/swingBook.js:211-220 and js/core/macroOutlook.js:41-42 quote its hit rates (0.552, 0.563) as shadow inputs.

## Batch live-audit-3 (2026-12-12), group G4: the ladder-v2 and exhaustion-v2 families (119 cells, plus 3 re-audited)

- ladder-v2 (55 cells, plus ladder-v2-gold, -nq-fut and -gbpusd from earlier batches): DESIGN, REOPENED. The primary
  "regime miss" score groups days into quintiles by the LIVE arm's own sigma over its trailing 250-day median
  (scripts/ladder-v2/ladder.py:636, 378-382), so only the live arm is scored inside groups cut on its own estimation noise.
  Signs: whichever simple estimator is live loses to the other by ~1pp; winners no sharper on pinball (EURCHF yz_10 1.003,
  PALLADIUM yz_20 1.010, US2000-F ewma_090 1.015) still validate. Re-grouping the committed pilot test rows by a neutral
  sigma (geometric mean of all arms): NQ CFD ties, NQ futures live better, gold and EURUSD HAR-family winners keep about
  half their gain. Retest: LADDER_LOCK=2026-08-21, neutral grouping and own-arm grouping, CI on pinball/QLIKE vs live.
  Hazard: since 27005ccc6 the default LOCK is the last complete session, so a re-run without LADDER_LOCK scores holdout days.
- exhaustion-v2 (64 cells): PLAUSIBLE, STANDS as worded ("better calibrated than the plain ladder odds"). Most of the gain is
  time left in the session: a driftless vol-clock random walk (X2, nothing fitted) gets most of it (NQ futures 10.10 -> 3.32
  vs winner 3.24). Do not quote it as information beyond a random walk. The odds the site exports are in-sample bucket rates
  shrunk to a pool (build_params_rollout.py:88-101), not the walk-forward X7 that passed.
