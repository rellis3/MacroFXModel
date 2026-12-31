"""vol-surface-volume-time, step 0: history length and power. Prereg forge/VOL_SURFACE_VOLUME_TIME_PREREG.md section 5.

Reads NT8 bars (price, volume) and the clock-time CFD tables already on file. Computes no outcome and touches no
surface or derivative feature against an outcome.

    python scripts/vol-surface-volume-time/step0_power.py
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import norm

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "vol-term-structure"))
from common import DATA_END, NMIN, MIN_COVERAGE, WINDOW_START  # noqa: E402

OUT = ROOT / "analysis" / "output" / "vol-surface-volume-time"
OUT.mkdir(parents=True, exist_ok=True)
TABLES = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "tables"
MKTS = {"NQ_F": ("NQ", "NQ"), "GOLD_F": ("GC", "GOLD"), "EURUSD_F": ("6E", "EURUSD")}
TEST_FROM, TEST_TO = pd.Timestamp("2020-10-01"), pd.Timestamp("2026-07-02")
HALF = pd.Timestamp("2023-10-01")
CP = np.arange(420, 1201, 30)
TARGET = 0.3


def grid(sym):
    df = pd.read_parquet(ROOT / "analysis" / "output" / "nt8" / "continuous" / f"{sym}_1m_unadj.parquet")
    t = pd.DatetimeIndex(pd.to_datetime(df["timestamp"], utc=True)) - pd.Timedelta(minutes=1)
    first, last = str(t.min()), str(t.max())
    lt = t.tz_convert("Europe/London")
    ld = lt.normalize().tz_localize(None)
    mn = (lt.hour * 60 + lt.minute).to_numpy()
    keep = (mn < NMIN) & (lt.weekday < 5) & (ld <= DATA_END) & (ld >= WINDOW_START - pd.Timedelta(days=400))
    dup = pd.Index(t[keep]).duplicated()
    vol = df["volume"].to_numpy()[keep][~dup].astype(float)
    ld, mn = ld[keep][~dup], mn[keep][~dup]
    dates, si = np.unique(ld.to_numpy(), return_inverse=True)
    V = np.full((len(dates), NMIN), np.nan)
    V[si, mn] = vol
    return first, last, pd.DatetimeIndex(dates), V


def history(name, sym):
    first, last, dates, V = grid(sym)
    present = ~np.isnan(V)
    cov = present.mean(1)
    ok = cov >= MIN_COVERAGE
    win = ok & (dates >= WINDOW_START)
    test = ok & (dates >= TEST_FROM) & (dates <= TEST_TO)
    Vf = np.nan_to_num(V)
    perday = Vf.sum(1)
    # volume unit B(s): mean volume per grid minute over the 252 good sessions before s (causal)
    pm = np.where(ok, perday / NMIN, np.nan)
    B = pd.Series(pm).shift(1).rolling(252, min_periods=126).mean().to_numpy()
    # clock minutes needed to fill h volume-minutes ending the minute before each checkpoint
    res = {}
    cs = np.cumsum(Vf, 1)
    for h in (5, 30, 120):
        need = h * B
        mins = []
        for m in CP:
            end = cs[:, m - 1]
            # smallest k with sum of the k minutes [m-k, m-1] >= need (within the session; longer windows reach the day before)
            k = np.full(len(dates), np.nan)
            for kk in range(1, m + 1):
                s = end - (cs[:, m - 1 - kk] if m - 1 - kk >= 0 else 0)
                hit = np.isnan(k) & (s >= need)
                k[hit] = kk
                if not np.isnan(k[test]).any():
                    break
            mins.append(k)
        K = np.stack(mins, 1)[test]
        res[f"{h}vm"] = {"median_clock_min": float(np.nanmedian(K)),
                         "share_below_2_clock_min": round(float(np.nanmean(K < 2)), 4),
                         "median_at_0700": float(np.nanmedian(K[:, 0])), "median_at_1430": float(np.nanmedian(K[:, 15])),
                         "median_at_2000": float(np.nanmedian(K[:, -1]))}
    yr = pd.Series(perday[win] / NMIN, index=dates[win].year).groupby(level=0).mean().round(1).to_dict()
    return {"market": name, "nt8_symbol": sym, "first_bar_utc": first, "last_bar_utc": last,
            "sessions_ge50pct": int(ok.sum()), "sessions_from_2016_10_03": int(win.sum()),
            "first_session": str(dates[ok][0].date()), "last_session_read": str(dates[ok][-1].date()),
            "test_sessions": int(test.sum()), "test_sessions_h1_h2": [int((test & (dates < HALF)).sum()), int((test & (dates >= HALF)).sum())],
            "test_checkpoint_rows": int(test.sum() * len(CP)),
            "grid_minutes_missing_share_test": round(float(1 - present[test].mean()), 4),
            "zero_volume_minutes_share_test": round(float((V[test] == 0).sum() / present[test].sum()), 5),
            "volume_per_grid_minute_by_year": {int(k): v for k, v in yr.items()},
            "volume_window_resolution": res}


def power(se):
    """P(range clears 0 and both halves > 0) at true add TARGET; halves independent, SE x sqrt(2) each."""
    p_all = 1 - norm.cdf(1.96 - TARGET / se)
    p_half = norm.cdf(TARGET / (se * np.sqrt(2)))
    return p_all * p_half ** 2


def mde_rule(se):
    lo, hi = 0.0, 5.0
    for _ in range(60):
        mid = (lo + hi) / 2
        p_all = 1 - norm.cdf(1.96 - mid / se)
        p_half = norm.cdf(mid / (se * np.sqrt(2)))
        lo, hi = (mid, hi) if p_all * p_half ** 2 < 0.8 else (lo, mid)
    return hi


def noise(cfd, fut_days):
    out = {}
    c1 = json.loads((TABLES / f"c1_strong_{cfd}.json").read_text())["models"]
    u2 = json.loads((TABLES / f"u2_strong_qlike_{cfd}.json").read_text())["targets"]["big_move_1h"]["models"]
    for fam in ("level", "gaps", "speed", "curvature"):
        for tag, a in (("2h_expansion_checkpoints (c1_strong)", c1[f"strong + {fam}"]),
                       ("next_hour_big_move_touches (u2_strong qlike)", u2[f"strong + {fam}"]["all"])):
            se_cfd = (a["ci"][1] - a["ci"][0]) / 3.92
            se = se_cfd * np.sqrt(a["days"] / fut_days)
            out.setdefault(fam, {})[tag] = {"cfd_days": a["days"], "cfd_rows": a["n"], "se_scaled": round(float(se), 3),
                                            "mde80_range_only": round(float(2.8 * se), 2),
                                            "mde80_full_rule": round(float(mde_rule(se)), 2),
                                            "power_at_0.3_full_rule": round(float(power(se)), 2)}
    return out


def main():
    res = {"study": "vol-surface-volume-time", "step": 0, "seed": 20261230, "target_add_pct": TARGET,
           "note": "no outcome computed; noise from clock-time CFD tables on file, scaled by sqrt(cfd days / futures test days)",
           "markets": {}}
    for name, (sym, cfd) in MKTS.items():
        h = history(name, sym)
        h["power_proxy"] = noise(cfd, h["test_sessions"])
        res["markets"][name] = h
        print(json.dumps({k: v for k, v in h.items() if k != "power_proxy"}, indent=1))
        for fam, d in h["power_proxy"].items():
            for tag, v in d.items():
                print(f"  {name} {fam:10s} {tag:45s} SE {v['se_scaled']:.3f} MDE80 {v['mde80_full_rule']:.2f} power@0.3 {v['power_at_0.3_full_rule']:.2f}")
    (OUT / "step0_power.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
