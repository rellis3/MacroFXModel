"""day-bias-replay step 4: the 07:00 London bias, traded to the end of London (16:30) and to 21:00, against Max's morning calls.

python scripts/day-bias-replay/session_replay.py <dataDir> [maxSignals.json]
dataDir: session.parquet (build_session.py), daily.parquet (build_daily.py), FRED csvs DGS2 VIXCLS T10YIE DFII10.
maxSignals.json: KV signal_copier_signals (the Signal Copier's record of Max's signals with M1-scored outcomes).
EXPLORATORY (owner 2026-12-07: "how can daily and London end bias be traded ... build an engine for it"). Rules fixed before the first run.

The call is made at 07:00 London from what is known then:
  Asia      ASIA move 00:00-07:00 (sigma), ALOC where 07:00 sits in the Asia range (-1 low .. +1 high)
  Yesterday YLON yesterday 07:00-16:30, YNY yesterday 16:30-21:00, ON 21:00 -> 07:00 (all sigma)
  Trend     MOM5 / MOM20 from the London-midnight opens
  Dollar    USDA the USD basket's Asia move, USDY its move yesterday 07:00-21:00 (seven USD legs, from the same bars)
  Rates     US2Y1/5, VIX1/5, BEI1/5, TIPS1/5: FRED change to the last obs dated before the day, z by trailing 250 changes
sigma = sd of the last 20 midnight-to-midnight moves that ended by 00:00 today. Inputs clipped to +-3.
Outcomes: yL = log(p16:30 / p07) / sigma, yD = log(p21 / p07) / sigma.
Trade (both bounds reported): enter at the 07:00 open, stop k * sigma (k 0.5 and 1.0), exit at 16:30 (London) or 21:00 (day).
  R = -1 if the adverse extreme from 07:00 (entry bar included: worst case) reaches the stop, else move / stop; cost 0.03 sigma a round trip.
Weights: each input's correlation with yL (London model) or yD (day model) over 2016-2021, half own market, half class pool.
Score scaled by its fit sd; call = sign; strength weak < 0.5 <= medium < 1 <= strong. Scored 2022-01-03 to the last day held.
Max: his 07:00-07:59 London signals on markets we hold, his side scored with the same trade rule, and our call on the same days.
Writes analysis/output/day-bias-replay/session_results.json.
"""
import json, os, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR = sys.argv[1]; MAXF = sys.argv[2] if len(sys.argv) > 2 else None
OUT = 'analysis/output/day-bias-replay'
FIT_END, OOS_FROM, SEED, B, BLK, COST = '2021-12-31', '2022-01-03', 20261207, 2000, 10, 0.03
rng = np.random.default_rng(SEED)
FRED = {'US2Y': 'DGS2', 'VIX': 'VIXCLS', 'BEI': 'T10YIE', 'TIPS': 'DFII10'}
INPUTS = ['ASIA', 'ALOC', 'YLON', 'YNY', 'ON', 'MOM5', 'MOM20', 'USDA', 'USDY'] + [f'{k}{n}' for k in FRED for n in (1, 5)]
USD_LEGS = {'EURUSD': -1, 'GBPUSD': -1, 'AUDUSD': -1, 'NZDUSD': -1, 'USDJPY': 1, 'USDCAD': 1, 'USDCHF': 1}
cls = lambda a: 'IDX' if a in ('US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100') else 'METAL' if a == 'XAUUSD' else 'FX'

s = pd.read_parquet(f'{DIR}/session.parquet'); s['date'] = s.date.astype('datetime64[ns]')
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
sig = []
for a, g in dl.groupby('asset'):
    p1 = np.log(g.o / g.o.shift(1))
    sig.append(pd.DataFrame({'asset': a, 'date': g.date, 'sig': p1.rolling(20, min_periods=20).std(),
                             'MOMo': g.o, 'MOM5r': np.log(g.o / g.o.shift(5)), 'MOM20r': np.log(g.o / g.o.shift(20))}))
s = s.merge(pd.concat(sig), on=['asset', 'date'], how='left')
s['p07_prev'] = s.groupby('asset').p07.shift(1)
L = lambda x, y: np.log(x / y)
s['ASIA'] = L(s.p07, s.o00) / s.sig
s['ALOC'] = (2 * (s.p07 - s.a_lo) / (s.a_hi - s.a_lo) - 1).where(s.a_hi > s.a_lo)
s['YLON'] = L(s.pL_prev, s.p07_prev) / s.sig
s['YNY'] = L(s.pD_prev, s.pL_prev) / s.sig
s['ON'] = L(s.p07, s.pD_prev) / s.sig
s['MOM5'] = s.MOM5r / (s.sig * np.sqrt(5)); s['MOM20'] = s.MOM20r / (s.sig * np.sqrt(20))
s['yL'] = L(s.p1630, s.p07) / s.sig; s['yD'] = L(s.p21, s.p07) / s.sig
# the stop path in sigma: best and worst excursion from the 07:00 open
for w in ('L', 'D'):
    s[f'up{w}'] = L(s[f'hi{w}'], s.p07) / s.sig; s[f'dn{w}'] = L(s[f'lo{w}'], s.p07) / s.sig
