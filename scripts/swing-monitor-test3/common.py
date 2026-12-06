"""Shared loaders for swing-monitor-test3 and commodity-rules-heldout (inputs and lags as scripts/cross-asset-swing-test/run.py).
dataDir layout (scripts/swing-monitor-test3/fetch.sh + build_y2.py): prices.json, y2.json, fut/<SYM>.json, drv/*.json|csv."""
import json, os
import numpy as np, pandas as pd

LOCK = '2026-08-21'


def yahoo(path, col='close'):
    j = json.load(open(path))['chart']['result'][0]
    tz = j['meta']['exchangeTimezoneName']
    q = j['indicators']['quote'][0]
    v = q['open'] if col == 'open' else ((j['indicators'].get('adjclose') or [{}])[0].get('adjclose') or q['close'])
    dt = pd.to_datetime(j['timestamp'], unit='s', utc=True).tz_convert(tz).strftime('%Y-%m-%d')
    s = pd.Series(v, index=dt, dtype=float).dropna()
    return s[~s.index.duplicated(keep='last')].sort_index()


def fred(D, sid):
    f = pd.read_csv(os.path.join(D, 'drv', f'{sid}.csv')); f.columns = ['d', 'v']
    f['v'] = pd.to_numeric(f.v, errors='coerce')
    return f.dropna().set_index('d').v.sort_index()


def drivers(D):
    wk = (fred(D, 'WALCL') - fred(D, 'WTREGEN')).dropna(); rrp = fred(D, 'RRPONTSYD')
    netliq = pd.Series([wk[wk.index <= t].iloc[-1] - 1000 * v if (wk.index <= t).any() else np.nan for t, v in rrp.items()], index=rrp.index).dropna()
    y2 = json.load(open(os.path.join(D, 'y2.json')))['USD']; us2y = pd.Series({x['date']: float(x['value']) for x in y2}).sort_index()
    return {'US2Y': (us2y, 2), 'BE': (fred(D, 'T10YIE'), 2), 'VIX': (yahoo(os.path.join(D, 'drv', 'y_VIX.json')), 1),
            'DXY': (np.log(yahoo(os.path.join(D, 'drv', 'y_DXYNYB.json'))), 1), 'NETLIQ': (netliq, 2)}


def asof(s, Dts, lag):
    s = s[np.isfinite(s.values)]
    j = np.searchsorted(pd.to_datetime(s.index).values, (Dts - pd.Timedelta(days=lag)).values, side='right') - 1
    return s.values, j


def chg(s, Dts, lag, w):
    v, j = asof(s, Dts, lag)
    return np.where(j - w >= 0, v[np.clip(j, 0, None)] - v[np.clip(j - w, 0, None)], np.nan)


def zscore(x):
    x = pd.Series(np.asarray(x, float))
    return np.clip((x / x.shift(1).rolling(250, min_periods=60).std()).values, -3, 3)


def price_frame(dates, o):
    """sigma (sd of the 20 log open-to-open moves ending at t) and bad-move flags (move into t above 8 sigma_20 of t-1, or non-finite)."""
    o = np.asarray(o, float); n = len(o)
    lr = np.full(n, np.nan); good = (o[1:] > 0) & (o[:-1] > 0)
    lr[1:][good] = np.log(o[1:][good] / o[:-1][good])
    sig = pd.Series(lr).rolling(20, min_periods=20).std().values
    bad = np.zeros(n, bool)
    for t in range(1, n):
        if not np.isfinite(lr[t]) or (t >= 21 and np.isfinite(sig[t - 1]) and abs(lr[t]) > 8 * sig[t - 1]): bad[t] = True
    return lr, sig, bad


def fx_frames(D):
    """per pair: dates (London, weekdays), o, F5 z, F1 z (fast driver). Yields: last obs dated before D (run.mjs rule)."""
    px = json.load(open(os.path.join(D, 'prices.json'))); y2 = json.load(open(os.path.join(D, 'y2.json')))
    yl = {c: (np.array([x['date'] for x in v]), np.array([x['value'] for x in v], float)) for c, v in y2.items()}
    out = {}
    for p, s in px.items():
        b, q = p[:3], p[3:]
        f = pd.DataFrame(s); f = f[pd.to_datetime(f.d).dt.weekday < 5].drop_duplicates('d').reset_index(drop=True)
        def g(c, back):
            dd, vv = yl[c]; k = np.searchsorted(dd, f.d.values, side='left') - 1
            return np.where(k - back >= 0, vv[np.clip(k - back, 0, None)], np.nan)
        gap0 = g(b, 0) - g(q, 0)
        f['F5'] = gap0 - (g(b, 5) - g(q, 5)); f['F1'] = gap0 - (g(b, 1) - g(q, 1))
        out[p] = f
    return out
