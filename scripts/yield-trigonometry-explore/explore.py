"""yield-trigonometry-explore: four quick looks at "trigonometry on yields" (EXPLORATORY, not pre-registered).

Data: FRED DGS2, DGS10 (constant-maturity, ~15:30 NY close) and H.10 noon New York FX (DEXUSEU, DEXJPUS, DEXUSUK,
DEXUSAL, DEXCAUS, DEXSZUS), fetched keyless to a directory given as argv[1]. Window 1990-01-02 to 2026-08-21
(lockbox respected). Seed 20261207.

Q1 curve-move angle: level L = (d2+d10)/2, slope S = d10-d2 over k days; angle phi = atan2(S, L) gives the four
   classic regimes (bear steepener, bear flattener, bull steepener, bull flattener). On big-move days (radius above its
   trailing 252-day 80th percentile) does the regime say anything about the next USD move beyond the 2y change alone?
   Yields are known at day t's close, so FX is scored from the H.10 noon fix on t+1 to t+1+h.
Q2 spectrum of daily yield changes vs AR(1) red-noise surrogates (max-statistic across frequency bins).
Q3 causal walk-forward sine forecast of the next h-day 2y change vs a random walk (zero change).
Q4 calendar harmonics (day of week/month/year) vs simple event dummies, fit 1990-2015, scored 2016-2026-08-21.
"""
import json, sys, os
import numpy as np, pandas as pd
from scipy import signal

SEED = 20261207
rng = np.random.default_rng(SEED)
D = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
START, END = '1990-01-02', '2026-08-21'


def fred(sid):
    s = pd.read_csv(f'{D}/{sid}.csv', index_col=0, parse_dates=True).iloc[:, 0]
    return pd.to_numeric(s, errors='coerce')


y = pd.concat({'y2': fred('DGS2'), 'y10': fred('DGS10')}, axis=1).loc[START:END].dropna()
# USD strength as log change, per pair (positive = USD up)
fx_ids = {'EUR': ('DEXUSEU', -1), 'JPY': ('DEXJPUS', 1), 'GBP': ('DEXUSUK', -1), 'AUD': ('DEXUSAL', -1),
          'CAD': ('DEXCAUS', 1), 'CHF': ('DEXSZUS', 1)}
fx = pd.concat({k: np.log(fred(sid)) * sgn for k, (sid, sgn) in fx_ids.items()}, axis=1).loc[START:END]
res = {'seed': SEED, 'window': [START, END], 'label': 'exploratory, not pre-registered'}


def block_boot_mean(x, block=20, n=2000):
    x = np.asarray(x); x = x[~np.isnan(x)]
    if len(x) < 10: return [np.nan, np.nan]
    nb = int(np.ceil(len(x) / block)); means = []
    for _ in range(n):
        st = rng.integers(0, max(1, len(x) - block), nb)
        means.append(np.concatenate([x[s:s + block] for s in st])[:len(x)].mean())
    return [float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5))]


