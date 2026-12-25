"""POST-HOC: reach odds of yesterday's POC against (a) shifted lines, finer distance and side, (b) the MIRROR line, same distance on the other side of the open, (c) made-up lines split by nearer/farther from yesterday's close."""
import json, numpy as np, pandas as pd, lib as X, score
from magnet import rows
from concurrent.futures import ProcessPoolExecutor
def job(sym):
    s = X.load(sym); T = X.levels(s); T = T[T[:, 0] == 0]; d = T[:, 2].astype(int); R = X.live_levels(s); j = (X.MAIN + X.HELD).index(sym); a = rows(s, T)
    m = T.copy(); m[:, 4] = 2 * s["open"][d] - T[:, 4]; b = rows(s, m); sh = []
    for k in range(20):
        t = X.levels(s, np.random.default_rng([X.SEED, j, k])); t = t[t[:, 0] == 0]; e = rows(s, t, R); e["draw"] = k; sh.append(e)
        # side of each line relative to the POC: between open and POC, beyond, or other side
    c = pd.concat(sh); poc = np.full(s["n"], np.nan); poc[d] = (T[:, 4] - s["open"][d]) / s["sig"][d]
    # recompute signed distance for shifted lines
    out = []
    for k in range(20):
        t = X.levels(s, np.random.default_rng([X.SEED, j, k])); t = t[t[:, 0] == 0]; q = (t[:, 4] - s["open"][t[:, 2].astype(int)]) / s["sig"][t[:, 2].astype(int)]
        z = c[c.draw == k].copy(); mp = np.full(s["n"], np.nan); mp[t[:, 2].astype(int)] = q; z["same"] = np.sign(mp[z.d]) == np.sign(poc[z.d]); out.append(z)
    return a, b, pd.concat(out)
if __name__ == "__main__":
    res = {}
    for lab, syms in (("main", X.MAIN), ("held", X.HELD)):
        with ProcessPoolExecutor(4) as p: z = list(p.map(job, syms))
        a, b, c = (pd.concat([x[i] for x in z]) for i in range(3)); q = np.quantile(a.dist, np.arange(.025, 1, .025)); rng = np.random.default_rng(1)
        for e in (a, b, c): e["st"] = pd.Categorical(e.sym, X.MAIN + X.HELD).codes.astype(int) * 1000 + np.searchsorted(q, e.dist)
        for n, p in (("shifted, all", c), ("shifted, same side as POC", c[c.same]), ("shifted, other side", c[~c.same]), ("mirror", b)):
            o = score.cell(a, p, "hit", rng); res[f"{lab}|{n}"] = o; print(lab, n, {k: round(float(v), 4) for k, v in o.items()})
    json.dump(res, open(X.OUT / "posthoc_magnet.json", "w"), indent=1, default=float)
