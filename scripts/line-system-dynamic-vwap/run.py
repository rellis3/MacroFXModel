"""line-system-dynamic-vwap (forge/LINE_SYSTEM_DYNAMIC_VWAP_PREREG.md): moving vs frozen VWAP target on the
line-system-tick-3mkt engine, with VWAP taken from completed minutes only (fixes the fill-minute fault).

    python scripts/line-system-dynamic-vwap/run.py SYM        (GOLD | NQ | EURUSD)
"""
import sys, types, importlib.util
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sp = importlib.util.spec_from_file_location("r3", ROOT / "scripts/line-system-tick-3mkt/run.py")
M = importlib.util.module_from_spec(sp); sp.loader.exec_module(M)


def engine():
    """run.py's engine plus tmode 5: target = current VB +/- 0.5 sv each step, live only on the profit side."""
    p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    reps = [
        ("zmin=-1e9, q=-1.0, u=np.zeros(1)):", "zmin=-1e9, q=-1.0, u=np.zeros(1), poc=np.nan):"),
        ("        elif tmode == 2: tp = VB[j]\n",
         "        elif tmode == 2: tp = VB[j]\n"
         "        elif tmode == 4: tp = poc if ((sh and poc < entry) or ((not sh) and poc > entry)) else VB[j] + sgn * 0.5 * sv\n"
         "        elif tmode == 5: tp = VB[j] + sgn * 0.5 * sv\n"),
        ("inpos = False; sh = False; pk = 0;", "inpos = False; sgn = 0.0; sh = False; pk = 0;"),
        ("        if inpos:\n            ex, oc = manage(O, H, Lo, C, j, n, sh, SP, TP, fbar, moved)\n",
         "        if inpos:\n"
         "            if tmode == 5:\n"
         "                tpn = VB[j] + sgn * 0.5 * sv\n"
         "                if np.isfinite(tpn) and ((sh and tpn < entry) or ((not sh) and tpn > entry)):\n"
         "                    TP = tpn\n"
         "                else:\n"
         "                    TP = -1e18 if sh else 1e18\n"
         "            ex, oc = manage(O, H, Lo, C, j, n, sh, SP, TP, fbar, moved)\n"),
    ]
    for a, b in reps:
        assert s.count(a) == 1, a
        s = s.replace(a, b)
    m = types.ModuleType("er_dyn"); m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    return m


_load = M.J.load


def load_shifted(sym):
    """J.load with each session's VWAP lagged one minute: VB[j] = VWAP of the completed minutes before j."""
    W, DV, Dold, tick = _load(sym)
    DV2 = {d: (O, H, Lo, C, np.r_[np.nan, VB[:-1]], sv, t) for d, (O, H, Lo, C, VB, sv, t) in DV.items()}
    return W, DV2, Dold, tick


M.ER = engine()
M.J = types.SimpleNamespace(load=load_shifted, MASK8=M.J.MASK8)
M.ARMS = {"base": (False, 1), "dyn": (False, 5)}
M.OUT = ROOT / "analysis/output/line-system-dynamic-vwap"
M.OUT.mkdir(parents=True, exist_ok=True)
M.load_bias = lambda sym: {}

if __name__ == "__main__":
    M.main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
