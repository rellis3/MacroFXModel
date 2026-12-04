"""C3: calibration sweep, full grid, nothing filtered. Brief: book section 14, "Brief C3" (owner go 2026-12-01).
Market finding, exploratory. The code keeps every row; picks are made afterwards by an independent review that sees
ONLY the review blocks (test blocks starting before 2025-04-01). The last three blocks (2025-04 -> 2026-08-20) are
written to a separate SEALED file, opened once for the recorded picks only. Lockbox untouched.

Sweep A (state + outcome), speed fixed as in C2 (span 5, lags 0.5/1/2):
  event sets: line hl50 / hl75 / oc50 / oc75 (first touch, 07:00-20:00) and gap jumps for 4 pairs x thresholds
              0.7 / 0.8 / 0.9 (first crossing from below, 07:00-20:00)
  outcomes:   which way (breakout / reversion / neither) and vol expansion, each over 1 / 2 / 4 hours
  layers:     base -> +dist -> +speed -> +price (as C2)
Sweep B (vol measurement): smoothing span 3 / 5 / 10 x derivative lag 0.25 / 0.5 / 1 / 2 / 4 (each x the timeframe)
  on four cells: hl50 vol expansion 2h, hl75 vol expansion 2h, gap 30m-1d@0.8 which way 4h, hl50 which way 4h
  layers:     base -> +dist -> +speed(variant) -> +accel(variant) -> +price

  python scripts/vol-term-structure/c3_sweep.py [INSTR ...]
"""
import os
from pathlib import Path
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time

import numpy as np
import pandas as pd

import a3_state_vars as A3
import c1_calibration as C1
from common import NMIN, TABLES, save_json

SMOKE = C1.SMOKE
# Owner 2026-12-02: this is analysis, nothing held back. All blocks to the end of the data are scored; the old
# 2025-04-01 split is kept only via VTS_SEAL=2025-04-01 for reproducing the earlier review-only tables.
SEAL = pd.Timestamp(os.environ.get("VTS_SEAL", "2099-01-01"))   # nothing sealed
WINS = (60, 120, 240)
PAIRS = ["5m-2h", "30m-1d", "2h-1w", "1d-4w"]
THRS = (0.7, 0.8, 0.9)
# Line set (book section 26, Q1; section 28 Q3): VTS_LINES=qlike swaps the Forecast lines for the QLIKE per-line lines
# rebuilt every day from the days before it (qlike_daily/cfd/<I>.csv; until 2026-12-04 the yearly copy qlike_lines/);
# Close+ / Close- are then separate lines (cup / cdn). Default: Forecast, unchanged.
QLIKE = os.environ.get("VTS_LINES", "") == "qlike"
_CU, _CD = ("cup", "cdn") if QLIKE else ("oc", "oc")
LINESETS = {"hl50": ("oh", "ol", "p50", "p75", None), "hl75": ("oh", "ol", "p75", "p90", "p50"),
            "oc50": (_CU, _CD, "p50", "p75", None), "oc75": (_CU, _CD, "p75", "p90", "p50")}
LKEYS = sorted({k for v in LINESETS.values() for k in v[:2]})
SPANS = (3, 5, 10)
BLAGS = (0.25, 0.5, 1.0, 2.0, 4.0)
SHORT = {"5m-2h": 5, "30m-1d": 30, "2h-1w": 120, "1d-4w": NMIN}
PRICE = ["mv_open", "mv60", "mv120", "mv_open_or", "mv60_or", "mv120_or"]
RNG = np.random.default_rng(20261202)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def forecast(name, dates):
    cols = ["date", "open", "pit_sig_daily", "pit_hl_p50"] + [f"pit_{s}_{p}" for s in LKEYS for p in ("p50", "p75", "p90")]
    fh_ = pd.read_csv(C1.IN_ROOT / "analysis" / "output" / "forecast_history" / f"{name}.csv", usecols=lambda c: c in cols)
    fh_["date"] = pd.to_datetime(fh_["date"])
    fh_ = fh_.set_index("date")
    if QLIKE:                                        # daily QLIKE lines; sigma (speed scale) stays the Forecast's
        q = pd.read_csv(Path(__file__).resolve().parents[2] / "analysis" / "output" / "vol-term-structure-surface" / "qlike_daily" / "cfd" / f"{name}.csv")
        q["date"] = pd.to_datetime(q["date"])
        q = q.set_index("date")
        out = q[[c for c in cols if c not in ("date", "pit_sig_daily")]].copy()
        out["pit_sig_daily"] = fh_["pit_sig_daily"].reindex(out.index)
        return out.reindex(dates)
    return fh_.reindex(dates)


