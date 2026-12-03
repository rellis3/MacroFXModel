"""Backtest page up to the latest full London session: export_grid.py on the extended data chain (extend.py with
LS_EXT_TO), so line-system-backtest.html trades 2021 -> today instead of stopping at 2026-08-21 (owner 2026-12-03).

    python nt8_bridge/nt8_stitch.py GC NQ 6E                                 (after pulling the latest NT8 minutes)
    LS_EXT_TO=YYYY-MM-DD python scripts/line-system-tick-3mkt/extend_widths.py GOLD NQ EURUSD
    LS_EXT_TO=YYYY-MM-DD python scripts/line-system-tick-3mkt/export_grid_to_date.py SYM

Same engine, parameters and costs as export_grid.py. Widths rebuild walk-forward, identical to the originals on every
session up to 2026-08-21 (extend_widths.py checks this). The bias file ends 2026-08-21, so bias-on combos have no
trades after it. Trades after 2026-08-21 are tagged split "NEW".
"""
import os, sys, types, importlib.util
from pathlib import Path
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
assert os.environ.get("LS_EXT_TO"), "set LS_EXT_TO=YYYY-MM-DD (last full London session)"
import extend  # noqa: E402

L = extend.apply()
sp = importlib.util.spec_from_file_location("egrid", HERE / "export_grid.py")
G = importlib.util.module_from_spec(sp); sp.loader.exec_module(G)
M = G.M
assert M.L is L, "the runner did not pick up the patched ladder module"
S0 = M.S


def load_ext(s):
    W = pd.read_parquet(extend.EXT / "widths" / f"F_{s}.parquet")
    W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
    DV, tick_raw = S0.LT.sessions(s)
    W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
    Dold = {d: (x[1], x[2], x[3], float(x[0][0])) for d, x in DV.items()}
    return W, DV, Dold, float(tick_raw)


G.J = M.J = types.SimpleNamespace(load=load_ext, MASK8=M.J.MASK8)
M.END = extend.NEW_LOCK

if __name__ == "__main__":
    G.main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
