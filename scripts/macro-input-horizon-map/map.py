"""macro-input-horizon-map (forge/MACRO_INPUT_HORIZON_MAP_PREREG.md). Seed 20261206.

python scripts/macro-input-horizon-map/map.py <dataDir>
dataDir holds prices.json (scripts/midnight-daily-bias-backfill/fetch.mjs) and rows.json (the shared daily panel:
DUMP_ROWS=<dataDir>/rows.json node scripts/midnight-daily-bias-backfill/run.mjs <dataDir>).
Writes analysis/output/macro-input-horizon-map/results.json. Every rule below is the prereg's, unchanged.
"""
import json, os, sys
import numpy as np, pandas as pd

try:
    import psutil; p = psutil.Process()
    p.nice(psutil.BELOW_NORMAL_PRIORITY_CLASS if os.name == 'nt' else 10)
except Exception:
    pass

DIR = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = 'analysis/output/macro-input-horizon-map'
SEED, LOCK_END = 20261206, '2026-08-22'          # outcome may end at the 2026-08-22 midnight (= close of session 2026-08-21)
IS_END, OOS_FROM = '2022-12-31', '2023-01-01'
U_FROM = '2018-01-01'
HS, QS, INPUTS = [1, 2, 3, 5, 10, 20], [0.0, 0.5, 1.0, 1.5], ['F1', 'F5', 'S63', 'L', 'U']
COST_RT, B, NPLAC, BAR = 0.03, 2000, 500, 0.05
rng = np.random.default_rng(SEED)

px = json.load(open(os.path.join(DIR, 'prices.json')))
d = pd.DataFrame(json.load(open(os.path.join(DIR, 'rows.json'))))
d = d.rename(columns={'F': 'F1', 'S': 'S63'}).sort_values(['p', 'D']).reset_index(drop=True)

# h-day outcome from the same midnight snapshots, in sigma * sqrt(h); end date kept for the windows
for h in HS:
    r, e = [], []
    for p_, i, sg in zip(d.p, d.i, d.sig):
        s = px[p_]
        if i + h < len(s):
            r.append(np.log(s[i + h]['o'] / s[i]['o']) / (sg * np.sqrt(h))); e.append(s[i + h]['d'])
        else:
            r.append(np.nan); e.append(None)
    d[f'R{h}'], d[f'E{h}'] = r, e
# momentum: sign of the previous 20-day move (known at D)
d['MOM'] = [np.sign(np.log(px[p_][i]['o'] / px[p_][i - 20]['o'])) if i >= 20 else np.nan for p_, i in zip(d.p, d.i)]
# trailing standardisation per pair: sd of the previous 250 rows (>= 60), current row excluded
for k in INPUTS:
    sd = d.groupby('p')[k].transform(lambda s: s.shift(1).rolling(250, min_periods=60).std())
    d[f'z_{k}'] = d[k] / sd
d.loc[d.D < U_FROM, 'z_U'] = np.nan


def window(h, part, k):
    m = d[f'R{h}'].notna()
    if part == 'IS':
        m &= (d.D >= (U_FROM if k == 'U' else '2016-01-01')) & (d[f'E{h}'] <= IS_END)
    else:
        m &= (d.D >= OOS_FROM) & (d[f'E{h}'] <= LOCK_END)
    return m


def daily(pos, R, D, h):
    """per-day portfolio: mean over the day's active calls of pos*R - cost; returns (dates, gross, net)."""
    act = pos != 0
    f = pd.DataFrame({'D': D[act], 'g': (pos * R)[act]})
    g = f.groupby('D').g.mean()
    return g.index.values, g.values, g.values - COST_RT / np.sqrt(h)


def boot(x, h):
    n, blk = len(x), max(20, h)
    if n < blk * 2:
        return [np.nan, np.nan], np.nan
    nb = int(np.ceil(n / blk)); m = np.empty(B)
    for b in range(B):
        st = rng.integers(0, n, nb); idx = (st[:, None] + np.arange(blk)[None, :]).ravel()[:n] % n
        m[b] = x[idx].mean()
    return [float(np.quantile(m, .025)), float(np.quantile(m, .975))], float((m <= 0).mean())


