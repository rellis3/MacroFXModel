"""day-bias-replay step 5: our own 07:00 London engine from flows known in advance (owner 2026-12-07: "I wanted my own system").

python scripts/day-bias-replay/flow_replay.py <dataDir>      (session.parquet + daily.parquet from build_session / build_daily)
EXPLORATORY, rules fixed before the first run. Price inputs (Asia, yesterday, trend) read ~50% in session_replay, so this engine
calls the day from the calendar and the flows it forces, all known before 07:00:
  DRIFT  the market's own 07:00->close drift (home-hours effect: a currency tends to weaken in its own hours)
  DOW    day of week
  ME     last London business day of the month; MEQ = ME x sign(US500 month-to-date minus the DE40/UK100 average, to yesterday 21:00):
         hedged foreign holders rebalance at the 16:00 fix (USD sold when US stocks outperformed)
  TOM    first three business days of the month;  MID   the 15th-ish (the 10th business day)
  FOMC   decision day; PREFOMC the day before;   NFP   first Friday of the month (approximation, days 1-7)
Units: USD pairs pooled in dollar terms (EURUSD etc sign-flipped), indices pooled, gold own, each cross its own market.
Each effect's mean move (sigma) is estimated per unit on fit days, shrunk to the unit's class pool (n/(n+50)).
Call = sign of the sum of the active effects' means; strength by |sum| against its fit-period terciles.
Fixed split: fit 2016-2021, score 2022 to the last day. Walk-forward: fit to the end of Y-1, score Y, 2019 onward.
Trade rule as session_replay: 07:00 entry, stop 0.5 / 1 sigma worst case, exit 16:30 (L) or 21:00 (D), cost 0.03 sigma.
Writes analysis/output/day-bias-replay/flow_results.json.
"""
import json, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR = sys.argv[1]; OUT = 'analysis/output/day-bias-replay'
SEED, B, BLK, COST, SHRINK = 20261207, 2000, 10, 0.03, 50
rng = np.random.default_rng(SEED)
FOMC = set(json.load(open(f'{DIR}/fomc.json')))
USD = {'EURUSD': -1, 'GBPUSD': -1, 'AUDUSD': -1, 'NZDUSD': -1, 'USDJPY': 1, 'USDCAD': 1, 'USDCHF': 1}
IDX = ('US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100')
cls = lambda a: 'IDX' if a in IDX else 'METAL' if a == 'XAUUSD' else 'USD' if a in USD else 'CROSS'
unit = lambda a: 'USD' if a in USD else 'IDX' if a in IDX else a
sgn = lambda a: USD.get(a, 1)

s = pd.read_parquet(f'{DIR}/session.parquet'); s['date'] = s.date.astype('datetime64[ns]')
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
sig = [pd.DataFrame({'asset': a, 'date': g.date, 'sig': np.log(g.o / g.o.shift(1)).rolling(20, min_periods=20).std()}) for a, g in dl.groupby('asset')]
s = s.merge(pd.concat(sig), on=['asset', 'date'], how='left')
L = lambda x, y: np.log(x / y)
s['yL'] = L(s.p1630, s.p07) / s.sig; s['yD'] = L(s.p21, s.p07) / s.sig
for w in ('L', 'D'):
    s[f'up{w}'] = L(s[f'hi{w}'], s.p07) / s.sig; s[f'dn{w}'] = L(s[f'lo{w}'], s.p07) / s.sig
s = s.dropna(subset=['yL', 'yD', 'sig']).reset_index(drop=True)
s['unit'] = s.asset.map(unit); s['sg'] = s.asset.map(sgn); s['cls'] = s.asset.map(cls)

