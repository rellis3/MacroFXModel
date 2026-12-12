#!/usr/bin/env python
"""g10-carry-book (forge/G10_CARRY_BOOK_PREREG.md): ranked, vol-scaled G10 carry book, A0 plain and A1 with a 63-day basket-trend filter.

Every rule is the prereg's; nothing here is tuned. Seed 20261211.
usage: python -I scripts/g10-carry-book/run.py <repoRoot holding features/> <extraDataDir from fetch_nok_sek.py>  [--checks-only]
--checks-only runs the mechanics check and the planted / random-world controls and reads no real book result.
"""
import sys, json
from pathlib import Path
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'fx-factor-stack'))
from run import first_print, known_series, daily_known  # noqa: E402  (fx-factor-stack A1.3 rate rules, reused unchanged)

ROOT, EXTRA = Path(sys.argv[1]), Path(sys.argv[2])
CHECKS_ONLY = '--checks-only' in sys.argv
OUT = Path(__file__).resolve().parents[2] / 'analysis/output/g10-carry-book'
SEED = 20261211
CCY = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD', 'NOK', 'SEK']
PAIR = {'EUR': ('eurusd', 1), 'GBP': ('gbpusd', 1), 'AUD': ('audusd', 1), 'NZD': ('nzdusd', 1),
        'JPY': ('usdjpy', -1), 'CAD': ('usdcad', -1), 'CHF': ('usdchf', -1), 'NOK': ('usdnok', -1), 'SEK': ('usdsek', -1)}
START = pd.Timestamp('2005-01-01')
HALF = pd.Timestamp('2016-01-01')
RECENT = pd.Timestamp('2018-01-01')
TARGET_VOL, LEV_CAP, LAMBDA, TREND_N, LEG = 0.10, 4.0, 0.94, 63, 3
MARKUP = 0.0109                       # pp a year on gross notional, measured in overnight-hold-fx (Case 2)
B_BOOT, BLOCK, N_PLACEBO = 2000, 3, 1000
NULL_BAR = 0.3


def px_file(p):
    f = ROOT / 'features' / f'px_d1_{p}.parquet'
    return f if f.exists() else EXTRA / f'px_d1_{p}.parquet'


def load():
    cols = {}
    for c, (p, _) in PAIR.items():
        d = pd.read_parquet(px_file(p))
        s = pd.Series(pd.to_numeric(d['value'], errors='coerce').to_numpy(), index=pd.to_datetime(d['date'])).dropna()
        s = s[~s.index.duplicated(keep='last')].sort_index()
        cols[c] = s[s.index.dayofweek < 5]
    px = pd.DataFrame(cols).sort_index()
    last_common = min(s.index.max() for s in cols.values())       # the store's 7 pairs end earlier than the fetched two
    px = px[px.index <= last_common].ffill(limit=5).dropna()
    px = px[px.index >= pd.Timestamp('2004-06-01')]
    idx = px.index
    f = ROOT / 'features'
    R = {}
    for c in CCY[1:]:
        src = f / f'rate3m_{c.lower()}.parquet'
        R[c] = known_series(first_print(pd.read_parquet(src if src.exists() else EXTRA / f'rate3m_{c.lower()}.parquet')), idx)
    usd3 = known_series(first_print(pd.read_parquet(f / 'rate3m_usd.parquet')), idx)
    effr = daily_known(pd.read_parquet(f / 'effr.parquet'), idx)
    R['USD'] = usd3.where(idx < pd.Timestamp('2013-06-04'), effr)
    ez, de = first_print(pd.read_parquet(f / 'rate3m_eur.parquet')), first_print(pd.read_parquet(f / 'rate_on_de.parquet'))
    both = ez.merge(de, on='date', suffixes=('_ez', '_de')).sort_values('date').tail(12)
    off = float((both['value_ez'].astype(float) - both['value_de'].astype(float)).mean())
    R['EUR'] = R['EUR'].where(idx <= pd.Timestamp('2026-02-16'), known_series(de, idx) + off)
    rates = pd.DataFrame({c: R[c] for c in CCY}, index=idx).ffill()
    return px, rates, off


