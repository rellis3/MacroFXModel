"""bull-steepener-fx: the pre-registered test (forge/BULL_STEEPENER_FX_PREREG.md). Seed 20261207.

Inputs: data/fx-short-term-fair-value/*.json from scripts/fx-short-term-fair-value/fetch.mjs (keyless, latest vintage).
Outputs: analysis/output/bull-steepener-fx/results.json (RESULTS.md is written by hand from it).
"""
import json, os
import numpy as np, pandas as pd

SEED = 20261207
rng = np.random.default_rng(SEED)
P = 'data/fx-short-term-fair-value/'
OUT = 'analysis/output/bull-steepener-fx/'
os.makedirs(OUT, exist_ok=True)
END = '2026-08-21'
K = H = 5
B = 5000


def S(n):
    d = json.load(open(P + n + '.json'))
    return pd.Series({pd.Timestamp(x['date']): x['value'] for x in d}).sort_index()


def fx_outcome(code, sgn):
    """Domestic-currency strength from the noon fix on the next FX row to H rows later, in trailing sigma*sqrt(H)."""
    l = np.log(S(code)) * sgn
    sd = l.diff().rolling(60, min_periods=40).std().shift(1)  # ends at the fix before the entry row (prereg: the fix on t)
    fwd = l.shift(-H) - l                                     # from row i to row i+H
    return pd.DataFrame({'fwd': fwd, 'sd': sd}).assign(z=lambda d: d.fwd / (d.sd * np.sqrt(H)))['z']


# per market: yields, outcome builder (indexed by FX entry row), window
MARKETS = {
    'US': ('US2', 'US10', [('DEXJPUS', 1), ('DEXUSUK', -1), ('DEXCAUS', 1)], '1976-06-01', '1989-12-29'),
    'DE': ('DE2', 'DE10', [('DEXUSEU', 1)], '1999-01-04', END),
    'GB': ('GB2', 'GB10', [('DEXUSUK', 1)], '1998-01-01', END),
    'JP': ('JP2', 'JP10', [('DEXJPUS', -1)], '1987-07-01', END),
    'CA': ('CA2', 'CA10', [('DEXCAUS', -1)], '2001-01-01', END),
    'AU': ('AU2', 'AU10', [('DEXUSAL', 1)], '2013-09-01', END),
}

rows = []   # one row per yield date with an outcome: market, date, regime, outcome, d2z
for m, (a, b, fxs, lo, hi) in MARKETS.items():
    y = pd.concat({'a': S(a), 'b': S(b)}, axis=1, sort=True).dropna()
    d2 = y.a.diff(K); d10 = y.b.diff(K)
    L = (d2 + d10) / 2; Sl = d10 - d2; r = np.hypot(L, Sl)
    thr = r.rolling(252, min_periods=200).quantile(0.8).shift(1)
    big = r > thr
    reg = pd.Series('none', index=y.index)
    reg[big & (L < 0) & (Sl > 0)] = 'bull_steepener'
    reg[big & (L > 0) & (Sl < 0)] = 'bear_flattener'
    reg[big & (L > 0) & (Sl > 0)] = 'bear_steepener'
    reg[big & (L < 0) & (Sl < 0)] = 'bull_flattener'
    # outcome: entry = first FX row strictly after yield date t
    oz = pd.concat([fx_outcome(c, g) for c, g in fxs], axis=1, sort=True).mean(axis=1, skipna=False).dropna()
    fx_dates = oz.index.values
    pos = np.searchsorted(fx_dates, y.index.values, side='right')
    ok = pos < len(fx_dates)
    out = pd.Series(np.nan, index=y.index)
    out[ok] = oz.values[pos[ok]]
    d2z = d2 / d2.rolling(252, min_periods=200).std().shift(1)
    df = pd.DataFrame({'reg': reg, 'z': out, 'd2z': d2z}).loc[lo:hi].dropna(subset=['z'])
    df = df[thr.reindex(df.index).notna()]
    # de-cluster each setup type within market: drop a setup within K rows after the previous kept one
    df['setup'] = False
    for g in ('bull_steepener', 'bear_flattener'):
        idx = np.where(df.reg.values == g)[0]; last = -99
        for i in idx:
            if i - last >= K:
                df.iloc[i, df.columns.get_loc('setup')] = True; last = i
    df['market'] = m
    rows.append(df)

D = pd.concat(rows).reset_index(names='date')
D['ctrl_mean'] = D.groupby('market').apply(lambda g: g.loc[g.reg == 'none', 'z'].mean(), include_groups=False).reindex(D.market).values
D['eff'] = D.z - D.ctrl_mean

