"""cross-asset-swing-test (forge/CROSS_ASSET_SWING_TEST_PREREG.md). Seed 20261206.

python scripts/cross-asset-swing-test/run.py <futDir> <driverDir> <cotDir> <y2.json>
futDir: Yahoo chart JSONs ES NQ YM RTY NIY GC SI CL HG (.json; <sym>=F, period1=1072915200, interval=1d)
driverDir: as scripts/daily-driver-horizon-map (from 2003); cotDir: CFTC JSONs per instrument (codes in the prereg);
y2.json: the 2y yield file used by scripts/midnight-daily-bias-backfill (USD series).
"""
import json, os, sys
import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression

try:
    import psutil; psutil.Process().nice(10)
except Exception:
    pass
FUT, DDIR, CDIR, Y2 = sys.argv[1:5]
OUT = 'analysis/output/cross-asset-swing-test'
SEED, LOCK_END, START = 20261206, '2026-08-22', 2008
HS, QS, KS, COST, B, NPLAC, BAR = [5, 10, 20, 40], [0.0, 1.0, 1.5], [1, -1], 0.03, 2000, 500, 0.05
CLS = {'IDX': ['ES', 'NQ', 'YM', 'RTY', 'NIY'], 'METAL': ['GC', 'SI'], 'COMM': ['CL', 'HG']}
rng = np.random.default_rng(SEED)


def yahoo(path, col='close'):
    j = json.load(open(path))['chart']['result'][0]
    tz = j['meta']['exchangeTimezoneName']
    q = j['indicators']['quote'][0]
    v = q['open'] if col == 'open' else ((j['indicators'].get('adjclose') or [{}])[0].get('adjclose') or q['close'])
    dt = pd.to_datetime(j['timestamp'], unit='s', utc=True).tz_convert(tz).strftime('%Y-%m-%d')
    s = pd.Series(v, index=dt, dtype=float).dropna()
    return s[~s.index.duplicated(keep='last')].sort_index()


def fred(sid):
    f = pd.read_csv(os.path.join(DDIR, f'{sid}.csv')); f.columns = ['d', 'v']
    f['v'] = pd.to_numeric(f.v, errors='coerce')
    return f.dropna().set_index('d').v.sort_index()


wk = (fred('WALCL') - fred('WTREGEN')).dropna(); rrp = fred('RRPONTSYD')
netliq = pd.Series([wk[wk.index <= t].iloc[-1] - 1000 * v if (wk.index <= t).any() else np.nan for t, v in rrp.items()], index=rrp.index).dropna()
y2 = json.load(open(Y2))['USD']; us2y = pd.Series({x['date']: float(x['value']) for x in y2}).sort_index()
vix = yahoo(os.path.join(DDIR, 'y_VIX.json'))
DRV = {  # name: (series, lag days, transform)
    'US2Y': (us2y, 2), 'REAL': (fred('DFII10'), 2), 'BE': (fred('T10YIE'), 2), 'VIX': (vix, 1),
    'HY': (-np.log(yahoo(os.path.join(DDIR, 'y_HYG.json'))), 1), 'SPX': (np.log(yahoo(os.path.join(DDIR, 'y_GSPC.json'))), 1),
    'DXY': (np.log(yahoo(os.path.join(DDIR, 'y_DXYNYB.json'))), 1), 'NETLIQ': (netliq, 2)}
oil = yahoo(os.path.join(DDIR, 'y_CLF.json')); DRV['OIL'] = (np.log(oil[oil > 0]), 1)


def asof(s, Dts, lag):
    s = s[np.isfinite(s.values)]
    j = np.searchsorted(pd.to_datetime(s.index).values, (Dts - pd.Timedelta(days=lag)).values, side='right') - 1
    return s.values, j


def chg(s, Dts, lag, w):
    v, j = asof(s, Dts, lag)
    return np.where(j - w >= 0, v[np.clip(j, 0, None)] - v[np.clip(j - w, 0, None)], np.nan)


