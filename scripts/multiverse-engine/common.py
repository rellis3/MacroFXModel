"""Shared pieces of the Multiverse engine (plans/MULTIVERSE_ENGINE.md, forge/MULTIVERSE_ENGINE_PREREG.md).

Sessions are London calendar dates, 00:00-22:00 London, in 15-minute slots (88 a session). A day is stored as the
cumulative log return of each slot's close, high and low from the session open. sigma_pt is the square root of the
mean realised variance (sum of squared slot log returns) of the PREVIOUS 10 sessions, so it never sees the day itself,
and the live server computes the same number from 20 days of 15-minute bars (js/core/multiverse.js sigmaFromSessions).

The cloud functions here are the reference implementation of js/core/multiverse.js; js/core/multiverse.test.mjs checks
the two agree on the fixture this module writes (make_fixture).
"""
from __future__ import annotations

import base64
import json
import re
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis" / "output" / "multiverse-engine"
LIB_DIR = OUT / "library"
SEED = 20261212
LOCKBOX_END = "2026-08-21"

SLOT_MIN = 15
SLOTS = 22 * 60 // SLOT_MIN          # 88
SIGMA_LOOKBACK = 10
VOLMOM_LOOKBACK = 3
SCALE = 1000                          # live export: Int16 in 1/1000 sigma units

# Kernel settings, fixed in the prereg (section 3). Changing one is an amendment.
KERNEL = dict(bw_volmom=0.35, bw_range=0.5, bw_rv=0.5, tag_miss=0.35, wd_miss=0.8, half_life_years=4.0, rv_eps=1e-4)

TAG_NONE, TAG_HIGH, TAG_US_T1 = 0, 1, 2

# desk name -> (bid/ask parquet key, research M1 key, currencies for the calendar tag)
INSTRUMENTS = {
    "EURUSD": ("eurusd", "eurusd", ("EUR", "USD")), "GBPUSD": ("gbpusd", "gbpusd", ("GBP", "USD")),
    "USDJPY": ("usdjpy", "usdjpy", ("USD", "JPY")), "AUDUSD": ("audusd", "audusd", ("AUD", "USD")),
    "NZDUSD": ("nzdusd", "nzdusd", ("NZD", "USD")), "USDCAD": ("usdcad", "usdcad", ("USD", "CAD")),
    "USDCHF": ("usdchf", "usdchf", ("USD", "CHF")), "GBPJPY": ("gbpjpy", "gbpjpy", ("GBP", "JPY")),
    "EURGBP": ("eurgbp", "eurgbp", ("EUR", "GBP")), "EURJPY": ("eurjpy", "eurjpy", ("EUR", "JPY")),
    "EURCHF": ("eurchf", "eurchf", ("EUR", "CHF")), "GBPCHF": ("gbpchf", "gbpchf", ("GBP", "CHF")),
    "AUDJPY": ("audjpy", "audjpy", ("AUD", "JPY")), "CADJPY": ("cadjpy", "cadjpy", ("CAD", "JPY")),
    "EURAUD": ("euraud", "euraud", ("EUR", "AUD")), "EURCAD": ("eurcad", "eurcad", ("EUR", "CAD")),
    "EURNZD": ("eurnzd", "eurnzd", ("EUR", "NZD")), "GBPAUD": ("gbpaud", "gbpaud", ("GBP", "AUD")),
    "GBPCAD": ("gbpcad", "gbpcad", ("GBP", "CAD")), "AUDCAD": ("audcad", "audcad", ("AUD", "CAD")),
    "NZDCAD": ("nzdcad", "nzdcad", ("NZD", "CAD")), "NZDJPY": ("nzdjpy", "nzdjpy", ("NZD", "JPY")),
    "GBPNZD": ("gbpnzd", "gbpnzd", ("GBP", "NZD")), "AUDNZD": ("audnzd", "audnzd", ("AUD", "NZD")),
    "AUDCHF": ("audchf", "audchf", ("AUD", "CHF")), "NZDCHF": ("nzdchf", "nzdchf", ("NZD", "CHF")),
    "CADCHF": ("cadchf", "cadchf", ("CAD", "CHF")), "CHFJPY": ("chfjpy", "chfjpy", ("CHF", "JPY")),
    "GOLD": ("gold", "xauusd", ("USD",)), "NQ": ("nq", "nq", ("USD",)), "SPX500": ("spx", "spx500", ("USD",)),
    "US30": ("dow", "us30", ("USD",)), "DE30": ("dax", "de30", ("EUR",)), "UK100": ("uk100", "uk100", ("GBP",)),
    "US2000": ("us2000", "us2000", ("USD",)),
}

