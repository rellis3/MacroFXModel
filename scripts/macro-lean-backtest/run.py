"""macro-lean-backtest (forge/MACRO_LEAN_BACKTEST_PREREG.md). Seed 20261230.
python scripts/macro-lean-backtest/run.py            all of it (below-normal priority)
python scripts/macro-lean-backtest/run.py --signals  votes and their counts only, no outcome read
python scripts/macro-lean-backtest/run.py --as-run   the first run's definitions, before the audit's corrections (prereg, amendment of 2026-12-31)
"""
import json, os, re, subprocess, sys
import numpy as np, pandas as pd
ASRUN = '--as-run' in sys.argv
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception as e:
    print('priority not lowered:', e)
SEED, FROM, TO, LOCK, MID = 20261230, '2018-07-02', '2026-07-01', '2026-08-21', '2022-07-01'
OUT = 'analysis/output/macro-lean-backtest'
PAIRS = ['EURUSD', 'GBPUSD', 'AUDUSD', 'NZDUSD', 'USDJPY', 'USDCHF', 'USDCAD']
KINDS = ['rates', 'data', 'mood', 'goods']
B, BLOCK, NPLAC, BAR = 2000, 20, 500, 0.05
rng = np.random.default_rng(SEED)


# prices: the first bar at or after a London time
def london(path, cols):
    m = pd.read_parquet(path, columns=['time'] + cols); m['time'] = pd.to_datetime(m.time)
    m = m[(m.time >= '2017-12-30') & (m.time < '2026-08-23')].reset_index(drop=True)      # a day wider than the window on each side; the exact cut is below, on London dates
    lt = m.time.dt.tz_localize('UTC').dt.tz_convert('Europe/London').dt.tz_localize(None).values.astype('datetime64[m]'); day = lt.astype('datetime64[D]')
    u, ix = np.unique(day, return_inverse=True); m['D'] = pd.Categorical.from_codes(ix, u.astype(str)); m['mod'] = (lt - day).astype(int); wd = pd.DatetimeIndex(u).dayofweek.values[ix]
    m = m[(wd < 5) & (day >= np.datetime64('2018-01-01')) & (day <= np.datetime64(LOCK))]
    return m


def by_day(m, how):
    g = getattr(m.groupby('D', observed=True), how)(); g.index = pd.Index(g.index.astype(str), dtype=object, name='D'); return g


def first(m, t0, late): return by_day(m[(m['mod'] >= t0) & (m['mod'] <= t0 + late)], 'first')


def last(m, t1, early): return by_day(m[(m['mod'] >= t1 - early) & (m['mod'] < t1)], 'last')


COLS = ['open', 'close', 'bid_o', 'bid_h', 'bid_l', 'ask_o', 'ask_h', 'ask_l']
fx = {}
for p in PAIRS:
    m = london(f'data/m1_bidask/{p.lower()}_m1.parquet', COLS)
    e, x = first(m, 480, 30), first(m, 1260, 5)
    x = x.combine_first(by_day(m[m['mod'] == 1259], 'first'))      # 20:59 where 21:00-21:05 holds no bar
    fx[p] = (e, x)
# trading mornings: every pair's own; the calendar is the union
DAYS = sorted(set().union(*[set(e.index) for e, _ in fx.values()]))
morn = [d for d in DAYS if FROM <= d <= TO]


def goods(path):
    m = london(path, ['open', 'close']); e, c = first(m, 480, 30).open, last(m, 1260, 60).close
    r = {}
    for d in e.index:
        i = c.index.searchsorted(d) - 1                                  # the last 21:00 close on an earlier date
        if i >= 0 and (pd.Timestamp(d) - pd.Timestamp(c.index[i])).days <= 4: r[d] = 100 * (e[d] / c.iloc[i] - 1)
    return r


brent, copper = goods('data/m1_bidask/oil_m1.parquet'), goods('data/m1_bidask/copper_m1.parquet')
sm = london('data/m1_bidask/spx_m1.parquet', ['close']); spx = last(sm, 1260, 60).close


# mood: the engine's own functions, on points dated before D
def feat(k):
    d = pd.read_parquet(f'features/{k}.parquet'); s = pd.Series(d.value.astype(float).values, index=d.date.astype(str)).dropna()
    return s[~s.index.duplicated(keep='last')].sort_index()


