"""snr-state: is an asset's signal/noise state (clean path, driver-led) knowable before the next window? Prereg: forge/SNR_STATE_PREREG.md.
Session = 17:00 -> 17:00 New York, dated by the day it ends. Returns are logs (US10Y: minus the yield change)."""
import sys, os, json, warnings; sys.path.insert(0, os.path.dirname(__file__))
import numpy as np, pandas as pd, psutil
from pathlib import Path
from scipy.special import erf
warnings.filterwarnings('ignore', message='overflow'); psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; CACHE = Path.home()/'research_cache/snr_state'; CACHE.mkdir(parents=True, exist_ok=True); OUT = ROOT/'analysis/output/snr-state'
NPZ = Path.home()/'research_cache/swing_retrace_m1'; BA = ROOT/'data/m1_bidask'
LIVE = False                                                         # True: keep rows with no completed next window (the current state)
SEED, B, DRAWS = 20261225, 2000, 40
ZN_BAD = pd.to_datetime(['2016-09-12', '2022-12-13', '2023-04-17', '2023-06-14']).values.astype('datetime64[D]').astype('int64')      # false session-open steps in the roll-adjusted ZN file (audit)
USD = 'EURUSD GBPUSD AUDUSD NZDUSD USDCAD USDCHF USDJPY'.split()
MAIN = USD + ['GOLD', 'NQ', 'SPX500', 'DE30', 'UK100', 'WTI', 'US10Y']
HELD = 'AUDCAD AUDCHF AUDJPY AUDNZD CADCHF CADJPY CHFJPY EURAUD EURCAD EURCHF EURGBP EURJPY EURNZD GBPAUD GBPCAD GBPCHF GBPJPY GBPNZD NZDCAD NZDJPY US30 US2000 SILVER COPPER'.split()
H = dict(day=1, week=5, month=21, quarter=63); CUT = pd.Timestamp('2021-12-01'); CUT_LONG = pd.Timestamp('2015-01-01')
BAFILE = dict(WTI='wti', SILVER='silver', COPPER='copper')
FEAT = {**{k: 'px_d1_' + k.lower() for k in USD}, 'GOLD': 'px_d1_xauusd', 'NQ': 'px_d1_nas100', 'SPX500': 'px_d1_spx500'}

def minutes(sym):
    if sym in BAFILE:
        d = pd.read_parquet(BA/f'{BAFILE[sym]}_m1.parquet', columns=['close', 'time']); t = pd.to_datetime(d.time); t = (t - pd.Timestamp(0)).dt.total_seconds().to_numpy('int64') if t.dt.tz is None else (t - pd.Timestamp(0, tz='UTC')).dt.total_seconds().to_numpy('int64'); c = d.close.to_numpy(float)
    elif sym == 'US10Y':
        import importlib.util as u; s = u.spec_from_file_location('pl', ROOT/'scripts/profile-levels-suite/lib.py'); m = u.module_from_spec(s); s.loader.exec_module(m)
        d = pd.read_parquet(m.DATA/'ZN_1m_ratio.parquet', columns=['timestamp', 'close']); x = pd.to_datetime(d.timestamp, utc=True); t = (x - pd.Timestamp(0, tz='UTC')).dt.total_seconds().to_numpy('int64'); c = d.close.to_numpy(float)
    else: z = np.load(NPZ/f'{sym}.npz'); t, c = z['t'].astype('int64'), z['c'].astype(float)
    o = np.argsort(t, kind='stable'); t, c = t[o], c[o]; k = np.r_[True, np.diff(t) > 0] & (c > 0); return t[k], c[k]

def bars(sym):
    """15-minute and 60-minute closes, each tagged with its New York session date; cached."""
    f = CACHE/f'{sym}.npz'
    if f.exists(): z = np.load(f); return {k: z[k] for k in z.files}
    t, c = minutes(sym); ny = pd.DatetimeIndex(pd.to_datetime(t, unit='s', utc=True)).tz_convert('America/New_York')
    d = (ny.tz_localize(None) + pd.Timedelta(hours=7)).normalize().values.astype('datetime64[D]').astype('int64')
    n = pd.Series(1, d).groupby(level=0).sum(); ok = n.index[(n >= 60) & (((n.index + 3) % 7) < 5)]; k = np.isin(d, ok); t, c, d = t[k], c[k], d[k]; o = {}
    for m in (15, 60):
            b = t // (60*m); e = np.r_[np.flatnonzero(np.diff(b) | np.diff(d)), len(b) - 1]; o[f't{m}'], o[f'c{m}'], o[f'd{m}'] = b[e], c[e], d[e]
    np.savez(f, **o); return o

