"""L1: expected change in vol at every horizon, 5 min to 4 weeks (C.OG 28/09 "from 1-5 min all the way to 1-4 weeks";
his pick 2026-12-01). Brief: book section 20 (owner go 2026-12-02). Information layer only: no trades, no costs.
Tool check. Review blocks only (test start < 2025-04-01); sealed blocks to l1_SEALED_<I>.json, unopened. Lockbox untouched.

Intraday H = 5 / 15 / 30 / 60 / 120 / 240 min: every 5-minute mark 07:00-20:00, inputs from minutes before the mark.
Multi-day N = 1 / 5 / 10 / 20 sessions: one reading per session at 22:00 London (session end), target = realised
variance of the next N sessions; inputs realised over the last 1 / 5 / 10 / 20 sessions and the forecaster's sigma^2 x N
(today's point-in-time sigma, known before the reading). Calibration samples whose target reaches into the test block,
and review samples whose target crosses 2025-04-01, are dropped.
Models (OLS, walk-forward 3-year calibration / 6-month test): M0 no change, M1 raw rate of change, M2 forecaster only,
M3 expected change (all inputs). Band: 10th-90th percentile of M3's calibration residuals around M3.
Reported: R^2 of the actual change vs M0 (pooled, per block), calibration by fifth of M3, band coverage by session and
vol regime, smoothness (step between readings / spread of the level).

  python scripts/vol-term-structure/l1_horizons.py [INSTR ...]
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
from common import NMIN, TABLES, save_json

SEAL = C3.SEAL
HI = (5, 15, 30, 60, 120, 240)
WIN = (5, 15, 30, 60, 120, 240)
HD = (1, 5, 10, 20)
MARKS = np.arange(420, 1201, 5)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def ols(A, y):
    return np.linalg.lstsq(A, y, rcond=None)[0]


def session_of(m):
    return np.where(m < 720, "London", np.where(m < 1020, "NY", "late"))


class Vol:
    def __init__(self, X, fc):
        self.S = S = len(X["dates"])
        r2 = X["r"] ** 2
        self.cs = np.concatenate([np.zeros((S, 1)), np.cumsum(r2, 1)], 1)
        day = r2.sum(1)
        self.ok = ok = X["valid"] & (X["present"].mean(1) >= 0.5)
        self.day = np.where(ok, day, np.nan)
        self.sig2 = (fc["pit_sig_daily"].to_numpy() / 100) ** 2
        dser = pd.Series(self.day)
        self.prev1 = dser.shift(1).to_numpy()
        self.prev5 = dser.shift(1).rolling(5, min_periods=3).mean().to_numpy()
        # vol regime: today's sigma as a percentile of the trailing 252 sessions (causal)
        s2 = pd.Series(self.sig2)
        self.regime = s2.rolling(253, min_periods=120).apply(lambda x: (x[:-1] < x[-1]).mean(), raw=True).to_numpy()
        self.share = {}
        for W in WIN:
            starts = np.arange(0, NMIN - W + 1, 5)
            nx = np.stack([self.cs[:, m + W] - self.cs[:, m] for m in starts], 1)
            self.share[W] = pd.DataFrame(np.where(ok[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)) \
                .shift(1).rolling(252, min_periods=120).mean().to_numpy()

    def rv(self, s, a, b):
        return self.cs[s, b] - self.cs[s, a]

    def fc(self, s, m, W):
        j = np.clip(m // 5, 0, self.share[W].shape[1] - 1)
        return self.sig2[s] * self.share[W][s, j]


def feats_intraday(V, s, m):
    out = {}
    lg = lambda x, fl: np.log(np.maximum(x, fl))
    floor = V.sig2[s] * 1e-4
    for W in WIN:
        a = np.maximum(m - W, 0)
        out[f"r{W}"] = lg(V.rv(s, a, m) * W / np.maximum(m - a, 1), floor * W / 60)
    out["d1"] = lg(V.prev1[s], floor * 20)
    out["d5"] = lg(V.prev5[s], floor * 20)
    out["lsig"] = np.log(V.sig2[s])
    for H in HI:
        out[f"fn{H}"] = lg(V.fc(s, m, H), floor * H / 60)
        out[f"fp{H}"] = lg(V.fc(s, np.maximum(m - H, 0), H), floor * H / 60)
        out[f"y{H}"] = np.where(m + H <= NMIN, lg(V.rv(s, m, np.minimum(m + H, NMIN)), floor * H / 60), np.nan)
        a2 = np.maximum(m - 2 * H, 0)
        out[f"rp{H}"] = lg(V.rv(s, a2, np.maximum(m - H, 0)) * H / np.maximum(np.maximum(m - H, 0) - a2, 1), floor * H / 60)
    return pd.DataFrame(out)


def design_intraday(F, H):
    last = F[f"r{H}"]
    chg = F[f"y{H}"] - last
    M1 = np.c_[np.ones(len(F)), last - F[f"rp{H}"]]
    M2 = np.c_[np.ones(len(F)), F[f"fn{H}"] - F[f"fp{H}"], F[f"fn{H}"] - last]
    cols = [f"r{W}" for W in WIN] + ["d1", "d5", "lsig", f"fn{H}", f"fp{H}"]
    M3 = np.c_[np.ones(len(F)), F[cols].to_numpy() - last.to_numpy()[:, None], F[f"fn{H}"] - F[f"fp{H}"]]
    return chg.to_numpy(), {"M1": M1, "M2": M2, "M3": M3}


def frame_daily(V, dates):
    """one row per session: realised mean daily variance over the last / next N sessions (log), forecaster."""
    d = pd.Series(V.day)
    D = pd.DataFrame({"s": np.arange(V.S), "date": dates})
    D["lsig"] = np.log(V.sig2)
    D["regime"] = V.regime
    for N in HD:
        D[f"b{N}"] = np.log(d.rolling(N, min_periods=max(1, int(0.6 * N))).mean().to_numpy())            # last N incl. today
        fwd = d[::-1].rolling(N, min_periods=max(1, int(0.6 * N))).mean()[::-1].shift(-1).to_numpy()      # next N
        D[f"y{N}"] = np.log(fwd)
        D[f"bp{N}"] = pd.Series(D[f"b{N}"]).shift(N).to_numpy()                                           # the N before
        D[f"end{N}"] = pd.Series(dates).shift(-N).to_numpy()                                              # last target date
    return D.replace([np.inf, -np.inf], np.nan)


def design_daily(F, N):
    last = F[f"b{N}"]
    chg = F[f"y{N}"] - last
    M1 = np.c_[np.ones(len(F)), last - F[f"bp{N}"]]
    M2 = np.c_[np.ones(len(F)), F["lsig"] - last]
    cols = [f"b{k}" for k in HD] + ["lsig"]
    M3 = np.c_[np.ones(len(F)), F[cols].to_numpy() - last.to_numpy()[:, None]]
    return chg.to_numpy(), {"M1": M1, "M2": M2, "M3": M3}


def walk(F, design, H, cal_ok, te_ok):
    """returns list of per-block dicts with y, predictions, band and tags."""
    out = []
    for c0, tb, t1 in C1.blocks():
        cal = F[(F.date >= c0) & (F.date < tb) & cal_ok(F, tb)]
        te = F[(F.date >= tb) & (F.date < t1) & te_ok(F, tb)]
        if len(cal) < 200 or len(te) < 30:
            continue
        yc, Mc = design(cal, H)
        yt, Mt = design(te, H)
        okc = np.isfinite(yc) & np.all([np.isfinite(M).all(1) for M in Mc.values()], 0)
        okt = np.isfinite(yt) & np.all([np.isfinite(M).all(1) for M in Mt.values()], 0)
        if okc.sum() < 200 or okt.sum() < 30:
            continue
        r = {"block": str(tb.date()), "sealed": tb >= SEAL, "y": yt[okt], "M0": np.zeros(okt.sum()),
             "te": te[okt]}
        for k in Mc:
            beta = ols(Mc[k][okc], yc[okc])
            r[k] = Mt[k][okt] @ beta
            if k == "M3":
                res = yc[okc] - Mc[k][okc] @ beta
                r["q10"], r["q90"] = np.quantile(res, 0.1), np.quantile(res, 0.9)
        out.append(r)
    return out


def r2(y, p):
    return float(1 - ((y - p) ** 2).sum() / (y ** 2).sum())


def summarise(blocks, tagcols, step_key):
    if not blocks:
        return None
    y = np.concatenate([b["y"] for b in blocks])
    P = {k: np.concatenate([b[k] for b in blocks]) for k in ("M1", "M2", "M3")}
    lo = np.concatenate([b["M3"] + b["q10"] for b in blocks])
    hi = np.concatenate([b["M3"] + b["q90"] for b in blocks])
    te = pd.concat([b["te"] for b in blocks], ignore_index=True)
    res = {"n": int(len(y)), "R2": {k: round(r2(y, P[k]), 4) for k in P},
           "per_block": [{"block": b["block"], **{k: round(r2(b["y"], b[k]), 4) for k in ("M1", "M2", "M3")}} for b in blocks]}
    res["blocks_M3_gt_M0"] = sum(x["M3"] > 0 for x in res["per_block"])
    res["blocks_M3_gt_M2"] = sum(x["M3"] > x["M2"] for x in res["per_block"])
    res["n_blocks"] = len(blocks)
    # calibration by fifth of M3
    q = np.quantile(P["M3"], [0.2, 0.4, 0.6, 0.8])
    f = np.searchsorted(q, P["M3"])
    res["calibration"] = [{"fifth": i + 1, "expected": round(float(P["M3"][f == i].mean()), 3),
                           "actual": round(float(y[f == i].mean()), 3), "n": int((f == i).sum())} for i in range(5)]
    inside = (y >= lo) & (y <= hi)
    res["band_cover"] = round(float(inside.mean()), 3)
    res["band_width"] = round(float((hi - lo).mean()), 3)
    reg = te["regime"].to_numpy()
    regname = np.where(reg < 1 / 3, "low", np.where(reg > 2 / 3, "high", "mid"))
    regname = np.where(np.isfinite(reg), regname, "na")
    res["band_by_regime"] = {g: round(float(inside[regname == g].mean()), 3) for g in ("low", "mid", "high") if (regname == g).sum() >= 30}
    res["actual_minus_expected_by_regime"] = {g: round(float((y - P["M3"])[regname == g].mean()), 3) for g in ("low", "mid", "high") if (regname == g).sum() >= 30}
    if "m" in te:
        sess = session_of(te["m"].to_numpy())
        res["band_by_session"] = {g: round(float(inside[sess == g].mean()), 3) for g in ("London", "NY", "late") if (sess == g).sum() >= 30}
        res["R2_M3_by_session"] = {g: round(r2(y[sess == g], P["M3"][sess == g]), 4) for g in ("London", "NY", "late") if (sess == g).sum() >= 30}
    # smoothness: step between consecutive readings / spread of the level
    sm = {}
    for k in ("M1", "M3"):
        D = pd.DataFrame({"g": te[step_key[0]].to_numpy(), "o": te[step_key[1]].to_numpy(), "v": P[k]}).sort_values(["g", "o"])
        st = D.groupby("g")["v"].diff() if step_key[0] != step_key[1] else D["v"].diff()
        sm[k] = round(float(st.std() / D["v"].std()), 3)
    res["step_over_level"] = sm
    return res


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    V = Vol(X, fc)
    good = np.where(X["valid"] & np.isfinite(V.sig2))[0]
    ss = np.repeat(good, len(MARKS)); mm = np.tile(MARKS, len(good))
    F = feats_intraday(V, ss, mm)
    F["s"], F["m"] = ss, mm
    F["date"] = X["dates"][ss]
    F["regime"] = V.regime[ss]
    log(f"  {name}: {len(F)} intraday marks  {time.time() - t0:.0f}s")
    out = {"instrument": name, "label": "L1 expected change in vol by horizon (tool check), all blocks (seal off: VTS_SEAL unset)",
           "review_until": str(SEAL.date()), "intraday": {}, "multiday": {}}
    sealed = {"instrument": name, "label": "L1 SEALED blocks: open once, for recorded picks only", "intraday": {}, "multiday": {}}
    every = lambda F_, tb: np.ones(len(F_), bool)
    for H in HI:
        bl = walk(F, design_intraday, H, every, every)
        out["intraday"][f"{H}m"] = summarise([b for b in bl if not b["sealed"]], None, ("s", "m"))
        sealed["intraday"][f"{H}m"] = summarise([b for b in bl if b["sealed"]], None, ("s", "m"))
        r = out["intraday"][f"{H}m"]
        log(f"    {H}m: R2 M1 {r['R2']['M1']:+.3f} M2 {r['R2']['M2']:+.3f} M3 {r['R2']['M3']:+.3f}  band {r['band_cover']}  {time.time() - t0:.0f}s")
    D = frame_daily(V, X["dates"])
    D = D[X["valid"] & np.isfinite(V.sig2)].reset_index(drop=True)
    for N in HD:
        endc = f"end{N}"
        cal_ok = lambda F_, tb, c=endc: pd.to_datetime(F_[c]) < tb
        te_ok = lambda F_, tb, c=endc: ~((F_.date < SEAL) & (pd.to_datetime(F_[c]) >= SEAL))
        D2 = D.copy(); D2["o"] = D2["s"]; D2["g"] = 0
        bl = walk(D2, design_daily, N, cal_ok, te_ok)
        lab = {1: "1d", 5: "1w", 10: "2w", 20: "4w"}[N]
        out["multiday"][lab] = summarise([b for b in bl if not b["sealed"]], None, ("g", "o"))
        sealed["multiday"][lab] = summarise([b for b in bl if b["sealed"]], None, ("g", "o"))
        r = out["multiday"][lab]
        log(f"    {lab}: R2 M1 {r['R2']['M1']:+.3f} M2 {r['R2']['M2']:+.3f} M3 {r['R2']['M3']:+.3f}  band {r['band_cover']}  n{r['n']}")
    save_json(out, TABLES / f"l1_horizons_{name}.json")
    save_json(sealed, TABLES / f"l1_SEALED_{name}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"l1_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"L1 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
