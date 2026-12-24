"""Count pass: how many setups, and the outcome SD on CONTROL sessions only (same minutes, other days). No setup outcome is read."""
import json, sys
import numpy as np
from scipy.stats import norm
sys.path.insert(0, __file__.rsplit("count.py", 1)[0] or ".")
import lib as L
rng = np.random.default_rng(L.SEED); out = {}
Z = lambda a: norm.ppf(1 - a / 2) + norm.ppf(.8)
for sym in ("NQ", "ES"):
    s = L.load(sym); j = L.first_touch(s); ok = s["ok"]
    tr = ok & s["trend"]; setup = tr & (j > 0); od = ok & ~s["trend"] & (j > 0)
    r = dict(info=s["info"], scoreable=int(ok.sum()), trend=int(tr.sum()), trend_onside=int((tr & s["onside"]).sum()), setups=int(setup.sum()),
             long=int((setup & (s["side"] > 0)).sum()), ordinary=int(od.sum()), touch_median_min=float(np.median(j[setup] - L.OPEN)),
             cut=[float(x) for x in np.nanquantile(s["cut"], [.05, .5, .95])], sig=float(np.nanmedian(s["sig"][-250:])),
             by_year={int(y): int(setup[s["days"].year == y].sum()) for y in sorted(set(s["days"].year))},
             cost_sig={str(y): round(float(np.nanmedian(L.COST[sym] / s["sig"][s["days"].year == y])), 4) for y in (2016, 2020, 2025)})
    pool = np.flatnonzero(ok & ~setup)
    for k, h in L.HORIZONS.items():
        ctl = np.concatenate([L.outcome(s, (c := rng.choice(pool, setup.sum())), j[setup] + 1, s["side"][setup], h) / s["sig"][c] for _ in range(20)])
        sd = float(ctl.std()); r["sd_" + k] = round(sd, 3); r["mde_" + k] = round(Z(.05 / 4) * sd / np.sqrt(setup.sum()), 3)
    out[sym] = r; print(sym, json.dumps(r))
(L.OUT / "count.json").write_text(json.dumps(out, indent=1))