# USD basket from the legs
leg = s[s.asset.isin(USD_LEGS)].copy(); leg['sgn'] = leg.asset.map(USD_LEGS)
leg['ua'] = leg.sgn * L(leg.p07, leg.o00); leg['uy'] = leg.sgn * L(leg.pD_prev, leg.p07_prev)
ub = leg.groupby('date')[['ua', 'uy']].mean().sort_index()
ub['USDA'] = ub.ua / ub.ua.rolling(250, min_periods=60).std(); ub['USDY'] = ub.uy / ub.uy.rolling(250, min_periods=60).std()
s = s.merge(ub[['USDA', 'USDY']], left_on='date', right_index=True, how='left')
for k, sid in FRED.items():
    x = pd.read_csv(f'{DIR}/{sid}.csv'); x.columns = ['date', 'v']; x['v'] = pd.to_numeric(x.v, errors='coerce'); x = x.dropna()
    x['date'] = pd.to_datetime(x.date); x = x.sort_values('date').reset_index(drop=True)
    c1, c5 = x.v.diff(), x.v.diff(5)
    x[f'{k}1'] = c1 / c1.rolling(250, min_periods=60).std(); x[f'{k}5'] = c5 / c5.rolling(250, min_periods=60).std()
    x['key'] = (x.date + pd.Timedelta(days=1)).astype('datetime64[ns]')
    s = pd.merge_asof(s.sort_values('date'), x[['key', f'{k}1', f'{k}5']].sort_values('key'), left_on='date', right_on='key', direction='backward').drop(columns='key')
s[INPUTS] = s[INPUTS].clip(-3, 3)
s['cls'] = s.asset.map(cls)
s = s.dropna(subset=INPUTS + ['yL', 'yD', 'sig']).sort_values(['asset', 'date']).reset_index(drop=True)
print('rows', len(s), 'assets', s.asset.nunique(), s.date.min().date(), '->', s.date.max().date(), flush=True)


def trade(side, w, k):
    """R per call: side +1/-1, window L or D, stop k sigma; the stop counts if the adverse extreme reaches it (worst case)."""
    adverse = np.where(side > 0, -s.loc[side.index, f'dn{w}'], s.loc[side.index, f'up{w}'])
    move = side * s.loc[side.index, f'y{w}']
    return pd.Series(np.where(adverse >= k, -1.0, move / k) - COST / k, index=side.index)


def boot(x_by_day):
    x = x_by_day.values; n = len(x)
    if n < 2 * BLK: return [None, None]
    nb = int(np.ceil(n / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); m[b] = x[(st[:, None] + np.arange(BLK)).ravel()[:n] % n].mean()
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)]


def summ(df, w, side):
    if not len(df): return None
    out = {'calls': int(len(df)), 'hit': round(float((side * df[f'y{w}'] > 0).mean()), 4), 'moveSigma': round(float((side * df[f'y{w}']).mean()), 4)}
    for k in (0.5, 1.0):
        r = trade(side, w, k); out[f'R_stop{k}'] = round(float(r.mean()), 4); out[f'R_stop{k}_CI'] = boot(r.groupby(df.date).mean())
    return out


