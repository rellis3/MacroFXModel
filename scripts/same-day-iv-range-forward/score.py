"""Frozen scorer for forge/SAME_DAY_IV_RANGE_FORWARD_PREREG.md.

  python scripts/same-day-iv-range-forward/score.py --explore   the exploratory sample (sessions to 2026-12-22)
  python scripts/same-day-iv-range-forward/score.py             counts of forward sessions only, no outcome printed
  python scripts/same-day-iv-range-forward/score.py --final     the one scored look; refuses before the prereg allows it

Reads the local QuikStrike term archive, the M1 cache plus its tail, and the stored live forecasts (read-only GET).
"""
import json, sys, time, urllib.request
from datetime import date
from math import erf, log, sqrt
from pathlib import Path
import numpy as np, pandas as pd
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception: pass

R = Path(__file__).resolve().parents[2]
FC = R / 'data' / 'same_day_iv'
OUT = R / 'analysis' / 'output' / 'same-day-iv-range-forward'
SEED, B, BLOCK, TRAIN = 20261228, 5000, 5, 30
START, NEED, EARLIEST, STOP = '2026-12-28', 200, date(2027, 10, 1), date(2027, 12, 31)
BAR = 5.0
K = {'EUR_USD': ('EURUSD', 'eurusd', 'eurusd'), 'GBP_USD': ('GBPUSD', 'gbpusd', 'gbpusd'), 'USD_JPY': ('USDJPY', 'usdjpy', 'usdjpy'),
     'AUD_USD': ('AUDUSD', 'audusd', 'audusd'), 'USD_CAD': ('USDCAD', 'usdcad', 'usdcad'), 'XAU_USD': ('GOLD', 'gold', 'gold'),
     'NAS100_USD': ('NQ', 'nq', 'nq'), 'SPX500_USD': ('SPX500', 'spx500', 'spx'), 'US2000_USD': ('US2000', 'us2000', 'us2000')}
N = lambda x: .5 * (1 + erf(x / sqrt(2)))


def straddle(F, k, s):
    d1 = log(F / k) / s + s / 2; d2 = d1 - s
    return F * (2 * N(d1) - 1) - k * (2 * N(d2) - 1)


def total_vol(F, k, p):
    if not (F > 0 and k > 0 and p > abs(F - k)): return np.nan
    a, b = 1e-6, 2.
    for _ in range(80):
        m = (a + b) / 2
        if straddle(F, k, m) < p: a = m
        else: b = m
    return m


def forecast(day):
    f = FC / f'{day}.json'
    if not f.exists():
        FC.mkdir(parents=True, exist_ok=True)
        try:
            f.write_bytes(urllib.request.urlopen(f'https://macrofxmodel-production.up.railway.app/api/vol-forecast/by-date?date={day}', timeout=60).read())
        except Exception: return None
        time.sleep(.4)
    return json.loads(f.read_text(encoding='utf-8'))


def bars(f1, f2):
    a = pd.read_parquet(R / f'VolRangeForecaster/data/m1/{f1}_m1.parquet')[['open', 'high', 'low', 'close']]
    if a.index.tz is None: a.index = a.index.tz_localize('UTC')
    a = a[a.index >= '2026-07-01']
    p = R / f'data/m1_bidask_tail/{f2}_m1.parquet'
    if p.exists():
        b = pd.read_parquet(p); b.index = pd.to_datetime(b['time'], utc=True)
        a = pd.concat([a, b.loc[b.index > a.index[-1], ['open', 'high', 'low', 'close']]])
    return a


def panel(lo, hi):
    iv = pd.read_csv(R / 'analysis/output/iv_term/iv_term_daily.csv'); iv = iv[iv.stale == 0]
    rows = []
    for p, (key, f1, f2) in K.items():
        x = bars(f1, f2); l = x.index.tz_convert('Europe/London'); x = x[l.hour < 22]; l = x.index.tz_convert('Europe/London')
        rng = lambda z, k: z.groupby(k.strftime('%Y-%m-%d')).agg(o=('open', 'first'), h=('high', 'max'), l=('low', 'min'), n=('open', 'size'))
        g = rng(x, l); late = l.hour >= 7; g7 = rng(x[late], l[late])
        for day, t in iv[(iv['product'] == p) & (iv.capture_day >= lo) & (iv.capture_day <= hi)].groupby('capture_day'):
            z = t[t.expiry == day].sort_values('straddle'); F = forecast(day)
            if not len(z) or F is None or day not in g.index: continue
            q = z.iloc[-1]; o = g.loc[day, 'o']
            c = t.assign(cd=(pd.to_datetime(t.expiry) - pd.Timestamp(day)).dt.days); c = c[(c.cd >= 20) & (c.cd <= 45)]
            if not len(c): continue
            m = c.iloc[(c.cd - 30).abs().argmin()]
            i = F['instruments'].get(key, {}); news = F['meta'].get('news_flag')
            if p == 'USD_JPY' and not (50 < o and (q.future > 50 or q.future < .02)): continue   # wrong product in the capture
            rows.append(dict(m=key, day=day, S=total_vol(q.future, q.atm_strike, q.straddle),
                             M=total_vol(m.future, m.atm_strike, m.straddle) / sqrt(m.cd + q.dte), L=(i.get('ladder_flat') or {}).get('hl_p50'),
                             R=(g.loc[day, 'h'] - g.loc[day, 'l']) / o * 100, n=g.loc[day, 'n'], comp=F['computed_at'], sd=F['session_date'],
                             R7=(g7.loc[day, 'h'] - g7.loc[day, 'l']) / o * 100 if day in g7.index else np.nan,
                             nw=float(news is not None), big=float(news in ('CPI', 'NFP', 'FOMC Rate'))))
    d = pd.DataFrame(rows); mid = pd.to_datetime(d.day).dt.tz_localize('Europe/London')
    d['late'] = (pd.to_datetime(d.comp) - mid).dt.total_seconds() / 60
    d = d[(d.sd == d.day) & (d.n >= 600) & (d.late < 1320) & d[['S', 'M', 'L', 'R']].notna().all(axis=1)].copy()
    for a, b in dict(S='s', M='mm', L='l', R='r', R7='r7').items(): d[b] = np.log(d[a].astype(float))
    d = d.sort_values(['m', 'day']); d['slag'] = d.groupby('m').s.shift(1)
    return d.sort_values(['day', 'm']).reset_index(drop=True)


