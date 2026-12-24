"""Scores the registered questions (forge/VWAP_RETURN_CLOCK_PREREG.md).
    python scripts/vwap-return-clock/score.py NQ GC 6E            # real data: only after the prereg is pushed
    python scripts/vwap-return-clock/score.py NQ GC 6E --twin 999 # dry run on a scrambled twin (nothing banked)"""
import argparse, json, datetime as dt
from statistics import NormalDist
import numpy as np, pandas as pd
import core as C

B, ND = 2000, NormalDist()
BAR = dict(H1=0.01, H2=0.03, H3=0.02)
CAL = 0.03


def boot(day, num, den, rng):
    """Block bootstrap over test dates (20-session blocks) of sum(num)/sum(den)."""
    u, d = np.unique(day, return_inverse=True)
    n_, d_ = np.bincount(d, num), np.bincount(d, den)
    k, L = len(u), 20
    ix = (rng.integers(0, k, (B, k // L + 1))[:, :, None] + np.arange(L)).reshape(B, -1)[:, :k] % k
    return n_[ix].sum(1) / d_[ix].sum(1)


def holm(p):
    o = np.argsort(p); m, run, out = len(p), 0.0, np.empty(len(p))
    for r, i in enumerate(o):
        run = max(run, min(1.0, (m - r) * p[i])); out[i] = run
    return out


def one(sym, ctl, twin):
    D = C.load(sym)
    if twin is not None:
        D = C.flip(D, np.random.default_rng([C.SEED, twin, sum(map(ord, sym))]))
    fits, S, y, P, tr = C.evaluate(D)
    rng = np.random.default_rng(C.SEED)
    day, yr = S["date"].to_numpy(), S["date"].dt.year.to_numpy()
    ok, half = np.isfinite(y), yr <= 2023
    se = {m: np.nansum((P[m] - y) ** 2, 1) for m in P}
    cells = []

    def sk(name, a, b):
        est = C.skill(y, P, a, b); bs = boot(day, se[b] - se[a], se[b], rng)
        hv = [C.skill(y, P, a, b, w.astype(float)) for w in (half, ~half)]
        cells.append(dict(q=name, sym=sym, n=len(S), est=est, lo=np.quantile(bs, .025), hi=np.quantile(bs, .975), se=bs.std(ddof=1), halves=hv))
    sk("H1", "M1", "M0")
    # H2: share of (stretch, horizon) pairs back at VWAP, minus the scrambled twins' share
    c = [r for r in ctl if r["sym"] == sym]
    tw = np.array([r["rate"] for r in c]); th = np.array([r["rate_halves"] for r in c])
    bs = boot(day, np.nansum(y, 1), ok.sum(1).astype(float), rng)
    est = np.nansum(y) / ok.sum(); s = float(np.hypot(bs.std(ddof=1), tw.std(ddof=1) / np.sqrt(len(tw))))
    e = est - tw.mean(); hv = [np.nansum(y[w]) / ok[w].sum() - th[:, i].mean() for i, w in enumerate((half, ~half))]
    kp = np.array([r["kappa"] for r in c])
    cells.append(dict(q="H2", sym=sym, n=len(S), est=e, lo=e - 1.96 * s, hi=e + 1.96 * s, se=s, halves=hv, beats=float((est > tw).mean()),
                      rate=est, twin=float(tw.mean()), kappa=fits["M2"]["kappa"], kappa_twin=float(kp.mean()), kappa_beats=float((fits["M2"]["kappa"] > kp).mean())))
    sk("H3", "M1", "B")
    pr = {m: np.nanmean(np.where(ok, P[m], np.nan), 0).round(4).tolist() for m in P}
    cells[-1]["calib"] = float(np.max(np.abs(np.array(pr["M1"]) - np.nanmean(y, 0))))
    info = dict(sym=sym, fits=fits, test_days=int(S["date"].nunique()), obs=np.nanmean(y, 0).round(4).tolist(), pred=pr, twin_obs=np.mean([r["obs"] for r in c], 0).round(4).tolist())
    info["M2vM1"] = C.skill(y, P, "M2", "M1")
    info["by_year"] = {int(q): [C.skill(y, P, "M1", "M0", (yr == q).astype(float)), float(np.nansum(y[yr == q]) / ok[yr == q].sum())] for q in np.unique(yr)}
    fz, mr = C.outcomes(S, "t_frozen"), C.outcomes(S, "t_mirror")
    info["frozen_line"], info["mirror"] = np.nanmean(fz, 0).round(4).tolist(), np.nanmean(mr, 0).round(4).tolist()
    info["by_k"] = {str(k): dict(n=int((S.k == k).sum()), obs=np.nanmean(y[S.k == k], 0).round(3).tolist(), M1=np.nanmean(np.where(ok, P["M1"], np.nan)[S.k == k], 0).round(3).tolist()) for k in C.KS}
    q = P["M1"][ok]; yy = y[ok]; b = np.clip((q * 10).astype(int), 0, 9)
    info["reliability"] = [(round(float(q[b == i].mean()), 3), round(float(yy[b == i].mean()), 3), int((b == i).sum())) for i in range(10) if (b == i).sum() > 50]
    return cells, info


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("syms", nargs="+"); ap.add_argument("--twin", type=int); a = ap.parse_args()
    ctl = json.loads((C.OUT / "control.json").read_text())
    cells, info = [], []
    for s in a.syms:
        c, i = one(s, ctl, a.twin); cells += c; info.append(i)
    sc = [c for c in cells if c["q"] != "H1"]                                  # H1 is a model check, not scored
    for c, q in zip(sc, holm(np.array([1 - ND.cdf(c["est"] / c["se"]) for c in sc]))):
        c["hp"] = q
    for c in cells:
        q = c.pop("hp", float("nan"))
        bar = BAR[c["q"]]; c["bar"], c["holm_p"], c["mde"] = bar, float(q), 3.24 * c["se"]     # 80% power at one-sided 0.05/6
        g = dict(bar=c["est"] >= bar, ci=c["lo"] > 0, holm=c["q"] == "H1" or q < 0.05, halves=min(c["halves"]) > 0)
        if c["q"] == "H2": g["beats_all_twins"] = c["beats"] == 1.0
        if c["q"] == "H3": g["calibrated"] = c["calib"] <= CAL
        c["gates"] = {k: bool(v) for k, v in g.items()}
        c["verdict"] = "validated" if all(g.values()) else ("null" if c["hi"] < bar or (c["est"] >= bar and c["lo"] > 0) else "underpowered")
        if c["q"] == "H1":
            c["verdict"] = "context"
        print(c["q"], c["sym"], f"n {c['n']} est {c['est']:+.4f} [{c['lo']:+.4f}, {c['hi']:+.4f}] mde {c['mde']:.4f} bar {bar} holm {q:.4f} halves {np.round(c['halves'], 4)} {c['verdict'].upper()}", {k: v for k, v in c["gates"].items() if not v}, {k: round(c[k], 4) for k in ("rate", "twin", "beats", "kappa", "kappa_twin", "kappa_beats", "calib") if k in c})
    for i in info: print(json.dumps(i, default=float))
    f = C.OUT / ("dryrun_twin.json" if a.twin is not None else "scores.json")
    f.write_text(json.dumps(dict(ranAt=dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"), seed=C.SEED, B=B, cells=cells, info=info), indent=1, default=float))