# the calendar (business days = EURUSD London days held)
cal = pd.DataFrame({'date': sorted(s.loc[s.asset == 'EURUSD', 'date'].unique())})
cal['ym'] = cal.date.dt.to_period('M')
cal['bd'] = cal.groupby('ym').cumcount() + 1; cal['bdr'] = cal.groupby('ym').date.transform('size') - cal.bd + 1
ds = cal.date.dt.strftime('%Y-%m-%d')
cal['ME'] = (cal.bdr == 1).astype(float); cal['TOM'] = (cal.bd <= 3).astype(float); cal['MID'] = (cal.bd == 10).astype(float)
cal['FOMC'] = ds.isin(FOMC).astype(float); cal['PREFOMC'] = cal.FOMC.shift(-1).fillna(0)
cal['NFP'] = ((cal.date.dt.dayofweek == 4) & (cal.date.dt.day <= 7)).astype(float)
for i, d in enumerate(['MON', 'TUE', 'WED', 'THU', 'FRI']): cal[d] = (cal.date.dt.dayofweek == i).astype(float)
# month-end equity rebalance sign: US500 MTD vs the DE40 / UK100 average, to yesterday's 21:00
px = s.pivot_table(index='date', columns='asset', values='pD_prev')
mtd = {}
for a in ('US500', 'DE40', 'UK100'):
    p = px[a].dropna(); first = p.groupby(p.index.to_period('M')).transform('first'); mtd[a] = np.log(p / first)
rel = (mtd['US500'] - (mtd['DE40'] + mtd['UK100']) / 2).rename('rel')
cal = cal.merge(rel, left_on='date', right_index=True, how='left')
cal['MEQ'] = cal.ME * np.sign(cal.rel.fillna(0))
EFFECTS = ['DRIFT', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'ME', 'MEQ', 'TOM', 'MID', 'FOMC', 'PREFOMC', 'NFP']
cal['DRIFT'] = 1.0
s = s.merge(cal[['date'] + EFFECTS], on='date', how='inner')
print('rows', len(s), s.date.min().date(), '->', s.date.max().date(), flush=True)


def estimates(fit, y):
    """mean signed move per effect, per unit, shrunk to its class pool. Signed = in dollar terms for USD pairs.
    MEQ is a +-1 value: its mean is of y * MEQ on ME days."""
    yy = fit[y] * fit.sg; est = {}
    for e in EFFECTS:
        on = fit[e] != 0; v = (yy * fit[e])[on]
        pool = v.groupby(fit.loc[on, 'cls']).agg(['sum', 'count']); own = v.groupby(fit.loc[on, 'unit']).agg(['sum', 'count'])
        for u, r in own.iterrows():
            c = cls(u) if u not in ('USD', 'IDX') else u
            pm = pool.loc[c, 'sum'] / pool.loc[c, 'count'] if c in pool.index else 0.0
            est[(e, u)] = (r['sum'] + SHRINK * pm) / (r['count'] + SHRINK)
    return est


def score(df, est):
    sc = np.zeros(len(df)); parts = {}
    for e in EFFECTS:
        m = df.unit.map(lambda u: est.get((e, u), 0.0)).values * df[e].values
        parts[e] = m; sc += m
    return pd.Series(sc * df.sg.values, index=df.index), parts     # back to the market's own direction


def trade(df, side, w, k):
    adverse = np.where(side > 0, -df[f'dn{w}'], df[f'up{w}'])
    return pd.Series(np.where(adverse >= k, -1.0, side * df[f'y{w}'] / k) - COST / k, index=df.index)


def boot(x):
    x = x.values; n = len(x)
    if n < 2 * BLK: return [None, None]
    nb = int(np.ceil(n / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); m[b] = x[(st[:, None] + np.arange(BLK)).ravel()[:n] % n].mean()
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)]


def summ(df, side, w):
    side = side[side != 0]; df = df.loc[side.index]
    if len(df) < 20: return None
    out = {'calls': int(len(df)), 'hit': round(float((side * df[f'y{w}'] > 0).mean()), 4), 'moveSigma': round(float((side * df[f'y{w}']).mean()), 4)}
    for k in (0.5, 1.0):
        r = trade(df, side, w, k); out[f'R{k}'] = round(float(r.mean()), 4); out[f'R{k}_CI'] = boot(r.groupby(df.date).mean())
    return out


