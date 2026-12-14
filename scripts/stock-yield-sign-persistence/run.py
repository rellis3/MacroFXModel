"""stock-yield-sign-persistence (prereg forge/STOCK_YIELD_SIGN_PERSISTENCE_PREREG.md).

H1: does the sign of a 20-day stock/2y-yield correlation block carry into the next non-overlapping block?
H2: on CPI / Fed days, does sign(20d corr before) * sign(day's 2y move) call the index's day direction?

python scripts/stock-yield-sign-persistence/run.py --cache <dir with FRED csvs, downloaded if missing>
"""
import argparse, json, os, sys, urllib.request
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

SEED, B, W, BLOCK = 20261214, 2000, 20, 6
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(REPO, 'analysis', 'output', 'stock-yield-sign-persistence')
CAL = os.path.join(os.environ.get('MS_DATA_REPO', REPO), 'data', 'calendar', 'ff_calendar_2007_2025.csv')


def fred(cache, sid):
    p = os.path.join(cache, sid + '.csv')
    if not os.path.exists(p):
        urllib.request.urlretrieve(f'https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}', p)
    d = pd.read_csv(p); d.columns = ['d', 'v']
    d['d'] = pd.to_datetime(d['d']); d['v'] = pd.to_numeric(d['v'], errors='coerce')
    return d.dropna().set_index('d')['v']


def joined(px, y2, start=None):
    df = pd.concat([px.rename('p'), y2.rename('y')], axis=1, join='inner').dropna()
    if start: df = df[df.index >= start]
    df['r'] = np.log(df.p).diff(); df['dy'] = df.y.diff()
    return df.dropna()


def h1(df, rng):
    n = len(df) // W
    c = np.array([np.corrcoef(df.r.values[k*W:(k+1)*W], df.dy.values[k*W:(k+1)*W])[0, 1] for k in range(n)])
    s = np.sign(c)
    a, b = s[:-1], s[1:]
    def stats(a, b, ca, cb):
        p = np.mean(np.concatenate([a, b]) > 0)
        same = np.mean(a == b); base = p*p + (1-p)*(1-p)
        return same, base, same - base, np.corrcoef(ca, cb)[0, 1]
    same, base, ex, ac = stats(a, b, c[:-1], c[1:])
    m = len(a); nb = int(np.ceil(m / BLOCK)); boots = []
    for _ in range(B):
        idx = np.concatenate([np.arange(st, st + BLOCK) for st in rng.integers(0, m - BLOCK + 1, nb)])[:m]
        boots.append(stats(a[idx], b[idx], c[:-1][idx], c[1:][idx])[2])
    null = []
    for _ in range(B):
        sh = rng.permutation(n); cs = c[sh]; ss = s[sh]
        null.append(stats(ss[:-1], ss[1:], cs[:-1], cs[1:])[2])
    hi = c[:-1] >= 0.5
    return {'blocks': int(n), 'pairs': int(m), 'share_pos': float(np.mean(s > 0)), 'p_same': float(same), 'base': float(base),
            'excess': float(ex), 'excess_ci95': [float(np.percentile(boots, 2.5)), float(np.percentile(boots, 97.5))],
            'null_p95': float(np.percentile(null, 95)), 'null_mean': float(np.mean(null)),
            'real_above_null_p95': bool(ex > np.percentile(null, 95)), 'block_corr_autocorr': float(ac),
            'n_ge_05': int(hi.sum()), 'p_next_pos_given_ge_05': float(np.mean(c[1:][hi] > 0)) if hi.any() else None,
            'first': str(df.index[0].date()), 'last': str(df.index[-1].date())}


def events():
    cal = pd.read_csv(CAL, usecols=['DateTime', 'Currency', 'Event'])
    cal = cal[(cal.Currency == 'USD') & cal.Event.isin(['CPI m/m', 'Federal Funds Rate'])]
    cal['d'] = pd.to_datetime(cal.DateTime.str[:10])
    return cal.drop_duplicates(['d', 'Event'])[['d', 'Event']]


def h2(df, ev, rng):
    rc20 = df.r.rolling(W).corr(df.dy).shift(1)    # days e-20..e-1, known before the event
    rc252 = df.r.rolling(252).corr(df.dy).shift(1)
    rows = []
    for d, e in ev.drop_duplicates('d').values:
        d = pd.Timestamp(d)
        if d not in df.index: continue
        r, dy, s20, s252 = df.r[d], df.dy[d], rc20[d], rc252[d]
        if dy == 0 or r == 0 or np.isnan(s20) or np.isnan(s252): continue
        rows.append((d, e, np.sign(r) == np.sign(s20) * np.sign(dy), np.sign(r) == np.sign(s252) * np.sign(dy)))
    t = pd.DataFrame(rows, columns=['d', 'ev', 'hit20', 'hit252'])
    h, h2_ = t.hit20.values.astype(float), t.hit252.values.astype(float)
    bh, bd = [], []
    for _ in range(B):
        i = rng.integers(0, len(t), len(t)); bh.append(h[i].mean()); bd.append(h[i].mean() - h2_[i].mean())
    split = {k: {'n': int(len(g)), 'hit20': float(g.hit20.mean()), 'hit252': float(g.hit252.mean())} for k, g in t.groupby('ev')}
    return {'n': int(len(t)), 'hit20': float(h.mean()), 'hit20_ci95': [float(np.percentile(bh, 2.5)), float(np.percentile(bh, 97.5))],
            'hit252': float(h2_.mean()), 'diff': float(h.mean() - h2_.mean()),
            'diff_ci95': [float(np.percentile(bd, 2.5)), float(np.percentile(bd, 97.5))], 'by_event': split,
            'first': str(t.d.min().date()), 'last': str(t.d.max().date())}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--cache', required=True); a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    rng = np.random.default_rng(SEED)
    y2 = fred(a.cache, 'DGS2')
    nq = joined(fred(a.cache, 'NASDAQCOM'), y2, '2000-01-01'); sp = joined(fred(a.cache, 'SP500'), y2)
    ev = events()
    res = {'seed': SEED, 'B': B, 'window': W, 'block_len_pairs': BLOCK,
           'H1': {'NASDAQ': h1(nq, rng), 'SPX': h1(sp, rng)},
           'H2': {'NASDAQ': h2(nq, ev, rng), 'SPX': h2(sp, ev, rng)}}
    n1 = res['H1']['NASDAQ']; s1 = res['H1']['SPX']; e2 = res['H2']['NASDAQ']
    gate1 = n1['excess'] >= 0.10 and n1['excess_ci95'][0] > 0 and n1['real_above_null_p95']
    mirror1 = np.sign(s1['excess']) == np.sign(n1['excess']) and s1['excess_ci95'][0] > -0.05
    res['verdict_H1'] = 'VALIDATED' if gate1 and mirror1 else ('UNDERPOWERED' if n1['pairs'] < 150 else 'NULL')
    gate2 = e2['hit20_ci95'][0] > 0.5 and e2['diff_ci95'][0] > 0
    res['verdict_H2'] = 'VALIDATED' if gate2 else ('UNDERPOWERED' if e2['n'] < 150 else 'NULL')
    res['gates'] = {'H1_gate': bool(gate1), 'H1_mirror': bool(mirror1), 'H2_gate': bool(gate2)}
    json.dump(res, open(os.path.join(OUT, 'results.json'), 'w'), indent=2)
    print(json.dumps(res, indent=2))


if __name__ == '__main__':
    main()
