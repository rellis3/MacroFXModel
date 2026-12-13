"""gold-line-system-base A5 step 2 (forge/GOLD_LINE_SYSTEM_BASE_PREREG.md, amendment A5, owner decision 1): re-bank
the `base` arm on the corrected bars + rebuilt widths, as the new ratio-1 reference.

The reference is produced by the BANKED SCRIPT ITSELF, unmodified: scripts/gold-line-system-base/run.py main("GOLD"),
same seed, same 32 arms, same 100 same-year width permutations. Only two things differ from the 2026-11-27 run:
the continuous GC minutes (rebuilt 2026-12-07 by the NT8 back-adjusted-merge fix) and the widths rebuilt on them by
scripts/gold-line-system-base/widths_corrected.py. run.py is not edited; its ROOT is pointed at a scratch tree that
holds the rebuilt widths at the path it reads, so nothing in the repo's banked output is touched.

The harness (tick_rerun_a4.py) then has to reproduce these numbers through its own, separate code path with nothing
patched - that is A5's mandatory control, and the two paths agreeing is what A4's control could not get.

    .venv/Scripts/python.exe scripts/gold-line-system-base/rebank_a5.py <scratch_root>
"""
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # noqa: E702  (laptop records broadcasts)

import importlib.util
import json
import shutil
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
NEWW = ROOT / "analysis/output/gold-line-system-base/widths_corrected"
KEEP = NEWW / "reference_run"
SYM = "GOLD"
REF_KEYS = ("IS_R", "OOS_R", "OOS_lo", "OOS_hi", "OOS_n", "OOS_totR")


def main(scratch):
    scratch = Path(scratch)
    wdir = scratch / "analysis/output/gold-rolling-mae-window/widths"
    wdir.mkdir(parents=True, exist_ok=True)
    src = NEWW / f"F_{SYM}.parquet"
    assert src.exists(), f"rebuilt widths missing: run widths_corrected.py first ({src})"
    shutil.copy2(src, wdir / f"F_{SYM}.parquet")

    sp = importlib.util.spec_from_file_location("lsb_ref", ROOT / "scripts/gold-line-system-base/run.py")
    B = importlib.util.module_from_spec(sp); sp.loader.exec_module(B)
    B.ROOT = scratch                      # only main() uses ROOT: the widths it reads and the directory it writes
    print(f"reference run: run.py main('{SYM}') with the rebuilt widths, seed {B.SEED}, {B.NPERM} permutations",
          flush=True)
    B.main(SYM)

    out = scratch / "analysis/output/gold-line-system-base" / SYM
    res = json.loads((out / "results.json").read_text())
    S2 = res["primary"]["S2"]
    ref = {k: (int(S2[k]) if k == "OOS_n" else float(S2[k])) for k in REF_KEYS}
    KEEP.mkdir(parents=True, exist_ok=True)
    for f in ("results.json", "arms.csv", "equity.csv", "report.txt"):
        if (out / f).exists():
            shutil.copy2(out / f, KEEP / f)
    (NEWW / "a5_reference.json").write_text(json.dumps(ref, indent=1))
    print("\nNEW RATIO-1 REFERENCE (base arm, corrected bars + rebuilt widths, run.py unmodified):", flush=True)
    for k in REF_KEYS:
        print(f"  {k:9s} {ref[k]}", flush=True)
    print(f"  placebo mean {S2['pl1_mean']:+.4f} p95 {S2['pl1_p95']:+.4f} (real at {100 * S2['pl1_rank']:.0f}th pct), "
          f"one-sided p {S2['p_one_sided']:.3f}, BH {S2['bh']}, run.py's own gate -> {S2['verdict']}", flush=True)
    print(f"\nwrote {NEWW / 'a5_reference.json'} and {KEEP}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
