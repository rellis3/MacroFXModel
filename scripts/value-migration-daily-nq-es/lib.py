"""value-migration-daily-nq-es: the study's machinery. Prereg: forge/VALUE_MIGRATION_DAILY_NQ_ES_PREREG.md.

Sessions, bars and sigma come from the vwap-pullback-nq-es loader (Globex sessions as 1320 one-minute bars, m = 930 is 09:30 New York).
The profile of a cash session (09:30-15:59) spreads each minute's volume evenly over the price rows between its low and high.
Everything used on day D comes from the two full sessions before it. Entry is the 09:30 open. Highs and lows are the traded extremes
in the NT8 bars; a missing minute carries the last close with zero volume.
"""
from __future__ import annotations
import importlib.util
from pathlib import Path
import numpy as np
import pandas as pd

_p = Path(__file__).resolve().parents[1] / "vwap-pullback-nq-es/lib.py"
_s = importlib.util.spec_from_file_location("vwaplib", _p); V = importlib.util.module_from_spec(_s); _s.loader.exec_module(V)
ROOT, OPEN, END, COST, SEED = V.ROOT, V.OPEN, V.END, V.COST, 20261225
OUT = ROOT / "analysis/output/value-migration-daily-nq-es"
ROW = 0.025          # price row of the profile, in trailing day-moves (NQ about 6 points, ES about 1, recently)
TICK, LAST_TOUCH = 0.25, V.LAST_TOUCH
SHIFTS = (-0.5, -0.25, 0.25, 0.5)
MAXGAP = 5           # calendar days between neighbouring sessions used together


def profile(h, l, w, row):
    """POC, VAH, VAL of one session. h, l, w = high, low and weight of each minute. Value area = 70%, grown one row at a time from the POC."""
    a = np.floor(l / row + 1e-9).astype(int); b = np.floor(h / row + 1e-9).astype(int); z = a.min(); n = b.max() - z + 1
    d = np.zeros(n + 1); q = w / (b - a + 1); np.add.at(d, a - z, q); np.add.at(d, b - z + 1, -q)
    p = np.maximum(np.cumsum(d)[:n], 0); c = (p * np.arange(n)).sum() / p.sum()
    top = np.flatnonzero(p >= p.max() * (1 - 1e-9)); k = int(top[np.abs(top - c).argmin()])
    lo = hi = k; got, need = p[k], 0.7 * p.sum()
    while got < need - 1e-9:
        up = p[hi + 1] if hi + 1 < n else -1; dn = p[lo - 1] if lo > 0 else -1
        if up >= dn: hi += 1; got += up
        else: lo -= 1; got += dn
    return (k + z + .5) * row, (hi + z + 1) * row, (lo + z) * row


def contracts(sym, days):
    d = pd.read_parquet(V.DATA / f"{sym}_1m_unadj.parquet", columns=["timestamp", "contract"])
    t = (d.timestamp - pd.Timedelta(minutes=1)).dt.tz_convert("America/New_York").dt.tz_localize(None)
    g = d.contract.groupby((t + pd.Timedelta(hours=6)).dt.normalize())
    assert (g.nunique().reindex(days) == 1).all(), "a session mixes contracts"
    return g.first().reindex(days).to_numpy()


def load(sym):
    s = V.load(sym); s["contract"] = contracts(sym, s["days"]); return prepare(s)


def prepare(s):
    n = len(s["days"]); P = {k: np.full((n, 3), np.nan) for k in ("vol", "tick", "time")}
    for i in range(n):
        if not np.isfinite(s["sig"][i]): continue
        c = slice(OPEN, END); h, l, v = s["H"][i, c], s["L"][i, c], s["V"][i, c]; row = max(TICK, round(ROW * s["sig"][i] / TICK) * TICK)
        P["vol"][i] = profile(h, l, v, row); P["tick"][i] = profile(h, l, v, TICK); P["time"][i] = profile(h, l, np.ones(len(h)), row)
    s["P"] = P; s["cl"] = s["C"][:, -1]
    gap = np.r_[99, np.diff(s["days"].values).astype("timedelta64[D]").astype(int)]; same = np.r_[False, s["contract"][1:] == s["contract"][:-1]]
    link = (gap <= MAXGAP) & same                       # session i follows i-1 closely and on the same contract
    s["ok"] = np.isfinite(s["sig"]) & link & np.r_[False, link[:-1]] & np.isfinite(np.r_[np.full(2, np.nan), P["vol"][:-2, 0]])
    s["ok3"] = s["ok"] & np.r_[False, s["ok"][:-1]]
    s["fwd"] = np.r_[link[1:], False]                   # the next session is also usable (two-session horizon)
    return s


