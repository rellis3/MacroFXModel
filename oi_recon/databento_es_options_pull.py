#!/usr/bin/env python3
"""
PAID: S&P futures-options TRADES from Databento (CME GLBX.MDP3), one file per option family, for one window.

Owner 2026-12-29: "yes buy the one month for $2.99" (plans/OWNER_DECISIONS.md). That yes covers ONE month; a longer window needs its own.
Each trade carries the exchange's buyer/seller flag (side B = buyer-led, A = seller-led, N = neither), price, size and time.

Rules, as oi_recon/databento_orderflow_pull.py:
  - every download is preceded by a FREE quote for exactly that request; the run stops BEFORE a download that would take the spend over --cap
  - an error on a DOWNLOAD stops the run at once, with no retry (owner rule: paid APIs stop on failure). A family the exchange does not list in the
    window (the quote answers 422) is skipped, since nothing is bought
  - files are written as .part and renamed; a family already on disk is not bought again
  - store: %LOCALAPPDATA%/MacroFXModel/es_options (outside OneDrive and the repo); MANIFEST.json holds window, rows, bytes and quoted $ per family

    python oi_recon/databento_es_options_pull.py --start 2026-11-27 --end 2026-12-27              quote only
    python oi_recon/databento_es_options_pull.py --start 2026-11-27 --end 2026-12-27 --yes        buy (cap $3.20)
"""
import argparse, gc, json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'ibkr-fop-capture'))
from minute_core import parents

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ap = argparse.ArgumentParser()
ap.add_argument('--start', required=True); ap.add_argument('--end', required=True)
ap.add_argument('--cap', type=float, default=3.20); ap.add_argument('--yes', action='store_true')
a = ap.parse_args()

import databento as db
try:
    from dotenv import load_dotenv; load_dotenv(Path(__file__).with_name('.env'))
except ImportError:
    pass
BASE = Path(os.environ.get('ES_OPTIONS_DIR') or (Path(os.environ.get('LOCALAPPDATA', Path.home())) / 'MacroFXModel' / 'es_options'))
RAW = BASE / 'raw'; RAW.mkdir(parents=True, exist_ok=True)
MAN = BASE / 'MANIFEST.json'
man = json.loads(MAN.read_text()) if MAN.exists() else {'dataset': 'GLBX.MDP3', 'schema': 'trades', 'files': {}}
client = db.Historical()

jobs, skipped, total = [], [], 0.0
for p in parents():
    kw = dict(dataset='GLBX.MDP3', symbols=[p], stype_in='parent', schema='trades', start=a.start, end=a.end)
    name = f'{p.replace(".OPT", "")}_{a.start}_{a.end}.trades.dbn.zst'
    if name in man['files'] and (RAW / name).exists():
        print(f'{p:9} already on disk'); continue
    try:
        cost = client.metadata.get_cost(**kw)
    except Exception as e:
        if '422' in str(e):
            skipped.append(p); continue
        print(f'QUOTE FAILED for {p}: {str(e)[:200]}'); sys.exit(1)
    total += cost; jobs.append((p, name, kw, cost))
print(f'window {a.start} .. {a.end}: {len(jobs)} families to buy, quote ${total:.2f} (cap ${a.cap:.2f}); not listed in the window: {skipped or "none"}')
if total > a.cap:
    print('STOPPING: the quote is over the cap. Nothing bought.'); sys.exit(1)
if not a.yes:
    print('Quote only. Add --yes to buy.'); sys.exit(0)

spent = 0.0
for p, name, kw, cost in jobs:
    part = RAW / (name + '.part')
    try:
        store = client.timeseries.get_range(path=str(part), **kw)
        del store
        gc.collect()
    except Exception as e:
        spent += cost
        print(f'\nSTOPPED at {p}: {type(e).__name__}: {str(e)[:300]}\n  spent so far about ${spent:.2f} (the failed one counted as billed). Not retrying: ask the owner.')
        MAN.write_text(json.dumps(man, indent=1)); sys.exit(2)
    part.replace(RAW / name)
    # the store keeps the file open on Windows, so it is released before the rename and the rows are counted from the finished file
    rows = sum(1 for _ in db.DBNStore.from_file(RAW / name))
    spent += cost
    man['files'][name] = {'parent': p, 'start': a.start, 'end': a.end, 'rows': rows, 'bytes': (RAW / name).stat().st_size, 'quoted_usd': round(cost, 4)}
    MAN.write_text(json.dumps(man, indent=1))
    print(f'{p:9} {rows:>9,} trades  ${cost:.4f}')
print(f'DONE: {sum(f["rows"] for f in man["files"].values()):,} trades in {len(man["files"])} files, quoted ${spent:.2f} this run. Store: {BASE}')
