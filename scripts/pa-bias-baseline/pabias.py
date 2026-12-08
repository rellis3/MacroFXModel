"""pa-bias-baseline: shared library (EXPLORATORY, not pre-registered).

Steps 1-2 of the fresh price-action bias system: the decision panel, the labels, and the benchmark sides any bias
model has to beat. No model here.

Clocks
  decision   00:00 Europe/London on each weekday London date (the desk's midnight; Jordan's entry clock)
  p0         close of the last M1 bar that starts before the decision (bar t covers [t, t+1m))
  sigma      std of log returns of NY-close daily bars (17:00 New York roll, n >= 60 M1 bars) over the trailing
             60 bars whose last minute closed at or before the decision (data-rules item 2)
  horizon H  H London sessions: the path runs from the decision to the decision H weekdays later

Labels (all from M1 at or after the decision, never before)
  fz_H   log(p_end / p0) / (sigma * sqrt(H))                     forward return in horizon sigma
  tb_H   first touch of p0 * exp(+-K sigma sqrt(H)) on the M1 high/low path:
         +1 up first, -1 down first, 0 neither by the end, 2 both inside the same minute (order unknown).
         A 2 is scored as a loss for whichever side was called (honest) and as a win (optimistic).

Benchmark sides (all from data closed before the decision)
  long   always +1
  drift  sign of the expanding mean of fz_H over labels already RESOLVED (end <= decision), >= 60 of them
  tr20   sign of the 20-NY-day log return;  tr60 the same over 60
  rev1   minus the sign of the last NY day's return
  cloc   +1 if the last NY day closed in the upper half of its range, else -1
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

REPO = Path(__file__).resolve().parents[2]
M1_DIR = REPO / "VolRangeForecaster" / "data" / "m1"

FX = ["audcad", "audchf", "audjpy", "audnzd", "audusd", "cadchf", "cadjpy", "chfjpy", "euraud", "eurcad", "eurchf",
      "eurgbp", "eurjpy", "eurnzd", "eurusd", "gbpaud", "gbpcad", "gbpchf", "gbpjpy", "gbpnzd", "gbpusd", "nzdcad",
      "nzdjpy", "nzdusd", "usdcad", "usdchf", "usdjpy"]
METAL = ["gold"]
INDEX = ["nq", "spx500", "us30", "de30", "uk100", "us2000"]
INSTRUMENTS = FX + METAL + INDEX
CLASS = {**{k: "fx" for k in FX}, **{k: "metal" for k in METAL}, **{k: "index" for k in INDEX}}

HORIZONS = (1, 5, 20)
K = 1.0                 # barrier in horizon sigma
SIG_WIN, SIG_MIN = 60, 40
DRIFT_MIN = 60
ARMS = ["long", "drift", "tr20", "tr60", "rev1", "cloc"]


def below_normal():
    try:
        import psutil
        psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    except Exception:
        pass


def load_m1(key: str) -> pd.DataFrame:
    df = pd.read_parquet(M1_DIR / f"{key}_m1.parquet", columns=["open", "high", "low", "close", "volume"])
    idx = df.index
    if idx.tz is None:
        idx = idx.tz_localize("UTC")
    df.index = idx.tz_convert("UTC")
    df = df[~df.index.duplicated(keep="last")].sort_index()
    return df


def ny_daily(m1: pd.DataFrame) -> pd.DataFrame:
    """NY-close daily bars. close_ts = end of the day's last minute (when the bar is known)."""
    ny = m1.index.tz_convert("America/New_York")
    day = (ny + pd.Timedelta(hours=7)).tz_localize(None).normalize()
    g = m1.groupby(day.values)
    d = pd.DataFrame({"o": g.open.first(), "h": g.high.max(), "l": g.low.min(), "c": g.close.last(),
                      "n": g.size(), "close_ts": g.apply(lambda x: x.index[-1]) + pd.Timedelta(minutes=1)})
    d = d[d.n >= 60].copy()
    d["r"] = np.log(d.c).diff()
    d["sig"] = d.r.rolling(SIG_WIN, min_periods=SIG_MIN).std()
    d["tr20"] = np.log(d.c / d.c.shift(20))
    d["tr60"] = np.log(d.c / d.c.shift(60))
    rng = (d.h - d.l).replace(0, np.nan)
    d["cloc"] = (d.c - d.l) / rng
    return d


def decision_times(m1: pd.DataFrame) -> pd.DatetimeIndex:
    lon = m1.index.tz_convert("Europe/London")
    dates = pd.DatetimeIndex(np.unique(lon.tz_localize(None).normalize()))
    dates = dates[dates.dayofweek < 5]
    return dates.tz_localize("Europe/London").tz_convert("UTC")


