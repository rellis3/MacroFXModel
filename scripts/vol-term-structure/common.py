"""Shared helpers for the vol term structure book, Phase 1 (A1-A4).

Exploratory, not pre-registered. Register row: vol-term-structure-surface.
Book: plans/VOL_TERM_STRUCTURE_RESEARCH_BOOK.md.

Conventions (data-rules skill):
- Session = London calendar date, research window 00:00-22:00 London (london22), weekdays only.
- Every session is laid on a fixed grid of 1320 London minutes. A minute with no bar contributes r = 0 and is
  counted as missing; the move across the gap lands on the next bar's return, so nothing is lost.
- First return of a session is log(close/open) of its first bar, so the 22:00-00:00 gap and weekends never enter.
- Lockbox: nothing after London date 2026-08-21 is read. The local cache ends 2026-08-20 23:59 UTC, so the
  2026-08-21 session is a 1-hour stub and is dropped by the coverage rule.
- Nothing here reads R2 or any production store.
"""
from __future__ import annotations

import json
from pathlib import Path

import os
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
M1_DIR = ROOT / "VolRangeForecaster" / "data" / "m1"
OUT = ROOT / "analysis" / "output" / "vol-term-structure-surface"
DATA = OUT / "data"          # large rebuildable arrays (gitignored)
TABLES = OUT / "tables"
CHARTS = OUT / "charts"
for d in (OUT, DATA, TABLES, CHARTS):
    d.mkdir(parents=True, exist_ok=True)

class _Instruments(dict):
    """the four CFDs; futures names (book section 28, U1 futures) resolve by lookup but are not iterated by default."""
    def __missing__(self, k):
        return FUTURES[k] if k in FUTURES else REPL[k]


INSTRUMENTS = _Instruments({          # name -> (file key, currencies whose Major releases count)
    "EURUSD": ("eurusd", ("USD", "EUR")),
    "GBPUSD": ("gbpusd", ("USD", "GBP")),
    "GOLD": ("gold", ("USD",)),
    "NQ": ("nq", ("USD",)),
})
# NT8 continuous futures (unadjusted; rolls fall on Sunday evenings, outside the 00:00-22:00 London weekday grid)
FUTURES = {"NQ_F": ("nt8:NQ", ("USD",)), "GOLD_F": ("nt8:GC", ("USD",)), "EURUSD_F": ("nt8:6E", ("USD", "EUR"))}
# Book section 33 replication markets (never used in any selection). Resolved by lookup, not iterated by default.
# calendar_events.csv holds USD / EUR / GBP only, so JPY / AUD / CAD releases are absent (same file as the core 4).
REPL = {"USDJPY": ("usdjpy", ("USD",)), "AUDUSD": ("audusd", ("USD",)), "USDCAD": ("usdcad", ("USD",)),
        "EURGBP": ("eurgbp", ("EUR", "GBP")), "GBPJPY": ("gbpjpy", ("GBP",)), "SPX500": ("spx500", ("USD",)),
        "DE30": ("de30", ("EUR",)), "UK100": ("uk100", ("GBP",)),
        # book section 46 (BE8): DOW = OANDA US30 M1 (forecast/QLIKE files named DOW), US2000 = Russell
        "DOW": ("us30", ("USD",)), "US2000": ("us2000", ("USD",)),
        # book section 51 (owner 2026-12-14, "them all"): the other 20 FX on the live QLIKE board. Releases: the pair's own
        # currencies that calendar_events.csv holds (USD / EUR / GBP); pairs with none get USD (BE8 uses US majors anyway).
        **{k: (k.lower(), tuple(c for c in ("USD", "EUR", "GBP") if c in k) or ("USD",)) for k in (
            "AUDCAD", "AUDCHF", "AUDJPY", "AUDNZD", "CADCHF", "CADJPY", "CHFJPY", "EURAUD", "EURCAD", "EURCHF",
            "EURJPY", "EURNZD", "GBPAUD", "GBPCAD", "GBPCHF", "GBPNZD", "NZDCAD", "NZDJPY", "NZDUSD", "USDCHF")},
        # book section 52 (batch 3): the six commodities, OANDA M1 fetched 2026-12-15 (file key "oil" = Brent, as the ladder)
        "SILVER": ("silver", ("USD",)), "COPPER": ("copper", ("USD",)), "WTI": ("wti", ("USD",)), "BRENT": ("oil", ("USD",)),
        "PLATINUM": ("platinum", ("USD",)), "PALLADIUM": ("palladium", ("USD",))}