def build(px, rates):
    idx = px.index
    spot = pd.DataFrame({'USD': 0.0, **{c: PAIR[c][1] * np.log(px[c]) for c in PAIR}}, index=idx)[CCY]      # log value of c in USD
    dspot = spot.diff()
    days = pd.Series(idx, index=idx).diff().dt.days
    acc = (rates.sub(rates['USD'], axis=0).shift(1) / 100 / 365).mul(days, axis=0)                          # known the day before
    ret = (dspot + acc).iloc[1:]                                                                             # daily total return, USD = 0
    # rebalance = the last trading day of each month; enter at the next trading day's close; hold to the next entry
    me = pd.Series(idx, index=idx).groupby([idx.year, idx.month]).max().to_numpy()
    me = [pd.Timestamp(x) for x in me if pd.Timestamp(x) >= START]
    pos = {d: i for i, d in enumerate(idx)}
    rebs, entries = [], []
    for d in me:
        i = pos[d]
        if i + 1 < len(idx): rebs.append(d); entries.append(idx[i + 1])
    K = len(entries) - 1                                                                                     # whole holds only
    rebs, entries, exits = rebs[:K], entries[:K], entries[1:K + 1]
    cs = ret.cumsum()
    Rm = np.array([(cs.loc[x] - cs.loc[e]).to_numpy() for e, x in zip(entries, exits)])                      # (K, 10) hold returns
    cal = np.array([(x - e).days for e, x in zip(entries, exits)])
    score = np.array([(rates.loc[d] - rates.loc[d, 'USD']).to_numpy() for d in rebs])
    tr = spot.diff(TREND_N)
    trend = np.array([[tr.loc[d, c] - tr.loc[d, [j for j in CCY if j != c]].mean() for c in CCY] for d in rebs])
    # EWMA covariance (lambda 0.94) of daily returns, data <= rebalance close
    X = ret.to_numpy(); S = np.cov(X[:60].T); Sig, ri, k = [], ret.index, 0
    reb_pos = {d: n for n, d in enumerate(rebs)}
    for t in range(60, len(X)):
        S = LAMBDA * S + (1 - LAMBDA) * np.outer(X[t], X[t])
        if ri[t] in reb_pos: Sig.append(S.copy())
    Sig = np.array(Sig)
    assert len(Sig) == K, (len(Sig), K)
    sp = pd.read_parquet(ROOT / 'features' / 'spread_profile.parquet'); sp = sp[sp.hour.between(10, 19)]
    med = sp.groupby('pair')['mean'].median()
    frac = np.zeros((K, 10))
    for i, c in enumerate(CCY[1:], start=1):
        p = PAIR[c][0]
        if p in med.index:
            frac[:, i] = 0.5 * float(med[p]) * (0.01 if 'jpy' in p else 0.0001) / px[c].loc[rebs].to_numpy()
    measured = [i for i, c in enumerate(CCY) if c != 'USD' and PAIR[c][0] in med.index]
    for i, c in enumerate(CCY):
        if c != 'USD' and PAIR[c][0] not in med.index:                                                      # NOK, SEK: 2x the widest measured
            frac[:, i] = 2 * frac[:, measured].max(axis=1)
    return dict(rebs=rebs, entries=entries, exits=exits, Rm=Rm, cal=cal, score=score, trend=trend, Sig=Sig, frac=frac, ret=ret, spot=spot)


def weights(score_k, trend_k, Sig_k, filt):
    ok = np.isfinite(score_k)
    order = [i for i in np.argsort(-np.where(ok, score_k, -np.inf), kind='stable') if ok[i]]
    longs, shorts = order[:LEG], order[-LEG:]
    if filt:
        longs = [i for i in longs if trend_k[i] > 0]
        shorts = [i for i in shorts if trend_k[i] < 0]
    w = np.zeros(10)
    if not longs or not shorts: return w
    w[longs] = 1 / len(longs); w[shorts] = -1 / len(shorts)
    vol = np.sqrt(w @ Sig_k @ w * 252)
    s = TARGET_VOL / vol if vol > 0 else 0.0
    gross = np.abs(w[1:]).sum()                                                                              # non-USD exposures (USD implied)
    if s * gross > LEV_CAP: s = LEV_CAP / gross
    return w * s


def book(D, filt, score=None, cost_x=1.0, markup=0.0, sign=1.0, Rm=None):
    score = D['score'] if score is None else score
    Rm = D['Rm'] if Rm is None else Rm
    K = len(Rm); W = np.array([sign * weights(score[k], D['trend'][k], D['Sig'][k], filt) for k in range(K)])
    prev = np.vstack([np.zeros(10), W[:-1]])
    cost = cost_x * (np.abs(W - prev) * D['frac']).sum(axis=1)
    fin = markup * D['cal'] / 365 * np.abs(W[:, 1:]).sum(axis=1)
    return (W * Rm).sum(axis=1) - cost - fin, W, cost