def daily(sym):
    """Session closes, long: OANDA daily (2002 on) joined to closes built from minutes (2016-10 on); US10Y = minus the DGS10 change."""
    if sym == 'US10Y':
        y = pd.read_parquet(ROOT/'features/y10_usd.parquet'); y = pd.Series(y.value.to_numpy(), pd.to_datetime(y.date)); return (-y.diff()).dropna()
    b = bars(sym); e = np.r_[np.flatnonzero(np.diff(b['d60'])), len(b['d60']) - 1]; s = pd.Series(np.log(b['c60'][e]), pd.to_datetime(b['d60'][e], unit='D'))
    r = s.diff().dropna()
    if sym in FEAT:
        x = pd.read_parquet(ROOT/f'features/{FEAT[sym]}.parquet'); x = pd.Series(np.log(x.value.to_numpy()), pd.to_datetime(x.date)); x = x[x.index.dayofweek < 5].diff().dropna(); r = pd.concat([x[x.index < r.index[0]], r])
    return r[~r.index.duplicated()]

def u(S, Q): z = np.abs(S)/np.sqrt(np.where(Q > 0, Q, np.nan)); return erf(z/np.sqrt(2))      # 0..1, flat for coin-toss directions; > 2/3 clean, < 1/3 noisy

def sgn(key, draw):
    x = key.astype(np.uint64) + np.uint64(0x9E3779B97F4A7C15)*np.uint64(draw + 1) + np.uint64(SEED)
    x ^= x >> np.uint64(30); x *= np.uint64(0xBF58476D1CE4E5B9); x ^= x >> np.uint64(27); x *= np.uint64(0x94D049BB133111EB); x ^= x >> np.uint64(31); return np.where(x & np.uint64(1), 1., -1.)

CUTS = json.load(open(OUT/'cuts.json')) if (OUT/'cuts.json').exists() else {}      # thirds of the 63-session average on coin-toss prices (check.py cuts)
def path_rows(sym, hor, draw=None, plant=None):
    """One row per session t: state from the window ending t, next window t+1..t+h. draw = coin-toss directions, same toss for all markets."""
    h = H[hor]
    if h <= 5:
        b = bars(sym); m = 15 if h == 1 else 60; r = np.diff(np.log(b[f'c{m}'])); k, d = b[f't{m}'][1:], b[f'd{m}'][1:]; r = np.where(np.isin(d, ZN_BAD) & (np.diff(b[f'd{m}']) > 0), 0., r) if sym == 'US10Y' else r
    else: s = daily(sym); r, d = s.to_numpy(), (s.index.values.astype('datetime64[D]')).astype('int64'); k = d
    if draw is not None: r = np.abs(r)*sgn(k, draw)
    if plant is not None: r = plant(r, d, h)
    g = pd.DataFrame(dict(S=r, Q=r*r)).groupby(d).sum(); S, Q = (g[c].rolling(h).sum() for c in 'SQ'); sd = np.sqrt(g.S.pow(2).rolling(20 if h <= 5 else 63).mean()*h)
    f = pd.DataFrame(dict(u=u(S, Q), un=pd.Series(u(S, Q), g.index).shift(-h), last=S, nxt=S.shift(-h), sd=sd)); f['sym'] = sym; f.index = pd.to_datetime(f.index, unit='D'); f = f if LIVE else f.dropna()
    f['one'] = np.where(f.u > 2/3, 1, np.where(f.u < 1/3, -1, 0)); f['ubar'] = f.u.rolling(63 - h + 1).mean(); f = f.dropna(subset=['ubar']) if LIVE else f.dropna()      # every window of h sessions inside the last 63
    lo, hi = CUTS[hor] if CUTS else (1/3, 2/3); f['st'] = np.where(f.ubar > hi, 1, np.where(f.ubar < lo, -1, 0)); f['hit'] = (f.un > 2/3)*1.; f['lo'] = (f.un < 1/3)*1.; f['trend'] = np.sign(f['last'])*f.nxt/f.sd; return f

_Y = None
def yields():
    global _Y
    if _Y is None: _Y = pd.read_csv(ROOT/'analysis/output/g10-2y-gap-momentum/yields/yields_daily.csv', index_col=0, parse_dates=True)
    return _Y
_D = {}
def dl(s):
    if s not in _D: _D[s] = daily(s)
    return _D[s]
def dollar(excl=()):
    z = {p: (dl(p)/dl(p).rolling(63).std().shift(1))*(1 if p.startswith('USD') else -1) for p in USD if p not in excl}; return pd.DataFrame(z).mean(axis=1, skipna=False)

