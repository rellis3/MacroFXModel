"""B1: what leads to what (C.OG M8). Brief: book section 29 (owner go 2026-12-05). Market finding, exploratory.

"Certain characteristics you can now define will point to a mean reversion opportunity vs continuation opportunity."

Events (each instrument, daily-rebuilt QLIKE base):
  gap   vol event: the 30m-1d short/long gap percentile crosses up through 0.8 (C1/C3 definition), 07:00-20:00 London,
        refractory 60 min. Direction d = sign of the 30-minute return into the event. Start price P0 = last close before.
  touch every U1 level touch (Open, Proj H/L, Close+/- at p50/75/90). d = the side price travelled to reach the level
        (through = continuation). P0 = the level. Path read from the minute after the touch.
  Anchor A = the close 30 min before the event; VWAP proxy = mean of the session's minute closes up to the event
  (CFD bars carry no volume, so time-weighted).
Endings (fixed before any outcome was looked at; first match wins), barrier m x sigma_H, horizon H, eps = 0.1 sigma_H:
  0 continuation  +m sigma in d before -m sigma            1 reversal   -m sigma first
  2 back to anchor (no barrier, trades within eps of A; only if |P0-A| >= 2 eps)
  3 back to VWAP   (same, VWAP proxy)
  4 fizzle-quiet   (no barrier, |net| < 0.25 sigma, realised var over H < expected)   5 chop (the same, var >= expected)
  6 drift          (no barrier, |net| >= 0.25 sigma: not in the book's list, needed so every event gets an ending)
  ambiguous        both barriers in the same minute: counted, not modelled
  sigma_H = forecast daily sigma x sqrt(trailing-252 average share of daily variance in that window) x price.
  Families m in {0.5, 1}, H in {60, 240} min.
Also recorded: MFE / MAE (sigma_H), efficiency ratio, time to exhaustion (minutes until the 30m-1d gap is back < 0.5).
Separators (C.OG's characteristics, registered): acceleration of the gap (AG|30m-1d lag 1 >= 0.5); vol level at the start
  (L|1d tercile calm / mid / high); agreement across horizons (G|2h-1w and G|1d-4w both >= 0.6); direction vs the 1-week
  trend (with / against); jump vs steady build (bipower jump share of the 30 min before >= 0.3); scheduled release in the
  30 min before (calendar to 2026-07-02; later sessions unknown, left out of that cell).
Controls: (1) placebo = same instrument, same minute, same L|1d tercile, gap < 0.8, another session, one per event;
  (2) price-only baseline model = move into the event and pace (sigma units) + time of day + forecast size + event type.
Walk-forward as C4 (3-year calibration, 6-month blocks, 2020-10 to the end of data). Multinomial logit: baseline vs
  baseline + separators. Per cell: out-of-sample log-loss lift (day bootstrap) and ending mix vs placebo (chi-square).
Gate (B5): a cell passes when lift and placebo difference both clear Holm-adjusted p < 0.05 (all cells x families x event
  types of the instrument) and lift > 0 in both halves (split 2023-10-01); the gate passes when the same cell passes on
  >= 2 of the 4 CFDs.

    VTS_LINES=qlike python scripts/vol-term-structure/b1_resolution.py [INSTR ...]        (worktree cwd)
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys
import time

import numpy as np
import pandas as pd
from scipy.stats import chi2_contingency

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import c1_calibration as C1
import c3_sweep as C3
import u1_levels as U1
from common import CAL_END, INSTRUMENTS, NMIN, load_events

TABLES = U1.TABLES
PER = NMIN // 5
WS = (60, 240)
MS = (0.5, 1.0)
END = ["continuation", "reversal", "back_to_anchor", "back_to_vwap", "fizzle_quiet", "chop", "drift"]
K = len(END)
HALF = pd.Timestamp("2023-10-01")
RNG = np.random.default_rng(20261205)
# 2026-12-13 (audit finding 6, owner "do them all"): VTS_B1_VMATCH=1 also matches each placebo on the tercile of the last
# 30 minutes' realised variance / sigma^2 at that minute (recent vol, the section 38 control), so the ending mix is read
# against dummies as busy as the event. Tables/logs carry "_vm". The base run is unchanged.
VM = os.environ.get("VTS_B1_VMATCH") == "1"
VMT = "_vm" if VM else ""
SEPS = {"accel": ["decel", "accel"], "level": ["calm", "mid", "high"], "agree": ["alone", "agree"],
        "trend": ["against", "with"], "jump": ["steady", "jump"], "release": ["none", "release"]}


def releases(name, dates):
    """per session: array of London minutes with a scheduled release (calendar to CAL_END)."""
    ev = load_events(INSTRUMENTS[name][1])
    t = ev["t"].dt.tz_convert("Europe/London")
    d = pd.DataFrame({"date": t.dt.tz_localize(None).dt.normalize(), "m": t.dt.hour * 60 + t.dt.minute})
    g = d.groupby("date")["m"].apply(lambda x: np.array(sorted(x)))
    return [g.get(x, np.array([], int)) for x in dates]


class Day:
    """per-instrument arrays used by every event."""
    def __init__(self, X, fc):
        S = self.S = len(X["dates"])
        self.X = X
        self.hi, self.lo, r = X["hi"], X["lo"], X["r"]
        self.r = r
        self.op = fc["open"].to_numpy()
        self.sig = fc["pit_sig_daily"].to_numpy() / 100
        r2 = r ** 2
        day = r2.sum(1)
        self.cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
        ok = X["valid"] & (X["present"].mean(1) >= 0.5)
        self.SH = {}
        for W in WS:
            nx = np.stack([self.cps[:, m + W] - self.cps[:, m] for m in range(0, NMIN - W + 1, 5)], 1)
            self.SH[W] = pd.DataFrame(np.where(ok[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
                .rolling(252, min_periods=120).mean().to_numpy()
        self.clf = pd.DataFrame(X["cl"]).ffill(axis=1).to_numpy()
        self.twap = np.cumsum(np.nan_to_num(self.clf), 1) / np.maximum(np.cumsum(np.isfinite(self.clf), 1), 1)
        last = pd.Series(self.clf[:, -1])
        self.wk = last.shift(5).to_numpy()                           # close of the session 5 before
        F = X["F"]
        self.G = F["G|30m-1d"].reshape(S, PER)
        self.Gs = {k: F[k].reshape(S, PER) for k in ("AG|30m-1d|1.0", "L|1d", "G|2h-1w", "G|1d-4w")}
        self.rel = releases(X["name"], X["dates"]) if "name" in X else None

    def sigH(self, s, m, W):
        j = min(m // 5, self.SH[W].shape[1] - 1)
        v = self.SH[W][s, j]
        return self.sig[s] * np.sqrt(v) if np.isfinite(v) and v > 0 else np.nan

    def ending(self, s, start, P0, A, VW, d, W, mult):
        """returns (label, mfe, mae, eff); label -2 ambiguous, -1 invalid."""
        sH = self.sigH(s, start, W)
        if not np.isfinite(sH) or not np.isfinite(P0):
            return -1, np.nan, np.nan, np.nan
        sp = sH * P0
        end = min(start + W, NMIN)
        if end - start < 10:
            return -1, np.nan, np.nan, np.nan
        H, L = self.hi[s, start:end], self.lo[s, start:end]
        okb = np.isfinite(H) & np.isfinite(L)
        if okb.mean() < 0.5:
            return -1, np.nan, np.nan, np.nan
        H, L = np.where(okb, H, -np.inf), np.where(okb, L, np.inf)
        up, dn = P0 + d * mult * sp, P0 - d * mult * sp
        fav = (H >= up) if d > 0 else (L <= up)
        adv = (L <= dn) if d > 0 else (H >= dn)
        i_f = np.argmax(fav) if fav.any() else 10 ** 6
        i_a = np.argmax(adv) if adv.any() else 10 ** 6
        Hm, Lm = H[okb], L[okb]
        mfe = (d * ((Hm.max() if d > 0 else Lm.min()) - P0)) / sp
        mae = (-d * ((Lm.min() if d > 0 else Hm.max()) - P0)) / sp
        c = self.clf[s, start:end]
        c = c[np.isfinite(c)]
        net = c[-1] - P0 if len(c) else 0.0
        path = np.abs(np.diff(np.concatenate([[P0], c]))).sum()
        eff = abs(net) / path if path > 0 else 0.0
        if i_f < 10 ** 6 and i_f == i_a:
            return -2, mfe, mae, eff
        if i_f < i_a:
            return 0, mfe, mae, eff
        if i_a < i_f:
            return 1, mfe, mae, eff
        eps = 0.1 * sp
        for lab, ref in ((2, A), (3, VW)):
            if np.isfinite(ref) and abs(P0 - ref) >= 2 * eps and ((L <= ref + eps) & (H >= ref - eps)).any():
                return lab, mfe, mae, eff
        if abs(net) < 0.25 * sp:
            rv = self.cps[s, end] - self.cps[s, start]
            return (4 if rv < sH ** 2 * (end - start) / W else 5), mfe, mae, eff
        return 6, mfe, mae, eff

    def seps(self, s, m, d):
        b = C1.b_of(m)
        if b < 0:
            return None
        a = self.Gs["AG|30m-1d|1.0"][s, b]
        lv = self.Gs["L|1d"][s, b]
        g1, g2 = self.Gs["G|2h-1w"][s, b], self.Gs["G|1d-4w"][s, b]
        p = self.clf[s, m - 1]
        wk = self.wk[s]
        rr = self.r[s, max(m - 30, 1):m]
        rv = (rr ** 2).sum()
        bv = np.pi / 2 * (np.abs(rr[1:]) * np.abs(rr[:-1])).sum()
        js = max(0.0, 1 - bv / rv) if rv > 0 else np.nan
        if self.X["dates"][s] > CAL_END or self.rel is None:
            rel = -1
        else:
            rm = self.rel[s]
            rel = int(((rm >= m - 30) & (rm < m)).any())
        return {"accel": -1 if not np.isfinite(a) else int(a >= 0.5),
                "level": -1 if not np.isfinite(lv) else (0 if lv < 1 / 3 else 2 if lv > 2 / 3 else 1),
                "agree": -1 if not (np.isfinite(g1) and np.isfinite(g2)) else int(g1 >= 0.6 and g2 >= 0.6),
                "trend": -1 if not (np.isfinite(wk) and np.isfinite(p) and p != wk) else int(np.sign(p - wk) == d),
                "jump": -1 if not np.isfinite(js) else int(js >= 0.3),
                "release": rel}


def describe(D, s, m, d, P0, start, kind):
    """price-only inputs + separators + endings for one moment."""
    A = D.clf[s, m - 31] if m >= 31 else np.nan
    VW = D.twap[s, m - 1]
    s60 = D.sigH(s, m, 60)
    if not (np.isfinite(A) and np.isfinite(s60) and np.isfinite(P0)):
        return None
    sp = D.seps(s, m, d)
    if sp is None:
        return None
    seg = slice(max(m - 30, 0), m)
    with np.errstate(all="ignore"):
        rng30 = (np.nanmax(D.hi[s, seg]) - np.nanmin(D.lo[s, seg])) / (s60 * P0)
    row = {"s": s, "m": m, "d": d, "kind": kind, "move": d * (P0 - A) / (s60 * P0), "pace": rng30,
           "lsig": np.log(D.sig[s]), **sp}
    for W in WS:
        for mult in MS:
            lab, mfe, mae, eff = D.ending(s, start, P0, A, VW, d, W, mult)
            t = f"{int(mult * 10):02d}_{W}"
            row[f"y{t}"], row[f"mfe{t}"], row[f"mae{t}"], row[f"eff{t}"] = lab, mfe, mae, eff
    b = C1.b_of(m)
    ex = np.where(D.G[s, b:] < 0.5)[0]
    row["exhaust_min"] = int(ex[0] * 5) if len(ex) else np.nan
    return row


def gap_events(D):
    out = []
    for s in range(D.S):
        if not (D.X["valid"][s] and np.isfinite(D.op[s]) and np.isfinite(D.sig[s])):
            continue
        last = -10 ** 6
        for b in range(1, PER):
            m = 5 * b + 5
            if m < 420 or m > 1200:
                continue
            g0, g1 = D.G[s, b - 1], D.G[s, b]
            if not (np.isfinite(g0) and np.isfinite(g1) and g0 < 0.8 <= g1) or m - last < 60:
                continue
            P0, Pa = D.clf[s, m - 1], D.clf[s, m - 31]
            if not (np.isfinite(P0) and np.isfinite(Pa)) or P0 == Pa:
                continue
            r = describe(D, s, m, int(np.sign(P0 - Pa)), P0, m, "gap")
            if r:
                out.append(r)
                last = m
    return pd.DataFrame(out)


def touch_events(D, X, fc):
    T = U1.build(X, fc)
    out = []
    for r in T.itertuples():
        P0 = D.op[r.s] * (1 + r.lv_pct / 100)
        x = describe(D, int(r.s), int(r.m), int(r.side), P0, int(r.m) + 1, "touch")
        if x:
            x.update(fam=r.fam, q=r.q)
            out.append(x)
    return pd.DataFrame(out)


def placebo(D, E):
    """one per event: same minute, same L|1d tercile, gap < 0.8, another session."""
    lvl = D.Gs["L|1d"]
    out = []
    ok_s = np.where(D.X["valid"] & np.isfinite(D.op) & np.isfinite(D.sig))[0]
    for r in E.itertuples():
        b = C1.b_of(r.m)
        L = lvl[ok_s, b]
        G = D.G[ok_s, b]
        cell = 0 if r.level == 0 else 2 if r.level == 2 else 1
        tl = np.where(L < 1 / 3, 0, np.where(L > 2 / 3, 2, 1))
        cand = ok_s[np.isfinite(L) & np.isfinite(G) & (G < 0.8) & (tl == cell) & (ok_s != r.s)]
        if VM and len(cand) and r.m >= 30:
            with np.errstate(all="ignore"):
                v = np.log((D.cps[:, r.m] - D.cps[:, r.m - 30] + 1e-18) / D.sig ** 2)
            vc, ve = v[cand], v[r.s]
            if np.isfinite(ve) and np.isfinite(vc).sum() >= 30:
                q = np.nanquantile(vc, [1 / 3, 2 / 3])
                tv = lambda x: np.where(x < q[0], 0, np.where(x > q[1], 2, 1))
                cand = cand[np.isfinite(vc) & (tv(vc) == tv(ve))]
        for _ in range(5):
            if not len(cand):
                break
            s2 = int(cand[RNG.integers(len(cand))])
            P0, Pa = D.clf[s2, r.m - 1], D.clf[s2, r.m - 31]
            if np.isfinite(P0) and np.isfinite(Pa) and P0 != Pa:
                x = describe(D, s2, int(r.m), int(np.sign(P0 - Pa)), P0, int(r.m), r.kind)
                if x:
                    out.append(x)
                    break
    return pd.DataFrame(out)


def design(E):
    E = E.copy()
    hr = (E["m"] // 60).clip(7, 19)
    for h in range(8, 20):
        E[f"hr_{h}"] = (hr == h).astype(float)
    E["move"] = E["move"].clip(-10, 10)
    E["pace"] = E["pace"].clip(0, 10)
    base = ["move", "pace", "lsig"] + [f"hr_{h}" for h in range(8, 20)]
    if "fam" in E:
        for f in ("open", "proj"):
            E[f"is_{f}"] = (E["fam"] == f).astype(float)
        for q in ("p75", "p90"):
            E[f"is_{q}"] = (E["q"] == q).astype(float)
        base += ["is_open", "is_proj", "is_p75", "is_p90"]
    sep = []
    for k, vals in SEPS.items():
        for i in range(1, len(vals)):
            E[f"{k}_{i}"] = (E[k] == i).astype(float)
            sep.append(f"{k}_{i}")
        E[f"{k}_na"] = (E[k] < 0).astype(float)
        sep.append(f"{k}_na")
    E["date"] = E["date"]
    return E, base, sep


def oos(D, ycol, base, sep):
    D = D[D[ycol] >= 0].dropna(subset=base + sep)
    out = {}
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 300 or cal[ycol].nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        res = {}
        for tag, cols, nb in (("full", base + sep, len(base)), ("base", base, len(base))):
            best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(),
                                                                      C, K, nb), va[ycol].to_numpy()).mean())
            res[tag] = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, K, nb)
        for i, ix in enumerate(te.index):
            out[ix] = (res["full"][i], res["base"][i])
    return out


def lift_stats(g, P, ycol):
    ix = [i for i in g.index if i in P]
    if len(ix) < 50:
        return None
    y = g.loc[ix, ycol].to_numpy().astype(int)
    lf = C1.ll_rows(np.array([P[i][0] for i in ix]), y)
    lb = C1.ll_rows(np.array([P[i][1] for i in ix]), y)
    dd = g.loc[ix, "date"].to_numpy()
    ud, inv = np.unique(dd, return_inverse=True)
    sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
    bs = RNG.integers(0, len(ud), (1000, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    h1 = dd < np.datetime64(HALF)
    half = [round(float((1 - lf[h].sum() / lb[h].sum()) * 100), 2) if h.sum() > 30 else None for h in (h1, ~h1)]
    return {"n": len(ix), "lift_pct": round(float((1 - lf.sum() / lb.sum()) * 100), 2),
            "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)],
            "p": float((r <= 0).mean()), "halves": half}


def mix(y):
    y = y[y >= 0]
    return np.bincount(y.astype(int), minlength=K)


def holm(ps):
    ps = np.asarray(ps, float)
    o = np.argsort(ps)
    adj = np.empty_like(ps)
    run_max = 0.0
    for i, j in enumerate(o):
        run_max = max(run_max, min(1.0, (len(ps) - i) * ps[j]))
        adj[j] = run_max
    return adj


def run(name):
    t0 = time.time()
    X = C1.features(name)
    X["name"] = name
    fc = U1.lines(name, X["dates"])
    D = Day(X, fc)
    E = pd.concat([gap_events(D), touch_events(D, X, fc)], ignore_index=True)
    C1.log(f"  {name} B1: {len(E)} events ({(E.kind == 'gap').sum()} gap, {(E.kind == 'touch').sum()} touch)  {time.time() - t0:.0f}s")
    E["date"] = X["dates"][E["s"].to_numpy()]
    Pl = placebo(D, E[E.date >= C1.FIRST_TEST])
    Pl["date"] = X["dates"][Pl["s"].to_numpy()]
    C1.log(f"  {name} B1: {len(Pl)} placebos  {time.time() - t0:.0f}s")
    res = {"instrument": name, "lines": "C.OG replica (cog1_lines.py)" if U1.LSET == "cog" else "daily-rebuilt QLIKE (Q3)", "endings": END, "families": {}, "cells": [],
           "placebo": "same minute, same L|1d tercile, gap < 0.8, another session" + (", same tercile of last-30-min realised variance / sigma^2 (VTS_B1_VMATCH)" if VM else "")}
    tests = []
    for kind in ("gap", "touch"):
        Ek = E[E.kind == kind]
        Pk = Pl[Pl.kind == kind]
        Ed, base, sep = design(Ek)
        for W in WS:
            for mult in MS:
                t = f"{int(mult * 10):02d}_{W}"
                yc = f"y{t}"
                P = oos(Ed, yc, base, sep)
                te = Ed[Ed.index.isin(list(P.keys()))]
                pk = Pk[Pk.date >= C1.FIRST_TEST]
                mr, mp = mix(te[yc].to_numpy()), mix(pk[yc].to_numpy())
                amb = float((te[yc] == -2).mean() * 100) if len(te) else None
                fam = {"n_test": int(len(te)), "ambiguous_pct": round(amb, 2) if amb is not None else None,
                       "mix_pct": dict(zip(END, np.round(mr / max(mr.sum(), 1) * 100, 1).tolist())),
                       "placebo_mix_pct": dict(zip(END, np.round(mp / max(mp.sum(), 1) * 100, 1).tolist())),
                       "lift_all": lift_stats(te, P, yc),
                       "mfe_med": round(float(te[f"mfe{t}"].median()), 2), "mae_med": round(float(te[f"mae{t}"].median()), 2),
                       "eff_med": round(float(te[f"eff{t}"].median()), 3)}
                if kind == "gap":
                    fam["exhaust_med_min"] = float(te["exhaust_min"].median())
                res["families"][f"{kind}|m{mult}|{W}m"] = fam
                for k, vals in SEPS.items():
                    for i, v in enumerate(vals):
                        g = te[te[k] == i]
                        gp = pk[pk[k] == i]
                        ls = lift_stats(g, P, yc)
                        a, b2 = mix(g[yc].to_numpy()), mix(gp[yc].to_numpy())
                        keep = (a + b2) > 0
                        chi_p = float(chi2_contingency(np.stack([a[keep], b2[keep]]))[1]) if a.sum() >= 50 and b2.sum() >= 50 and keep.sum() >= 2 else 1.0
                        cell = {"kind": kind, "family": f"m{mult}|{W}m", "sep": k, "value": v, "n": int(a.sum()), "n_placebo": int(b2.sum()),
                                "mix_pct": dict(zip(END, np.round(a / max(a.sum(), 1) * 100, 1).tolist())),
                                "placebo_mix_pct": dict(zip(END, np.round(b2 / max(b2.sum(), 1) * 100, 1).tolist())),
                                "lift": ls, "chi_p": chi_p}
                        res["cells"].append(cell)
                        tests.append((len(res["cells"]) - 1, ls["p"] if ls else 1.0, chi_p))
                C1.log(f"    {name} {kind} m{mult} {W}m: n {len(te)} lift {fam['lift_all'] and (fam['lift_all']['lift_pct'], fam['lift_all']['ci'])} "
                       f"cont {fam['mix_pct']['continuation']} vs placebo {fam['placebo_mix_pct']['continuation']}  {time.time() - t0:.0f}s")
    if tests:
        la, ca = holm([x[1] for x in tests]), holm([x[2] for x in tests])
        for (ci, _, _), a, c in zip(tests, la, ca):
            cell = res["cells"][ci]
            cell["lift_p_holm"], cell["chi_p_holm"] = round(float(a), 4), round(float(c), 4)
            L = cell["lift"]
            cell["pass"] = bool(L and a < 0.05 and c < 0.05 and all(h is not None and h > 0 for h in L["halves"]))
    res["passing_cells"] = [f"{c['kind']}|{c['family']}|{c['sep']}={c['value']}" for c in res["cells"] if c.get("pass")]
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"b1_resolution{U1.TAG}{VMT}_{name}.json").write_text(json.dumps(res, indent=1, default=float), encoding="utf-8")
    C1.log(f"  {name} B1 passing cells: {res['passing_cells']}  {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"b1{U1.TAG}{VMT}_{'_'.join(names)}.log", "a", encoding="utf-8")
    U1.C3B.LOG = C1.LOG
    C1.log(f"B1 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
