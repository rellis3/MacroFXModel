"""vol-gap-session-size, step 0 (prereg forge/VOL_GAP_SESSION_SIZE_PREREG.md §5): power only. No gap column is built or read.

Per market (OANDA CFD, the book's core four): checkpoints 10:00 / 12:00 / 14:00 / 16:00 London; primary outcome = realised
variance checkpoint -> 22:00 >= 1.5 x the forecast-implied variance for that remainder (daily forecast variance x the
trailing 252-session share of [checkpoint, 22:00), sessions before only). Control = scripts/vol-surface-volume-time/
power_run.py's strong control (forecast size, range so far, distance to the median line, side, strong_ctrl.Strong columns)
+ rel_rest (a scheduled release between checkpoint + 60 min and 22:00). Walk-forward as strong_ctrl.oos_ll.

Each of N draws: placebo = 4 persistent random columns (AR(1) 0.95 per row, mapped to 0-1) + side copies, the gap family's
width; planted = the same with column 0 replaced by a signal carrying a known in-sample add (+0.3 / +0.6 / +1.0 %).
Pass rule per market: add's 95% range clear of 0 and add > 0 in both halves (2023-10-01).

    python scripts/vol-gap-session-size/power.py EURUSD [N]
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
from scipy.stats import rankdata

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "vol-term-structure"))
import c1_calibration as C1  # noqa: E402
import strong_ctrl as SC  # noqa: E402
from common import INSTRUMENTS, NMIN, WINDOW_START, build_grid, load_m1, returns_from_grid  # noqa: E402

SEED = 20270101
MARKETS = ["EURUSD", "GBPUSD", "GOLD", "NQ"]
OUT = ROOT / "analysis" / "output" / "vol-gap-session-size"
CP = np.array([600, 720, 840, 960])
FIRST_ROW = C1.FIRST_TEST - pd.DateOffset(years=C1.CAL_YEARS)
HALF = np.datetime64("2023-10-01")
WIDTH = 4
DOSES = (0.3, 0.6, 1.0)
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
    return X, C1.forecast(name, dates)


def rows(X, fc):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    up50, dn50 = fc["pit_oh_p50"].to_numpy() / 100, fc["pit_ol_p50"].to_numpy() / 100
    hl50 = fc["pit_hl_p50"].to_numpy() / 100
    r2 = np.nan_to_num(r) ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    rest = np.stack([cps[:, NMIN] - cps[:, m] for m in CP], 1)                       # minutes m .. 21:59
    share = rest / np.where(day > 0, day, np.nan)[:, None]
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    sh = pd.DataFrame(np.where(ok_s[:, None], share, np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    out = []
    keep_s = ok_s & (X["dates"] >= FIRST_ROW)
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
            out.append((s, m, side, int(rest[s, j] >= 1.5 * imp), int(rest[s, j] >= imp), np.log(sig[s]),
                        (hmax[s, m - 1] - lmin[s, m - 1]) / o / hl50[s], (p0 - o) / ((up50[s] if side > 0 else dn50[s]) * o)))
    R = pd.DataFrame(out, columns=["s", "m", "side_f", "y", "y_sec", "lsig", "rng", "dist_line"])
    R["date"] = X["dates"][R["s"].to_numpy()]
    return R


def rel_rest(ST, s, m):
    """1 if a scheduled release falls in [m + 60, 22:00); NaN after the calendar's end (as strong_ctrl's rel columns)."""
    v = np.zeros(len(s))
    for i, (ss, mm) in enumerate(zip(s, m)):
        rm = ST.rel[ss]
        if len(rm):
            v[i] = float(((rm >= mm + 60) & (rm < NMIN)).any())
    return np.where(np.asarray(ST.dates[s] <= ST.rel_end), v, np.nan)


def oos(D, base, full):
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
    return float((1 - lf.sum() / lb.sum()) * 100), float(lo), float(hi)


def score(d, lf, lb, rng):
    h = d < HALF
    a, lo, hi = boot(d, lf, lb, rng)
    a1 = float((1 - lf[h].sum() / lb[h].sum()) * 100)
    a2 = float((1 - lf[~h].sum() / lb[~h].sum()) * 100)
    return {"add": round(a, 4), "ci": [round(lo, 4), round(hi, 4)], "h1": round(a1, 4), "h2": round(a2, 4),
            "pass": bool(lo > 0 and a1 > 0 and a2 > 0)}


def ar(n, rng):
    return lfilter([1.0], [1.0, -0.95], rng.standard_normal(n)) * np.sqrt(1 - 0.95 ** 2)


def unif(z):
    return (rankdata(z) - 0.5) / len(z)


def main(name, N):
    global LOGF
    OUT.mkdir(parents=True, exist_ok=True)
    LOGF = open(OUT / f"power_{name}.log", "a", encoding="utf-8")
    t0 = time.time()
    rng = np.random.default_rng([SEED, MARKETS.index(name)])
    X, fc = build(name)
    R = rows(X, fc)
    ST = SC.Strong(name, X, fc["pit_sig_daily"].to_numpy() / 100, tod_from=420, tod_to=1200)
    S2 = ST.at(R["s"].to_numpy(), R["m"].to_numpy())
    for c in ST.cols:
        R[c] = S2[c].to_numpy()
    R["rel_rest"] = rel_rest(ST, R["s"].to_numpy(), R["m"].to_numpy())
    base = ["lsig", "rng", "dist_line", "side_f"] + ST.cols + ["rel_rest"]
    base = [c for c in base if R[c].nunique(dropna=True) > 1]          # a 15-min mark no checkpoint sits in is constant
    D = R.replace([np.inf, -np.inf], np.nan).dropna(subset=base).sort_values(["date", "m"]).reset_index(drop=True)
    res = {"study": "vol-gap-session-size", "step": "0 power (no gap column built)", "market": name, "seed": SEED,
           "draws": N, "rows": int(len(D)), "sessions": int(D.date.nunique()), "from": str(D.date.min().date()),
           "to": str(D.date.max().date()), "lost_to_calendar_end": int(R["rel_rest"].isna().sum()),
           "base_rate_pct": {int(m): round(float(D.y[D.m == m].mean() * 100), 1) for m in CP},
           "base_rate_secondary_pct": {int(m): round(float(D.y_sec[D.m == m].mean() * 100), 1) for m in CP},
           "control": base}
    log(f"{name}: {len(D)} rows, {res['sessions']} sessions {res['from']}..{res['to']}; big rest-of-session {res['base_rate_pct']}  {time.time() - t0:.0f}s")
    ixb, lb = oos(D, base, base)
    d_te = D.loc[ixb, "date"].to_numpy()
    res["test_rows"], res["test_sessions"] = int(len(ixb)), int(len(np.unique(d_te)))
    lb_s = pd.Series(lb, index=ixb)
    log(f"{name}: control walk-forward {len(ixb)} test rows  {time.time() - t0:.0f}s")
    # doses: control fitted once on all rows (in sample), surprise u = y - p0; lambda sets the in-sample add
    y = D.y.to_numpy()
    p0 = C1.fit_pred(D[base].to_numpy(), y, D[base].to_numpy(), 1.0, 2, len(base))[:, 1]
    u = (y - p0) / (y - p0).std()
    llb_in = C1.ll_rows(np.c_[1 - p0, p0], y).sum()
    eps0 = ar(len(D), rng)

    def lift_in(lam):
        Dz = D[base].copy()
        Dz["pz"] = unif(eps0 + lam * u)
        P = C1.fit_pred(Dz.to_numpy(), y, Dz.to_numpy(), 1.0, 2, len(base))
        return (1 - C1.ll_rows(P, y).sum() / llb_in) * 100
    lams = {}
    for dose in DOSES:
        lo_l, hi_l = 0.0, 1.0
        while lift_in(hi_l) < dose:
            hi_l *= 2
        for _ in range(12):
            mid = (lo_l + hi_l) / 2
            lo_l, hi_l = (mid, hi_l) if lift_in(mid) < dose else (lo_l, mid)
        lams[dose] = (lo_l + hi_l) / 2
    res["doses"] = {str(k): {"lambda": round(v, 4), "in_sample_add_pct": round(float(lift_in(v)), 3)} for k, v in lams.items()}
    log(f"{name}: doses {res['doses']}  {time.time() - t0:.0f}s")
    cols = [c for i in range(WIDTH) for c in (f"x{i}", f"x{i}*s")]
    draws = []
    for k in range(N):
        for i in range(WIDTH):
            D[f"x{i}"] = unif(ar(len(D), rng))
            D[f"x{i}*s"] = (D[f"x{i}"] - 0.5) * D["side_f"]
        row = {}
        ix, lf = oos(D, base, base + cols)
        row["placebo"] = score(D.loc[ix, "date"].to_numpy(), lf, lb_s.loc[ix].to_numpy(), rng)
        eps = ar(len(D), rng)
        keep0 = D["x0"].to_numpy().copy()
        for dose, lam in lams.items():
            D["x0"] = unif(eps + lam * u)
            D["x0*s"] = (D["x0"] - 0.5) * D["side_f"]
            ix, lf = oos(D, base, base + cols)
            row[str(dose)] = score(D.loc[ix, "date"].to_numpy(), lf, lb_s.loc[ix].to_numpy(), rng)
        D["x0"] = keep0
        draws.append(row)
        if k < 3 or (k + 1) % 10 == 0:
            log(f"{name} draw {k + 1}/{N}: placebo {row['placebo']['add']} pass {row['placebo']['pass']}; "
                + "; ".join(f"+{d}: {row[str(d)]['add']} {row[str(d)]['pass']}" for d in DOSES) + f"  {time.time() - t0:.0f}s")
    arms = ["placebo"] + [str(d) for d in DOSES]
    res["summary"] = {a: {"pass_rate": round(float(np.mean([r[a]["pass"] for r in draws])), 3),
                          "mean_add": round(float(np.mean([r[a]["add"] for r in draws])), 4),
                          "sd_add": round(float(np.std([r[a]["add"] for r in draws])), 4),
                          "mean_ci_width": round(float(np.mean([r[a]["ci"][1] - r[a]["ci"][0] for r in draws])), 4)} for a in arms}
    res["draw_results"] = draws
    (OUT / f"power_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    log(f"{name}: done {res['summary']}  {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 100)
