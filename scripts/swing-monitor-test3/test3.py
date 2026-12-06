"""swing-monitor-test3 (forge/SWING_MONITOR_TEST3_PREREG.md). Seed 20261206.

python -I scripts/swing-monitor-test3/test3.py <dataDir>
dataDir from scripts/swing-monitor-test3/fetch.sh + build_y2.py. Every rule below is the prereg's.
"""
import json, os, sys
import numpy as np, pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import yahoo, drivers, chg, zscore, price_frame, fx_frames, LOCK
try:
    import psutil; psutil.Process().nice(10)
except Exception:
    pass

DD = sys.argv[1]
OUT = 'analysis/output/swing-monitor-test3'
SEED, B, COST, BAR, BLK = 20261206, 2000, 0.03, 0.01, 20
rng = np.random.default_rng(SEED)
PER = {'fit': ('2020-01-01', LOCK), 'confirm': ('2005-01-01', '2019-12-31')}
HALVES = [('2005-01-01', '2011-12-31'), ('2012-01-01', '2019-12-31')]
CAPPED = ['BIAS0', 'BIAS05', 'SHOCK15', 'SHOCK20', 'COMB05_15', 'COMB0_20']
VARS = ['HOLD'] + CAPPED + ['DAILY0', 'DAILY05']

# ---------- instruments: (entry, class, sym, dates, o, bias z (side-adjusted), fast favour z (side-adjusted), q) ----------
INST = []
for p, f in fx_frames(DD).items():
    INST.append(('fx-f5', 'FX', p, f.d.values, f.o.values, zscore(f.F5.values), zscore(f.F1.values), 1.5, [3, 5, 10]))
DRV = drivers(DD)
ENT = {  # entry: (syms, input fn -> (value, fast), k side for the bias, k side for the fast driver)
    'metal-dxy20': (['GC', 'SI'], lambda Dts, o: (chg(*DRV['DXY'][:1], Dts, 1, 20), chg(*DRV['DXY'][:1], Dts, 1, 1)), -1, -1),
    'comm-be5': (['CL', 'HG'], lambda Dts, o: (chg(DRV['BE'][0], Dts, 2, 5), chg(DRV['BE'][0], Dts, 2, 1)), 1, 1),
    'comm-us2y63': (['CL', 'HG'], lambda Dts, o: (chg(DRV['US2Y'][0], Dts, 2, 63), chg(DRV['US2Y'][0], Dts, 2, 1)), -1, -1),
    'idx-netliq20': (['ES', 'NQ', 'YM', 'RTY', 'NIY'], lambda Dts, o: (chg(DRV['NETLIQ'][0], Dts, 2, 20), chg(DRV['VIX'][0], Dts, 1, 1)), 1, -1),
    'idx-mom21': (['ES', 'NQ', 'YM', 'RTY', 'NIY'], lambda Dts, o: (np.r_[np.full(21, np.nan), np.log(o[21:] / o[:-21])] if len(o) > 21 else np.full(len(o), np.nan), chg(DRV['VIX'][0], Dts, 1, 1)), 1, -1),
}
CLS = {'metal-dxy20': 'METAL', 'comm-be5': 'COMM', 'comm-us2y63': 'COMM', 'idx-netliq20': 'IDX', 'idx-mom21': 'IDX'}
for e, (syms, fn, kb, kf) in ENT.items():
    for s in syms:
        o = yahoo(os.path.join(DD, 'fut', f'{s}.json'), 'open'); o = o[o.index >= '2004-01-01']
        Dts = pd.to_datetime(pd.Series(o.index)); ov = o.values.astype(float)
        with np.errstate(all='ignore'):
            x, fx = fn(Dts, ov)
        INST.append((e, CLS[e], s, o.index.values, ov, kb * zscore(x), kf * zscore(fx), 1.0, [5, 10, 20]))


