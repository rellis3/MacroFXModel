"""gold-night-range-breakout: prereg forge/GOLD_NIGHT_RANGE_BREAKOUT_PREREG.md (seed 20261208).

Gold M1 bid/ask. Range = mid high/low of [range_start, live); buy stop at H, sell stop at L from `live`;
stop = p * entry; exit at the open of the first bar >= exit time. Output -> analysis/output/gold-night-range-breakout/.
"""
import json, sys, datetime as dt
from pathlib import Path
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'analysis/output/gold-night-range-breakout'; OUT.mkdir(parents=True, exist_ok=True)
SEED = 20261208; B = 2000; NPLACEBO = 200; BLOCK = 20
rng = np.random.default_rng(SEED)
END = pd.Timestamp('2026-12-04', tz='UTC')

# ---------- load + splice ----------
base = pd.read_parquet(ROOT / 'data/m1_bidask/gold_m1.parquet')
base['datetime'] = pd.to_datetime(base['time']).dt.tz_localize('UTC'); base = base.drop(columns='time').set_index('datetime')
fwd = pd.read_parquet(ROOT / 'data/m1_forward/gold_m1.parquet')
cut = fwd.index[0]
df = pd.concat([base[base.index < cut], fwd]).sort_index()
df = df[~df.index.duplicated()]; df = df[df.index < END]
T = df.index.tz_convert(None).values.astype('datetime64[m]').astype(np.int64)  # minutes since epoch
MO, MH, ML = df.open.values, df.high.values, df.low.values
BO, BL, BH_, BC = df.bid_o.values, df.bid_l.values, df.bid_h.values, df.bid_c.values
AO, AH, AL, AC = df.ask_o.values, df.ask_h.values, df.ask_l.values, df.ask_c.values
HS = (AC - BC) / 2
print('bars', len(df), df.index[0], df.index[-1], flush=True)

def mins(ts): return int(np.datetime64(ts.tz_convert(None), 'm').astype(np.int64))

# ---------- day windows ----------
def day_windows(clock):
    """Return list of (date, r0, r1, w0, w1, xi): index bounds of range [r0,r1), window [w0,w1), exit bar xi."""
    out, skipped = [], 0
    days = pd.date_range('2016-10-25', '2026-12-03', freq='B', tz='UTC')
    for d in days:
        if clock == 'fixed':
            rs = d - pd.Timedelta(hours=6); lv = d + pd.Timedelta(hours=1); ex = d + pd.Timedelta(hours=14)
        else:  # broker = New York + 7h
            ny = pd.Timestamp(d.date()).tz_localize('America/New_York')
            off = (ny.utcoffset().total_seconds() / 3600)  # -5 or -4
            # broker 21:00 D-1 = NY 14:00 D-1 ; broker 04:00 D = NY 21:00 D-1 ; broker 17:00 D = NY 10:00 D
            rs = (ny - pd.Timedelta(hours=10)).tz_convert('UTC'); lv = (ny - pd.Timedelta(hours=3)).tz_convert('UTC')
            ex = (ny + pd.Timedelta(hours=10)).tz_convert('UTC')
        r0, r1 = np.searchsorted(T, [mins(rs), mins(lv)])
        w1 = np.searchsorted(T, mins(ex))
        if r1 - r0 < 100 or w1 - r1 < 300 or w1 >= len(T) or T[w1] - mins(ex) > 60:
            skipped += 1; continue
        out.append((d.date(), r0, r1, r1, w1, w1))
    return out, skipped

# ---------- trade simulation ----------
def side_trade(side, lvl, i, xi, p, honest):
    """Entry triggered at bar i. Return R."""
    if side > 0:
        fill = AO[i] if MO[i] > lvl else lvl + HS[i]
        sl = fill * (1 - p); j0 = i if honest else i + 1
        hit = np.nonzero(BL[j0:xi] <= sl)[0]
        if hit.size:
            j = j0 + hit[0]; px = min(sl, BO[j]) if j > i else sl
        else:
            px = BO[xi]
        return (px - fill) / (p * fill)
    else:
        fill = BO[i] if MO[i] < lvl else lvl - HS[i]
        sl = fill * (1 + p); j0 = i if honest else i + 1
        hit = np.nonzero(AH[j0:xi] >= sl)[0]
        if hit.size:
            j = j0 + hit[0]; px = max(sl, AO[j]) if j > i else sl
        else:
            px = AO[xi]
        return (fill - px) / (p * fill)

def first_touch(cm, lvl, w0):
    k = np.searchsorted(cm, lvl)  # cm nondecreasing
    return w0 + k if k < cm.size else None

