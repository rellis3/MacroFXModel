#!/usr/bin/env python
"""g10-carry-book-pre2005 (forge/G10_CARRY_BOOK_PRE2005_PREREG.md): the frozen A0 carry rule on 1985-2004 FRED data.
usage: python -I scripts/g10-carry-book/pre2005.py <repoRoot> <extraDataDir> <fredDir> [--checks-only]
The rule's functions are imported from run.py unchanged; only the data loader and the availability mask are new."""
import sys, json, importlib.util
from pathlib import Path
import numpy as np
import pandas as pd

REPO, EXTRA, FRED = sys.argv[1], sys.argv[2], Path(sys.argv[3])
CHECKS_ONLY = '--checks-only' in sys.argv
HERE = Path(__file__).resolve().parent
sys.argv = [str(HERE / 'run.py'), REPO, EXTRA]
spec = importlib.util.spec_from_file_location('g10run', HERE / 'run.py'); g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
OUT = HERE.parents[1] / 'analysis/output/g10-carry-book/pre2005'
CCY, SEED = g.CCY, g.SEED
CUT = pd.Timestamp('2005-02-01')
FX = {'EUR': 'DEXUSEU', 'GBP': 'DEXUSUK', 'JPY': 'DEXJPUS', 'CHF': 'DEXSZUS', 'AUD': 'DEXUSAL', 'NZD': 'DEXUSNZ', 'CAD': 'DEXCAUS', 'NOK': 'DEXNOUS', 'SEK': 'DEXSDUS'}


def fred(sid):
    f = pd.read_csv(FRED / f'fred_{sid}.csv'); f.columns = ['date', 'value']
    f['value'] = pd.to_numeric(f['value'], errors='coerce'); f = f.dropna(); f['date'] = pd.to_datetime(f['date']); return f


def monthly_known(f, idx, until=None, since=None):
    """OECD monthly, no vintages: a reference month is known 45 days after it ends; value at t = the latest known month."""
    if until is not None: f = f[f.date <= until]
    if since is not None: f = f[f.date >= since]
    k = pd.Series(f['value'].to_numpy(), index=f['date'] + pd.offsets.MonthEnd(0) + pd.Timedelta(days=45)).sort_index()
    k = k[~k.index.duplicated(keep='last')]
    return k.reindex(k.index.union(idx)).ffill().reindex(idx)


def load():
    raw = {c: fred(s).set_index('date')['value'] for c, s in FX.items()}
    idx = pd.DatetimeIndex(sorted(set().union(*[set(s.index) for s in raw.values()])))
    idx = idx[(idx >= pd.Timestamp('1983-01-01')) & (idx <= CUT) & (idx.dayofweek < 5)]
    obs = pd.DataFrame({c: raw[c].reindex(idx).ffill(limit=5) for c in FX})          # observed prices (NaN where absent)
    R = {c: monthly_known(fred(f'IR3TIB01{k}M156N'), idx) for c, k in
         [('USD', 'US'), ('GBP', 'GB'), ('AUD', 'AU'), ('NZD', 'NZ'), ('CAD', 'CA'), ('NOK', 'NO'), ('SEK', 'SE')]}
    R['EUR'] = monthly_known(fred('IR3TIB01EZM156N'), idx)
    R['JPY'] = monthly_known(fred('IR3TCD01JPM156N'), idx, until=pd.Timestamp('2002-03-01')).where(
        idx < pd.Timestamp('2002-04-01') + pd.offsets.MonthEnd(0) + pd.Timedelta(days=45), monthly_known(fred('IR3TIB01JPM156N'), idx))
    R['CHF'] = monthly_known(fred('IRSTCI01CHM156N'), idx, until=pd.Timestamp('1999-06-01')).where(
        idx < pd.Timestamp('1999-07-01') + pd.offsets.MonthEnd(0) + pd.Timedelta(days=45), monthly_known(fred('IR3TIB01CHM156N'), idx))
    rates = pd.DataFrame({c: R[c] for c in CCY}, index=idx)
    # availability: price on the date and 252 trading days before, and a known rate
    avail = pd.DataFrame({c: obs[c].notna() & obs[c].shift(252).notna() & rates[c].notna() for c in FX}, index=idx)
    avail.insert(0, 'USD', rates['USD'].notna())
    # absent currencies get a flat price and the USD rate (zero return, zero accrual) so build() runs; their score is masked below
    px = obs.copy()
    for c in FX: px[c] = px[c].bfill().ffill()
    for c in FX: rates[c] = rates[c].where(avail[c] | rates[c].notna(), rates['USD']).fillna(rates['USD'])
    keep = rates['USD'].notna(); return px[keep], rates[keep], avail[keep], obs[keep]


