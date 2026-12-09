"""P2a-c: pre-positioning, round 2 (C.OG M7). Brief: book section 31 (owner go 2026-12-06). Market finding, exploratory.

Target = a vol burst ("breakout OR mean reversion"): the next 60 min's realised variance / (forecast daily variance x the
trailing time-of-day share of that hour) >= the 90th percentile of the same ratio over the previous 252 sessions. Burst
onset = a burst mark with no burst mark in the 60 min before. Grid: 5-min marks 07:00-20:00 London; inputs at mark m use
minutes < m only.
  P2a  the B2 signals (gap crossing 0.8, build-up onset, L1 expected change entering its top fifth) re-scored on burst
       onsets: precision within 0-60 and 15-60 min vs dummy marks (same minute, same L|1d tercile, signal off), day bootstrap.
  P2b  hazard: P(a burst onset within +15..+30 / +15..+60 / +15..+120 min) from marks with no burst in the last 60 min, every
       15 min. Base = hour + forecast size + scheduled release in the window (calendar to 2026-07-02; rows after it dropped).
       Full adds: vol level 5m-4w, gaps, compression (30m-1d gap < 0.2; 30-min range vs the 30 min before; minutes since
       the last burst), build-up, the L1 expected-change inputs (forecaster's expected change, its gap to the last hour; the fitted L1 value exists only out of sample). Logistic, walk-forward (C1 blocks), log-loss lift, day bootstrap.
  P2c  days ahead: P(a top-tenth range day, HL / p50 vs the previous 252 sessions, within sessions s+1..s+N), N = 1, 3, 5;
       and the lead version s+2..s+1+N. Base = forecast size + weekday + his ATR regime. Full adds compression (L|1d, L|1w,
       G|1d-4w at the day end, 5-day vs 20-day range) and, for NQ / GOLD / EURUSD, the implied premium (IV1 sources).
Pass (each test): lift interval clear of 0, > 0 in both halves (2023-10-01), on >= 2 of the core 4; P2b judged on the
+15-min-ahead windows, P2c needs the lead version too.

    VTS_LINES=qlike python scripts/vol-term-structure/p2_hazard.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import sys
import time

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import b1_resolution as B1
import b2_lead as B2
import c1_calibration as C1
import iv1_implied as IV
import l1_horizons as L1H
import u1_levels as U1
from common import CAL_END, NMIN, TABLES

MK = B2.MK
NM = len(MK)
HALF = pd.Timestamp("2023-10-01")
RNG = np.random.default_rng(20261206)
# VTS_P2_FIX=1 (owner go 2026-12-09, audit finding 2): P2b only, with the leak fixed and a strong control. The no-burst filter
# and the inputs use only burst windows FINISHED by the decision minute (a burst mark j' covers [m', m'+60), so it is known
# at mark j only if j' <= j - 12); 'since' (minutes since the last burst, which read unfinished windows) is dropped.
# Strong control = the old base + strong_ctrl.py; each family's add is scored on top of it. Writes p2_hazard_fix_<I>.json.
FIX = os.environ.get("VTS_P2_FIX") == "1"


def lift(y, pf, pb, dates):
    lf, lb = C1.ll_rows(pf, y), C1.ll_rows(pb, y)
    ud, inv = np.unique(dates, return_inverse=True)
    sf, sb = np.bincount(inv, lf), np.bincount(inv, lb)
    bs = RNG.integers(0, len(ud), (1000, len(ud)))
    r = (1 - sf[bs].sum(1) / sb[bs].sum(1)) * 100
    h1 = dates < np.datetime64(HALF)
    half = [round(float((1 - lf[h].sum() / lb[h].sum()) * 100), 2) if h.sum() > 50 else None for h in (h1, ~h1)]
    out = {"n": int(len(y)), "base_rate_pct": round(float(y.mean() * 100), 2),
           "lift_pct": round(float((1 - lf.sum() / lb.sum()) * 100), 2),
           "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)], "halves": half}
    out["pass"] = bool(out["ci"][0] > 0 and all(h is not None and h > 0 for h in half))
    return out


def walk(D, ycol, base, full):
    D = D.dropna(subset=base + full + [ycol]).copy()
    D[ycol] = D[ycol].astype(int)
    P = []
    for c0, t0, t1 in C1.blocks():
        cal, te = D[(D.date >= c0) & (D.date < t0)], D[(D.date >= t0) & (D.date < t1)]
        if len(te) < 20 or len(cal) < 300 or cal[ycol].nunique() < 2:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        if len(tr) < 100 or len(va) < 50 or tr[ycol].nunique() < 2:
            continue
        res = {}
        for tag, cols in (("full", base + full), ("base", base)):
            best = min(C1.CS, key=lambda C: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), C, 2, len(base)),
                                                       va[ycol].to_numpy().astype(int)).mean())
            res[tag] = C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, 2, len(base))
        P.append((te[ycol].to_numpy().astype(int), res["full"], res["base"], te.date.to_numpy()))
    if not P:
        return None
    y = np.concatenate([p[0] for p in P])
    return lift(y, np.concatenate([p[1] for p in P]), np.concatenate([p[2] for p in P]), np.concatenate([p[3] for p in P]))


def run(name):
    t0 = time.time()
    X = C1.features(name)
    X["name"] = name
    fc = U1.lines(name, X["dates"])
    dates = X["dates"]
    S = len(dates)
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    r = X["r"]
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    ok = X["valid"] & (X["present"].mean(1) >= 0.5)
    good = ok & np.isfinite(op) & np.isfinite(sig)
    nx = np.stack([cps[:, m + 60] - cps[:, m] for m in range(0, NMIN - 59, 5)], 1)
    SH = pd.DataFrame(np.where(ok[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
        .rolling(252, min_periods=120).mean().to_numpy()
    # ---- burst target
    Z = np.full((S, NM), np.nan)
    for j, m in enumerate(MK):
        if m + 60 > NMIN:
            continue
        Z[:, j] = (cps[:, m + 60] - cps[:, m]) / (sig ** 2 * SH[:, min(m // 5, SH.shape[1] - 1)])
    Z[~good] = np.nan
    thr = B2.trailing_q(Z, 0.9)
    burst = (Z >= thr[:, None]) & np.isfinite(Z)
    onset = burst.copy()
    for j in range(NM):
        onset[:, j] &= ~burst[:, max(0, j - 12):j].any(1)
    inT = (dates >= C1.FIRST_TEST) & good & np.isfinite(thr)
    res = {"instrument": name, "onsets": int(onset[inT].sum()), "P2a": {}, "P2b": {}, "P2c": {}}
    # ---- signals (as B2)
    bix = np.array([C1.b_of(m) for m in MK])
    Gf = X["F"]["G|30m-1d"].reshape(S, -1)
    G, Gp = Gf[:, bix], Gf[:, bix - 1]
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    BU = z["build_30m-1d"].reshape(S, -1)
    bu, bup = BU[:, bix], BU[:, bix - 1]
    V = L1H.Vol(X, fc)
    gs = np.where(X["valid"] & np.isfinite(V.sig2))[0]
    ss, mm = np.repeat(gs, NM), np.tile(MK, len(gs))
    F = L1H.feats_intraday(V, ss, mm)
    F["s"], F["m"], F["date"] = ss, mm, dates[ss]
    every = lambda F_, tb: np.ones(len(F_), bool)
    PR = np.full((S, NM), np.nan)
    for blk in L1H.walk(F, L1H.design_intraday, 60, every, every):
        te = blk["te"]
        PR[te["s"].to_numpy(), (te["m"].to_numpy() - 420) // 5] = blk["M3"]
    ECA = np.full((S, NM), np.nan)          # forecaster's expected change over the next hour (L1 M2 inputs), every period
    ECB = np.full((S, NM), np.nan)
    ECA[F["s"].to_numpy(), (F["m"].to_numpy() - 420) // 5] = (F["fn60"] - F["fp60"]).to_numpy()
    ECB[F["s"].to_numpy(), (F["m"].to_numpy() - 420) // 5] = (F["fn60"] - F["r60"]).to_numpy()
    del F
    t80 = B2.trailing_q(PR, 0.8, nmin=60)
    top = PR >= t80[:, None]
    sigs = {"gap": (Gp < 0.8) & (G >= 0.8), "build": (bup < 0.5) & (bu >= 0.5),
            "expchg": top & ~np.concatenate([np.zeros((S, 1), bool), top[:, :-1]], 1)}
    C1.log(f"  {name} P2: onsets {res['onsets']}  {time.time() - t0:.0f}s")
    # ---- P2a
    L1d = X["F"]["L|1d"].reshape(S, -1)[:, bix]
    terc = np.where(L1d < 1 / 3, 0, np.where(L1d > 2 / 3, 2, 1))
    for lo_k, tag in (() if FIX else ((0, "0-60m"), (3, "15-60m"))):
        fut = np.zeros_like(onset)
        for k in range(lo_k, 13):
            fut[:, :NM - k] |= onset[:, k:]
        for nm, Fs in sigs.items():
            Fs = Fs & inT[:, None]
            fs, fj = np.where(Fs)
            y = fut[fs, fj].astype(float)
            ps = np.full(len(fs), np.nan)
            pool = {}
            cand = np.where(inT)[0]
            for i, (s, j) in enumerate(zip(fs, fj)):
                key = (j, terc[s, j])
                if key not in pool:
                    pool[key] = cand[(terc[cand, j] == terc[s, j]) & ~Fs[cand, j]]
                c = pool[key]
                if len(c):
                    ps[i] = fut[c[RNG.integers(len(c))], j]
            okp = np.isfinite(ps)
            diff = y[okp] - ps[okp]
            dd = dates[fs[okp]]
            ud, inv = np.unique(dd, return_inverse=True)
            sd, cn = np.bincount(inv, diff), np.bincount(inv)
            bs = RNG.integers(0, len(ud), (1000, len(ud)))
            bt = sd[bs].sum(1) / cn[bs].sum(1) * 100
            hh = np.asarray(dd < np.datetime64(HALF))
            o = {"firings": int(len(fs)), "precision_pct": round(float(y.mean() * 100), 1), "dummy_pct": round(float(np.nanmean(ps) * 100), 1),
                 "lift_pp": round(float(diff.mean() * 100), 2), "ci": [round(float(np.percentile(bt, 2.5)), 2), round(float(np.percentile(bt, 97.5)), 2)],
                 "halves_pp": [round(float(diff[hh].mean() * 100), 2), round(float(diff[~hh].mean() * 100), 2)]}
            o["pass"] = bool(o["ci"][0] > 0 and min(o["halves_pp"]) > 0)
            res["P2a"][f"{nm}|{tag}"] = o
            C1.log(f"    {name} P2a {nm} {tag}: {o}")
    # ---- P2b hazard
    rel = B1.releases(name, dates)
    rows = []
    hmax = np.fmax.accumulate(np.where(np.isnan(X["hi"]), -np.inf, X["hi"]), 1)
    for s in np.where(inT | ((dates >= C1.FIRST_TEST - pd.DateOffset(years=3)) & good & np.isfinite(thr)))[0]:
        if dates[s] > CAL_END:
            continue
        last_b = -10 ** 6
        for j in range(NM):
            if burst[s, j]:
                last_b = j
            if j % 3 or j + 24 >= NM:
                continue
            if (burst[s, max(0, j - 24):max(0, j - 11)].any() if FIX else burst[s, max(0, j - 12):j].any()):
                continue
            m = MK[j]
            b = bix[j]
            seg1, seg0 = slice(m - 30, m), slice(m - 60, m - 30)
            with np.errstate(all="ignore"):
                r1_ = np.nanmax(X["hi"][s, seg1]) - np.nanmin(X["lo"][s, seg1])
                r0_ = np.nanmax(X["hi"][s, seg0]) - np.nanmin(X["lo"][s, seg0])
            rm = rel[s]
            row = {"date": dates[s], "s": s, "m": m, "lsig": np.log(sig[s]),
                   "nr": np.log(r1_ / r0_) if r1_ > 0 and r0_ > 0 else np.nan,
                   "since": np.log1p((j - last_b) * 5 if last_b > -10 ** 5 else 600),
                   "comp": float(G[s, j] < 0.2) if np.isfinite(G[s, j]) else np.nan,
                   "bu": bu[s, j], "eca": ECA[s, j], "ecb": ECB[s, j]}
            for k in ("L|5m", "L|30m", "L|2h", "L|1d", "L|1w", "G|5m-2h", "G|30m-1d", "G|2h-1w", "G|1d-4w"):
                row[k] = X["F"][k].reshape(S, -1)[s, b]
            for h in (30, 60, 120):
                row[f"rel{h}"] = float(((rm >= m + 15) & (rm < m + h)).any())
                row[f"y{h}"] = int(onset[s, j + 3:j + h // 5 + 1].any())
            rows.append(row)
    D = pd.DataFrame(rows).replace([np.inf, -np.inf], np.nan)
    hr = (D["m"] // 60).clip(7, 19)
    for h in range(8, 20):
        D[f"hr_{h}"] = (hr == h).astype(float)
    hrs = [f"hr_{h}" for h in range(8, 20)]
    full = ["L|5m", "L|30m", "L|2h", "L|1d", "L|1w", "G|5m-2h", "G|30m-1d", "G|2h-1w", "G|1d-4w", "nr", "since", "comp", "bu", "eca", "ecb"]
    if FIX:
        import strong_ctrl as SC
        ST = SC.Strong(name, X, sig, tod_from=420, tod_to=1200)
        S2 = ST.at(D["s"].to_numpy(), D["m"].to_numpy())
        for c in ST.cols:
            D[c] = S2[c].to_numpy()
        D = D.replace([np.inf, -np.inf], np.nan)
        fam = {"level": ["L|5m", "L|30m", "L|2h", "L|1d", "L|1w"], "gaps": ["G|5m-2h", "G|30m-1d", "G|2h-1w", "G|1d-4w"],
               "compression": ["nr", "comp"], "build_up": ["bu"], "expected_change": ["eca", "ecb"]}
        allf = [c for v in fam.values() for c in v]
        for h in (30, 60, 120):
            weak = ["lsig", f"rel{h}"] + hrs
            strong = ["lsig", f"rel{h}"] + ST.cols
            need = sorted(set(weak + strong + allf))
            Dh = D.dropna(subset=need + [f"y{h}"])
            o = {"weak: all families over weak control": walk(Dh, f"y{h}", weak, allf),
                 "strong control over weak control": walk(Dh, f"y{h}", weak, [c for c in strong if c not in weak]),
                 "strong + all families": walk(Dh, f"y{h}", strong, allf)}
            for k, v in fam.items():
                o[f"strong + {k}"] = walk(Dh, f"y{h}", strong, v)
            res["P2b"][f"+15..+{h}m"] = o
            for k, v in o.items():
                C1.log(f"    {name} P2b-fix +15..+{h}m {k}: {v}")
        res["fix"] = "no-burst filter and inputs on finished windows only; since dropped; strong control (strong_ctrl.py)"
        (TABLES / f"p2_hazard_fix_{name}.json").write_text(json.dumps(res, indent=1, default=float), encoding="utf-8")
        C1.log(f"  {name} P2b-fix done {time.time() - t0:.0f}s")
        return
    for h in (30, 60, 120):
        o = walk(D, f"y{h}", ["lsig", f"rel{h}"] + hrs, full)
        res["P2b"][f"+15..+{h}m"] = o
        C1.log(f"    {name} P2b +15..+{h}m: {o}")
    # ---- P2c days ahead
    ratio = ((hmax[:, -1] - np.fmin.accumulate(np.where(np.isnan(X["lo"]), np.inf, X["lo"]), 1)[:, -1]) / op * 100) / fc["pit_hl_p50"].to_numpy()
    ratio[~good] = np.nan
    rq = pd.Series(ratio).shift(1).rolling(252, min_periods=120).quantile(0.9).to_numpy()
    big = (ratio >= rq).astype(float)
    big[~np.isfinite(ratio) | ~np.isfinite(rq)] = np.nan
    bigS = pd.Series(big)
    Dd = pd.DataFrame({"date": dates, "lsig": np.log(sig)})
    for N in (1, 3, 5):
        fw = pd.concat([bigS.shift(-k) for k in range(1, N + 1)], axis=1)
        Dd[f"y{N}"] = np.where(fw.notna().all(1), (fw.max(1) > 0).astype(float), np.nan)
        fw2 = pd.concat([bigS.shift(-k) for k in range(2, N + 2)], axis=1)
        Dd[f"ylead{N}"] = np.where(fw2.notna().all(1), (fw2.max(1) > 0).astype(float), np.nan)
    last_b = PER = None
    eod = X["F"]["L|1d"].reshape(S, -1).shape[1] - 1
    for k in ("L|1d", "L|1w", "G|1d-4w"):
        Dd[k] = X["F"][k].reshape(S, -1)[:, eod]
    rngd = pd.Series(np.where(good, (hmax[:, -1] - np.fmin.accumulate(np.where(np.isnan(X["lo"]), np.inf, X["lo"]), 1)[:, -1]) / op, np.nan))
    Dd["r5_20"] = np.log(rngd.rolling(5, min_periods=3).mean() / rngd.rolling(20, min_periods=12).mean())
    atr = rngd.rolling(14, min_periods=10).mean()
    p = atr.rolling(253, min_periods=200).apply(lambda x: (x[:-1] < x[-1]).mean(), raw=True)
    Dd["reg_calm"], Dd["reg_high"] = (p < 0.25).astype(float), (p > 0.75).astype(float)
    for d in range(4):
        Dd[f"wd{d}"] = (pd.DatetimeIndex(dates).dayofweek == d).astype(float)
    fullc = ["L|1d", "L|1w", "G|1d-4w", "r5_20"]
    if name in IV.SRC:
        Dd["liv"] = IV.iv(name).reindex(pd.DatetimeIndex(dates)).to_numpy()
        Dd["vrp"] = Dd["liv"] - 2 * Dd["lsig"]
        fullc += ["liv", "vrp"]
    Dd = Dd[good].replace([np.inf, -np.inf], np.nan)
    basec = ["lsig", "reg_calm", "reg_high", "wd0", "wd1", "wd2", "wd3"]
    for N in (1, 3, 5):
        for tag in ("y", "ylead"):
            o = walk(Dd, f"{tag}{N}", basec, fullc)
            res["P2c"][f"{tag}{N}"] = o
            C1.log(f"    {name} P2c {tag}{N}: {o}")
    (TABLES / f"p2_hazard_{name}.json").write_text(json.dumps(res, indent=1, default=float), encoding="utf-8")
    C1.log(f"  {name} P2 done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"p2{'_fix' if FIX else ''}_{'_'.join(names)}.log", "a", encoding="utf-8")
    for n in names:
        run(n)
