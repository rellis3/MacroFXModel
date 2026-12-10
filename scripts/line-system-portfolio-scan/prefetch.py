"""Patient Dukascopy prefetch for line-system-portfolio-scan / line-system-cfd-scan / line-poke-size-nq-6e.

Reads every missing_hours.txt under the given output folders (written by runs with LS_NOFETCH=1), adds the hour before
and after each (a re-run can move a fill by a few minutes), and downloads them into the tick cache the engine reads.
When the feed is down (503 "No server is available") it waits and probes every 5 minutes, for up to MAXH hours.

    python scripts/line-system-portfolio-scan/prefetch.py analysis/output/line-system-portfolio-scan [more dirs]
"""
import os, sys, time, urllib.request, urllib.error, concurrent.futures as cf
from pathlib import Path
import pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:  # noqa: BLE001
    pass

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "MacroFXModel" / "dukascopy"
MAXH = float(os.environ.get("PREFETCH_MAX_HOURS", "36"))
THREADS = int(os.environ.get("PREFETCH_THREADS", "8"))      # 8: ~0.6 files/s, no 503s; 16 draws 503s (2026-12-10)
NEIGH = (-1, 0, 1) if os.environ.get("PREFETCH_NEIGHBOURS") == "1" else (0,)
CHUNK = 400
DK = {"GOLD": "XAUUSD", "NQ": "USATECHIDXUSD", "EURUSD": "EURUSD", "SPX500": "USA500IDXUSD", "US30": "USA30IDXUSD",
      "US2000": "USSC2000IDXUSD", "DE30": "DEUIDXEUR", "UK100": "GBRIDXGBP", "GBPUSD": "GBPUSD", "AUDUSD": "AUDUSD",
      "NZDUSD": "NZDUSD", "USDCAD": "USDCAD", "USDCHF": "USDCHF", "USDJPY": "USDJPY", "EURJPY": "EURJPY"}


def rel(h):
    t = pd.Timestamp(h * 3600, unit="s")
    return f"{t.year}/{t.month - 1:02d}/{t.day:02d}/{t.hour:02d}h_ticks.bi5"


def get(dk, h):
    p = CACHE / dk / rel(h)
    if p.exists(): return "cached"
    url = f"https://datafeed.dukascopy.com/datafeed/{dk}/{rel(h)}"
    try:
        b = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
        p.parent.mkdir(parents=True, exist_ok=True); tmp = p.with_suffix(".part"); tmp.write_bytes(b); tmp.replace(p)
        return "ok"
    except urllib.error.HTTPError as e:
        if e.code == 404:
            p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(b""); return "empty"
        return f"fail {e.code}"
    except Exception as e:  # noqa: BLE001
        return f"fail {type(e).__name__}"


def up():
    """Probe the feed directly (never the cache): one known EURUSD hour."""
    url = f"https://datafeed.dukascopy.com/datafeed/EURUSD/{rel(475000)}"
    try:
        urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
        return True
    except urllib.error.HTTPError as e:
        return e.code == 404
    except Exception:  # noqa: BLE001
        return False


def main(dirs):
    todo = {}
    for d in dirs:
        for f in Path(d).rglob("missing_hours.txt"):
            sym = f.relative_to(d).parts[0]
            dk = DK.get(sym)
            if not dk: continue
            hs = {int(x) for x in f.read_text().split()}
            todo.setdefault(dk, set()).update(h + k for h in hs for k in NEIGH)
    todo = {dk: sorted(h for h in hs if not (CACHE / dk / rel(h)).exists()) for dk, hs in todo.items()}
    print({dk: len(v) for dk, v in todo.items()}, flush=True)
    t0 = time.time()
    for dk, hs in todo.items():
        while hs:
            if (time.time() - t0) / 3600 > MAXH:
                print(f"gave up after {MAXH} h; left: {dk} {len(hs)}", flush=True); return
            if not up():
                print(f"{time.strftime('%H:%M')} feed down; waiting 5 min ({dk}: {len(hs)} left)", flush=True)
                time.sleep(300); continue
            batch, rest = hs[:CHUNK], hs[CHUNK:]
            with cf.ThreadPoolExecutor(THREADS) as ex:
                res = list(ex.map(lambda h: get(dk, h), batch))
            failed = [h for h, r in zip(batch, res) if r.startswith("fail")]
            hs = rest + failed
            print(f"{time.strftime('%H:%M')} {dk}: {len(batch) - len(failed)} done, {len(failed)} failed, {len(hs)} left", flush=True)
            if len(failed) > CHUNK // 4: time.sleep(120)
    print("prefetch complete", flush=True)


if __name__ == "__main__":
    main([ROOT / a for a in sys.argv[1:]])
