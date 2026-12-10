"""C3b: every line touch, counted properly, by touch number, time of day and vol distribution. Brief: book section 14,
"Brief C3b" (owner go 2026-12-01). Market finding, exploratory. All output kept; review blocks / sealed blocks split as C3.

Touch rule: a line (HL p50 / p75, Close+- p50 / p75, each side) is touched when price trades at it. After a touch the
line is "used" until price moves back inside by at least k x forecast sigma (k = 0.05 / 0.1 / 0.2); the next trade at
the line is then a new touch. Touches 02:00-20:00 London. Each touch carries: touch number (1, 2, 3, 4+), minutes since
the previous touch, pullback depth before it (sigma units), session (Asia 02-07, London 07-12, NY 12-17, late 17-20).
Outcome from the minute after the touch: breakout (next line out first) / reversion (line inside first) / neither,
over 1 / 2 / 4 hours (cut 22:00); vol expansion next 1 / 2 / 4 hours (as C2).
Layers: base (forecast + hour + side) -> +touch (number, time since, pullback) -> +dist -> +speed -> +price.
Descriptive tables (no model): outcome shares by touch number x session, x 30m-1d gap tercile, x 30m vol level
tercile, x 1d vol level tercile, x 4-week regime half; session x gap tercile.

  python scripts/vol-term-structure/c3b_touches.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time

import numpy as np
import pandas as pd

import c1_calibration as C1
import c3_sweep as C3
from common import NMIN, TABLES, TOUCH_T0, save_json

SMOKE = C1.SMOKE
SEAL = C3.SEAL
WINS = C3.WINS
KS = (0.05, 0.1, 0.2)
T0, T1 = TOUCH_T0, 1200          # common.TOUCH_T0: 125 (02:05) unless VTS_T0 is set
SESS = [("Asia 02-07", 125, 420), ("London 07-12", 420, 720), ("NY 12-17", 720, 1020), ("late 17-20", 1020, 1201)]
RNG = np.random.default_rng(20261203)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def nxt(mask, start):
    """first index >= start where mask is True, else None."""
    if start >= len(mask):
        return None
    a = mask[start:]
    return start + int(np.argmax(a)) if a.any() else None


def build(X, fc):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    L = {(s, p): fc[f"pit_{s}_{p}"].to_numpy() / 100 for s in C3.LKEYS for p in ("p50", "p75", "p90")}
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
    rows = []

    def exp(s, m, W):
        j = m // 5
        if m + W > NMIN or j >= SH[W].shape[1]:
            return -1
        imp = sig[s] ** 2 * SH[W][s, j]
        return int((cps[s, m + W] - cps[s, m]) >= 1.5 * imp) if np.isfinite(imp) and imp > 0 else -1

    for s in range(S):
        if not (X["valid"][s] and np.isfinite(op[s]) and np.isfinite(sig[s]) and np.isfinite(L[("oh", "p50")][s])
                and np.isfinite(L[(C3._CD, "p90")][s])):
            continue
        o, sg = op[s], sig[s]
        Hs = np.where(np.isfinite(hi[s]), hi[s], -np.inf)
        Ls = np.where(np.isfinite(lo[s]), lo[s], np.inf)
        for nm, (uk, dk, lvl, nx_, back) in C3.LINESETS.items():
            for side, key in ((1, uk), (-1, dk)):
                line = o * (1 + side * L[(key, lvl)][s])
                out = o * (1 + side * L[(key, nx_)][s])
                inn = o if back is None else o * (1 + side * L[(key, back)][s])
                at = (Hs >= line) if side > 0 else (Ls <= line)
                for k in (KS if not SMOKE else (0.1,)):
                    rearm = (Ls <= line - k * sg * o) if side > 0 else (Hs >= line + k * sg * o)
                    m, n, last = nxt(at, 0), 0, None
                    while m is not None and m <= T1:
                        n += 1
                        if m >= T0:
                            if last is None:
                                since, pull = np.nan, np.nan
                                pull = ((line - lmin[s, m - 1]) if side > 0 else (hmax[s, m - 1] - line)) / (sg * o)
                                since = m
                            else:
                                seg = slice(last + 1, m)
                                ext = (Ls[seg].min() if side > 0 else Hs[seg].max()) if m > last + 1 else line
                                pull = side * (line - ext) / (sg * o)
                                since = m - last
                            ys = [C3.label(Hs, Ls, side, out, inn, W, m + 1) for W in WINS]
                            p0 = clf[s, m - 1]
                            mv = lambda q: np.log(p0 / clf[s, m - 1 - q]) / (sg * np.sqrt(q / NMIN))
                            rows.append((nm, k, s, m, C1.b_of(m), side, n, since, pull, *ys, *[exp(s, m, W) for W in WINS],
                                         np.log(sg), ((hmax[s, m - 1] - lmin[s, m - 1]) / o) / hl50[s],
                                         np.log(p0 / o) / sg, mv(60), mv(120)))
                        ra = nxt(rearm, m + 1)
                        if ra is None:
                            break
                        last = m
                        m = nxt(at, ra + 1)
                        if m is not None:
                            # last = the previous touch minute; pullback measured between them
                            pass
    D = pd.DataFrame(rows, columns=["set", "k", "s", "m", "b", "side", "touch_n", "since", "pull"] + [f"y{W}" for W in WINS]
                     + [f"e{W}" for W in WINS] + ["lsig", "rng", "mv_open", "mv60", "mv120"])
    for c in ("mv_open", "mv60", "mv120"):
        D[c + "_or"] = D[c] * D["side"]
    D["tn"] = D["touch_n"].clip(upper=4)
    D["log_since"] = np.log1p(D["since"].astype(float))
    D["pull"] = D["pull"].clip(-5, 20)
    return D


def walk(D, ycol, K, layers, extra):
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
        pr = {"date": te["date"].to_numpy(), "sealed": t0 >= SEAL, **{e: te[e].to_numpy() for e in extra}}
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


def pooled(rows, names, sealed, mask=None):
    rr = [r for r in rows if r["sealed"] == sealed]
    if not rr:
        return None
    cat = {k: np.concatenate([r[k] for r in rr]) for k in rr[0] if k != "sealed"}
    m = np.ones(len(cat["date"]), bool) if mask is None else mask(cat)
    if m.sum() < 30:
        return None
    u, inv = np.unique(pd.Series(cat["date"][m]).astype(str).to_numpy(), return_inverse=True)
    sums = {n: np.bincount(inv, cat[n][m], len(u)) for n in names}
    B = RNG.integers(0, len(u), (500, len(u)))
    out = {"n": int(m.sum()), "sessions": len(u)}
    for i, n in enumerate(names[1:], 1):
        for tag, ref in (("lift", names[0]), ("adds", names[i - 1])):
            pt = 100 * (1 - sums[n].sum() / sums[ref].sum())
            bs = 100 * (1 - sums[n][B].sum(1) / sums[ref][B].sum(1))
            out[f"{tag}_{n}"] = [round(pt, 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3)]
    return out


def shares(d, ycol, ecol):
    e = d[d[ecol] >= 0]
    return {"n": len(d), "breakout": round(float((d[ycol] == 0).mean()), 4), "reversion": round(float((d[ycol] == 1).mean()), 4),
            "neither": round(float((d[ycol] == 2).mean()), 4), "expansion": round(float((e[ecol] == 1).mean()), 4) if len(e) else None}


def describe(D, sealed):
    d = D[(D.k == 0.1) & (D.y240 >= 0) & (D.date >= C1.FIRST_TEST)]
    d = d[(d.date >= SEAL) if sealed else (d.date < SEAL)].copy()
    if d.empty:
        return None
    d["tnl"] = d["tn"].map({1: "1st", 2: "2nd", 3: "3rd", 4: "4th+"})
    d["sess"] = pd.cut(d["m"], [s[1] for s in SESS] + [SESS[-1][2]], right=False, labels=[s[0] for s in SESS])
    ter = lambda x: pd.cut(x, [-0.01, 1 / 3, 2 / 3, 1.01], labels=["low", "mid", "high"])
    d["gap"], d["v30"], d["v1d"] = ter(d["G|30m-1d"]), ter(d["L|30m"]), ter(d["L|1d"])
    d["r4w"] = np.where(d["L|4w"] >= 0.5, "4w high", "4w low")
    out = {}
    for st, g in d.groupby("set"):
        tabs = {"by_touch": {a: shares(h, "y240", "e120") for a, h in g.groupby("tnl")}}
        for nm, col in (("touch_x_session", "sess"), ("touch_x_gap30m1d", "gap"), ("touch_x_vol30m", "v30"),
                        ("touch_x_vol1d", "v1d"), ("touch_x_4w", "r4w")):
            tabs[nm] = [{"touch": a, nm.split("_x_")[1]: str(b), **shares(h, "y240", "e120")}
                        for (a, b), h in g.groupby(["tnl", col], observed=True)]
        tabs["session_x_gap30m1d"] = [{"session": str(a), "gap": str(b), **shares(h, "y240", "e120")}
                                      for (a, b), h in g.groupby(["sess", "gap"], observed=True)]
        tabs["by_window_touch"] = [{"touch": a, "window_min": W, **shares(h, f"y{W}", f"e{W}")}
                                   for a, h in g.groupby("tnl") for W in WINS]
        out[st] = tabs
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    D = build(X, fc)
    D["date"] = X["dates"][D["s"].to_numpy()]
    D["side_f"] = D["side"].astype(float)
    hr = (D["m"] // 60).clip(2, 19)
    for h in sorted(hr.unique())[1:]:
        D[f"hr_{h}"] = (hr == h).astype(float)
    Fd = {k: v for k, v in X["F"].items() if C1.FAM["dist"](k) or C1.FAM["speed"](k)}
    D = C3.attach(X, D, Fd)
    del X
    base = ["lsig", "rng", "side_f"] + [c for c in D.columns if c.startswith("hr_")]
    D["since_f"] = D["log_since"]
    for t in (2, 3, 4):
        D[f"tn_{t}"] = (D["tn"] == t).astype(float)
    touch = ["tn_2", "tn_3", "tn_4", "since_f", "pull"]
    dist = C3.side_terms(D, [k for k in Fd if C1.FAM["dist"](k)])
    spd = C3.side_terms(D, [k for k in Fd if C1.FAM["speed"](k)])
    layers = [("base", base), ("touch", touch), ("dist", dist), ("speed", spd), ("price", C3.PRICE)]
    D["sess_i"] = np.searchsorted([s[1] for s in SESS[1:]], D["m"], side="right")
    cnt = D.groupby(["set", "k"]).size().to_dict()
    log(f"  {name}: {len(D)} touches {cnt}  {time.time() - t0:.0f}s")
    rev, sea = [], []
    for st in (C3.LINESETS if not SMOKE else ["hl50"]):
        for k in (KS if not SMOKE else (0.1,)):
            Ds = D[(D.set == st) & (D.k == k)]
            wins = WINS if k == 0.1 else (120, 240)
            for W in (wins if not SMOKE else (120,)):
                for oc, ycol, K in (("which_way", f"y{W}", 3), ("vol_expansion", f"e{W}", 2)):
                    if k != 0.1 and ((oc == "which_way" and W != 240) or (oc == "vol_expansion" and W != 120)):
                        continue
                    tb = time.time()
                    meta = {"set": st, "k": k, "outcome": oc, "window_min": W}
                    blocks, rows, names = walk(Ds, ycol, K, layers, ["tn", "sess_i"])
                    if not rows:
                        rev.append({**meta, "skipped": "too few rows"})
                        continue
                    rb = [b for b in blocks if not b["sealed"]]
                    splits = lambda sealed: {**{f"touch_{t}": pooled(rows, names, sealed, lambda c, t=t: c["tn"] == t) for t in (1, 2, 3, 4)},
                                             **{f"session_{SESS[i][0]}": pooled(rows, names, sealed, lambda c, i=i: c["sess_i"] == i) for i in range(4)}}
                    rev.append({**meta, "pooled": pooled(rows, names, False), "splits": splits(False),
                                "blocks_pos": {n: sum(b["lift_" + n] > 0 for b in rb) for n in names[1:]}, "n_blocks": len(rb), "blocks": rb})
                    sea.append({**meta, "pooled": pooled(rows, names, True), "splits": splits(True), "blocks": [b for b in blocks if b["sealed"]]})
                    p = rev[-1]["pooled"]
                    log(f"    {meta} n {p['n'] if p else 0} " + (" / ".join(f"{n} {p['lift_' + n][0]:+.2f}" for n in names[1:]) if p else "")
                        + f" ({time.time() - tb:.0f}s)")
        save_json({"instrument": name, "review": rev}, TABLES / f"c3b_touches_{name}.json")
    save_json({"instrument": name, "label": "C3b every touch, REVIEW blocks only (test start < 2025-04-01)", "review": rev,
               "describe": describe(D, False)}, TABLES / f"c3b_touches_{name}.json")
    save_json({"instrument": name, "label": "C3b SEALED blocks (2025-04 -> 2026-08-20): open once, for the recorded picks only",
               "sealed": sea, "describe": describe(D, True)}, TABLES / f"c3b_SEALED_{name}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"c3b_{'smoke_' if SMOKE else ''}{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"C3b start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