def cot(sym, Dts):
    j = json.load(open(os.path.join(CDIR, f'{sym}.json')))
    k = [k for k in j[0] if k.endswith('_long') or k.endswith('_long_all')][0]; ks = k.replace('long', 'short')
    s = pd.Series({x['report_date_as_yyyy_mm_dd'][:10]: (float(x.get(k, 0)) - float(x.get(ks, 0))) / float(x['open_interest_all'])
                   for x in j if float(x.get('open_interest_all') or 0) > 0}).sort_index()
    idx = pd.to_datetime(s.index) + pd.Timedelta(days=4); v = s.values
    i = np.searchsorted(idx.values, Dts.values, side='right') - 1
    lvl = np.where(i >= 0, v[np.clip(i, 0, None)], np.nan)
    c4 = np.where(i - 4 >= 0, v[np.clip(i, 0, None)] - v[np.clip(i - 4, 0, None)], np.nan)
    return lvl, c4


INPUTS = ['US2Y_d5', 'US2Y_63', 'REAL_d5', 'REAL20', 'BE_d5', 'MOM21', 'MOM63', 'MOM252', 'MOM12_1', 'COT', 'COT4',
          'VIXL', 'VIX20', 'HY_d5', 'HY20', 'SPX20', 'DXY_d5', 'DXY20', 'OIL20', 'NETLIQ20']
DEMEAN = {'COT', 'VIXL'}
frames = []
for cls, syms in CLS.items():
    for sym in syms:
        o = yahoo(os.path.join(FUT, f'{sym}.json'), 'open')
        dates = o.index.values; ov = o.values; n = len(ov)
        lr = np.full(n, np.nan); good = (ov[1:] > 0) & (ov[:-1] > 0)
        lr[1:][good] = np.log(ov[1:][good] / ov[:-1][good])            # lr[t] = move from t-1 to t
        sig = pd.Series(lr).rolling(20, min_periods=20).std().values     # sd of the 20 moves ending at t
        badmove = np.zeros(n, bool)
        for t in range(21, n):
            if not np.isfinite(lr[t]) or (np.isfinite(sig[t - 1]) and abs(lr[t]) > 8 * sig[t - 1]): badmove[t] = True
        f = pd.DataFrame({'cls': cls, 'sym': sym, 'D': dates, 'i': np.arange(n), 'sig': sig})
        Dts = pd.to_datetime(f.D)
        for h in HS:
            R = np.full(n, np.nan); E = np.array([None] * n, dtype=object)
            for t in range(n - h):
                if ov[t] > 0 and ov[t + h] > 0 and np.isfinite(sig[t]) and sig[t] > 0 and not badmove[t + 1:t + h + 1].any():
                    R[t] = np.log(ov[t + h] / ov[t]) / (sig[t] * np.sqrt(h)); E[t] = dates[t + h]
            f[f'R{h}'], f[f'E{h}'] = R, E
        safe = lambda a, b: np.log(ov[a] / ov[b]) if b >= 0 and ov[a] > 0 and ov[b] > 0 else np.nan
        f['MOM21'] = [safe(t, t - 21) for t in range(n)]; f['MOM63'] = [safe(t, t - 63) for t in range(n)]
        f['MOM252'] = [safe(t, t - 252) for t in range(n)]; f['MOM12_1'] = [safe(t - 21, t - 252) if t >= 21 else np.nan for t in range(n)]
        f['US2Y_d5'] = chg(DRV['US2Y'][0], Dts, 2, 5); f['US2Y_63'] = chg(DRV['US2Y'][0], Dts, 2, 63)
        f['REAL_d5'] = chg(DRV['REAL'][0], Dts, 2, 5); f['REAL20'] = chg(DRV['REAL'][0], Dts, 2, 20); f['BE_d5'] = chg(DRV['BE'][0], Dts, 2, 5)
        v, j = asof(vix, Dts, 1); m250 = pd.Series(v).shift(1).rolling(250, min_periods=250).mean().values
        f['VIXL'] = np.where(j >= 0, v[np.clip(j, 0, None)] - m250[np.clip(j, 0, None)], np.nan); f['VIX20'] = chg(vix, Dts, 1, 20)
        f['HY_d5'] = chg(DRV['HY'][0], Dts, 1, 5); f['HY20'] = chg(DRV['HY'][0], Dts, 1, 20); f['SPX20'] = chg(DRV['SPX'][0], Dts, 1, 20)
        f['DXY_d5'] = chg(DRV['DXY'][0], Dts, 1, 5); f['DXY20'] = chg(DRV['DXY'][0], Dts, 1, 20); f['OIL20'] = chg(DRV['OIL'][0], Dts, 1, 20)
        f['NETLIQ20'] = chg(DRV['NETLIQ'][0], Dts, 2, 20)
        f['COT'], f['COT4'] = cot(sym, Dts)
        for k in INPUTS:
            x = f[k].astype(float)
            if k in DEMEAN: x = x - x.shift(1).rolling(250, min_periods=60).mean()
            f[f'z_{k}'] = np.clip(x / x.shift(1).rolling(250, min_periods=60).std(), -3, 3)
        frames.append(f)
