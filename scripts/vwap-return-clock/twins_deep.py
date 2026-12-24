"""Descriptive: share of first 2-sigma stretches back at VWAP within 240 minutes, real against 20 scrambled twins (all years, and New York hours)."""
import json, numpy as np, core as C
R = {}
for s in ("GC", "6E", "NQ"):
    D = C.load(s)
    def rate(X):
        S = C.states(X)[0]; y = C.outcomes(S)[:, 3]; k = (S.k == 2).to_numpy() & np.isfinite(y); ny = k & (S["min"] >= 13 * 60).to_numpy()
        return float(y[k].mean()), float(y[ny].mean()), int(k.sum())
    r = rate(D); t = np.array([rate(C.flip(D, np.random.default_rng([C.SEED, 5000 + i])))[:2] for i in range(20)])
    R[s] = dict(real=r[0], real_ny=r[1], n=r[2], twin=t[:, 0].mean(), twin_sd=t[:, 0].std(ddof=1), twin_ny=t[:, 1].mean()); print(s, {k: round(v, 3) for k, v in R[s].items()}, flush=True)
(C.OUT / "twins_deep.json").write_text(json.dumps(R, indent=1))
