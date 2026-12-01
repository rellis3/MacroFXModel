"""line-fill-path (forge/LINE_FILL_PATH_PREREG.md): after a fill, does price head toward VWAP more at Jordan's real
lines than at fake lines, and how far does it get before the stop?

Engine: line-system-dynamic-vwap (tick fills, Jordan's 8 lines, his entry, rolling-MAE stop) with Jordan's target =
the VWAP line frozen at the fill (saved as arm 'base'). The 20 same-year shuffled-line runs are kept trade by trade.

    python scripts/line-fill-path/run.py SYM          -> trades (real + fake) with their post-fill path
"""
import sys, types, importlib.util
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/line-fill-path"


def load_runner():
    """line-system-tick-3mkt/run.py with fake trades kept in full and written out (text patch, this process only)."""
    p = ROOT / "scripts/line-system-tick-3mkt/run.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    reps = [
        ("                            fake[(p, a)].append((d, float(r[5]), cov))\n",
         "                            fake[(p, a)].append((d, float(r[5]), cov, p, si, int(um[a_m]), int(um[f_m]), int(um[e_m]))"
         " + tuple(float(x) for x in r))\n"),
        ("    Rr, F, ntm, skipped = one_pass(True, fake_stops)\n",
         "    Rr, F, ntm, skipped = one_pass(True, fake_stops)\n"
         "    FK = [x for v in F.values() for x in v]\n"
         "    pd.DataFrame(FK, columns=['date', 'R_', 'cov', 'perm', 'si', 'arm_u', 'fill_u', 'exit_u', 'k', 'entry', 'exit', 'S',"
         " 'oc', 'R', 'gR', 'armbar', 'fillbar', 'exitbar', 'tp', 'notgt']).to_parquet(OUT / f'fakes_{sym}.parquet')\n"),
    ]
    for a, b in reps:
        assert s.count(a) == 1, a
        s = s.replace(a, b)
    m = types.ModuleType("r3_fp"); m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    return m


def main(sym):
    M = load_runner()
    M.ARMS = {"base": (False, 2)}        # "base" here = Jordan's target: the VWAP line frozen at the fill (tmode 2)
    M.load_bias = lambda s: {}
    M.OUT = OUT; OUT.mkdir(parents=True, exist_ok=True)
    M.main(sym)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
