#!/usr/bin/env python
"""g10-carry-book-pre2005 data fetch: FRED H.10 daily noon NY FX and OECD 3m interbank (monthly, no vintages) for the 10 currencies.
Read-only. Writes <out>/fred_<id>.csv as fetched and prints each series' first/last date (the inventory used to set start dates).
usage: python -I fetch_pre2005.py <outDir>"""
import sys, io, urllib.request
from pathlib import Path
import pandas as pd
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
FX = ['DEXGEUS', 'DEXUSEU', 'DEXUSUK', 'DEXJPUS', 'DEXSZUS', 'DEXUSAL', 'DEXUSNZ', 'DEXCAUS', 'DEXNOUS', 'DEXSDUS']
RT = [f'IR3TIB01{c}M156N' for c in ['US', 'DE', 'EZ', 'GB', 'JP', 'CH', 'AU', 'NZ', 'CA', 'NO', 'SE']] + ['IR3TCD01JPM156N', 'IRSTCI01CHM156N']
for sid in FX + RT:
    try: txt = urllib.request.urlopen(f'https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}', timeout=60).read().decode()
    except Exception as e: print(f'{sid:18s} MISSING ({e})'); continue
    (out / f'fred_{sid}.csv').write_text(txt)
    f = pd.read_csv(io.StringIO(txt)); f.columns = ['date', 'value']; f['value'] = pd.to_numeric(f['value'], errors='coerce'); f = f.dropna()
    print(f'{sid:18s} {len(f):6d}  {f.date.iloc[0]}  {f.date.iloc[-1]}')
