"""gold-line-system-base A5 step 3: fetch the missing Dukascopy XAUUSD tick hours for the 18-line base.

Same approach as scripts/gold-line-tick-check/fetch.py (free public datafeed, no account, raw .bi5/LZMA, resumable,
a 0-byte file = no ticks that hour), reading this study's own hours list (hours_a5.py) instead of the 8-line
sibling's, and 6 at a time. Nothing but Dukascopy XAUUSD tick hours is fetched.

    .venv/Scripts/python.exe scripts/gold-line-system-base/fetch_a5.py <hours.csv> [workers]
"""
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # noqa: E702  (laptop records broadcasts)

import concurrent.futures as cf
import os
import random
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import pandas as pd

CACHE = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "MacroFXModel" / "dukascopy" / "XAUUSD"


def path(h):
    t = pd.Timestamp(h * 3600, unit="s")
    return (CACHE / f"{t.year}" / f"{t.month - 1:02d}" / f"{t.day:02d}" / f"{t.hour:02d}h_ticks.bi5",
            f"https://datafeed.dukascopy.com/datafeed/XAUUSD/{t.year}/{t.month - 1:02d}/{t.day:02d}/"
            f"{t.hour:02d}h_ticks.bi5")


DEADLINE = [None]                                    # set by main(): stop cleanly when the time budget is spent


def get(h):
    """One hour. The public feed rate-limits with HTTP 503, so a 503 backs off (jittered) and retries; the file is
    written only when the server answered, so an unfetched hour simply stays missing and the next run picks it up."""
    p, url = path(h)
    if p.exists():
        return "cached"
    if DEADLINE[0] and time.time() > DEADLINE[0]:
        return "skipped"
    p.parent.mkdir(parents=True, exist_ok=True)
    err = ""
    for k in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            b = urllib.request.urlopen(req, timeout=30).read()
            tmp = p.with_suffix(f".part{os.getpid()}")
            tmp.write_bytes(b)
            tmp.replace(p)
            return "ok" if b else "empty"          # 0 bytes = Dukascopy has no ticks for that hour
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code}"
            if e.code == 404:                      # the feed has no file for that hour at all
                return "missing404"
            time.sleep((10 + 20 * k) * (0.6 + 0.8 * random.random()))
        except Exception as e:                      # noqa: BLE001  (timeouts, resets)
            err = type(e).__name__
            time.sleep((5 + 10 * k) * (0.6 + 0.8 * random.random()))
        if DEADLINE[0] and time.time() > DEADLINE[0]:
            return "skipped"
    return "fail " + err


def main(hours_csv, workers=4, budget_min=0):
    hrs = pd.read_csv(hours_csv).utc_hour.tolist()
    todo = [h for h in hrs if not path(h)[0].exists()]
    random.Random(20261213).shuffle(todo)            # neutral order: a partial fetch covers the sample evenly
    t0 = time.time()
    if budget_min:
        DEADLINE[0] = t0 + budget_min * 60
    print(f"{len(hrs)} hours listed, {len(hrs) - len(todo)} already cached, {len(todo)} to fetch "
          f"({workers} at a time, seeded random order, budget {budget_min or 'none'} min)", flush=True)
    res = {}
    with cf.ThreadPoolExecutor(workers) as ex:
        for i, (h, r) in enumerate(zip(todo, ex.map(get, todo))):
            k = r.split()[0]
            res[k] = res.get(k, 0) + 1
            if i % 100 == 0:
                print(f"{i}/{len(todo)} {res} [{time.time() - t0:.0f}s]", flush=True)
    print(f"done {res} [{time.time() - t0:.0f}s]", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 4,
                  int(sys.argv[3]) if len(sys.argv) > 3 else 0))
