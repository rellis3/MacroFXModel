"""B2: pre-positioning lead time (C.OG M7). Brief: book section 29 (owner go 2026-12-05). Market finding, exploratory.

"So you're potentially pre positioning before large breakouts or large mean reversion."

Start from the big moves and look back.
  Grid: 5-minute marks 07:00-20:00 London; a signal at mark m uses data up to minute m-1 only.
  Big move: |close(m+59) - close(m-1)| / sigma_60 >= the 90th percentile of the same measure over the previous 252
    sessions (sigma_60 = forecast daily sigma x sqrt(trailing share of daily variance in that hour) x price, so it is
    time-of-day adjusted). Onset = a big-move mark with no big-move mark in the 60 minutes before it.
  Signals (onset of each = the mark it switches on):
    gap     the 30m-1d short/long gap percentile crosses up through 0.8 (the C1 vol event)
    build   A3 build-up on 30m-1d (gap speed >= 0.8 while the gap is still < 0.8)
    expchg  L1 expected change in vol over the next hour (model M3, walk-forward) enters its top fifth (vs the
            previous 252 sessions of its own out-of-sample values)
  Per signal:
    recall     share of onsets with a signal firing 0-15 / 30 / 60 / 120 min before (firing at the onset mark = lead 0),
               against placebo marks (same minute, another session, no onset) -> recall lift
    precision  share of firings followed by an onset within 60 min (marks j .. j+12), against placebo marks at the
               same minute and L|1d tercile where the signal did not fire -> precision lift, day bootstrap, halves
    lead       for onsets with a firing within 120 min before: minutes from the LATEST firing to the onset (the
               conservative reading) and from the earliest.
  Pass (fixed before the run): precision lift interval clear of 0 and > 0 in both halves (split 2023-10-01), and
    median lead (latest firing) >= 15 min; the signal passes when that holds on >= 2 of the 4 CFDs.
Period: 2020-10 to the end of data (as B1; every day shown).

    VTS_LINES=qlike python scripts/vol-term-structure/b2_lead.py [INSTR ...]        (worktree cwd)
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

import c1_calibration as C1
import l1_horizons as L1H
import u1_levels as U1
from common import NMIN

TABLES = U1.TABLES
PER = NMIN // 5
MK = np.arange(420, 1201, 5)
NM = len(MK)
HALF = pd.Timestamp("2023-10-01")
RNG = np.random.default_rng(20261205)
WINDOWS = (15, 30, 60, 120)


def trailing_q(Z, q, n=252, nmin=120):
    out = np.full(Z.shape[0], np.nan)
    for s in range(Z.shape[0]):
        a = Z[max(0, s - n):s]
        a = a[np.isfinite(a)]
        if s >= nmin and len(a) > 500:
            out[s] = np.quantile(a, q)
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = U1.lines(name, X["dates"])
    S = len(X["dates"])
    op = fc["open"].to_numpy()
    sig = fc["pit_sig_daily"].to_numpy() / 100
    r = X["r"]
    r2 = r ** 2
    day = r2.sum(1)
    cps = np.cumsum(np.concatenate([np.zeros((S, 1)), r2], 1), 1)
    ok = X["valid"] & (X["present"].mean(1) >= 0.5)
    nx = np.stack([cps[:, m + 60] - cps[:, m] for m in range(0, NMIN - 59, 5)], 1)
    SH = pd.DataFrame(np.where(ok[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)).shift(1) \
        .rolling(252, min_periods=120).mean().to_numpy()
    clf = pd.DataFrame(X["cl"]).ffill(axis=1).to_numpy()
    good = ok & np.isfinite(op) & np.isfinite(sig)
    # --- big moves
    Z = np.full((S, NM), np.nan)
    for j, m in enumerate(MK):
        if m + 59 >= NMIN:
            continue
        s60 = sig * np.sqrt(SH[:, min(m // 5, SH.shape[1] - 1)])
        Z[:, j] = np.abs(clf[:, m + 59] - clf[:, m - 1]) / (s60 * clf[:, m - 1])
    Z[~good] = np.nan
    thr = trailing_q(Z, 0.9)
    big = (Z >= thr[:, None]) & np.isfinite(Z)
    onset = big.copy()
    for j in range(NM):
        onset[:, j] &= ~big[:, max(0, j - 12):j].any(1)
    # --- signals
    bix = np.array([C1.b_of(m) for m in MK])
    G = X["F"]["G|30m-1d"].reshape(S, PER)[:, bix]
    Gp = X["F"]["G|30m-1d"].reshape(S, PER)[:, bix - 1]
    z = np.load(C1.DATA / f"a3_canon_{name}.npz", allow_pickle=True)
    BU = z["build_30m-1d"].reshape(S, PER)
    bu, bup = BU[:, bix], BU[:, bix - 1]
    sigs = {"gap": (Gp < 0.8) & (G >= 0.8), "build": (bup < 0.5) & (bu >= 0.5)}
    # expected change (L1 M3, H = 60), walk-forward
    V = L1H.Vol(X, fc)
    gs = np.where(X["valid"] & np.isfinite(V.sig2))[0]
    ss, mm = np.repeat(gs, NM), np.tile(MK, len(gs))
    F = L1H.feats_intraday(V, ss, mm)
    F["s"], F["m"], F["date"] = ss, mm, X["dates"][ss]
    every = lambda F_, tb: np.ones(len(F_), bool)
    PR = np.full((S, NM), np.nan)
    for blk in L1H.walk(F, L1H.design_intraday, 60, every, every):
        te = blk["te"]
        PR[te["s"].to_numpy(), ((te["m"].to_numpy() - 420) // 5)] = blk["M3"]
    t80 = trailing_q(PR, 0.8, nmin=60)
    top = PR >= t80[:, None]
    topp = np.concatenate([np.zeros((S, 1), bool), top[:, :-1]], 1)
    sigs["expchg"] = top & ~topp
    C1.log(f"  {name} B2: onsets {int(onset.sum())}, firings " + str({k: int(v.sum()) for k, v in sigs.items()}) + f"  {time.time() - t0:.0f}s")
    # --- scoring, test period only
    dates = X["dates"]
    inT = (dates >= C1.FIRST_TEST) & good & np.isfinite(thr)
    L1d = X["F"]["L|1d"].reshape(S, PER)[:, bix]
    terc = np.where(L1d < 1 / 3, 0, np.where(L1d > 2 / 3, 2, 1))
    fut = np.zeros_like(onset)                                  # onset within marks j .. j+12
    for k in range(13):
        fut[:, :NM - k] |= onset[:, k:]
    h1 = np.asarray(dates < HALF)
    res = {"instrument": name, "lines": "daily-rebuilt QLIKE (Q3)", "onsets": int(onset[inT].sum()), "signals": {}}
    for nm, F_ in sigs.items():
        F_ = F_ & inT[:, None]
        out = {"firings": int(F_.sum())}
        # recall
        os_, oj = np.where(onset & inT[:, None])
        rec = {}
        for W in WINDOWS:
            w = W // 5
            hit = np.array([F_[s, max(0, j - w):j + 1].any() for s, j in zip(os_, oj)])
            ps = RNG.choice(np.where(inT)[0], len(oj))
            pm = ~onset[ps, oj]
            ph = np.array([F_[s, max(0, j - w):j + 1].any() for s, j in zip(ps[pm], oj[pm])])
            rec[f"{W}m"] = {"recall_pct": round(float(hit.mean() * 100), 1), "placebo_pct": round(float(ph.mean() * 100), 1)}
        out["recall"] = rec
        # precision vs placebo (same minute, same L|1d tercile, not firing), day bootstrap
        fs, fj = np.where(F_)
        y = fut[fs, fj].astype(float)
        pool = {}
        ps_y = np.full(len(fs), np.nan)
        cand = np.where(inT)[0]
        for i, (s, j) in enumerate(zip(fs, fj)):
            key = (j, terc[s, j])
            if key not in pool:
                c = cand[(terc[cand, j] == terc[s, j]) & ~F_[cand, j]]
                pool[key] = c
            c = pool[key]
            if len(c):
                ps_y[i] = fut[c[RNG.integers(len(c))], j]
        okp = np.isfinite(ps_y)
        dd = dates[fs[okp]]
        diff = y[okp] - ps_y[okp]
        ud, inv = np.unique(dd, return_inverse=True)
        sd, cn = np.bincount(inv, diff), np.bincount(inv)
        bs = RNG.integers(0, len(ud), (1000, len(ud)))
        bt = sd[bs].sum(1) / cn[bs].sum(1) * 100
        hh = h1[fs[okp]]
        out["precision"] = {"pct": round(float(y.mean() * 100), 1), "placebo_pct": round(float(np.nanmean(ps_y) * 100), 1),
                            "lift_pp": round(float(diff.mean() * 100), 2),
                            "ci": [round(float(np.percentile(bt, 2.5)), 2), round(float(np.percentile(bt, 97.5)), 2)],
                            "halves_pp": [round(float(diff[hh].mean() * 100), 2) if hh.sum() > 30 else None,
                                          round(float(diff[~hh].mean() * 100), 2) if (~hh).sum() > 30 else None]}
        # lead
        late, early = [], []
        for s, j in zip(os_, oj):
            f = np.where(F_[s, max(0, j - 24):j + 1])[0]
            if len(f):
                base = max(0, j - 24)
                late.append((j - (base + f[-1])) * 5)
                early.append((j - (base + f[0])) * 5)
        out["lead_min"] = {"n": len(late), "median_latest": float(np.median(late)) if late else None,
                           "median_earliest": float(np.median(early)) if early else None,
                           "share_at_onset_pct": round(float(np.mean(np.array(late) == 0) * 100), 1) if late else None}
        P = out["precision"]
        out["pass"] = bool(P["ci"][0] > 0 and all(h is not None and h > 0 for h in P["halves_pp"])
                           and late and np.median(late) >= 15)
        res["signals"][nm] = out
        C1.log(f"    {name} {nm}: firings {out['firings']} precision {P['pct']}% vs {P['placebo_pct']}% lift {P['lift_pp']} {P['ci']} "
               f"halves {P['halves_pp']} lead {out['lead_min']} recall60 {rec['60m']} pass {out['pass']}")
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"b2_lead_{name}.json").write_text(json.dumps(res, indent=1, default=float), encoding="utf-8")
    C1.log(f"  {name} B2 done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    C1.LOG = open(C1.DATA / f"b2_{'_'.join(names)}.log", "a", encoding="utf-8")
    L1H.LOG = C1.LOG
    C1.log(f"B2 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
