# gex-sign-vs-size — results

Prereg: `forge/GEX_SIGN_VS_SIZE_PREREG.md` (committed before the run). Run 2026-12-22, seed 20261222, B = 4000. Branch `main`. Ledger id: `gex-sign-vs-size`.

## Verdict: UNDERPOWERED

The deciding cell was S3: if dealers really are on the side we assume, the short-gamma effect should grow with the book. ES +0.125 [-0.257, +0.508], NQ -0.058
[-0.328, +0.211]: no sign of it, opposite signs on the two markets, and far too wide to rule it out. Book size alone shows nothing on either (S2). The sign itself still goes with
wider NQ sessions once size is known (S1 +0.141 [+0.036, +0.245], Holm p just under 0.05), which is the effect already on file and is CONTEXT by registration.

## Scored cells (corrected for audit fault F3; as-registered numbers in results.json)

| Cell | n | Estimate | 95% CI | As registered | Holm p | Verdict |
|---|---|---|---|---|---|---|
| ES S1 sign given size | 710 | +0.151 | [-0.001, +0.303] | +0.160 | 0.26 | UNDERPOWERED |
| NQ S1 sign given size | 720 | +0.141 | [+0.036, +0.245] | +0.159 | 0.050 | CONTEXT (seen data) |
| ES S2 size given sign | 710 | +0.057 | [-0.180, +0.294] | +0.045 | 1.00 | UNDERPOWERED |
| NQ S2 size given sign | 720 | +0.006 | [-0.203, +0.214] | +0.005 | 1.00 | UNDERPOWERED |
| ES S3 sign x size | 710 | +0.125 | [-0.257, +0.508] | +0.108 | 1.00 | UNDERPOWERED |
| NQ S3 sign x size | 720 | -0.058 | [-0.328, +0.211] | -0.026 | 1.00 | UNDERPOWERED |

Unit: DR, next-session range over a random walk's at the same trailing vol.

## Controls

Banked coefficients reproduced (0.1473 / 0.1649 against 0.147 / 0.165). Planted effects recovered in full; shuffled books within 0.005 of zero (independent audit). NQ S1 sits above every time-shifted book.

## Deviations from the prereg

A1 (post-hoc): strikes moved into CFD terms. It lowers S1 slightly on both.

## Descriptive (not part of the verdict)

- Sign and size are almost unrelated (correlation 0.06 ES, 0.01 NQ), so size cannot be what the sign is picking up.
- With implied vol in the model the sign falls to +0.022 (ES) and -0.013 (NQ): options already price it, as `gex-range-iv` found.
- "Short gamma" in our numbers means put gamma near price exceeds call gamma. Reversing the dealer convention gives the same coefficient with the other sign, so no
  test on this data can confirm who the dealer is.

## What this changes

Nothing live. The honest description of the sign is "puts outweigh calls near price". Naming a dealer side is an assumption the data has not supported or refuted.