def lag(x, k):
    y = np.full(x.shape, np.nan); y[k:] = x[:-k]; return y


def signals(s):
    """Direction for day D, from the sessions D-1 and D-2 only. 0 = no view."""
    ok = s["ok"]; P = s["P"]; z = lambda x, m=ok: np.where(m, np.nan_to_num(np.sign(x)), 0).astype(int)
    d = lambda k, j: lag(P[k][:, j], 1) - lag(P[k][:, j], 2)
    poc, vah, val = d("vol", 0), d("vol", 1), d("vol", 2); q = {}
    q["poc"] = z(poc)
    q["value"] = np.where((np.sign(vah) == np.sign(poc)) & (np.sign(val) == np.sign(poc)), q["poc"], 0)
    q["twin"] = z(lag(s["cl"], 1) - lag(s["cl"], 2))
    a, b = lag(P["vol"], 1), lag(P["vol"], 2)
    q["separate"] = np.where(ok, (a[:, 2] >= b[:, 1]).astype(int) - (a[:, 1] <= b[:, 2]).astype(int), 0)
    size = np.abs(poc) / s["sig"]; size[~ok] = np.nan; cut = pd.Series(size).rolling(250, min_periods=120).quantile(2 / 3).shift(1).to_numpy()
    q["large"] = np.where(size >= cut, q["poc"], 0)
    q["run2"] = np.where(s["ok3"] & (q["poc"] == np.r_[0, q["poc"][:-1]]), q["poc"], 0)
    q["tickpoc"], q["timepoc"] = z(d("tick", 0)), z(d("time", 0))
    s["x_poc"] = np.where(ok, poc / s["sig"], np.nan); s["x_px"] = np.where(ok, (lag(s["cl"], 1) - lag(s["cl"], 2)) / s["sig"], np.nan)
    return q


def returns(s):
    """Unsigned gross move of day D in day-moves from the 09:30 open (globex: from the 18:00 open)."""
    O, C, g = s["O"], s["C"], s["sig"]; o = O[:, OPEN]
    nx = np.where(s["fwd"], np.r_[s["cl"][1:], np.nan], np.nan)
    return {"1030": (C[:, OPEN + 59] - o) / g, "1200": (C[:, OPEN + 149] - o) / g, "close": (s["cl"] - o) / g, "globex": (s["cl"] - O[:, 0]) / g, "2day": (nx - o) / g}


def edge_touch(s, side, k=0.0):
    """First cash-session touch (to 14:59) of the prior value edge moved k day-moves (+ = towards the trade side): VAL for longs, VAH for shorts.
    -1 no touch, -2 no view or the 09:30 open is already through the line."""
    e = lag(s["P"]["vol"], 1); line = np.where(side > 0, e[:, 2], e[:, 1]) + side * k * s["sig"]
    c = slice(OPEN, LAST_TOUCH); hit = np.where(side[:, None] > 0, s["L"][:, c] <= line[:, None], s["H"][:, c] >= line[:, None])
    j = np.where(hit.any(1), hit.argmax(1) + OPEN, -1)
    return np.where((side != 0) & (side * (s["O"][:, OPEN] - line) > 0), j, -2)


def race(s, side, j, q=0.25):
    """1 if price goes q day-moves with the trade before q against it, from the open after the touch; tie or neither = 0.5."""
    x = np.full(len(side), np.nan)
    for i in np.flatnonzero(j > 0):
        e = j[i] + 1; px = s["O"][i, e]; w = q * s["sig"][i]; up, dn = s["H"][i, e:] - px >= w, px - s["L"][i, e:] >= w
        f, a = (up, dn) if side[i] > 0 else (dn, up); f = f.argmax() if f.any() else 9999; a = a.argmax() if a.any() else 9999
        x[i] = .5 if a == f else float(f < a)
    return x


def edge_net(s, side, j, h):
    x = np.full(len(side), np.nan); i = np.flatnonzero(j > 0); e = j[i] + 1; t = np.full(len(i), END - 1) if h is None else np.minimum(e + h - 1, END - 1)
    x[i] = (side[i] * (s["C"][i, t] - s["O"][i, e]) - COST[s["sym"]]) / s["sig"][i]; return x