vix, v3, hy = feat('vix'), feat('vix3m'), feat('credit_hy_oas')
end = lambda d: f'{d}T23:59:00.000Z'
rows = []
for D in morn:
    ims = int(pd.Timestamp(f'{D} 08:00', tz='Europe/London').timestamp() * 1000); r = {}
    v = vix[vix.index < D]; yr = v.iloc[-252:]
    r['vix'] = {'level': float(v.iloc[-1]), 'pct1y': 100 * float((yr <= v.iloc[-1]).mean()), 'asOf': end(v.index[-1])}
    if v.index[-1] in v3.index: r['vixTerm'] = {'ratio': float(v.iloc[-1] / v3[v.index[-1]]), 'asOf': end(v.index[-1])}
    pb = str((pd.Timestamp(D) - pd.offsets.BDay(1)).date()); h = hy[hy.index < pb]
    if len(h) >= 21: r['hy'] = {'level': float(h.iloc[-1]), 'chg20bp': round(100 * float(h.iloc[-1] - h.iloc[-21])), 'asOf': end(h.index[-1])}
    s = spx[spx.index < D]
    rows.append({'D': D, 'issueMs': ims, 'risk': r, 'spx': {'ret20': 100 * float(s.iloc[-1] / s.iloc[-21] - 1), 'asOf': end(s.index[-1])} if len(s) > 20 else None})
os.makedirs(OUT, exist_ok=True); fi, fo = f'{OUT}/_mood_in.json', f'{OUT}/_mood_out.json'
json.dump(rows, open(fi, 'w')); subprocess.run(['node', 'scripts/macro-lean-backtest/mood.mjs', fi, fo], check=True)
mood = json.load(open(fo)); os.remove(fi); os.remove(fo)

# rates: the pair's 2-year gap on dates both legs hold, each leg usable only once it was published
def usable(c, D):
    d0 = pd.Timestamp(D)
    if ASRUN or c in ('USD', 'JPY'): return D
    return str(((d0 - pd.offsets.BDay(1)) if c != 'AUD' else d0 - pd.Timedelta(days=5)).date())


y2 = {c: pd.Series({x['date']: x['value'] for x in v if x['value'] is not None}).sort_index() for c, v in json.load(open('analysis/output/prop-all-systems/inputs/swing_data/y2.json')).items()}


def rates_vote(p):
    b, q = p[:3], p[3:]
    if b not in y2 or q not in y2: return lambda D: 0
    g = pd.concat([y2[b], y2[q]], axis=1, join='inner').dropna(); g = (g.iloc[:, 0] - g.iloc[:, 1]) * 100; ix = g.index

    def f(D):
        i = ix.searchsorted(min(usable(b, D), usable(q, D))) - 1
        if i < 20 or (pd.Timestamp(D) - pd.Timestamp(ix[i])).days > 7.5: return 0
        a, c = g.iloc[i] - g.iloc[i - 20], g.iloc[i] - g.iloc[i - 5]
        sa, sc = (np.sign(a) if abs(a) >= 5 else 0), (np.sign(c) if abs(c) >= 3 else 0)
        return 0 if sa and sc and sa != sc else int(sa or sc)
    return f


# data: newest surprise per currency, point in time. The file's times are UTC from 2016 (plans/DATA_SPEC.md #26); the first run read them as London.
lon = lambda t: t if ASRUN else pd.Timestamp(t, tz='UTC').tz_convert('Europe/London').strftime('%Y-%m-%d %H:%M:%S')
INV = re.compile(r'unemploy|jobless|claims|claimant', re.I); rx = re.compile(r'^(\d{4}-\d\d-\d\d),(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d),([^,]*),([A-Z]{3}),(Major|Moderate|Standard),(.*),([^,]*),([^,]*),([^,]*)$')
seen, ev = set(), []
for l in open('calendar_events.csv', encoding='latin1').read().splitlines()[1:]:
    if not l or l in seen: continue
    seen.add(l); m = rx.match(l)
    if not m or m[5] == 'Standard': continue
    try: a, c = float(m[7]), float(m[9])
    except ValueError: continue
    ev.append((lon(m[2]), m[4], m[6].replace('"', '').strip(), (a - c) * (-1 if INV.search(m[6]) else 1)))
ev.sort(key=lambda x: x[0]); hist, sur = {}, {}
for t, c, n, s in ev:
    h = hist.setdefault((c, n), [])
    if len(h) >= 6 and np.std(h, ddof=1) > 0: sur.setdefault(c, []).append((t, s / np.std(h, ddof=1)))
    h.append(s)
if not ASRUN:                                                                # releases in one minute: the largest surprise, as js/core/ccyLine.js lastSurprise
    for c, v in sur.items():
        best = {}
        for t, z in v:
            if t not in best or abs(z) > abs(best[t]): best[t] = z
        sur[c] = sorted(best.items())
stime = {c: [x[0] for x in v] for c, v in sur.items()}


