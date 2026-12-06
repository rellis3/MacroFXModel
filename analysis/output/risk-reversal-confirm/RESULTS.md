# risk-reversal-confirm — RESULTS (run 2026-12-06)

Prereg `forge/RISK_REVERSAL_CONFIRM_PREREG.md` (committed 472052cd before scoring). Seed 20261206. Script
`scripts/risk-reversal-confirm/confirm.py`. Entries 2005-07-01 → outcome end 2019-12-31, frozen 2023-26 rules, 8-sigma screen.

## Answer

**None of the four risk rules holds on 2005-2019.** All UNDERPOWERED by the prereg's mapping (CI upper above 0.05,
MDE 0.10-0.22), none passes a gate set; point estimates are about 0 or negative.

| Cell | Net [95% CI] | p | Halves 2005-12 / 2012-19 | 2008 | Unscreened | MDE | Verdict |
|---|---|---|---|---|---|---|---|
| VIX20-h40 (primary) | -0.050 [-0.226, +0.085] | 0.718 | -0.120 / +0.040 | -0.818 | -0.047 | 0.22 | UNDERPOWERED |
| SPX20-h40 (secondary) | -0.012 [-0.155, +0.114] | 0.537 | -0.191 / +0.171 | -0.788 | -0.007 | 0.19 | UNDERPOWERED |
| SPX20-h10 (secondary) | +0.027 [-0.054, +0.108] | 0.248 | -0.054 / +0.110 | -0.258 | +0.026 | 0.12 | UNDERPOWERED |
| VIX-d5-h5 (secondary) | +0.016 [-0.050, +0.087] | 0.312 | -0.015 / +0.051 | -0.014 | +0.017 | 0.10 | UNDERPOWERED |

- **2008 breaks the reversal:** a risk-off month was followed by a worse one (VIX20-h40 2008 −0.82, SPX20-h40 −0.79);
  2011 too (−0.37). The 2023-26 result came from a period with no crash that kept going.
- **After 2012 the S&P reversal points the same way as 2023-26** (second half +0.17 at 40d, +0.11 at 10d). Descriptive
  only: a regime split chosen after seeing the data is not a result.
- **VIX 5-day continuation:** +0.016, about 0.
- Placebo means within ±0.001 (mirror OK).

## What it changes

Per the prereg (§6), none of these enters Test 2 as a validated input. The 2023-26 VIX 40-day cell stays VALIDATED on
its own window, but the record now says it is a 2023-26-only effect that failed in 2005-19. Nothing goes to shadow.
