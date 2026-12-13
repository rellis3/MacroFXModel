# Gold line-system studies re-run on the corrected NT8 GC minutes (2026-12-07/08)

**Why:** NT8's "merge back-adjusted" policy put fake bars in the old continuous GC file (fixed 2026-12-07, bridge
DoNotMerge + `nt8_stitch.drop_merged()`). Since 2020, 5 roll windows of about two weeks (May 2020, Jan 2023, Mar 2024,
Nov 2024, May 2026) held the NEXT contract shifted by a constant ($16.8 to $34.3) for the whole window, plus 25-26 Nov 2026.
Within each day, the bars and ranges were identical. The damage is two fake overnight gaps per window, which fed the
walk-forward σ and line widths.

NQ, ES and 6E are effectively unchanged (2-3 minutes since 2020), so their results stand as banked.

**How:** the same scripts, seeds and windows were used. Only the gold widths were rebuilt (`extend_widths.py GOLD`,
LS_EXT_TO=2026-12-02; the old build is kept in `ext_build_2026-12-02_pre_nt8fix/`).
- 1,522 of 1,731 sessions' widths moved by more than 0.5% (median 0.8%: every yearly refit shifted slightly).
- 9 sessions moved by more than 2%.
- Wrapper: `scripts/line-system-nt8fix-rerun/run.py`. New outputs are in each study's `rerun_2026-12-07_nt8fix/`; the
  original verdict files are untouched.

## Result: every verdict stands; gold's positive lean weakens

| Study (GC) | Arm | Old OOS R [90% CI] | Corrected OOS R [90% CI] | Verdict |
|---|---|---|---|---|
| line-system-target-stop-pick | pick = R-T1 (Jordan) | +0.121 [−0.039, +0.241] | +0.069 [−0.095, +0.198] | NULL, unchanged |
| | IS 2021-22 | +0.050 | +0.041 | |
| | halves 23-24 / 25-26 | +0.068 / +0.181 | +0.006 / +0.142 | |
| line-system-mae-pct-stop | P50 | +0.121 | +0.069 | |
| | P75 | +0.076 | +0.029 | NULL, unchanged |
| | P90 | +0.058 | +0.021 | NULL, unchanged |
| | Jordan fixed 75 ticks | −0.083 | −0.084 | |
| line-reaction-decomp | 0.10σ stop | +0.064 [−0.108, +0.227] | +0.069 [−0.098, +0.232] | NULL, unchanged |
| | 0.20σ | +0.006 | +0.007 | |
| | 0.30σ | −0.005 | −0.003 | |

**Reading:**
- The template system (entry → VWAP target → rolling-MAE stop) lost about 0.05R a trade on gold OOS, and the
  2023-24 half is now flat (+0.006).
- The plain fade did not move.
- Real lines still beat the fake lines (fake picks −0.237, p95 −0.151).
- Nothing that was NULL becomes positive. The earlier gold lean was partly made by the bad roll windows.

Not re-run: the earlier studies (gold-line-system-base / -jordan, tick-check, poke-size). They are superseded by the
above and use the same widths, so expect the same small downward shift.

> **CORRECTION 2026-12-13 — the expected direction above is wrong, measured.** `gold-line-system-base` was re-run on the
> corrected bars with the gold widths rebuilt through this same chain (the rebuild matches this study's corrected widths to
> 0.00% on all 16 columns and all 1,664 shared sessions, so it is an independent reproduction). Its banked arm moved **UP**,
> from the withdrawn +0.106R / +224R to **+0.125R / +268.7R** — not down. The harness reproduced that new reference to
> 0.000000 on all six quantities by two independent code paths. **Do not skip a re-run of the other three on the strength of
> the sentence above**: the sign of the shift was assumed, never measured, and it was wrong for the one study that has now
> been checked. (Separately, `gold-line-system-base` is retired as superseded: its entire edge was the arming-minute fill —
> 44% of trades filled in the arming minute earn +0.356R against −0.058R for the rest; honest fill +0.004R [−0.086, +0.072],
> real tick order −0.130R [−0.224, −0.058]. Its line placement still beats shuffled lines at the 98th percentile.
> See `forge/GOLD_LINE_SYSTEM_BASE_PREREG.md` A4/A5.)
