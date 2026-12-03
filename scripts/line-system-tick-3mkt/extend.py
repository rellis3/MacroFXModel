"""Extend the line-system data chain past 2026-08-21 (to the end of the NT8 futures file), side by side.

The shared ladder chain (scripts/ladder-v2/ladder.py and the per-line races) hard-codes the 2026-08-21 research cut.
This module patches those cuts IN THIS PROCESS ONLY (no shared file is edited) and points every build output at
analysis/output/line-system-tick-3mkt/ext_build/. CBOE IV comes from a fresh public download in ext_build/cboe
(identical to analysis/surfaces/cboe on every overlapping date, checked 2026-11-30).

    import extend; extend.apply()          # before anything imports the gold-line modules
"""
from __future__ import annotations

import inspect
import os
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
# Default = the line-system-holdout build (NT8 files ended 2026-11-19 ~09:00 UTC). LS_EXT_TO=YYYY-MM-DD (last full London
# session) builds a separate, later copy in ext_build_<date>/ for the backtest page (owner 2026-12-03: trade up to today).
_TO = os.environ.get("LS_EXT_TO")
EXT = ROOT / ("analysis/output/line-system-tick-3mkt/ext_build" + (f"_{_TO}" if _TO else ""))
NEW_LOCK = pd.Timestamp(_TO or "2026-11-18")
NEW_CUT = str((NEW_LOCK + pd.Timedelta(days=2)).date())


def apply():
    sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(ROOT / "scripts/ladder-v2"))
    import ladder as L
    if getattr(L, "_EXTENDED", False):
        return L
    src = inspect.getsource(L.load_m1)
    if src.count('"2026-08-23"') == 1:                  # older ladder.py: hard-coded cut
        exec(compile(src.replace('"2026-08-23"', f'"{NEW_CUT}"'), L.__file__, "exec"), L.__dict__)
    else:                                                # ladder.py from 2026-12-03: the cut is LOCK + 2 days
        assert "LOCK + pd.Timedelta(days=2)" in src, "ladder.load_m1 cut changed again; check extend.py"
    L.LOCK = NEW_LOCK
    real = L.cboe

    def cboe(sym):
        p = EXT / "cboe" / f"{sym}.csv"
        if not p.exists():
            return real(sym)
        t = pd.read_csv(p)
        t.columns = [c.strip().upper() for c in t.columns]
        col = "CLOSE" if "CLOSE" in t.columns else t.columns[-1]
        s = pd.Series(t[col].astype(float).to_numpy(), index=pd.to_datetime(t["DATE"], format="%m/%d/%Y"))
        return s[~s.index.duplicated()].sort_index()

    L.cboe = cboe
    L._EXTENDED = True
    return L


def build_dir(sym):
    return str((EXT / sym.lower()).relative_to(ROOT)).replace("\\", "/")


if __name__ == "__main__":
    os.environ.setdefault("PYTHONIOENCODING", "utf-8")
    apply()
