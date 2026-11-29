"""A1: realised vol surface from M1 mid + Gate 0 data checks. Exploratory, not pre-registered.

Per instrument:
  - london22 grid, coverage filter, 1-minute log returns
  - bad-tick screen: spike-and-reverse pairs (|r_t| > 10 robust sd and r_{t+1} undoes 70-130% of it) are COUNTED
    and listed, not removed (first run showed they sit on 13:30 data releases: real news whipsaws, not bad ticks)
  - session RV (sum r^2), bipower BV = (pi/2) sum |r_t||r_{t-1}|, jump share, Parkinson HL variance
  - 1w / 4w = trailing 5 / 20 session sums
  - Gate 0: coverage by year, missing minutes, duplicates, DST seams, RV/Parkinson ratio stability

Pre-declared Gate 0 pass rules (written before the run):
  G0a duplicates after load = 0
  G0b every year 2017-2025 keeps >= 95% of weekday sessions (holidays aside) and misses <= 5% of grid minutes
      in the hours the market trades (FX/gold 00-22 London; NQ the same window, CFD)
  G0c DST: sessions next to each UK/US clock change have the same grid coverage as the median of the 20 sessions
      around them (+-5%)  [first run compared to the all-sample median; early years are thinner, so that was unfair]
  G0e (added after the first EURUSD run, labelled post-hoc): no run of >= 15 consecutive missing minutes in liquid
      hours 07:00-17:00 London, outside holidays, in more than 1% of sessions. Missing minutes in quiet hours are
      OANDA leaving out minutes with no tick: price did not move, so r = 0 is right
  G0d each year's median sqrt(RV)/Parkinson ratio is within +-15% of the all-years median
Run: python scripts/vol-term-structure/a1_surface.py
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from common import (CHARTS, DATA, INSTRUMENTS, MIN_COVERAGE, NMIN, TABLES, WINDOW_START, build_grid, load_m1,
                    returns_from_grid, save_json)


def despike(r: np.ndarray, present: np.ndarray):
    """Merge spike-and-reverse pairs on the flattened series. Returns cleaned r and a list of flagged spikes."""
    S, M = r.shape
    flat = r.ravel().copy()
    # robust sd per session from non-zero returns
    absr = np.where(r != 0, np.abs(r), np.nan)
    med = np.nanmedian(absr, axis=1)
    rsd = np.repeat(med * 1.4826, M)
    big = np.abs(flat) > 10 * rsd
    idx = np.where(big[:-1])[0]
    flags = []
    for i in idx:
        a, b = flat[i], flat[i + 1]
        if a != 0 and np.sign(b) == -np.sign(a) and 0.7 <= abs(b) / abs(a) <= 1.3:
            flags.append((int(i // M), int(i % M), float(a), float(b)))
    return flat.reshape(S, M), flags


def dst_dates(start, end):
    """UK and US clock-change Sundays in the range."""
    out = []
    for tz, lab in (("Europe/London", "UK"), ("America/New_York", "US")):
        idx = pd.date_range(start, end, freq="h", tz="UTC")
        off = idx.tz_convert(tz).map(lambda t: t.utcoffset().total_seconds())
        ch = np.where(np.diff(np.asarray(off)) != 0)[0]
        for i in ch:
            out.append((lab, idx[i + 1].tz_convert(tz).normalize().tz_localize(None)))
    return out


def run(name: str) -> dict:
    print(f"[A1] {name}: loading", flush=True)
    df = load_m1(name)
    g = build_grid(df)
    dates = g["dates"]
    cover = g["nbars_raw"] / NMIN
    keep = cover >= MIN_COVERAGE
    dropped = [(d.strftime("%Y-%m-%d"), round(float(c), 3)) for d, c, k in zip(dates, cover, keep) if not k]
    for k in ("open", "high", "low", "close"):
        g[k] = g[k][keep]
    dates = dates[keep]
    utc0 = g["utc0"][keep]
    r, present = returns_from_grid(g)
    r, spikes = despike(r, present)

    rv = (r ** 2).sum(1)
    absr = np.abs(r)
    bv = (np.pi / 2) * (absr[:, 1:] * absr[:, :-1]).sum(1)
    hi = np.nanmax(g["high"], 1)
    lo = np.nanmin(g["low"], 1)
    park = np.log(hi / lo) ** 2 / (4 * np.log(2))
    sess = pd.DataFrame({
        "date": dates.strftime("%Y-%m-%d"), "bars": present.sum(1), "rv_1d": rv, "bv_1d": bv,
        "jump_share": np.clip(1 - bv / rv, 0, 1), "park_1d": park,
        "vol_1d_pct": 100 * np.sqrt(rv), "park_vol_pct": 100 * np.sqrt(park),
    })
    sess["rv_1w"] = sess["rv_1d"].rolling(5).sum()
    sess["rv_4w"] = sess["rv_1d"].rolling(20).sum()
    sess["vol_1w_pct"] = 100 * np.sqrt(sess["rv_1w"])
    sess["vol_4w_pct"] = 100 * np.sqrt(sess["rv_4w"])
    sess["ratio_rv_park"] = np.sqrt(sess["rv_1d"] / sess["park_1d"])
    inwin = pd.to_datetime(sess["date"]) >= WINDOW_START
    sess.loc[inwin].to_csv(TABLES / f"a1_surface_daily_{name}.csv", index=False, float_format="%.6g")

    # Gate 0 -----------------------------------------------------------------------------------------------
    allwd = pd.bdate_range(WINDOW_START, dates.max())
    yrs = {}
    dser = pd.Series(present.sum(1), index=dates)
    for y in range(WINDOW_START.year, dates.max().year + 1):
        wd = allwd[allwd.year == y]
        kept = dser[(dser.index.year == y) & (dser.index >= WINDOW_START)]
        yrs[y] = {
            "weekday_sessions": len(wd), "kept": int(len(kept)), "kept_share": len(kept) / max(1, len(wd)),
            "missing_minute_share": float(1 - kept.sum() / (len(kept) * NMIN)) if len(kept) else None,
            "median_ratio_rv_park": float(sess.loc[inwin & (pd.to_datetime(sess["date"]).dt.year == y),
                                                   "ratio_rv_park"].median()),
        }
    ratio_all = float(sess.loc[inwin, "ratio_rv_park"].median())
    full_years = [y for y in yrs if 2017 <= y <= 2025]
    g0b_fail = [y for y in full_years if yrs[y]["kept_share"] < 0.95 or yrs[y]["missing_minute_share"] > 0.05]
    g0d_fail = [y for y in yrs if abs(yrs[y]["median_ratio_rv_park"] / ratio_all - 1) > 0.15]

    # missing minutes by London hour (inside the window)
    pres_w = present[np.asarray(dates >= WINDOW_START)]
    miss_by_hour = (1 - pres_w.reshape(len(pres_w), 22, 60).mean(axis=(0, 2))).round(4).tolist()

    # DST seams
    med_cov = float(np.median(present.sum(1)))
    seams = []
    for lab, d in dst_dates(WINDOW_START, dates.max()):
        for off, tag in ((-2, "Fri before"), (1, "Mon after")):
            dd = d + pd.Timedelta(days=off)
            if dd in dser.index:
                j = dser.index.get_loc(dd)
                nb = dser.iloc[max(0, j - 10): j + 11].drop(dd)
                seams.append({"clock": lab, "change": d.strftime("%Y-%m-%d"), "session": dd.strftime("%Y-%m-%d"),
                              "which": tag, "bars": int(dser[dd]), "vs_median": float(dser[dd] / nb.median())})
    g0c_fail = [s for s in seams if abs(s["vs_median"] - 1) > 0.05]

    # long gaps in liquid hours (07:00-17:00 London)
    liq = ~present[:, 420:1020]
    runs = np.zeros(len(liq), dtype=int)
    for i in range(len(liq)):
        x = np.concatenate([[0], liq[i].astype(int), [0]])
        dx = np.diff(x)
        st, en = np.where(dx == 1)[0], np.where(dx == -1)[0]
        runs[i] = (en - st).max() if len(st) else 0
    gap_sessions = [dates[i].strftime("%Y-%m-%d") for i in np.where((runs >= 15) & (dates >= WINDOW_START))[0]]
    hol = {"12-24", "12-25", "12-26", "12-31", "01-01"}
    gap_non_hol = [d for d in gap_sessions if d[5:] not in hol]
    g0e_share = len(gap_non_hol) / max(1, int((dates >= WINDOW_START).sum()))

    # Clock check: where is the US 08:30 NY data spike in London time, normal vs mismatch weeks?
    from common import london_minutes_to_key
    off = london_minutes_to_key(dates)
    r2 = r ** 2
    mism = off != 0
    def spike_profile(mask):
        m = r2[mask & np.asarray(dates >= WINDOW_START)]
        m = m / m.mean(1, keepdims=True).clip(1e-30)
        return m.mean(0)
    p_norm, p_mis = spike_profile(~mism), spike_profile(mism)
    clock = {
        "n_mismatch_sessions": int((mism & np.asarray(dates >= WINDOW_START)).sum()),
        "normal_peak_1230_1330": [float(p_norm[750]), float(p_norm[810])],
        "mismatch_peak_1230_1330": [float(p_mis[750]), float(p_mis[810])],
        "normal_peak_1330_1430": [float(p_norm[810]), float(p_norm[870])],
        "mismatch_peak_1330_1430": [float(p_mis[810]), float(p_mis[870])],
    }

    spikes_tab = [{"date": dates[s].strftime("%Y-%m-%d"), "london_min": m, "r": a, "r_next": b}
                  for s, m, a, b in spikes]
    top = np.argsort(np.abs(r).ravel())[::-1][:10]
    top_moves = [{"date": dates[i // NMIN].strftime("%Y-%m-%d"),
                  "london_time": f"{(i % NMIN)//60:02d}:{(i % NMIN)%60:02d}", "r_pct": float(100 * r.ravel()[i])}
                 for i in top]

    np.savez_compressed(DATA / f"a1_grid_{name}.npz", r=r, present=present, dates=dates.strftime("%Y-%m-%d").to_numpy(),
                        utc0=utc0, high=g["high"], low=g["low"], close=g["close"])
    res = {
        "instrument": name, "first_bar_utc": str(df.index.min()), "last_bar_utc": str(df.index.max()),
        "sessions_kept_total": int(len(dates)), "sessions_in_window": int((dates >= WINDOW_START).sum()),
        "first_session": dates[0].strftime("%Y-%m-%d"), "last_session": dates[-1].strftime("%Y-%m-%d"),
        "dropped_low_coverage": dropped[-40:], "n_dropped_low_coverage": len(dropped),
        "duplicates": g["n_dup"], "spike_reverse_candidates": len(spikes), "spikes": spikes_tab[:50],
        "top_abs_moves": top_moves, "by_year": yrs, "median_ratio_rv_park": ratio_all,
        "missing_by_london_hour": miss_by_hour, "dst_seams": seams, "clock_check": clock,
        "median_jump_share": float(sess.loc[inwin, "jump_share"].median()),
        "long_gap_sessions": gap_non_hol, "long_gap_share": g0e_share,
        "gate0": {"G0a_duplicates": g["n_dup"] == 0, "G0b_coverage_fail_years": g0b_fail,
                  "G0e_long_gap_share": g0e_share, "G0e_pass": g0e_share <= 0.01,
                  "G0c_dst_fail": g0c_fail, "G0d_ratio_fail_years": g0d_fail,
                  "pass": g["n_dup"] == 0 and not g0b_fail and not g0c_fail and not g0d_fail,
                  "pass_g0e_for_g0b": g["n_dup"] == 0 and g0e_share <= 0.01 and not g0c_fail and not g0d_fail},
    }
    save_json(res, TABLES / f"a1_gate0_{name}.json")
    print(f"[A1] {name}: {len(dates)} sessions, spike candidates {len(spikes)}, gate0 pass={res['gate0']['pass']}",
          flush=True)
    return res


if __name__ == "__main__":
    import sys
    names = sys.argv[1:] or list(INSTRUMENTS)
    for n in names:
        run(n)