def fh(a):
    return np.argmax(a) if a.any() else 10 ** 6


def label(H, Lw, side, out, inn, W, start):
    """breakout(0)/reversion(1)/neither(2) within W minutes from `start` (index into H/Lw arrays of the session)."""
    h, l = H[start:start + W], Lw[start:start + W]
    if side > 0:
        ib, ir = fh(h >= out), fh(l <= inn)
    else:
        ib, ir = fh(l <= out), fh(h >= inn)
    return 2 if ib == ir else (0 if ib < ir else 1)


def build(X, fc):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    L = {(s, p): fc[f"pit_{s}_{p}"].to_numpy() / 100 for s in LKEYS for p in ("p50", "p75", "p90")}
    hl50 = fc["pit_hl_p50"].to_numpy() / 100
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    SH = {}
    for W in WINS:
        nx = np.stack([cps[:, m + W] - cps[:, m] for m in range(0, NMIN - W + 1, 5)], 1)
        SH[W] = pd.DataFrame(np.where(ok_s[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
            .rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    G = {p: X["F"][f"G|{p}"].reshape(S, -1) for p in PAIRS}
    rows = []

    def exp(s, m, W):
        j = m // 5
        if m + W > NMIN or j >= SH[W].shape[1]:
            return -1
        imp = sig[s] ** 2 * SH[W][s, j]
        return int((cps[s, m + W] - cps[s, m]) >= 1.5 * imp) if np.isfinite(imp) and imp > 0 else -1

    def common(s, m, o):
        p0 = clf[s, m - 1]
        mv = lambda k: np.log(p0 / clf[s, m - 1 - k]) / (sig[s] * np.sqrt(k / NMIN)) if np.isfinite(clf[s, m - 1 - k]) else np.nan
        return (np.log(sig[s]), ((hmax[s, m - 1] - lmin[s, m - 1]) / o) / hl50[s], np.log(p0 / o) / sig[s], mv(60), mv(120))

    for s in range(S):
        if not (X["valid"][s] and np.isfinite(op[s]) and np.isfinite(sig[s]) and np.isfinite(L[("oh", "p50")][s])
                and np.isfinite(L[(_CD, "p90")][s])):
            continue
        o = op[s]
        Hs = np.where(np.isfinite(hi[s]), hi[s], -np.inf)
        Ls = np.where(np.isfinite(lo[s]), lo[s], np.inf)
        for nm, (uk, dk, lvl, nxt, back) in LINESETS.items():
            for side, key in ((1, uk), (-1, dk)):
                line = o * (1 + side * L[(key, lvl)][s])
                out = o * (1 + side * L[(key, nxt)][s])
                inn = o if back is None else o * (1 + side * L[(key, back)][s])
                hit = (Hs >= line) if side > 0 else (Ls <= line)
                if not hit.any():
                    continue
                m = int(np.argmax(hit))
                if m < 420 or m > 1200:
                    continue
                ys = [label(Hs, Ls, side, out, inn, W, m + 1) for W in WINS]
                rows.append((nm, s, m, C1.b_of(m), side, *ys, *[exp(s, m, W) for W in WINS], *common(s, m, o)))
        for p in PAIRS:
            g = G[p][s]
            for thr in THRS:
                for b in range(1, len(g)):
                    m = 5 * b + 5
                    if m < 420:
                        continue
                    if m > 1200:
                        break
                    if np.isfinite(g[b]) and np.isfinite(g[b - 1]) and g[b] >= thr > g[b - 1]:
                        p0, p30 = clf[s, m - 1], clf[s, m - 31]
                        if not (np.isfinite(p0) and np.isfinite(p30)) or p0 == p30:
                            break
                        side = 1 if p0 > p30 else -1
                        Bd = 0.5 * (L[("oh", "p50")][s] if side > 0 else L[("ol", "p50")][s]) * o
                        ys = [label(Hs, Ls, side, p0 + side * Bd, p0 - side * Bd, W, m) for W in WINS]
                        rows.append((f"gap{p}@{thr}", s, m, b, side, *ys, *[exp(s, m, W) for W in WINS], *common(s, m, o)))
                        break
    D = pd.DataFrame(rows, columns=["set", "s", "m", "b", "side"] + [f"y{W}" for W in WINS] + [f"e{W}" for W in WINS]
                     + ["lsig", "rng", "mv_open", "mv60", "mv120"])
    for c in ("mv_open", "mv60", "mv120"):
        D[c + "_or"] = D[c] * D["side"]
    return D


def attach(X, D, F):
    idx = D["s"].to_numpy() * C1.PER + D["b"].to_numpy()
    for k, v in F.items():
        D[k] = v[idx]
    return D


def side_terms(D, cols):
    for c in cols:
        D[c + "*s"] = (D[c] - 0.5) * D["side_f"]
    return cols + [c + "*s" for c in cols]


def walk(D, ycol, K, layers):
    """layers: ordered list of (name, columns); first is base. Returns per-block info + pooled review / sealed."""
    allc = [c for _, cs in layers for c in cs]
    D = D[D[ycol] >= 0].dropna(subset=allc)
    nb = len(layers[0][1])
    names = [n for n, _ in layers]
    blocks, rows = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) < 30 or len(cal) < 200 or cal[ycol].nunique() < K:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        if va[ycol].nunique() < K or tr[ycol].nunique() < K:
            continue
        pr = {"date": te["date"].to_numpy(), "sealed": t0 >= SEAL}
        cols = []
        for nm, cs in layers:
            cols = cols + cs
            best = 0.1 if SMOKE else min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(
                tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), C, K, nb), va[ycol].to_numpy()).mean())
            pr[nm] = C1.ll_rows(C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, K, nb), te[ycol].to_numpy())
        blocks.append({"test_from": str(t0.date()), "sealed": bool(t0 >= SEAL), "n": len(te),
                       **{"lift_" + nm: round(float(100 * (1 - pr[nm].mean() / pr[names[0]].mean())), 3) for nm in names[1:]}})
        rows.append(pr)
    return blocks, rows, names


