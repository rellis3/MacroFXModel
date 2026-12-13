"""O1 stage 1: realised vs implied, daily (book section 46 brief; owner go 2026-12-13 "do them all"). Exploratory, proxy data.

At each session's 22:00 London reading: implied daily variance = (IV/100)^2 / 252 with IV = VXN (NQ), GVZ (GOLD), CME/QuikStrike
iv30 (EURUSD), all 30-day tenor (the tenor mismatch at h = 1, 5, 10 sessions is stated, not fixed). Realised daily variance =
sum of 1-minute squared log returns over the London 00:00-22:00 grid (a1_grid; the 22:00-24:00 gap is left out, so the level of
the premium is biased, the conditional movement is not).
Target  log(RV_h / IV_h), RV_h = realised variance over the next h sessions, IV_h = implied daily variance x h; h = 1, 5, 10.
Base    log implied variance + HAR on log realised variance (last session, mean of 5, mean of 22), walk-forward OLS on C1 blocks
        (3-year fits, 6-month test blocks from 2020-10; calibration rows only where the target window ended before the block).
Signal  each family alone on the base, then together: strong (recent realised vol 30 min / 2 h / day vs the clock at 22:00,
        30m-vs-2h, US major release today / in the next h sessions), gaps (the four short-vs-long percentiles at the last mark),
        regime (level percentiles 1 d and 4 w; a stand-in for C.OG's ATR regime, stated).
Scores  SSE lift of base + family over base; top decile of the family's own out-of-sample contribution (pred_full - pred_base):
        mean target there minus the unconditional mean. Month-block bootstrap (targets overlap), halves at 2023-10-01.
        Rows with a US major release inside the target window are shown separately (options are known to price them).
Pass    per market (section 46): top-decile mean above the unconditional with the range clear of 0 in both halves, and the SSE
        lift range clear of 0. VALIDATED on 2 of 2 (NQ, GOLD); 1 of 2 UNDERPOWERED; 0 of 2 NULL. EURUSD reported alongside.

    VTS_INPUT_ROOT=<frozen copy> python scripts/vol-term-structure/o1_realised_vs_implied.py NQ GOLD EURUSD
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import strong_ctrl as SC
from common import DATA_END, NMIN, ROOT, TABLES

PER = NMIN // 5
IV = {"NQ": ("analysis/surfaces/cboe/VXN.csv", "DATE", "CLOSE", 1.0), "GOLD": ("analysis/surfaces/cboe/GVZ.csv", "DATE", "GVZ", 1.0),
      "EURUSD": ("analysis/output/vol-term-structure-surface/feeds/iv30_eur_usd_bridged.parquet", "date", "iv30", 100.0)}
HS = (1, 5, 10)
RNG = np.random.default_rng(20261213)
HALF = pd.Timestamp("2023-10-01")
NB = 1000


def load_iv(name):
    path, dcol, col, mult = IV[name]
    d = pd.read_parquet(ROOT / path) if path.endswith(".parquet") else pd.read_csv(ROOT / path)
    d["date"] = pd.to_datetime(d[dcol])
    s = pd.to_numeric(d.set_index("date")[col], errors="coerce").astype(float) * mult
    return s[~s.index.duplicated()].sort_index().dropna()


def mb(dates):
    """month-block ids"""
    return (dates.year * 12 + dates.month).to_numpy()


def boot_mean_diff(blocks, a, v):
    """mean(v | a) - mean(v), block bootstrap -> (point, [lo, hi])"""
    ub, inv = np.unique(blocks, return_inverse=True)
    sa, na = np.bincount(inv, v * a, len(ub)), np.bincount(inv, a.astype(float), len(ub))
    sv, nv = np.bincount(inv, v, len(ub)), np.bincount(inv, np.ones(len(v)), len(ub))
    pt = sa.sum() / max(na.sum(), 1) - sv.sum() / nv.sum()
    bs = RNG.integers(0, len(ub), (NB, len(ub)))
    r = sa[bs].sum(1) / np.maximum(na[bs].sum(1), 1) - sv[bs].sum(1) / nv[bs].sum(1)
    return round(float(pt), 4), [round(float(np.percentile(r, 2.5)), 4), round(float(np.percentile(r, 97.5)), 4)]


def boot_sse(blocks, eb, ef):
    ub, inv = np.unique(blocks, return_inverse=True)
    sb, sf = np.bincount(inv, eb, len(ub)), np.bincount(inv, ef, len(ub))
    bs = RNG.integers(0, len(ub), (NB, len(ub)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    return round(float((1 - ef.sum() / eb.sum()) * 100), 3), [round(float(np.percentile(r, 2.5)), 3), round(float(np.percentile(r, 97.5)), 3)]


def walk(D, ycol, base, full, h):
    ix, pb, pf = [], [], []
    for c0, t0, t1 in C1.blocks():
        cal = D[(D.date >= c0) & (D.end < t0)]
        te = D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 250:
            continue
        y = cal[ycol].to_numpy()
        preds = []
        for cols in (base, full):
            Xc = np.column_stack([np.ones(len(cal)), cal[cols].to_numpy()])
            beta = np.linalg.lstsq(Xc, y, rcond=None)[0]
            preds.append(np.column_stack([np.ones(len(te)), te[cols].to_numpy()]) @ beta)
        ix.append(te.index.to_numpy())
        pb.append(preds[0])
        pf.append(preds[1])
    return np.concatenate(ix), np.concatenate(pb), np.concatenate(pf)


def run(name):
    t0 = time.time()
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    dates = pd.DatetimeIndex(pd.to_datetime([str(x) for x in z["dates"]]))
    S = len(dates)
    valid = z["valid"] & np.asarray(dates <= DATA_END)
    g = np.load(C1.DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    gi = np.array([pos[str(d.date())] for d in dates])
    r = np.nan_to_num(g["r"][gi])
    present = g["present"][gi]
    fc = C1.forecast(name, dates)
    sig = fc["pit_sig_daily"].to_numpy() / 100
    X = dict(dates=dates, r=r, valid=valid, present=present)
    ST = SC.Strong(name, X, sig, tod_from=120, tod_to=1200, rel="major")
    SD = ST.at(np.arange(S), np.full(S, NMIN))
    known = np.asarray(dates <= ST.rel_end)
    rel_today = np.array([float(len(x) > 0) for x in ST.rel])
    rv = (r ** 2).sum(1)
    rv = np.where(valid & (present.mean(1) >= 0.5) & (rv > 0), rv, np.nan)
    lrv = np.log(rv)
    lrv_s = pd.Series(lrv)
    har5, har22 = lrv_s.rolling(5, min_periods=4).mean().to_numpy(), lrv_s.rolling(22, min_periods=18).mean().to_numpy()
    iv = load_iv(name).reindex(dates).to_numpy()
    tenor = os.environ.get("O1_TENOR", "")
    if tenor == "vix9d" and name == "NQ":           # tenor-shape check (section 46): VXN scaled by VIX9D / VIX, a 9-day-tenor proxy
        v9 = pd.read_csv(ROOT / "analysis/surfaces/cboe/VIX9D.csv"); v9["date"] = pd.to_datetime(v9["DATE"])
        vx = pd.read_csv(ROOT / "analysis/surfaces/cboe/VIX.csv"); vx["date"] = pd.to_datetime(vx["DATE"])
        ratio = (pd.to_numeric(v9.set_index("date")["CLOSE"], errors="coerce") / pd.to_numeric(vx.set_index("date")["CLOSE"], errors="coerce"))
        iv = iv * ratio[~ratio.index.duplicated()].reindex(dates).to_numpy()
    ivvar = (iv / 100) ** 2 / 252
    last = PER - 1
    gaps = {p: z[f"pS_{p}"].astype(np.float64).reshape(S, PER)[:, last] for p in ("5m-2h", "30m-1d", "2h-1w", "1d-4w")}
    lev = {h: z[f"L_{h}"].astype(np.float64).reshape(S, PER)[:, last] for h in ("1d", "4w")}
    res = {"instrument": name, "iv_source": IV[name][0] + (" x VIX9D/VIX (9-day tenor proxy)" if tenor == "vix9d" else ""), "sessions_with_iv": int(np.isfinite(ivvar).sum()), "horizons": {}}
    crv = np.cumsum(np.concatenate([[0.0], np.nan_to_num(rv)]))
    cnt = np.cumsum(np.concatenate([[0], np.isfinite(rv).astype(int)]))
    crel = np.cumsum(np.concatenate([[0.0], rel_today]))
    for h in HS:
        s = np.arange(S - h)
        rvh = crv[s + h + 1] - crv[s + 1]
        full_h = (cnt[s + h + 1] - cnt[s + 1]) == h
        y = np.log(rvh / (ivvar[s] * h))
        rel_next = (crel[s + h + 1] - crel[s + 1]) > 0
        D = pd.DataFrame({"date": dates[s], "end": dates[s + h], "y": y, "liv": np.log(ivvar[s]), "har1": lrv[s], "har5": har5[s], "har22": har22[s],
                          "rv30": SD["rv30"].to_numpy()[s], "rv120": SD["rv120"].to_numpy()[s], "rvday": SD["rvday"].to_numpy()[s],
                          "rv30_120": SD["rv30_120"].to_numpy()[s], "rel_today": np.where(known[s], rel_today[s], np.nan),
                          "rel_next": np.where(known[s], rel_next.astype(float), np.nan),
                          **{f"G|{p}": v[s] for p, v in gaps.items()}, **{f"L|{k}": v[s] for k, v in lev.items()}})
        D = D[full_h & valid[s]].replace([np.inf, -np.inf], np.nan).dropna().reset_index(drop=True)
        base = ["liv", "har1", "har5", "har22"]
        fams = {"strong": ["rv30", "rv120", "rvday", "rv30_120", "rel_today", "rel_next"], "gaps": [f"G|{p}" for p in gaps],
                "regime": ["L|1d", "L|4w"]}
        fams["all"] = [c for v in fams.values() for c in v]
        T = D[D.date >= C1.FIRST_TEST]
        out = {"rows_test_period": int(len(T)), "from": str(T.date.min().date()), "to": str(T.date.max().date()),
               "unconditional_mean_log_rv_over_iv": round(float(T.y.mean()), 4),
               "share_rows_with_us_major_in_window": round(float(T.rel_next.mean() * 100), 1), "models": {}}
        # context: how much the base itself knows (IV alone vs IV + HAR), scored the same way
        ix, pb, pf = walk(D, "y", ["liv"], base, h)
        d = D.loc[ix]
        out["context_iv_plus_har_over_iv_alone_sse_lift"] = boot_sse(mb(d.date.dt), (d.y.to_numpy() - pb) ** 2, (d.y.to_numpy() - pf) ** 2)
        for fam, cols in fams.items():
            ix, pb, pf = walk(D, "y", base, base + cols, h)
            d = D.loc[ix]
            yv = d.y.to_numpy()
            blocks = mb(d.date.dt)
            lift, lci = boot_sse(blocks, (yv - pb) ** 2, (yv - pf) ** 2)
            contrib = pf - pb
            top = contrib >= np.quantile(contrib, 0.9)
            pt, ci = boot_mean_diff(blocks, top, yv)
            hmask = d.date.to_numpy() < np.datetime64(HALF)
            halves = [round(float(yv[top & m].mean() - yv[m].mean()), 4) if (top & m).sum() >= 20 else None for m in (hmask, ~hmask)]
            norel = d.rel_next.to_numpy() == 0
            pt_nr, ci_nr = boot_mean_diff(blocks[norel], top[norel], yv[norel]) if norel.sum() > 100 else (None, None)
            o = {"n": int(len(d)), "sse_lift_pct": lift, "sse_ci": lci,
                 "top_decile_minus_unconditional": pt, "ci": ci, "halves": halves, "n_top": int(top.sum()),
                 "no_release_in_window": {"n": int(norel.sum()), "top_decile_minus_unconditional": pt_nr, "ci": ci_nr}}
            o["pass"] = bool(ci[0] > 0 and None not in halves and min(halves) > 0 and lci[0] > 0)
            out["models"][fam] = o
            C1.log(f"  {name} O1 h={h} {fam}: sse {lift} {lci} | top decile {pt} {ci} halves {halves} | no-release {pt_nr} {ci_nr} | pass={o['pass']}  {time.time() - t0:.0f}s")
        res["horizons"][f"{h}d"] = out
    (TABLES / f"o1_realised_vs_implied_{name}{'_vix9d' if tenor == 'vix9d' else ''}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


if __name__ == "__main__":
    names = sys.argv[1:] or ["NQ", "GOLD", "EURUSD"]
    C1.LOG = open(C1.DATA / f"o1_realised_vs_implied_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