corr = lambda g, y: pd.Series({k: np.corrcoef(g[k], g[y])[0, 1] for k in INPUTS})
fit = s[s.date <= FIT_END]
res = {'rows': int(len(s)), 'oos': [OOS_FROM, str(s.date.max().date())], 'inputs': INPUTS, 'models': {}}
live = {'version': 'session-bias-1', 'inputs': INPUTS, 'buckets': [0.5, 1.0], 'models': {}}
for w in ('L', 'D'):
    y = f'y{w}'; pool = {c: corr(g, y) for c, g in fit.groupby('cls')}
    W = {a: 0.5 * corr(g, y) + 0.5 * pool[cls(a)] for a, g in fit.groupby('asset')}
    SD = {a: float((g[INPUTS] @ W[a]).std()) for a, g in fit.groupby('asset')}
    sc = pd.Series(np.nan, index=s.index)
    for a in W:
        m = s.asset == a; sc[m] = (s.loc[m, INPUTS] @ W[a]) / SD[a]
    s[f's{w}'] = sc
    side = np.sign(sc); stren = pd.cut(sc.abs(), [-1, 0.5, 1.0, 99], labels=['weak', 'medium', 'strong'])
    o = s.date >= OOS_FROM
    r = {'all': summ(s[o], w, side[o]), 'inSample': summ(s[~o], w, side[~o]),
         'byStrength': {k: summ(s[o & (stren == k)], w, side[o & (stren == k)]) for k in ['weak', 'medium', 'strong']},
         'byClass': {c: summ(s[o & (s.cls == c)], w, side[o & (s.cls == c)]) for c in ['FX', 'IDX', 'METAL']},
         'byYear': {str(yr): summ(s[o & (s.date.dt.year == yr)], w, side[o & (s.date.dt.year == yr)]) for yr in range(2022, 2027)},
         'singleInputs': {}, 'pool': {c: {k: round(float(v), 4) for k, v in pool[c].items()} for c in pool}}
    for k in INPUTS:
        sd_ = np.sign(s.loc[o, k] * s.loc[o, 'cls'].map({c: np.sign(pool[c][k]) for c in pool}))
        sd_ = sd_[sd_ != 0]
        r['singleInputs'][k] = {'calls': int(len(sd_)), 'hit': round(float((sd_ * s.loc[sd_.index, y] > 0).mean()), 4), 'moveSigma': round(float((sd_ * s.loc[sd_.index, y]).mean()), 4)}
    pl = pd.Series(rng.choice([-1.0, 1.0], int(o.sum())), index=s.index[o]); r['placebo'] = summ(s[o], w, pl)
    res['models'][w] = r
    live['models'][w] = {'assets': {a: {'w': {k: round(float(v), 5) for k, v in W[a].items()}, 'sd': round(SD[a], 5)} for a in W},
                         'pools': {c: {'w': {k: round(float(v), 5) for k, v in pool[c].items()}} for c in pool},
                         'hit': {k: v and {'hit': v['hit'], 'calls': v['calls'], 'R_stop1.0': v['R_stop1.0']} for k, v in r['byStrength'].items()}}

# Max: his 07:00-07:59 signals on markets we hold, scored with the same rule, beside our call
if MAXF:
    rec = json.load(open(MAXF))['data']['records']
    SYM = {'GOLD': 'XAUUSD', 'XAUUSD': 'XAUUSD', 'NAS100': 'NAS100', 'SP500': 'US500', 'US30': 'US30', 'DJI30': 'US30', 'GER40': 'DE40', 'UK100': 'UK100'}
    mx = []
    for x in rec:
        t = pd.Timestamp(x['posted_ts'], unit='s', tz='UTC').tz_convert('Europe/London')
        a = SYM.get(x['symbol'], x['symbol'])
        if t.hour != 7 or a not in set(s.asset): continue
        mx.append({'asset': a, 'date': pd.Timestamp(t.date()), 'side': 1.0 if x['side'] == 'BUY' else -1.0, 'style': x.get('style'), 'hisR': (x.get('out') or {}).get('r')})
    mx = pd.DataFrame(mx).drop_duplicates(['asset', 'date'])
    j = mx.merge(s[['asset', 'date', 'sL', 'sD', 'yL', 'yD', 'upL', 'dnL', 'upD', 'dnD', 'cls']].reset_index(), on=['asset', 'date'], how='inner').set_index('index')
    out = {'signals': int(len(mx)), 'matched': int(len(j)), 'days': [str(j.date.min().date()) if len(j) else None, str(j.date.max().date()) if len(j) else None],
           'hisRecordedR': round(float(j.hisR.dropna().mean()), 3) if len(j) else None}
    for w in ('L', 'D'):
        ms = j.side; ours = np.sign(j[f's{w}'])
        out[w] = {'max': summ(j, w, ms), 'ours': summ(j, w, ours), 'agree': round(float((ms == ours).mean()), 3),
                  'whenAgree': summ(j[ms == ours], w, ms[ms == ours]), 'whenDisagree_max': summ(j[ms != ours], w, ms[ms != ours])}
    res['max'] = out
json.dump(res, open(f'{OUT}/session_results.json', 'w'), indent=1, default=str)
json.dump(live, open(f'{OUT}/session_weights.json', 'w'), indent=1)
for w in ('L', 'D'):
    m = res['models'][w]; print(f'\n== {w} ({"07:00->16:30" if w == "L" else "07:00->21:00"})')
    for k in ['all', 'inSample', 'placebo']: print(k, m[k])
    for k, v in m['byStrength'].items(): print(' ', k, v)
    for k, v in m['byClass'].items(): print(' ', k, v)
    for k, v in m['byYear'].items(): print(' ', k, v)
    print(' single', {k: (v['hit'], v['moveSigma']) for k, v in m['singleInputs'].items()})
if 'max' in res: print('\nMAX', json.dumps(res['max'], indent=1, default=str))
