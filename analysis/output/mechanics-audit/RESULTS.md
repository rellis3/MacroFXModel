# Mechanics audit of every VALIDATED Evidence Book entry — results

Prereg and full narrative: `forge/MECHANICS_AUDIT_2026_12.md`. Rows: `audit.json` (214), per batch `out_{A1,A2,B,C,D}.json`.
Run 2026-12-13. Read-only: no verdict was changed by the audit itself.

## Totals (214 entries, 5 independent readers, 7 fixed checklist lines each)

| Grade | n |
|---|---|
| FAULT | 3 |
| NOTE | 197 |
| NOT A SIM | 13 |
| CANNOT TELL | 1 |
| CLEAN | 0 |

## The three faults

| id | line | what the code does | likely direction |
|---|---|---|---|
| `gold-line-system-base-mae` | 3 decision bar | `scripts/gold-line-system-base/run.py:108-110` fills in the arming minute only when that minute's **own close** comes back through the line, keeping same-minute fills that already moved its way | too high; the 8-line sibling's tick replication went +0.302R to +0.076R [-0.074, +0.195] |
| `range-ladder-placebo-confirm` | 3 decision bar | `js/rangeLineAnalyser.js:236-245` starts the triple-barrier walk **at** the touch bar and tests the favourable barrier before the adverse one, so straddling bars score as reverts | too high (45.31% revert rate); the +2.92pp difference is partly protected because the placebos run the same code |
| `execution-gate` | 3 decision bar | `vmcResearch/ext/feasibility.py:84-105` computes the signal from bar i's close and enters at that same close (zero-latency, not future information) | gross slightly too high, which makes the gate's "nothing survives above 0.15" **conservative** |

`reversal-hour` is CANNOT TELL: no code in the repo produces its banked table, a site audit reopened it on 2026-12-11, and the
data survives so it is re-computable. Its hour is UTC, not DST-aware NY local, for a claim about the New York close.

## Owner decisions, 2026-12-13
1. **Gold line entry:** re-run the 18-line base on ticks before any verdict change; a visible caveat goes on the entry meanwhile.
   Registered as prereg **A4** in `forge/GOLD_LINE_SYSTEM_BASE_PREREG.md` (arms base / next / pess / tick, honest fill as the
   headline, mandatory control reproducing the banked number first). Caveat added to `js/deskEvidence.js`.
2. **Noise floor:** fix the claim text, add the figure, and make the gate binding. Done: the floor p90 (independent and
   clustered) is now in all 68 exhaustion `result` strings; two new standing rules are in the `research-protocol` skill
   (*every computed gate is an enforced gate*, and *don't trust your own bars*). No verdicts changed — the ladder and
   exhaustion claims are comparative ("better than the live arm") and the comparison stands; what was missing was the
   disclosure that the winner's **absolute** calibration is not separable from chance on most tracks.

## The answer to the question that opened the audit
Friday's flat-bar fault is **not** a house style. Every bar builder behind 214 entries was read individually. The pattern
recurs in two places, harmless in both (Multiverse library slots with no M1 bar, 0.08%-1.51%; the noise-area engine, which has
no stop, touch or reach), and the correct construction appears repeatedly elsewhere. Three studies found this exact class of
fault in their own work and disclosed it before this audit existed — `bias-fast-lag` found lookahead in its own scoring
**weights**, which turned +0.019 into -0.131, and reported both under a rule that a post-hoc change may only demote.

The Evidence Book's real weakness is different and now fixed going forward: **gates that were computed and not enforced**, and
**claim sentences that outrun the gate that was**. The most common blemish, in every batch, is control or binning strata cut on
full-sample quantiles while the underlying features are point in time — not a forecast leak, but the stratification saw a
distribution a live user would not have known.

## Still open after this audit
- `swing-engine-gap-test-VIX20-h40`: a 95% interval from **3** bootstrap blocks, and a measured net (0.177) below the code's
  own MDE (0.212), which was never consulted because no gate failed. The weakest entry found.
- `vol-target`: half the banked claim sentence ("and the choice of sigma matters") records **FAIL** in the study's own results.
- `fqt-p90-follow`: stop entries filled without checking the trigger bar's open, on a banked CI lower bound of +0.007R against
  0.038R of modelled friction; no null control.
- `iep-time-extension-all`: the registered logistic was replaced by a binned linear probability model, undisclosed, with bin
  edges cut on the scored rows; passes by 0.11pp.
- `crosspair-range-book-*`: bootstrap treats same-date rows across six correlated instruments as independent.
- `exhaustion-v2-lockbox`: 5-minute holdout bars against 1-minute research touches, and no interval or floor on ~1,560 touches.
- `macro-input-horizon-map-confirm-F5-h3`: inputs not in the repo, and the GBP 2y slot held the 5-year par yield until 2026-12-03.
- `reversal-hour`: re-compute or retire.
