"""commodity-rules-heldout (forge/COMMODITY_RULES_HELDOUT_PREREG.md). Seed 20261206.

python -I scripts/swing-monitor-test3/heldout.py <dataDir>
Outcome, drift removal, screen, cost, per-day portfolio, bootstrap and placebo as scripts/cross-asset-swing-test/run.py.
"""
import json, os, sys
import numpy as np, pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import yahoo, drivers, chg, zscore, price_frame
try:
    import psutil; psutil.Process().nice(10)
except Exception:
    pass

DD = sys.argv[1]
OUT = 'analysis/output/commodity-rules-heldout'
SEED, H, COST, B, NPLAC, BAR, QS = 20261206, 20, 0.03, 2000, 500, 0.05, [0.0, 1.0, 1.5]
rng = np.random.default_rng(SEED)
DRV = drivers(DD)
RULES = {  # rule: (input fn, side k, fit syms, held-out syms)
    'dollar-metals': (lambda Dts: chg(DRV['DXY'][0], Dts, 1, 20), -1, ['GC', 'SI'], ['PL']),
    'breakevens-energy': (lambda Dts: chg(DRV['BE'][0], Dts, 2, 5), 1, ['CL', 'HG'], ['BZ', 'NG']),
    'rates3m-energy': (lambda Dts: chg(DRV['US2Y'][0], Dts, 2, 63), -1, ['CL', 'HG'], ['BZ', 'NG']),
}


def frame(sym, fn):
    o = yahoo(os.path.join(DD, 'fut', f'{sym}.json'), 'open'); o = o[o.index >= '2004-01-01']
    dates = o.index.values; ov = o.values.astype(float); n = len(ov)
    lr, sig, bad = price_frame(dates, ov)
    R = np.full(n, np.nan); E = np.array([None] * n, dtype=object)
    for t in range(n - H):
        if ov[t] > 0 and ov[t + H] > 0 and np.isfinite(sig[t]) and sig[t] > 0 and not bad[t + 1:t + H + 1].any() and (ov[t:t + H + 1] > 0).all():
            R[t] = np.log(ov[t + H] / ov[t]) / (sig[t] * np.sqrt(H)); E[t] = dates[t + H]
    with np.errstate(all='ignore'):
        z = zscore(fn(pd.to_datetime(pd.Series(dates))))
    f = pd.DataFrame({'sym': sym, 'D': dates, 'R': R, 'E': E, 'z': z})
    # drift removed: minus the instrument's mean R over the 5 years before the entry year (outcomes ended before 1 Jan)
    mu = {}
    for Y in range(2005, 2027):
        lo, hi = f'{Y - 5}-01-01', f'{Y}-01-01'
        m = (f.D >= lo) & (f.D < hi) & f.E.apply(lambda e: isinstance(e, str) and e < hi) & f.R.notna()
        mu[Y] = f.R[m].mean() if m.sum() >= 250 else np.nan
    f['Rdm'] = f.R - f.D.str[:4].astype(int).map(mu)
    return f


def daily(pos, R, D):
    act = pos != 0
    if act.sum() == 0: return np.array([]), np.array([])
    codes, uniq = pd.factorize(D[act])
    g = np.bincount(codes, weights=(pos * R)[act]) / np.bincount(codes)
    return g, g - COST / np.sqrt(H)


def boot(x):
    n, blk = len(x), 20
    if n < 2 * blk: return [np.nan, np.nan], np.nan
    nb = int(np.ceil(n / blk)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); idx = (st[:, None] + np.arange(blk)[None, :]).ravel()[:n] % n
        m[b] = x[idx].mean()
    return [float(np.quantile(m, .025)), float(np.quantile(m, .975))], float((m <= 0).mean())


