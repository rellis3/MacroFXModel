"""Build the Multiverse day library (plans/MULTIVERSE_ENGINE.md, "The library").

    python scripts/multiverse-engine/build_library.py --all                 # laptop: every instrument with M1 history
    python scripts/multiverse-engine/build_library.py EURUSD GOLD NQ
    python scripts/multiverse-engine/build_library.py --source yahoo EURUSD # cloud dev only: ~2y of Yahoo hourly bars

Sources, in order: data/m1_bidask/<key>_m1.parquet, then VolRangeForecaster/data/m1/<key>_m1.parquet,
then portfolioBacktest/cache/<key>_m1.parquet. Mid prices; reads only open/high/low/close/time by NAME, so the bid/ask
columns after `time` cannot shift anything (data-rules: the BAM column trap).

Writes analysis/output/multiverse-engine/library/<INST>.npz (all sessions) and live/<INST>.json (the R2 export).
A dev library is stamped dev=true and is never used for a verdict.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

M1_DIRS = [C.ROOT / "data" / "m1_bidask", C.ROOT / "VolRangeForecaster" / "data" / "m1", C.ROOT / "portfolioBacktest" / "cache"]
YAHOO = {"EURUSD": "EURUSD=X", "GBPUSD": "GBPUSD=X", "USDJPY": "USDJPY=X", "AUDUSD": "AUDUSD=X", "USDCAD": "USDCAD=X",
         "USDCHF": "USDCHF=X", "NZDUSD": "NZDUSD=X", "EURGBP": "EURGBP=X", "EURJPY": "EURJPY=X", "GBPJPY": "GBPJPY=X",
         "GOLD": "GC=F", "NQ": "NQ=F", "SPX500": "ES=F", "US30": "YM=F", "US2000": "RTY=F", "DE30": "^GDAXI", "UK100": "^FTSE"}


def find_m1(inst: str, latest: bool = False) -> Path | None:
    """First M1 file found in M1_DIRS order; with latest=True, the candidate whose last bar is newest (the laptop caches
    are extended to today by scripts/extend_m1_cache.py, data/m1_bidask is not)."""
    keys = C.INSTRUMENTS[inst][:2]
    found = [d / f"{k}_m1.parquet" for d in M1_DIRS for k in keys if (d / f"{k}_m1.parquet").exists()]
    if not found:
        return None
    if not latest:
        return found[0]
    return max(found, key=lambda p: last_bar(p))


def last_bar(path: Path) -> pd.Timestamp:
    import pyarrow.parquet as pq
    f = pq.ParquetFile(path)
    col = "time" if "time" in f.schema_arrow.names else "datetime"
    t = pd.to_datetime(f.read_row_group(f.num_row_groups - 1, columns=[col]).column(col).to_pandas())
    return (t.dt.tz_localize("UTC") if t.dt.tz is None else t.dt.tz_convert("UTC")).max()


def load_m1(path: Path) -> pd.DataFrame:
    import pyarrow.parquet as pq
    if "time" in pq.ParquetFile(path).schema_arrow.names:
        df = pd.read_parquet(path, columns=["time", "open", "high", "low", "close"])
    else:                                                   # laptop caches: datetime index (UTC)
        df = pd.read_parquet(path, columns=["open", "high", "low", "close"]).rename_axis("time").reset_index()
    df = df.dropna()
    t = pd.to_datetime(df["time"])
    if t.min().year < 2000:
        raise SystemExit(f"{path}: timestamps before 2000 (the BAM column trap, data-rules 'Never'). Refusing.")
    return df


def load_yahoo(inst: str) -> pd.DataFrame:
    """Hourly bars, ~730 days (Yahoo's limit for 1h). DEV ONLY: hourly slots are carried into 15-minute slots."""
    sym = YAHOO[inst]
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?interval=1h&range=730d"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    j = json.load(urllib.request.urlopen(req, timeout=60))["chart"]["result"][0]
    q = j["indicators"]["quote"][0]
    df = pd.DataFrame({"time": pd.to_datetime(j["timestamp"], unit="s"), "open": q["open"], "high": q["high"],
                       "low": q["low"], "close": q["close"]}).dropna()
    return df


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("insts", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--source", choices=["m1", "yahoo"], default="m1")
    ap.add_argument("--live-start", default="2016-01-01", help="first date in the live export")
    ap.add_argument("--latest", action="store_true", help="use the M1 file that ends latest, not the first in M1_DIRS")
    a = ap.parse_args()
    insts = list(C.INSTRUMENTS) if a.all else [i.upper() for i in a.insts]
    if not insts:
        ap.error("name instruments or pass --all")
    cal = C.load_calendar()
    (C.OUT / "live").mkdir(parents=True, exist_ok=True)
    built = []
    for inst in insts:
        if a.source == "yahoo":
            if inst not in YAHOO:
                print(f"{inst}: no Yahoo symbol, skipped"); continue
            df, src, dev, min_fill = load_yahoo(inst), f"yahoo:{YAHOO[inst]}:1h", True, 0.15
        else:
            p = find_m1(inst, a.latest)
            if p is None:
                print(f"{inst}: no M1 file in {', '.join(str(d.relative_to(C.ROOT)) for d in M1_DIRS)}, skipped"); continue
            df, src, dev, min_fill = load_m1(p), str(p.relative_to(C.ROOT)), False, 0.6
        sess = C.sessions_from_bars(df, min_fill=min_fill)
        if len(sess["dates"]) <= C.SIGMA_LOOKBACK:
            print(f"{inst}: only {len(sess['dates'])} usable sessions from {src}, skipped"); continue
        lib = C.build_library(inst, sess, cal, src, dev)
        suffix = "_dev" if dev else ""
        C.save_library(lib, C.LIB_DIR / f"{inst}{suffix}.npz")
        exp = C.live_export(lib, a.live_start)
        (C.OUT / "live" / f"{inst}{suffix}.json").write_text(json.dumps(exp, separators=(",", ":")))
        tags = np.bincount(lib["tag"], minlength=3)
        print(f"{inst}: {len(lib['dates'])} sessions {lib['dates'][0]} -> {lib['dates'][-1]}, "
              f"tags none/high/us_t1 {tags.tolist()}, median sigma {np.median(lib['sigma']):.5f}, src {src}")
        built.append(dict(inst=inst, n=len(lib["dates"]), first=str(lib["dates"][0]), last=str(lib["dates"][-1]), source=src, dev=dev))
    (C.OUT / "library_manifest.json").write_text(json.dumps(dict(
        built=built, calendar_seam="calendar_events.csv to 2026-07-02, calendar_events_nasdaq.csv after (different names)",
        sigma=f"sqrt(mean session RV of the previous {C.SIGMA_LOOKBACK} sessions), RV from 15-minute slots"), indent=1))


if __name__ == "__main__":
    main()
