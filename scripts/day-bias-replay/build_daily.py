"""day-bias-replay step 1: London-midnight daily bars from the research M1 cache, plus the FRED driver series.

python scripts/day-bias-replay/build_daily.py <outDir>
Writes <outDir>/daily.parquet (asset, date = London calendar date, o h l c of the London day 00:00-24:00, weekends dropped)
and <outDir>/fred.parquet (series, date, value; keyless fredgraph, latest vintage).
Same bar shape the live engine reads (OANDA D1, dailyAlignment 0, Europe/London).
"""
import io, os, sys, time, urllib.request
import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
OUT = sys.argv[1]
M1 = 'VolRangeForecaster/data/m1'
FILES = {a: a.lower() for a in ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'EURGBP', 'EURJPY', 'EURCHF', 'EURAUD', 'EURCAD',
                                'EURNZD', 'GBPJPY', 'GBPCHF', 'GBPAUD', 'GBPCAD', 'GBPNZD', 'AUDJPY', 'AUDNZD', 'AUDCAD', 'AUDCHF', 'NZDJPY', 'NZDCAD',
                                'NZDCHF', 'CADJPY', 'CADCHF', 'CHFJPY']}
FILES.update({'US500': 'spx500', 'NAS100': 'nq', 'US30': 'us30', 'US2000': 'us2000', 'DE40': 'de30', 'UK100': 'uk100', 'XAUUSD': 'gold'})
FRED = ['DGS2', 'VIXCLS', 'BAMLH0A0HYM2', 'T10YIE', 'DFII10']

rows = []
for a, f in ({} if os.path.exists(f'{OUT}/daily.parquet') else FILES).items():   # rerun skips a built daily file
    src = next((f'{d}/{f}_m1.parquet' for d in (M1, 'portfolioBacktest/cache') if os.path.exists(f'{d}/{f}_m1.parquet')), None)
    if not src:
        print(a, 'no M1 file, skipped', flush=True); continue
    df = pd.read_parquet(src, columns=['open', 'high', 'low', 'close'])
    t = df.index.tz_convert('Europe/London') if df.index.tz is not None else df.index.tz_localize('UTC').tz_convert('Europe/London')
    df = df.assign(date=t.date).reset_index(drop=True)
    g = df.groupby('date').agg(o=('open', 'first'), h=('high', 'max'), l=('low', 'min'), c=('close', 'last'), n=('open', 'size'))
    g.index = pd.to_datetime(g.index)
    g = g[(g.index.dayofweek < 5) & (g.n >= 60)]
    g['asset'] = a
    rows.append(g.reset_index().rename(columns={'index': 'date'}))
    print(a, len(g), g.index.min().date(), g.index.max().date(), flush=True)
if rows:
    pd.concat(rows).to_parquet(f'{OUT}/daily.parquet')

fr = []
for s in FRED:
    for k in range(5):
        try:
            txt = urllib.request.urlopen(urllib.request.Request(f'https://fred.stlouisfed.org/graph/fredgraph.csv?id={s}', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read().decode(); break
        except Exception as e:
            print(s, 'retry', k, e, flush=True); time.sleep(5 * (k + 1))
    d = pd.read_csv(io.StringIO(txt)); d.columns = ['date', 'value']
    d['value'] = pd.to_numeric(d.value, errors='coerce'); d = d.dropna(); d['date'] = pd.to_datetime(d.date); d['series'] = s
    fr.append(d); print(s, len(d), d.date.max().date())
pd.concat(fr).to_parquet(f'{OUT}/fred.parquet')
