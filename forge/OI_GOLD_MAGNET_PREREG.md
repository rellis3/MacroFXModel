# oi-gold-magnet — On 3½ years of gold, does price REACH the OI Profile lines more often than other prices the same distance away? And around monthly expiry, do the lines reach, hold or pin more?

**Pre-registered 2026-11-30, before any outcome in this file was computed.** The sessions, profiles and M1 bars are the ones already built for `oi-profile-gold-history`. Reach, close-pin and the expiry-window hold cells have never been computed on them.

| | |
|---|---|
| ID / ledger ids | `oi-gold-magnet-m1` (reach, all lines), `-m2` (reach per type), `-m3` (reach, expiry window), `-m4` (close pin, expiry day), `-m5` (first-touch hold, expiry window) |
| Branch | `claude/oi-gold-followups` |
| Register row | `plans/RESEARCH_REGISTER.md` → `oi-gold-magnet` |
| Data | Databento OG monthlies (T-2 OI) → live OI Profile build, `data/oi_gold_history/profiles_T2.jsonl` (877 London sessions 2022-11-08 .. 2026-04-16); OANDA XAU_USD M1 mid. All sessions before the 2026-08-21 lockbox |
| Seed | `20261130` |
| Uncertainty | date-clustered bootstrap, B = 2000 |
| Scripts / outputs | `scripts/oi-gold-magnet/` → `analysis/output/oi-gold-magnet/` |
| Harness | own script (re-uses the `oi-profile-gold-history` site and placebo builder unchanged) |
| Method lessons applied | placebo from the same price path; **distance-matched expectation** (a reach or pin rate depends mostly on how far the line starts; symmetric shifted copies are biased by convexity, so the expected rate comes from placebo sites in the same signed-distance bin); zero control run first; count every excluded site; date-clustered uncertainty |

## Run brief (plain English, for the owner)

**What we test.** The last study asked "when price gets to an OI line, does it bounce more than at a random nearby price?". The answer was no (48% vs 49%). This study asks the other half of what the education claims: **are the lines magnets?** Does price *get to* a call wall, put wall, gamma peak or max pain during the London/NY day more often than it gets to an ordinary price the same distance away? Then it looks only at the days around the monthly gold options expiry, where pinning theory says the effect should be strongest.

**Why it matters.** A magnet would be useful even without a bounce. It gives a target for an open trade and tells you where the day is likely to travel. If the lines are reached no more often than random prices, then on gold they are just prices.

**What changed since the last run.** The question changes from *hold* to *reach*, plus an expiry-week cut. The data, line build and placebo copies are the same. The comparison is new: each real line is compared with fake lines **at the same distance from the 07:00 price, on the same side**. Distance is what mostly decides whether a price gets reached, so this matters.

**The rule, fixed now.** The magnet passes (VALIDATED) if real lines are reached at least **5 points of percent** more than distance-matched fake lines, the 95% range excludes zero, and both halves of the history agree. For the expiry-window cells the bar is 8 points. See §5 for each cell.

**What each outcome leads to.**
- Reach VALIDATED → the OI Profile gets a "likely to be visited" tag on gold, then a forward check on our own capture.
- NULL → the lines are not magnets on gold either. That closes the magnet reading on gold for this book.
- Expiry window passes → an expiry-week-only read is worth building (gold only).

**One concept to learn: distance-matched controls.** A price $5 away gets touched most days, and one $50 away rarely does. If walls happen to sit closer to spot than our fake lines, they would look like magnets for no reason. So every comparison is made between prices at the same starting distance.

**Cost and time.** No paid data. All inputs are already on disk. About 15 minutes to run.

## 1. Claim

The OI Profile labels max pain "Magnet", and the education describes walls and the gamma peak as places price is drawn to, especially into expiry. We test:
1. whether real lines are reached within the session more often than distance-matched placebos (all days, and the expiry window);
2. whether the session close pins to the gamma peak / max pain on expiry day;
3. whether the first-touch hold edge, NULL on all days, appears in the expiry window.

## 2. Why not already settled

- `oi-profile-gold-history` (banked 2026-11-26) scored **hold vs break at a touch**, not reach. G1 was NULL (−1.0pp). Its touches are conditional on reach, so it says nothing about reach.
- `oi-profile-lines` (capture, 66 days): also hold only.
- `project_oi_wall_touch_artifact`, `oi_research_book/WALL_PLACEBO_PREREG.md`: strike walls with a fixed-pip rule, hold only.
- `project_level_context_and_near_miss`: reach/turn odds on the *vol ladder* lines are calibrated by distance (AUC 0.78). This is why the expectation here must be distance-matched. It did not test OI lines.

No banked entry scores OI-line reach or expiry pin on gold.

## 3. Definitions

