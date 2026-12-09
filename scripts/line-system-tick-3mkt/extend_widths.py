"""Rebuild the walk-forward line widths (F_<SYM>.parquet) through 2026-11-18 into ext_build/widths/, then check that
every session up to 2026-08-21 matches the original analysis/output/gold-rolling-mae-window/widths file exactly
(everything in the chain is fitted on data before 1 Jan of the forecast year, so extending must not move old rows).

    python scripts/line-system-tick-3mkt/extend_widths.py GOLD NQ EURUSD
"""
from __future__ import annotations

import importlib.util
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import extend  # noqa: E402

L = extend.apply()
ROOT = extend.ROOT


def main(sym):
    bd = extend.build_dir(sym)
    os.environ["LADDER_OUT"] = bd
    (ROOT / bd).mkdir(parents=True, exist_ok=True)
    if not (ROOT / bd / "rows_F.parquet").exists():
        S, _ = L.build(sym, "F")
        S.to_parquet(ROOT / bd / "rows_F.parquet")
    sp = importlib.util.spec_from_file_location("wid", ROOT / "scripts/gold-rolling-mae-window/widths.py")
    W = importlib.util.module_from_spec(sp); sp.loader.exec_module(W)
    W.OUT = extend.EXT / "widths"
    real = W.load_gold

    def load_gold():
        G = real()
        assert G.L is L, "score.py did not pick up the patched ladder module"
        G.RF.BUILD_DIR[sym] = bd
        G.BUILD = bd
        return G

    W.load_gold = load_gold
    real_iv, real_cboe = L.iv_series, L.cboe
    try:
        s, ok, msg = W.build(sym)
    finally:   # widths.build patches L.iv_series in place: restore it, or the next symbol in this process
        L.iv_series, L.cboe = real_iv, real_cboe   # is built with this one's IV (found 2026-12-09: US2000 got VXD)
    print(f"{sym}: {'OK' if ok else 'FAILED'} {msg}", flush=True)
    if not ok:
        return
    new = pd.read_parquet(W.OUT / f"F_{sym}.parquet"); new["date"] = pd.to_datetime(new["date"])
    old = pd.read_parquet(ROOT / f"analysis/output/gold-rolling-mae-window/widths/F_{sym}.parquet")
    old["date"] = pd.to_datetime(old["date"])
    j = old.merge(new, on="date", suffixes=("_o", "_n"))
    cols = [c for c in old.columns if c not in ("date", "year")]
    diff = max(float(np.nanmax(np.abs(j[f"{c}_o"] - j[f"{c}_n"]) / np.abs(j[f"{c}_o"]))) for c in cols)
    miss = len(set(old.date) - set(new.date))
    after = new[new.date > pd.Timestamp("2026-08-21")]
    print(f"{sym}: old rows {len(old)}, matched {len(j)}, missing {miss}, max rel diff {diff:.2e}; "
          f"new sessions after 2026-08-21: {len(after)} ({after.date.min().date()} -> {after.date.max().date()})", flush=True)


if __name__ == "__main__":
    for s in sys.argv[1:] or ["GOLD", "NQ", "EURUSD"]:
        main(s)
