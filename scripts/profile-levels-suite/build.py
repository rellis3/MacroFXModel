"""Touch tables. `python build.py control` writes shifted-line touches only (before the prereg). `python build.py real` adds the real levels."""
import sys, psutil, numpy as np, pandas as pd, lib as X
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
CACHE = Path.home() / "research_cache/profile_levels_suite"; CACHE.mkdir(parents=True, exist_ok=True); K = 40


def transplant(s, rng):
    """Second control: the same offset from the open, in sigma, taken from another random session (daily) or week (weekly)."""
    T = X.levels(s); T = T[T[:, 0] != 2]; d = T[:, 2].astype(int); off = (T[:, 4] - s["open"][d]) / s["sig"][d]
    for t in (0, 1, 3, 4):
        for ed in (-1, 0, 1):
            k = np.flatnonzero((T[:, 0] == t) & (T[:, 5] == ed) & np.isfinite(off))
            if len(k): off[k] = off[rng.permutation(k)]
    T[:, 4] = s["open"][d] + off * s["sig"][d]; return T[np.isfinite(T[:, 4])]


def job(a):
    sym, mode = a; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS); s = X.load(sym); R = X.live_levels(s); j = (X.MAIN + X.HELD).index(sym)
    if mode == "real":
        X.events(s, None, 4).to_parquet(CACHE / f"{sym}_real.parquet"); X.eighty(s).to_parquet(CACHE / f"{sym}_80_real.parquet"); return sym
    E, G, Q = [], [], []
    for k in range(K):
        e = X.events(s, np.random.default_rng([X.SEED, j, k]), 4, R); e["draw"] = k; E.append(e)
        q = X.eighty(s, np.random.default_rng([X.SEED, j, k, 80])); q["draw"] = k; Q.append(q)
        if k < 20:
            g = X.events(s, None, 1, R, T=transplant(s, np.random.default_rng([X.SEED, j, k, 7]))); g["draw"] = k; G.append(g)
    f32 = lambda x: x.astype({c: "float32" for c in x.columns if x[c].dtype == "float64"})
    f32(pd.concat(E)).to_parquet(CACHE / f"{sym}_shift.parquet"); f32(pd.concat(G)).to_parquet(CACHE / f"{sym}_trans.parquet"); pd.concat(Q).to_parquet(CACHE / f"{sym}_80_shift.parquet"); return sym


if __name__ == "__main__":
    mode = sys.argv[1]; syms = sys.argv[2].split(",") if len(sys.argv) > 2 else X.MAIN
    with ProcessPoolExecutor(4) as p:
        for r in p.map(job, [(x, mode) for x in syms]): print(r, flush=True)
