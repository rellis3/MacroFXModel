"""Weekly refresh of the feeds the vol layer reads (book §34), then a dated freshness table.

    python scripts/vol-term-structure/refresh_feeds.py            # all steps
    python scripts/vol-term-structure/refresh_feeds.py --only cboe calendar iv
    python scripts/vol-term-structure/refresh_feeds.py --table    # just print the freshness table

Steps (each runs at below-normal priority and is skipped, not fatal, on failure):
  m1        railway run python scripts/fetch_m1_forward.py --refetch, then scripts/extend_m1_cache.py
            (OANDA key stays in Railway; laptop caches only, never R2)
  cboe      scripts/data/fetch_cboe_vol_indices.py VIX VXN GVZ (free, never shrinks a file)
  calendar  scripts/calendar/fetch_nasdaq_calendar.py (extends calendar_events_nasdaq.csv), then
            r34_calendar.py build (legacy <= 2026-07-02 + Nasdaq after, mapped to the A2 classes; overlap check in §34)
  iv        r34_iv_bridge.py EUR_USD (CME iv30 to 2026-09-04, QuikStrike ATM iv30 after; the QuikStrike capture itself
            runs nightly on its own schedule)
  nt8       nt8_bridge/nt8_gapfill.py + nt8_stitch.py NQ GC 6E (only if NinjaTrader is open with the bridge AddOn; else skipped)
Writes analysis/output/vol-term-structure-surface/feeds/freshness.json and prints the table.
Nothing here writes to R2 or a production store.
"""
import argparse
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
FEEDS = ROOT / "analysis/output/vol-term-structure-surface/feeds"
PY = sys.executable
VTS = "scripts/vol-term-structure"

STEPS = {
    "m1": [["railway", "run", "python", "scripts/fetch_m1_forward.py", "--refetch"], [PY, "scripts/extend_m1_cache.py"]],
    "cboe": [[PY, "scripts/data/fetch_cboe_vol_indices.py", "VIX", "VXN", "GVZ"]],
    "calendar": [[PY, "scripts/calendar/fetch_nasdaq_calendar.py"], [PY, f"{VTS}/r34_calendar.py", "build"]],
    "iv": [[PY, f"{VTS}/r34_iv_bridge.py", "EUR_USD"]],
    "nt8": [[PY, "nt8_bridge/nt8_gapfill.py", "NQ", "GC", "6E"], [PY, "nt8_bridge/nt8_stitch.py", "NQ", "GC", "6E"]],
}


def below_normal():
    try:
        import psutil
        psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # children inherit it
    except Exception:                                                  # noqa: BLE001
        pass


def nt8_up() -> bool:
    try:
        sys.path.insert(0, str(ROOT / "nt8_bridge"))
        import nt8_backfill as nb
        return "last" in nb.call({"op": "get_quote", "instrument": "NQ 03-27"}, timeout_ms=5000)
    except Exception:                                                  # noqa: BLE001
        return False


def last_date(kind: str, path: Path, col=None):
    try:
        if kind == "cboe":
            return str(pd.to_datetime(pd.read_csv(path).iloc[:, 0], format="%m/%d/%Y").max().date())
        if kind == "parquet":
            d = pd.read_parquet(path, columns=[col])[col] if col else pd.read_parquet(path, columns=["close"]).index.to_series()
            return str(pd.to_datetime(d, utc=True).max().date())
        if kind == "csv":
            d = pd.read_csv(path, usecols=[col], dtype=str, encoding="latin-1")[col]
            return str(pd.to_datetime(d.str[:10], errors="coerce").max().date())
    except Exception as e:                                             # noqa: BLE001
        return f"error: {e.__class__.__name__}"
    return None


def table():
    m1 = ROOT / "VolRangeForecaster" / "data" / "m1"
    rows = {
        "M1 EURUSD (laptop cache)": last_date("parquet", m1 / "eurusd_m1.parquet") if (m1 / "eurusd_m1.parquet").exists() else "missing",
        "Release calendar (legacy)": last_date("csv", ROOT / "calendar_events.csv", "date"),
        "Release calendar (Nasdaq, incl. scheduled)": last_date("csv", ROOT / "calendar_events_nasdaq.csv", "date"),
        "Events extended (A2 classes)": last_date("parquet", FEEDS / "events_extended.parquet", "t"),
        "Cboe VIX": last_date("cboe", ROOT / "analysis/surfaces/cboe/VIX.csv"),
        "Cboe VXN": last_date("cboe", ROOT / "analysis/surfaces/cboe/VXN.csv"),
        "Cboe GVZ": last_date("cboe", ROOT / "analysis/surfaces/cboe/GVZ.csv"),
        "EURUSD iv30 (CME + QuikStrike)": last_date("parquet", FEEDS / "iv30_eur_usd_bridged.parquet", "date"),
        "NT8 NQ continuous": last_date("parquet", ROOT / "analysis/output/nt8/continuous/NQ_1m_unadj.parquet", "timestamp"),
        "NT8 GC continuous": last_date("parquet", ROOT / "analysis/output/nt8/continuous/GC_1m_unadj.parquet", "timestamp"),
        "NT8 6E continuous": last_date("parquet", ROOT / "analysis/output/nt8/continuous/6E_1m_unadj.parquet", "timestamp"),
    }
    FEEDS.mkdir(parents=True, exist_ok=True)
    (FEEDS / "freshness.json").write_text(json.dumps({"checked": dt.datetime.now().isoformat(timespec="minutes"), "ends": rows}, indent=1))
    w = max(map(len, rows))
    for k, v in rows.items():
        print(f"{k:<{w}}  {v}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="+", choices=list(STEPS))
    ap.add_argument("--table", action="store_true")
    a = ap.parse_args()
    below_normal()
    if not a.table:
        for name in a.only or list(STEPS):
            if name == "nt8" and not nt8_up():
                print("nt8: skipped (NinjaTrader / bridge not running)")
                continue
            for cmd in STEPS[name]:
                r = subprocess.run(cmd, cwd=ROOT, shell=(cmd[0] == "railway"))
                print(f"{name}: {' '.join(cmd[1:3])} -> exit {r.returncode}", flush=True)
                if r.returncode:
                    break
    table()


if __name__ == "__main__":
    main()
