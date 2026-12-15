"""BE1: the base vol engine (owner go 2026-12-10, brief in chat 2026-12-09 "get the base analysis sorted"; book section 39).

One slim "how big is the next move" model per market, built from what survived section 38: forecast size + range so far +
recent realised vol + clock + scheduled releases, with C.OG's short-vs-long gap as the one candidate add-on.

Two row sets (same features, same rules):
  touch  every line touch (U1 rows; big move = next 60 min from the minute AFTER the touch >= 1.5 x the clock-implied
         variance), lines = qlike (ours) or cog (his replica);
  cp     30-min checkpoints 07:00-20:00 (C1 rows; vol expansion = next 2 h >= 1.5 x the clock-implied variance).
Releases: US majors only (fomc, nfp, us_cpi, us_major), old calendar to 2026-07-02 + Nasdaq continuation after (strong_ctrl
rel="major"), so rows run to the data end (2026-12-01).

Stages:
  ablate   (1) calendar check on rows <= 2026-07-02: strong control with the full calendar (major + moderate, all currencies)
               vs US majors only: how much the release cut costs;
           (2) each piece of the strong control dropped in turn (rv30, rv120, rvday, rv30_120, releases, 15-min clock -> hour):
               lift of the full control over the control without it.
  final    slim control (pieces kept by the cross-market rule, passed with --keep) + gap on top: does the gap still add?
           calibration of the final model out of sample (deciles: forecast vs happened, error), lift over the old control
           by half and on the months after the July join; then the frozen fit on every row (engine/<mode>_<lines>_<I>.json).
Walk-forward as C1/U2 (3-year calibration, 6-month blocks from 2020-10, C on the last 6 calibration months), day bootstrap.

    python scripts/vol-term-structure/be1_base_engine.py ablate touch qlike GOLD
    python scripts/vol-term-structure/be1_base_engine.py final touch qlike GOLD --keep rv30,rv120,rvday,rel,clock
"""
import os
import sys

STAGE, MODE, LSET = sys.argv[1], sys.argv[2], sys.argv[3]
os.environ["VTS_U1_LINES"] = LSET if MODE == "touch" else "qlike"
os.environ["VTS_U1_EOFF"] = "1"
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import c3_sweep as C3
import c4_replay as C4
import strong_ctrl as SC
import u1_levels as U1
from common import CAL_END, HOURS, ROOT, TABLES

ENGINE = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine"
HALF = np.datetime64("2023-10-01")
JOIN = np.datetime64(CAL_END + pd.Timedelta(days=1))
RNG = np.random.default_rng(20261210)
PIECES = {"rv30": ["rv30"], "rv120": ["rv120"], "rvday": ["rvday"], "rv30_120": ["rv30_120"], "rel": ["rel_b30", "rel_a60"]}


def rows(name):
    """the row table with the old control, the strong pieces (two calendars), hour and 15-min clock, gaps; target column y."""
    X = C1.features(name)
    gaps = [k for k in X["F"] if k.startswith("G|")]
    if MODE == "touch":
        fc = U1.lines(name, X["dates"])
        Fd = {k: X["F"][k] for k in gaps}
        T = C4.prep(U1.build(X, fc), X, Fd)
        T["is_open"], T["is_proj"] = (T.fam == "open").astype(float), (T.fam == "proj").astype(float)
        T["is75"], T["is90"] = (T.q == "p75").astype(float), (T.q == "p90").astype(float)
        T["y"] = T["e60"]
        core = ["lsig", "rng", "side_f", "is_open", "is_proj", "is75", "is90"]
        hours = list(HOURS)
        tod = (U1.T0, U1.T1)
        sig = fc["pit_sig_daily"].to_numpy() / 100
    else:
        fc = C1.forecast(name, X["dates"])
        T, _ = C1.build_rows(name, X, fc)
        T = C1.attach(X, T)
        hr = (T["m"] // 60).clip(1, 19)
        hours = []
        for h in sorted(hr.unique())[1:]:
            T[f"hr_{h}"] = (hr == h).astype(float)
            hours.append(f"hr_{h}")
        T["y"] = T["o2"]
        core = ["lsig", "rng", "dist_line", "side_f"]
        tod = (420, 1200)
        sig = fc["pit_sig_daily"].to_numpy() / 100
    T["side_f"] = T["side"].astype(float)
    gapc = C3.side_terms(T, list(gaps))
    out = {}
    for rel in ("major", "full"):
        ST = SC.Strong(name, X, sig, tod_from=tod[0], tod_to=tod[1], rel=rel)
        S2 = ST.at(T["s"].to_numpy(), T["m"].to_numpy())
        sfx = "" if rel == "major" else "_full"
        for c in ST.cols:
            if c.startswith("q15_"):
                if rel == "major":
                    T[c] = S2[c].to_numpy()
            else:
                T[c + sfx] = S2[c].to_numpy()
        clock = [c for c in ST.cols if c.startswith("q15_")]
    T = T.replace([np.inf, -np.inf], np.nan)
    T = T[T["y"] >= 0].copy()
    T["y"] = T["y"].astype(int)
    return T, dict(core=core, hours=hours, clock=clock, gaps=gapc)


def strong_cols(C, keep, full_rel=False):
    cols = list(C["core"])
    for p in ("rv30", "rv120", "rvday", "rv30_120", "rel"):
        if p in keep:
            cols += [c + ("_full" if (full_rel and p == "rel") else "") for c in PIECES[p]]
    cols += C["clock"] if "clock" in keep else C["hours"]
    return cols


def oos(D, base, full, keepP=False):
    nb = len(base)
    ix, lf, lb, pf = [], [], [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 200 or cal.y.nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        y = te.y.to_numpy()
        res = {}
        for tag, cols in (("full", full), ("base", base)):
            best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.y.to_numpy(), va[cols].to_numpy(), C, 2, nb),
                                                       va.y.to_numpy()).mean())
            P = C1.fit_pred(cal[cols].to_numpy(), cal.y.to_numpy(), te[cols].to_numpy(), best, 2, nb)
            res[tag] = (C1.ll_rows(P, y), P[:, 1])
        ix.append(te.index.to_numpy())
        lf.append(res["full"][0])
        lb.append(res["base"][0])
        pf.append(res["full"][1])
    return np.concatenate(ix), np.concatenate(lf), np.concatenate(lb), np.concatenate(pf)