# ---------------- Q1 ----------------
dates = y.index.intersection(fx.dropna(how='all').index)
yy = y.loc[dates]; ff = fx.loc[dates]
dret = ff.diff()
sig = dret.rolling(60, min_periods=40).std().shift(1)   # trailing, known before t
q1 = {}
for k in (1, 5):
    d2 = yy.y2.diff(k); d10 = yy.y10.diff(k)
    L = (d2 + d10) / 2; S = d10 - d2
    phi = np.degrees(np.arctan2(S, L))
    r = np.hypot(L, S)
    thr = r.rolling(252, min_periods=200).quantile(0.8).shift(1)
    big = r > thr
    regime = pd.Series(np.select([(L > 0) & (S > 0), (L > 0) & (S <= 0), (L <= 0) & (S > 0)],
                                 ['bear_steepener', 'bear_flattener', 'bull_steepener'], 'bull_flattener'), index=yy.index)
    d2z = d2 / d2.rolling(252, min_periods=200).std().shift(1)
    out_k = {}
    for h in (1, 5, 10, 20):
        # USD basket move from noon t+1 to noon t+1+h, in trailing sigma*sqrt(h) units
        fwd = (ff.shift(-(1 + h)) - ff.shift(-1)) / (sig * np.sqrt(h))
        basket = fwd.mean(axis=1)
        df = pd.DataFrame({'b': basket, 'reg': regime, 'big': big, 'd2z': d2z, 'phi': phi}).dropna()
        df = df[df.big]
        # control: what the 2y change alone predicts (expanding OLS, refit yearly, causal)
        pred = pd.Series(np.nan, index=df.index)
        for yr in sorted(set(df.index.year)):
            tr = df[df.index.year < yr]
            if len(tr) < 200: continue
            b = np.polyfit(tr.d2z, tr.b, 1)
            m = df.index.year == yr
            pred[m] = np.polyval(b, df.d2z[m])
        df['resid'] = df.b - pred
        df = df.dropna()
        half = df.index < '2008-07-01'
        cells = {}
        for g, sub in df.groupby('reg'):
            # non-overlapping thinning for the CI when h>1: block length already covers overlap
            cells[g] = {'n': int(len(sub)), 'mean_usd': round(float(sub.b.mean()), 4),
                        'resid_after_2y': round(float(sub.resid.mean()), 4),
                        'resid_ci95': [round(v, 4) for v in block_boot_mean(sub.resid.values, block=max(20, h))],
                        'resid_h1': round(float(sub.resid[half[df.reg == g]].mean()), 4),
                        'resid_h2': round(float(sub.resid[~half[df.reg == g]].mean()), 4)}
        # placebo: shuffle regime labels within year, spread of the max |resid mean|
        obs = max(abs(c['resid_after_2y']) for c in cells.values())
        pl = []
        for _ in range(500):
            lab = df.groupby(df.index.year)['reg'].transform(lambda s: rng.permutation(s.values))
            pl.append(df.resid.groupby(lab).mean().abs().max())
        out_k[f'h{h}'] = {'cells': cells, 'max_abs_resid': round(float(obs), 4),
                         'placebo_p95': round(float(np.percentile(pl, 95)), 4),
                         'placebo_p': round(float(np.mean(np.array(pl) >= obs)), 3), 'n_big_days': int(len(df))}
    q1[f'k{k}'] = out_k
res['Q1_curve_angle'] = q1

# ---------------- Q2 ----------------
def ar1_surrogates(x, n):
    x = x - x.mean(); a = np.corrcoef(x[:-1], x[1:])[0, 1]
    e = x[1:] - a * x[:-1]
    sims = np.empty((n, len(x)))
    for i in range(n):
        ee = rng.choice(e, len(x)); s = np.empty(len(x)); s[0] = x[0]
        for t in range(1, len(x)): s[t] = a * s[t - 1] + ee[t]
        sims[i] = s
    return a, sims

q2 = {}
for name, ser in {'d2y': yy.y2.diff(), 'd10y': yy.y10.diff(), 'dslope': (yy.y10 - yy.y2).diff()}.items():
    for lab, (a0, b0) in {'full': (START, END), 'h1': (START, '2008-06-30'), 'h2': ('2008-07-01', END)}.items():
        x = ser.loc[a0:b0].dropna().values
        f, P = signal.welch(x, nperseg=512)
        a, sims = ar1_surrogates(x, 300)
        Ps = np.array([signal.welch(s, nperseg=512)[1] for s in sims])
        mu = Ps.mean(0)
        ratio = P / mu; sratio = Ps / mu
        keep = (f > 1 / 260) & (f < 1 / 2.5)       # periods 2.5 to 260 trading days
        obs = ratio[keep].max(); null = sratio[:, keep].max(1)
        top = np.argsort(-ratio * keep)[:3]
        q2[f'{name}_{lab}'] = {'n': int(len(x)), 'ar1': round(float(a), 3),
                               'max_ratio': round(float(obs), 3), 'null_p95': round(float(np.percentile(null, 95)), 3),
                               'p_global': round(float(np.mean(null >= obs)), 3),
                               'top_periods_days': [round(1 / f[i], 1) for i in top],
                               'top_ratios': [round(float(ratio[i]), 3) for i in top]}
