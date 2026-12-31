"""vol-surface-volume-time, power-only run (prereg amendment A1). No surface / gap / speed / acceleration feature is built.

Per market: 5-minute checkpoints 07:00-20:00 London on NT8 futures, primary outcome (next-hour big move), the strong
control (strong_ctrl.Strong, unchanged) fitted once through the walk-forward (c1_calibration.blocks / fit_pred / ll_rows,
the same logic as strong_ctrl.oos_ll). Then for each family width:
  placebo : width columns of persistent random numbers (AR(1) 0.95 per row, mapped to 0-1) + side copies
  planted : the same, with one column carrying a known dose of the outcome's surprise vs the control (+0.3% alone, single fit)

    python scripts/vol-surface-volume-time/power_run.py NQ_F
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.signal import lfilter
from scipy.stats import norm, rankdata

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "vol-term-structure"))
import c1_calibration as C1  # noqa: E402
import strong_ctrl as SC  # noqa: E402
from common import FUT_CFD, NMIN, WINDOW_START, build_grid, load_m1, returns_from_grid  # noqa: E402

SEED = 20261230
OUT = ROOT / "analysis" / "output" / "vol-surface-volume-time"
CP = np.arange(420, 1201, 5)
HZ = 60
FIRST_ROW = C1.FIRST_TEST - pd.DateOffset(years=C1.CAL_YEARS)
HALF = np.datetime64("2023-10-01")
WIDTH = {"level": 7, "gaps": 4, "speed": 27, "acceleration": 27}   # columns before side copies (c1_strong families)
TARGET = 0.3
LOGF = None


def log(msg):
    print(msg, flush=True)
    LOGF.write(msg + "\n")
    LOGF.flush()


def build(name):
    g = build_grid(load_m1(name))
    r, present = returns_from_grid(g)
    dates = g["dates"]
    valid = (present.mean(1) >= 0.5) & (dates >= WINDOW_START)
    X = {"dates": dates, "valid": valid, "r": r, "present": present, "hi": g["high"], "lo": g["low"], "cl": g["close"]}
    fc = C1.forecast(FUT_CFD[name], dates)
    # A1.2: the future's own session open (first bar of the session), not the CFD twin's
    o = g["open"]
    first = np.argmax(~np.isnan(o), 1)
    fc["open"] = np.where(present.any(1), o[np.arange(len(dates)), first], np.nan)
    return X, fc


def rows(X, fc):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    up50, dn50 = fc["pit_oh_p50"].to_numpy() / 100, fc["pit_ol_p50"].to_numpy() / 100
    hl50 = fc["pit_hl_p50"].to_numpy() / 100
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    nxt = np.stack([cps[:, m + HZ] - cps[:, m] for m in CP], 1)                    # minutes m .. m+59
    share = nxt / np.where(day > 0, day, np.nan)[:, None]
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    sh = pd.DataFrame(np.where(ok_s[:, None], share, np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    out = []
    keep_s = X["valid"] & (X["dates"] >= FIRST_ROW)
    for s in np.where(keep_s)[0]:
        if not (np.isfinite(op[s]) and np.isfinite(sig[s]) and np.isfinite(up50[s]) and np.isfinite(hl50[s])):
            continue
        o = op[s]
        for j, m in enumerate(CP):
            p0 = clf[s, m - 1]
            if not np.isfinite(p0) or p0 == o:
                continue
            side = 1 if p0 > o else -1
            imp = sig[s] ** 2 * sh[s, j]
            if not (np.isfinite(imp) and imp > 0):
                continue
            y = int(nxt[s, j] >= 1.5 * imp)
            out.append((s, m, side, y, np.log(sig[s]), (hmax[s, m - 1] - lmin[s, m - 1]) / o / hl50[s],
                        (p0 - o) / ((up50[s] if side > 0 else dn50[s]) * o)))
    R = pd.DataFrame(out, columns=["s", "m", "side_f", "y", "lsig", "rng", "dist_line"])
    R["date"] = X["dates"][R["s"].to_numpy()]
    return R


def oos(D, base, full):
    """strong_ctrl.oos_ll for one column list (nb = len(base) as there), returning per-row test log-loss."""
    nb = len(base)
    ix, ll = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal.y.nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[full].to_numpy(), tr.y.to_numpy(), va[full].to_numpy(), C, 2, nb),
                                                   va.y.to_numpy()).mean())
        P = C1.fit_pred(cal[full].to_numpy(), cal.y.to_numpy(), te[full].to_numpy(), best, 2, nb)
        ix.append(te.index.to_numpy())
        ll.append(C1.ll_rows(P, te.y.to_numpy()))
    return np.concatenate(ix), np.concatenate(ll)


def boot(dates, lf, lb, rng):
    ud, inv = np.unique(dates, return_inverse=True)
    sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
    bs = rng.integers(0, len(ud), (1000, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    lo, hi = np.percentile(r, [2.5, 97.5])
    return {"add_pct": round(float((1 - lf.sum() / lb.sum()) * 100), 3), "ci": [round(float(lo), 3), round(float(hi), 3)],
            "se": round(float((hi - lo) / 3.92), 3), "days": int(len(ud))}


def score(D, ix, lf, lb, rng):
    d = D.loc[ix, "date"].to_numpy()
    h = d < HALF
    o = boot(d, lf, lb, rng)
    o["h1"], o["h2"] = boot(d[h], lf[h], lb[h], rng), boot(d[~h], lf[~h], lb[~h], rng)
    o["pass_rule"] = bool(o["ci"][0] > 0 and o["h1"]["add_pct"] > 0 and o["h2"]["add_pct"] > 0)
    return o


def ar_unif(n, rng):
    z = lfilter([1.0], [1.0, -0.95], rng.standard_normal(n)) * np.sqrt(1 - 0.95 ** 2)
    return z, (rankdata(z) - 0.5) / n


def p_pass(mu, se, se1, se2):
    return float((1 - norm.cdf(1.96 - mu / se)) * norm.cdf(mu / se1) * norm.cdf(mu / se2))


def mde(bias, se, se1, se2):
    lo, hi = 0.0, 10.0
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if p_pass(mid + bias, se, se1, se2) < 0.8 else (lo, mid)
    return hi


def main(name):
    global LOGF
    OUT.mkdir(parents=True, exist_ok=True)
    LOGF = open(OUT / f"power_{name}.log", "a", encoding="utf-8")
    t0 = time.time()
    rng = np.random.default_rng([SEED, list(FUT_CFD).index(name)])
    X, fc = build(name)
    R = rows(X, fc)
    ST = SC.Strong(name, X, fc["pit_sig_daily"].to_numpy() / 100, tod_from=420, tod_to=1200)
    S2 = ST.at(R["s"].to_numpy(), R["m"].to_numpy())
    for c in ST.cols:
        R[c] = S2[c].to_numpy()
    base = ["lsig", "rng", "dist_line", "side_f"] + ST.cols
    D = R.replace([np.inf, -np.inf], np.nan).dropna(subset=base).sort_values(["date", "m"]).reset_index(drop=True)
    res = {"study": "vol-surface-volume-time", "step": "power (A1)", "market": name, "seed": SEED, "rows": int(len(D)),
           "from": str(D.date.min().date()), "to": str(D.date.max().date()), "share_yes": round(float(D.y.mean() * 100), 1),
           "control": base, "families": {}}
    log(f"{name}: {len(D)} rows {res['from']}..{res['to']} yes {res['share_yes']}%  {time.time() - t0:.0f}s")
    ixb, lb = oos(D, base, base)
    log(f"{name}: control walk-forward done, {len(ixb)} test rows  {time.time() - t0:.0f}s")
    # planted-signal dose: control fitted once on all rows (in sample), surprise u = y - p0
    p0 = C1.fit_pred(D[base].to_numpy(), D.y.to_numpy(), D[base].to_numpy(), 1.0, 2, len(base))[:, 1]
    u = D.y.to_numpy() - p0
    llb_in = C1.ll_rows(np.c_[1 - p0, p0], D.y.to_numpy()).sum()
    eps, _ = ar_unif(len(D), rng)

    def planted(lam):
        z = eps + lam * u / u.std()
        return (rankdata(z) - 0.5) / len(z)

    def lift_in(lam):
        Dz = D[base].copy()
        Dz["pz"] = planted(lam)
        P = C1.fit_pred(Dz.to_numpy(), D.y.to_numpy(), Dz.to_numpy(), 1.0, 2, len(base))
        return (1 - C1.ll_rows(P, D.y.to_numpy()).sum() / llb_in) * 100
    lo_l, hi_l = 0.0, 1.0
    while lift_in(hi_l) < TARGET:
        hi_l *= 2
    for _ in range(12):
        mid = (lo_l + hi_l) / 2
        lo_l, hi_l = (mid, hi_l) if lift_in(mid) < TARGET else (lo_l, mid)
    lam = (lo_l + hi_l) / 2
    res["planted_dose"] = {"lambda": round(lam, 4), "in_sample_add_pct": round(float(lift_in(lam)), 3)}
    log(f"{name}: planted dose {res['planted_dose']}  {time.time() - t0:.0f}s")
    lb_s = pd.Series(lb, index=ixb)
    for fam, k in WIDTH.items():
        cols = []
        for i in range(k):
            _, uu = ar_unif(len(D), rng)
            D[f"x{i}"] = uu
            D[f"x{i}*s"] = (uu - 0.5) * D["side_f"]
            cols += [f"x{i}", f"x{i}*s"]
        out = {"width": 2 * k}
        for arm in ("placebo", "planted"):
            if arm == "planted":
                D["x0"] = planted(lam)
                D["x0*s"] = (D["x0"] - 0.5) * D["side_f"]
            ix, lf = oos(D, base, base + cols)
            out[arm] = score(D, ix, lf, lb_s.loc[ix].to_numpy(), rng)
            log(f"{name} {fam} {arm}: {out[arm]['add_pct']} {out[arm]['ci']} h1 {out[arm]['h1']['add_pct']} h2 {out[arm]['h2']['add_pct']}  {time.time() - t0:.0f}s")
        pl, pp = out["placebo"], out["planted"]
        se, se1, se2 = pp["se"], pp["h1"]["se"], pp["h2"]["se"]
        bias = pl["add_pct"]                      # overfit cost of this width with no information
        out["power_at_0.3"] = round(p_pass(TARGET + bias, se, se1, se2), 3)
        out["mde80_true_add"] = round(mde(bias, se, se1, se2), 3)
        res["families"][fam] = out
        (OUT / f"power_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
        for c in cols:
            del D[c]
    log(f"{name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main(sys.argv[1])