d = pd.concat(frames, ignore_index=True)
d = d[d.D >= '2005-01-01'].reset_index(drop=True)
print('rows', len(d), d.groupby('sym').D.agg(['min', 'max']).to_dict('index'), flush=True)


def daily(pos, R, D, h):
    act = pos != 0
    if act.sum() == 0: return np.array([]), np.array([]), np.array([])
    codes, uniq = pd.factorize(D[act])
    g = np.bincount(codes, weights=(pos * R)[act]) / np.bincount(codes)
    return uniq, g, g - COST / np.sqrt(h)


def boot(x, h):
    n, blk = len(x), max(20, h)
    if n < blk * 2: return [np.nan, np.nan], np.nan
    nb = int(np.ceil(n / blk)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); idx = (st[:, None] + np.arange(blk)[None, :]).ravel()[:n] % n
        m[b] = x[idx].mean()
    return [float(np.quantile(m, .025)), float(np.quantile(m, .975))], float((m <= 0).mean())


Dv = d.D.values
YEARS = list(range(START, 2027))


def splits(cls, h):
    """per year: (train mask, test mask, drift-adjusted R) for one class and horizon."""
    R = d[f'R{h}'].values.astype(float); E = d[f'E{h}'].values
    inc = (d.cls.values == cls) & np.isfinite(R)
    Rdm = np.full(len(d), np.nan); out = []
    for Y in YEARS:
        lo, hi = f'{max(Y - 5, 2005)}-01-01', f'{Y}-01-01'
        tr = inc & (Dv >= lo) & (Dv < hi) & np.array([isinstance(e, str) and e < hi for e in E])
        te = inc & (Dv >= hi) & (Dv < f'{Y + 1}-01-01') & np.array([isinstance(e, str) and e <= LOCK_END for e in E])
        if te.sum() == 0 or tr.sum() == 0: continue
        Rtr = R.copy(); Rte = R.copy()
        for s in np.unique(d.sym.values[tr]):
            ms = d.sym.values == s; mu = R[tr & ms].mean()
            Rtr[ms] = R[ms] - mu; Rte[ms] = R[ms] - mu
        Rdm[te] = Rte[te]
        out.append((Y, tr, te, Rtr))
    return out, Rdm


def score(pos, Rdm, h, mask, placebo=True):
    pos = np.where(mask, pos, 0.0)
    dates, g, n = daily(pos, np.nan_to_num(Rdm), Dv, h)
    if len(n) < 50: return None
    o = {'days': int(len(n)), 'calls': int((pos != 0).sum()), 'gross': float(g.mean()), 'net': float(n.mean()),
         'hit': float(((pos * np.nan_to_num(Rdm)) > 0)[pos != 0].mean())}
    if placebo:
        o['netCI'], o['p'] = boot(n, h)
        act = pos != 0; codes, _ = pd.factorize(Dv[act]); cnt = np.bincount(codes); Ra = np.nan_to_num(Rdm)[act]
        pl = np.array([(np.bincount(codes, weights=rng.choice([-1.0, 1.0], act.sum()) * Ra) / cnt).mean() for _ in range(NPLAC)])
        o['placeboP95'], o['placeboMean'] = float(np.quantile(pl, .95)) - COST / np.sqrt(h) + COST / np.sqrt(h), float(pl.mean())
        for nm, a, b_ in [('half1', '2008-01-01', '2016-12-31'), ('half2', '2017-01-01', '2026-12-31'), ('y2023_26', '2023-01-01', '2026-12-31')]:
            mm = (Dv >= a) & (Dv <= b_); _, _, nn = daily(np.where(mm, pos, 0.0), np.nan_to_num(Rdm), Dv, h)
            o[nm] = float(nn.mean()) if len(nn) else None
        x = pd.DataFrame({'D': Dv[act], 'pr': (pos * np.nan_to_num(Rdm))[act] - COST / np.sqrt(h), 'sym': d.sym.values[act]})
        o['byYear'] = {y: round(v, 3) for y, v in x.groupby(x.D.str[:4]).pr.mean().items()}
        o['bySym'] = {s: round(v, 3) for s, v in x.groupby('sym').pr.mean().items()}
    return o