def _first_true(mask: np.ndarray) -> int:
    i = int(np.argmax(mask))
    return i if mask[i] else -1


def build_panel(key: str, m1: pd.DataFrame | None = None) -> pd.DataFrame:
    if m1 is None:
        m1 = load_m1(key)
    t = m1.index.values
    hi, lo, cl = m1.high.values, m1.low.values, m1.close.values
    d = ny_daily(m1)
    dec = decision_times(m1)

    # point-in-time daily state: the last NY day closed at or before the decision
    left = pd.DataFrame({"t_dec": dec})
    right = d.reset_index(names="ny_day")[["ny_day", "close_ts", "sig", "tr20", "tr60", "r", "cloc"]]
    right["close_ts"] = right["close_ts"].astype(left["t_dec"].dtype)
    P = pd.merge_asof(left.sort_values("t_dec"), right.sort_values("close_ts"),
                      left_on="t_dec", right_on="close_ts", direction="backward")
    i0 = np.searchsorted(t, dec.values, side="left")
    P["i0"] = i0
    ok_prev = i0 > 0
    P["p0"] = np.where(ok_prev, cl[np.maximum(i0 - 1, 0)], np.nan)
    last_ts = np.where(ok_prev, t[np.maximum(i0 - 1, 0)], np.datetime64("NaT"))
    P["stale_h"] = (dec.values - last_ts) / np.timedelta64(1, "h")
    P["inst"] = key
    P["cls"] = CLASS[key]
    P["date"] = dec.tz_convert("Europe/London").tz_localize(None).normalize()
    good = ok_prev & (P.stale_h.values <= 80) & P.sig.notna().values & (P.sig.values > 0)

    n = len(P)
    for H in HORIZONS:
        fz = np.full(n, np.nan); tb = np.full(n, np.nan); tend = np.full(n, np.datetime64("NaT"), dtype="datetime64[ns]")
        nb = np.zeros(n, dtype=np.int64)
        for k in range(n - H):
            if not good[k]:
                continue
            a, b = i0[k], i0[k + H]
            if b - a < 60 * H:          # too thin a path (holiday stubs) -> no label
                continue
            p0, s = P.p0.values[k], P.sig.values[k] * np.sqrt(H)
            fz[k] = np.log(cl[b - 1] / p0) / s
            up, dn = p0 * np.exp(K * s), p0 * np.exp(-K * s)
            iu = _first_true(hi[a:b] >= up); idn = _first_true(lo[a:b] <= dn)
            if iu < 0 and idn < 0:
                tb[k] = 0
            elif idn < 0 or (iu >= 0 and iu < idn):
                tb[k] = 1
            elif iu < 0 or idn < iu:
                tb[k] = -1
            else:
                tb[k] = 2
            tend[k] = dec.values[k + H]
            nb[k] = b - a
        P[f"fz{H}"] = fz; P[f"tb{H}"] = tb; P[f"tend{H}"] = tend; P[f"nb{H}"] = nb
        # expanding drift from labels resolved by the decision (end <= t_dec), same instrument
        res = P.loc[~np.isnan(fz), [f"tend{H}", f"fz{H}"]].sort_values(f"tend{H}")
        cum = np.cumsum(res[f"fz{H}"].values)
        cnt = np.searchsorted(res[f"tend{H}"].values, dec.values, side="right")
        with np.errstate(invalid="ignore", divide="ignore"):
            mean = np.where(cnt >= DRIFT_MIN, cum[np.maximum(cnt - 1, 0)] / np.maximum(cnt, 1), np.nan)
        P[f"driftz{H}"] = mean

    P = P[good].copy()
    P["s_long"] = 1.0
    P["s_tr20"] = np.sign(P.tr20)
    P["s_tr60"] = np.sign(P.tr60)
    P["s_rev1"] = -np.sign(P.r)
    P["s_cloc"] = np.where(P.cloc.isna(), np.nan, np.where(P.cloc > 0.5, 1.0, -1.0))
    for H in HORIZONS:
        P[f"s_drift{H}"] = np.sign(P[f"driftz{H}"])
    P = P.replace({"s_tr20": {0: np.nan}, "s_tr60": {0: np.nan}, "s_rev1": {0: np.nan}})
    return P.drop(columns=["i0"]).reset_index(drop=True)


FEATURE_COLS = ["p0", "sig", "tr20", "tr60", "r", "cloc", "ny_day", "driftz1", "driftz5", "driftz20"]