def pooled(rows, names, sealed):
    rr = [r for r in rows if r["sealed"] == sealed]
    if not rr:
        return None
    cat = {k: np.concatenate([r[k] for r in rr]) for k in ["date"] + names}
    u, inv = np.unique(pd.Series(cat["date"]).astype(str).to_numpy(), return_inverse=True)
    sums = {n: np.bincount(inv, cat[n], len(u)) for n in names}
    B = RNG.integers(0, len(u), (1000, len(u)))
    out = {"n": int(len(cat["date"])), "sessions": len(u)}
    for i, n in enumerate(names[1:], 1):
        for tag, ref in (("lift", names[0]), ("adds", names[i - 1])):
            pt = 100 * (1 - sums[n].sum() / sums[ref].sum())
            bs = 100 * (1 - sums[n][B].sum(1) / sums[ref][B].sum(1))
            out[f"{tag}_{n}"] = [round(pt, 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3)]
    return out


def record(rev, sea, meta, D, ycol, K, layers):
    t = time.time()
    blocks, rows, names = walk(D, ycol, K, layers)
    if not rows:
        rev.append({**meta, "skipped": "too few rows"})
        return
    d = D[(D[ycol] >= 0) & (D.date >= C1.FIRST_TEST) & (D.date < SEAL)]
    share = [round(float((d[ycol] == k).mean()), 4) for k in range(K)]
    rb = [b for b in blocks if not b["sealed"]]
    rev.append({**meta, "n_events_review": len(d), "shares_review": share, "pooled": pooled(rows, names, False),
                "blocks_pos": {n: sum(b["lift_" + n] > 0 for b in rb) for n in names[1:]}, "n_blocks": len(rb),
                "blocks": rb})
    sea.append({**meta, "pooled": pooled(rows, names, True), "blocks": [b for b in blocks if b["sealed"]]})
    p = rev[-1]["pooled"]
    log(f"    {meta}  n {p['n'] if p else 0}  " + (" / ".join(f"{n} {p['lift_' + n][0]:+.2f}" for n in names[1:]) if p else "")
        + f"  ({time.time() - t:.0f}s)")