FUT_CFD = {"NQ_F": "NQ", "GOLD_F": "GOLD", "EURUSD_F": "EURUSD"}
MAIN = Path(os.environ.get("MFX_MAIN", r"c:/Users/relli/OneDrive/Documents/Programming/Trading/v2 trading model/MacroFXModel"))
WINDOW_START = pd.Timestamp("2016-10-03")   # first Monday of 2016-10; earlier 2016 data is warm-up only
# Owner 2026-12-02: "Unlock August to now for everything". DATA_END = last complete London session in the extended
# M1 (2026-08-20 + forward download to 2026-12-02 19:30 UTC). VTS_END=2026-08-20 reproduces the pre-unlock runs.
DATA_END = pd.Timestamp(os.environ.get("VTS_END", "2026-12-01"))
LOCKBOX_LAST = DATA_END   # last London date read
NMIN = 1320                                  # 00:00-22:00 London
# Line touches: first scored minute (London grid). 125 = 02:05, the C3b choice every study to 2026-12-10 used (untested).
# VTS_T0=1 (owner 2026-12-10, "run from midnight London as that's the anchor") scores touches from 00:01; the hour-of-day
# dummies then run from hour 0 (base) instead of hours 0-2 lumped (base). Default unchanged.
TOUCH_T0 = int(os.environ.get("VTS_T0", "125"))
HR_LO = 0 if TOUCH_T0 < 120 else 2
HOURS = [f"hr_{h}" for h in range(HR_LO + 1, 20)]
MIN_COVERAGE = 0.5                           # sessions with < 50% of grid minutes are dropped (holidays, stubs)

# Horizons in grid minutes. 1d = one london22 session; 1w = 5 sessions; 4w = 20 sessions.
HORIZONS = {"5m": 5, "30m": 30, "2h": 120, "1d": NMIN, "1w": 5 * NMIN, "4w": 20 * NMIN}
PAIRS = [("5m", "2h"), ("30m", "1d"), ("2h", "1w"), ("1d", "4w")]
LAG_MULTS = (0.5, 1.0, 2.0)     # lag l = mult x horizon
SPAN_MULTS = (3, 5, 10)         # EMA span = steps x horizon
CANON = (1.0, 5)                # canonical (lag mult, span steps) used for tables and A4


def load_m1(name: str) -> pd.DataFrame:
    key = INSTRUMENTS[name][0]
    if key.startswith("nt8:"):                      # NT8 bars are end-stamped: minute start = stamp - 1 min
        df = pd.read_parquet(MAIN / "analysis" / "output" / "nt8" / "continuous" / f"{key[4:]}_1m_unadj.parquet")
        df.index = pd.DatetimeIndex(pd.to_datetime(df.pop("timestamp"), utc=True)) - pd.Timedelta(minutes=1)
        return df[["open", "high", "low", "close"]].astype("float64")
    df = pd.read_parquet(M1_DIR / f"{key}_m1.parquet")
    if isinstance(df.index, pd.DatetimeIndex):
        t = df.index.tz_localize("UTC") if df.index.tz is None else df.index.tz_convert("UTC")
    else:
        tcol = "datetime" if "datetime" in df.columns else "time"
        t = pd.DatetimeIndex(pd.to_datetime(df[tcol], utc=True))
        df = df.drop(columns=[tcol])
    df.index = t
    df = df[["open", "high", "low", "close"]].astype("float64")
    return df