def trades(e, cls, sym, dates, o, bz, fz, q, HS):
    """identical trade list; each trade's exit day per variant/h. bz: side-adjusted bias z; fz: side-adjusted fast z (favour = s*fz)."""
    lr, sig, bad = price_frame(dates, o)
    n = len(o); armed = np.where(np.abs(np.nan_to_num(bz)) >= q, np.sign(np.nan_to_num(bz)), 0.0)
    rows = []
    for t in range(1, n - 1):
        s = armed[t]
        if s == 0 or armed[t - 1] == s or not (np.isfinite(sig[t]) and sig[t] > 0 and o[t] > 0): continue
        se = sig[t]
        ex = {}
        def first(cond, cap):
            for j in range(t + 1, min(t + cap, n - 1) + 1):
                if j == t + cap or cond(j): return j
            return None
        for h in HS:
            bias = lambda b: (lambda j: not np.isfinite(bz[j]) or s * bz[j] < b)
            shock = lambda k: (lambda j: (o[j] > 0 and o[j - 1] > 0 and s * np.log(o[j] / o[j - 1]) / se <= -k) or (np.isfinite(fz[j]) and s * fz[j] <= -k))
            ex[('HOLD', h)] = t + h if t + h <= n - 1 else None
            ex[('BIAS0', h)] = first(bias(0.0), h); ex[('BIAS05', h)] = first(bias(0.5), h)
            ex[('SHOCK15', h)] = first(shock(1.5), h); ex[('SHOCK20', h)] = first(shock(2.0), h)
            ex[('COMB05_15', h)] = first(lambda j: bias(0.5)(j) or shock(1.5)(j), h)
            ex[('COMB0_20', h)] = first(lambda j: bias(0.0)(j) or shock(2.0)(j), h)
        ex[('DAILY0', 0)] = first(lambda j: not np.isfinite(bz[j]) or s * bz[j] < 0.0, 60)
        ex[('DAILY05', 0)] = first(lambda j: not np.isfinite(bz[j]) or s * bz[j] < 0.5, 60)
        if any(v is None for v in ex.values()): continue
        last = max(ex.values())
        if bad[t + 1:last + 1].any() or (o[t:last + 1] <= 0).any(): continue
        path = s * np.log(o[t + 1:last + 1] / o[t:last]) / se          # daily P&L, day k = move into t+1+k
        rows.append({'entry': e, 'cls': cls, 'sym': sym, 'D': dates[t], 'last': dates[last], 't': t, 'path': path,
                     'dates': dates[t + 1:last + 1], 'ex': {k: v - t for k, v in ex.items()}})
    return rows


ALL = []
for ins in INST:
    ALL += trades(*ins)
print('trades', len(ALL), pd.Series([r['entry'] for r in ALL]).value_counts().to_dict(), flush=True)
CAL = {}
for i in INST: CAL.setdefault(i[0], set()).update(i[3])
CAL = {k: sorted(v) for k, v in CAL.items()}
NINST = pd.Series([i[0] for i in INST]).value_counts().to_dict()
HSE = {i[0]: i[8] for i in INST}


def key(v, h): return (v, 0) if v.startswith('DAILY') else (v, h)


def stats(rs, v, h, lo, hi):
    sel = [r for r in rs if lo <= r['D'] and r['last'] <= hi]
    if not sel: return None, sel
    k = key(v, h); n = np.array([r['ex'][k] for r in sel]); pnl = np.array([r['path'][:m].sum() for r, m in zip(sel, n)]) - COST
    return {'trades': len(sel), 'E': float(pnl.sum() / n.sum()), 'perTrade': float(pnl.mean()), 'days': float(n.mean()),
            'hit': float((pnl > 0).mean())}, sel


def series(sel, v, h, ninst):
    k = key(v, h); acc = {}
    for r in sel:
        m = r['ex'][k]
        for j in range(m):
            acc[r['dates'][j]] = acc.get(r['dates'][j], 0.0) + r['path'][j] - (COST if j == m - 1 else 0.0)
    s = pd.Series(acc).sort_index() / ninst
    return s


def sharpe_dd(sel, v, h, ninst, lo, hi):
    s = series(sel, v, h, ninst)
    cal = pd.Index(CAL[sel[0]['entry']]); cal = cal[(cal > lo) & (cal <= hi)]
    s = s.reindex(cal, fill_value=0.0)
    if len(s) < 50 or s.std() == 0: return None, None, None
    cum = s.cumsum(); dd = float((cum - cum.cummax()).min())
    yrs = (pd.Timestamp(hi) - pd.Timestamp(lo)).days / 365.25
    return float(s.mean() / s.std() * np.sqrt(252)), dd, float(len(sel) / yrs)


def paired(sel, v, h, lo, hi):
    """paired block bootstrap of dE = E(v) - E(HOLD-h) over entry dates."""
    days = sorted({r['D'] for r in sel}); pos = {d: i for i, d in enumerate(days)}; nd = len(days)
    P = {x: np.zeros(nd) for x in ['pv', 'nv', 'ph', 'nh']}
    for r in sel:
        i = pos[r['D']]; mv = r['ex'][key(v, h)]; mh = r['ex'][('HOLD', h)]
        P['pv'][i] += r['path'][:mv].sum() - COST; P['nv'][i] += mv
        P['ph'][i] += r['path'][:mh].sum() - COST; P['nh'][i] += mh
    d0 = P['pv'].sum() / P['nv'].sum() - P['ph'].sum() / P['nh'].sum()
    nb = int(np.ceil(nd / BLK)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, nd, nb); idx = (st[:, None] + np.arange(BLK)[None, :]).ravel()[:nd] % nd
        m[b] = P['pv'][idx].sum() / P['nv'][idx].sum() - P['ph'][idx].sum() / P['nh'][idx].sum()
    return float(d0), [float(np.quantile(m, .025)), float(np.quantile(m, .975))], float((m <= 0).mean())


