"""yield-spread-stop-width: does a wider stop beat the Signal Journal's 0.6 sigma stop? (forge/YIELD_SPREAD_STOP_WIDTH_PREREG.md)

  python study.py power DATA   shifted-date control trades only: SEs and MDEs. Prints no real-trade outcome.
  python study.py run   DATA   the registered run -> analysis/output/yield-spread-stop-width/results.json

DATA holds hourly mid bars (<PAIR>_<year>.json from /api/ohlc-range, H1), FRED csvs and boe.csv; fetch.sh fills it.
Highs and lows are OANDA's own hourly mid highs and lows, none carried forward or synthesised.
"""
import json, os, sys, datetime as dt
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pandas as pd

SEED, B, SHIFTS = 20261228, 2000, 400
WIDTHS = [0.6, 1.0, 1.5, 2.0, 3.0, 4.0, 6.0, None]       # x daily sigma; None = no stop
BASE, SCORED = 0.6, [1.0, 2.0, 3.0, 4.0]
ENTRY, EXIT, HOLD, WIN = 2.0, 1.5, 20, 90                # the journal's rules, unchanged
COST = 0.02                                              # % round trip, the sleeve's own figure
START, END, SPLIT = '2005-04-01', '2026-08-21', '2016-01-01'
PAIRS = {  # foreign series, USD is the base currency?
    'EUR_USD': ('IRSTCI01DEM156N', False), 'GBP_USD': ('BOE', False), 'USD_JPY': ('IRSTCI01JPM156N', True),
    'AUD_USD': ('IR3TIB01AUM156N', False), 'USD_CAD': ('IRSTCI01CAM156N', True), 'USD_CHF': ('IR3TIB01CHM156N', True)}
OUT = os.path.join(os.path.dirname(__file__), '../../analysis/output/yield-spread-stop-width')
D = pd.Timestamp; day = pd.Timedelta(days=1)
name = lambda w: 'none' if w is None else f'{w:g}'


def monthly(data, s):
    if s == 'BOE':
        x = pd.read_csv(f'{data}/boe.csv'); x.index = pd.to_datetime(x.DATE, format='%d %b %Y')
        return x.IUDBEDR.astype(float).resample('MS').mean().dropna()
    x = pd.read_csv(f'{data}/{s}.csv'); x.index = pd.to_datetime(x.iloc[:, 0])
    return pd.to_numeric(x[s], errors='coerce').dropna()


def zseries(us, fo, days, us_known='published', fo_extra=0):
    """z on each day as the live plan computes it: series dated obs+2 / obs+45, but only prints already published."""
    ue = us.index + 2 * day
    uk = ue if us_known == 'lookahead' else us.index + pd.DateOffset(months=1) + 3 * day
    if us_known == 'aspublished': ue = uk        # Amendment A1: the print enters the window on its publication day
    fe = fo.index + 45 * day; fk = fe + fo_extra * day
    ue, uk, fe, fk = (np.asarray(pd.DatetimeIndex(x).values.astype('datetime64[D]').astype(int)) for x in (ue, uk, fe, fk))
    uv, fv = us.values, fo.values
    z = np.full(len(days), np.nan); sp = z.copy()
    for i, d in enumerate(days.values.astype('datetime64[D]').astype(int)):
        win = np.arange(d - WIN + 1, d + 1)
        iu = np.minimum(np.searchsorted(ue, win, 'right'), np.searchsorted(uk, d, 'right')) - 1
        jf = np.minimum(np.searchsorted(fe, win, 'right'), np.searchsorted(fk, d, 'right')) - 1
        if iu[0] < 0 or jf[0] < 0: continue
        s = uv[iu] - fv[jf]; sd = s.std(); sp[i] = s[-1]
        if sd > 1e-6: z[i] = (s[-1] - s.mean()) / sd
    return z, sp


class Pair:
    def __init__(self, data, p):
        rows = {}
        for y in (2005, 2011, 2017, 2022):
            for v in json.load(open(f'{data}/{p}_{y}.json'))['values']: rows[v['t']] = (float(v['open']), float(v['high']), float(v['low']), float(v['close']))
        self.t = np.array(sorted(rows)); a = np.array([rows[k] for k in self.t]); self.o, self.h, self.l, self.c = a.T
        ny = pd.DatetimeIndex(pd.to_datetime(self.t, unit='s', utc=True)).tz_convert('America/New_York')
        nyd = pd.DatetimeIndex((ny + pd.Timedelta(hours=7)).tz_localize(None).normalize())
        g = pd.Series(self.c, index=nyd).groupby(level=0); close = g.last()[(g.size() >= 12)]; close = close[close.index.dayofweek < 5]
        sig = np.log(close).diff().rolling(20).std() * 100
        u = pd.to_datetime(self.t, unit='s'); at = {d.normalize(): i for i, d in enumerate(u) if d.hour == 14}
        self.days = pd.bdate_range(START, END)
        self.bar = np.array([at.get(d, -1) for d in self.days])
        self.sigma = sig.shift(1).reindex(self.days, method='ffill').values     # NY days completed before the entry day


def trades(P, z, usd_base):
    """Entries and no-stop exits, indexed on the weekday calendar. One position a pair at a time."""
    out, pos, dropped = [], None, 0
    for i in range(len(P.days)):
        if P.bar[i] < 0 or np.isnan(z[i]): continue
        if pos:
            why = 'z' if abs(z[i]) <= EXIT else 'hold' if i - pos[0] >= HOLD else None
            if why: out.append((pos[0], i, pos[1], pos[2], why)); pos = None
        if pos is None and abs(z[i]) >= ENTRY: pos = (i, (1 if z[i] > 0 else -1) * (1 if usd_base else -1), z[i])
    return out, int(pos is not None)


