# gex-sign-vs-size — does our assumed dealer side say anything about next-session range beyond the size of the book?

**Pre-registered 2026-12-22, before any regression with book size was run.** Card Q2 of
`.claude/skills/research-director/agendas/oi-papers.md` (owner go 2026-12-22).

| | |
|---|---|
| ID / ledger id | `gex-sign-vs-size` |
| Branch | `main` |
| Register row | `plans/RESEARCH_REGISTER.md` → `gex-sign-vs-size` |
| Data | NQ, SPX500 (CME NQ / ES monthly and quarterly options, Databento; OANDA M1 New York-close sessions), 2020-11 → 2026-08-21. Same scored frame as `gex-range-es` / `gex-range-iv` |
| Seed | `20261222` |
| Uncertainty | stationary block bootstrap, mean block 10 sessions, B = 4000 (as `gex-range-iv`) |
| Scripts / outputs | `scripts/gex-sign-vs-size/` → `analysis/output/gex-sign-vs-size/` |
| Harness | own script, importing the frame and bootstrap of `oi_research_book/scripts/32_gex_range_iv.py` unchanged |

## 1. The claim (required)

The site names a dealer side ("dealers long / short gamma") from a convention: calls count plus, puts minus. If that side
is real, short-gamma sessions run wider than long-gamma ones, by more when the book is bigger, and book size alone does
not explain it.

**Why the card's "flip the convention" arm is dropped.** Flipping the convention multiplies the net number by -1. In any
regression that returns the same coefficient with the opposite sign: it cannot tell the conventions apart. "Short gamma"
here means exactly "put gamma near price exceeds call gamma". The testable part of the hedging story is the dose (S3).

## 2. Why it is not already settled (required)

`gex-range-es` (+0.147 after return controls), `gex-range` (NQ +0.165) and `gex-range-iv` (IV absorbs most) all used the sign
alone. `hedge-flow` found the size of the schedule matters and the strikes do not. Nothing has put sign and size in one model
or asked whether the sign effect grows with the book. **Seen data:** the sign coefficient is already known on these sessions, so
S1 can at best be CONTEXT.

## 3. Definitions, fixed in advance (required)

- Outcome DR, sigma quintiles, r5, r20, dd60, timing OI(D) → session S(D+2): as `gex-range-es` and its controls script.
- `short`: net GEX < 0. `size`: percentile of ln(call gamma + put gamma), DTE ≤ 45, within its previous 120 readings (at
  least 60), minus 0.5, so a coefficient is bottom to top. `ln(days to nearest expiry + 1)` is always a control: the book's
  gamma swells into expiry and the calendar must not pass for size.
- Knowable when: OI(D) is public about 16:00 UTC on D+1; the target opens 17:00 New York on D+1.
- Check before anything is read: the banked coefficients (0.147, 0.165) must reproduce to 0.005. Call minus put gamma
  reproduces the banked net series exactly (correlation 1.0, all signs equal; checked).
- Highs and lows: NY-close sessions from OANDA M1 mid bars as stored (`27a_nyclose_sessions.py`).

## 4. Hypotheses, expectation first (required)

| Cell (each on ES and NQ) | Question | Expectation |
|---|---|---|
| S1 sign given size | short coefficient with size in the model > 0 | stays near +0.15: sign and size are almost uncorrelated (0.06, 0.01) |
| S2 size given sign | two-sided | unknown |
| S3 sign x size | short effect grows with size, > 0 | the hedging story says yes; no strong prior |

**THE GATE** (all four): |estimate| ≥ 0.05 in the stated direction, Holm p < 0.05 over 6 cells, above 95% of time-shifted
books (S2: outside 95%), both halves the same sign. All pass → S2, S3 `VALIDATED`, S1 `CONTEXT`.
**THE MIRROR:** time-shifted books. **NULL:** the interval excludes 0.10 (the operational bar of `gex-range-es`). Else `UNDERPOWERED`.

## 5. Power — what this design can and cannot find (required)

710 ES (195 short) and 720 NQ (226 short) sessions. The spread left in the sign after the controls is 0.31 / 0.36, in size
0.22 / 0.21. With the known SE of about 0.05 to 0.07 on the sign, MDE is about 0.2 for S1, 0.3 for S2 and wider for S3.
**S2 and S3 are UNDERPOWERED BY DESIGN for the 0.05 bar**: an empty cell will be called UNDERPOWERED unless its interval
excludes 0.10.

## 6. Multiplicity — how many cells, and the corrected bar (required)

6 cells, Holm. ES and NQ share the sign on 82.5% of dates, so they are not two votes.

## 7. What this does NOT test (required)

Who holds the options. No public data gives that for CME options. Nor gold or FX (no sign effect there to explain).

## 8. What each verdict changes (required)

S3 passes: "dealers" wording is supported and the regime strip may scale with book size. S3 does not pass: pages should describe
the sign as "puts outweigh calls near price" and call the dealer side an assumption. A wording change needs the owner's yes.

## Amendments

### A1 — 2026-12-22 — POST-HOC (results seen)
Audit fault F3 (inherited, DATA_SPEC fault 12): gamma compared the CFD price with futures strikes. Strikes are now moved by each expiry's put-call parity gap
(`build.py --basis`, `score.py --basis`); the sign flips on 1.2% (ES) and 1.5% (NQ) of dates. Same gate, no cell changes verdict. The corrected numbers are the headline.
