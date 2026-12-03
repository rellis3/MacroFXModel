"""S1: the shared vol state, layers 1-6 (C.OG 28/09; owner go 2026-12-02). Book section 21. Tool check.
All blocks 2020-10 to 2026-12-01 (analysis shows everything; lockbox untouched, not on this machine).

Variables, all point-in-time:
  EC   L1's expected change (M3: realised 5m-5d, forecaster sigma^2, forecaster time-of-day shape)
  LR   vol vs its long-run level: log(sigma^2 / mean daily variance of the previous 252 sessions)
  REG  3-state Gaussian HMM on log daily realised variance, fitted per calibration window, filtered forward only:
       P(calm), P(stressed) for today given data to yesterday's close
  FE   forecast error: log(realised / forecast) yesterday, mean of the last 5, and today so far
  JMP  jumps: |1-min return| > 5x the forecaster's expected per-minute sigma; intensity (jumps per session, last 20),
       jump share of variance (last 5), jumps so far today, a jump in the last 30 minutes
Tests: band per session x regime cell; incremental out-of-sample R^2 of the next-H vol change on top of EC
(H = 60, 240 min intraday; 1 / 5 sessions at the session end), each group added, all, all minus each; touch minutes;
correlations.

  python scripts/vol-term-structure/s1_shared_state.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time
import warnings

import numpy as np
import pandas as pd
from hmmlearn.hmm import GaussianHMM

import c1_calibration as C1
import c3_sweep as C3
import l1_horizons as L1
from common import NMIN, TABLES, save_json

warnings.filterwarnings("ignore")
HI = (60, 240)
HD = (1, 5)
JK = 5.0
REVIEW_END = pd.Timestamp("2025-04-01")      # only used to report the two periods side by side
LOG = None
GROUPS = {"LR": ["lr"], "REG": ["p_calm", "p_stress"], "FE": ["fe1", "fe5", "fe_today"],
          "JMP": ["jint20", "jv5", "j_today", "j_recent"]}
GROUPS_D = {"LR": ["lr"], "REG": ["p_calm", "p_stress"], "FE": ["fe1", "fe5"], "JMP": ["jint20", "jv5"]}


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def ols(A, y):
    return np.linalg.lstsq(A, y, rcond=None)[0]


def r2(y, p):
    return float(1 - ((y - p) ** 2).sum() / (y ** 2).sum())


class State:
    """daily and intraday shared-state inputs (everything except the HMM, which is fitted per block)."""

    def __init__(self, X, V):
        S = V.S
        r = X["r"]
        day = V.day
        d = pd.Series(day)
        self.m252 = d.shift(1).rolling(252, min_periods=120).mean().to_numpy()
        self.lr = np.log(V.sig2 / self.m252)
        fe_d = np.log(day / V.sig2)                                             # today's full-session error
        self.fe_d = fe_d
        fes = pd.Series(fe_d)
        self.fe1 = fes.shift(1).to_numpy()
        self.fe5 = fes.shift(1).rolling(5, min_periods=3).mean().to_numpy()
        # expected share of the day's variance done by each 5-minute mark (trailing 252, causal)
        marks = np.arange(0, NMIN + 1, 5)
        frac = np.stack([V.cs[:, m] for m in marks], 1) / np.where(day > 0, day, np.nan)[:, None]
        self.cumshare = pd.DataFrame(frac).shift(1).rolling(252, min_periods=120).mean().to_numpy()
        # jumps: per-minute expected variance from the forecaster's 5-minute share
        sh5 = V.share[5]                                                        # S x (NMIN/5 - ...)
        j = np.clip(np.arange(NMIN) // 5, 0, sh5.shape[1] - 1)
        ev = V.sig2[:, None] * sh5[:, j] / 5
        flag = (r ** 2 > (JK ** 2) * ev) & np.isfinite(ev) & (r != 0)
        self.flag = flag
        self.jcs = np.concatenate([np.zeros((S, 1)), np.cumsum(flag, 1)], 1)
        jd = np.where(V.ok, flag.sum(1), np.nan)
        jvar = np.where(V.ok, (np.where(flag, r ** 2, 0)).sum(1) / np.where(day > 0, day, np.nan), np.nan)
        self.jd, self.jvar = jd, jvar
        self.jint20 = pd.Series(jd).shift(1).rolling(20, min_periods=10).mean().to_numpy()
        self.jv5 = pd.Series(jvar).shift(1).rolling(5, min_periods=3).mean().to_numpy()
        self.jint20_d = pd.Series(jd).rolling(20, min_periods=10).mean().to_numpy()   # incl. today (session-end reading)
        self.jv5_d = pd.Series(jvar).rolling(5, min_periods=3).mean().to_numpy()
        self.fe5_d = fes.rolling(5, min_periods=3).mean().to_numpy()
        self.lr_d = np.log(day / self.m252)                                     # session-end: today's realised vs long run


def intraday(V, St, s, m):
    F = L1.feats_intraday(V, s, m)
    F["lr"] = St.lr[s]
    F["fe1"], F["fe5"] = St.fe1[s], St.fe5[s]
    cum = V.cs[s, m]
    ex = V.sig2[s] * St.cumshare[s, m // 5]
    F["fe_today"] = np.log(np.maximum(cum, 1e-14) / np.where(ex > 0, ex, np.nan))
    F["jint20"], F["jv5"] = St.jint20[s], St.jv5[s]
    F["j_today"] = St.jcs[s, m]
    F["j_recent"] = (St.jcs[s, m] - St.jcs[s, np.maximum(m - 30, 0)] > 0).astype(float)
    return F


def hmm_probs(V, cal_idx, all_idx):
    """fit on calibration sessions; forward-filtered P(state) for every session in all_idx (ordered).
    returns prior (given data to the previous session) and filtered (given data to this session), states by mean."""
    x = np.log(V.day[cal_idx])
    x = x[np.isfinite(x)].reshape(-1, 1)
    best = None
    for seed in (1, 2, 3):
        m = GaussianHMM(3, covariance_type="diag", n_iter=200, random_state=seed, tol=1e-4)
        m.fit(x)
        sc = m.score(x)
        if best is None or sc > best[0]:
            best = (sc, m)
    m = best[1]
    order = np.argsort(m.means_.ravel())
    mu = m.means_.ravel()[order]
    sd = np.sqrt(np.array([m.covars_[i].ravel()[0] for i in order]))
    A = m.transmat_[np.ix_(order, order)]
    pi = m.startprob_[order]
    obs = np.log(V.day[all_idx])
    prior = np.zeros((len(all_idx), 3)); filt = np.zeros((len(all_idx), 3))
    a = pi
    for t, o in enumerate(obs):
        p = a if t == 0 else filt[t - 1] @ A
        prior[t] = p
        if np.isfinite(o):
            lik = np.exp(-0.5 * ((o - mu) / sd) ** 2) / sd
            f = p * lik
            f = f / f.sum() if f.sum() > 0 else p
        else:
            f = p
        filt[t] = f
    return prior, filt, {"mean_logvar": mu.round(3).tolist(), "stay_prob": np.diag(A).round(3).tolist()}


def score(blocks, tag_sets):
    """blocks: list of dicts with y, preds per model name, date. returns pooled R2 and per-block gains vs EC."""
    y = np.concatenate([b["y"] for b in blocks])
    out = {}
    for k in tag_sets:
        p = np.concatenate([b[k] for b in blocks])
        out[k] = {"R2": round(r2(y, p), 4)}
    base = np.array([r2(b["y"], b["EC"]) for b in blocks])
    for k in tag_sets:
        g = np.array([r2(b["y"], b[k]) for b in blocks]) - base
        out[k]["gain_pts"] = round(100 * (out[k]["R2"] - out["EC"]["R2"]), 2)
        out[k]["blocks_gain"] = int((g > 0).sum())
        out[k]["n_blocks"] = len(blocks)
    out["n"] = int(len(y))
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    V = L1.Vol(X, fc)
    St = State(X, V)
    dates = X["dates"]
    good = np.where(X["valid"] & np.isfinite(V.sig2) & np.isfinite(fc["pit_oh_p50"].to_numpy()))[0]
    ss = np.repeat(good, len(L1.MARKS)); mm = np.tile(L1.MARKS, len(good))
    F = intraday(V, St, ss, mm)
    F["s"], F["m"], F["date"] = ss, mm, dates[ss]
    F["regime"] = V.regime[ss]
    F["sess"] = L1.session_of(mm)
    # first touches of HL p50 / p75 (each side), 07:00-20:00
    hi, lo = X["hi"], X["lo"]
    op = fc["open"].to_numpy()
    Lv = {(k, p): fc[f"pit_{k}_{p}"].to_numpy() / 100 for k in ("oh", "ol") for p in ("p50", "p75")}
    T = []
    for s in good:
        Hs = np.where(np.isfinite(hi[s]), hi[s], -np.inf); Ls = np.where(np.isfinite(lo[s]), lo[s], np.inf)
        for side, key in ((1, "oh"), (-1, "ol")):
            for p in ("p50", "p75"):
                line = op[s] * (1 + side * Lv[(key, p)][s])
                hit = (Hs >= line) if side > 0 else (Ls <= line)
                if hit.any():
                    m = int(np.argmax(hit))
                    if 420 <= m <= 1200:
                        T.append((s, m))
    T = np.array(T)
    FT = intraday(V, St, T[:, 0], T[:, 1])
    FT["s"], FT["m"], FT["date"] = T[:, 0], T[:, 1], dates[T[:, 0]]
    # session-end frame
    D = L1.frame_daily(V, dates)
    D["lr"], D["fe1"], D["fe5"] = St.lr_d, St.fe_d, St.fe5_d
    D["jint20"], D["jv5"] = St.jint20_d, St.jv5_d
    D = D.iloc[good].reset_index(drop=True)
    log(f"  {name}: {len(F)} marks, {len(FT)} touches, {len(D)} sessions  {time.time() - t0:.0f}s")

    res = {"intraday": {H: [] for H in HI}, "touch": {H: [] for H in HI}, "daily": {N: [] for N in HD}}
    band_rows = []
    hmm_info = {}
    allc = sum(GROUPS.values(), [])
    for c0, tb, t1 in C1.blocks():
        cal_s = np.where((dates >= c0) & (dates < tb) & np.isfinite(V.day))[0]
        span = np.where((dates >= c0) & (dates < t1))[0]
        if len(cal_s) < 300:
            continue
        prior, filt, info = hmm_probs(V, cal_s, span)
        hmm_info[str(tb.date())] = info
        pc = pd.Series(prior[:, 0], index=span); ps = pd.Series(prior[:, 2], index=span)
        fcm = pd.Series(filt[:, 0], index=span); fsm = pd.Series(filt[:, 2], index=span)
        for Fr, prior_based in ((F, True), (FT, True), (D, False)):
            sidx = Fr["s"].to_numpy()
            inb = (Fr["date"] >= c0) & (Fr["date"] < t1)
            if prior_based:
                Fr.loc[inb, "p_calm"] = pc.reindex(sidx[inb]).to_numpy()
                Fr.loc[inb, "p_stress"] = ps.reindex(sidx[inb]).to_numpy()
            else:
                Fr.loc[inb, "p_calm"] = fcm.reindex(sidx[inb]).to_numpy()
                Fr.loc[inb, "p_stress"] = fsm.reindex(sidx[inb]).to_numpy()
        # ---- intraday + touches
        cal = F[(F.date >= c0) & (F.date < tb)]
        te = F[(F.date >= tb) & (F.date < t1)]
        tt = FT[(FT.date >= tb) & (FT.date < t1)]
        for H in HI:
            yc, Mc = L1.design_intraday(cal, H)
            yt, Mt = L1.design_intraday(te, H)
            yT, MT = L1.design_intraday(tt, H)
            base_c, base_t, base_T = Mc["M3"], Mt["M3"], MT["M3"]
            sets = {"EC": []}
            for g, cols in GROUPS.items():
                sets[f"+{g}"] = cols
            sets["ALL"] = allc
            for g, cols in GROUPS.items():
                sets[f"ALL-{g}"] = [c for c in allc if c not in cols]
            okc = np.isfinite(yc) & np.isfinite(base_c).all(1) & np.isfinite(cal[allc].to_numpy()).all(1)
            okt = np.isfinite(yt) & np.isfinite(base_t).all(1) & np.isfinite(te[allc].to_numpy()).all(1)
            okT = np.isfinite(yT) & np.isfinite(base_T).all(1) & np.isfinite(tt[allc].to_numpy()).all(1)
            if okc.sum() < 2000 or okt.sum() < 200:
                continue
            bi = {"y": yt[okt], "date": te["date"].to_numpy()[okt]}
            bT = {"y": yT[okT]}
            for k, cols in sets.items():
                Ac = np.c_[base_c, cal[cols].to_numpy()] if cols else base_c
                At = np.c_[base_t, te[cols].to_numpy()] if cols else base_t
                AT = np.c_[base_T, tt[cols].to_numpy()] if cols else base_T
                beta = ols(Ac[okc], yc[okc])
                bi[k] = At[okt] @ beta
                bT[k] = AT[okT] @ beta
                if k in ("EC", "ALL") and H == 60:
                    resid = yc[okc] - Ac[okc] @ beta
                    regc = cal["regime"].to_numpy()[okc]; sesc = cal["sess"].to_numpy()[okc]
                    rt = te["regime"].to_numpy()[okt]; st_ = te["sess"].to_numpy()[okt]
                    tc = lambda r: np.where(~np.isfinite(r), "na", np.where(r < 1 / 3, "low", np.where(r > 2 / 3, "high", "mid")))
                    rc, rtt = tc(regc), tc(rt)
                    q10, q90 = np.quantile(resid, [0.1, 0.9])
                    e = bi["y"] - bi[k]
                    for se in ("London", "NY", "late"):
                        for rg in ("low", "mid", "high"):
                            mc = (sesc == se) & (rc == rg); mt = (st_ == se) & (rtt == rg)
                            if mc.sum() < 200 or mt.sum() < 30:
                                continue
                            c10, c90 = np.quantile(resid[mc], [0.1, 0.9])
                            band_rows.append({"model": k, "block": str(tb.date()), "sess": se, "regime": rg, "n": int(mt.sum()),
                                              "in_one": int(((e[mt] >= q10) & (e[mt] <= q90)).sum()),
                                              "in_cell": int(((e[mt] >= c10) & (e[mt] <= c90)).sum()),
                                              "w_one": float(q90 - q10), "w_cell": float(c90 - c10)})
            res["intraday"][H].append(bi)
            res["touch"][H].append(bT)
        # ---- session end
        cald = D[(D.date >= c0) & (D.date < tb) & (pd.to_datetime(D[f"end{max(HD)}"]) < tb)]
        ted = D[(D.date >= tb) & (D.date < t1)]
        allcd = sum(GROUPS_D.values(), [])
        for N in HD:
            yc, Mc = L1.design_daily(cald, N)
            yt, Mt = L1.design_daily(ted, N)
            okc = np.isfinite(yc) & np.isfinite(Mc["M3"]).all(1) & np.isfinite(cald[allcd].to_numpy()).all(1)
            okt = np.isfinite(yt) & np.isfinite(Mt["M3"]).all(1) & np.isfinite(ted[allcd].to_numpy()).all(1)
            if okc.sum() < 200 or okt.sum() < 30:
                continue
            bd = {"y": yt[okt]}
            sets = {"EC": []}
            for g, cols in GROUPS_D.items():
                sets[f"+{g}"] = cols
            sets["ALL"] = allcd
            for g, cols in GROUPS_D.items():
                sets[f"ALL-{g}"] = [c for c in allcd if c not in cols]
            for k, cols in sets.items():
                Ac = np.c_[Mc["M3"], cald[cols].to_numpy()] if cols else Mc["M3"]
                At = np.c_[Mt["M3"], ted[cols].to_numpy()] if cols else Mt["M3"]
                bd[k] = At[okt] @ ols(Ac[okc], yc[okc])
            res["daily"][N].append(bd)
        log(f"    block {tb.date()} done {time.time() - t0:.0f}s")

    keys = ["EC"] + [f"+{g}" for g in GROUPS] + ["ALL"] + [f"ALL-{g}" for g in GROUPS]
    out = {"instrument": name, "label": "S1 shared vol state (tool check), all blocks 2020-10 to 2026-12-01",
           "hmm": hmm_info, "intraday": {}, "touch": {}, "daily": {}, "since_2025_04": {}}
    for H in HI:
        out["intraday"][f"{H}m"] = score(res["intraday"][H], keys)
        out["touch"][f"{H}m"] = score(res["touch"][H], keys)
        late = [b for b in res["intraday"][H] if b["date"].min() >= np.datetime64(REVIEW_END)]
        if late:
            out["since_2025_04"][f"{H}m"] = score(late, keys)
    for N in HD:
        out["daily"][{1: "1d", 5: "1w"}[N]] = score(res["daily"][N], keys)
    B = pd.DataFrame(band_rows)
    bt = {}
    for k in ("EC", "ALL"):
        g = B[B.model == k].groupby(["sess", "regime"])[["n", "in_one", "in_cell", "w_one", "w_cell"]].agg(
            {"n": "sum", "in_one": "sum", "in_cell": "sum", "w_one": "mean", "w_cell": "mean"})
        bt[k] = [{"sess": s, "regime": r, "n": int(v.n), "cover_one_band": round(v.in_one / v.n, 3),
                  "cover_cell_band": round(v.in_cell / v.n, 3), "width_one": round(v.w_one, 3), "width_cell": round(v.w_cell, 3)}
                 for (s, r), v in g.iterrows()]
    out["band_60m"] = bt
    cc = ["lr", "p_calm", "p_stress", "fe1", "fe5", "fe_today", "jint20", "jv5", "j_today", "r60", "lsig"]
    C = F[cc].replace([np.inf, -np.inf], np.nan).dropna().corr().round(2)
    out["corr"] = {"cols": cc, "m": C.to_numpy().tolist()}
    out["jumps_per_session"] = round(float(np.nanmean(St.jd)), 2)
    out["jump_var_share"] = round(float(np.nanmean(St.jvar)), 3)
    save_json(out, TABLES / f"s1_shared_state_{name}.json")
    for H in HI:
        o = out["intraday"][f"{H}m"]; t = out["touch"][f"{H}m"]
        log(f"  {name} {H}m: EC {o['EC']['R2']:+.3f} | " + " ".join(f"{k} {o[k]['gain_pts']:+.2f}({o[k]['blocks_gain']}/{o[k]['n_blocks']})" for k in keys[1:])
            + f" || touch EC {t['EC']['R2']:+.3f} ALL {t['ALL']['gain_pts']:+.2f}")
    for N in ("1d", "1w"):
        o = out["daily"][N]
        log(f"  {name} {N}: EC {o['EC']['R2']:+.3f} | " + " ".join(f"{k} {o[k]['gain_pts']:+.2f}({o[k]['blocks_gain']}/{o[k]['n_blocks']})" for k in keys[1:]))
    log(f"  {name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"s1_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"S1 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