def cell_stats(k, h, q, part, placebo=False):
    m = window(h, part, k) & d[f'z_{k}'].notna()
    z = d.loc[m, f'z_{k}'].values; R = d.loc[m, f'R{h}'].values; D = d.loc[m, 'D'].values
    pos = np.where(np.abs(z) >= q, np.sign(z), 0.0)
    if (pos != 0).sum() < 50:
        return None
    dates, g, n = daily(pos, R, D, h)
    out = {'days': int(len(dates)), 'calls': int((pos != 0).sum()), 'activeShare': round(float((pos != 0).mean()), 3),
           'gross': float(g.mean()), 'net': float(n.mean()), 'hit': float(((pos * R)[pos != 0] > 0).mean())}
    if placebo:
        ci, p = boot(n, h); out['netCI'], out['pOneSided'] = ci, p
        pl = []
        for _ in range(NPLAC):
            rp = np.where(pos != 0, rng.choice([-1.0, 1.0], len(pos)), 0.0)
            pl.append(daily(rp, R, D, h)[1].mean())
        pl = np.array(pl); out['placeboMean'], out['placeboP95'] = float(pl.mean()), float(np.quantile(pl, .95))
        out['placeboPct'] = float((pl < g.mean()).mean())
    return out


def momentum(h, part):
    m = window(h, part, 'L') & d.MOM.notna()
    pos = d.loc[m, 'MOM'].values; R = d.loc[m, f'R{h}'].values; D = d.loc[m, 'D'].values
    _, g, n = daily(pos, R, D, h)
    return {'gross': float(g.mean()), 'net': float(n.mean())}


cells, mom = [], {h: {'IS': momentum(h, 'IS'), 'OOS': momentum(h, 'OOS')} for h in HS}
for k in INPUTS:
    for h in HS:
        isq = {q: cell_stats(k, h, q, 'IS') for q in QS}
        ok = {q: v for q, v in isq.items() if v and v['days'] >= 100}
        q = max(ok, key=lambda q: ok[q]['net'])
        oos = cell_stats(k, h, q, 'OOS', placebo=True)
        desc = {str(qq): cell_stats(k, h, qq, 'OOS') for qq in QS}     # descriptive only: every q on OOS
        c = {'id': f'macro-input-horizon-map-{k}-h{h}', 'input': k, 'h': h, 'q': q, 'IS': isq[q], 'OOS': oos,
             'momentumOOSnet': mom[h]['OOS']['net'], 'descriptiveAllQ_OOS': desc}
        g = [oos['net'] >= BAR, oos['netCI'][0] > 0, oos['gross'] > oos['placeboP95'], oos['net'] > mom[h]['OOS']['net'], isq[q]['net'] > 0]
        c['gates'] = dict(zip(['bar', 'ciLow', 'placebo', 'momentum', 'IS'], g))
        cells.append(c)
        print(f"{k:4s} h{h:<2d} q{q:.1f} IS net {isq[q]['net']:+.4f} | OOS net {oos['net']:+.4f} CI [{oos['netCI'][0]:+.4f},{oos['netCI'][1]:+.4f}] "
              f"hit {oos['hit']:.3f} act {oos['activeShare']:.2f} plc95 {oos['placeboP95']:+.4f} pct {oos['placeboPct']:.2f} mom {mom[h]['OOS']['net']:+.4f} p {oos['pOneSided']:.3f} gates {sum(g)}/5", flush=True)

# Holm over the 30 OOS one-sided p-values
ps = sorted([(c['OOS']['pOneSided'], i) for i, c in enumerate(cells)])
mtests = len(ps); stop = False
for rank, (p, i) in enumerate(ps):
    thr = 0.05 / (mtests - rank)
    passed = (not stop) and p <= thr
    if not passed: stop = True
    cells[i]['holm'] = {'p': p, 'threshold': thr, 'pass': passed}
# power: MDE from the OOS bootstrap CI half-width (SE ~ halfwidth/1.96, MDE = 2.8 SE)
for c in cells:
    lo, hi = c['OOS']['netCI']; se = (hi - lo) / (2 * 1.96); c['mde'] = 2.8 * se
    allg = all(c['gates'].values()) and c['holm']['pass']
    c['verdict'] = 'VALIDATED' if allg else ('UNDERPOWERED' if c['mde'] > BAR else 'NULL')
    if not allg and c['IS']['net'] > 0 and c['OOS']['net'] > 0 and c['gates']['ciLow']:
        c['verdict'] = 'CONTEXT'
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'macro-input-horizon-map', 'seed': SEED, 'prereg': 'forge/MACRO_INPUT_HORIZON_MAP_PREREG.md', 'IS_end': IS_END,
           'OOS': [OOS_FROM, LOCK_END], 'bar': BAR, 'costRoundTripSigma': COST_RT, 'B': B, 'placeboDraws': NPLAC,
           'momentum': mom, 'cells': cells}, open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
print('verdicts', {v: sum(c['verdict'] == v for c in cells) for v in ['VALIDATED', 'CONTEXT', 'UNDERPOWERED', 'NULL']})