def placebo(D, rng, n=1000):
    out = []
    for _ in range(n):
        sc = D['score'].copy()
        for k in range(len(sc)):
            ok = np.isfinite(sc[k]); sc[k, ok] = rng.permutation(sc[k, ok])
        out.append(g.sharpe(g.book(D, False, score=sc)[0]))
    return np.array(out)


if __name__ == '__main__':
    g.START = pd.Timestamp('1985-01-01')
    g.HALF = pd.Timestamp('1995-01-01')       # the prereg's halves (1985-94 / 1995-2004); run.py's judge() splits at 2016 for 2005-26
    g.RECENT = pd.Timestamp('2000-01-01')
    px, rates, avail, obs = load()
    D = g.build(px, rates)
    A = np.array([avail.loc[d].to_numpy() for d in D['rebs']])
    D['score'] = np.where(A, D['score'], np.nan)
    D['frac'] = np.nan_to_num(D['frac'])
    res = dict(prereg='forge/G10_CARRY_BOOK_PRE2005_PREREG.md', months=len(D['Rm']), window=[str(D['entries'][0].date()), str(D['exits'][-1].date())],
               currenciesByYear={str(y): int(np.round(np.isfinite(D['score'][[d.year == y for d in D['rebs']]]).sum(axis=1).mean()))
                                 for y in sorted({d.year for d in D['rebs']})},
               mechanics=g.mechanics(D, px, rates), controls=g.controls(D))
    print(json.dumps(res, indent=1, default=str))
    m, c = res['mechanics'], res['controls']
    assert m['identityGap'] < 1e-9 and m['maxWeightSum'] < 1e-9 and m['costHandGap'] < 1e-12 and m['entryAfterRebalance'], m
    assert c['plantedA0'] == 'VALIDATED' and abs(c['random300']['mean']) < 0.1, c
    if CHECKS_ONLY: sys.exit(0)
    net = g.book(D, False, cost_x=2.0)[0]
    b = g.boot(net, np.random.default_rng(SEED)); pl = placebo(D, np.random.default_rng(SEED))
    h = np.array([e < pd.Timestamp('1995-01-01') for e in D['entries']])
    ok = b['p'] < 0.05 and g.sharpe(net) > np.nanpercentile(pl, 95) and net[h].mean() > 0 and net[~h].mean() > 0
    verdict = 'VALIDATED' if ok else ('NULL' if b['hi'] < 0.3 else 'UNDERPOWERED')
    # pooled with the 2005-26 A0 series (OANDA data, 1x spreads, as banked)
    g.START = pd.Timestamp('2005-01-01')      # back to the banked study's start for its own series
    px2, r2, _ = g.load(); D2 = g.build(px2, r2); net2 = g.book(D2, False)[0]
    pooled = np.concatenate([net, net2]); bp = g.boot(pooled, np.random.default_rng(SEED))
    W = g.book(D, False, cost_x=2.0)[1]
    res.update(A0=dict(sharpe=g.sharpe(net), ci=[b['lo'], b['hi']], p=b['p'], halves=[g.sharpe(net[h]), g.sharpe(net[~h])],
                       meanHalves=[float(net[h].mean()), float(net[~h].mean())], annRet=float(net.mean() * 12), maxDD=g.maxdd(net),
                       worst3m=float(pd.Series(net).rolling(3).sum().min()),
                       spreads1x=g.sharpe(g.book(D, False)[0]), spreads4x=g.sharpe(g.book(D, False, cost_x=4.0)[0]),
                       cfd=g.sharpe(g.book(D, False, cost_x=2.0, markup=g.MARKUP)[0]), avgGross=float(np.abs(W[:, 1:]).sum(axis=1).mean()),
                       placebo=dict(mean=float(np.nanmean(pl)), p95=float(np.nanpercentile(pl, 95))),
                       mirror=g.sharpe(g.book(D, False, cost_x=2.0, sign=-1.0)[0]), verdict=verdict),
               pooled1985_2026=dict(months=len(pooled), sharpe=g.sharpe(pooled), ci=[bp['lo'], bp['hi']], p=bp['p']),
               byYear={str(y): float(net[[d.year == y for d in D['entries']]].sum()) for y in sorted({d.year for d in D['entries']})},
               longShortCounts={cc: [int((W[:, i] > 0).sum()), int((W[:, i] < 0).sum())] for i, cc in enumerate(CCY)})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'results.json').write_text(json.dumps(res, indent=1, default=str))
    print(json.dumps({k: res[k] for k in ['A0', 'pooled1985_2026']}, indent=1, default=str))
