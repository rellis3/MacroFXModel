"""vwap-pullback-nq-es: the study's machinery. Prereg: forge/VWAP_PULLBACK_NQ_ES_PREREG.md.

One row per Globex session: 18:00 New York the evening before to 15:59, as 1320 one-minute bars. m = 0 is 18:00, m = 930 is the
09:30 cash open, m = 1319 is 15:59. NT8 bars are end-stamped, so every stamp is moved back one minute first (faults log 2026-11-07).
A line used in minute j is VWAP as it stood at the close of minute j-1. Entry is the OPEN of minute j+1, never inside the touch bar.
Highs and lows are the traded extremes in the NT8 bars; a missing minute carries the last close with zero volume and cannot create a touch
that the last close had not already made.
"""
from __future__ import annotations
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "analysis/output/nt8/continuous"
OUT = ROOT / "analysis/output/vwap-pullback-nq-es"
SEED = 20261224
OPEN, END = 930, 1320
WARM = 120                    # overnight share is counted from 20:00 (the band is meaningless in the first two hours)
LAST_TOUCH = 1260             # touches up to 14:59, so every trade has at least an hour to run
START, LAST_DAY = "2015-01-01", "2026-08-21"
COST = {"NQ": 0.725, "ES": 0.59}   # points per round trip: 1 tick each side + $4.50
HORIZONS = {"15": 15, "30": 30, "60": 60, "close": None}


def load(sym, start=START, end=LAST_DAY):
    d = pd.read_parquet(DATA / f"{sym}_1m_unadj.parquet", columns=["timestamp", "open", "high", "low", "close", "volume"])
    t = (d.timestamp - pd.Timedelta(minutes=1)).dt.tz_convert("America/New_York").dt.tz_localize(None)
    day = (t + pd.Timedelta(hours=6)).dt.normalize()
    m = ((t - (day - pd.Timedelta(hours=6))).dt.total_seconds() // 60).astype(int)
    d = d.assign(day=day, m=m)
    d = d[(d.m < END) & (d.day >= start) & (d.day <= end) & (d.day.dt.dayofweek < 5)].drop_duplicates(["day", "m"], keep="last")
    on = d[d.m < OPEN].groupby("day").size()
    rth = d[d.m >= OPEN].groupby("day").size()
    n = pd.DataFrame({"on": on, "rth": rth}).fillna(0)
    days = n.index[(n.on >= 600) & (n.rth >= 385)]
    info = dict(seen=len(n), kept=len(days))
    d = d[d.day.isin(days)]
    pos = days.get_indexer(d.day)
    A = {}
    for c in ("open", "high", "low", "close", "volume"):
        a = np.full((len(days), END), np.nan)
        a[pos, d.m.to_numpy()] = d[c].to_numpy(float)
        A[c] = a
    miss = np.isnan(A["close"])
    C = pd.DataFrame(A["close"]).ffill(axis=1).bfill(axis=1).to_numpy()
    s = dict(sym=sym, days=days, C=C, info=info,
             O=np.where(miss, C, A["open"]), H=np.where(miss, C, A["high"]), L=np.where(miss, C, A["low"]),
             V=np.where(miss, 0.0, A["volume"]))
    return prepare(s)


def prepare(s):
    """Adds VWAP, band, day-move sigma and the overnight trend state. Everything is trailing."""
    P = (s["H"] + s["L"] + s["C"]) / 3
    base = P[:, :1]                               # centre, so the variance does not lose precision
    cv = np.cumsum(s["V"], 1)
    cv = np.where(cv > 0, cv, np.nan)
    m1 = np.cumsum(s["V"] * (P - base), 1) / cv
    m2 = np.cumsum(s["V"] * (P - base) ** 2, 1) / cv
    s["vwap"] = base + m1
    s["band"] = np.sqrt(np.maximum(m2 - m1 ** 2, 0))
    rms = np.sqrt(np.mean(np.diff(s["C"][:, OPEN:], axis=1) ** 2, axis=1))
    s["sig"] = (pd.Series(rms).rolling(20).mean().shift(1) * np.sqrt(390)).to_numpy()
    on = slice(WARM, OPEN)
    up = (s["C"][:, on] > s["vwap"][:, on] + s["band"][:, on]).mean(1)
    dn = (s["C"][:, on] < s["vwap"][:, on] - s["band"][:, on]).mean(1)
    s["T"] = up - dn
    s["side"] = np.sign(s["T"])
    a = pd.Series(np.abs(s["T"]))
    s["cut"] = a.rolling(250, min_periods=120).quantile(2 / 3).shift(1).to_numpy()
    s["trend"] = np.abs(s["T"]) >= s["cut"]
    last = s["C"][:, OPEN - 1]
    s["onside"] = s["side"] * (last - s["vwap"][:, OPEN - 1]) > 0
    s["ok"] = np.isfinite(s["cut"]) & np.isfinite(s["sig"]) & (s["side"] != 0)
    return s


def first_touch(s, shift=0.0):
    """Minute of the first cash-session touch of VWAP + side*shift*band (line as of the previous minute). -1 if none by 14:59.
    Only valid where price sat on the trend side of that line at the 09:29 close; otherwise -2."""
    sd = s["side"][:, None]
    line = s["vwap"][:, OPEN - 1:LAST_TOUCH - 1] + sd * shift * s["band"][:, OPEN - 1:LAST_TOUCH - 1]
    hit = np.where(sd > 0, s["L"][:, OPEN:LAST_TOUCH] <= line, s["H"][:, OPEN:LAST_TOUCH] >= line)
    j = np.where(hit.any(1), hit.argmax(1) + OPEN, -1)
    valid = s["side"] * (s["C"][:, OPEN - 1] - line[:, 0]) > 0
    return np.where(valid, j, -2)


def outcome(s, i, entry_m, side, h):
    """Signed gross move in points from the open of entry_m, held h minutes (None = to the 15:59 close; h is cut at the close)."""
    x = END - 1 if h is None else np.minimum(entry_m + h - 1, END - 1)
    return side * (s["C"][i, x] - s["O"][i, entry_m])
