"""Re-run of the gold line-system studies on the corrected NT8 GC minutes (2026-12-07, owner: "yes, the run").

The old continuous GC file held NT8 "merged" bars on 5 roll windows since 2020 (the next contract + a constant, the whole
window), so the walk-forward line widths were fitted on two fake overnight gaps per window. The rebuilt widths are in
analysis/output/line-system-tick-3mkt/ext_build_2026-12-02/widths/F_GOLD.parquet (extend_widths.py, LS_EXT_TO=2026-12-02).

Same scripts, same seeds, nothing else changed: this wrapper only points the widths read at the rebuilt file and writes
each study's outputs into analysis/output/<study>/rerun_2026-12-07_nt8fix/, so the original verdict files stay as they were.

    python scripts/line-system-nt8fix-rerun/run.py target-stop-pick GOLD
    python scripts/line-system-nt8fix-rerun/run.py mae-pct-stop GOLD        (after target-stop-pick: it reads its R-T1 trades)
"""
import sys, importlib.util
from pathlib import Path
import pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass

ROOT = Path(__file__).resolve().parents[2]
OLD_W = (ROOT / "analysis/output/gold-rolling-mae-window/widths").resolve()
NEW_W = ROOT / "analysis/output/line-system-tick-3mkt/ext_build_2026-12-02/widths"
TAG = "rerun_2026-12-07_nt8fix"
_real = pd.read_parquet


def _read(p, *a, **k):
    q = Path(str(p))
    if q.parent.resolve() == OLD_W and q.name.startswith("F_"):
        print(f"[nt8fix] widths -> {NEW_W / q.name}", flush=True)
        return _real(NEW_W / q.name, *a, **k)
    return _real(p, *a, **k)


pd.read_parquet = _read

STUDY = {"target-stop-pick": "line-system-target-stop-pick", "mae-pct-stop": "line-system-mae-pct-stop"}

if __name__ == "__main__":
    study, sym = sys.argv[1], sys.argv[2]
    sid = STUDY[study]
    sp = importlib.util.spec_from_file_location(f"nt8fix_{study}", ROOT / f"scripts/{sid}/run.py")
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
    m.OUT = ROOT / f"analysis/output/{sid}" / TAG
    m.OUT.mkdir(parents=True, exist_ok=True)
    if hasattr(m, "REF"):
        m.REF = ROOT / "analysis/output/line-system-target-stop-pick" / TAG
    m.main(sym)