def speed_variant(z, valid, span, lag):
    F = {}
    pct = lambda x: A3.trailing_pct(x.astype(np.float64), valid)
    for h, hm in C1.HZL.items():
        V, Ac, _ = A3.speed_acc(z[f"y_{h}"].astype(np.float64), hm, lag, span)
        F[f"V|{h}"], F[f"A|{h}"] = pct(V), pct(Ac)
    for p in PAIRS:
        V, Ac, _ = A3.speed_acc(z[f"S_{p}"].astype(np.float64), SHORT[p], lag, span)
        F[f"VG|{p}"], F[f"AG|{p}"] = pct(V), pct(Ac)
    return F


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = forecast(name, X["dates"])
    D = build(X, fc)
    D["date"] = X["dates"][D["s"].to_numpy()]
    D["side_f"] = D["side"].astype(float)
    hr = (D["m"] // 60).clip(7, 19)
    for h in sorted(hr.unique())[1:]:
        D[f"hr_{h}"] = (hr == h).astype(float)
    Fd = {k: v for k, v in X["F"].items() if C1.FAM["dist"](k) or C1.FAM["speed"](k)}
    D = attach(X, D, Fd)
    base = ["lsig", "rng", "side_f"] + [c for c in D.columns if c.startswith("hr_")]
    dist = side_terms(D, [k for k in Fd if C1.FAM["dist"](k)])
    spd = side_terms(D, [k for k in Fd if C1.FAM["speed"](k)])
    counts = D.groupby("set").size().to_dict()
    log(f"  {name}: {len(D)} events {counts}  {time.time() - t0:.0f}s")
    rev, sea = [], []
    # ---------------- sweep A
    layersA = [("base", base), ("dist", dist), ("speed", spd), ("price", PRICE)]
    sets = list(LINESETS) + [f"gap{p}@{t}" for p in PAIRS for t in THRS]
    if SMOKE:
        sets = ["hl50", "gap30m-1d@0.8"]
    for st in sets:
        Ds = D[D.set == st]
        for W in (WINS if not SMOKE else (120,)):
            for oc, ycol, K in (("which_way", f"y{W}", 3), ("vol_expansion", f"e{W}", 2)):
                record(rev, sea, {"sweep": "A", "set": st, "outcome": oc, "window_min": W, "span": 5, "lags": "0.5/1/2"},
                       Ds, ycol, K, layersA)
    save_json({"instrument": name, "review": rev}, TABLES / f"c3_sweep_{name}.json")
    # ---------------- sweep B
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    keep = [c for c in D.columns if not c.startswith(("V|", "VG|"))]      # drop C2's speed set (and its *s copies)
    D = D[keep].copy()
    cells = [("hl50", "vol_expansion", "e120", 2), ("hl75", "vol_expansion", "e120", 2),
             ("gap30m-1d@0.8", "which_way", "y240", 3), ("hl50", "which_way", "y240", 3)]
    for span in (SPANS if not SMOKE else (5,)):
        for lag in (BLAGS if not SMOKE else (1.0,)):
            tv = time.time()
            Fv = speed_variant(z, X["valid"], span, lag)
            Dv = attach(X, D.copy(), Fv)
            sv = side_terms(Dv, [k for k in Fv if k.startswith(("V|", "VG|"))])
            av = side_terms(Dv, [k for k in Fv if k.startswith(("A|", "AG|"))])
            log(f"   span {span} lag {lag}: features {time.time() - tv:.0f}s")
            layersB = [("base", base), ("dist", dist), ("speed", sv), ("accel", av), ("price", PRICE)]
            for st, oc, ycol, K in cells:
                record(rev, sea, {"sweep": "B", "set": st, "outcome": oc, "window_min": int(ycol[1:]), "span": span, "lags": str(lag)},
                       Dv[Dv.set == st], ycol, K, layersB)
            del Dv, Fv
        save_json({"instrument": name, "review": rev}, TABLES / f"c3_sweep_{name}.json")
    save_json({"instrument": name, "review_until": str(SEAL.date()), "label": "C3 sweep, REVIEW blocks only (test start < 2025-04-01)",
               "review": rev}, TABLES / f"c3_sweep_{name}.json")
    save_json({"instrument": name, "label": "C3 SEALED blocks (2025-04 -> 2026-08-20): open once, for the recorded picks only",
               "sealed": sea}, TABLES / f"c3_SEALED_{name}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"c3_{'smoke_' if SMOKE else ''}{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"C3 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