res['Q2_spectrum'] = q2

# ---------------- Q3 ----------------
q3 = {}
s2 = yy.y2
d = s2.diff().dropna()
W = 504
periods = np.array([5, 10, 21, 32, 42, 63, 126, 252])
for h in (5, 20):
    target = (s2.shift(-h) - s2).loc[d.index]
    errs_sine, errs_rw, errs_ar = [], [], []
    idx = np.arange(W, len(d) - h, 5)          # every 5th day to keep it quick
    vals = d.values
    for i in idx:
        win = vals[i - W:i]; t = np.arange(W)
        best, bf = None, np.inf
        for p in periods:   # choose the period on the window itself (causal)
            X = np.column_stack([np.ones(W), np.sin(2 * np.pi * t / p), np.cos(2 * np.pi * t / p)])
            beta, *_ = np.linalg.lstsq(X, win, rcond=None)
            rss = ((win - X @ beta) ** 2).sum()
            if rss < bf: bf, best = rss, (p, beta)
        p, beta = best
        tf = np.arange(W, W + h)
        fc = (beta[0] + beta[1] * np.sin(2 * np.pi * tf / p) + beta[2] * np.cos(2 * np.pi * tf / p)).sum()
        tr = target.iloc[i - 1] if False else target.loc[d.index[i - 1]]   # change from last known close
        if np.isnan(tr): continue
        a = np.corrcoef(win[:-1], win[1:])[0, 1]
        fa = sum(a ** j * win[-1] for j in range(1, h + 1))
        errs_sine.append((tr - fc) ** 2); errs_rw.append(tr ** 2); errs_ar.append((tr - fa) ** 2)
    q3[f'h{h}'] = {'n_forecasts': len(errs_rw),
                   'oos_r2_sine_vs_rw': round(1 - np.sum(errs_sine) / np.sum(errs_rw), 4),
                   'oos_r2_ar1_vs_rw': round(1 - np.sum(errs_ar) / np.sum(errs_rw), 4)}
res['Q3_sine_walkforward'] = q3

# ---------------- Q4 ----------------
q4 = {}
for name, ser in {'d2y': yy.y2.diff(), 'd10y': yy.y10.diff()}.items():
    df = pd.DataFrame({'y': ser}).dropna()
    ix = df.index
    dom = ix.day.values; doy = ix.dayofyear.values; dow = ix.dayofweek.values
    H = []
    for kk in (1, 2):
        H += [np.sin(2 * np.pi * kk * dom / 31), np.cos(2 * np.pi * kk * dom / 31),
              np.sin(2 * np.pi * kk * doy / 365.25), np.cos(2 * np.pi * kk * doy / 365.25)]
    H += [np.sin(2 * np.pi * dow / 5), np.cos(2 * np.pi * dow / 5)]
    H = np.column_stack(H)
    month_end = (pd.Series(ix.month, index=ix).shift(-1) != ix.month).values.astype(float)
    first_fri = ((dow == 4) & (dom <= 7)).astype(float)
    E = np.column_stack([month_end, first_fri])
    tr = ix < '2016-01-01'; te = ~tr
    def oos(X):
        X = np.column_stack([np.ones(len(df)), X])
        b, *_ = np.linalg.lstsq(X[tr], df.y.values[tr], rcond=None)
        e = df.y.values[te] - X[te] @ b; e0 = df.y.values[te] - df.y.values[tr].mean()
        return round(1 - (e ** 2).sum() / (e0 ** 2).sum(), 5)
    q4[name] = {'n_train': int(tr.sum()), 'n_test': int(te.sum()), 'oos_r2_events': oos(E),
                'oos_r2_harmonics': oos(H), 'oos_r2_both': oos(np.column_stack([E, H]))}
res['Q4_calendar'] = q4

json.dump(res, open(f'{OUT}/results.json', 'w'), indent=1)
print(json.dumps(res, indent=1))
