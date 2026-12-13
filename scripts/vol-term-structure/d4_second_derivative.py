"""D4: the second derivative on its own (book section 49, 2026-12-13; owner: "should we not approach the 2nd derivative
separately, not as an extension of the 1st derivative"). Market finding, exploratory. Pre-registered in section 49.

Variable  K_h(t) = y_h(t) - 2 y_h(t-h) + y_h(t-2h), y_h = log mean r^2 over the trailing h minutes (a3_canon), h = 30m / 2h / 1d,
          at the C1 checkpoints 07:00-20:00 every 30 min, inputs to the minute before; speed s_h(t) = y_h(t) - y_h(t-h).
Outcome   f_h(t) = y_h(t+h) - y_h(t): the next change in vol at the same horizon. K, s and f are de-clocked (minus the
          trailing-252-session mean at that slot, sessions before only); K and s are then percentiled against the previous year.
Reads     (A) alone: mean excess change top vs bottom K decile; turn rates by K decile within rising / falling vol.
          (B) beyond speed: top-minus-bottom inside each speed tercile.
          (C) walk-forward OLS (C1 blocks) of f on level + speed, with and without K; SSE lift; within-slot shuffled-K placebo.
Pass rules and expectation: section 49.

    VTS_INPUT_ROOT=<frozen copy> python scripts/vol-term-structure/d4_second_derivative.py GOLD EURUSD NQ GBPUSD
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

import a3_state_vars as A3
import c1_calibration as C1
from common import DATA_END, NMIN, TABLES

PER = NMIN // 5
H = {"30m": 30, "2h": 120, "1d": NMIN}
CP = np.array([m // 5 - 1 for m in C1.CP_MIN])           # mark index whose window ends the minute before the checkpoint
RNG = np.random.default_rng(20261213)
HALF = pd.Timestamp("2023-10-01")
NB = 1000


def declock(F, valid):
    """F (S, PER): minus the trailing-252-session mean at the same mark, sessions before only."""
    ref = pd.DataFrame(np.where(valid[:, None], F, np.nan)).shift(1).rolling(252, min_periods=120).mean().to_numpy()
    return F - ref


def boot_diff(days, a_mask, b_mask, v):
    """mean(v | a) - mean(v | b), day bootstrap. Returns (point, [lo, hi])."""
    ud, inv = np.unique(days, return_inverse=True)
    sa, na = np.bincount(inv, v * a_mask, len(ud)), np.bincount(inv, a_mask.astype(float), len(ud))
    sb, nb_ = np.bincount(inv, v * b_mask, len(ud)), np.bincount(inv, b_mask.astype(float), len(ud))
    pt = sa.sum() / max(na.sum(), 1) - sb.sum() / max(nb_.sum(), 1)
    bs = RNG.integers(0, len(ud), (NB, len(ud)))
    r = sa[bs].sum(1) / np.maximum(na[bs].sum(1), 1) - sb[bs].sum(1) / np.maximum(nb_[bs].sum(1), 1)
    return round(float(pt), 4), [round(float(np.percentile(r, 2.5)), 4), round(float(np.percentile(r, 97.5)), 4)]


def halves_diff(dates, a, b, v):
    h = dates < HALF
    out = []
    for m in (h, ~h):
        aa, bb = a & m, b & m
        out.append(round(float(v[aa].mean() - v[bb].mean()), 4) if aa.sum() > 30 and bb.sum() > 30 else None)
    return out


def ols_oos(D, ycol, base, full):
    """walk-forward OLS on C1 blocks; per-row squared errors for base and full on the test rows."""
    ix, eb, ef = [], [], []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) == 0 or len(cal) < 500:
            continue
        y = cal[ycol].to_numpy()
        for cols, store in ((base, eb), (full, ef)):
            Xc = np.column_stack([np.ones(len(cal)), cal[cols].to_numpy()])
            beta = np.linalg.lstsq(Xc, y, rcond=None)[0]
            Xt = np.column_stack([np.ones(len(te)), te[cols].to_numpy()])
            store.append((te[ycol].to_numpy() - Xt @ beta) ** 2)
        ix.append(te.index.to_numpy())
    return np.concatenate(ix), np.concatenate(eb), np.concatenate(ef)


def sse_lift(D, ix, eb, ef):
    d = D.loc[ix]
    dd = d.date.to_numpy()
    ud, inv = np.unique(dd, return_inverse=True)
    sb, sf = np.bincount(inv, eb), np.bincount(inv, ef)
    bs = RNG.integers(0, len(ud), (NB, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    h = dd < np.datetime64(HALF)
    hv = [round(float((1 - ef[h].sum() / eb[h].sum()) * 100), 3), round(float((1 - ef[~h].sum() / eb[~h].sum()) * 100), 3)]
    o = {"n": int(len(ix)), "lift_pct": round(float((1 - ef.sum() / eb.sum()) * 100), 3),
         "ci": [round(float(np.percentile(r, 2.5)), 3), round(float(np.percentile(r, 97.5)), 3)], "halves": hv}
    o["pass"] = bool(o["ci"][0] > 0 and min(hv) > 0)
    return o


def run(name):
    t0 = time.time()
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    dates = pd.DatetimeIndex(pd.to_datetime([str(x) for x in z["dates"]]))
    S = len(dates)
    valid = z["valid"] & np.asarray(dates <= DATA_END)
    res = {"instrument": name, "sessions": int(valid.sum()), "horizons": {}}
    for h, hm in H.items():
        d = hm // 5
        y = z[f"y_{h}"].astype(np.float64)
        L = z[f"L_{h}"].astype(np.float64)
        K = np.full_like(y, np.nan)
        sp = np.full_like(y, np.nan)
        f = np.full_like(y, np.nan)
        K[2 * d:] = y[2 * d:] - 2 * y[d:-d] + y[:-2 * d]
        sp[d:] = y[d:] - y[:-d]
        f[:-d] = y[d:] - y[:-d]
        if h != "1d":                                   # intraday: the window must sit inside the session
            mk = np.tile(np.arange(PER), S)
            K[mk < 2 * d] = np.nan
            sp[mk < d] = np.nan
            f[mk + d >= PER] = np.nan
        Kx = declock(K.reshape(S, PER), valid)
        sx = declock(sp.reshape(S, PER), valid)
        fx = declock(f.reshape(S, PER), valid)
        pK = A3.trailing_pct(Kx.ravel(), valid).reshape(S, PER)
        ps = A3.trailing_pct(sx.ravel(), valid).reshape(S, PER)
        Lg, spg, fg = L.reshape(S, PER), sp.reshape(S, PER), f.reshape(S, PER)
        ss = np.where(valid & np.asarray(dates >= C1.FIRST_TEST - pd.DateOffset(years=3)))[0]
        SS, PP = np.repeat(ss, len(CP)), np.tile(CP, len(ss))
        D = pd.DataFrame({"s": SS, "p": PP, "Kx": Kx[SS, PP], "sx": sx[SS, PP], "fx": fx[SS, PP], "pK": pK[SS, PP], "ps": ps[SS, PP],
                          "L": Lg[SS, PP], "s_raw": spg[SS, PP], "f_raw": fg[SS, PP]}).dropna()
        D["date"] = dates[D.s.to_numpy()]
        D = D.reset_index(drop=True)
        T = D[D.date >= C1.FIRST_TEST]
        dd, dt = T.date.to_numpy(), T.date
        kd = np.clip((T.pK.to_numpy() * 10).astype(int), 0, 9)
        sd = np.clip((T.ps.to_numpy() * 3).astype(int), 0, 2)
        v = T.fx.to_numpy()
        top, bot = kd == 9, kd == 0
        out = {"rows": int(len(T)), "days": int(T.date.nunique()),
               "mean_excess_change_by_K_decile": [round(float(v[kd == k].mean()), 4) for k in range(10)],
               "A_top_minus_bottom": {}, "B_within_speed_tercile": {}, "turn": {}, "C_regression": {}}
        pt, ci = boot_diff(dd, top, bot, v)
        out["A_top_minus_bottom"] = {"diff": pt, "ci": ci, "halves": halves_diff(dt, top, bot, v),
                                     "pass": bool((ci[0] > 0 or ci[1] < 0) and None not in halves_diff(dt, top, bot, v)
                                                  and np.sign(halves_diff(dt, top, bot, v)[0]) == np.sign(halves_diff(dt, top, bot, v)[1]) == np.sign(pt))}
        for t in range(3):
            m = sd == t
            pt_t, ci_t = boot_diff(dd, top & m, bot & m, v)
            out["B_within_speed_tercile"][["falling", "flat", "rising"][t]] = {"diff": pt_t, "ci": ci_t, "n_top": int((top & m).sum()),
                                                                               "n_bottom": int((bot & m).sum()), "halves": halves_diff(dt, top & m, bot & m, v)}
        # turn rates: vol rising now (raw speed > 0) and falling next (raw f < 0), by K decile; and the reverse
        sr, fr = T.s_raw.to_numpy(), T.f_raw.to_numpy()
        for lab, now, nxt in (("rising_then_falls", sr > 0, fr < 0), ("falling_then_rises", sr < 0, fr > 0)):
            base = float(nxt[now].mean() * 100)
            out["turn"][lab] = {"unconditional_pct": round(base, 1),
                                "by_K_decile_pct": [round(float(nxt[now & (kd == k)].mean() * 100), 1) if (now & (kd == k)).sum() > 100 else None for k in range(10)]}
        # C: regression beyond level + speed, plus the shuffled-K placebo
        D["pK_shuf"] = D.pK.to_numpy().copy()
        for _, idx in D.groupby("p").indices.items():
            D.loc[D.index[idx], "pK_shuf"] = D.pK.to_numpy()[idx[RNG.permutation(len(idx))]]
        D["pKxs"] = (D.pK - 0.5) * (D.ps - 0.5)          # exploratory extra (not pre-registered): K read with the speed sign
        base = ["L", "ps"]
        for lab, full in (("K over level+speed", base + ["pK"]), ("shuffled K over level+speed (placebo)", base + ["pK_shuf"]),
                          ("EXPLORATORY K + K x speed over level+speed", base + ["pK", "pKxs"]),
                          ("K alone over clock", ["pK"]), ("speed alone over clock", ["ps"])):
            b = base if "level+speed" in lab else []
            ix, eb, ef = ols_oos(D, "fx", b, full) if b else ols_oos(D.assign(one=0.0), "fx", ["one"], full)
            out["C_regression"][lab] = sse_lift(D, ix, eb, ef)
        res["horizons"][h] = out
        a, b_ = out["A_top_minus_bottom"], out["C_regression"]["K over level+speed"]
        C1.log(f"  {name} D4 {h}: A top-bottom {a['diff']} {a['ci']} halves {a['halves']} | B {[(k, v_['diff']) for k, v_ in out['B_within_speed_tercile'].items()]} "
               f"| C {b_['lift_pct']} {b_['ci']} placebo {out['C_regression']['shuffled K over level+speed (placebo)']['lift_pct']}  {time.time() - t0:.0f}s")
    (TABLES / f"d4_second_derivative_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


if __name__ == "__main__":
    names = sys.argv[1:] or ["GOLD", "EURUSD", "NQ", "GBPUSD"]
    C1.LOG = open(C1.DATA / f"d4_second_derivative_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
