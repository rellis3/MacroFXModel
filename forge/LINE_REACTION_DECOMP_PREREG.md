# LINE_REACTION_DECOMP: pre-registration

| | |
|---|---|
| Slug | `line-reaction-decomp` |
| Date | 2026-12-05 |
| Seed | 20261205 (bootstrap); fake-line shuffles reuse 20261131 (as line-system-tick-3mkt onwards) |
| Owner go | 2026-12-05 ("Ok do them", on the proposal: drop Jordan's entry rules and ask whether there is a tradable reaction at his lines at all) |
| Scripts | `scripts/line-reaction-decomp/run.py` (lines, sessions and VWAP from the line-system chain, extended to 2026-12-02 by `scripts/line-system-tick-3mkt/extend.py`) |
| Outputs | `analysis/output/line-reaction-decomp/` |
| Verdict ceiling | UNDERPOWERED (2021 → Aug 2026 has been seen many times for these lines; only 22 Aug → 2 Dec 2026 is new) |

## Run brief (plain English)

**What we test.** Every time price first touches one of Jordan's 8 lines in a session, we fade it in the simplest way:
enter at the line, target the session VWAP as it stands at the touch, stop a fixed distance beyond the line, and close at
22:00 London if neither is hit. No poke, no retest, no chase, no rolling-MAE stop. Three stop distances, set in units of
the day's forecast σ: 0.10σ, 0.20σ, 0.30σ.

**Why.** Seven tests of Jordan's full trade template have each come out worse, and the new data since August is about
flat on gold. But the real lines beat shuffled lines by 0.3–0.45R a trade on gold and Nasdaq, so price does react at
them. This test asks how big that reaction is, where it goes (VWAP or the next line out) and when in the day it
happens, without any of the template's rules in the way.

**What changed.** Everything about the trade is stripped back; only the lines and the VWAP target are Jordan's.

**Pass rule (below).** A market × stop cell passes if it makes money after costs with a confidence interval above zero,
beats the shuffled lines, and is positive in both halves of 2023–26.

**What each outcome means.**
- A cell passes: there is a tradable reaction at the lines. Next: the simplest trade that captures it, confirmed
  forward on new days only.
- Real beats fake on reach-VWAP odds but no cell makes money after costs: the reaction is real but too small for the
  costs. The lines become context (size, where the day goes) for the level engine, not a fade system.
- Real does not beat fake: the reaction the full system found came from its rules, not the lines.

**One concept.** *Race odds*: of two prices (VWAP and the stop), which does price hit first. Odds above
stop ÷ (stop + target distance) mean there is drift toward the target; a fair coin with no drift lands exactly there.

**Cost / time.** ~1–2 h a market at below-normal priority. No paid data.

## Data

- GC, NQ, 6E futures (NT8 1-minute, unadjusted, 00:00–22:00 London), 2021-01-04 → 2026-12-02 (last full session when
  the NT8 minutes were pulled, 2026-12-03).
- Lines: Jordan's 8 (HL projection up/down, Close+, Close−, at P75 and P90), from the walk-forward widths rebuilt
  through 2026-12-02 (`extend_widths.py`; identical to the originals on every session up to 2026-08-21, checked).
- VWAP: session VWAP from completed minutes (the value at a minute excludes that minute's bar).
- Costs, the same rule as every line-system study (slip in + commission, plus slip out unless the exit is the target
  limit): GC 0.10 + 0.12 (+ 0.10), NQ 1 + 1 (+ 1) tick, 6E 1 + 1 (+ 1) tick.

## Trade (per first touch of each line per session)

- Touch = first minute whose high (upper lines) or low (lower lines) reaches the line. Entry = the line.
- Target = VWAP at the touch minute. A touch is skipped if VWAP is not on the profit side of the line.
- Stop = entry ± d, d = 0.10σ, 0.20σ, 0.30σ (σ = the day's forecast, in price).
- Honest fills on minute bars: on the touch minute the stop counts if that bar went d beyond the line, the target does
  not count. From the next minute: if a bar reaches both, the stop counts. Exit at 22:00 London close otherwise.
- R = (exit − entry, signed) ÷ d; net R = R − cost ÷ d.
- More than one line can trade in a session (one row per line touch); the bootstrap resamples whole sessions.

## Measures (all cells: market × d)

1. Net and gross avg R; hit rate of VWAP before the stop (race odds) against the no-drift odds d ÷ (d + |VWAP − line|).
2. Where it goes, no stop: share of touches reaching VWAP before trading through the next line out (or 22:00).
3. By time of the touch (London): Asia 00:00–06:00, London 06:00–13:00, New York 13:00–22:00. Descriptive.
4. Per period: in sample 2021–22, 2023 → 2026-08-21, new data 2026-08-22 → 2026-12-02. Descriptive.

## Gates (per market × d, 9 cells), scored on 2023 → 2026-12-02

- G1: net avg R > 0 with the 90% 63-session block-bootstrap CI lower bound > 0 (B 2000).
- G2: net avg R above the 95th percentile of 20 fake-line runs (same-year shuffles of the widths, same trade).
- G3: both halves (2023–24, 2025 → 2026-12-02) net > 0.
- BH q = 0.10 over the 9 G1 p-values.

All three pass → UNDERPOWERED (the ceiling). Any fail → NULL. < 100 trades → UNDERPOWERED.

**Component (pre-registered, per the null-decomposition rule):** reach-VWAP race odds, real minus no-drift odds, against
the same quantity on the 20 fake runs (p95), per market × d. A market × d where real beats fake p95 in both halves is
listed as a *reusable candidate* ("the lines carry a reaction"), never as a result.

## Amendments