def sharpe(x):
    x = np.asarray(x, float); sd = x.std(ddof=1)
    return float(x.mean() / sd * np.sqrt(12)) if len(x) > 2 and sd > 0 else float('nan')


def maxdd(x):
    eq = np.cumprod(1 + np.asarray(x, float)); return float(np.max(1 - eq / np.maximum.accumulate(eq)))


def boot(x, rng):
    n = len(x); nb = int(np.ceil(n / BLOCK))
    st = rng.integers(0, n - BLOCK + 1, size=(B_BOOT, nb))
    ix = (st[:, :, None] + np.arange(BLOCK)[None, None, :]).reshape(B_BOOT, -1)[:, :n]
    s = np.array([sharpe(x[i]) for i in ix]); s = s[np.isfinite(s)]
    return dict(lo=float(np.percentile(s, 2.5)), hi=float(np.percentile(s, 97.5)), p=float((s <= 0).mean()))


def placebo(D, filt, rng, n=N_PLACEBO):
    out = []
    for _ in range(n):
        sc = np.array([rng.permutation(r) for r in D['score']])
        out.append(sharpe(book(D, filt, score=sc)[0]))
    return np.array(out)


def judge(D, rng, n_placebo=N_PLACEBO):
    hs = np.array([e < HALF for e in D['entries']]); rc = np.array([e >= RECENT for e in D['entries']])
    arms = {}
    for name, filt in [('A0', False), ('A1', True)]:
        net, W, cost = book(D, filt)
        b = boot(net, np.random.default_rng(SEED))
        mir = book(D, filt, sign=-1.0)[0]; bm = boot(mir, np.random.default_rng(SEED))
        pl = placebo(D, filt, np.random.default_rng(SEED), n_placebo)
        arms[name] = dict(net=net, W=W, sharpe=sharpe(net), ci=[b['lo'], b['hi']], p=b['p'],
                          halves=[sharpe(net[hs]), sharpe(net[~hs])], meanHalves=[float(net[hs].mean()), float(net[~hs].mean())],
                          recent=sharpe(net[rc]), annRet=float(net.mean() * 12), maxDD=maxdd(net),
                          worst3m=float(pd.Series(net).rolling(3).sum().min()),
                          flatMonths=int((np.abs(W).sum(axis=1) == 0).sum()), avgGross=float(np.abs(W[:, 1:]).sum(axis=1).mean()),
                          costPerYear=float(cost.mean() * 12),
                          case2=sharpe(book(D, filt, markup=MARKUP)[0]), spreads2x=sharpe(book(D, filt, cost_x=2.0)[0]),
                          gross=sharpe(book(D, filt, cost_x=0.0)[0]),
                          mirror=dict(sharpe=sharpe(mir), ciLo=bm['lo'], passes=bool(bm['lo'] > 0)),
                          placebo=dict(mean=float(np.nanmean(pl)), p95=float(np.nanpercentile(pl, 95))))
    # Holm across the two arms on the one-sided bootstrap p (Sharpe <= 0), alpha 0.025 (= a two-sided 95% CI above 0)
    ps = sorted([(arms[a]['p'], a) for a in arms])
    for r, (p, a) in enumerate(ps):
        arms[a]['pHolm'] = min(1.0, p * (2 - r))
    for a in arms:
        x = arms[a]
        ok = (x['pHolm'] < 0.025 and x['meanHalves'][0] > 0 and x['meanHalves'][1] > 0 and x['sharpe'] > x['placebo']['p95']
              and not x['mirror']['passes'])
        if a == 'A1': ok = ok and x['sharpe'] >= arms['A0']['sharpe']
        x['verdict'] = 'VALIDATED' if ok else ('NULL' if x['ci'][1] < NULL_BAR else 'UNDERPOWERED')
        x['tradeableCFD'] = bool(x['verdict'] == 'VALIDATED' and x['case2'] > 0)
    d = arms['A1']['net'] - arms['A0']['net']
    bd = boot(d, np.random.default_rng(SEED))
    rng2 = np.random.default_rng(SEED); n = len(d); nb = int(np.ceil(n / BLOCK))
    st = rng2.integers(0, n - BLOCK + 1, size=(B_BOOT, nb)); ix = (st[:, :, None] + np.arange(BLOCK)[None, None, :]).reshape(B_BOOT, -1)[:, :n]
    ds = np.array([arms['A1']['net'][i].mean() - arms['A0']['net'][i].mean() for i in ix]) * 12
    diff = dict(annDiff=float(d.mean() * 12), ci=[float(np.percentile(ds, 2.5)), float(np.percentile(ds, 97.5))], corr=float(np.corrcoef(arms['A0']['net'], arms['A1']['net'])[0, 1]))
    return arms, diff


