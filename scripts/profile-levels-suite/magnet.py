"""Magnet: is a level in force reached during the session more often than a made-up line at the same distance? Matched on market, distance tenth, naked age group."""
import json, numpy as np, pandas as pd, lib as X, score
from run import bh, pv
from concurrent.futures import ProcessPoolExecutor


def rows(s, T, R=None):
    out = []; HH = s["H"].reshape(s["n"], -1).max(1); LL = s["L"].reshape(s["n"], -1).min(1)
    for ty, b, a, z, px, ed, _ in T:
        b, a, z = int(b), int(a), int(z)
        if ty == 2 and LL[b + 1] <= px <= HH[b + 1]: continue
        for d in range(a, z + 1):
            if ty == 2 and (HH[d - 1] < px) != (s["open"][d] < px): break
            hit = LL[d] <= px <= HH[d]
            if s["full"][d] and np.isfinite(s["sig"][d]):
                q = (px - s["open"][d]) / s["sig"][d]
                if .1 <= abs(q) <= 2 and (R is None or not (np.abs(px - R[d]) / s["sig"][d] < .05).any()): out.append((int(ty), d, abs(q), d - b, float(hit)))
            if hit and ty >= 2: break
    e = pd.DataFrame(out, columns=["type", "d", "dist", "age", "hit"]); day = s["days"][e.d]; e["mon"] = day.year * 12 + day.month; e["sym"] = s["sym"]; return e


def job(sym):
    s = X.load(sym); R = X.live_levels(s); j = (X.MAIN + X.HELD).index(sym)
    return rows(s, X.levels(s)), pd.concat([rows(s, X.levels(s, np.random.default_rng([X.SEED, j, k])), R) for k in range(20)])


if __name__ == "__main__":
    out = {}
    for lab, syms in (("main", X.MAIN), ("held", X.HELD)):
        with ProcessPoolExecutor(4) as p: z = list(p.map(job, syms))
        r, s = pd.concat([x[0] for x in z]), pd.concat([x[1] for x in z]); rng = np.random.default_rng(X.SEED); v = []
        for t, ty in enumerate(X.TYPES):
            a, b = r[r.type == t].copy(), s[s.type == t].copy(); q = np.quantile(a.dist, np.arange(.05, 1, .05))
            for e in (a, b): e["st"] = pd.Categorical(e.sym, X.MAIN + X.HELD).codes.astype(int) * 1000 + np.searchsorted(q, e.dist) * 10 + (np.digitize(e.age, [6, 21]) if t == 2 else 0)
            o = score.cell(a, b, "hit", rng); f = [score.cell(a[k(a.mon)], b[k(b.mon)], "hit")["est"] for k in (lambda m: m < score.CUTMON, lambda m: m >= score.CUTMON)]
            v.append(dict(type=ty, **o, p=pv(o["est"] / o["se"]), h1=f[0], h2=f[1])); print(lab, v[-1], flush=True)
        for x, y in zip(v, bh([x["p"] for x in v])): x["bh"] = bool(y)
        out[lab] = v
    json.dump(out, open(X.OUT / "magnet.json", "w"), indent=1, default=float)
