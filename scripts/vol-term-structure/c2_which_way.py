"""C2: at the moment it matters, which way and how big? Brief: book section 14, "Brief C2" (owner go 2026-12-01).
Market finding. Exploratory calibration (same walk-forward as C1), not a final verdict.

Two kinds of moment, 07:00-20:00 London, state read from data up to the minute BEFORE the moment:
  LINE  first touch of a forecast line in the session: O-H / O-L p50 and p75 (Jordan's per-side lines).
        Outcome from the minute AFTER the touch (the touch minute itself is used by neither side):
          breakout  = next line out reached first (p50 -> p75, p75 -> p90)
          reversion = back to the line inside first (p50 -> the open, p75 -> p50)
          neither   = neither within 4 hours (cut 22:00); a minute hitting both = neither
  GAP   first 5-min mark in the session where the 30m-vs-1d gap percentile jumps to >= 0.8 from below.
        Direction = the last 30 minutes' move. Barriers +-0.5 x that side's forecast median line around the price:
          breakout (further in the 30-min direction) / reversion / neither, 4 hours.
  Both: vol expansion (next 2h raw variance >= 1.5 x forecast-implied slot variance), as in C1.
Layers: base (forecast + time + line/side) -> +dist (vol distribution) -> +speed -> +price (move from open and over the
last 1h / 2h, in forecast-sigma units, raw and oriented by side). Acceleration and the open position dropped (C1).
Splits: line p50 vs p75, 4-week vol regime (L|4w >= 0.5 vs < 0.5), 2025-26.

  python scripts/vol-term-structure/c2_which_way.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time

import numpy as np
import pandas as pd

import c1_calibration as C1
from common import NMIN, TABLES, save_json

SMOKE = C1.SMOKE
HOR = 240
GAP_KEY, GAP_THR = "G|30m-1d", 0.8
LAYERS = ["base", "dist", "speed", "price"]
RNG = np.random.default_rng(20261201)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def forecast(name, dates):
    f = pd.read_csv(C1.IN_ROOT / "analysis" / "output" / "forecast_history" / f"{name}.csv",
                    usecols=["date", "open", "pit_sig_daily"] + [f"pit_{s}_{p}" for s in ("oh", "ol") for p in ("p50", "p75", "p90")]
                    + ["pit_hl_p50"])
    f["date"] = pd.to_datetime(f["date"])
    return f.set_index("date").reindex(dates)


def first_hit(H, Lw, up, dn):
    """index of first minute reaching up (H>=up) and dn (Lw<=dn); 1e6 if never."""
    a = H >= up
    b = Lw <= dn
    return (np.argmax(a) if a.any() else 10 ** 6), (np.argmax(b) if b.any() else 10 ** 6)


def build(name, X, fc):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    L = {(s, p): fc[f"pit_{s}_{p}"].to_numpy() / 100 for s in ("oh", "ol") for p in ("p50", "p75", "p90")}
    hl50 = fc["pit_hl_p50"].to_numpy() / 100
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    # slot share of daily variance for the 2h window starting at minute m, trailing 252 sessions (causal), per 5-min start
    starts = np.arange(0, NMIN - 119, 5)
    nx = np.stack([cps[:, m + 120] - cps[:, m] for m in starts], 1)
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    sh = pd.DataFrame(np.where(ok_s[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
        .rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    G = X["F"][GAP_KEY].reshape(S, -1)
    rows = []

    def o2(s, m):
        j = m // 5
        if m + 120 > NMIN or j >= sh.shape[1]:
            return -1
        imp = sig[s] ** 2 * sh[s, j]
        return int((cps[s, m + 120] - cps[s, m]) >= 1.5 * imp) if np.isfinite(imp) and imp > 0 else -1

    def common(s, m, o):
        p0 = clf[s, m - 1]
        mv = lambda k: np.log(p0 / clf[s, m - 1 - k]) / (sig[s] * np.sqrt(k / NMIN)) if np.isfinite(clf[s, m - 1 - k]) else np.nan
        return (np.log(sig[s]), ((hmax[s, m - 1] - lmin[s, m - 1]) / o) / hl50[s],
                np.log(p0 / o) / sig[s], mv(60), mv(120))

    for s in range(S):
        if not (X["valid"][s] and np.isfinite(op[s]) and np.isfinite(sig[s]) and np.isfinite(L[("oh", "p50")][s])):
            continue
        o = op[s]
        # ---- LINE events
        for side, key in ((1, "oh"), (-1, "ol")):
            for lvl, nxt, back in (("p50", "p75", None), ("p75", "p90", "p50")):
                line = o * (1 + side * L[(key, lvl)][s])
                out = o * (1 + side * L[(key, nxt)][s])
                inn = o if back is None else o * (1 + side * L[(key, back)][s])
                hit = (hi[s] >= line) if side > 0 else (lo[s] <= line)
                hit &= np.isfinite(hi[s])
                if not hit.any():
                    continue
                m = int(np.argmax(hit))
                if m < 420 or m > 1200 or C1.b_of(m) < 0:
                    continue
                if (hmax[s, m - 1] >= line) if side > 0 else (lmin[s, m - 1] <= line):
                    continue                                   # already beyond (gap through) -> not a first touch
                end = min(m + 1 + HOR, NMIN)
                H, Lw = hi[s, m + 1:end], lo[s, m + 1:end]
                if side > 0:
                    ib, ir = first_hit(H, Lw, out, inn)
                else:
                    ir, ib = first_hit(H, Lw, inn, out)
                y = 2 if ib == ir else (0 if ib < ir else 1)
                rows.append(("line", s, m, C1.b_of(m), side, int(lvl == "p75"), y, o2(s, m), *common(s, m, o)))
        # ---- GAP event: first jump of the 30m-1d gap percentile to >= 0.8, 07:00-20:00
        g = G[s]
        for b in range(1, len(g)):
            m = 5 * b + 5
            if m < 420:
                continue
            if m > 1200:
                break
            if np.isfinite(g[b]) and np.isfinite(g[b - 1]) and g[b] >= GAP_THR > g[b - 1]:
                p0, p30 = clf[s, m - 1], clf[s, m - 31]
                if not (np.isfinite(p0) and np.isfinite(p30)) or p0 == p30:
                    break
                side = 1 if p0 > p30 else -1
                Bd = 0.5 * (L[("oh", "p50")][s] if side > 0 else L[("ol", "p50")][s]) * o
                end = min(m + HOR, NMIN)
                H, Lw = hi[s, m:end], lo[s, m:end]
                if side > 0:
                    ib, ir = first_hit(H, Lw, p0 + Bd, p0 - Bd)
                else:
                    ir, ib = first_hit(H, Lw, p0 + Bd, p0 - Bd)
                y = 2 if ib == ir else (0 if ib < ir else 1)
                rows.append(("gap", s, m, b, side, 0, y, o2(s, m), *common(s, m, o)))
                break
    D = pd.DataFrame(rows, columns=["kind", "s", "m", "b", "side", "is75", "y", "o2", "lsig", "rng", "mv_open", "mv60", "mv120"])
    for c in ("mv_open", "mv60", "mv120"):
        D[c + "_or"] = D[c] * D["side"]
    return D


def attach(X, D):
    idx = D["s"].to_numpy() * C1.PER + D["b"].to_numpy()
    for k, v in X["F"].items():
        if C1.FAM["accel"](k):
            continue
        D[k] = v[idx]
    D["date"] = X["dates"][D["s"].to_numpy()]
    D["side_f"] = D["side"].astype(float)
    hr = (D["m"] // 60).clip(7, 19)
    for h in sorted(hr.unique())[1:]:
        D[f"hr_{h}"] = (hr == h).astype(float)
    for c in [c for c in D.columns if C1.FAM["dist"](c) or C1.FAM["speed"](c)]:
        D[c + "*s"] = (D[c] - 0.5) * D["side_f"]
    return D


def cols_for(layer, D):
    out = ["lsig", "rng", "side_f", "is75"] + [c for c in D.columns if c.startswith("hr_")]
    for Lr in LAYERS[1:LAYERS.index(layer) + 1]:
        if Lr == "price":
            out += ["mv_open", "mv60", "mv120", "mv_open_or", "mv60_or", "mv120_or"]
        else:
            fk = [c for c in D.columns if C1.FAM[Lr](c) and not c.endswith("*s")]
            out += fk + [c + "*s" for c in fk]
    return out


def walk(D, ycol, K):
    D = D[D[ycol] >= 0].dropna(subset=cols_for("price", D))
    nb = len(cols_for("base", D))
    blocks, rows = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) < 30 or len(cal) < 200 or cal[ycol].nunique() < K:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        pr = {"date": te["date"].to_numpy(), "y": te[ycol].to_numpy(), "is75": te["is75"].to_numpy(),
              "reg": (te["L|4w"] >= 0.5).to_numpy()}
        info = {"test_from": str(t0.date()), "n_test": len(te), "n_cal": len(cal)}
        for Lr in LAYERS:
            cols = cols_for(Lr, D)
            best = 0.1 if SMOKE else min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(
                tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), C, K, nb), va[ycol].to_numpy()).mean())
            P = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, K, nb)
            pr[Lr], pr["P_" + Lr] = C1.ll_rows(P, te[ycol].to_numpy()), P
        for Lr in LAYERS[1:]:
            info["lift_" + Lr] = float(100 * (1 - pr[Lr].mean() / pr["base"].mean()))
        blocks.append(info)
        rows.append(pr)
    return blocks, rows


def pooled(rows, sel=None):
    cat = {k: np.concatenate([r[k] for r in rows]) for k in ["date", "is75", "reg"] + LAYERS}
    m = np.ones(len(cat["date"]), bool) if sel is None else sel(cat)
    if m.sum() < 30:
        return None
    u, inv = np.unique(pd.Series(cat["date"][m]).astype(str).to_numpy(), return_inverse=True)
    sums = {Lr: np.bincount(inv, cat[Lr][m], len(u)) for Lr in LAYERS}
    B = RNG.integers(0, len(u), (1000, len(u)))
    out = {"n": int(m.sum()), "sessions": len(u)}
    for Lr in LAYERS[1:]:
        prev = LAYERS[LAYERS.index(Lr) - 1]
        for tag, ref in (("lift", "base"), ("adds", prev)):
            pt = 100 * (1 - sums[Lr].sum() / sums[ref].sum())
            bs = 100 * (1 - sums[Lr][B].sum(1) / sums[ref][B].sum(1))
            out[f"{tag}_{Lr}"] = [round(pt, 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3)]
    return out


def tilt(rows, K):
    """What the full model says when it leans: test rows in the top fifth of P(breakout) and of P(reversion)."""
    if K != 3:
        return None
    y = np.concatenate([r["y"] for r in rows])
    P = np.concatenate([r["P_price"] for r in rows])
    out = {"all": [float((y == k).mean()) for k in range(3)]}
    for k, nm in ((0, "top_breakout"), (1, "top_reversion")):
        q = P[:, k] >= np.quantile(P[:, k], 0.8)
        out[nm] = {"n": int(q.sum()), "pred": [float(P[q, j].mean()) for j in range(3)], "actual": [float((y[q] == j).mean()) for j in range(3)]}
    return out


def describe(D):
    """plain shares by kind/level/side on the test period."""
    d = D[(D.date >= C1.FIRST_TEST) & (D.y >= 0)]
    out = []
    for (k, l), g in d.groupby(["kind", "is75"]):
        e = g[g.o2 >= 0]
        out.append({"kind": k, "line": ("p75" if l else "p50") if k == "line" else "gap 30m-1d", "n": len(g),
                    "breakout": float((g.y == 0).mean()), "reversion": float((g.y == 1).mean()), "neither": float((g.y == 2).mean()),
                    "expansion_next2h": float((e.o2 == 1).mean()) if len(e) else None,
                    "by_regime": {lab: {"n": len(h), "breakout": float((h.y == 0).mean()), "reversion": float((h.y == 1).mean())}
                                  for lab, h in (("4w high", g[g["L|4w"] >= 0.5]), ("4w low", g[g["L|4w"] < 0.5]))}})
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = forecast(name, X["dates"])
    D = attach(X, build(name, X, fc))
    del X
    log(f"  {name}: {len(D)} events (line {int((D.kind == 'line').sum())}, gap {int((D.kind == 'gap').sum())}) {time.time() - t0:.0f}s")
    out = {"instrument": name, "label": "C2 which way (exploratory walk-forward), market finding", "first_test": str(C1.FIRST_TEST.date()),
           "describe": describe(D), "outcomes": {}}
    recent = lambda c: c["date"] >= np.datetime64("2025-01-01")
    for key, kind, ycol, K in (("LINE_which_way", "line", "y", 3), ("LINE_vol_expansion", "line", "o2", 2),
                               ("GAP_which_way", "gap", "y", 3), ("GAP_vol_expansion", "gap", "o2", 2)):
        tb = time.time()
        pb, rows = walk(D[D.kind == kind].copy(), ycol, K)
        if not rows:
            out["outcomes"][key] = {"skipped": "too few rows"}
            continue
        o = {"blocks": pb, "pooled": pooled(rows), "pooled_2025_26": pooled(rows, recent),
             "regime_high": pooled(rows, lambda c: c["reg"]), "regime_low": pooled(rows, lambda c: ~c["reg"]), "tilt": tilt(rows, K)}
        if kind == "line":
            o["line_p50"], o["line_p75"] = pooled(rows, lambda c: c["is75"] == 0), pooled(rows, lambda c: c["is75"] == 1)
        out["outcomes"][key] = o
        p = o["pooled"]
        log(f"  {name} {key}: n {p['n']} blocks {len(pb)} lift dist/speed/price = "
            + " / ".join(f"{p['lift_' + Lr][0]:+.2f}" for Lr in LAYERS[1:]) + f"  ({time.time() - tb:.0f}s)")
    save_json(out, TABLES / f"c2_which_way_{name}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"c2_{'smoke_' if SMOKE else ''}{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"C2 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