def data_side(c, D):
    v = stime.get(c, []); i = int(np.searchsorted(v, f'{D} 08:00:00')) - 1
    if i < 0 or pd.Timestamp(f'{D} 08:00') - pd.Timestamp(v[i]) >= pd.Timedelta(days=7): return 0
    z = sur[c][i][1]; return int(np.sign(z)) if abs(z) >= 0.5 else 0


MS = {'AUD': 1, 'NZD': 1, 'JPY': -1, 'CHF': -1}
fin = pd.read_parquet('data/costs/financing_daily.parquet'); fin['date'] = fin['date'].astype(str)
panel = []
for p in PAIRS:
    b, q = p[:3], p[3:]; rv = rates_vote(p); e, x = fx[p]; days = list(e.index); mid = e.open.values
    mv = np.diff(np.log(mid)); f = fin[fin.instrument == f'{b}_{q}'].drop_duplicates('date').set_index('date')
    for i, D in enumerate(days):
        if not FROM <= D <= TO or i < 21: continue
        w = mood[D]['direction'] or ''; ms = 1 if w.endswith('-on') else -1 if w.endswith('-off') else 0
        g = lambda c: (lambda r: int(np.sign(r)) if r is not None and abs(r) >= 1 else 0)({'CAD': brent, 'AUD': copper}.get(c, {}).get(D))
        r = {'p': p, 'D': D, 'rates': rv(D), 'data': int(np.sign(data_side(b, D) - data_side(q, D))), 'mood': int(np.sign(ms * (MS.get(b, 0) - MS.get(q, 0)))), 'goods': int(np.sign(g(b) - g(q)))}
        v = [r[k] for k in KINDS]; up, dn = v.count(1), v.count(-1); r['lean'] = int(np.sign(up - dn)); r['clear'] = (up >= 2 and not dn) or (dn >= 2 and not up); r['i'] = i
        if '--signals' not in sys.argv:
            sig = mv[i - 20:i].std(ddof=1); E = e.iloc[i]                  # moves 08:00 to 08:00, the last ending at D's own 08:00
            fl = f.loc[D] if D in f.index else None
            def fill(X, h, nights):
                den = sig * np.sqrt(h); L, S = np.log(X.bid_l / E.ask_h), -np.log(X.ask_h / E.bid_l); Lo, So = np.log(X.bid_o / E.ask_o), -np.log(X.ask_o / E.bid_o)
                cl = cs = 0.0
                if nights: cl, cs = ((fl.long_pct, fl.short_pct) if fl is not None else (np.nan, np.nan)); cl, cs = cl / 100 * nights / 365, cs / 100 * nights / 365
                return (L + cl) / den, (S + cs) / den, (Lo + cl) / den, (So + cs) / den, np.log(X.open / E.open) / den
            r['d'] = fill(x.loc[D], 1, 0) if D in x.index else None
            r['w'] = fill(e.iloc[i + 5], 5, (pd.Timestamp(days[i + 5]) - pd.Timestamp(D)).days) if i + 5 < len(days) and days[i + 5] <= LOCK else None
        panel.append(r)
d = pd.DataFrame(panel)
sigs = {'mornings': int(d.D.nunique()), 'rows': len(d), 'leanShare': float((d.lean != 0).mean()), 'votes': {k: {str(a): int(n) for a, n in d[k].value_counts().items()} for k in KINDS},
        'byPair': {p: {'lean': round(float((g.lean != 0).mean()), 3), 'up': round(float((g.lean > 0).mean()), 3), 'rates': round(float((g.rates != 0).mean()), 3), 'data': round(float((g['data'] != 0).mean()), 3)} for p, g in d.groupby('p')},
        'mood': pd.Series([m['direction'] for m in mood.values()]).value_counts(dropna=False).to_dict(), 'clearShare': float(d.clear.mean())}
if '--signals' in sys.argv: print(json.dumps(sigs, indent=1, default=str)); sys.exit()


def boot(x, a=0.05):
    n = len(x); k = int(np.ceil(n / BLOCK)); s = rng.integers(0, n, (B, k)); ix = ((s[:, :, None] + np.arange(BLOCK)) % n).reshape(B, -1)[:, :n]; m = x[ix].mean(1)
    return [float(np.quantile(m, a / 2)), float(np.quantile(m, 1 - a / 2))], float((m <= 0).mean())