def run_day(win, H, L, p, honest, mode='oco'):
    """Returns (R, side, extra) ; R nan if no trade. extra for components: (beyond_at_exit, survived, gross_mid_R)."""
    _, r0, r1, w0, w1, xi = win
    cmh = np.maximum.accumulate(MH[w0:w1]); cml = -np.maximum.accumulate(-ML[w0:w1])
    iH = first_touch(cmh, H, w0); iL = first_touch(-cml, -L, w0)
    if mode == 'both':
        tot, n = 0.0, 0
        if iH is not None: tot += side_trade(1, H, iH, xi, p, honest); n += 1
        if iL is not None: tot += side_trade(-1, L, iL, xi, p, honest); n += 1
        return (tot if n else np.nan), n, None
    if iH is None and iL is None: return np.nan, 0, None
    if iL is None or (iH is not None and iH < iL): side, lvl, i = 1, H, iH
    elif iH is None or iL < iH: side, lvl, i = -1, L, iL
    else:
        rl = side_trade(1, H, iH, xi, p, honest); rs = side_trade(-1, L, iL, xi, p, honest)
        return (min(rl, rs), (1 if rl <= rs else -1), comps(1 if rl <= rs else -1, H if rl <= rs else L, iH, xi, p))
    return side_trade(side, lvl, i, xi, p, honest), side, comps(side, lvl, i, xi, p)

def comps(side, lvl, i, xi, p):
    beyond = (MO[xi] > lvl) if side > 0 else (MO[xi] < lvl)
    sl = lvl * (1 - side * p)
    if side > 0: hit = np.nonzero(ML[i:xi] <= sl)[0]
    else: hit = np.nonzero(MH[i:xi] >= sl)[0]
    surv = hit.size == 0
    px = MO[xi] if surv else sl
    gross = side * (px - lvl) / (p * lvl)
    return float(beyond), float(surv), float(gross)

# ---------- bootstrap ----------
def stat_boot(x, nb=B, block=BLOCK, seed=SEED):
    """stationary block bootstrap of nanmean over a daily series x (nan = no trade)."""
    r = np.random.default_rng(seed); n = len(x); q = 1 / block
    means = np.empty(nb)
    for b in range(nb):
        idx = np.empty(n, dtype=np.int64); k = 0
        while k < n:
            s = r.integers(n); L_ = min(r.geometric(q), n - k)
            idx[k:k + L_] = (s + np.arange(L_)) % n; k += L_
        means[b] = np.nanmean(x[idx])
    return float(np.nanmean(x)), float(np.percentile(means, 2.5)), float(np.percentile(means, 97.5)), float(np.std(means))

def summarize(days, R, sides):
    R = np.asarray(R, float); sides = np.asarray(sides)
    m, lo, hi, se = stat_boot(R)
    traded = ~np.isnan(R)
    yrs = np.array([d.year for d in days])
    half1 = yrs <= 2020
    out = dict(n=int(traded.sum()), days=len(R), mean=m, lo=lo, hi=hi, mde=2.8 * se,
               win=float(np.mean(R[traded] > 0)), sd=float(np.nanstd(R)), sumR=float(np.nansum(R)),
               h1=float(np.nanmean(R[half1])), h2=float(np.nanmean(R[~half1])),
               long=float(np.nanmean(np.where(sides == 1, R, np.nan))), n_long=int(np.sum(sides == 1)),
               short=float(np.nanmean(np.where(sides == -1, R, np.nan))), n_short=int(np.sum(sides == -1)))
    out['by_year'] = {int(y): [round(float(np.nanmean(R[yrs == y])), 3), int(np.sum(traded & (yrs == y))),
                               round(float(np.nanmean(np.where((yrs == y) & (sides == 1), R, np.nan))), 3),
                               round(float(np.nanmean(np.where((yrs == y) & (sides == -1), R, np.nan))), 3)] for y in np.unique(yrs)}
    # max drawdown in R (cumulative, 1R per trade)
    c = np.cumsum(np.nan_to_num(R)); out['maxDD_R'] = float(np.max(np.maximum.accumulate(c) - c))
    return out

def run_rule(wins, p=0.005, honest=True, mode='oco'):
    R, S, C = [], [], []
    for w in wins:
        H = MH[w[1]:w[2]].max(); L = ML[w[1]:w[2]].min()
        r, s, c = run_day(w, H, L, p, honest, mode)
        R.append(r); S.append(s if mode == 'oco' else 0); C.append(c)
    return R, S, C