def holm(items, key):
    ps = sorted([(it[key], i) for i, it in enumerate(items)]); stop = False
    for rk, (p, i) in enumerate(ps):
        thr = 0.05 / (len(ps) - rk); ok = (not stop) and p is not None and p <= thr
        if not ok: stop = True
        items[i]['holm'] = {'p': p, 'threshold': thr, 'pass': ok}


T1, T2 = [], []
for cls in CLS:
    cells = []
    for h in HS:
        sp, Rdm = splits(cls, h)
        mask = np.isfinite(Rdm)
        # Test 1
        for k_in in INPUTS:
            z = np.nan_to_num(d[f'z_{k_in}'].values.astype(float)); pos = np.zeros(len(d)); picks = {}
            for Y, tr, te, Rtr in sp:
                best = None
                for q in QS:
                    for k in KS:
                        p_ = k * np.where(np.abs(z) >= q, np.sign(z), 0.0) * tr
                        _, _, nn = daily(p_, np.nan_to_num(Rtr), Dv, h)
                        if len(nn) >= 100 and (best is None or nn.mean() > best[0]): best = (nn.mean(), q, k)
                if best is None: continue
                _, q, k = best; picks[Y] = (q, k)
                pos[te] = (k * np.where(np.abs(z) >= q, np.sign(z), 0.0))[te]
            s = score(pos, Rdm, h, mask)
            if s is None: continue
            c = {'id': f'cross-asset-swing-test-{cls}-{k_in}-h{h}', 'cls': cls, 'input': k_in, 'h': h, 'picks': picks, **s}
            c['gates'] = {'bar': s['net'] >= BAR, 'ciLow': s['netCI'][0] > 0, 'placebo': s['gross'] > s['placeboP95'],
                          'halves': (s['half1'] or -1) > 0 and (s['half2'] or -1) > 0}
            cells.append(c)
        # Test 2
        X = np.column_stack([np.nan_to_num(d[f'z_{k}'].values.astype(float)) for k in INPUTS])
        momc = [INPUTS.index(k) for k in ['MOM21', 'MOM63', 'MOM252', 'MOM12_1']]
        P = {m: np.full(len(d), np.nan) for m in ['ENS', 'EQ', 'MOM']}
        for Y, tr, te, Rtr in sp:
            ytr = (Rtr[tr] > 0).astype(float)
            P['ENS'][te] = LogisticRegression(C=0.05, fit_intercept=False, max_iter=2000).fit(X[tr], ytr).predict_proba(X[te])[:, 1]
            P['MOM'][te] = LogisticRegression(C=0.05, fit_intercept=False, max_iter=2000).fit(X[tr][:, momc], ytr).predict_proba(X[te][:, momc])[:, 1]
            sg = np.sign([np.corrcoef(X[tr][:, j], Rtr[tr])[0, 1] if X[tr][:, j].std() > 0 else 0 for j in range(X.shape[1])])
            m = LogisticRegression(C=1e6, fit_intercept=False, max_iter=2000).fit((X[tr] * sg).mean(1)[:, None], ytr)
            P['EQ'][te] = m.predict_proba((X[te] * sg).mean(1)[:, None])[:, 1]
        P['ENS_S'] = 0.5 + 0.5 * (P['ENS'] - 0.5)
        mm = mask & np.isfinite(P['ENS']); y = (np.nan_to_num(Rdm) > 0).astype(float)
        def pd_mean(v):
            codes, _ = pd.factorize(Dv[mm]); return np.bincount(codes, weights=v[mm]) / np.bincount(codes)
        r = {'id': f'cross-asset-swing-test-blend-{cls}-h{h}', 'cls': cls, 'h': h, 'models': {}}
        for mname, Pm in P.items():
            gain = pd_mean(0.25 - (Pm - y) ** 2); ci, p = boot(gain, h)
            r['models'][mname] = {'BSS': float(gain.mean() / .25), 'BSS_CI': [ci[0] / .25, ci[1] / .25], 'p': p}
        for b_ in ['EQ', 'MOM']:
            diff = pd_mean((P[b_] - y) ** 2 - (P['ENS_S'] - y) ** 2); ci, p = boot(diff, h)
            r[f'vs_{b_}'] = {'diffBSS': float(diff.mean() / .25), 'CI': [ci[0] / .25, ci[1] / .25]}
        pos = np.where(mm & (np.abs(P['ENS_S'] - 0.5) >= 0.05), np.sign(np.nan_to_num(P['ENS_S']) - 0.5), 0.0)
        r['trade'] = score(pos, Rdm, h, mm)
        bins = [0, .45, .5, .55, 1]; pe = P['ENS_S'][mm]; ye = y[mm]
        r['reliability'] = [(f'{bins[i]}-{bins[i+1]}', int(((pe >= bins[i]) & (pe < bins[i + 1])).sum()),
                             float(ye[(pe >= bins[i]) & (pe < bins[i + 1])].mean()) if ((pe >= bins[i]) & (pe < bins[i + 1])).any() else None) for i in range(4)]
        T2.append(r)
        e = r['models']['ENS_S']; t = r['trade']
        print(f"{cls} h{h} BLEND ENS-S BSS {e['BSS']*100:+.2f}% [{e['BSS_CI'][0]*100:+.2f},{e['BSS_CI'][1]*100:+.2f}] "
              f"trade {t['net'] if t else float('nan'):+.4f} {t['netCI'] if t else ''} halves {t['half1'] if t else ''}/{t['half2'] if t else ''} 23-26 {t['y2023_26'] if t else ''} "
              f"| EQ {r['models']['EQ']['BSS']*100:+.2f}% MOM {r['models']['MOM']['BSS']*100:+.2f}% | vsEQ {r['vs_EQ']['CI']} vsMOM {r['vs_MOM']['CI']}", flush=True)
    holm(cells, 'p')
    for c in cells:
        lo, hi = c['netCI']; c['mde'] = 2.8 * (hi - lo) / (2 * 1.96)
        allg = all(c['gates'].values()) and c['holm']['pass']
        c['verdict'] = 'VALIDATED' if allg else ('CONTEXT' if c['gates']['ciLow'] and c['net'] > 0 else ('UNDERPOWERED' if c['mde'] > BAR else 'NULL'))
    T1 += cells
    for c in sorted(cells, key=lambda c: c['p'])[:6]:
        print(f"  T1 {c['id']}: net {c['net']:+.4f} [{c['netCI'][0]:+.4f},{c['netCI'][1]:+.4f}] p {c['p']:.4f} halves {c['half1']:+.3f}/{c['half2']:+.3f} 23-26 {c['y2023_26']} gates {c['gates']} -> {c['verdict']}", flush=True)
