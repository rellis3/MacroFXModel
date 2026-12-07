"""day-bias-replay step 7: replay the London-open rules (open.parquet from build_open.py, session.parquet, daily.parquet).

python scripts/day-bias-replay/open_replay.py <dataDir>
EXPLORATORY, rules fixed before the first run. No fitting: each rule's follow-or-fade side is chosen on 2016-2021 and scored 2022 to today.
  FH8   side = sign(08:00 - 07:00), enter 08:00          FH9  side = sign(09:00 - 07:00), enter 09:00
  US    side = sign(14:30 - 07:00), enter 14:30, day exit only
  BA    Asia-range break (armed 07:00, to 11:59), enter at the break      BO  07:00-07:59 range break (armed 08:00, to 11:59)
Exit 16:30 (L) or 21:00 (D); stop 0.5 / 1 sigma from entry, worst case (entry bar included); cost 0.03 sigma.
Writes analysis/output/day-bias-replay/open_results.json.
"""
import json, sys
import numpy as np, pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
DIR = sys.argv[1]; OUT = 'analysis/output/day-bias-replay'
SEED, B, BLK, COST = 20261207, 2000, 10, 0.03
rng = np.random.default_rng(SEED)
IDX = ('US500', 'NAS100', 'US30', 'US2000', 'DE40', 'UK100')
cls = lambda a: 'IDX' if a in IDX else 'METAL' if a == 'XAUUSD' else 'FX'
o = pd.read_parquet(f'{DIR}/open.parquet'); o['date'] = o.date.astype('datetime64[ns]')
s = pd.read_parquet(f'{DIR}/session.parquet')[['asset', 'date', 'p07', 'p1630', 'p21']]; s['date'] = s.date.astype('datetime64[ns]')
dl = pd.read_parquet(f'{DIR}/daily.parquet').sort_values(['asset', 'date']); dl['date'] = dl.date.astype('datetime64[ns]')
sig = pd.concat([pd.DataFrame({'asset': a, 'date': g.date, 'sig': np.log(g.o / g.o.shift(1)).rolling(20, min_periods=20).std()}) for a, g in dl.groupby('asset')])
d = o.merge(s, on=['asset', 'date']).merge(sig, on=['asset', 'date']).dropna(subset=['sig', 'p07', 'p1630', 'p21']).reset_index(drop=True)
d['cls'] = d.asset.map(cls)
print('rows', len(d), d.date.min().date(), d.date.max().date(), flush=True)
LN = np.log
# per rule: side, entry, path columns
RULES = {
    'FH8': (np.sign(d.p08 - d.p07), d.p08, 'hi{w}08', 'lo{w}08'),
    'FH9': (np.sign(d.p09 - d.p07), d.p09, 'hi{w}09', 'lo{w}09'),
    'US': (np.sign(d.p1430 - d.p07), d.p1430, 'hi{w}1430', 'lo{w}1430'),
    'BA': (d.Aside.astype(float), d.Apx, 'Ahi{w}', 'Alo{w}'),
    'BO': (d.Oside.astype(float), d.Opx, 'Ohi{w}', 'Olo{w}'),
}


def outcome(rule, w, follow, k):
    side, ent, hc, lc = RULES[rule]; side = side * follow
    ex = d.p1630 if w == 'L' else d.p21
    mv = LN(ex / ent) / d.sig; up = LN(d[hc.format(w=w)] / ent) / d.sig; dn = LN(d[lc.format(w=w)] / ent) / d.sig
    ok = (side != 0) & mv.notna() & up.notna()
    adverse = np.where(side > 0, -dn, up)
    R = pd.Series(np.where(adverse >= k, -1.0, side * mv / k) - COST / k, index=d.index)
    return ok, side, mv, R


def boot(x):
    x = x.values; n = len(x)
    if n < 2 * BLK: return [None, None]
    nb = int(np.ceil(n / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); m[b] = x[(st[:, None] + np.arange(BLK)).ravel()[:n] % n].mean()
    return [round(float(np.quantile(m, .025)), 4), round(float(np.quantile(m, .975)), 4)]


def summ(rule, w, follow, mask):
    out = {}
    for k in (0.5, 1.0):
        ok, side, mv, R = outcome(rule, w, follow, k); m = ok & mask
        if m.sum() < 20: return None
        out.update({'calls': int(m.sum()), 'hit': round(float((side[m] * mv[m] > 0).mean()), 4), 'moveSigma': round(float((side[m] * mv[m]).mean()), 4)})
        out[f'R{k}'] = round(float(R[m].mean()), 4); out[f'R{k}_CI'] = boot(R[m].groupby(d.date[m]).mean())
    return out


fit, oos = d.date <= '2021-12-31', d.date >= '2022-01-01'
res = {'rows': int(len(d)), 'rules': {}}
for rule in RULES:
    for w in ('L', 'D'):
        if rule == 'US' and w == 'L': continue
        f = summ(rule, w, 1, fit)
        follow = 1 if f['moveSigma'] > 0 else -1          # side chosen on 2016-2021
        r = {'follow': follow, 'fit': summ(rule, w, follow, fit), 'oos': summ(rule, w, follow, oos),
             'byClass': {c: summ(rule, w, follow, oos & (d.cls == c)) for c in ['FX', 'IDX', 'METAL']},
             'byYear': {str(y): summ(rule, w, follow, oos & (d.date.dt.year == y)) for y in range(2022, 2027)},
             'byClassFollow': {c: summ(rule, w, 1, d.cls == c) for c in ['FX', 'IDX', 'METAL']}}
        res['rules'][f'{rule}/{w}'] = r
json.dump(res, open(f'{OUT}/open_results.json', 'w'), indent=1, default=str)
F = lambda v: v and (v['calls'], v['hit'], v['moveSigma'], v['R1.0'], v['R1.0_CI'], v['R0.5'])
for k, r in res['rules'].items():
    print(f'\n== {k} follow={r["follow"]}  fit', F(r['fit']), '\n   OOS', F(r['oos']))
    for c, v in r['byClass'].items(): print('   ', c, F(v))
    for c, v in r['byYear'].items(): print('   ', c, F(v))
    print('   all-years follow by class', {c: v and (v['hit'], v['moveSigma']) for c, v in r['byClassFollow'].items()})