res = {'id': 'gold-night-range-breakout', 'seed': SEED, 'B': B, 'ranAt': dt.datetime.utcnow().isoformat() + 'Z',
       'prereg': 'forge/GOLD_NIGHT_RANGE_BREAKOUT_PREREG.md', 'data_end': str(df.index[-1])}

# ---------- positive control (GBM) ----------
def gbm_control(wins, planted, nd=600, sub=5):
    r = np.random.default_rng(SEED + (1 if planted else 0))
    pick = r.choice(len(wins), size=min(nd, len(wins)), replace=False)
    Rs = []
    global MO, MH, ML, BO, BL, BH_, AO, AH, AL, HS
    saved = (MO, MH, ML, BO, BL, BH_, AO, AH, AL, HS)
    for k in pick:
        _, r0, r1, w0, w1, xi = wins[k]
        n = xi - r0 + 1
        lr = np.diff(np.log(saved[0][r0:xi + 2])); sig = np.std(lr[np.isfinite(lr)])
        steps = r.normal(0, sig / np.sqrt(sub), size=(n, sub))
        if planted:
            nw = xi - w0; mu = r.choice([-1, 1]) * 0.3 * sig * np.sqrt(nw) / nw / sub
            steps[(w0 - r0):, :] += mu
        path = saved[0][r0] * np.exp(np.cumsum(steps.ravel()) - 0.5 * 0 ) .reshape(n, sub)
        o = np.r_[saved[0][r0], path[:-1, -1]]; h = np.maximum(path.max(1), o); l = np.minimum(path.min(1), o)
        arr = lambda a: a
        # build local arrays in a fake index space
        MO_, MH_, ML_ = o, h, l
        MO, MH, ML, BO, BL, BH_, AO, AH, AL = MO_, MH_, ML_, MO_, ML_, MH_, MO_, MH_, ML_
        HS = np.zeros(n)
        w = (None, 0, w0 - r0, w0 - r0, xi - r0, xi - r0)
        H = MH[0:w0 - r0].max(); L = ML[0:w0 - r0].min()
        rr, _, _ = run_day(w, H, L, 0.005, True)
        Rs.append(rr)
        MO, MH, ML, BO, BL, BH_, AO, AH, AL, HS = saved
    Rs = np.array(Rs, float)
    m, lo, hi, _ = stat_boot(Rs, nb=500, block=1)
    return dict(n=int(np.sum(~np.isnan(Rs))), mean=m, lo=lo, hi=hi)

wins, skipped = day_windows('fixed')
print('days', len(wins), 'skipped', skipped, flush=True)
res['positive_control'] = {'known_zero': gbm_control(wins, False), 'planted': gbm_control(wins, True)}
print('pos control', res['positive_control'], flush=True)

# ---------- main + variants ----------
days = [w[0] for w in wins]
R0, S0, C0 = run_rule(wins, honest=True)
res['V0_honest'] = summarize(days, R0, S0)
Ro, So, _ = run_rule(wins, honest=False); res['V0_optimistic'] = summarize(days, Ro, So)
R1, _, _ = run_rule(wins, mode='both'); res['V1_both_live'] = summarize(days, R1, np.zeros(len(R1)))
w2, sk2 = day_windows('broker'); R2, S2, _ = run_rule(w2); res['V2_broker_clock'] = summarize([w[0] for w in w2], R2, S2)
R3, S3, _ = run_rule(wins, p=0.004); res['V3_stop_0.4'] = summarize(days, R3, S3)
R4, S4, _ = run_rule(wins, p=0.010); res['V4_stop_1.0'] = summarize(days, R4, S4)
print('V0', {k: v for k, v in res['V0_honest'].items() if k != 'by_year'}, flush=True)

# drift baseline (long / short at the live bar open)
def drift2(side, p=0.005):
    out = []
    for w in wins:
        _, r0, r1, w0, w1, xi = w
        if side > 0:
            fill = AO[w0]; sl = fill * (1 - p); hit = np.nonzero(BL[w0:xi] <= sl)[0]
            px = (min(sl, BO[w0 + hit[0]]) if hit[0] > 0 else sl) if hit.size else BO[xi]
            out.append((px - fill) / (p * fill))
        else:
            fill = BO[w0]; sl = fill * (1 + p); hit = np.nonzero(AH[w0:xi] >= sl)[0]
            px = (max(sl, AO[w0 + hit[0]]) if hit[0] > 0 else sl) if hit.size else AO[xi]
            out.append((fill - px) / (p * fill))
    return np.array(out)
