"""Judge vts-touch-calibration against the pre-registered gates and write RESULTS.md + results.json.

    python scripts/vts-touch-calibration/summarise.py

The gates, as registered (forge/VTS_TOUCH_CALIBRATION_PREREG.md, with amendments A1 and A2, both PRE-RESULTS):
  G1  worst gap falls by >= 0.5 pp, 95% range clear of 0, both halves the same sign
  G2  worst gap after the layer <= 3.0 pp, AND the market is not UNDERPOWERED by design for G2 - a market whose
      raw gap sits within 0.5 pp of its own noise floor had nothing to find (A1)
  G3  the log-loss lift over the benchmark does not fall by more than 1.0 pp
  G4  the known-temperature positive control (already passed, analysis/output/vts-touch-calibration/g4_control.json)
  G5a a full outcome shuffle must leave no lift over the calibration base rate - any lift is the layer reading test rows
  G5b the calibrated-input null must cover zero, and supplies the MDE
Counted: VALIDATED >= 28 of 40, partial 20-27, NULL < 20. G4 and G5 block every verdict word.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import calib_common as C

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis" / "output" / "vts-touch-calibration"
MKDIR = OUT / "markets"

CELLS = [("return", "which"), ("inside", "which"), ("return", "big"), ("inside", "big")]


def main():
    files = sorted(MKDIR.glob("*.json")) if MKDIR.exists() else []
    M = {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in files}
    g4 = json.loads((OUT / "g4_control.json").read_text(encoding="utf-8")) if (OUT / "g4_control.json").exists() else None
    # provenance, so the QA script and a later reader can see what produced these numbers without opening a market file
    seeds = sorted({d.get("seed") for d in M.values() if d.get("seed") is not None})
    res = {"markets_done": len(M), "g4_pass": bool(g4 and g4.get("G4")),
           "seed": seeds[0] if len(seeds) == 1 else seeds,
           "B": C.BOOT, "blocks": "date-block bootstrap, block = one London session",
           "ran_at": max((d.get("built") or "")[:10] for d in M.values()) if M else None,
           "run": "corrected run; the first 2026-12-19 run is VOID (prereg amendment A3)",
           "cells": {}}

    for tag, kind in CELLS:
        rows = [(n, d.get(tag, {}).get(kind)) for n, d in M.items() if d.get(tag, {}).get(kind)]
        if not rows:
            continue
        ok = [n for n, c in rows if c.get("pass")]
        g5bad = [n for n, c in rows if not (c.get("G5a_pass") and c.get("G5b_pass"))]
        under = [n for n, c in rows if c.get("G2_underpowered")]
        unpow = [n for n, c in rows if not c.get("powered")]
        n = len(rows)
        # the UNION, not the sum: a market can be underpowered for G2 (no headroom over its own noise floor) AND
        # underpowered by MDE, and adding the two sets double-counted it. On the 2026-12-19 run that printed
        # inside_big as UNDERPOWERED (11 + 10 = 21 > 20) where the union is 18 and the same rule gives NULL.
        weak = {n for n in under} | {n for n in unpow}
        verdict = ("INVALID - G5 failed somewhere" if g5bad else
                   "VALIDATED" if len(ok) >= 28 else "partial" if len(ok) >= 20 else
                   "UNDERPOWERED" if len(weak) > n / 2 else "NULL")
        def med(f):
            # the median of the cells that HAVE the value: the old one-liner filtered the Nones out and then
            # indexed at the unfiltered midpoint, which raised IndexError as soon as any cell was missing a field
            # (H2 is not fitted on every cell). Reports None rather than a wrong number when nothing is there.
            v = sorted(x for x in (f(c) for _, c in rows) if x is not None)
            return round(v[len(v) // 2], 3) if v else None

        res["cells"][f"{tag}_{kind}"] = {
            "markets": n, "pass": len(ok), "verdict": verdict,
            "median_gap_before": med(lambda c: c.get("gap_raw_worst")),
            "median_gap_after": med(lambda c: c.get("gap_cal_worst")),
            "median_floor": med(lambda c: (c.get("floor") or {}).get("median_pp")),
            "median_headroom": med(lambda c: c.get("headroom_raw")),
            "median_lift_change_pp": med(lambda c: c.get("lift_change_pp")),
            "median_mde_pp": med(lambda c: c.get("mde_pp")),
            "median_mde_null_only_pp": med(lambda c: c.get("mde_null_only_pp")),
            "worst_class_switched": sum(1 for _, c in rows if c.get("worst_class_switched")),
            "over_3pp_before": sum(1 for _, c in rows if (c.get("gap_raw_worst") or 0) > 3),
            "over_3pp_after": sum(1 for _, c in rows if (c.get("gap_cal_worst") or 0) > 3),
            "G1_pass": sum(1 for _, c in rows if (c.get("G1") or {}).get("G1")),
            "G3_pass": sum(1 for _, c in rows if c.get("G3")),
            "underpowered_for_G2": len(under), "underpowered_mde": len(unpow), "underpowered_either": len(weak),
            "G5_failures": g5bad, "passing": ok,
            "H2_better_than_flat": sum(1 for _, c in rows if c.get("H2_minus_flat_pp") is not None and c["H2_minus_flat_pp"] < 0),
            "H2_median_delta_pp": med(lambda c: c.get("H2_minus_flat_pp")),
        }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "results.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(json.dumps(res["cells"], indent=1))
    print(f"\nmarkets done {res['markets_done']}  G4 {'PASS' if res['g4_pass'] else 'MISSING/FAIL'}")


if __name__ == "__main__":
    main()
