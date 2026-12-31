"""vol-surface-volume-time, gaps only (prereg amendment A2). Size only; no direction is scored.

Clock twin: a3_state_vars (Inputs.slope + trailing_pct) on the future's own a1 grid and A2 run-3 r~.
Volume time: the same gaps with each trailing window = the last h x B(s) contracts (B = mean volume per grid minute over
the previous 252 good sessions). Rows every 5 minutes 07:00-20:00 London (A1), strong control unchanged, walk-forward
and day bootstrap as power_run.py. Outcomes: next-hour big move (primary), 2-hour expansion O2 (secondary).

    python scripts/vol-surface-volume-time/gaps_run.py NQ_F
"""
import os
import sys
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "vol-term-structure"))
sys.path.insert(0, str(HERE))
import a2_seasonal as A2  # noqa: E402
import a3_state_vars as A3  # noqa: E402
import c1_calibration as C1  # noqa: E402
import power_run as PR  # noqa: E402
import strong_ctrl as SC  # noqa: E402
from common import FUT_CFD, NMIN, london_minutes_to_key  # noqa: E402

SEED = 20261230
OUT = ROOT / "analysis" / "output" / "vol-surface-volume-time"
PER, STEP, TINY = A3.PER, A3.STEP, A3.TINY
PAIRS = ["5m-2h", "30m-1d", "2h-1w", "1d-4w"]
NT8 = {"NQ_F": "NQ", "GOLD_F": "GC", "EURUSD_F": "6E"}
LOGF = None


def log(msg):
    print(msg, flush=True)
    LOGF.write(msg + "\n")
    LOGF.flush()


def volume_grid(name, dates):
    df = pd.read_parquet(ROOT / "analysis" / "output" / "nt8" / "continuous" / f"{NT8[name]}_1m_unadj.parquet",
                         columns=["timestamp", "volume"])
    t = pd.DatetimeIndex(pd.to_datetime(df["timestamp"], utc=True)) - pd.Timedelta(minutes=1)   # end-stamped, as load_m1
    dup = t.duplicated()
    t, v = t[~dup], df["volume"].to_numpy()[~dup].astype(float)
    lt = t.tz_convert("Europe/London")
    ld = lt.normalize().tz_localize(None)
    mn = (lt.hour * 60 + lt.minute).to_numpy()
    pos = pd.Series(np.arange(len(dates)), index=dates)
    si = pos.reindex(ld).to_numpy()
    keep = np.isfinite(si) & (mn < NMIN) & (lt.weekday < 5)
    V = np.zeros((len(dates), NMIN))
    V[si[keep].astype(int), mn[keep]] = v[keep]
    return V


def vol_windows(f2, vflat, Bs, h):
    """trailing window of h x B(s) contracts ending at each 5-minute mark. Returns sum(r^2)/h per mark, NaN if missing."""
    S = len(Bs)
    N = len(vflat)
    CV = np.concatenate([[0.0], np.cumsum(vflat)])
    bad = ~np.isfinite(f2)
    CR = np.concatenate([[0.0], np.cumsum(np.where(bad, 0.0, f2))])
    CN = np.concatenate([[0], np.cumsum(bad)])
    t = (np.arange(S)[:, None] * NMIN + (np.arange(PER) * STEP + STEP - 1)[None, :]).ravel()
    need = np.repeat(h * Bs, PER)
    target = CV[t + 1] - need
    j = np.searchsorted(CV, target, side="right") - 1
    ok = np.isfinite(need) & (need > 0) & (target >= 0) & (j >= 0) & (j <= t)
    j = np.clip(j, 0, N - 1)
    tot = CV[t + 1] - CV[j]
    vj = vflat[j]
    frac = np.where(vj > 0, (vj - (tot - need)) / np.where(vj > 0, vj, 1), 0.0)
    s = CR[t + 1] - CR[j + 1] + frac * np.where(bad[j], 0.0, f2[j])
    nan_in = (CN[t + 1] - CN[j]) > 0
    out = s / h
    out[~ok | nan_in | ((t - j + 1) < 2)] = np.nan
    return out


def slot_rel_from(v, dates):
    """A3.slot_rel's reference step on an already-measured (S*PER) series: trailing 60-session median of the same key."""
    S = len(dates)
    v = v.reshape(S, PER)
    off = london_minutes_to_key(dates)
    B = np.arange(0, NMIN, STEP)
    keys = np.where(B[None, :] >= 720, B[None, :] + off[:, None], B[None, :])
    df = pd.DataFrame({"s": np.repeat(np.arange(S), PER), "b": np.tile(np.arange(PER), S), "k": keys.ravel(), "v": v.ravel()})
    df = df.sort_values(["k", "s"], kind="stable")
    ref = df.groupby("k")["v"].transform(lambda z: z.shift(1).rolling(60, min_periods=20).median()).to_numpy()
    out = np.full((S, PER), np.nan)
    out[df["s"].to_numpy(), df["b"].to_numpy()] = df["v"].to_numpy() / np.where(ref > 0, ref, np.nan)
    return out.ravel()


