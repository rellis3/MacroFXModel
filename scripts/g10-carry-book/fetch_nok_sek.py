#!/usr/bin/env python
"""g10-carry-book data fetch (forge/G10_CARRY_BOOK_PREREG.md): OANDA D1 mid closes (17:00 New York) for USD_NOK, USD_SEK and, as an
alignment check, EUR_USD; FRED OECD 3m interbank for NOK and SEK. Read-only; writes <out>/px_d1_<pair>.parquet and <out>/rate3m_<ccy>.parquet
in the feature-store layout (date, asof, value, vintage, source). No scoring.
usage: python -I fetch_nok_sek.py <outDir> <repoRoot>"""
import sys, json, re, urllib.request, io
from pathlib import Path
import pandas as pd
out, root = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
env = (root / 'RegimeV2' / '.env').read_text(encoding='utf-8')
key = re.search(r'^OANDA_KEY=(.*)$', env, re.M).group(1).strip().strip('"\'')
def oanda(inst):
    rows, frm = {}, '2002-01-01T00:00:00Z'
    for _ in range(20):
        u = f'https://api-fxpractice.oanda.com/v3/instruments/{inst}/candles?granularity=D&price=M&dailyAlignment=17&alignmentTimezone=America%2FNew_York&count=5000&from={frm}'
        req = urllib.request.Request(u, headers={'Authorization': f'Bearer {key}'})
        cs = json.load(urllib.request.urlopen(req, timeout=60)).get('candles', [])
        if not cs: break
        for c in cs:
            if not c['complete']: continue
            # candle opens 17:00 NY on day d-1 and closes 17:00 NY on day d: date it by the close (the px_d1 store's convention)
            t = pd.Timestamp(c['time']).tz_convert('America/New_York') + pd.Timedelta(days=1)
            rows[t.strftime('%Y-%m-%d')] = float(c['mid']['c'])
        if len(cs) < 5000: break
        frm = cs[-1]['time']
    d = pd.DataFrame({'date': list(rows), 'value': list(rows.values())}).sort_values('date')
    d['asof'] = d['date'] + 'T22:00:00Z'; d['vintage'] = None; d['source'] = f'oanda:{inst}'
    return d[['date', 'asof', 'value', 'vintage', 'source']]
for inst in ['USD_NOK', 'USD_SEK', 'EUR_USD']:
    d = oanda(inst); d.to_parquet(out / f'px_d1_{inst.replace("_", "").lower()}.parquet', index=False)
    print(inst, len(d), d.date.iloc[0], d.date.iloc[-1])
for ccy, sid in [('nok', 'IR3TIB01NOM156N'), ('sek', 'IR3TIB01SEM156N')]:
    txt = urllib.request.urlopen(f'https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}', timeout=60).read().decode()
    f = pd.read_csv(io.StringIO(txt)); f.columns = ['date', 'value']
    f['value'] = pd.to_numeric(f['value'], errors='coerce'); f = f.dropna()
    # OECD monthly, no vintages: known 45 days after the reference month ends (prereg; the same fixed lag as the bulk-backfilled series)
    f['asof'] = (pd.to_datetime(f['date']) + pd.offsets.MonthEnd(0) + pd.Timedelta(days=45)).dt.strftime('%Y-%m-%dT23:59:59Z')
    f['vintage'] = None; f['source'] = f'fred:{sid}'
    f.to_parquet(out / f'rate3m_{ccy}.parquet', index=False); print(ccy, len(f), f.date.iloc[0], f.date.iloc[-1], f.value.iloc[-1])