# 2y-only control (descriptive c): per-market OLS of z on d2z over non-setup days
D['eff2'] = np.nan
for m, g in D.groupby('market'):
    c = g[(g.reg == 'none')].dropna(subset=['d2z'])
    beta = np.polyfit(c.d2z, c.z, 1)
    D.loc[g.index, 'eff2'] = g.z - np.polyval(beta, g.d2z.fillna(0))


def cell(mask, col='eff'):
    return D.loc[mask, ['date', col]].dropna()


# stationary block bootstrap on dates (all markets together)
all_dates = np.array(sorted(D.date.unique()))
nd = len(all_dates)
date_pos = {d: i for i, d in enumerate(all_dates)}


def boot(sub, col):
    """Mean of sub[col] under a stationary block bootstrap of dates (mean block 20)."""
    p = np.array([date_pos[d] for d in sub.date])
    v = sub[col].values
    by = {}
    for i, x in zip(p, v): by.setdefault(i, []).append(x)
    sums = np.zeros(nd); cnts = np.zeros(nd)
    for i, xs in by.items(): sums[i] = sum(xs); cnts[i] = len(xs)
    res = np.empty(B)
    for bb in range(B):
        idx = np.empty(nd, dtype=int); i = 0
        while i < nd:
            s = rng.integers(0, nd); ln = rng.geometric(1 / 20)
            seg = (s + np.arange(ln)) % nd
            idx[i:i + ln] = seg[:nd - i]; i += ln
        c = cnts[idx].sum()
        res[bb] = sums[idx].sum() / c if c else np.nan
    return [float(np.nanpercentile(res, 2.5)), float(np.nanpercentile(res, 97.5))], float(np.nanstd(res))


out = {'seed': SEED, 'B': B, 'prereg': 'forge/BULL_STEEPENER_FX_PREREG.md', 'commit_prereg': '35e85a1b'}
bs = D.setup & (D.reg == 'bull_steepener')
sub = cell(bs)
ci, se = boot(sub, 'eff')
med = sub.date.sort_values().iloc[len(sub) // 2]
h1 = sub[sub.date < med].eff.mean(); h2 = sub[sub.date >= med].eff.mean()
per = {}
for m in MARKETS:
    s = D[bs & (D.market == m)]
    per[m] = {'n': int(len(s)), 'mean_eff': round(float(s.eff.mean()), 4), 'raw_mean': round(float(s.z.mean()), 4),
              'ctrl_mean': round(float(D[(D.market == m) & (D.reg == 'none')].z.mean()), 4),
              'eff_after_2y': round(float(s.eff2.mean()), 4),
              'se_naive': round(float(s.eff.std() / np.sqrt(max(len(s), 1))), 4)}
neg = sum(v['mean_eff'] < 0 for v in per.values())
pooled = float(sub.eff.mean())
gate = (ci[1] < 0) and (pooled <= -0.05) and (h1 < 0) and (h2 < 0) and (neg >= 4)
out['primary'] = {'n': int(len(sub)), 'pooled_eff': round(pooled, 4), 'ci95': [round(x, 4) for x in ci],
                  't_boot': round(pooled / se, 2), 'half1': round(float(h1), 4), 'half2': round(float(h2), 4),
                  'split_date': str(med.date()), 'markets_negative': int(neg), 'gate_pass': bool(gate), 'per_market': per}
# descriptive: 2y-controlled pooled, mirror
s2 = cell(bs, 'eff2'); ci2, se2 = boot(s2, 'eff2')
out['controlled_2y'] = {'n': int(len(s2)), 'pooled': round(float(s2.eff2.mean()), 4), 'ci95': [round(x, 4) for x in ci2]}
mf = D.setup & (D.reg == 'bear_flattener'); sm = cell(mf); cim, sem = boot(sm, 'eff')
out['mirror_bear_flattener'] = {'n': int(len(sm)), 'pooled_eff': round(float(sm.eff.mean()), 4),
                                'ci95': [round(x, 4) for x in cim],
                                'per_market': {m: round(float(D[mf & (D.market == m)].eff.mean()), 4) for m in MARKETS}}
# BH q=0.10 over the six per-market cells (normal approx from naive SE)
from scipy.stats import norm
pv = {m: float(2 * norm.sf(abs(v['mean_eff'] / v['se_naive']))) if v['se_naive'] > 0 else 1.0 for m, v in per.items()}
order = sorted(pv, key=pv.get); kmax = max([k for k, m in enumerate(order, 1) if pv[m] <= 0.10 * k / len(order)], default=0)
bh = {m: (order.index(m) + 1) <= kmax for m in order}
out['per_market_bh_q10'] = {m: {'p': round(pv[m], 4), 'survives': bool(bh[m])} for m in MARKETS}
json.dump(out, open(OUT + 'results.json', 'w'), indent=1)
print(json.dumps(out, indent=1))
