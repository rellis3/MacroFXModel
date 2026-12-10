# oi-wall-touch-patterns: results

Prereg: `forge/OI_WALL_TOUCH_PATTERNS_PREREG.md` (A1 pre-results; committed in efb27e3c2 before any outcome was computed).
Seed 20261210. Date-clustered bootstrap, B = 2000. Scored 2026-12-10.

**In short:**
- On 3½ years of gold, no combination of days to expiry, session, touch number, line type and regime made an OI line hold or
  break clearly more than placebo lines. That includes "GEX flip, 3rd touch, afternoon" style patterns.
- 0 of 15 main-effect cells passed, and 0 of 308 pattern cells. The mirror search on placebo lines also found 0.
- Days to expiry, regime, the call wall and the put wall each came out flat (NULL).
- Two leads came close but did not pass, so they are UNDERPOWERED, not results:
  - Asia-session touches held +7.2pp more than placebo, the same in both halves.
  - The GEX flip held +8.2pp more, the same in both halves.

## Data

| | |
|---|---|
| Options | Databento OG monthlies (gold), OI from two business days before (T-2), 2022-11-08 to 2026-04-16 |
| Build | profile built from the 00:00 London spot through the unchanged live OI Profile path; build check passed 20 of 20 |
| Price | OANDA XAU_USD M1 mid, 00:00 to 22:00 London |
| Touches | 853 sessions. Real: 2,447 touches, 2,240 resolved. Placebo: 8,578 touches |
| All touches pooled | real held 50.4% vs placebo 49.0%: +1.5pp [−1.0, +3.8] |

## Family A: main effects

Pass bar for each cell: |E| ≥ 5pp, CI excludes 0, both halves the same sign, and BH q = 0.10 across the 15 cells.

| Cell | real held | placebo held | E (pp) | 95% CI | halves | n | Verdict |
|---|---|---|---|---|---|---|---|
| DTE 0–5 | 51.2% | 48.8% | +2.4 | [−3.2, +7.8] | +5.2 / −1.8 | 590 | UNDERPOWERED |
| DTE 6–15 | 50.1% | 48.8% | +1.3 | [−2.5, +5.0] | +0.4 / +2.4 | 746 | NULL |
| DTE 16+ | 50.2% | 49.2% | +1.1 | [−2.8, +4.8] | +1.6 / +0.6 | 904 | NULL |
| **Asia 00–06** | 53.4% | 46.2% | **+7.2** | [+1.5, +12.5] | +6.9 / +7.1 | 393 | UNDERPOWERED (p 0.012; BH needs ≤ 0.0067) |
| London 06–13:30 | 50.0% | 50.2% | −0.2 | [−4.4, +4.0] | +3.9 / −4.5 | 720 | NULL |
| New York 13:30–22 | 49.7% | 49.2% | +0.5 | [−2.9, +3.8] | +0.2 / +1.1 | 1,127 | NULL |
| touch 1 | 50.3% | 47.9% | +2.4 | [−1.3, +6.1] | +4.6 / −0.0 | 1,040 | UNDERPOWERED |
| touch 2 | 47.5% | 49.8% | −2.2 | [−7.2, +2.6] | −4.6 / +0.6 | 587 | UNDERPOWERED |
| touch 3+ | 53.5% | 50.0% | +3.5 | [−1.1, +7.7] | +4.8 / +1.9 | 613 | UNDERPOWERED |
| call wall | 49.5% | 49.1% | +0.5 | [−3.1, +3.8] | +1.1 / −0.1 | 1,080 | NULL |
| put wall | 50.1% | 48.9% | +1.3 | [−2.4, +4.9] | +1.3 / +1.1 | 876 | NULL |
| gamma peak | 48.8% | 50.2% | −1.4 | [−6.2, +3.7] | +1.0 / −3.8 | 572 | UNDERPOWERED |
| **GEX flip** | 57.4% | 49.2% | **+8.2** | [−0.1, +16.2] | +7.9 / +9.2 | 197 | UNDERPOWERED (p 0.055) |
| PIN | 50.1% | 48.7% | +1.4 | [−1.4, +4.1] | +1.9 / +1.0 | 1,714 | NULL |
| BREAKOUT | 51.7% | 49.9% | +1.8 | [−3.9, +7.1] | +2.4 / −1.9 | 526 | UNDERPOWERED |