DL, DS = drift2(1), drift2(-1)
yrs = np.array([d.year for d in days])
res['drift_baseline'] = {'long_all_days': float(DL.mean()), 'short_all_days': float(DS.mean()),
                         'long_on_breakout_long_days': float(np.mean(DL[np.array(S0) == 1])),
                         'short_on_breakout_short_days': float(np.mean(DS[np.array(S0) == -1])),
                         'long_by_year': {int(y): round(float(DL[yrs == y].mean()), 3) for y in np.unique(yrs)}}

# ---------- placebo boxes ----------
print('placebo...', flush=True)
PR = np.full((NPLACEBO, len(wins)), np.nan); PS = np.zeros((NPLACEBO, len(wins)))
PC = np.full((NPLACEBO, len(wins), 3), np.nan)
for k, w in enumerate(wins):
    _, r0, r1, w0, w1, xi = w
    H = MH[r0:r1].max(); L = ML[r0:r1].min(); W = H - L; p0 = MO[w0]
    # draw deltas with p0 inside shifted box: need L+d < p0 < H+d -> d in (p0-H, p0-L) intersect [-W/2, W/2]
    lo_, hi_ = max(-W / 2, p0 - H), min(W / 2, p0 - L)
    if hi_ <= lo_: continue
    ds = rng.uniform(lo_, hi_, NPLACEBO)
    for b, d in enumerate(ds):
        r, s, c = run_day(w, H + d, L + d, 0.005, True)
        PR[b, k] = r; PS[b, k] = s
        if c is not None: PC[b, k] = c
    if k % 500 == 0: print(' placebo day', k, flush=True)
pm = np.nanmean(PR, axis=1)
half1 = yrs <= 2020
real = res['V0_honest']
res['placebo'] = {'mean_of_means': float(pm.mean()), 'p95': float(np.percentile(pm, 95)), 'p5': float(np.percentile(pm, 5)),
                  'real_pctile': float(np.mean(pm < real['mean']) * 100),
                  'long': float(np.nanmean(np.where(PS == 1, PR, np.nan))), 'short': float(np.nanmean(np.where(PS == -1, PR, np.nan))),
                  'h1': float(np.nanmean(PR[:, half1])), 'h2': float(np.nanmean(PR[:, ~half1]))}

# ---------- components ----------
C = np.array([c if c is not None else (np.nan,) * 3 for c in C0], float)
names = ['beyond_level_at_exit', 'stop_survival', 'gross_mid_R']
comp = {}; pvals = []
for j, nm in enumerate(names):
    cell = {}
    for lab, mask in [('all', np.ones(len(wins), bool)), ('h1', half1), ('h2', ~half1)]:
        rv = float(np.nanmean(C[mask, j])); pv = np.nanmean(PC[:, mask, j], axis=1)
        cell[lab] = {'real': rv, 'placebo_mean': float(np.nanmean(pv)), 'pctile': float(np.mean(pv < rv) * 100)}
    p_two = 2 * min(np.mean(np.nanmean(PC[:, :, j], axis=1) >= cell['all']['real']), np.mean(np.nanmean(PC[:, :, j], axis=1) <= cell['all']['real']))
    cell['p_two'] = float(max(p_two, 1 / NPLACEBO)); pvals.append(cell['p_two']); comp[nm] = cell
# BH q=0.10
order = np.argsort(pvals); m_ = len(pvals); passed = set()
for rank, idx in enumerate(order, 1):
    if pvals[idx] <= 0.10 * rank / m_: passed = set(order[:rank])
for j, nm in enumerate(names):
    c = comp[nm]; same = np.sign(c['h1']['real'] - c['h1']['placebo_mean']) == np.sign(c['h2']['real'] - c['h2']['placebo_mean'])
    c['bh_pass'] = bool(j in passed); c['both_halves_same_side'] = bool(same)
res['components'] = comp

# ---------- gate ----------
g = dict(ci_excludes_0=real['lo'] > 0, beats_placebo95=real['mean'] > res['placebo']['p95'],
         both_halves=real['h1'] > 0 and real['h2'] > 0, short_nonneg=real['short'] >= 0)
res['gate'] = g
if all(g.values()): v = 'validated'
elif real['lo'] > 0: v = 'context'
elif real['mde'] <= 0.14: v = 'null'
else: v = 'underpowered'
res['verdict'] = v
json.dump(res, open(OUT / 'results.json', 'w'), indent=1, default=float)
pd.DataFrame({'date': days, 'R_honest': R0, 'side': S0, 'R_opt': Ro}).to_csv(OUT / 'trades_V0.csv', index=False)
print('VERDICT', v, g, flush=True)