US_T1 = re.compile(r"payroll|nonfarm|non farm|inflation rate|consumer price|\bcpi\b|producer price|\bppi\b|"
                   r"fed interest rate decision|fomc statement|fomc economic projections|fed press conference", re.I)
US_T1_EXCLUDE = re.compile(r"revision|weekly|adp|expectations|speech|minutes", re.I)


# ── calendar tags ────────────────────────────────────────────────────────────────────────────────────────────────

def load_calendar() -> pd.DataFrame:
    """Both calendar files, columns date (str), ccy, impact, event. The 2026-07-02 seam is noted in the library meta."""
    frames = []
    a = ROOT / "calendar_events.csv"
    if a.exists():
        frames.append(pd.read_csv(a, encoding="latin-1", usecols=["date", "ccy", "impact", "event"], dtype=str))
    b = ROOT / "calendar_events_nasdaq.csv"
    if b.exists():
        frames.append(pd.read_csv(b, usecols=["date", "ccy", "impact", "event"], dtype=str))
    if not frames:
        return pd.DataFrame(columns=["date", "ccy", "impact", "event"])
    cal = pd.concat(frames, ignore_index=True).dropna(subset=["date", "ccy"])
    cal["date"] = cal["date"].str.slice(0, 10)
    return cal


def tags_for(dates: list[str], ccys: tuple[str, ...], cal: pd.DataFrame) -> np.ndarray:
    """Per date: 2 when a US CPI/NFP/PPI/FOMC release falls on it, 1 for another Major event in the instrument's
    currencies, else 0. Dates after the calendar's coverage are 0 (data-rules: never impute; they get the clock weight)."""
    major = cal[cal["impact"].str.lower().isin(["major", "high"])]
    us = major[(major["ccy"] == "USD") & major["event"].fillna("").str.contains(US_T1) &
               ~major["event"].fillna("").str.contains(US_T1_EXCLUDE)]
    t1 = set(us["date"]) if "USD" in ccys else set()
    hi = set(major[major["ccy"].isin(ccys)]["date"])
    return np.array([TAG_US_T1 if d in t1 else TAG_HIGH if d in hi else TAG_NONE for d in dates], dtype=np.int8)


# ── sessions ─────────────────────────────────────────────────────────────────────────────────────────────────────