def outcomes(P, i, j, d):
    """Gross % return of one trade at every width, and the hour it ended. Fill = stop, or the bar's open on a gap."""
    a, b = P.bar[i], P.bar[j]
    if a < 0 or b < 0 or b <= a or np.isnan(P.sigma[i]): return None
    e, s = P.o[a], P.sigma[i] / 100
    adv = np.maximum.accumulate((e - P.l[a:b]) / e if d > 0 else (P.h[a:b] - e) / e)
    r, end = [], []
    for w in WIDTHS:
        k = len(adv) if w is None else np.searchsorted(adv, w * s - 1e-12)
        if k == len(adv): r.append(d * (P.o[b] - e) / e * 100); end.append(b); continue
        op = d * (P.o[a + k] - e) / e
        r.append(min(-w * s, op) * 100 if k else -w * s * 100); end.append(a + k)
    return r, end


def table(PS, T, shift=0):
    rows = []
    for p, P in PS.items():
        n = len(P.days)
        for i, j, d, z, why in T[p]:
            a = i + shift
            if shift: a %= n
            b = a + (j - i)
            if b >= n: continue
            # a control trade may land on a holiday: step to the next day that has the entry bar
            while shift and b < n - 1 and P.bar[a] < 0: a += 1; b += 1
            while shift and b < n - 1 and P.bar[b] < 0: b += 1
            o = outcomes(P, a, b, d)
            if o: rows.append((p, P.days[a], P.days[b], d, z, why, P.sigma[a], *o[0], *[P.t[x] for x in o[1]]))
    cols = ['pair', 'in', 'out', 'dir', 'z', 'why', 'sigma'] + [f'r{name(w)}' for w in WIDTHS] + [f't{name(w)}' for w in WIDTHS]
    return pd.DataFrame(rows, columns=cols)


def stats(T, cost=COST):
    """Per-trade means: net at each width, and each width minus the base (cost is the same on both sides)."""
    b = T[f'r{name(BASE)}'].mean()
    return {**{f'abs{name(w)}': T[f'r{name(w)}'].mean() - cost for w in WIDTHS}, **{f'dif{name(w)}': T[f'r{name(w)}'].mean() - b for w in WIDTHS}}


_G = {}
def _init(PS, T): _G.update(PS=PS, T=T)
def _shift(k): return stats(table(_G['PS'], _G['T'], k))


def placebo(PS, T):
    rng = np.random.default_rng(SEED); n = len(next(iter(PS.values())).days)
    ks = rng.choice(np.arange(60, n - 60), SHIFTS, replace=False)
    with ProcessPoolExecutor(initializer=_init, initargs=(PS, T)) as ex: return pd.DataFrame(ex.map(_shift, ks, chunksize=10))


def boot(T, f):
    """Calendar-month clusters (all pairs together), blocks of 2 consecutive months."""
    rng = np.random.default_rng(SEED); m = T['in'].dt.to_period('M'); months = pd.period_range(m.min(), m.max(), freq='M')
    v = f(T).values; idx = [np.flatnonzero(m == x) for x in months]; S = np.array([v[i].sum() for i in idx]); N = np.array([len(i) for i in idx]); K = len(months)
    st = rng.integers(0, K, (B, (K + 1) // 2)); pick = np.concatenate([st, (st + 1) % K], 1)[:, :K]
    x = S[pick].sum(1) / np.maximum(1, N[pick].sum(1)); est = v.mean()
    p = min(1, 2 * max(1 / B, min((x <= 0).mean(), (x >= 0).mean())))
    return dict(est=est, lo=np.percentile(x, 2.5), hi=np.percentile(x, 97.5), se=x.std(), p=p)


def load(data, **kw):
    us = monthly(data, 'GS2'); PS, T, drop = {}, {}, 0
    for p, (s, base) in PAIRS.items():
        P = PS[p] = Pair(data, p); z, P.spread = zseries(us, monthly(data, s), P.days, **kw); T[p], d = trades(P, z, base); drop += d
    return PS, T, drop


if __name__ == '__main__':
    mode, data = sys.argv[1], sys.argv[2]
    PS, T, drop = load(data)
    n = sum(map(len, T.values()))
    if mode == 'power':
        pl = placebo(PS, T); se = pl.std()
        print('planned trades', n, 'open at the end', drop, {p: len(x) for p, x in T.items()}, 'median hold', np.median([j - i for x in T.values() for i, j, *_ in x]))
        print('days with no entry bar', {p: int((P.bar < 0).sum()) for p, P in PS.items()})
        print('sigma %, median by pair', {p: round(float(np.nanmedian(P.sigma)), 3) for p, P in PS.items()})
        for w in WIDTHS: print(f'width {name(w):>4}  SE abs {se["abs"+name(w)]:.4f}  SE diff {se["dif"+name(w)]:.4f}  MDE diff (Holm 1/4) {3.34*se["dif"+name(w)]:.3f}  control mean abs {pl["abs"+name(w)].mean():+.4f} diff {pl["dif"+name(w)].mean():+.4f}')
    else:
        import report; report.run(PS, T, drop, data, sys.modules[__name__]); report.posthoc(data, sys.modules[__name__])