def score(D, ix, lf, lb, sel=None):
    dd = D.loc[ix, "date"].to_numpy()
    m = np.ones(len(ix), bool) if sel is None else sel(dd)
    if m.sum() < 50:
        return None
    dd, lf, lb = dd[m], lf[m], lb[m]
    ud, inv = np.unique(dd, return_inverse=True)
    sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
    bs = RNG.integers(0, len(ud), (1000, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    h = dd < HALF
    halves = [round(float((1 - lf[k].sum() / lb[k].sum()) * 100), 2) if k.sum() > 50 else None for k in (h, ~h)]
    o = {"n": int(m.sum()), "lift_pct": round(float((1 - lf.sum() / lb.sum()) * 100), 2),
         "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)], "halves": halves}
    o["pass"] = bool(o["ci"][0] > 0 and all(x is not None and x > 0 for x in halves))
    return o


def tag(name):
    return f"{MODE}_{LSET}_{name}" if MODE == "touch" else f"cp_{name}"


def ablate(name):
    t0 = time.time()
    T, C = rows(name)
    allk = ["rv30", "rv120", "rvday", "rv30_120", "rel", "clock"]
    need = sorted(set(strong_cols(C, allk) + strong_cols(C, allk, True) + C["hours"]))
    res = {"instrument": name, "mode": MODE, "lines": LSET, "pieces": {}}
    # (1) calendar cost, rows before the join (the full calendar exists there)
    Dold = T[T.date < JOIN].dropna(subset=need)
    ix, lf, lb, _ = oos(Dold, strong_cols(C, allk), strong_cols(C, allk, True))
    res["calendar_full_over_major_to_2026_07_02"] = score(Dold, ix, lf, lb)
    C1.log(f"  {tag(name)} calendar full over US-majors: {res['calendar_full_over_major_to_2026_07_02']}  {time.time() - t0:.0f}s")
    # (2) drop each piece, every row to the data end
    D = T.dropna(subset=sorted(set(strong_cols(C, allk) + C["hours"])))
    res["rows"], res["from"], res["to"], res["share_yes"] = int(len(D)), str(D.date.min().date()), str(D.date.max().date()), round(float(D.y.mean() * 100), 1)
    ix, lf, lb, _ = oos(D, C["core"] + C["hours"], strong_cols(C, allk))
    res["strong_over_old_control"] = score(D, ix, lf, lb)
    for p in allk:
        ix, lf, lb, _ = oos(D, strong_cols(C, [k for k in allk if k != p]), strong_cols(C, allk))
        res["pieces"][p] = score(D, ix, lf, lb)
        C1.log(f"  {tag(name)} drop {p}: {res['pieces'][p]}  {time.time() - t0:.0f}s")
    (TABLES / f"be1_ablate_{tag(name)}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


def calib(y, p):
    q = np.quantile(p, np.linspace(0, 1, 11))
    b = np.clip(np.searchsorted(q[1:-1], p, side="right"), 0, 9)
    rows_ = [[round(float(p[b == k].mean() * 100), 1), round(float(y[b == k].mean() * 100), 1), int((b == k).sum())] for k in range(10)]
    ece = float(sum(abs(r[0] - r[1]) * r[2] for r in rows_) / len(y))
    return {"deciles_forecast_happened_n": rows_, "mean_abs_gap_pp": round(ece, 2)}


def final(name, keep):
    t0 = time.time()
    T, C = rows(name)
    slim = strong_cols(C, keep)
    D = T.dropna(subset=sorted(set(slim + C["gaps"] + C["hours"])))
    res = {"instrument": name, "mode": MODE, "lines": LSET, "keep": keep, "slim_control": slim, "rows": int(len(D)),
           "from": str(D.date.min().date()), "to": str(D.date.max().date()), "share_yes": round(float(D.y.mean() * 100), 1)}
    ix, lf, lb, _ = oos(D, slim, slim + C["gaps"])
    res["gap_over_slim"] = score(D, ix, lf, lb)
    res["gap_over_slim_after_join"] = score(D, ix, lf, lb, lambda d: d >= JOIN)
    C1.log(f"  {tag(name)} gap over slim: {res['gap_over_slim']}  after join {res['gap_over_slim_after_join']}  {time.time() - t0:.0f}s")
    # cross-market rule (brief): the gap goes into the engine of this row set only if it passes on >= 3 of 4 markets.
    # Run 2026-12-10: checkpoints 4 of 4 -> in; line touches 2 of 4 (ours) / 2 of 3 (his) -> out (BE1_GAP=off).
    gap_in = bool(res["gap_over_slim"] and res["gap_over_slim"]["pass"]) and os.environ.get("BE1_GAP") != "off"
    if os.environ.get("BE1_GAP") == "force":     # BE8 / section 48 spec: checkpoints carry the gap on every market (not re-decided)
        gap_in = True
    res["gap_rule"] = "in (forced, section 48 spec)" if os.environ.get("BE1_GAP") == "force" else "in" if gap_in else ("out: cross-market rule (BE1_GAP=off)" if os.environ.get("BE1_GAP") == "off" else "out: fails here")
    fin = slim + (C["gaps"] if gap_in else [])
    old = C["core"] + C["hours"]
    ix, lf, lb, pf = oos(D, old, fin)
    res["final_over_old_control"] = score(D, ix, lf, lb)
    res["final_over_old_after_join"] = score(D, ix, lf, lb, lambda d: d >= JOIN)
    y = D.loc[ix, "y"].to_numpy()
    res["calibration_oos"] = calib(y, pf)
    res["calibration_oos_after_join"] = calib(y[D.loc[ix, "date"].to_numpy() >= JOIN], pf[D.loc[ix, "date"].to_numpy() >= JOIN]) \
        if (D.loc[ix, "date"].to_numpy() >= JOIN).sum() > 200 else None
    res["gap_in_engine"] = gap_in
    # frozen fits on every row (C chosen on the last 6 months): the engine, and the old control as its forward benchmark
    v0 = D.date.max() - pd.DateOffset(months=6)
    tr, va = D[D.date < v0], D[D.date >= v0]

    def freeze(cols, nb):
        best = min(C1.CS, key=lambda Cc: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.y.to_numpy(), va[cols].to_numpy(), Cc, 2, nb), va.y.to_numpy()).mean())
        sc = StandardScaler().fit(D[cols].to_numpy())
        w = np.ones(len(cols))
        w[:nb] = C1.BASE_W
        m = LogisticRegression(C=best, max_iter=2000).fit(sc.transform(D[cols].to_numpy()) * w, D.y.to_numpy())
        return {"columns": cols, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(), "weight": w.tolist(),
                "coef": m.coef_[0].tolist(), "intercept": float(m.intercept_[0]), "C": best}
    ENGINE.mkdir(parents=True, exist_ok=True)
    eng = {"instrument": name, "mode": MODE, "lines": LSET, "frozen_through": res["to"], "keep": keep, "gap_in": gap_in,
           **freeze(fin, len(slim)), "old_control": freeze(old, len(old)),
           "target": "big move next 60 min after a line touch" if MODE == "touch" else "vol expansion next 2 h at a 30-min checkpoint",
           "releases": "US majors (strong_ctrl rel='major')", "built": str(pd.Timestamp.now().date())}
    (ENGINE / f"be1_{tag(name)}.json").write_text(json.dumps(eng, indent=1), encoding="utf-8")
    res["engine_file"] = f"engine/be1_{tag(name)}.json"
    (TABLES / f"be1_final_{tag(name)}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    C1.log(f"  {tag(name)} final over old: {res['final_over_old_control']}  calib gap {res['calibration_oos']['mean_abs_gap_pp']}pp  {time.time() - t0:.0f}s")


if __name__ == "__main__":
    args = sys.argv[4:]
    keep = None
    if "--keep" in args:
        i = args.index("--keep")
        keep = args[i + 1].split(",")
        args = args[:i] + args[i + 2:]
    names = args or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    C1.LOG = open(C1.DATA / f"be1_{STAGE}_{MODE}_{LSET}_{'_'.join(names)}.log", "a", encoding="utf-8")
    U1.C3B.LOG = C1.LOG
    for n in names:
        ablate(n) if STAGE == "ablate" else final(n, keep)
