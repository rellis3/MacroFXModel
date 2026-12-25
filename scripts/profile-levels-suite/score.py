"""Scoring. `control` = each shifted draw plays the real level against the other draws (power table; no real level is read). `real` = the registered run."""
import sys, json, numpy as np, pandas as pd, lib as X
from build import CACHE, K
B = 2000; Y = {"reject": "r25", "size": "abs1h", "drift": "ret1d"}; BAR = {"reject": .03, "size": .05, "drift": .05, "eighty": .05}
CUTDAY = pd.Timestamp("2021-01-01"); CUTMON = 2021 * 12 + 1


def read(kind, syms):
    return pd.concat([pd.read_parquet(CACHE / f"{x}_{kind}.parquet") for x in syms], ignore_index=True)


def cuts_of(e):
    return [np.quantile(e.dist[(e.type == t)], [1 / 3, 2 / 3]) if (e.type == t).any() else np.array([.4, .9]) for t in range(5)]


def tag(e, cuts):
    e["st"] = pd.Categorical(e.sym, X.MAIN + X.HELD).codes.astype(np.int64) * 100000 + X.strata(e, cuts); return e


def tab(e, col):
    """month x stratum sums are not needed: keep per-row arrays."""
    k = np.isfinite(e[col].to_numpy(float)); return e.st.to_numpy()[k], e.mon.to_numpy()[k], e[col].to_numpy(float)[k]


def cell(r, p, col, rng=None, ratio=False):
    """Real mean minus the shifted-line mean reweighted to the same strata; month bootstrap on both sides together."""
    sr, mr, yr = tab(r, col); sp, mp, yp = tab(p, col); u, inv = np.unique(np.r_[sr, sp], return_inverse=True); ir, ip = inv[:len(sr)], inv[len(sr):]
    nr = np.bincount(ir, minlength=len(u)).astype(float); npl = np.bincount(ip, minlength=len(u)).astype(float); k = npl[ir] >= 5
    if k.sum() < 30: return None
    ir, mr, yr = ir[k], mr[k], yr[k]; nr = np.bincount(ir, minlength=len(u)).astype(float); w = np.where(npl > 0, nr / np.maximum(npl, 1), 0)[ip]
    months = np.unique(np.r_[mr, mp]); a = np.searchsorted(months, mr); b = np.searchsorted(months, mp); n = len(months)
    Sr, Nr = np.bincount(a, yr, n), np.bincount(a, minlength=n).astype(float); Sp, Np = np.bincount(b, w * yp, n), np.bincount(b, w, n)
    f = (lambda A, N, C, D: (A / N) / (C / D) - 1) if ratio else (lambda A, N, C, D: A / N - C / D); est = f(Sr.sum(), Nr.sum(), Sp.sum(), Np.sum())
    o = dict(n=int(len(yr)), dropped=int((~k).sum()), real=Sr.sum() / Nr.sum(), placebo=Sp.sum() / Np.sum(), est=est)
    if rng is not None:
        z = rng.multinomial(n, np.ones(n) / n, B).astype(float); x = f(z @ Sr, z @ Nr, z @ Sp, z @ Np); x = x[np.isfinite(x)]
        o.update(se=float(x.std()), lo=float(np.quantile(x, .025)), hi=float(np.quantile(x, .975)))
    return o


def cell80(r, p, rng=None):
    """Matched on market, distance to go (thirds) and time left (three blocks)."""
    q = np.quantile(r.togo, [1 / 3, 2 / 3]); out = []
    for e in (r, p):
        out.append(e.assign(st=pd.Categorical(e.sym, X.MAIN + X.HELD).codes.astype(int) * 100 + np.searchsorted(q, e.togo) * 10 + np.digitize(e.b, [1050, 1170])))
    return cell(out[0], out[1], "hit", rng)


if __name__ == "__main__":
    S = read("shift", X.MAIN); S = S[S.no == 1]; Q = read("80_shift", X.MAIN); res = {}; cuts = cuts_of(S); S = tag(S, cuts)
    if sys.argv[1] == "control":
        rng = np.random.default_rng(X.SEED)
        for t, name in enumerate(X.TYPES):
            e = S[S.type == t]
            for h, col in Y.items():
                v = [cell(e[e.draw == k], e[e.draw != k], col, rng if k < 8 else None, h == "size") for k in range(K)]
                res[f"{name}|{h}"] = dict(n=int(np.mean([x["n"] for x in v])), mean=float(np.mean([x["est"] for x in v])), sd=float(np.std([x["est"] for x in v])), se=float(np.mean([x["se"] for x in v[:8]])), placebo=float(np.mean([x["placebo"] for x in v])), bar=BAR[h])
        v = [cell80(Q[Q.draw == k], Q[Q.draw != k], rng if k < 8 else None) for k in range(K)]
        res["eighty"] = dict(n=int(np.mean([x["n"] for x in v])), mean=float(np.mean([x["est"] for x in v])), sd=float(np.std([x["est"] for x in v])), se=float(np.mean([x["se"] for x in v[:8]])), placebo=float(np.mean([x["placebo"] for x in v])), bar=.05)
        for k, x in res.items(): x["mde"] = 3.8 * max(x["sd"], x["se"]); print(f"{k:14s} n {x['n']:6d} mean {x['mean']:+.4f} sd {x['sd']:.4f} se {x['se']:.4f} MDE {x['mde']:.4f} bar {x['bar']} base {x['placebo']:.3f}", "POWERED" if x["mde"] <= x["bar"] else "under")
        json.dump(res, open(X.OUT / "power.json", "w"), indent=1)
