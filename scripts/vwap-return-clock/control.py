"""Control-only pass: sign-scrambled twins (a true random walk). Checks the formula and gives the power table.
Reads no real outcome.   python scripts/vwap-return-clock/control.py NQ GC 6E --draws 20"""
import os; os.environ.setdefault("OMP_NUM_THREADS", "1")
import argparse, json, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import core as C


CACHE = {}


def one(a):
    sym, k = a
    D = CACHE.get(sym) or CACHE.setdefault(sym, C.load(sym))
    F = C.flip(D, np.random.default_rng([C.SEED, k, sum(map(ord, sym))]))
    fits, S, y, P, _ = C.evaluate(F)
    return dict(sym=sym, draw=k, n=len(S), days=int(S["date"].nunique()), kappa=fits["M2"]["kappa"], s0=fits["M0"]["s"], s1=fits["M1"]["s"],
                M1vM0=C.skill(y, P, "M1", "M0"), M2vM1=C.skill(y, P, "M2", "M1"), M1vB=C.skill(y, P, "M1", "B"),
                obs=np.nanmean(y, 0).round(4).tolist(), p1=np.nanmean(np.where(np.isfinite(y), P["M1"], np.nan), 0).round(4).tolist(),
                p0=np.nanmean(np.where(np.isfinite(y), P["M0"], np.nan), 0).round(4).tolist(), dropped=D["dropped"], vol=fits["vol"], rate=float(np.nansum(y) / np.isfinite(y).sum()),
                rate_halves=[float(np.nansum(y[w]) / np.isfinite(y[w]).sum()) for w in ((S["date"].dt.year <= 2023).to_numpy(), (S["date"].dt.year > 2023).to_numpy())])


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("syms", nargs="+"); ap.add_argument("--draws", type=int, default=20); a = ap.parse_args()
    t = time.time()
    with ProcessPoolExecutor(5) as ex:
        R = list(ex.map(one, [(s, k) for s in a.syms for k in range(a.draws)]))
    (C.OUT / "control.json").write_text(json.dumps(R, indent=1))
    for s in a.syms:
        q = [r for r in R if r["sym"] == s]
        f = lambda c: f"{np.mean([r[c] for r in q]):+.4f} sd {np.std([r[c] for r in q], ddof=1):.4f} max {max(r[c] for r in q):+.4f}"
        print(s, "n", q[0]["n"], "days", q[0]["days"], "dropped", q[0]["dropped"], "\n  M1vM0", f("M1vM0"), "\n  M2vM1", f("M2vM1"), "\n  rate", f("rate"), "\n  kappa", f("kappa"),
              "\n  s0", f("s0"), " s1", f("s1"), "\n  obs", np.mean([r["obs"] for r in q], 0).round(3), "M1", np.mean([r["p1"] for r in q], 0).round(3), "M0", np.mean([r["p0"] for r in q], 0).round(3))
    print([ [round(x,2) for x in r["vol"]] for r in R[::a.draws]]); print(round(time.time() - t), "s")