- **Session, σ, sites:** exactly as `oi-profile-gold-history` §2–§4. London date S, window 07:00 → 22:00 London, U = σ (one day, price units). Scored types: call_wall, put_wall, gamma_peak, max_pain. Sites are merged within 0.05 U. Placebos are at ±0.25 U and ±0.5 U, dropped within 0.10 U of any real line. Placebo sites are only used to build the expected curve; their parent and family are kept for the zero control.
- **Signed distance** d = (site − spot07) / U. Sites with |d| < 0.10 U are excluded as "already there at the open", and counted. Sites with |d| > 3 U are excluded and counted.
- **Reach**: M1 high ≥ site (if the site is above spot07) or M1 low ≤ site (if below), on any bar from 07:00 to 22:00 London.
- **Close pin**: |close at the last bar ≤ 22:00 − site| ≤ 0.10 U.
- **Distance bins**: signed d in bins of width 0.10 U from −3 to +3 (60 bins).
- **Expected rate** for a real site = the placebo rate in its bin, pooled over all dates in the cell (or in the bootstrap resample). A real site in a bin with < 20 placebo sites in the cell uses the pooled rate of its bin ± 1. If still < 20, the site is dropped and counted.
- **E** = mean(real indicator) − mean(expected) over real sites in the cell, in percentage points.
- **Expiry window**: the front OG monthly expiry is within 0, 1, 2 or 3 business days after S (S itself on expiry day = 0). **Expiry day**: business days to expiry ∈ {0, 1} (expiry day and the day before, because OG settles at 13:30 NY on expiry day and London 07:00–22:00 straddles it).
- **Hold (M5)**: the `oi-profile-gold-history` touches file and its first-touch hold E (shifted-copy placebo, as banked), restricted to expiry-window sessions.

## 4. Zero control (run and recorded before any real outcome)

The +0.25 U placebo family is scored as "real" against the expected curve built from the other three placebo families, for M1 and M3. It must give |E| < 2pp (M1) and < 4pp (M3). A failure stops the study until the expectation method is fixed.

## 5. Tests

| Cell | Estimate | Prediction | VALIDATED | NULL | Else |
|---|---|---|---|---|---|
| **M1** primary | E_reach, all real sites, all sessions | > 0 | E ≥ 5pp, 95% CI lower > 0, same sign both date halves | CI upper < 5pp | UNDERPOWERED |
| M2 per type | E_reach per type (4 cells) | > 0 | E ≥ 8pp, CI lower > 0, both halves, BH q = 0.10 across the 4 | CI upper < 8pp | UNDERPOWERED |
| M3 expiry window | E_reach, real sites, expiry-window sessions | > 0 | E ≥ 8pp, CI lower > 0, both halves | CI upper < 8pp | UNDERPOWERED |
| M4 expiry pin | E_pin for gamma_peak and max_pain sites with \|d\| ≤ 1 U, expiry day | > 0 | E ≥ 8pp, CI lower > 0, both halves | CI upper < 8pp | UNDERPOWERED |
| M5 expiry hold | first-touch hold E (shifted copies), expiry-window sessions | > 0 | E ≥ 8pp, CI lower > 0, both halves | CI upper < 8pp | UNDERPOWERED |

A significantly **negative** E (CI upper < 0) in any cell is reported as CONTEXT against the claim (lines are *avoided* or broken), never as a pass. Halves are split by date at the median session.

Reported, not gated: E_reach by distance tercile; E_reach with the ±0.5 U families only; E_pin on all days; M3 per type; reach time (minutes to first reach) real vs placebo; per-year E for M1.

**Power** (from the banked study's counts: ~3.5 real sites/session after merging, ~877 sessions; ~170 expiry-window sessions; ~82 expiry-day sessions; design effect 1.3):

| cell | real n (est.) | SE | MDE (80%) | bar |
|---|---|---|---|---|
| M1 | ~2,800 | ~1.2pp | ~3.4pp | 5pp |
| M2 per type | ~500–900 | ~2.2–3pp | ~6–8.5pp | 8pp: borderline for gamma peak / max pain |
| M3 | ~550 | ~2.7pp | ~7.6pp | 8pp: borderline |
| M4 | ~90 | ~4pp (pin base rate ~15%) | ~11pp | 8pp: **expected UNDERPOWERED** unless large |
| M5 | ~170 first touches | ~5pp | ~14pp | 8pp: **expected UNDERPOWERED** unless large |

## 6. Multiplicity

The primary is M1. M2 is BH-corrected across its 4 types. M3–M5 are a pre-declared family of 3 secondary cells, each read on its own bar. Nothing else is gated.

## 7. What this does NOT test

Intraday 0DTE/weekly positioning (not in monthly Databento OI). Dealer sign (OI is unsigned). Whether a reach is tradable (no entries, costs or stops). Indices and FX.

## 8. What each verdict changes

- **M1 VALIDATED**: a gold "magnet" tag on OI lines in the OI Profile and S/R zone reads, labelled with this study, plus a forward check on our own capture before it is shown as validated.
- **M1 NULL**: OI lines on gold are not reached more than ordinary prices. Max pain's "Magnet" label gets a footnote on gold.
- **M3/M4 VALIDATED**: an expiry-week-only gold read is worth building, with a forward prereg first.
- **M5 VALIDATED**: the hold-NULL on all days hides an expiry-week effect. A forward prereg follows.
- The ★ (gamma peak PIN) is untouched by any outcome here. It stays with `oi-gamma-peak-pin` F1, as the owner decided 2026-11-30.

## Amendments

## RESULTS
