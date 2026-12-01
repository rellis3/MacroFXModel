"""line-system-holdout (forge/LINE_SYSTEM_HOLDOUT_PREREG.md): the frozen tick-fill line system scored ONLY on the
sessions never used before, 2026-08-22 -> 2026-11-18 (the NT8 futures files end 2026-11-19). Same engine, same
parameters, same costs as line-system-tick-3mkt / line-system-dynamic-vwap; widths rebuilt walk-forward through
2026-11-18 by extend_widths.py (identical to the originals on every older session).

    python scripts/line-system-tick-3mkt/holdout.py SYM STUDY      SYM = GOLD | NQ | EURUSD, STUDY = tick3 | dyn

tick3: arms base (frozen VWAP target) and P (prev-day POC target), as registered in LINE_SYSTEM_TICK_3MKT.
dyn:   arms base (VWAP from completed minutes, frozen) and dyn (moving VWAP), as LINE_SYSTEM_DYNAMIC_VWAP.
The bias layer (B) is not run: the bias file ends 2026-08-21.
"""
import sys, types, importlib.util
from pathlib import Path
import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import extend  # noqa: E402

L = extend.apply()
ROOT = extend.ROOT
HOLD0, HOLD1 = pd.Timestamp("2026-08-22"), pd.Timestamp("2026-11-18")


def mod(name, rel):
    sp = importlib.util.spec_from_file_location(name, ROOT / rel)
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
    return m


def main(sym, study):
    if study == "dyn":
        D = mod("dynv", "scripts/line-system-dynamic-vwap/run.py"); M = D.M
    else:
        M = mod("r3h", "scripts/line-system-tick-3mkt/run.py")
    assert M.L is L, "the runner did not pick up the patched ladder module"
    S0 = M.S

    def load_ext(s):
        W = pd.read_parquet(extend.EXT / "widths" / f"F_{s}.parquet")
        W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
        DV, tick_raw = S0.LT.sessions(s)
        W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
        Dold = {d: (x[1], x[2], x[3], float(x[0][0])) for d, x in DV.items()}
        return W, DV, Dold, float(tick_raw)

    M.J = types.SimpleNamespace(load=load_ext, MASK8=M.J.MASK8)
    M.START, M.END, M.IS_END, M.BLOCK = HOLD0, HOLD1, 2025, 5     # every scored session is in the holdout
    # NB the runner's own printed gate line includes G4 (IS >= 0), which is empty here; the holdout verdict is
    # applied from the prereg in RESULTS, not from that line.
    M.ARMS = {"base": (False, 1), "dyn": (False, 5)} if study == "dyn" else {"base": (False, 1), "P": (False, 4)}
    M.load_bias = lambda s: {}
    M.OUT = ROOT / "analysis/output/line-system-holdout" / study
    M.OUT.mkdir(parents=True, exist_ok=True)
    M.main(sym)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "tick3")