def build_grid(df: pd.DataFrame) -> dict:
    """Lay M1 bars on a (session x 1320 London-minute) grid.

    Returns dict with dates (London dates), open/high/low/close matrices (NaN where no bar), utc0 (UTC epoch
    seconds of each session's 00:00 London), dup count and raw bar count per session (before coverage filter).
    """
    n_dup = int(df.index.duplicated().sum())
    df = df[~df.index.duplicated(keep="first")]
    lt = df.index.tz_convert("Europe/London")
    ldate = lt.normalize().tz_localize(None)
    minute = (lt.hour * 60 + lt.minute).to_numpy()
    keep = (minute < NMIN) & (lt.weekday < 5) & (ldate <= LOCKBOX_LAST)
    df, ldate, minute = df[keep], ldate[keep], minute[keep]
    dates, sidx = np.unique(ldate.to_numpy(), return_inverse=True)
    S = len(dates)
    mats = {}
    for c in ("open", "high", "low", "close"):
        m = np.full((S, NMIN), np.nan)
        m[sidx, minute] = df[c].to_numpy()
        mats[c] = m
    nbars = np.bincount(sidx, minlength=S)
    dates = pd.DatetimeIndex(dates)
    utc0 = np.array([pd.Timestamp(d).tz_localize("Europe/London").tz_convert("UTC").value // 10**9 for d in dates])
    return {"dates": dates, **mats, "nbars_raw": nbars, "n_dup": n_dup, "utc0": utc0}


def returns_from_grid(g: dict):
    """1-minute log returns on the grid. Missing minute -> 0 (flagged). First bar of a session -> log(c/o)."""
    c = g["close"]
    o = g["open"]
    present = ~np.isnan(c)
    cf = pd.DataFrame(c.T).ffill().to_numpy().T        # forward-fill within session (rows = sessions)
    prev = np.empty_like(cf)
    prev[:, 1:] = cf[:, :-1]
    prev[:, 0] = np.nan
    r = np.log(c / prev)
    first = present & np.isnan(prev)                  # first bar of the session
    r[first] = np.log(c[first] / o[first])
    r[~present] = 0.0
    r = np.nan_to_num(r, nan=0.0)
    return r, present


def london_minutes_to_key(dates: pd.DatetimeIndex) -> np.ndarray:
    """Per-session offset (minutes) to add to London minutes >= 12:00 so the afternoon is keyed on New York time.

    Normal weeks London - NY = 5h -> offset 0. In the US/UK DST mismatch weeks (March and late Oct/early Nov)
    London - NY = 4h -> afternoon London minute m is New York-equivalent minute m + 60.
    """
    off = np.zeros(len(dates), dtype=int)
    for i, d in enumerate(dates):
        noon = pd.Timestamp(d) + pd.Timedelta(hours=12)
        lo = noon.tz_localize("Europe/London").utcoffset()
        ny = noon.tz_localize("Europe/London").tz_convert("America/New_York").utcoffset()
        diff_h = (lo - ny).total_seconds() / 3600
        off[i] = int(round((5 - diff_h) * 60))
    return off


def ema(x: np.ndarray, span: float) -> np.ndarray:
    return pd.Series(x).ewm(span=span, adjust=False, ignore_na=True).mean().to_numpy()


def lagdiff(x: np.ndarray, lag: int) -> np.ndarray:
    out = np.full_like(x, np.nan)
    out[lag:] = x[lag:] - x[:-lag]
    return out


def rolling_sum(x: np.ndarray, k: int) -> np.ndarray:
    cs = np.concatenate([[0.0], np.cumsum(x)])
    out = np.full(len(x), np.nan)
    out[k - 1:] = cs[k:] - cs[:-k]
    return out


def save_json(obj, path: Path):
    def conv(o):
        if isinstance(o, (np.floating,)):
            return None if not np.isfinite(o) else float(o)
        if isinstance(o, (np.integer,)):
            return int(o)
        if isinstance(o, np.ndarray):
            return [conv(v) for v in o.tolist()]
        if isinstance(o, float) and not np.isfinite(o):
            return None
        if isinstance(o, dict):
            return {str(k): conv(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            return [conv(v) for v in o]
        if isinstance(o, pd.Timestamp):
            return o.strftime("%Y-%m-%d")
        return o
    path.write_text(json.dumps(conv(obj), indent=1), encoding="utf-8")


EVENT_TYPES = ["fomc", "nfp", "us_cpi", "cb_local", "us_major", "local_major", "us_moderate", "local_moderate",
               "us_standard"]


def load_events(currencies, include_standard: bool = False) -> pd.DataFrame:
    """Scheduled releases for the given currencies from calendar_events.csv (UTC stamps, to 2026-07-02).

    Major and Moderate impact (Moderate added after the first A2 run left 13:30 / 15:00 bumps from releases such as
    weekly jobless claims). Exact duplicates dropped; releases at the same UTC minute are one cluster typed by its
    most important member: fomc, nfp, us_cpi, cb_local, us_major, local_major, us_moderate, local_moderate.
    Sessions after the calendar ends are 'unknown'.
    include_standard (A2 run 3): also Standard-impact US releases stamped at the US data minutes (08:30 or 10:00
    New York time), typed us_standard.
    """
    c = pd.read_csv(ROOT / "calendar_events.csv", encoding="latin-1", low_memory=False)
    c = c[c["ccy"].isin(currencies)].drop_duplicates()
    c["t"] = pd.to_datetime(c["datetime_raw"], format="%Y-%m-%d %H:%M:%S", errors="coerce", utc=True)
    c = c.dropna(subset=["t"])
    ev, us = c["event"], c["ccy"] == "USD"
    fomc = us & ev.str.contains(r"Fed Interest Rate Decision|FOMC Economic Projections|Fed Press Conference|FOMC Statement",
                                case=False, regex=True)
    nfp = us & ev.str.contains(r"Payroll|Non.?Farm", case=False, regex=True)
    cpi = us & ev.str.contains(r"Inflation Rate|Consumer Price", case=False, regex=True) & (c["impact"] == "Major")
    cb = ~us & ev.str.contains(r"Interest Rate Decision|Deposit Facility|ECB Press Conference|Monetary Policy",
                               case=False, regex=True)
    major = c["impact"] == "Major"
    mod = c["impact"] == "Moderate"
    ny = c["t"].dt.tz_convert("America/New_York")
    std_slot = us & (c["impact"] == "Standard") & (((ny.dt.hour == 8) & (ny.dt.minute == 30)) |
                                                   ((ny.dt.hour == 10) & (ny.dt.minute == 0)))
    if not include_standard:
        std_slot = std_slot & False
    typ = np.select([fomc, nfp, cpi, cb, us & major, ~us & major, us & mod, ~us & mod, std_slot], EVENT_TYPES, default="")
    c["cls"] = typ
    c = c[c["cls"] != ""]
    c["rk"] = c["cls"].map({t: i for i, t in enumerate(EVENT_TYPES)})
    g = c.sort_values("rk").groupby("t", as_index=False).first()[["t", "cls"]]
    return g.sort_values("t").reset_index(drop=True)


CAL_END = pd.Timestamp("2026-07-02")
