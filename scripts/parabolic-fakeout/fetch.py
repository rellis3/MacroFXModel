"""parabolic-fakeout: daily bars for the event count (prereg forge/PARABOLIC_FAKEOUT_PREREG.md section 2). Read-only fetches.

    python scripts/parabolic-fakeout/fetch.py        -> analysis/output/parabolic-fakeout/_bars/<KEY>.parquet (git-ignored)

One source per market, the longest clean daily OHLC we can reach from this laptop:
  - OANDA v3 candles, granularity D, mid, dailyAlignment 17 America/New_York (the live sigma bar). CFDs: no futures roll
    is spliced into the price (checked anyway by rollcheck in count.py). Metals, energy, grains/softs, FX.
  - Yahoo (yfinance, auto_adjust off) for cash equity indices (longer than OANDA, no roll) and BTC/ETH (OANDA has none).
Every bar after LOCKBOX_LAST is dropped here, so nothing past the lockbox reaches the count.
"""
from __future__ import annotations

import json
import os
import time
import urllib.request
from pathlib import Path

import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'analysis/output/parabolic-fakeout/_bars'
LOCKBOX_LAST = '2026-08-20'

OANDA = {  # key: (instrument, class, group)
    'GOLD': ('XAU_USD', 'metal', 'precious'), 'SILVER': ('XAG_USD', 'metal', 'precious'),
    'PLATINUM': ('XPT_USD', 'metal', 'precious'), 'PALLADIUM': ('XPD_USD', 'metal', 'precious'),
    'COPPER': ('XCU_USD', 'metal', 'copper'),
    'WTI': ('WTICO_USD', 'energy', 'crude'), 'BRENT': ('BCO_USD', 'energy', 'crude'), 'NATGAS': ('NATGAS_USD', 'energy', 'natgas'),
    'CORN': ('CORN_USD', 'ags', 'grains'), 'WHEAT': ('WHEAT_USD', 'ags', 'grains'), 'SOYBEAN': ('SOYBN_USD', 'ags', 'grains'),
    'SUGAR': ('SUGAR_USD', 'ags', 'sugar'),
    'EURUSD': ('EUR_USD', 'fx', 'fx'), 'GBPUSD': ('GBP_USD', 'fx', 'fx'), 'USDJPY': ('USD_JPY', 'fx', 'fx'),
    'AUDUSD': ('AUD_USD', 'fx', 'fx'), 'USDCAD': ('USD_CAD', 'fx', 'fx'), 'USDCHF': ('USD_CHF', 'fx', 'fx'),
    'NZDUSD': ('NZD_USD', 'fx', 'fx'),
}
YAHOO = {
    'SPX': ('^GSPC', 'index', 'us_index'), 'NDX': ('^NDX', 'index', 'us_index'), 'DOW': ('^DJI', 'index', 'us_index'),
    'RUT': ('^RUT', 'index', 'us_index'), 'DAX': ('^GDAXI', 'index', 'eu_index'), 'FTSE': ('^FTSE', 'index', 'eu_index'),
    'N225': ('^N225', 'index', 'asia_index'), 'HSI': ('^HSI', 'index', 'asia_index'), 'ASX200': ('^AXJO', 'index', 'asia_index'),
    'BTC': ('BTC-USD', 'crypto', 'crypto'), 'ETH': ('ETH-USD', 'crypto', 'crypto'),
}


def oanda_key():
    k = os.environ.get('OANDA_KEY')
    if not k:
        for line in (ROOT / 'RegimeV2/.env').read_text().splitlines():
            if line.startswith('OANDA_KEY='):
                k = line.split('=', 1)[1].strip().strip("\"'")
    return k


def oanda(inst, key):
    rows, start = [], pd.Timestamp('2000-01-01', tz='UTC')
    end = pd.Timestamp(LOCKBOX_LAST, tz='UTC') + pd.Timedelta(days=2)
    while start < end:
        q = (f'granularity=D&price=M&dailyAlignment=17&alignmentTimezone=America%2FNew_York&count=4000'
             f'&from={start.strftime("%Y-%m-%dT%H:%M:%SZ")}')
        req = urllib.request.Request(f'https://api-fxpractice.oanda.com/v3/instruments/{inst}/candles?{q}',
                                     headers={'Authorization': f'Bearer {key}'})
        for attempt in range(5):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    cs = json.loads(r.read())['candles']
                break
            except Exception as e:  # noqa: BLE001
                print(f'  {inst} attempt {attempt + 1}: {e}', flush=True)
                time.sleep(2 ** attempt)
        else:
            raise RuntimeError(f'{inst}: OANDA failed 5 times')
        if not cs:
            break
        for c in cs:
            if c.get('complete'):
                m = c['mid']
                rows.append({'t': c['time'], 'open': float(m['o']), 'high': float(m['h']), 'low': float(m['l']), 'close': float(m['c'])})
        nxt = pd.Timestamp(cs[-1]['time']) + pd.Timedelta(hours=1)
        if nxt <= start:
            break
        start = nxt
    d = pd.DataFrame(rows).drop_duplicates('t')
    t = pd.to_datetime(d.pop('t'), utc=True)  # bar open = 17:00 NY of the previous day
    d.index = (t.dt.tz_convert('America/New_York').dt.tz_localize(None) + pd.Timedelta(hours=7)).dt.normalize()
    return d[~d.index.duplicated()].sort_index()


def yahoo(sym):
    import yfinance as yf
    d = yf.download(sym, start='1950-01-01', end='2026-08-22', interval='1d', auto_adjust=False, progress=False, threads=False)
    if isinstance(d.columns, pd.MultiIndex):
        d.columns = d.columns.get_level_values(0)
    d = d.rename(columns=str.lower)[['open', 'high', 'low', 'close']].dropna()
    d.index = pd.to_datetime(d.index).tz_localize(None).normalize()
    return d[~d.index.duplicated()].sort_index()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    key = oanda_key()
    meta = {}
    for k, (inst, cls, grp) in {**OANDA, **YAHOO}.items():
        src = 'oanda' if k in OANDA else 'yahoo'
        d = oanda(inst, key) if src == 'oanda' else yahoo(inst)
        d = d[d.index <= LOCKBOX_LAST]
        d.to_parquet(OUT / f'{k}.parquet')
        meta[k] = {'source': src, 'symbol': inst, 'class': cls, 'group': grp, 'first': str(d.index.min().date()),
                   'last': str(d.index.max().date()), 'bars': len(d)}
        print(k, meta[k], flush=True)
    (OUT / 'meta.json').write_text(json.dumps(meta, indent=1))


if __name__ == '__main__':
    main()