def sessions_from_bars(df: pd.DataFrame, min_fill: float = 0.6) -> dict:
    """Bars (time = bar open, UTC naive or aware; open/high/low/close) -> London sessions in 15-minute slots.

    Returns dict(dates, open, C, H, L) with C/H/L shape [n, SLOTS] as cumulative log return from the session open.
    A slot with no bar carries the previous close (high = low = close). Sessions with under min_fill of slots
    populated are dropped (holidays, half days)."""
    t = pd.to_datetime(df["time"])
    t = t.dt.tz_localize("UTC") if t.dt.tz is None else t.dt.tz_convert("UTC")
    lt = t.dt.tz_convert("Europe/London")
    mins = lt.dt.hour * 60 + lt.dt.minute
    keep = (mins < SLOTS * SLOT_MIN) & (lt.dt.weekday < 5)
    d = pd.DataFrame({"date": lt.dt.strftime("%Y-%m-%d")[keep].values, "slot": (mins[keep] // SLOT_MIN).values,
                      "o": df["open"].values[keep], "h": df["high"].values[keep], "l": df["low"].values[keep],
                      "c": df["close"].values[keep]})
    g = d.groupby(["date", "slot"], sort=True).agg(o=("o", "first"), h=("h", "max"), l=("l", "min"), c=("c", "last"))
    dates, opens, Cs, Hs, Ls = [], [], [], [], []
    for date, s in g.groupby(level=0, sort=True):
        s = s.droplevel(0)
        if len(s) < min_fill * SLOTS:
            continue
        o = float(s["o"].iloc[0])
        c = np.full(SLOTS, np.nan); h = np.full(SLOTS, np.nan); lo = np.full(SLOTS, np.nan)
        idx = s.index.values.astype(int)
        c[idx] = s["c"].values; h[idx] = s["h"].values; lo[idx] = s["l"].values
        c = pd.Series(c).ffill().fillna(o).values
        h = np.where(np.isnan(h), c, h); lo = np.where(np.isnan(lo), c, lo)
        if not (o > 0 and np.all(c > 0)):
            continue
        dates.append(date); opens.append(o)
        Cs.append(np.log(c / o)); Hs.append(np.log(np.maximum(h, c) / o)); Ls.append(np.log(np.minimum(lo, c) / o))
    return dict(dates=dates, open=np.array(opens), C=np.array(Cs).reshape(-1, SLOTS),
                H=np.array(Hs).reshape(-1, SLOTS), L=np.array(Ls).reshape(-1, SLOTS))


def session_rv(C: np.ndarray) -> np.ndarray:
    """Realised variance of each session: sum of squared slot log returns (the first slot from the open)."""
    r = np.diff(np.concatenate([np.zeros((len(C), 1)), C], axis=1), axis=1)
    return (r ** 2).sum(axis=1)


def sigma_and_volmom(rv: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """sigma_pt[i] = sqrt(mean rv[i-10..i-1]); volmom[i] = mean rv[i-3..i-1] / sigma_pt[i]^2. NaN for the first 10."""
    n = len(rv)
    sig = np.full(n, np.nan); vm = np.full(n, np.nan)
    cs = np.concatenate([[0.0], np.cumsum(rv)])
    for i in range(SIGMA_LOOKBACK, n):
        m10 = (cs[i] - cs[i - SIGMA_LOOKBACK]) / SIGMA_LOOKBACK
        m3 = (cs[i] - cs[i - VOLMOM_LOOKBACK]) / VOLMOM_LOOKBACK
        if m10 > 0:
            sig[i] = np.sqrt(m10); vm[i] = m3 / m10
    return sig, vm


# ── library ──────────────────────────────────────────────────────────────────────────────────────────────────────

def build_library(inst: str, sess: dict, cal: pd.DataFrame, source: str, dev: bool = False) -> dict:
    rv = session_rv(sess["C"])
    sig, vm = sigma_and_volmom(rv)
    ok = np.isfinite(sig)
    dates = [d for d, k in zip(sess["dates"], ok) if k]
    wd = np.array([pd.Timestamp(d).weekday() for d in dates], dtype=np.int8)
    ccys = INSTRUMENTS.get(inst, (None, None, ("USD",)))[2]
    return dict(inst=inst, source=source, dev=dev, slot_min=SLOT_MIN, slots=SLOTS, dates=np.array(dates),
                open=sess["open"][ok], sigma=sig[ok], volmom=vm[ok], rv=rv[ok], tag=tags_for(dates, ccys, cal), wd=wd,
                C=sess["C"][ok], H=sess["H"][ok], L=sess["L"][ok])


def save_library(lib: dict, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(path, **{k: v for k, v in lib.items() if isinstance(v, np.ndarray)},
                        meta=json.dumps({k: v for k, v in lib.items() if not isinstance(v, np.ndarray)}))


def load_library(path: Path) -> dict:
    z = np.load(path, allow_pickle=False)
    lib = {k: z[k] for k in z.files if k != "meta"}
    lib.update(json.loads(str(z["meta"])))
    lib["dates"] = lib["dates"].astype(str)
    return lib


def _b64_i16(a: np.ndarray) -> str:
    q = np.clip(np.round(a * SCALE), -32767, 32767).astype("<i2")
    return base64.b64encode(q.tobytes()).decode("ascii")


def live_export(lib: dict, start: str | None = None) -> dict:
    """The compact JSON the server loads (paths in 1/1000 sigma_pt units, Int16, base64, row-major [n, slots])."""
    keep = np.ones(len(lib["dates"]), bool) if start is None else lib["dates"] >= start
    s = lib["sigma"][keep][:, None]
    return dict(v=1, inst=lib["inst"], source=lib["source"], dev=bool(lib.get("dev", False)), slotMin=SLOT_MIN,
                slots=SLOTS, scale=SCALE, sigmaLookback=SIGMA_LOOKBACK, n=int(keep.sum()),
                dates=lib["dates"][keep].tolist(), sigma=[float(x) for x in lib["sigma"][keep]],
                volmom=[round(float(x), 5) for x in lib["volmom"][keep]], tag=lib["tag"][keep].tolist(),
                wd=lib["wd"][keep].tolist(), c=_b64_i16(lib["C"][keep] / s), h=_b64_i16(lib["H"][keep] / s),
                l=_b64_i16(lib["L"][keep] / s))


def quantised(lib: dict) -> dict:
    """The library exactly as the live server sees it (Int16 rounding), for parity checks."""
    s = lib["sigma"][:, None]
    q = lambda a: np.clip(np.round(a / s * SCALE), -32767, 32767) / SCALE
    return dict(lib, Cs=q(lib["C"]), Hs=q(lib["H"]), Ls=q(lib["L"]), dnum=day_number(lib["dates"]))


# ── the cloud (reference implementation of js/core/multiverse.js) ────────────────────────────────────────────────

def day_number(dates) -> np.ndarray:
    """Whole days since 1970-01-01 of 'YYYY-MM-DD' strings (the JS side uses Date.UTC the same way)."""
    return (np.asarray(dates, dtype="datetime64[D]") - np.datetime64("1970-01-01", "D")).astype(np.int64)


def age_years(libq: dict, idx: np.ndarray, date: str) -> np.ndarray:
    return np.maximum(day_number([date])[0] - libq["dnum"][idx], 0) / 365.25


def so_far(Cs_row: np.ndarray, Hs_row: np.ndarray, Ls_row: np.ndarray, k: int) -> tuple[float, float]:
    """Range used and realised variance over the first k completed slots, in sigma units (k = 0: nothing yet)."""
    if k <= 0:
        return 0.0, 0.0
    hi = max(0.0, float(Hs_row[:k].max())); lo = min(0.0, float(Ls_row[:k].min()))
    r = np.diff(np.concatenate([[0.0], Cs_row[:k]]))
    return hi - lo, float((r ** 2).sum())


def weights(libq: dict, idx: np.ndarray, today: dict, k: int, clock: bool = False) -> np.ndarray:
    """Kernel weight of each library day in idx (one weight per day; its mirror twin gets the same, because every
    feature is sign-free). today: volmom, tag, wd, date, range (sigma units), rv (sigma^2 units)."""
    if clock:
        return np.ones(len(idx))
    K = KERNEL
    w = np.exp(-0.5 * (np.log(today["volmom"] / libq["volmom"][idx]) / K["bw_volmom"]) ** 2)
    if k > 0:
        rng_j = np.maximum(libq["Hs"][idx, :k].max(1), 0) - np.minimum(libq["Ls"][idx, :k].min(1), 0)
        r = np.diff(np.concatenate([np.zeros((len(idx), 1)), libq["Cs"][idx, :k]], axis=1), axis=1)
        rv_j = (r ** 2).sum(1)
        w = w * np.exp(-0.5 * ((today["range"] - rng_j) / K["bw_range"]) ** 2)
        w = w * np.exp(-0.5 * (np.log((today["rv"] + K["rv_eps"]) / (rv_j + K["rv_eps"])) / K["bw_rv"]) ** 2)
    w = w * np.where(libq["tag"][idx] == today["tag"], 1.0, K["tag_miss"])
    w = w * np.where(libq["wd"][idx] == today["wd"], 1.0, K["wd_miss"])
    return w * 0.5 ** (age_years(libq, idx, today["date"]) / K["half_life_years"])


def futures(libq: dict, idx: np.ndarray, k: int) -> dict:
    """Rest-of-session outcomes of each library day from slot k (k completed slots), sigma units, mirrors appended."""
    base = libq["Cs"][idx, k - 1] if k > 0 else np.zeros(len(idx))
    close = libq["Cs"][idx, -1] - base
    up = libq["Hs"][idx, k:].max(1) - base
    dn = libq["Ls"][idx, k:].min(1) - base
    up = np.maximum(up, np.maximum(close, 0)); dn = np.minimum(dn, np.minimum(close, 0))
    return dict(close=np.concatenate([close, -close]), up=np.concatenate([up, -dn]), dn=np.concatenate([dn, -up]),
                range=np.concatenate([up - dn, up - dn]))


def wquantile(x: np.ndarray, w: np.ndarray, q: float) -> float:
    """Inverted-CDF weighted quantile: the smallest x whose cumulative share reaches q (ties broken by input order)."""
    o = np.argsort(x, kind="stable"); cw = np.cumsum(w[o]); cw = cw / cw[-1]
    return float(x[o][min(np.searchsorted(cw, q - 1e-12), len(x) - 1)])


def wcrps(x: np.ndarray, w: np.ndarray, y: float) -> float:
    """CRPS of the weighted sample {x, w} at outcome y: sum w|x - y| - 0.5 sum sum w_i w_j |x_i - x_j|."""
    w = w / w.sum(); o = np.argsort(x, kind="stable"); xs, ws = x[o], w[o]
    before = np.cumsum(ws) - ws; after = 1.0 - before - ws
    return float((ws * np.abs(xs - y)).sum() - (ws * xs * (before - after)).sum())


def cloud_summary(libq: dict, idx: np.ndarray, today: dict, k: int, clock: bool = False,
                  qs=(0.05, 0.25, 0.5, 0.75, 0.95)) -> dict:
    w1 = weights(libq, idx, today, k, clock)
    w = np.concatenate([w1, w1])
    f = futures(libq, idx, k)
    return dict(w=w, f=f, ess=float(w.sum() ** 2 / (w ** 2).sum()),
                close_q=[wquantile(f["close"], w, q) for q in qs], range_q=[wquantile(f["range"], w, q) for q in qs])


def make_fixture(lib: dict, path: Path, n: int = 40) -> None:
    """A small library (first n days) plus the Python cloud's answers, for js/core/multiverse.test.mjs."""
    sub = {k: (v[:n] if isinstance(v, np.ndarray) and len(v) == len(lib["dates"]) else v) for k, v in lib.items()}
    exp = live_export(sub)
    libq = quantised(sub)
    idx = np.arange(n - 1)
    j = n - 1
    cases = []
    for k in (0, 28, 48, 60):
        rng, rv = so_far(libq["Cs"][j], libq["Hs"][j], libq["Ls"][j], k)
        today = dict(volmom=float(sub["volmom"][j]), tag=int(sub["tag"][j]), wd=int(sub["wd"][j]),
                     date=str(sub["dates"][j]), range=rng, rv=rv)
        for clock in (False, True):
            s = cloud_summary(libq, idx, today, k, clock)
            y = float(libq["Cs"][j, -1] - (libq["Cs"][j, k - 1] if k else 0))
            cases.append(dict(k=k, clock=clock, today=today, close_q=s["close_q"], range_q=s["range_q"],
                              ess=s["ess"], crps_close=wcrps(s["f"]["close"], s["w"], y), y=y))
    path.write_text(json.dumps(dict(library=exp, upto=n - 1, cases=cases), separators=(",", ":")))
