# oi-wall-touch-eur — results (2026-12-11)

Prereg: `forge/OI_WALL_TOUCH_EUR_PREREG.md` (committed 98ffcee01, power amendment A1 03f937bb1, both before scoring).
Seed 20261211, date-clustered bootstrap B 2000.

## Verdicts

| Hypothesis | Euro E (real − placebo hold rate) | 95% CI | Halves | n real | Gold lead | Verdict |
|---|---|---|---|---|---|---|
| H1 Asia touches hold more | **+2.6pp** (54.3% vs 51.7%) | [−2.9, +7.9] | +2.2 / +3.1 | 407 | +7.2pp | **UNDERPOWERED** |
| H2 GEX flip touches hold more | **+0.2pp** (49.0% vs 48.8%) | [−4.7, +5.2] | −0.3 / +0.9 | 494 resolved | +8.2pp | **UNDERPOWERED** |

Neither passes (gate: E ≥ +5pp, CI above 0, both halves positive, BH over 2). Neither meets the registered NULL rule
(CI upper bound below +5pp) either: H2 misses it by 0.2pp, H1 by 2.9pp. So by the prereg's own words both are UNDERPOWERED.

**In plain terms:** the gold leads did not show up on the euro.
- The GEX flip held exactly like a placebo line (+0.2pp).
- Asia touches came out at about a third of the gold size, inside noise.

## The mirror explains the Asia number

Scoring the +0.25σ placebo copies as if they were real lines (the registered mirror) gives:

- **Asia: +4.3pp** [−1.4, +10.1], larger than the real lines' +2.6pp.
- GEX flip sites: +2.3pp [−3.2, +8.0].

Lines with no open interest behind them "hold" in Asia as much as OI lines do. A likely reason (describe only, post-hoc):
the race is 0.25 of a *daily* σ, which is a big move for the quiet Asia hours, so any level touched in Asia tends to see
price come back. That is a property of the session, not of the open interest.

## Context (reported, not gated)

- All touches: +1.4pp [−0.4, +3.3], n 4,339 resolved real / 15,877 placebo (gold: +1.5pp).
- Family A, 15 cells: none passes. NULL: DTE 0-5, DTE 16+, London, New York, touch 2, touch 3+, call wall, put wall,
  PIN, BREAKOUT. UNDERPOWERED: DTE 6-15 +2.4, touch 1 +3.1 [+0.5, +5.8] (p 0.019, fails BH), gamma peak +2.0, Asia, GEX flip.
- Family B pattern search: 0 of 494 cells pass; 5.5% nominal p < 0.05 against 5.0% in the mirror search (0 of 460).
  That is the rate pure noise gives.

## Bug audit

- Build: 1,548 sessions through the live OI Profile path, 0 errors, build check 20/20 (OI sums exact, parity price
  agrees, walls on real strikes on the right side of spot).
- Resolution: 93.2% of real and 93.2% of placebo touches resolve; no imbalance.
- Session labels: Asia touches fall at 00:00–05:59 London only.
- GEX flip: read from the profile's `gex_flip`, present on 798 of 1,548 profiles (gold 374 of 877).
- Dates 2020-09-10 to 2026-09-08; OI T-2, lines built from the 00:00 London spot; no outcome used to build anything.
- Same scorer, placebos and race as gold, seed changed only.

Clean. The result stands.

## What changes

- The two gold leads are not confirmed. The GEX flip has now held like a placebo line on 6 years of euro, and the
  gold Asia number looks like a session effect that placebo lines share. No "Asia" or "GEX flip" strength tag goes on
  OI lines.
- The planned gold forward tally of these two leads is dropped (it would chase a lead that did not travel).
- Across gold and euro, about 7,000 real OI-line touches now hold +1.4 to +1.5pp more than nearby placebo lines, inside
  noise both times. OI lines as reaction levels: no usable edge at monthly-expiry resolution.
- Next OI question is different in kind: expiry-day pinning to big weekly strikes on the IBKR capture (about January).