def gaps(name):
    inp, rt = A3.load(name)
    dates, valid = inp.dates, inp.valid_s
    clock = {p: A3.trailing_pct(inp.slope(*p.split("-")), valid) for p in PAIRS}
    g = np.load(C1.DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    gi = np.array([pos[str(d.date())] for d in dates])
    r = np.nan_to_num(g["r"][gi])
    present = g["present"][gi]
    V = volume_grid(name, dates)
    ok = present.mean(1) >= 0.5
    pm = np.where(ok, V.sum(1) / NMIN, np.nan)
    Bs = pd.Series(pm).shift(1).rolling(252, min_periods=126).mean().to_numpy()
    rt2 = (np.nan_to_num(rt) ** 2).copy()
    rt2[np.arange(len(dates)) < A2.N_MAIN] = np.nan
    f2, raw2, vf = rt2.ravel(), (r ** 2).ravel(), V.ravel()
    # A3: unadjusted r inside the volume windows (same availability mask as r~: A2 warm-up sessions missing)
    raw2m = (r ** 2).copy()
    raw2m[np.arange(len(dates)) < A2.N_MAIN] = np.nan
    f2 = raw2m.ravel()
    y = {h: np.log(np.maximum(vol_windows(f2, vf, Bs, k), TINY)) for h, k in A3.HZ.items() if h in ("30m", "2h", "1d", "1w", "4w")}
    rel = {h: slot_rel_from(vol_windows(raw2, vf, Bs, k), dates) for h, k in (("5m", 5), ("2h", 120))}
    slope = {"5m-2h": np.log(np.maximum(rel["5m"], TINY)) - np.log(np.maximum(rel["2h"], TINY)),
             "30m-1d": y["30m"] - y["1d"], "2h-1w": y["2h"] - y["1w"], "1d-4w": y["1d"] - y["4w"]}
    for p in slope:
        slope[p][~np.isfinite(slope[p])] = np.nan
    volg = {p: A3.trailing_pct(slope[p], valid) for p in PAIRS}
    return dates, clock, volg


def main(name):
    global LOGF
    LOGF = open(OUT / f"gaps_a3_{name}.log", "a", encoding="utf-8")
    PR.LOGF = LOGF
    t0 = time.time()
    rng = np.random.default_rng([SEED, list(FUT_CFD).index(name), 7])
    gd, clock, volg = gaps(name)
    log(f"{name}: gaps built {time.time() - t0:.0f}s")
    X, fc = PR.build(name)
    res = {"study": "vol-surface-volume-time", "step": "gaps (A3 rerun)", "market": name, "seed": SEED, "outcomes": {}}
    for oname, hz in (("next_hour_big_move", 60), ("expansion_2h", 120)):
        PR.HZ = hz
        R = PR.rows(X, fc)
        ST = SC.Strong(name, X, fc["pit_sig_daily"].to_numpy() / 100, tod_from=420, tod_to=1200)
        S2 = ST.at(R["s"].to_numpy(), R["m"].to_numpy())
        for c in ST.cols:
            R[c] = S2[c].to_numpy()
        gpos = pd.Series(np.arange(len(gd)), index=gd)
        ia = gpos.reindex(X["dates"][R["s"].to_numpy()]).to_numpy()
        have = np.isfinite(ia)
        idx = np.where(have, np.nan_to_num(ia).astype(int) * PER + C1.b_of(R["m"].to_numpy()), 0)
        gc, gv = [], []
        for p in PAIRS:
            R[f"Gc|{p}"] = np.where(have, clock[p][idx], np.nan)
            R[f"Gv|{p}"] = np.where(have, volg[p][idx], np.nan)
            R[f"Gc|{p}*s"] = (R[f"Gc|{p}"] - 0.5) * R["side_f"]
            R[f"Gv|{p}*s"] = (R[f"Gv|{p}"] - 0.5) * R["side_f"]
            gc += [f"Gc|{p}", f"Gc|{p}*s"]
            gv += [f"Gv|{p}", f"Gv|{p}*s"]
        base = ["lsig", "rng", "dist_line", "side_f"] + ST.cols
        n0 = len(R)
        D = R.replace([np.inf, -np.inf], np.nan).dropna(subset=base).reset_index(drop=True)
        n1 = len(D)
        D = D.dropna(subset=gc + gv).sort_values(["date", "m"]).reset_index(drop=True)
        o = {"rows_all": int(n0), "rows_with_control": int(n1), "rows_scored": int(len(D)),
             "dropped_for_missing_gap_pct": round(float((1 - len(D) / n1) * 100), 2),
             "from": str(D.date.min().date()), "to": str(D.date.max().date()), "share_yes": round(float(D.y.mean() * 100), 1),
             "corr_clock_vs_volume": {p: round(float(np.corrcoef(D[f"Gc|{p}"], D[f"Gv|{p}"])[0, 1]), 3) for p in PAIRS}}
        log(f"{name} {oname}: rows {n0} -> {n1} -> {len(D)}  {time.time() - t0:.0f}s")
        ixb, lb = PR.oos(D, base, base)
        ixc, lc = PR.oos(D, base, base + gc)
        ixv, lv = PR.oos(D, base, base + gv)
        assert (ixb == ixc).all() and (ixb == ixv).all()
        o["add_volume"] = PR.score(D, ixb, lv, lb, rng)
        o["add_clock"] = PR.score(D, ixb, lc, lb, rng)
        o["volume_over_clock"] = PR.score(D, ixb, lv, lc, rng)
        a, tw = o["add_volume"], o["volume_over_clock"]
        o["market_pass"] = bool(a["pass_rule"] and a["add_pct"] > 0 and tw["ci"][0] > 0)
        res["outcomes"][oname] = o
        for k in ("add_volume", "add_clock", "volume_over_clock"):
            log(f"{name} {oname} {k}: {o[k]['add_pct']} {o[k]['ci']} h1 {o[k]['h1']['add_pct']} h2 {o[k]['h2']['add_pct']}  {time.time() - t0:.0f}s")
        (OUT / f"gaps_a3_{name}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    log(f"{name}: done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main(sys.argv[1])
