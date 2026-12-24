"""swing-retrace-m1 step 0: read the laptop's 1-minute bid/ask store (mid OHLC), write one compact cache per market, plus the
15-minute and New-York-close daily bars the production level functions need (scripts/swing-retrace-m1/levels.mjs).
Highs and lows are the mid highs and lows of each OANDA 1-minute candle: nothing is carried or filled."""
import sys, json, numpy as np, pandas as pd, pyarrow.parquet as pq
from pathlib import Path
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; SRC = ROOT/'data/m1_bidask'; OUT = Path.home()/'research_cache/swing_retrace_m1'; (OUT/'js').mkdir(parents=True, exist_ok=True)
FX = 'audcad audchf audjpy audnzd audusd cadchf cadjpy chfjpy euraud eurcad eurchf eurgbp eurjpy eurnzd eurusd gbpaud gbpcad gbpchf gbpjpy gbpnzd gbpusd nzdcad nzdjpy nzdusd usdcad usdchf usdjpy'.split()
INST = {**{k: k.upper() for k in FX}, 'gold': 'GOLD', 'nq': 'NQ', 'spx': 'SPX500', 'dow': 'US30', 'dax': 'DE30', 'uk100': 'UK100', 'us2000': 'US2000'}
CUT = pd.Timestamp('2026-12-23 00:00')        # last complete London session is 2026-12-22

def one(key):
    sym = INST[key]
    d = pq.read_table(SRC/f'{key}_m1.parquet', columns=['time', 'open', 'high', 'low', 'close']).to_pandas()
    d = d.dropna().drop_duplicates('time').sort_values('time'); d = d[d.time < CUT].reset_index(drop=True)
    bad = int(((d.high < d[['open', 'close']].max(axis=1) - 1e-12) | (d.low > d[['open', 'close']].min(axis=1) + 1e-12) | (d.low <= 0)).sum())
    ts = d.time.dt.tz_localize('UTC'); t = (d.time.astype('int64') // 10**6).to_numpy() if str(d.time.dtype).endswith('[us]') else (d.time.astype('int64') // 10**9).to_numpy()
    ny = ts.dt.tz_convert('America/New_York'); nyoff = (ny.dt.tz_localize(None) - d.time).dt.total_seconds().to_numpy().astype(np.int64)
    nyday = ((ny.dt.tz_localize(None) + pd.Timedelta(hours=7)).dt.normalize())
    lon = ts.dt.tz_convert('Europe/London'); lh = lon.dt.hour.to_numpy().astype(np.int8)
    ldate = (lon.dt.year * 10000 + lon.dt.month * 100 + lon.dt.day).to_numpy().astype(np.int32)
    lmid = (t - (lon.dt.hour * 3600 + lon.dt.minute * 60 + lon.dt.second).to_numpy()).astype(np.int64)      # London midnight of the bar's date (no DST change inside 00:00-22:00 matters: changes are at 01:00, see check)
    dayid = pd.factorize(nyday)[0].astype(np.int32)
    np.savez(OUT/f'{sym}.npz', t=t, o=d.open.to_numpy(), h=d.high.to_numpy(), l=d.low.to_numpy(), c=d.close.to_numpy(), lh=lh, ldate=ldate, dayid=dayid,
             daydow=nyday.dt.dayofweek.to_numpy().astype(np.int8))
    # New-York-close daily bars, as js/voteAtlasV4Lines.js nyCloseDailyBars: key = NY local + 7h; endSec = 17:00 NY that closes the bar
    g = d.assign(k=nyday.to_numpy(), t=t, off=nyoff).groupby('k')
    D = pd.DataFrame({'o': g.open.first(), 'h': g.high.max(), 'l': g.low.min(), 'c': g.close.last(), 'n': g.size(), 'off': g.off.first()})
    D['end'] = (D.index.astype('int64') // 10**9 if str(D.index.dtype).endswith('[ns]') else D.index.astype('int64') // 10**6) + 86400 - (D.off + 7 * 3600)
    D = D[D.n >= 60]
    m = d.assign(b=t - t % 900).groupby('b'); M = pd.DataFrame({'o': m.open.first(), 'h': m.high.max(), 'l': m.low.min(), 'c': m.close.last()})
    s = pd.DataFrame({'ld': ldate, 'lm': lmid, 'ok': lh < 22, 'dow': lon.dt.dayofweek.to_numpy()}); s = s[s.ok & (s.dow < 5)].groupby('ld').agg(lm=('lm', 'first'), n=('ok', 'size'))
    s = s[s.n >= 600]
    json.dump({'sym': sym, 'd1': [[int(e), o, h, l, c] for e, o, h, l, c in zip(D.end, D.o, D.h, D.l, D.c)],
               'm15': [[int(b), o, h, l, c] for b, o, h, l, c in zip(M.index, M.o, M.h, M.l, M.c)],
               'sessions': [[int(a), int(b)] for a, b in zip(s.index, s.lm)]}, open(OUT/'js'/f'{sym}.json', 'w'))
    return sym, len(d), str(d.time.iloc[0]), str(d.time.iloc[-1]), bad, len(D), len(s)

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    keys = sys.argv[1:] or list(INST)
    with ProcessPoolExecutor(3) as ex: R = list(ex.map(one, keys))
    for r in R: print(*r)
    if not sys.argv[1:]: json.dump(R, open(ROOT/'analysis/output/swing-retrace-m1/data_check.json', 'w'), indent=0)