def score(side, col, fills=(0, 1), rowsel=None, ci=True):
    k = (side != 0) & d[col].notna() & (True if rowsel is None else rowsel); g = d[k]; a = np.array(g[col].tolist()); s = side[k].values
    v = np.where(s > 0, a[:, fills[0]], a[:, fills[1]]); ok = np.isfinite(v); bk = pd.Series(v[ok]).groupby(g.D.values[ok]).mean()
    o = {'calls': int(ok.sum()), 'mornings': len(bk), 'net': float(bk.mean()), 'hit': float((v[ok] > 0).mean()), 'dropped': int((~ok).sum()) + int(((side != 0) & d[col].isna() & (True if rowsel is None else rowsel)).sum())}
    if ci: o['ci'], o['p'] = boot(bk.values)
    return o


res = {'study': 'macro-lean-backtest', 'seed': SEED, 'prereg': 'forge/MACRO_LEAN_BACKTEST_PREREG.md', 'window': [FROM, TO], 'signals': sigs, 'cells': {}}
for name, col in (('sameday', 'd'), ('5d', 'w')):
    L = d.lean; h = score(L, col); have = (L != 0) & d[col].notna(); a = np.array(d[have][col].tolist()); D_ = d.D.values[have]
    pl = []
    for _ in range(NPLAC):
        v = np.where(rng.integers(0, 2, len(a)) > 0, a[:, 0], a[:, 1]); pl.append(np.nanmean(pd.Series(v).groupby(D_).mean()))
    truth = d[col].map(lambda t: int(np.sign(t[4])) if isinstance(t, tuple) else 0)
    shifted = d.groupby('p').lean.shift(250).fillna(0).astype(int)
    h1, h2 = score(L, col, rowsel=d.D < MID, ci=False), score(L, col, rowsel=d.D >= MID, ci=False); ca, cb = score(truth, col), score(shifted, col)
    gates = {'interval': h['ci'][0] > 0, 'alpha': h['p'] <= 0.025, 'placebo': h['net'] > float(np.quantile(pl, .95)), 'halves': h1['net'] > 0 and h2['net'] > 0, 'controlPlanted': ca['ci'][0] > 0, 'controlShifted': not cb['ci'][0] > 0}
    ctl = gates['controlPlanted'] and gates['controlShifted']
    verdict = 'FAULT (control failed)' if not ctl else 'VALIDATED' if all(gates.values()) else 'NULL' if h['ci'][1] < BAR else 'UNDERPOWERED'
    res['cells'][name] = {'verdict': verdict, 'gates': gates, 'net': h, 'mde': 2.8 * (h['ci'][1] - h['ci'][0]) / 3.92, 'openingQuotes': score(L, col, (2, 3)), 'midGross': None, 'mirror': score(-L, col), 'alwaysLong': score(pd.Series(1, d.index), col),
        'placeboMean': float(np.mean(pl)), 'placebo95': float(np.quantile(pl, .95)), 'half1': h1, 'half2': h2, 'controlPlanted': ca, 'controlShifted': cb,
        'clearOnly': score(L.where(d.clear, 0), col), 'byKind': {k: score(d[k], col) for k in KINDS}, 'byPair': {p: score(L, col, rowsel=d.p == p) for p in PAIRS},
        'byYear': {y: score(L, col, rowsel=d.D.str[:4] == y, ci=False) for y in sorted(d.D.str[:4].unique())}}
    g = d[have]; m = np.array(g[col].tolist())[:, 4] * g.lean.values; res['cells'][name]['midGross'] = float(pd.Series(m).groupby(g.D.values).mean().mean())
res['id'], res['B'], res['version'], res['ranAt'] = res['study'], B, 'as run' if ASRUN else 'corrected after the audit', pd.Timestamp.now('UTC').strftime('%Y-%m-%dT%H:%M:%SZ')
res['detail'] = res.pop('cells'); res['cells'] = [{'name': n, 'n': c['net']['mornings'], 'est': c['net']['net'], 'lo': c['net']['ci'][0], 'hi': c['net']['ci'][1], 'mde': c['mde'], 'p': c['net']['p'], 'bar': BAR, 'verdict': c['verdict'].lower()} for n, c in res['detail'].items()]
vs = {c['verdict'] for c in res['cells']}; res['verdict'] = vs.pop() if len(vs) == 1 else 'mixed'
json.dump(res, open(f'{OUT}/results{"_as_run" if ASRUN else ""}.json', 'w'), indent=1, default=float)
d.drop(columns=['i']).to_parquet(f'{OUT}/_panel.parquet') if os.environ.get('DUMP') else None
for n, c in res['detail'].items(): print(n, c['verdict'], json.dumps({k: c[k] for k in ('gates', 'net', 'mde', 'openingQuotes', 'midGross', 'mirror', 'alwaysLong', 'placebo95', 'half1', 'half2', 'clearOnly')}, default=float))
