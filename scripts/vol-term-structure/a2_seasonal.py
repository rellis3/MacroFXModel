"""A2: remove seasonality from 1-minute returns, from trailing data only. Exploratory, not pre-registered.

Multiplicative model  r~ = r / sqrt(shape(minute) * weekday * event)

1. Minute-of-day shape. Clock: London minutes before 12:00 London, New York minutes from 12:00 London on (the US
   open, US data, the NY close move with New York in the 3-4 weeks a year the US and UK clocks differ). The shape
   for session s is the mean r^2 at that clock minute (pooled over +-2 minutes) over the previous N sessions
   (N in {20, 60, 120}; 60 is the main one), with each |r| capped at 8 robust sd of its session so one jump does
   not set the profile, and release windows left out. Normalised to mean 1 across the day, so the vol LEVEL is
   kept and only the daily shape is removed. Keys seen in fewer than 20 sessions fall back to the London clock.
   The session factor (Asia / London / NY / overlap) is part of this shape: the minute profile is a finer split.
2. Weekday: mean shape-adjusted r^2 for that weekday over its last 52 sessions / the same over the last 260
   sessions (needs >= 20 same-weekday sessions, else 1).
3. Release windows: Major and Moderate releases from calendar_events.csv for the instrument's currencies (gold,
   NQ: USD), clustered by minute, typed fomc / nfp / us_cpi / cb_local / us_major / local_major / us_moderate /
   local_moderate (fallback: Major-type or Moderate pool), offset buckets [-15,-5) [-5,0)
   [0,1) [1,5) [5,15) [15,30) [30,60) [60,120) minutes. Factor = mean over earlier releases of the same class
   (up to the last 100, needs >= 8) of (bucket mean / that session's mean outside release windows). Sessions
   after the calendar ends (2026-07-02) are 'unknown': no release factor is applied and they are flagged.

Validation rule (written before the first run): each session's r~^2 is divided by its own daily mean, then
averaged by London 5-minute bucket over sessions 2016-10-03 -> 2026-08-20. FLAT means max/min of those bucket
means <= 1.5 for the main N=60 (per-minute max/min reported too, it is noisier). Report before (raw r^2) and
after. If any instrument is not flat, stop before A3 and report.
Revision log: run 1 (Major only, 4 coarse classes) left EURUSD at 1.63 with bumps on 13:30, 15:00, 19:00, 08:30,
12:45 (all release clocks). Run 2 = the typed release classes + Moderate releases above. If run 2 still fails, stop.
Split-half check: bucket means on odd vs even sessions; their correlation says whether what is left is a real,
repeatable shape (high) or noise (near 0).
Second check: the autocorrelation of S(5m/2h) sampled every 5 minutes should show no bump at a 1-session lag:
bump = acf(1 session) - mean(acf(0.5 session), acf(1.5 sessions)); 'no daily cycle' means bump < 0.05.

Run: python scripts/vol-term-structure/a2_seasonal.py [INSTR ...]
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from common import (CAL_END, DATA, EVENT_TYPES, INSTRUMENTS, NMIN, TABLES, WINDOW_START, load_events,
                    london_minutes_to_key, rolling_sum, save_json)

NKEY = NMIN + 60
BUCKETS = [(-15, -5), (-5, 0), (0, 1), (1, 5), (5, 15), (15, 30), (30, 60), (60, 120)]
CLASSES = EVENT_TYPES
GROUP = {c: (1 if "moderate" in c else 0) for c in CLASSES}     # fallback pool: Major-type vs Moderate
N_MAIN = 60
RUN = 2                 # set by --run; run 3 = book section 11 brief (type x clock release factor, Standard US
                        # releases at 08:30/10:00 NY, no pooling across step edges, NQ closure days out, trimmed check)
STEP_KEYS = np.array([480, 870, 1260])      # 08:00 London open, 14:30 NY cash open, 21:00 NY close (hybrid-clock keys)
NQ_CLOSED = ["2018-12-05", "2025-01-09", "2021-04-02", "2023-04-07", "2026-04-03"]   # D3: US full closures


def event_layout(dates, utc0, currencies, off=None):
    """Per-minute release bucket / class / event id (-1 none). Later releases overwrite overlapping minutes."""
    S = len(dates)
    bucket = np.full((S, NMIN), -1, dtype=np.int8)
    cls = np.full((S, NMIN), -1, dtype=np.int8)
    eid = np.full((S, NMIN), -1, dtype=np.int32)
    ev = load_events(currencies, include_standard=RUN >= 3)
    ev = ev[ev["t"] < pd.Timestamp(CAL_END + pd.Timedelta(days=1)).tz_localize("UTC")]
    t_sec = ((ev["t"] - pd.Timestamp("1970-01-01", tz="UTC")) // pd.Timedelta(seconds=1)).to_numpy().astype(np.int64)
    pos = np.searchsorted(utc0, t_sec, side="right") - 1
    rows = []
    for j, (ts, p, c) in enumerate(zip(t_sec, pos, ev["cls"])):
        if p < 0:
            continue
        m0 = int((ts - utc0[p]) // 60)
        if m0 < 0 or m0 >= NMIN + 15:
            continue
        ci = CLASSES.index(c)
        for b, (lo, hi) in enumerate(BUCKETS):
            a, z = max(0, m0 + lo), min(NMIN, m0 + hi)
            if a < z:
                bucket[p, a:z] = b
                cls[p, a:z] = ci
                eid[p, a:z] = len(rows)
        rk = m0 if (off is None or m0 < 720) else m0 + int(off[p])     # release clock (hybrid key)
        rows.append((p, m0, ci, rk))
    unknown = np.asarray(dates > CAL_END)
    return bucket, cls, eid, rows, unknown


def shape_profile(r, keys, mask, N, cap):
    """Trailing N-session mean r^2 at each clock key (pooled +-2 keys). Returns (S, NKEY) profile and counts."""
    S = r.shape[0]
    val = np.zeros((S, NKEY))
    cnt = np.zeros((S, NKEY))
    rr = np.minimum(np.abs(r), cap) ** 2
    rows = np.repeat(np.arange(S)[:, None], NMIN, 1)
    ok = ~mask
    np.add.at(val, (rows[ok], keys[ok]), rr[ok])
    np.add.at(cnt, (rows[ok], keys[ok]), 1.0)
    pv, pc = np.zeros_like(val), np.zeros_like(cnt)
    seg = np.searchsorted(STEP_KEYS, np.arange(NKEY), side="right")
    for d in range(-2, 3):
        src = np.arange(NKEY) - d
        ok_d = (src >= 0) & (src < NKEY)
        if RUN >= 3:                     # never pool across a step edge (open / close)
            ok_d &= seg == seg[np.clip(src, 0, NKEY - 1)]
        pv += np.roll(val, d, axis=1) * ok_d
        pc += np.roll(cnt, d, axis=1) * ok_d
    cs_v = np.vstack([np.zeros(NKEY), np.cumsum(pv, 0)])
    cs_c = np.vstack([np.zeros(NKEY), np.cumsum(pc, 0)])
    lo = np.maximum(0, np.arange(S) - N)
    tv = cs_v[np.arange(S)] - cs_v[lo]          # sessions lo .. s-1
    tc = cs_c[np.arange(S)] - cs_c[lo]
    # sessions seen per key: count / 5 approx
    with np.errstate(invalid="ignore", divide="ignore"):
        prof = tv / tc
    return prof, tc / 5.0


def deseasonalise(r, present, dates, utc0, currencies, N):
    S = r.shape[0]
    off = london_minutes_to_key(dates)
    m = np.arange(NMIN)
    keys_h = np.where(m[None, :] < 720, m[None, :], m[None, :] + off[:, None]).astype(int)
    keys_l = np.repeat(m[None, :], S, 0)
    bucket, cls, eid, evrows, unknown = event_layout(dates, utc0, currencies, off)
    evmask = bucket >= 0
    absr = np.where(r != 0, np.abs(r), np.nan)
    rsd = np.nanmedian(absr, axis=1) * 1.4826
    rsd = np.where(np.isfinite(rsd), rsd, np.nanmedian(rsd))
    cap = 8 * rsd[:, None]

    prof_h, n_h = shape_profile(r, keys_h, evmask, N, cap)
    prof_l, n_l = shape_profile(r, keys_l, evmask, N, cap)
    rowsS = np.arange(S)[:, None]
    ph = prof_h[rowsS, keys_h]
    nh = n_h[rowsS, keys_h]
    pl = prof_l[rowsS, keys_l]
    p = np.where(nh >= 20, ph, pl)
    p = np.where(np.isfinite(p) & (p > 0), p, np.nan)
    # minutes with a zero profile (never traded in the trailing window) -> smallest positive of that session
    pmin = np.nanmin(np.where(p > 0, p, np.nan), axis=1, keepdims=True)
    p = np.where(np.isfinite(p), p, pmin)
    shape = p / np.nanmean(p, axis=1, keepdims=True)
    shape_l = np.where(np.isfinite(pl) & (pl > 0), pl, pmin)
    shape_l = shape_l / np.nanmean(shape_l, axis=1, keepdims=True)

    # weekday factor
    z1 = np.minimum(np.abs(r), cap) ** 2 / shape
    d = np.where(~evmask, z1, np.nan)
    dmean = np.nanmean(d, axis=1)
    wd = dates.weekday.to_numpy()
    W = np.ones(S)
    ser = pd.Series(dmean)
    all_tr = ser.shift(1).rolling(260, min_periods=60).mean().to_numpy()
    for k in range(5):
        idx = np.where(wd == k)[0]
        s_k = pd.Series(dmean[idx]).shift(1).rolling(52, min_periods=20).mean().to_numpy()
        W[idx] = np.where(np.isfinite(s_k) & np.isfinite(all_tr[idx]), s_k / all_tr[idx], 1.0)

    # release factor
    z2 = r ** 2 / (shape * W[:, None])
    base = np.nanmean(np.where(~evmask, np.minimum(np.abs(r), cap) ** 2 / (shape * W[:, None]), np.nan), axis=1)
    E = np.ones((S, NMIN))
    hist = {(c, b): [] for c in range(len(CLASSES)) for b in range(len(BUCKETS))}
    allhist = {(g, b): [] for g in (0, 1) for b in range(len(BUCKETS))}
    clockhist = {}
    for e, (sidx, m0, ci, rk) in enumerate(evrows):
        sel = eid[sidx] == e
        for b in range(len(BUCKETS)):
            mm = sel & (bucket[sidx] == b)
            if not mm.any():
                continue
            h = hist[(ci, b)][-100:]
            gk = (GROUP[CLASSES[ci]], b)
            hc = clockhist.setdefault((ci, rk, b), [])
            if RUN >= 3 and len(hc) >= 8:
                f = float(np.mean(hc[-100:]))
            elif len(h) >= 8:
                f = float(np.mean(h))
            elif len(allhist[gk]) >= 8:
                f = float(np.mean(allhist[gk][-100:]))
            else:
                f = 1.0
            E[sidx, mm] = max(f, 0.05)
            ratio = float(np.mean(z2[sidx, mm]) / base[sidx]) if base[sidx] > 0 else np.nan
            if np.isfinite(ratio):
                hist[(ci, b)].append(ratio)
                allhist[gk].append(ratio)
                hc.append(ratio)
    fac = shape * W[:, None] * E
    nohist = np.arange(S) < N                          # no trailing profile yet: warm-up, set to 0 and never used
    rt = np.nan_to_num(r / np.sqrt(fac), nan=0.0, posinf=0.0, neginf=0.0)
    rt_l = np.nan_to_num(r / np.sqrt(shape_l * W[:, None] * E), nan=0.0, posinf=0.0, neginf=0.0)
    rt[nohist] = 0.0
    rt_l[nohist] = 0.0
    efinal = {f"{CLASSES[c]}|{BUCKETS[b][0]}..{BUCKETS[b][1]}": (float(np.mean(v[-100:])) if len(v) else None, len(v))
              for (c, b), v in hist.items()}
    return rt, rt_l, dict(shape=shape, W=W, E=E, evmask=evmask, bucket=bucket, unknown=unknown, off=off,
                          efinal=efinal, n_events=len(evrows))


def flatness(x2, sel):
    """x2: squared returns (S, NMIN). Per-session normalised, mean by minute and 5-min bucket over `sel`."""
    m = x2[sel]
    m = m / np.maximum(m.mean(1, keepdims=True), 1e-30)
    by_min = m.mean(0)
    by5 = by_min.reshape(-1, 5).mean(1)
    odd, even = m[1::2].mean(0).reshape(-1, 5).mean(1), m[0::2].mean(0).reshape(-1, 5).mean(1)
    # trimmed (run 3 brief): per 5-min bucket, leave out the top 1% of sessions
    m5 = m.reshape(len(m), -1, 5).mean(2)
    keep_n = int(np.floor(0.99 * len(m5)))
    tr5 = np.sort(m5, axis=0)[:keep_n].mean(0)
    return {"split_half_corr_5m": float(np.corrcoef(odd, even)[0, 1]),
            "trimmed_max_min_5m": float(tr5.max() / tr5.min()), "trimmed_argmax_5m": int(tr5.argmax()) * 5,
            "trimmed_argmin_5m": int(tr5.argmin()) * 5, "trimmed_p95_p5_5m": float(np.percentile(tr5, 95) / np.percentile(tr5, 5)),
            "max_min_5m": float(by5.max() / by5.min()), "max_min_1m": float(by_min.max() / by_min.min()),
            "p95_p5_5m": float(np.percentile(by5, 95) / np.percentile(by5, 5)),
            "cv_5m": float(by5.std() / by5.mean()), "argmax_5m": int(by5.argmax()) * 5,
            "argmin_5m": int(by5.argmin()) * 5}, by5


def slope_acf(x2, sel_sessions):
    flat = x2.ravel()
    k5, k2h = 5, 120
    v5 = rolling_sum(flat, k5) / k5
    v2 = rolling_sum(flat, k2h) / k2h
    floor = np.nanpercentile(v2[v2 > 0], 0.1)
    s = np.log(np.maximum(v5, floor)) - np.log(np.maximum(v2, floor))
    s = s.reshape(x2.shape)[sel_sessions][:, ::5].ravel()      # every 5 minutes
    s = s[np.isfinite(s)]
    s = s - s.mean()
    n = len(s)
    L = NMIN // 5
    out = {}
    den = (s * s).mean()
    for lag in (L // 2, L, (3 * L) // 2, 2 * L):
        out[lag] = float((s[:-lag] * s[lag:]).mean() / den)
    bump = out[L] - 0.5 * (out[L // 2] + out[(3 * L) // 2])
    lags = np.arange(1, 2 * L + 1)
    curve = [float((s[:-l] * s[l:]).mean() / den) for l in lags[::2]]
    return {"acf": out, "bump_1session": float(bump), "curve_every_10min": curve}


def run(name):
    z = np.load(DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    r, present = z["r"], z["present"]
    dates = pd.DatetimeIndex(pd.to_datetime(z["dates"]))
    utc0 = z["utc0"]
    zd = z["dates"]
    dropped = []
    if RUN >= 3 and name in ("NQ", "SPX500", "DOW", "US2000"):   # US full closures (SPX500 section 33; DOW, US2000 section 46)
        keep_s = ~np.isin(zd, NQ_CLOSED)
        dropped = [str(d) for d in zd[~keep_s]]
        r, present, dates, utc0, zd = r[keep_s], present[keep_s], dates[keep_s], utc0[keep_s], zd[keep_s]
    sfx = "" if RUN < 3 else f"_run{RUN}"
    cur = INSTRUMENTS[name][1]
    sel = np.asarray(dates >= WINDOW_START)
    res = {"instrument": name, "run": RUN, "n_sessions": int(sel.sum()), "dropped_closure_days": dropped}
    before, prof_before = flatness(r ** 2, sel)
    res["before"] = before
    variants = {}
    keep = None
    for N in (20, 60, 120):
        rt, rt_l, info = deseasonalise(r, present, dates, utc0, cur, N)
        after, prof_after = flatness(rt ** 2, sel)
        mis = sel & (info["off"] != 0)
        a_mis_h, _ = flatness(rt ** 2, mis)
        a_mis_l, _ = flatness(rt_l ** 2, mis)
        b_mis, _ = flatness(r ** 2, mis)
        ev0 = info["bucket"] == 2      # [0,1) release minute
        evsel = ev0 & sel[:, None]
        nrm_raw = (r ** 2) / np.maximum((r ** 2).mean(1, keepdims=True), 1e-30)
        nrm_ds = (rt ** 2) / np.maximum((rt ** 2).mean(1, keepdims=True), 1e-30)
        variants[N] = {
            "after": after,
            "mismatch_weeks": {"n": int(mis.sum()), "before": b_mis, "after_hybrid_clock": a_mis_h,
                               "after_london_clock_only": a_mis_l},
            "release_minute_mean_norm_r2": {"before": float(nrm_raw[evsel].mean()), "after": float(nrm_ds[evsel].mean()),
                                            "n_minutes": int(evsel.sum())},
            "weekday_factor_last": {d: float(info["W"][np.where(dates.weekday == i)[0][-1]])
                                    for i, d in enumerate(["Mon", "Tue", "Wed", "Thu", "Fri"])},
            "n_release_clusters": info["n_events"],
            "flat": after["max_min_5m"] <= 1.5,
            "flat_trimmed": after["trimmed_max_min_5m"] <= 1.5,
        }
        if N == N_MAIN:
            keep = (rt, info, prof_after)
            variants[N]["release_factors_last"] = info["efinal"]
            variants[N]["acf_before"] = slope_acf(r ** 2, sel)
            variants[N]["acf_after"] = slope_acf(rt ** 2, sel)
            variants[N]["no_daily_cycle"] = variants[N]["acf_after"]["bump_1session"] < 0.05
    res["variants"] = variants
    res["flat_main"] = variants[N_MAIN]["flat"]
    res["pass_run3_rule"] = bool(variants[N_MAIN]["flat_trimmed"] and variants[N_MAIN]["no_daily_cycle"])
    rt, info, prof_after = keep
    np.savez_compressed(DATA / f"a2_rtilde_{name}{sfx}.npz", rt=rt, unknown=info["unknown"],
                        dates=zd, shape_last=info["shape"][-1], W=info["W"])
    pd.DataFrame({"london_min": np.arange(0, NMIN, 5), "before": prof_before, "after": prof_after}).to_csv(
        TABLES / f"a2_profile_5m_{name}{sfx}.csv", index=False, float_format="%.5g")
    # example shape: mean shape over 2025 sessions (what the deseasonaliser divides by)
    s25 = np.asarray(dates.year == 2025)
    pd.DataFrame({"london_min": np.arange(NMIN), "shape_2025_mean": info["shape"][s25].mean(0)}).to_csv(
        TABLES / f"a2_shape_2025_{name}{sfx}.csv", index=False, float_format="%.5g")
    save_json(res, TABLES / f"a2_validation_{name}{sfx}.json")
    print(f"[A2 run {RUN}] {name}: trimmed {variants[N_MAIN]['after']['trimmed_max_min_5m']:.2f} pass={res['pass_run3_rule']} | before 5m max/min {before['max_min_5m']:.2f} -> after(N=60) "
          f"{variants[N_MAIN]['after']['max_min_5m']:.2f} flat={res['flat_main']} "
          f"bump {variants[N_MAIN]['acf_before']['bump_1session']:.3f}->{variants[N_MAIN]['acf_after']['bump_1session']:.3f}",
          flush=True)
    return res


if __name__ == "__main__":
    import sys
    args = sys.argv[1:]
    if "--run" in args:
        i = args.index("--run")
        RUN = int(args[i + 1])
        args = args[:i] + args[i + 2:]
    for n in (args or list(INSTRUMENTS)):
        run(n)
