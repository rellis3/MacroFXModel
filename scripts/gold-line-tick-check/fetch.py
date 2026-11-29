"""Download Dukascopy XAUUSD tick hours (raw .bi5, LZMA) listed in hours.csv into CACHE. Resumable, 6 at a time.
Free public datafeed; no account. A 0-byte file = no ticks that hour."""
import time, urllib.request, concurrent.futures as cf
import pandas as pd
from common import CACHE, OUT

def path(h):
    t = pd.Timestamp(h * 3600, unit="s")
    return CACHE / f"{t.year}" / f"{t.month - 1:02d}" / f"{t.day:02d}" / f"{t.hour:02d}h_ticks.bi5", \
        f"https://datafeed.dukascopy.com/datafeed/XAUUSD/{t.year}/{t.month - 1:02d}/{t.day:02d}/{t.hour:02d}h_ticks.bi5"

def get(h):
    p, url = path(h)
    if p.exists(): return "cached"
    p.parent.mkdir(parents=True, exist_ok=True)
    for k in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            b = urllib.request.urlopen(req, timeout=60).read()
            tmp = p.with_suffix(".part"); tmp.write_bytes(b); tmp.replace(p); return "ok"
        except Exception as e:
            err = str(e); time.sleep(2 * (k + 1))
    return "fail " + err

if __name__ == "__main__":
    hrs = pd.read_csv(OUT / "hours.csv").utc_hour.tolist()
    res = {}
    with cf.ThreadPoolExecutor(3) as ex:
        for i, (h, r) in enumerate(zip(hrs, ex.map(get, hrs))):
            res[r.split()[0]] = res.get(r.split()[0], 0) + 1
            if r.startswith("fail"): print(h, r, flush=True)
            if i % 250 == 0: print(i, res, flush=True)
    print("done", res)
