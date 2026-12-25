"""Scores the 12 registered cells and the descriptive tables. python run.py checks | plant | score"""
from lib import *
import json, sys, datetime, warnings; warnings.filterwarnings('ignore', category=RuntimeWarning)
from scipy.stats import norm
BAR = {('hit', 'path', 'day'): .06, ('hit', 'path', 'week'): .07, ('hit', 'path', 'month'): .10, ('hit', 'path', 'quarter'): .10, ('hit', 'drivers', 'month'): .07, ('hit', 'drivers', 'quarter'): .11,
       ('trend', 'path', 'day'): .10, ('trend', 'path', 'week'): .15, ('trend', 'path', 'month'): .21, ('trend', 'path', 'quarter'): .21, ('trend', 'drivers', 'month'): .20, ('trend', 'drivers', 'quarter'): .20}
BLIND = {'path|month|persist', 'path|quarter|persist'}               # the planted strong regime was not found here: never a null
blk = lambda h: 126 if h == 'quarter' else 63
cut = lambda p, h: CUT if p == 'path' and h in ('day', 'week') else CUT_LONG

def plant_path(r, d, h):
    b = d//365; on = b % 2 == 0; sg = np.where((b//2) % 2 == 0, 1, -1); q = pd.Series(r*r).groupby(d).transform('mean').to_numpy(); n = pd.Series(1, range(len(d))).groupby(d).transform('sum').to_numpy()
    return r + on*sg*1.0*np.sqrt(q/(n*h))                              # a drift worth one sd over the window, in every other year