holm(T2, 'p_') if False else None
ps = sorted([(r['models']['ENS_S']['p'], i) for i, r in enumerate(T2)]); stop = False
for rk, (p, i) in enumerate(ps):
    thr = 0.05 / (len(ps) - rk); ok = (not stop) and p <= thr
    if not ok: stop = True
    T2[i]['holm'] = {'p': p, 'threshold': thr, 'pass': ok}
for r in T2:
    e = r['models']['ENS_S']; t = r['trade'] or {'net': -1, 'netCI': [-1, -1], 'gross': -1, 'placeboP95': 0, 'half1': -1, 'half2': -1}
    g = {'brier': e['BSS_CI'][0] > 0 and r['holm']['pass'], 'trade': t['net'] >= BAR and t['netCI'][0] > 0 and t['gross'] > t['placeboP95'],
         'halves': (t['half1'] or -1) > 0 and (t['half2'] or -1) > 0}
    r['gates'] = g; mde = 2.8 * (t['netCI'][1] - t['netCI'][0]) / (2 * 1.96)
    r['verdict'] = 'VALIDATED' if all(g.values()) else ('UNDERPOWERED' if mde > BAR else 'NULL')
    r['improves'] = {b_: r[f'vs_{b_}']['CI'][0] > 0 for b_ in ['EQ', 'MOM']}
print('T1 verdicts', {cls: {v: sum(1 for c in T1 if c['cls'] == cls and c['verdict'] == v) for v in ['VALIDATED', 'CONTEXT', 'UNDERPOWERED', 'NULL']} for cls in CLS})
print('T2 verdicts', [(r['cls'], r['h'], r['verdict'], r['improves']) for r in T2])
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'cross-asset-swing-test', 'seed': SEED, 'prereg': 'forge/CROSS_ASSET_SWING_TEST_PREREG.md', 'classes': CLS,
           'inputs': INPUTS, 'window': [f'{START}-01-01', LOCK_END], 'test1': T1, 'test2': T2},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o))