def dE(sel, v, h):
    a = sum(r['path'][:r['ex'][key(v, h)]].sum() - COST for r in sel) / sum(r['ex'][key(v, h)] for r in sel)
    b_ = sum(r['path'][:r['ex'][('HOLD', h)]].sum() - COST for r in sel) / sum(r['ex'][('HOLD', h)] for r in sel)
    return float(a - b_)


cells = []
for e in ['fx-f5', 'metal-dxy20', 'comm-be5', 'comm-us2y63', 'idx-netliq20', 'idx-mom21']:
    rs = [r for r in ALL if r['entry'] == e]; ni = NINST[e]
    for h in HSE[e]:
        c = {'id': f'swing-monitor-test3-{e}-h{h}', 'entry': e, 'h': h, 'variants': {}}
        for pn, (lo, hi) in PER.items():
            for v in VARS:
                st, sel = stats(rs, v, h, lo, hi)
                if st is None: continue
                st['sharpe'], st['maxDD'], st['tradesPerYear'] = sharpe_dd(sel, v, h, ni, lo, hi)
                if v != 'HOLD': st['dE'] = dE(sel, v, h)
                c['variants'].setdefault(v, {})[pn] = st
        fit = {v: c['variants'][v]['fit']['E'] for v in VARS[1:] if 'fit' in c['variants'].get(v, {})}
        pick = max(fit, key=fit.get); c['pick'] = pick
        _, sel = stats(rs, pick, h, *PER['confirm'])
        d0, ci, p = paired(sel, pick, h, *PER['confirm'])
        halves = [dE([r for r in sel if lo <= r['D'] <= hi], pick, h) for lo, hi in HALVES]
        c['confirm'] = {'dE': d0, 'CI': ci, 'p': p, 'halves': halves, 'fitdE': c['variants'][pick]['fit']['dE'],
                        'sharpeHold': c['variants']['HOLD']['confirm']['sharpe'], 'sharpePick': c['variants'][pick]['confirm']['sharpe'],
                        'mde': 1.43 * (ci[1] - ci[0]) / 2}
        cells.append(c)
        print(f"{e:13s} h{h:<2d} pick {pick:9s} fit dE {c['confirm']['fitdE']:+.4f} | confirm dE {d0:+.4f} [{ci[0]:+.4f},{ci[1]:+.4f}] p {p:.3f} "
              f"halves {halves[0]:+.4f}/{halves[1]:+.4f} | E hold {c['variants']['HOLD']['confirm']['E']:+.4f} days {c['variants'][pick]['confirm']['days']:.1f}/{h}", flush=True)

ps = sorted([(c['confirm']['p'], i) for i, c in enumerate(cells)]); stop = False
for rk, (p, i) in enumerate(ps):
    thr = 0.05 / (len(ps) - rk); ok = (not stop) and p <= thr
    if not ok: stop = True
    cells[i]['holm'] = {'p': p, 'threshold': thr, 'pass': ok}
for c in cells:
    k = c['confirm']; lo, hi = k['CI']; h1, h2 = k['halves']
    if k['dE'] >= BAR and lo > 0 and h1 > 0 and h2 > 0 and k['fitdE'] > 0 and c['holm']['pass']: v = 'VALIDATED'
    elif lo > 0 and h1 > 0 and h2 > 0: v = 'CONTEXT'
    elif hi < 0 and h1 < 0 and h2 < 0: v = 'CONTEXT'; c['mirror'] = 'hold is better'
    elif k['mde'] > BAR: v = 'UNDERPOWERED'
    else: v = 'NULL'
    c['verdict'] = v
vs = [c['verdict'] for c in cells]
overall = 'VALIDATED' if 'VALIDATED' in vs else 'CONTEXT' if 'CONTEXT' in vs else 'UNDERPOWERED' if vs.count('UNDERPOWERED') > len(vs) / 2 else 'NULL'
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'swing-monitor-test3', 'seed': SEED, 'prereg': 'forge/SWING_MONITOR_TEST3_PREREG.md', 'periods': PER, 'B': B,
           'cost': COST, 'bar': BAR, 'overall': overall, 'verdicts': {x: vs.count(x) for x in set(vs)}, 'cells': cells},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
print('overall', overall, {x: vs.count(x) for x in set(vs)})
