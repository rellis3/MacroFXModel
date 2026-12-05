"""oi-line-close-entry step 1: M1 mid slices (2026-07-25 on) per instrument + the spot at each capture time, for every
capture dir in oi_recon/out. Same capture-time logic as scripts/oi-level-map/build_prices.py, but read from the laptop
M1 cache that runs to 2026-12-03 (VolRangeForecaster/data/m1, OANDA mid). Read-only on data; writes to
analysis/output/oi-line-close-entry (spots.json committed, _cache gitignored-style local slices)."""
import json, glob, re, os
import pandas as pd
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'analysis', 'output', 'oi-line-close-entry')
os.makedirs(os.path.join(OUT, '_cache'), exist_ok=True)
KEY = {'EUR_USD': 'eurusd', 'GBP_USD': 'gbpusd', 'USD_JPY': 'usdjpy', 'AUD_USD': 'audusd', 'USD_CAD': 'usdcad', 'USD_CHF': 'usdchf',
       'XAU_USD': 'gold', 'NAS100_USD': 'nq', 'SPX500_USD': 'spx500', 'US30_USD': 'us30', 'US2000_USD': 'us2000'}
START = pd.Timestamp('2026-07-25', tz='UTC')
px = {}
for sym, k in KEY.items():
    df = pd.read_parquet(os.path.join(ROOT, 'VolRangeForecaster', 'data', 'm1', f'{k}_m1.parquet'), columns=['open', 'high', 'low', 'close'])
    df.index = pd.to_datetime(df.index, utc=True)
    df = df[df.index >= START].sort_index()
    df = df[~df.index.duplicated()]
    df.to_parquet(os.path.join(OUT, '_cache', f'm1_{sym}.parquet'))
    px[sym] = df
    print(sym, len(df), df.index[0], df.index[-1])


def capture_ts(d):
    p = os.path.join(ROOT, 'oi_recon', 'out', d, 'quikstrike')
    best = None
    for f in glob.glob(os.path.join(p, 'sweep_*.json')):
        m = re.search(r'sweep_(\d{8}T\d{6}Z)\.json', f)
        try:
            j = json.load(open(f, encoding='utf-8'))
        except Exception:
            continue
        if j.get('captured') == j.get('expected') and m:
            t = m.group(1)
            best = t if best is None or t > best else best
    if best is None:
        a = os.path.join(p, 'asof.json')
        if os.path.exists(a):
            best = json.load(open(a, encoding='utf-8')).get('updated')
    if best is None:
        fs = glob.glob(os.path.join(p, '*_rawOI.tsv'))
        if fs:
            return pd.Timestamp(int(max(os.path.getmtime(f) for f in fs)), unit='s', tz='UTC')
    if not best:
        return None
    ts = pd.to_datetime(best, format='%Y%m%dT%H%M%SZ', errors='coerce')
    if pd.isna(ts):
        ts = pd.to_datetime(best, errors='coerce')
    if pd.isna(ts):
        return None
    return ts.tz_localize('UTC') if ts.tzinfo is None else ts.tz_convert('UTC')


spots = {}
for d in sorted(x for x in os.listdir(os.path.join(ROOT, 'oi_recon', 'out')) if x.startswith('2026')):
    ts = capture_ts(d)
    if ts is None:
        continue
    rec = {'captureUtc': ts.strftime('%Y-%m-%dT%H:%M:%SZ'), 'spot': {}}
    for sym, df in px.items():
        i = df.index.searchsorted(ts, side='right') - 1
        if i >= 0 and (ts - df.index[i]) <= pd.Timedelta(minutes=30):
            rec['spot'][sym] = float(df['close'].iloc[i])
    spots[d] = rec
json.dump(spots, open(os.path.join(OUT, 'spots.json'), 'w'), indent=0)
print('dirs with capture ts', len(spots), 'with full spots', sum(1 for v in spots.values() if len(v['spot']) == 11))