Against the ±0.5U placebos only (reported, not gated): Asia +10.8 [+4.3, +16.5], GEX flip +10.2 [+1.2, +18.5]. Every other
cell stays within ±3pp.

## Family B: pattern search (the owner's "GEX flip, 3rd touch, afternoon" question)

- 308 cells (every crossing of 2 to 5 factors with at least 60 resolved real touches).
  - **0 passed.** None cleared BH q = 0.10.
  - 7.1% had a nominal p < 0.05, against 5% expected by chance.
- Mirror (the +0.25U placebo lines treated as "real", run through the same search): 294 cells, 0 passed, 3.7% nominal.
- The prereg rule: no pass, but more than 5% nominal, makes family B **UNDERPOWERED** rather than NULL. In plain words: no
  large pattern exists, and a small one can't be told apart from luck with 3½ years of one market.

The strongest cells. None passed; listed so the owner can see the kind of thing the search turns up:

| Cell | real held | placebo held | E | 95% CI | n |
|---|---|---|---|---|---|
| Asia × touch 1 | 53.6% | 44.7% | +9.0 | [+2.2, +15.4] | 302 |
| DTE 16+ × touch 2 × PIN | 40.1% | 51.2% | −11.1 | [−19.0, −2.6] | 192 |
| Asia × touch 1 × put wall × PIN | 62.5% | 46.2% | +16.3 | [+3.7, +28.2] | 80 |
| DTE 0–5 × GEX flip | 59.7% | 43.8% | +15.9 | [+2.4, +29.9] | 77 |
| GEX flip × PIN | 58.7% | 45.3% | +13.3 | [+1.6, +23.5] | 75 |
| GEX flip × touch 3+ | 59.7% | 58.2% | +1.4 | [−15.7, +18.1] | 62 |

The last row is the owner's example. The GEX flip's 3rd+ touch held 59.7%, but placebo lines' 3rd+ touches held 58.2%.
The "fade rate" is the same on a line drawn anywhere. This is why a cell is judged against placebo, not against 50%.

## Bug audit (before calling it)

- **Alignment:** touch times are converted to London. Hours run 00 to 21. Sessions follow the owner's Asia definition, 00:00–06:00.
- **Lookahead:** each line uses T-2 OI and the 00:00 spot. σ comes from returns through S−1. DTE is set from the session
  date. Session and touch number are known at the touch.
- **NaN:** 0 touches are missing a DTE. Unresolved touches are counted, not dropped: 204 of 2,447 real, 605 of 8,578 placebo.
- **Costs:** none apply. This scores how a line reacts, not a trade.
- **Control:** the mirror search passes 0 cells.
- **Round numbers:** in Asia only 2% of real lines and 4% of placebos sit on a $5 spot round number, so round numbers do not explain the Asia lead.

The audit is clean, so the verdicts stand.

## What it means

- **Days to expiry does not change how a gold OI line reacts:** 0–5, 6–15 and 16+ are all within ±2.5pp of placebo.
  Time of day does not either in London or New York. Regime does not. Neither does a call or put wall.
- **No "67% fade" pattern survives** once it is compared with the same pattern on lines drawn anywhere nearby. Raw hold
  rates of 55–62% turn up on placebo lines too.
- **Two leads go forward, as candidates and not as results:**
  1. Asia-session touches (+7 to +11pp, both halves).
  2. The GEX flip (+8 to +10pp, both halves, n 197).

  Each needs its own prereg on data this study did not see:
  - the IBKR intraday capture (gold, NQ, ES from 2026-12-10);
  - the 66-day QuikStrike capture on other markets (descriptive only).
- Earlier gold work found a lean toward breaking at the gamma peak (`oi-profile-gold-history` G2: −8pp, 07:00 start). It
  shrinks to −1.4pp [−6.2, +3.7] here, from 00:00 and with all touch numbers included.

Files: `results.json` holds every cell. Family B cells are in `family_B.cells`. Scripts: `scripts/oi-wall-touch-patterns/`.
Data (gitignored): `data/oi_gold_history/` (`sessions_T2_h0000.jsonl`, `profiles_T2_h0000.jsonl`, `touches_outcomes_T2_h0000.parquet`).