def drivers(sym):
    """y = the asset's session return; X = yield (own 2-year gap, or US 2-year), dollar (without the pair itself), risk (S&P; for US indices the Baa credit spread)."""
    Y = yields(); r = dl(sym); X = {}; dy = lambda c: Y[c].dropna().diff()
    if len(sym) == 6 and sym[:3] in 'EURGBPAUDNZDUSDCADCHFJPY' and sym not in ('SILVER', 'COPPER', 'US2000', 'SPX500'):
        a, b = sym[:3], sym[3:]; X['yield'] = dy('AUD' if a == 'NZD' and b != 'AUD' else a) - dy('AUD' if b == 'NZD' and a != 'AUD' else b) if {a, b} != {'AUD', 'NZD'} else dy('AUD')
        X['dollar'] = dollar([p for p in USD if p == sym]); X['risk'] = dl('SPX500')
    elif sym == 'US10Y': X = dict(dollar=dollar(), risk=dl('SPX500'))
    else:
        X['yield'] = dy('EUR' if sym == 'DE30' else 'GBP' if sym == 'UK100' else 'USD'); X['dollar'] = dollar()
        X['risk'] = dl('SPX500')
        if sym in ('NQ', 'SPX500', 'US30', 'US2000'): c = pd.read_parquet(ROOT/'features/credit_baa10y.parquet'); X['risk'] = pd.Series(c.value.to_numpy(), pd.to_datetime(c.date)).diff()
    # levels on the days every input exists, then changes: a day with no yield is carried into the next one, not lost (audit fault 1)
    A = pd.concat([r.rename('y'), pd.DataFrame(X)], axis=1); L = A.fillna(0).cumsum()[A.notna().all(axis=1)]; D = L.diff(); g = L.index.to_series().diff().dt.days
    return D[g <= 7].dropna()

def r2(M, w):
    """R-squared of y on the drivers over each trailing window of w rows."""
    A = np.c_[np.ones(len(M)), M]; P = np.einsum('ij,ik->ijk', A, A).cumsum(0); P = np.concatenate([np.zeros((1,)+P.shape[1:]), P]); W = P[w:] - P[:-w]
    XX, Xy, yy, n, ys = W[:, np.r_[0, 2:A.shape[1]]][:, :, np.r_[0, 2:A.shape[1]]], W[:, np.r_[0, 2:A.shape[1]], 1], W[:, 1, 1], w, W[:, 0, 1]
    b = np.linalg.solve(XX + 1e-14*np.eye(XX.shape[1]), Xy[..., None])[..., 0]; sse = yy - (b*Xy).sum(1); o = np.full(len(M), np.nan); o[w-1:] = 1 - sse/(yy - ys**2/n); return np.clip(o, 0, 1)

def drv_rows(sym, hor, draw=None, plant=None):
    h = H[hor]; D = drivers(sym); M = D.to_numpy().copy(); ysd = M[:, 0].std(); M = M/M.std(0)
    if draw is not None:                                             # whole days shuffled, the same order for all markets: the link stays, its timing goes
        M = M[np.argsort(np.random.default_rng([SEED, draw]).random(12000)[(D.index.values.astype('datetime64[D]').astype('int64') - 11000)])]
    if plant is not None: M = plant(M, D.index)
    a, n = r2(M, 63), r2(M, h); f = pd.DataFrame(dict(u=a, own=n, un=n), D.index); f['un'] = f.un.shift(-h)
    q = lambda s, p: s.expanding(500).quantile(p); lo, hi = q(f.u, 1/3), q(f.u, 2/3); nh, nl = q(f.own, 2/3), q(f.own, 1/3)
    y = pd.Series(M[:, 0], D.index); f['last'], f['sd'] = y.rolling(h).sum(), np.sqrt(y.pow(2).rolling(63).mean()*h); f['last'] *= ysd; f['sd'] *= ysd; f['nxt'] = f['last'].shift(-h); f['nh'], f['nl'], f['clo'], f['chi'] = nh, nl, lo, hi; f = f.dropna(subset=['u', 'clo', 'chi']) if LIVE else f.dropna()
    f['st'] = np.where(f.u > f.chi, 1, np.where(f.u < f.clo, -1, 0)); f['hit'] = (f.un > f.nh)*1.; f['lo'] = (f.un < f.nl)*1.; f['trend'] = np.sign(f['last'])*f.nxt/f.sd; f['sym'] = sym; return f

CELLS = [('path', h) for h in H] + [('drivers', h) for h in ('month', 'quarter')]
def rows(part, hor, syms, draw=None, plant=None): fn = path_rows if part == 'path' else drv_rows; return pd.concat([fn(s, hor, draw, plant) for s in syms])

def gap(f, col, rng=None, block=63, within=False):
    """mean(col | clean) - mean(col | noisy); block bootstrap over dates, all markets on a date kept together."""
    if within: f = f.assign(**{col: f[col] - f.groupby('sym')[col].transform('mean')})
    g = pd.DataFrame(dict(a=f[col]*(f.st == 1), na=(f.st == 1)*1., b=f[col]*(f.st == -1), nb=(f.st == -1)*1.)).groupby(level=0).sum().sort_index(); s = g.sum(); e = s.a/s.na - s.b/s.nb
    o = dict(est=e, clean=s.a/s.na, noisy=s.b/s.nb, n=int(s.na + s.nb), dates=len(g))
    if rng is not None:
        G = g.to_numpy(); n = len(G); C = np.concatenate([np.zeros((1, 4)), np.concatenate([G, G[:block]]).cumsum(0)]); k = int(np.ceil(n/block)); i = rng.integers(0, n, (B, k)); W = (C[i + block] - C[i]).sum(1); x = W[:, 0]/W[:, 1] - W[:, 2]/W[:, 3]
        o.update(se=float(np.nanstd(x)), lo=float(np.nanquantile(x, .025)), hi=float(np.nanquantile(x, .975)))
    return o