def plant_drv(M, idx):
    M = M.copy(); on = (idx.values.astype('datetime64[D]').astype('int64')//365) % 2 == 0; b = np.linalg.lstsq(M[:, 1:], M[:, 0], rcond=None)[0]; f = M[:, 1:]@b; M[on, 0] = f[on] + .75*(M[on, 0] - f[on]); return M

def checks():
    f = path_rows('EURUSD', 'week'); b = bars('EURUSD'); r = np.diff(np.log(b['c60'])); d = b['d60'][1:]; ud = np.unique(d); bad = 0
    for t in np.random.default_rng(1).choice(f.index, 200, replace=False):
        i = np.searchsorted(ud, t.astype('datetime64[D]').astype('int64')); w = lambda a, z: r[(d >= ud[a]) & (d <= ud[z])]; x, y = w(i-4, i), w(i+1, i+5); s = lambda v: 2*norm.cdf(abs(v.sum())/np.sqrt((v*v).sum())) - 1
        bad += abs(s(x) - f.u[pd.Timestamp(t)]) > 1e-9 or abs(s(y) - f.un[pd.Timestamp(t)]) > 1e-9 or abs(y.sum() - f.nxt[pd.Timestamp(t)]) > 1e-12
    D = drivers('GOLD'); M = D.to_numpy()/D.to_numpy().std(0); q = r2(M, 63); bad2 = 0
    for i in np.random.default_rng(2).choice(np.arange(100, len(M)), 200, replace=False):
        A = np.c_[np.ones(63), M[i-62:i+1, 1:]]; y = M[i-62:i+1, 0]; e = y - A@np.linalg.lstsq(A, y, rcond=None)[0]; bad2 += abs(1 - (e@e)/((y - y.mean())@(y - y.mean())) - q[i]) > 1e-6
    # a changed future must not change any earlier state or cut
    M2 = M.copy(); M2[4000:] = np.random.default_rng(3).normal(size=M2[4000:].shape); bad3 = int((np.abs(r2(M2, 63)[63:4000] - q[63:4000]) > 1e-9).sum())
    x, y = drv_rows('GOLD', 'month'), None; global _D
    print('slow twin path', bad, 'r2', bad2, 'changed future', bad3, 'state counts', x.st.value_counts().to_dict())

def plant():
    for p, h in CELLS:
        z = []
        for k in range(10):
            o = gap(rows(p, h, MAIN, 100 + k, plant_path if p == 'path' else plant_drv), 'hit', np.random.default_rng(k), blk(h)); z.append((o['est'], o['est']/o['se']))
        z = np.array(z); print('planted', p, h, 'mean gap', z[:, 0].mean().round(3), 'found at z>2.86:', (z[:, 1] > 2.86).mean(), flush=True)

def spread(s):
    f = {'GOLD': 'gold', 'NQ': 'nq', 'SPX500': 'spx', 'DE30': 'dax', 'WTI': 'wti', 'US10Y': None}.get(s, s.lower())
    if f is None: return np.nan
    d = pd.read_parquet(BA/f'{f}_m1.parquet', columns=['bid_c', 'ask_c']); return float(((d.ask_c - d.bid_c)/d.ask_c).median())
FI = {'GOLD': 'XAU_USD', 'NQ': 'NAS100_USD', 'SPX500': 'SPX500_USD', 'DE30': 'DE30_EUR', 'UK100': 'UK100_GBP', 'WTI': 'WTICO_USD'}
def costs(f, h, sp, fin):
    out = []
    for s, g in f.groupby('sym'):
        if s == 'US10Y': continue
        g = g[g.index >= '2004-01-05']
        x = fin[fin.instrument == FI.get(s, s[:3] + '_' + s[3:])].set_index('date'); x.index = pd.to_datetime(x.index); c = x[['long_pct', 'short_pct']].fillna(0).cumsum()/36500; i = g.index; e = i + (pd.offsets.BDay(H[h])); a, b = c.reindex(i, method='ffill').to_numpy(), c.reindex(e, method='ffill').to_numpy(); hold = b - a; up = g['last'].to_numpy() > 0
        o = g[['st']].copy(); o['gross'] = g.trend; y = g.nxt.to_numpy(); q = g.sd.to_numpy(); d = np.where(up, 1, -1); o['trend'] = (d*y + np.where(up, hold[:, 0], hold[:, 1]) - sp[s])/q; o['fade'] = (-d*y + np.where(up, hold[:, 1], hold[:, 0]) - sp[s])/q; o['cost'] = sp[s]/np.abs(y).mean(); o['sym'] = s; out.append(o)
    return pd.concat(out)

def live():
    """The current state of each market: its last completed 63 sessions, whether or not a next window exists."""
    import lib as L; L.LIVE = True; k = {-1: 'noisy', 0: 'mixed', 1: 'clean'}; R = []
    for p, h in CELLS:
        for s in MAIN + HELD: q = (path_rows if p == 'path' else drv_rows)(s, h).iloc[-1]; R.append(dict(part=p, hor=h, sym=s, state=k[int(q.st)], reading=float(q.ubar if p == 'path' else q.u), asof=str(q.name.date())))
    L.LIVE = False; pd.DataFrame(R).to_csv(OUT/'now.csv', index=False)

def score():
    rng = np.random.default_rng(SEED); scr = json.load(open(OUT/'scrambled.json')); C, T, A = [], [], []; sp = {s: spread(s) for s in MAIN}; fin = pd.read_parquet(ROOT/'data/costs/financing_daily.parquet')
    for p, h in CELLS:
        f = rows(p, h, MAIN); g = rows(p, h, HELD); c = cut(p, h)
        for col in ('hit', 'trend'):
            o = gap(f, col, rng, blk(h)); z = np.array(scr[f'{p}|{h}|{col}']); sd = max(o['se'], z.std()); o.update(name=f'{p}|{h}|{"persist" if col == "hit" else "rule"}', bar=BAR[col, p, h], sd=sd, mde=3.7*sd, p=float(2*norm.sf(abs(o['est'])/sd)), beats=float((abs(o['est']) > abs(z)).mean()), scrambled=float(z.mean()))
            o['h1'], o['h2'] = gap(f[f.index < c], col)['est'], gap(f[f.index >= c], col)['est']; x = gap(g, col, rng, blk(h)); o['held'], o['held_lo'], o['held_hi'] = x['est'], x['lo'], x['hi']; x = gap(f, col, rng, blk(h), True); o['within'], o['within_lo'], o['within_hi'] = x['est'], x['lo'], x['hi']; C.append(o)
        for s, q in list(f.groupby('sym')) + list(g.groupby('sym')):
            k = {-1: 'noisy', 0: 'mixed', 1: 'clean'}; A.append(dict(part=p, hor=h, sym=s, n=len(q), held=s in HELD, **{f'share_{v}': (q.st == a).mean() for a, v in k.items()}, persist=gap(q, 'hit')['est'], rule=gap(q, 'trend')['est']))
        n = costs(f, h, sp, fin)
        for st, v in ((-1, 'noisy'), (0, 'mixed'), (1, 'clean')):
            q = f[f.st == st]; r = dict(part=p, hor=h, state=v, n=len(q), next_clean=q.hit.mean(), next_noisy=q.lo.mean(), trend_gross=q.trend.mean(), trend_gross_costed_rows=n[n.st == st].gross.mean())
            for w in ('trend', 'fade'):
                x = n[n.st == st][w].groupby(level=0).agg(['sum', 'count']); G = x.to_numpy(); L = blk(h); m = len(G); Z = np.concatenate([np.zeros((1, 2)), np.concatenate([G, G[:L]]).cumsum(0)]); i = rng.integers(0, m, (B, m//L + 1)); W = (Z[i+L] - Z[i]).sum(1); e = W[:, 0]/W[:, 1]; r[w + '_net'], r[w + '_lo'], r[w + '_hi'] = G[:, 0].sum()/G[:, 1].sum(), np.quantile(e, .025), np.quantile(e, .975)
            r['cost_share'] = n.groupby('sym').cost.first().median(); T.append(r)
    live()
    P = np.array([c['p'] for c in C]); o = np.argsort(P); hp = np.empty(len(P)); hp[o] = np.minimum(1, np.maximum.accumulate(P[o]*(len(P) - np.arange(len(P)))))
    for c, q in zip(C, hp):
        s = np.sign(c['est']); c['holm'] = float(q); c['gates'] = dict(holm=bool(q < .05), bar=bool(abs(c['est']) >= c['bar']), scrambled=c['beats'] >= .95, halves=bool(np.sign(c['h1']) == s == np.sign(c['h2'])), held=bool(np.sign(c['held']) == s))
        inside = -c['bar'] < c['lo'] and c['hi'] < c['bar']; c['verdict'] = 'validated' if all(c['gates'].values()) else 'null' if inside and c['mde'] <= c['bar'] and c['name'] not in BLIND else 'underpowered'
        print(f"{c['name']:24s} n {c['n']:6d} clean {c['clean']:+.4f} noisy {c['noisy']:+.4f} gap {c['est']:+.4f} [{c['lo']:+.4f},{c['hi']:+.4f}] MDE {c['mde']:.3f} bar {c['bar']} holm {q:.3f} beats {c['beats']:.2f} halves {c['h1']:+.3f}/{c['h2']:+.3f} held {c['held']:+.4f} [{c['held_lo']:+.3f},{c['held_hi']:+.3f}] within {c['within']:+.4f} [{c['within_lo']:+.3f},{c['within_hi']:+.3f}] -> {c['verdict']}")
    pd.DataFrame(T).to_csv(OUT/'states.csv', index=False); pd.DataFrame(A).to_csv(OUT/'assets.csv', index=False); print(pd.DataFrame(T).round(3).to_string())
    json.dump(dict(id='snr-state', ranAt=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), seed=SEED, B=B, prereg='forge/SNR_STATE_PREREG.md', branch='main', cells=C), open(OUT/'results.json', 'w'), indent=1, default=float)
if __name__ == '__main__': dict(checks=checks, plant=plant, score=score)[sys.argv[1]]()
