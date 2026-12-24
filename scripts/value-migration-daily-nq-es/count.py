"""Count pass. Reads how many days and touches there are, and the spread (SD) of the UNSIGNED day move. No signed outcome is read."""
import json, sys
from pathlib import Path
import numpy as np
from scipy.stats import norm
sys.path.insert(0, str(Path(__file__).parent))
import lib as L
Z = norm.ppf(1 - .05 / 6 / 2) + norm.ppf(.8); out = {}
for sym in ("NQ", "ES"):
    s = L.load(sym); q = L.signals(s); r = L.returns(s); ok = s["ok"]; sd = float(np.nanstd(r["close"][ok])); d = dict(info=s["info"], scoreable=int(ok.sum()), sd_close=round(sd, 3))
    for k, v in q.items(): d[k] = dict(long=int((v > 0).sum()), short=int((v < 0).sum()), agree_twin=round(float((v == q["twin"])[v != 0].mean()), 3))
    for k in ("poc", "value"):
        n = int((q[k] != 0).sum()); dis = 1 - d[k]["agree_twin"]; d[k] |= dict(mde=round(Z * sd / np.sqrt(n), 3), mde_vs_twin=round(Z * 2 * sd * np.sqrt(dis) / np.sqrt(n), 3))
    t = {str(k): int((L.edge_touch(s, q["poc"], k) > 0).sum()) for k in (0.0, *L.SHIFTS)}; d["edge_touches"] = t
    d["edge_mde_pp"] = round(100 * Z * .5 * np.sqrt(1 / t["0.0"]), 1); d["cost"] = round(float(np.nanmedian(L.COST[sym] / s["sig"])), 4); d["sig"] = round(float(np.nanmedian(s["sig"][-250:])), 1)
    d["row_poc_move_median"] = round(float(np.nanmedian(np.abs(s["x_poc"]))), 3); out[sym] = d; print(sym, json.dumps(d))
(L.OUT / "count.json").write_text(json.dumps(out, indent=1))
