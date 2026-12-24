"""Read NinjaTrader's own stored history (.ncd files) without NinjaTrader running.

    python nt8_bridge/nt8_files.py "NQ 03-27" 2026-12-21 2026-12-24          # minutes
    python nt8_bridge/nt8_files.py "NQ 03-27" 2026-12-18 2026-12-19 --tick   # minutes built from stored ticks

pull() has the same shape as nt8_backfill.pull(), so a job can use either. It returns what NT8 has already downloaded:
with NT8 closed nothing new arrives, so bars are only as fresh as the last time NT8 was open and connected.
Decoder: nt8_bridge/ncd_reader/ (github.com/tbraman-dev/ninjatrader-to-parquet, commit b02e4b39, MIT, unmodified).
Checked 2026-12-24 on 1,192 day files in 30 markets: equal to NT8's own answer wherever the two were compared; the 28
files that differed from our saved copies were faults in the copies (DATA_SPEC #32). Never writes to the NT8 folder.
"""
import datetime as dt
import functools
import glob
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "ncd_reader"))
import ncd  # noqa: E402
import export_ncd  # noqa: E402

COLS = ["timestamp", "open", "high", "low", "close", "volume"]
TZ = os.environ.get("NT8_TZ", "Europe/London")       # .ncd times are in NT8's local zone (this laptop: London)


@functools.lru_cache(maxsize=1)
def nt8_dir():
    for p in (os.environ.get("NT8_DIR"), Path.home() / "OneDrive/Documents/NinjaTrader 8", Path.home() / "Documents/NinjaTrader 8"):
        if p and (Path(p) / "db/minute").is_dir():
            return Path(p)
    raise RuntimeError("NinjaTrader 8 folder not found (set NT8_DIR)")


@functools.lru_cache(maxsize=1)
def _templates():
    return export_ncd.trading_hours(str(nt8_dir()))


@functools.lru_cache(maxsize=None)
def _hours(root):
    f = nt8_dir() / "templates/TradingHours" / f"{_templates().get(root)}.xml"
    return ncd.load_hours(str(f)) if f.exists() else None


def pull(inst, start, end, tick=False):
    """Bars of one contract from `start` to before `end` (UTC dates). tick=True builds them from the stored ticks."""
    lo, hi = (pd.Timestamp(str(x)[:10], tz="UTC") for x in (start, end))
    a, b = ((x + pd.Timedelta(days=k)).strftime("%Y%m%d") for x, k in ((lo, -4), (hi, 1)))   # Friday's file can hold Sunday
    parts = []
    for f in sorted(glob.glob(str(nt8_dir() / "db" / ("tick" if tick else "minute") / glob.escape(inst) / "*.Last.ncd"))):
        n = os.path.basename(f)
        if "(" in n or not a <= n[:8] <= b:
            continue
        parts.append(pd.DataFrame(ncd.decode_file(f, TZ)))                                    # FormatError stops the job, by design
    if not parts:
        return pd.DataFrame(columns=COLS)
    d = pd.concat(parts, ignore_index=True)
    h = _hours(inst.split()[0])
    if h is not None:
        d = d[ncd.session_mask(d["utc_us"].to_numpy(), h, tick)]
    d["timestamp"] = pd.to_datetime(d.pop("utc_us"), unit="us", utc=True)
    if tick:
        from nt8_holefill import bars_from_ticks
        d = bars_from_ticks(d.sort_values("timestamp", kind="stable").rename(columns={"close": "price"}))
    # NT8 writes its newest minutes late, and the last one can be half-finished: leave it for the next run.
    if len(d) and pd.Timestamp.now(tz="UTC") - d["timestamp"].max() < pd.Timedelta(days=3):
        d = d[d["timestamp"] < d["timestamp"].max()]
    d = d[(d["timestamp"] >= lo) & (d["timestamp"] < hi)]
    return d.drop_duplicates("timestamp").sort_values("timestamp")[COLS].reset_index(drop=True)


if __name__ == "__main__":
    x = pull(*sys.argv[1:4], tick="--tick" in sys.argv)
    print(len(x), "bars"); print(x.iloc[[0, -1]].to_string() if len(x) else "")