def walk(d, cols, y, first):
    ms = sorted(d.m.unique()); A = np.column_stack([(d.m == m).values.astype(float) for m in ms] + [d[c].values for c in cols])
    D = d.day.values; p = np.full(len(d), np.nan)
    for t in [x for x in np.unique(D) if x >= first]:
        i, j = D < t, D == t; p[j] = A[j] @ np.linalg.lstsq(A[i], y[i], rcond=None)[0]
    return p


def gain(d, c1, c2, first, y='r', keep=None):
    if 'slag' in c1 + c2: d = d[d.slag.notna()].reset_index(drop=True); keep = None
    v = d[y].values; e = pd.DataFrame(dict(day=d.day, a=(v - walk(d, c1, v, first)) ** 2, b=(v - walk(d, c2, v, first)) ** 2))
    if keep is not None: e = e[keep(d).values]
    e = e.dropna().groupby('day').sum(); a, b = e.a.values, e.b.values; n = len(a)
    r = np.random.default_rng(SEED); i = ((r.integers(0, n, (B, -(-n // BLOCK)))[:, :, None] + np.arange(BLOCK)) % n).reshape(B, -1)[:, :n]
    g = 100 * (1 - b[i].sum(1) / a[i].sum(1)); worst = np.argsort(a - b)[-3:]; k = np.ones(n, bool); k[worst] = False
    f = lambda q: round(float(100 * (1 - b[q].sum() / a[q].sum())), 2); h = np.arange(n) < n // 2; every = np.ones(n, bool)
    return dict(gain=f(every), lo=round(float(np.percentile(g, 2.5)), 2), hi=round(float(np.percentile(g, 97.5)), 2), days=n, half1=f(h), half2=f(~h), without_best3=f(k))


BASE = ['l', 'mm', 'nw', 'big']


def report(d, first):
    r = {'PRIMARY': gain(d, BASE, BASE + ['s'], first), 'placebo_previous_session': gain(d, BASE, BASE + ['slag'], first),
         'no_news_flags': gain(d, ['l', 'mm'], ['l', 'mm', 's'], first), 'news_flags_alone': gain(d, ['l', 'mm'], BASE, first),
         'non_news_days': gain(d, BASE, BASE + ['s'], first, keep=lambda x: x.nw == 0),
         'range_after_0700': gain(d, BASE, BASE + ['s'], first, y='r7')}
    for m in sorted(d.m.unique()): r['market_' + m] = gain(d, BASE, BASE + ['s'], first, keep=lambda x, m=m: x.m == m)
    return r


if __name__ == '__main__':
    if '--explore' in sys.argv:
        d = panel('2026-07-31', '2026-12-22'); print(json.dumps(report(d, np.unique(d.day)[TRAIN]), indent=1)); sys.exit()
    d = panel('2026-07-31', '2027-12-31'); days = np.unique(d.day[d.day >= START]); print('forward sessions ready:', len(days), 'of', NEED)
    if '--final' not in sys.argv: sys.exit()
    today = date.today()
    if not ((len(days) >= NEED and today >= EARLIEST) or today > STOP): sys.exit('refused: the prereg allows one look, at 200 sessions on or after 2027-10-01, or after 2027-12-31')
    d = d[d.day <= days[min(NEED, len(days)) - 1]].reset_index(drop=True); r = report(d, START); p, q = r['PRIMARY'], r['placebo_previous_session']
    gates = dict(G1_interval=p['lo'] > 0, G2_halves=p['half1'] > 0 and p['half2'] > 0, G3_without_best3=p['without_best3'] > 0, G4_placebo=q['lo'] <= 0 and q['gain'] < p['gain'] / 2)
    verdict = 'VALIDATED' if all(gates.values()) else 'NULL' if p['hi'] < BAR else 'UNDERPOWERED'
    OUT.mkdir(parents=True, exist_ok=True); (OUT / 'forward.json').write_text(json.dumps(dict(seed=SEED, verdict=verdict, gates=gates, cells=r), indent=1)); print(verdict, gates, json.dumps(r, indent=1))