def score(f, k, q, lo, hi, full=False):
    m = f.Rdm.notna() & f.z.notna() & (f.D >= lo) & f.E.apply(lambda e: isinstance(e, str) and e <= hi)
    x = f[m]; pos = np.where(np.abs(x.z.values) >= q, k * np.sign(x.z.values), 0.0)
    R, D = x.Rdm.values, x.D.values
    g, n = daily(pos, R, D)
    if len(n) < 50: return None
    o = {'days': int(len(n)), 'calls': int((pos != 0).sum()), 'gross': float(g.mean()), 'net': float(n.mean()), 'hit': float(((pos * R) > 0)[pos != 0].mean())}
    if full:
        o['netCI'], o['p'] = boot(n); o['mde'] = 2.8 * (o['netCI'][1] - o['netCI'][0]) / (2 * 1.96)
        act = pos != 0; codes, _ = pd.factorize(D[act]); cnt = np.bincount(codes); Ra = R[act]
        pl = np.array([(np.bincount(codes, weights=rng.choice([-1.0, 1.0], act.sum()) * Ra) / cnt).mean() for _ in range(NPLAC)])
        o['placeboP95'] = float(np.quantile(pl, .95))
        o['halves'] = [score(f, k, q, a, b_)['net'] if score(f, k, q, a, b_) else None for a, b_ in [('2005-01-01', '2011-12-31'), ('2012-01-01', '2019-12-31')]]
        xx = x[pos != 0].assign(pr=(pos * R)[pos != 0] - COST / np.sqrt(H))
        o['byYear'] = {y: round(v, 3) for y, v in xx.groupby(xx.D.str[:4]).pr.mean().items()}
        o['bySym'] = {s: round(v, 3) for s, v in xx.groupby('sym').pr.mean().items()}
    return o


cells = []
for rule, (fn, k, fit_syms, ho_syms) in RULES.items():
    fit = pd.concat([frame(s, fn) for s in fit_syms], ignore_index=True)
    ho = pd.concat([frame(s, fn) for s in ho_syms], ignore_index=True)
    fq = {q: score(fit, k, q, '2020-01-01', '2026-08-22') for q in QS}
    ok = {q: v for q, v in fq.items() if v and v['days'] >= 100}
    q = max(ok, key=lambda q: ok[q]['net'])
    c = {'id': f'commodity-rules-heldout-{rule}', 'rule': rule, 'side': k, 'q': q, 'fit2020_26': {str(a): b for a, b in fq.items()},
         'confirm': score(ho, k, q, '2005-01-01', '2019-12-31', full=True),
         'heldout2020_26': score(ho, k, q, '2020-01-01', '2026-08-22', full=True),
         'perMarket2005_19': {s: score(ho[ho.sym == s], k, q, '2005-01-01', '2019-12-31') for s in ho_syms},
         'fitMarkets2005_19': score(fit, k, q, '2005-01-01', '2019-12-31'),
         'coverage': {s: [ho[ho.sym == s].D.min(), ho[ho.sym == s].D.max()] for s in ho_syms}}
    cells.append(c); cf = c['confirm']
    print(f"{rule:18s} q {q} fit net {ok[q]['net']:+.3f} | confirm net {cf['net']:+.3f} [{cf['netCI'][0]:+.3f},{cf['netCI'][1]:+.3f}] p {cf['p']:.3f} "
          f"gross {cf['gross']:+.3f} plc95 {cf['placeboP95']:+.3f} halves {cf['halves']} | 2020-26 {c['heldout2020_26']['net']:+.3f} | per mkt "
          f"{ {s: round(v['net'], 3) for s, v in c['perMarket2005_19'].items() if v} }", flush=True)
ps = sorted([(c['confirm']['p'], i) for i, c in enumerate(cells)]); stop = False
for rk, (p, i) in enumerate(ps):
    thr = 0.05 / (len(ps) - rk); okk = (not stop) and p <= thr
    if not okk: stop = True
    cells[i]['holm'] = {'p': p, 'threshold': thr, 'pass': okk}
for c in cells:
    cf = c['confirm']; hv = cf['halves']; both = all(v is not None and v > 0 for v in hv)
    if cf['net'] >= BAR and cf['netCI'][0] > 0 and cf['gross'] > cf['placeboP95'] and both and c['holm']['pass']: v = 'VALIDATED'
    elif cf['netCI'][0] > 0 and both: v = 'CONTEXT'
    elif cf['mde'] > BAR: v = 'UNDERPOWERED'
    else: v = 'NULL'
    c['verdict'] = v
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'commodity-rules-heldout', 'seed': SEED, 'prereg': 'forge/COMMODITY_RULES_HELDOUT_PREREG.md', 'h': H, 'cost': COST, 'B': B,
           'placebo': NPLAC, 'bar': BAR, 'cells': cells}, open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
print({c['rule']: c['verdict'] for c in cells})
