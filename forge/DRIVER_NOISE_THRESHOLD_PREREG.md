# driver-noise-threshold: C.OG's signal-to-noise procedure, does a big enough macro driver move say anything about the next 2 to 12 months?

**Pre-registered 2026-12-25, before any real driver move was compared with a real later move in this study.** Only slid (scrambled) timing was read for section 5.

| | |
|---|---|
| ID / ledger id | `driver-noise-threshold` |
| Branch | `main` (laptop); pushed to `research/driver-noise-threshold` first |
| Register row | `plans/RESEARCH_REGISTER.md` → `driver-noise-threshold` |
| Data | EURUSD, GBPUSD, AUDUSD, NZDUSD, USDCAD, USDCHF, USDJPY, GOLD (2006 on), NQ, SPX500 (2003 on), US 10-year yield. Daily closes 2002-06 → 2026-12-23; 2-year yields → 2026-10 (CHF → 2025-07). Same loaders as `snr-state` |
| Seed | `20261226` |
| Uncertainty | block bootstrap over dates (block = the larger of 126 and 2h sessions), all assets together, B = 2000; and 200 slides of all driver histories against prices. The larger SD is used |
| Scripts / outputs | `scripts/driver-noise-threshold/` → `analysis/output/driver-noise-threshold/` |
| Harness | own scripts: a yearly walk-forward over assets, drivers and horizons |

## 1. The claim

C.OG, 2026-09-26: "model and test in the data what changes does actual yield any predictive power. That's then going to be your noise threshold. Anything below that you don't include. Then past
that threshold you're then going to have a noise threshold for each horizon type ... 2 weeks, 1 month ... up to maybe 6 or 12 months." He said it about stops; the owner (2026-12-25) asks for it as the
signal-to-noise engine. His lessons give the two ratios used: effect / standard error (t), and expected gain / typical random move over the holding period.

## 2. Why it is not already settled

- Settled null, not re-scored: 2-year gap change on FX at 5 and 20 days (`g10-2y-gap-*`), Baa credit on US indices to 20 days (`credit-leads-equities`), yields on EURUSD at 5 and 20 days (`yield-ladder-eurusd`).
- `macro-input-horizon-map`, `swing-engine-gap-test`, `cross-asset-swing-test`: thresholds, to 40 sessions, mostly underpowered; several finds failed in 2005-19.
- Not found: these drivers at 2 to 12 months, or the threshold-by-horizon sweep itself. So 10 and 21 sessions are shown for reference and never scored.

## 3. Definitions, fixed in advance

- **Horizons** h: 10, 21, 42, 63, 126, 252 sessions. Scored: 42, 63, 126, 252.
- **Drivers**: yield (own 2-year gap for FX, Australia for New Zealand; US 2-year otherwise), dollar (USD majors without the asset itself), risk (S&P 500; Baa credit spread for NQ and SPX500).
- **Driver move** z: its change over the last h sessions, ending one session before the decision, over its own normal size (252-session daily SD × √h).
- **Next move** y: the asset's move over the next h sessions, over its normal size (63-session daily SD × √h).
- **Learning**, each January from 2012: for every asset × driver × horizon, using only windows already finished, try thresholds 0, 0.5, 1, 1.5, 2 on |z|; keep the threshold and direction with the largest
  t (effect after the asset's own drift, over its spread, × √(windows)); at least 3 windows' worth of data.
- **Judging**, the year after: when |z| is at or over the learned threshold, take the learned direction. **Score** = average next move that way, minus the asset's past drift, in normal window moves. That is C.OG's second ratio.
- **Costs**: median spread and OANDA financing; the 10-year left out of net results.

## 4. Hypotheses and gate

4 scored cells: all three drivers pooled, at each scored horizon. One claim: score above 0.

**THE GATE**: (1) Holm p < 0.05 over 4 against the slid-timing mean, and above 0; (2) score ≥ the bar; (3) above 97.5% of the 200 slides; (4) above 0 in 2012-18 and from 2019; (5) above 0 with any one asset left out; (6) above 0 after costs.
Fail with the 95% interval below the null bar and MDE ≤ the null bar = `NULL`; otherwise `UNDERPOWERED`.
**THE MIRROR**: every driver history slid by the same random 504+ sessions, whole procedure rerun.

## 5. Power (slid timing only)

The yearly learning costs accuracy, so a true effect shows smaller than it is. Planted: every driver above 1 SD really moves every asset by a multiple of C.OG's own example (8% a year on 16% volatility: 0.20, 0.25, 0.35, 0.50 window moves).

| Horizon | slid SD | MDE (Holm 4, 80%) | planted 1× shows (found) = **bar** | planted 1.5× shows (found) = **null bar** |
|---|---|---|---|---|
| 42 | 0.035 | 0.12 | 0.09 (45%) | 0.21 (100%) |
| 63 | 0.041 | 0.14 | 0.11 (45%) | 0.24 (100%) |
| 126 | 0.059 | 0.20 | 0.15 (45%) | 0.30 (100%) |
| 252 | 0.078 | 0.26 | 0.23 (50%) | 0.39 (100%) |

So a `NULL` here rules out effects about 1.5 times his example or larger in all drivers, and not smaller ones or one confined to a single driver or asset.
Single driver: an effect of 1× is found 10 to 17% of the time and 2× over 90%, so single-driver cells are secondary.
Code checks: 5 learned cells recomputed the slow way, 0 differences; an altered future moved 0 earlier positions.

## 6. Multiplicity

Scored 4, Holm. **Secondary, never a pass**: 12 driver × horizon cells (Holm 12); the 198-cell asset map, whose count of strong t values is set beside the count slid timing gives; moves below the threshold; how often the learned direction flips; 10 and 21 sessions.

## 7. What this does NOT test

Entries, stops, C.OG's use of the threshold for stops, a lookback different from the holding period, drivers combined, levels of yields, regimes.

## 7b. QA exemptions

**QA exemption:** MISALIGNED - owner rule "analysis shows all data" (2026-12-02): a descriptive engine question, run to the end of the data; no trading system is configured from it.

## 8. What each verdict changes

- **Pass** → the engine may show the threshold and ratio at that horizon with its later-years record; a trade test is registered next, plus a forward record.
- **Null** → the engine may not call any driver move a "signal" at that horizon. It can show the ratio with the word "not above chance".
- **Underpowered** → shown as "not known".

## Amendments

### A1 — 2026-12-25 — POST-HOC (results seen)

The independent audit found two places where the code did not do what this file says. (1) Intervals used the bootstrap SD only; section "Uncertainty" says the larger of the two SDs, so intervals are now the wider of the two.
(2) The spread in the learning t was taken before removing the asset's drift; section 3 says after. Both fixed and everything rerun, slides and planted effects included.
Scores moved by 0.005 or less, the bars in section 5 came out the same (12 months at 1.5x: found 95%, was 100%), and no gate or verdict changed.
