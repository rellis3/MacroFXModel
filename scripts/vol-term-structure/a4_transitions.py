"""A4: vol regimes and how they change. Brief: book section 24 (owner go 2026-12-03).

Part 1, description (no outcome): every 5-minute mark 07:00-20:00 London, state = 30m level percentile band x 1d level
percentile band (his bands: low < 25, normal 25-75, high > 75; each against its own trailing year, from A3's live-exact
readings). 9 states, grouped: compression (low/low), ignition (high short, long low or normal), expansion (high/high),
cooling (short low or normal, long high), middle (the rest). Occupancy, transition matrices (5 min, 30 min, 1 h), dwell
times, common paths, where ignitions come from. Daily clock: his single regime (daily realised variance percentile on the
last 252 and 126 sessions), day-to-day matrix and dwell.

Part 2, market finding (exploratory walk-forward, as C1/C2, all data to DATA_END): rows = entries into a group (first mark
in the new group after >= 15 minutes in another) and stays (marks on the half hour >= 30 minutes into a group). Outcomes
from the minute the reading is available, windows 1 h / 2 h / 4 h:
  big    realised variance >= 1.5 x the forecast-implied variance for that window (as C1 O2; full window needed)
  range  price reaches the next forecast line out (p50 -> p75 -> p90, the side price is on vs the open), cut 22:00
  way    breakout / reversion / neither, +-0.5 x that side's median line around the price, direction = last 30 minutes
         (as C2's gap events), cut 22:00
Layers: base (forecast sigma, range so far, hour, current 9-state) -> +from (entered flag, previous group) -> +speed
(minutes in the previous / current group, gap speed percentile). Regularisation chosen per block on the +from layer
(3 values) and reused for the other layers (speed; C1 chose per layer).
Pass (fixed in the brief): +from adds with the interval above zero and >= 9 of 13 blocks positive, on >= 2 of 4
instruments, for any outcome.

  python scripts/vol-term-structure/a4_transitions.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time
from collections import Counter

import numpy as np
import pandas as pd

import c1_calibration as C1
from common import NMIN, TABLES, save_json

GROUPS = ["compression", "middle", "ignition", "expansion", "cooling"]
BANDS = ["low", "normal", "high"]
WINS = (60, 120, 240)
B0, B1 = (420 - 5) // 5, (1200 - 5) // 5          # marks available at 07:00 ... 20:00
LAYERS = ["base", "from", "speed"]
CS = (0.01, 0.1, 1.0)
GAPV = "VG|30m-1d|1.0"
VSDIST = os.environ.get("A4_VSDIST") == "1"   # robustness: base also gets C1's continuous vol distribution
DIST = ["L|5m", "L|30m", "L|2h", "L|1d", "L|1w", "L|2w", "L|4w", "G|5m-2h", "G|30m-1d", "G|2h-1w", "G|1d-4w"]
RNG = np.random.default_rng(20261203)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def band(p):
    return np.where(np.isfinite(p), np.where(p < 0.25, 0, np.where(p > 0.75, 2, 1)), -1)


def group_of(s30, s1d):
    g = np.full(s30.shape, -1)
    ok = (s30 >= 0) & (s1d >= 0)
    g[ok] = 1
    g[ok & (s30 == 0) & (s1d == 0)] = 0
    g[ok & (s30 == 2) & (s1d < 2)] = 2
    g[ok & (s30 == 2) & (s1d == 2)] = 3
    g[ok & (s30 < 2) & (s1d == 2)] = 4
    return g


def forecast(name, dates):
    f = pd.read_csv(C1.IN_ROOT / "analysis" / "output" / "forecast_history" / f"{name}.csv",
                    usecols=["date", "open", "pit_sig_daily", "pit_hl_p50", "pit_hl_p75"]
                    + [f"pit_{s}_{p}" for s in ("oh", "ol") for p in ("p50", "p75", "p90")])
    f["date"] = pd.to_datetime(f["date"])
    return f.set_index("date").reindex(dates)


# ---------------------------------------------------------------- part 1
def runs(seq):
    """(value, length) runs of a 1-d int array, -1 breaks."""
    out, i, n = [], 0, len(seq)
    while i < n:
        j = i
        while j + 1 < n and seq[j + 1] == seq[i]:
            j += 1
        out.append((int(seq[i]), j - i + 1))
        i = j + 1
    return out


def describe(G9, GG, dates, reg, sel=None):
    S = G9.shape[0]
    rows = np.arange(S) if sel is None else np.where(sel)[0]
    g9, gg = G9[rows], GG[rows]
    ok = g9 >= 0
    occ9 = {f"{BANDS[k // 3]}/{BANDS[k % 3]}": float((g9[ok] == k).mean()) for k in range(9)}
    occg = {GROUPS[k]: float((gg[ok] == k).mean()) for k in range(5)}
    mats = {}
    for lag, lab in ((1, "5m"), (6, "30m"), (12, "1h")):
        a, b = g9[:, :-lag], g9[:, lag:]
        m = (a >= 0) & (b >= 0)
        M = np.zeros((9, 9))
        np.add.at(M, (a[m], b[m]), 1)
        mats[lab] = (M / np.maximum(M.sum(1, keepdims=True), 1)).round(4).tolist()
        Mg = np.zeros((5, 5))
        ag, bg = gg[:, :-lag], gg[:, lag:]
        mg = (ag >= 0) & (bg >= 0)
        np.add.at(Mg, (ag[mg], bg[mg]), 1)
        mats[lab + "_groups"] = (Mg / np.maximum(Mg.sum(1, keepdims=True), 1)).round(4).tolist()
    dwell = {k: [] for k in range(5)}
    p3, p4, origin, ign_hour = Counter(), Counter(), Counter(), Counter()
    back30, back60 = Counter(), Counter()
    for s in range(len(rows)):
        rr = runs(gg[s])
        for v, L in rr:
            if v >= 0:
                dwell[v].append(L * 5)
        # paths: drop runs < 15 min (flicker), re-collapse
        seq = [v for v, L in rr if v >= 0 and L >= 3]
        seq = [v for i, v in enumerate(seq) if i == 0 or v != seq[i - 1]]
        for i in range(len(seq) - 2):
            p3[tuple(seq[i:i + 3])] += 1
        for i in range(len(seq) - 3):
            p4[tuple(seq[i:i + 4])] += 1
        g = gg[s]
        for b in range(3, g.shape[0]):
            if g[b] == 2 and g[b - 1] != 2 and g[b - 1] >= 0 and g[b - 1] == g[b - 2] == g[b - 3]:
                origin[GROUPS[g[b - 1]]] += 1
                if b >= 6 and g[b - 6] >= 0:
                    back30[GROUPS[g[b - 6]]] += 1
                if b >= 12 and g[b - 12] >= 0:
                    back60[GROUPS[g[b - 12]]] += 1
                ign_hour[int((5 * (B0 + b) + 5) // 60)] += 1
    nm = lambda t: " > ".join(GROUPS[x] for x in t)
    loop = ("compression", "ignition", "expansion", "cooling")
    ci = sum(v for k, v in p4.items() if k[:2] == (0, 2))
    return {"sessions": int(len(rows)), "occupancy_9": occ9, "occupancy_groups": occg, "transitions": mats,
            "dwell_minutes": {GROUPS[k]: ({"n": len(v), "median": float(np.median(v)), "p90": float(np.percentile(v, 90)),
                                           "share_1h_plus": float(np.mean(np.array(v) >= 60))} if v else None) for k, v in dwell.items()},
            "paths3": [{"path": nm(k), "n": v} for k, v in p3.most_common(12)],
            "paths4": [{"path": nm(k), "n": v} for k, v in p4.most_common(12)],
            "textbook_loop": {"n": int(p4.get(tuple(GROUPS.index(x) for x in loop), 0)), "of_comp_ign_starts": int(ci),
                              "all_4step": int(sum(p4.values()))},
            "ignition_from": dict(origin), "ignition_30min_before": dict(back30), "ignition_60min_before": dict(back60), "ignition_by_hour": {str(k): v for k, v in sorted(ign_hour.items())}}


def daily(X, fc, look):
    r = X["r"]
    v = X["valid"] & (X["present"].mean(1) >= 0.5)
    lrv = np.where(v, np.log(np.maximum((r ** 2).sum(1), 1e-300)), np.nan)
    pct = np.full(len(lrv), np.nan)
    hist = []
    for s in range(len(lrv)):
        if np.isfinite(lrv[s]):
            if len(hist) >= look // 2:
                h = np.array(hist[-look:])
                pct[s] = float((h < lrv[s]).mean())
            hist.append(lrv[s])
    st = band(pct)
    op = fc["open"].to_numpy()
    hl50, hl75 = fc["pit_hl_p50"].to_numpy() / 100, fc["pit_hl_p75"].to_numpy() / 100
    hi = np.nanmax(np.where(np.isnan(X["hi"]), -np.inf, X["hi"]), 1)
    lo = np.nanmin(np.where(np.isnan(X["lo"]), np.inf, X["lo"]), 1)
    rng = (hi - lo) / op
    rat = rng / hl50
    dates = X["dates"]
    test = dates >= C1.FIRST_TEST
    M = np.zeros((3, 3))
    for s in range(1, len(st)):
        if st[s] >= 0 and st[s - 1] >= 0 and test[s]:
            M[st[s - 1], st[s]] += 1
    dw = {k: [] for k in range(3)}
    for val, L in runs(np.where(test, st, -1)):
        if val >= 0:
            dw[val].append(L)
    rows = []
    for s in range(1, len(st) - 5):
        if not (test[s] and st[s] >= 0 and st[s - 1] >= 0):
            continue
        nx = s + 1
        if not (np.isfinite(rat[nx]) and np.isfinite(hl75[nx])):
            continue
        r5 = rat[s + 1:s + 6]
        rows.append((s, int(st[s - 1]), int(st[s]), float(rng[nx] >= hl50[nx]), float(rng[nx] >= hl75[nx]),
                     float(np.nanmean(r5)) if np.isfinite(r5).sum() >= 3 else np.nan))
    D = pd.DataFrame(rows, columns=["s", "prev", "now", "b50", "b75", "r5"])
    out = {}
    for (a, b), g in D.groupby(["prev", "now"]):
        same = D[(D.prev == b) & (D.now == b)]
        out[f"{BANDS[a]} > {BANDS[b]}"] = {"n": len(g), "next_day_beyond_p50": float(g.b50.mean()), "next_day_beyond_p75": float(g.b75.mean()),
                                           "next5_range_vs_p50": float(g.r5.mean()),
                                           "same_state_no_change": {"n": len(same), "beyond_p50": float(same.b50.mean()),
                                                                    "beyond_p75": float(same.b75.mean()), "next5_range_vs_p50": float(same.r5.mean())}}
    return {"lookback_sessions": look, "matrix": (M / np.maximum(M.sum(1, keepdims=True), 1)).round(4).tolist(),
            "matrix_n": M.astype(int).tolist(),
            "dwell_days": {BANDS[k]: ({"n": len(v), "median": float(np.median(v)), "p90": float(np.percentile(v, 90))} if v else None) for k, v in dw.items()},
            "after_change": out}


# ---------------------------------------------------------------- part 2
def first_hit(H, Lw, up, dn):
    a, b = H >= up, Lw <= dn
    return (np.argmax(a) if a.any() else 10 ** 6), (np.argmax(b) if b.any() else 10 ** 6)


def build(X, fc, G9, GG):
    S = len(X["dates"])
    hi, lo, cl, r = X["hi"], X["lo"], X["cl"], X["r"]
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    L = {(s, p): fc[f"pit_{s}_{p}"].to_numpy() / 100 for s in ("oh", "ol") for p in ("p50", "p75", "p90")}
    hl50 = fc["pit_hl_p50"].to_numpy() / 100
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    ok_s = X["valid"] & (X["present"].mean(1) >= 0.5)
    sh = {}
    for W in WINS:
        starts = np.arange(0, NMIN - W + 1, 5)
        nx = np.stack([cps[:, m + W] - cps[:, m] for m in starts], 1)
        sh[W] = pd.DataFrame(np.where(ok_s[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
            .rolling(252, min_periods=120).mean().to_numpy()
    hmax = np.fmax.accumulate(np.where(np.isnan(hi), -np.inf, hi), 1)
    lmin = np.fmin.accumulate(np.where(np.isnan(lo), np.inf, lo), 1)
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    VG = X["F"][GAPV].reshape(S, -1)[:, B0:B1 + 1]
    rows = []
    for s in range(S):
        if not (X["valid"][s] and np.isfinite(op[s]) and np.isfinite(sig[s]) and np.isfinite(L[("oh", "p50")][s])):
            continue
        o, g = op[s], GG[s]
        lv = {1: [o * (1 + L[("oh", p)][s]) for p in ("p50", "p75", "p90")], -1: [o * (1 - L[("ol", p)][s]) for p in ("p50", "p75", "p90")]}
        rl = runs(g)
        start = np.zeros(len(g), int)       # index where the current run began
        k = 0
        for v_, n_ in rl:
            start[k:k + n_] = k
            k += n_
        for i in range(3, len(g)):
            if g[i] < 0:
                continue
            m = 5 * (B0 + i) + 5
            entered = g[i] != g[i - 1] and g[i - 1] >= 0 and g[i - 1] == g[i - 2] == g[i - 3]
            stay = (m % 30 == 0) and (i - start[i] >= 6)
            if not (entered or stay):
                continue
            if entered:
                prev, dur = int(g[i - 1]), (i - start[i - 1]) * 5
            else:
                prev, dur = int(g[i]), (i - start[i]) * 5
            p0 = clf[s, m - 1]
            if not np.isfinite(p0):
                continue
            out = []
            for W in WINS:                                                  # big
                j = m // 5
                imp = sig[s] ** 2 * sh[W][s, j] if (m + W <= NMIN and j < sh[W].shape[1]) else np.nan
                out.append(int((cps[s, m + W] - cps[s, m]) >= 1.5 * imp) if np.isfinite(imp) and imp > 0 else -1)
            side = 1 if p0 > o else (-1 if p0 < o else 0)                   # range
            nxt = None
            if side:
                beyond = [x for x in lv[side] if (x > p0 if side > 0 else x < p0)]
                nxt = beyond[0] if beyond else None
            for W in WINS:
                if nxt is None:
                    out.append(-1)
                    continue
                end = min(m + W, NMIN)
                out.append(int((np.nanmax(hi[s, m:end]) >= nxt) if side > 0 else (np.nanmin(lo[s, m:end]) <= nxt)) if end > m else -1)
            p30 = clf[s, m - 31]                                            # way
            d = 1 if p0 > p30 else (-1 if p0 < p30 else 0)
            for W in WINS:
                if not (d and np.isfinite(p30)):
                    out.append(-1)
                    continue
                Bd = 0.5 * (L[("oh", "p50")][s] if d > 0 else L[("ol", "p50")][s]) * o
                end = min(m + W, NMIN)
                H, Lw = hi[s, m:end], lo[s, m:end]
                if d > 0:
                    ib, ir = first_hit(H, Lw, p0 + Bd, p0 - Bd)
                else:
                    ir, ib = first_hit(H, Lw, p0 + Bd, p0 - Bd)
                out.append(2 if ib == ir else (0 if ib < ir else 1))
            rows.append((s, B0 + i, m, int(G9[s, i]), int(g[i]), prev, int(entered), dur, VG[s, i], np.log(sig[s]),
                         ((hmax[s, m - 1] - lmin[s, m - 1]) / o) / hl50[s], *out))
    cols = ["s", "b", "m", "st9", "grp", "prev", "entered", "dur", "vg", "lsig", "rng"] + [f"{k}{W}" for k in ("big", "range", "way") for W in WINS]
    D = pd.DataFrame(rows, columns=cols)
    D["date"] = X["dates"][D["s"].to_numpy()]
    for h in range(8, 20):
        D[f"hr_{h}"] = ((D["m"] // 60).clip(7, 19) == h).astype(float)
    for k in range(1, 9):
        D[f"st_{k}"] = (D["st9"] == k).astype(float)
    for k in range(5):
        D[f"pv_{k}"] = (D["prev"] == k).astype(float)
    D["ldur"] = np.log1p(D["dur"])
    D["entered_f"] = D["entered"].astype(float)
    return D


def cols_for(layer):
    base = ["lsig", "rng"] + [f"hr_{h}" for h in range(8, 20)] + [f"st_{k}" for k in range(1, 9)] + (DIST if VSDIST else [])
    if layer == "base":
        return base
    fr = base + ["entered_f"] + [f"pv_{k}" for k in range(1, 5)]
    return fr if layer == "from" else fr + ["ldur", "vg"]


def walk(D, y, K):
    D = D[D[y] >= 0].dropna(subset=cols_for("speed"))
    nb = len(cols_for("base"))
    blocks, rows = [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) < 50 or len(cal) < 500 or cal[y].nunique() < K:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        cf = cols_for("from")
        best = min(CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cf].to_numpy(), tr[y].to_numpy(), va[cf].to_numpy(), C, K, nb), va[y].to_numpy()).mean())
        pr = {"date": te["date"].to_numpy(), "entered": te["entered"].to_numpy()}
        info = {"test_from": str(t0.date()), "n_test": len(te), "C": best}
        for Lr in LAYERS:
            c = cols_for(Lr)
            P = C1.fit_pred(cal[c].to_numpy(), cal[y].to_numpy(), te[c].to_numpy(), best, K, nb)
            pr[Lr] = C1.ll_rows(P, te[y].to_numpy())
        for Lr in LAYERS[1:]:
            prev = LAYERS[LAYERS.index(Lr) - 1]
            info["adds_" + Lr] = float(100 * (1 - pr[Lr].mean() / pr[prev].mean()))
        blocks.append(info)
        rows.append(pr)
    return blocks, rows


def pooled(rows, sel=None):
    cat = {k: np.concatenate([r[k] for r in rows]) for k in ["date", "entered"] + LAYERS}
    m = np.ones(len(cat["date"]), bool) if sel is None else sel(cat)
    if m.sum() < 50:
        return None
    u, inv = np.unique(pd.Series(cat["date"][m]).astype(str).to_numpy(), return_inverse=True)
    sums = {Lr: np.bincount(inv, cat[Lr][m], len(u)) for Lr in LAYERS}
    B = RNG.integers(0, len(u), (1000, len(u)))
    out = {"n": int(m.sum()), "sessions": len(u)}
    for Lr in LAYERS[1:]:
        prev = LAYERS[LAYERS.index(Lr) - 1]
        pt = 100 * (1 - sums[Lr].sum() / sums[prev].sum())
        bs = 100 * (1 - sums[Lr][B].sum(1) / sums[prev][B].sum(1))
        out["adds_" + Lr] = [round(pt, 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3)]
    return out


def plain(D):
    """test period: outcome shares by current group x where it came from (stay = no change)."""
    d = D[D.date >= C1.FIRST_TEST]
    out = []
    for gk in range(5):
        for src in ["stay"] + list(range(5)):
            if src == "stay":
                g = d[(d.grp == gk) & (d.entered == 0)]
            else:
                if src == gk:
                    continue
                g = d[(d.grp == gk) & (d.entered == 1) & (d.prev == src)]
            if len(g) < 30:
                continue
            row = {"state": GROUPS[gk], "from": "stay (no change)" if src == "stay" else GROUPS[src], "n": len(g)}
            for W in WINS:
                b, rr, w = g[g[f"big{W}"] >= 0], g[g[f"range{W}"] >= 0], g[g[f"way{W}"] >= 0]
                row[f"big{W}"] = float(b[f"big{W}"].mean()) if len(b) else None
                row[f"range{W}"] = float(rr[f"range{W}"].mean()) if len(rr) else None
                row[f"breakout{W}"] = float((w[f"way{W}"] == 0).mean()) if len(w) else None
                row[f"reversion{W}"] = float((w[f"way{W}"] == 1).mean()) if len(w) else None
            out.append(row)
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = forecast(name, X["dates"])
    S = len(X["dates"])
    F = X["F"]
    s30 = band(F["L|30m"].reshape(S, -1)[:, B0:B1 + 1])
    s1d = band(F["L|1d"].reshape(S, -1)[:, B0:B1 + 1])
    G9 = np.where((s30 >= 0) & (s1d >= 0), 3 * s30 + s1d, -1)
    GG = group_of(s30, s1d)
    reg = F["L|4w"].reshape(S, -1)[:, B0]
    dates = X["dates"]
    test = np.asarray(dates >= C1.FIRST_TEST)
    out = {"instrument": name, "label": "A4 vol regimes and transitions: part 1 description, part 2 market finding (exploratory walk-forward)",
           "data_end": str(C1.LAST.date()), "first_test": str(C1.FIRST_TEST.date()),
           "part1": {"all": describe(G9, GG, dates, reg, test),
                     "regime_4w_high": describe(G9, GG, dates, reg, test & (reg >= 0.5)),
                     "regime_4w_low": describe(G9, GG, dates, reg, test & (reg < 0.5)),
                     "since_2025": describe(G9, GG, dates, reg, np.asarray(dates >= pd.Timestamp("2025-01-01"))),
                     "daily_252": daily(X, fc, 252), "daily_126": daily(X, fc, 126)}}
    a = out["part1"]["all"]
    log(f"  {name}: part 1 {time.time() - t0:.0f}s | occupancy " + " ".join(f"{k} {v:.2f}" for k, v in a["occupancy_groups"].items())
        + f" | ignition from {a['ignition_from']} | loop {a['textbook_loop']}")
    D = build(X, fc, G9, GG)
    if VSDIST:
        idx = D["s"].to_numpy() * C1.PER + D["b"].to_numpy()
        for k in DIST:
            D[k] = F[k][idx]
    del X, F
    log(f"  {name}: {len(D)} rows (entries {int(D.entered.sum())}, stays {int((D.entered == 0).sum())}) {time.time() - t0:.0f}s")
    out["part2"] = {"plain": plain(D), "models": {}}
    recent = lambda c: c["date"] >= np.datetime64("2025-01-01")
    passed = []
    for kind, K in (("big", 2), ("range", 2), ("way", 3)):
        for W in WINS:
            key = f"{kind}{W}"
            tb = time.time()
            pb, rows = walk(D, key, K)
            if not rows:
                out["part2"]["models"][key] = {"skipped": "too few rows"}
                continue
            p = pooled(rows)
            nb_pos = sum(b["adds_from"] > 0 for b in pb)
            ok = p["adds_from"][1] > 0 and nb_pos >= 9
            if ok:
                passed.append(key)
            out["part2"]["models"][key] = {"blocks": pb, "pooled": p, "pooled_2025_26": pooled(rows, recent),
                                          "entries_only": pooled(rows, lambda c: c["entered"] == 1),
                                          "from_blocks_positive": int(nb_pos), "n_blocks": len(pb), "from_passes": bool(ok)}
            log(f"  {name} {key}: n {p['n']} +from {p['adds_from'][0]:+.2f} [{p['adds_from'][1]:+.2f}, {p['adds_from'][2]:+.2f}] {nb_pos}/{len(pb)}"
                f" | +speed {p['adds_speed'][0]:+.2f} [{p['adds_speed'][1]:+.2f}, {p['adds_speed'][2]:+.2f}]  ({time.time() - tb:.0f}s)")
    out["part2"]["from_passes_on"] = passed
    out["base_includes_vol_distribution"] = VSDIST
    save_json(out, TABLES / f"a4_transitions_{name}{'_vsdist' if VSDIST else ''}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s | from passes on {passed}")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"a4_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"A4 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