res = {'rows': int(len(s)), 'effects': EFFECTS, 'split': {}, 'walkForward': {}}
for w in ('L', 'D'):
    y = f'y{w}'
    fit, oos = s[s.date <= '2021-12-31'], s[s.date >= '2022-01-01']
    est = estimates(fit, y)
    sc, parts = score(oos, est); fsc, _ = score(fit, est)
    q = fsc.abs().quantile([1 / 3, 2 / 3]).values
    st = pd.cut(sc.abs(), [-1, q[0], q[1], 99], labels=['weak', 'medium', 'strong'])
    side = np.sign(sc)
    r = {'all': summ(oos, side, w), 'inSample': summ(fit, np.sign(fsc), w),
         'byStrength': {k: summ(oos[st == k], side[st == k], w) for k in ['weak', 'medium', 'strong']},
         'byClass': {c: summ(oos[oos.cls == c], side[oos.cls == c], w) for c in ['USD', 'CROSS', 'IDX', 'METAL']},
         'byYear': {str(yr): summ(oos[oos.date.dt.year == yr], side[oos.date.dt.year == yr], w) for yr in range(2022, 2027)},
         'single': {}, 'withoutDrift': None}
    for e in EFFECTS:      # each effect on its own: call its fitted sign on the days it is active
        m = oos[e] != 0
        sd_ = pd.Series(np.sign(parts[e][m.values]) * oos.loc[m, 'sg'].values, index=oos.index[m])
        r['single'][e] = summ(oos[m], sd_, w)
    nd = sc - pd.Series(parts['DRIFT'] * oos.sg.values, index=oos.index)
    r['withoutDrift'] = summ(oos, np.sign(nd), w)
    r['placebo'] = summ(oos, pd.Series(rng.choice([-1.0, 1.0], len(oos)), index=oos.index), w)
    r['estimates'] = {f'{e}/{u}': round(float(v), 4) for (e, u), v in est.items() if u in ('USD', 'IDX', 'XAUUSD')}
    res['split'][w] = r
    # walk-forward: expanding fit to the end of Y-1, score Y
    allside = []
    for yr in range(2019, 2027):
        f_, o_ = s[s.date.dt.year < yr], s[s.date.dt.year == yr]
        if not len(o_): continue
        allside.append(np.sign(score(o_, estimates(f_, y))[0]))
    ws = pd.concat(allside); wo = s.loc[ws.index]
    res['walkForward'][w] = {'all': summ(wo, ws, w), 'byYear': {str(yr): summ(wo[wo.date.dt.year == yr], ws[wo.date.dt.year == yr], w) for yr in range(2019, 2027)},
                             'byClass': {c: summ(wo[wo.cls == c], ws[wo.cls == c], w) for c in ['USD', 'CROSS', 'IDX', 'METAL']}}
json.dump(res, open(f'{OUT}/flow_results.json', 'w'), indent=1, default=str)
for w in ('L', 'D'):
    r = res['split'][w]; f = lambda v: v and (v['calls'], v['hit'], v['R1.0'], v['R1.0_CI'])
    print(f'\n== {w} split 2022+:', f(r['all']), ' in-sample', f(r['inSample']), ' placebo', f(r['placebo']), ' no drift', f(r['withoutDrift']))
    for k, v in r['byStrength'].items(): print('  ', k, f(v))
    for k, v in r['byClass'].items(): print('  ', k, f(v))
    for k, v in r['byYear'].items(): print('  ', k, f(v))
    for k, v in r['single'].items(): print('   single', k, f(v))
    wf = res['walkForward'][w]; print(' WF all', f(wf['all']))
    for k, v in wf['byYear'].items(): print('   WF', k, f(v))
    for k, v in wf['byClass'].items(): print('   WF', k, f(v))
    print(' est', {k: v for k, v in r['estimates'].items() if k.split('/')[1] in ('USD', 'IDX')})
