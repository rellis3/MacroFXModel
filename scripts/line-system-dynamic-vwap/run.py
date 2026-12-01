"""line-system-dynamic-vwap (forge/LINE_SYSTEM_DYNAMIC_VWAP_PREREG.md): moving vs frozen VWAP target on the
line-system-tick-3mkt engine (session VWAP already uses completed minutes only; see Amendment 1).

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
         "        elif tmode == 5: tp = VB[j] + sgn * 0.5 * sv\n"
         "        elif tmode == 6: tp = VB[j]\n"),
        ("inpos = False; sh = False; pk = 0;", "inpos = False; sgn = 0.0; sh = False; pk = 0;"),
        ("        if inpos:\n            ex, oc = manage(O, H, Lo, C, j, n, sh, SP, TP, fbar, moved)\n",
         "        if inpos:\n"
         "            if tmode == 5 or tmode == 6:\n"
         "                tpn = VB[j] + (sgn * 0.5 * sv if tmode == 5 else 0.0)\n"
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


# Amendment 1 (PRE-RESULTS, 2026-11-30): no extra lag. The session VWAP from gold-line-target-stop/run.py sessions()
# is already VB[j] = VWAP of the completed minutes before j (vb = np.r_[np.nan, run_[:-1]]), so the "fill-minute fault"
# in the prereg does not exist; lagging again would have used VWAP through j-2. base here must therefore reproduce the
# line-system-tick-3mkt base exactly (a check, not a result).
M.ER = engine()
# Amendment 2 (PRE-RESULTS, 2026-12-01, owner: "track vwap as a tp"): plain VWAP target, frozen (tmode 2) and
# moving (tmode 6), as two more arms; vwap_dyn is compared with vwap_fix.
M.ARMS = {"base": (False, 1), "dyn": (False, 5), "vwap_fix": (False, 2), "vwap_dyn": (False, 6)}
M.OUT = ROOT / "analysis/output/line-system-dynamic-vwap"
M.OUT.mkdir(parents=True, exist_ok=True)
M.load_bias = lambda sym: {}

if __name__ == "__main__":
    M.main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