def mechanics(D, px, rates):
    # 1. month return identity: hold return of each currency = its log price change + the summed accrual
    k, c = 100, 'AUD'; i = CCY.index(c); e, x = D['entries'][k], D['exits'][k]
    sp = PAIR[c][1] * np.log(px.loc[x, c] / px.loc[e, c])
    days = [d for d in px.index if e < d <= x]; prev = [px.index[px.index.get_loc(d) - 1] for d in days]
    acc = sum((rates.loc[pv, c] - rates.loc[pv, 'USD']) / 100 / 365 * (d - pv).days for d, pv in zip(days, prev))   # independent of build()
    ident = abs(D['Rm'][k, i] - (sp + acc))
    # 2. weights: legs balance before scaling; dollar-neutral
    net0, W0, cost0 = book(D, False)
    sums = np.abs(W0.sum(axis=1)).max()
    # 3. three hand-recomputed cost months
    hand = []
    for kk in [12, 120, 200]:
        h = float((np.abs(W0[kk] - W0[kk - 1]) * D['frac'][kk]).sum()); hand.append(abs(h - cost0[kk]))
    # 4. lookahead: rate known-date and trend window end at the rebalance close (by construction of known_series/diff); entry after reb
    la = all(e > r for e, r in zip(D['entries'], D['rebs']))
    return dict(identityGap=float(ident), maxWeightSum=float(sums), costHandGap=max(hand), entryAfterRebalance=la)


def controls(D):
    rng = np.random.default_rng(SEED)
    K = len(D['Rm']); vol = D['Rm'].std(axis=0).mean()
    # planted: currencies in the top 3 by score drift up, bottom 3 down, 0.5% a month against noise at the real monthly vol
    rank = np.argsort(np.argsort(-D['score'], axis=1), axis=1)
    drift = np.where(rank < LEG, 0.005, np.where(rank >= 10 - LEG, -0.005, 0.0))
    Dp = dict(D); Dp['Rm'] = drift + rng.normal(0, vol, size=(K, 10)); Dp['Rm'][:, 0] = drift[:, 0]
    arms, _ = judge(Dp, rng, n_placebo=200)
    rnd = []
    for _ in range(300):
        Rm = rng.normal(0, vol, size=(K, 10)); Rm[:, 0] = 0
        rnd.append(sharpe(book(D, False, Rm=Rm)[0]))
    return dict(plantedA0=arms['A0']['verdict'], plantedA0Sharpe=arms['A0']['sharpe'], plantedA1=arms['A1']['verdict'],
                random300=dict(mean=float(np.mean(rnd)), sd=float(np.std(rnd))))


if __name__ == '__main__':
    px, rates, off = load()
    D = build(px, rates)
    res = dict(prereg='forge/G10_CARRY_BOOK_PREREG.md', seed=SEED, months=len(D['Rm']),
               window=[str(D['entries'][0].date()), str(D['exits'][-1].date())], eurOffset=off,
               mechanics=mechanics(D, px, rates), controls=controls(D))
    print(json.dumps(res, indent=1, default=str))
    if CHECKS_ONLY: sys.exit(0)
    m = res['mechanics']; c = res['controls']
    assert m['identityGap'] < 1e-9 and m['maxWeightSum'] < 1e-9 and m['costHandGap'] < 1e-12 and m['entryAfterRebalance'], m
    assert c['plantedA0'] == 'VALIDATED' and abs(c['random300']['mean']) < 0.1, c
    arms, diff = judge(D, np.random.default_rng(SEED))
    basket = (np.where(np.arange(10) > 0, 1 / 9, 0) * D['Rm']).sum(axis=1)
    for a in arms:
        n = arms[a].pop('net'); W = arms[a].pop('W')
        arms[a]['vsDollarBasket'] = dict(corr=float(np.corrcoef(n, basket)[0, 1]), beta=float(np.polyfit(basket, n, 1)[0]))
    res.update(arms=arms, A1minusA0=diff, dollarBasket=dict(sharpe=sharpe(basket), annRet=float(basket.mean() * 12)),
               lastScores={cc: float(v) for cc, v in zip(CCY, D['score'][-1])})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'results.json').write_text(json.dumps(res, indent=1, default=str))
    print(json.dumps({a: {k: arms[a][k] for k in ['sharpe', 'ci', 'pHolm', 'halves', 'recent', 'case2', 'verdict']} for a in arms}, indent=1, default=str))
