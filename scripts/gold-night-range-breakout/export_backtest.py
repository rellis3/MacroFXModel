"""Export gold-night-range-breakout for gold-night-range-backtest.html.

Rebuilds every trade of each variant with full detail (times, prices, MAE/MFE, costs) using the same rules as run.py,
and asserts each variant's total R equals results.json (so the page shows exactly the banked numbers).
Writes analysis/output/gold-night-range-backtest/: meta.json, trades_<variant>.json, days_<year>.json (5-min candles).
"""
import json, math
from pathlib import Path
import numpy as np, pandas as pd

try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
RES = json.load(open(ROOT / 'analysis/output/gold-night-range-breakout/results.json'))
OUT = ROOT / 'analysis/output/gold-night-range-backtest'; OUT.mkdir(parents=True, exist_ok=True)
END = pd.Timestamp('2026-12-04', tz='UTC')

base = pd.read_parquet(ROOT / 'data/m1_bidask/gold_m1.parquet')
base['datetime'] = pd.to_datetime(base['time']).dt.tz_localize('UTC'); base = base.drop(columns='time').set_index('datetime')
fwd = pd.read_parquet(ROOT / 'data/m1_forward/gold_m1.parquet')
df = pd.concat([base[base.index < fwd.index[0]], fwd]).sort_index()
df = df[~df.index.duplicated()]; df = df[df.index < END]
T = df.index.tz_convert(None).values.astype('datetime64[m]').astype(np.int64)
MO, MH, ML, MC = df.open.values, df.high.values, df.low.values, df.close.values
BO, BL, BH = df.bid_o.values, df.bid_l.values, df.bid_h.values
AO, AH, AL = df.ask_o.values, df.ask_h.values, df.ask_l.values
HS = (df.ask_c.values - df.bid_c.values) / 2
LON = df.index.tz_convert('Europe/London')
LON_MIN = (LON.hour * 60 + LON.minute).values
LON_DATE = np.array(LON.date)

def mins(ts): return int(np.datetime64(ts.tz_convert(None), 'm').astype(np.int64))

def lon_m(idx, d):
    """London minutes from 00:00 London of trading date d (negative = the evening before)."""
    dd = (LON_DATE[idx] - d).days
    return int(LON_MIN[idx] + 1440 * dd)

def hhmm(m): m %= 1440; return f'{m // 60:02d}:{m % 60:02d}'

def day_windows(clock):
    out = []
    for d in pd.date_range('2016-10-25', '2026-12-03', freq='B', tz='UTC'):
        if clock == 'fixed':
            rs = d - pd.Timedelta(hours=6); lv = d + pd.Timedelta(hours=1); ex = d + pd.Timedelta(hours=14)
        else:
            ny = pd.Timestamp(d.date()).tz_localize('America/New_York')
            rs = (ny - pd.Timedelta(hours=10)).tz_convert('UTC'); lv = (ny - pd.Timedelta(hours=3)).tz_convert('UTC')
            ex = (ny + pd.Timedelta(hours=10)).tz_convert('UTC')
        r0, r1 = np.searchsorted(T, [mins(rs), mins(lv)]); w1 = np.searchsorted(T, mins(ex))
        if r1 - r0 < 100 or w1 - r1 < 300 or w1 >= len(T) or T[w1] - mins(ex) > 60:
            continue
        out.append((d.date(), r0, r1, r1, w1, w1))
    return out

def trade(side, lvl, i, xi, p, honest):
    """Same fill/stop/exit rules as run.py side_trade, with detail."""
    if side > 0:
        fill = AO[i] if MO[i] > lvl else lvl + HS[i]
        sl = fill * (1 - p); j0 = i if honest else i + 1
        hit = np.nonzero(BL[j0:xi] <= sl)[0]
        if hit.size:
            j = j0 + hit[0]; px = min(sl, BO[j]) if j > i else sl; oc = 'stop'; xj = j
        else:
            px = BO[xi]; oc = 'time'; xj = xi
        r = (px - fill) / (p * fill)
        seg_lo = BL[i:xj + 1].min() if oc == 'stop' else BL[i:xi].min()
        seg_hi = BH[i:xj + 1].max() if oc == 'stop' else BH[i:xi].max()
        mae = min((fill - seg_lo) / (p * fill), 1.0) if oc == 'stop' else max((fill - seg_lo) / (p * fill), 0)
        mfe = max((seg_hi - fill) / (p * fill), 0)
    else:
        fill = BO[i] if MO[i] < lvl else lvl - HS[i]
        sl = fill * (1 + p); j0 = i if honest else i + 1
        hit = np.nonzero(AH[j0:xi] >= sl)[0]
        if hit.size:
            j = j0 + hit[0]; px = max(sl, AO[j]) if j > i else sl; oc = 'stop'; xj = j
        else:
            px = AO[xi]; oc = 'time'; xj = xi
        r = (fill - px) / (p * fill)
        seg_hi = AH[i:xj + 1].max() if oc == 'stop' else AH[i:xi].max()
        seg_lo = AL[i:xj + 1].min() if oc == 'stop' else AL[i:xi].min()
        mae = min((seg_hi - fill) / (p * fill), 1.0) if oc == 'stop' else max((seg_hi - fill) / (p * fill), 0)
        mfe = max((fill - seg_lo) / (p * fill), 0)
    # gross: the same events valued at mid (entry and exit each move back by that bar's half-spread)
    e_mid = fill - side * HS[i]; x_mid = px + side * HS[xj]
    g = side * (x_mid - e_mid) / (p * fill)
    return dict(side=side, i=int(i), xj=int(xj), entry=float(fill), stop=float(sl), exit=float(px), oc=oc,
                r=float(r), gR=float(g), maeR=float(mae), mfeR=float(mfe), spread=float(2 * HS[i]))

def first_touch(cm, lvl, w0):
    k = np.searchsorted(cm, lvl)
    return w0 + k if k < cm.size else None

def day_trades(win, p, honest, mode):
    d, r0, r1, w0, w1, xi = win
    H = MH[r0:r1].max(); L = ML[r0:r1].min()
    cmh = np.maximum.accumulate(MH[w0:w1]); cml = -np.maximum.accumulate(-ML[w0:w1])
    iH = first_touch(cmh, H, w0); iL = first_touch(-cml, -L, w0)
    out = []
    if mode == 'both':
        if iH is not None: out.append(trade(1, H, iH, xi, p, honest))
        if iL is not None: out.append(trade(-1, L, iL, xi, p, honest))
    elif iH is None and iL is None:
        pass
    elif iL is None or (iH is not None and iH < iL):
        out.append(trade(1, H, iH, xi, p, honest))
    elif iH is None or iL < iH:
        out.append(trade(-1, L, iL, xi, p, honest))
    else:
        a, b = trade(1, H, iH, xi, p, honest), trade(-1, L, iL, xi, p, honest)
        t = a if a['r'] <= b['r'] else b; t['both_same_bar'] = True; out.append(t)
    for t in out:
        t.update(H=float(H), L=float(L), rs=lon_m(r0, d), lv=lon_m(w0, d), xe=lon_m(xi, d))
    return out

VARIANTS = [
    ('V0', 'Registered rule: fixed GMT+3 clock, stop 0.5%, one trade a day, honest fills', 'fixed', 0.005, True, 'oco', 'V0_honest'),
    ('V0opt', 'Same, optimistic fills (stop not checked in the fill minute)', 'fixed', 0.005, False, 'oco', 'V0_optimistic'),
    ('V2', 'Broker clock (New York + 7h, moves with daylight saving)', 'broker', 0.005, True, 'oco', 'V2_broker_clock'),
    ('V3', 'Stop 0.4% of price', 'fixed', 0.004, True, 'oco', 'V3_stop_0.4'),
    ('V4', "Stop 1.0% of price (the script's default)", 'fixed', 0.010, True, 'oco', 'V4_stop_1.0'),
    ('V1', 'Both orders stay live (up to two trades a day)', 'fixed', 0.005, True, 'both', 'V1_both_live'),
]
WINS = {'fixed': day_windows('fixed'), 'broker': day_windows('broker')}

# point-in-time range-width percentile (past 250 eligible days, fixed clock) for the width breakdown
wdict = {}
hist = []
for w in WINS['fixed']:
    H = MH[w[1]:w[2]].max(); L = ML[w[1]:w[2]].min(); wp = (H - L) / ((H + L) / 2) * 100
    past = hist[-250:]
    wdict[w[0]] = (float(np.mean(np.array(past) < wp)) if len(past) >= 60 else None)
    hist.append(wp)

meta_vars = []
for key, label, clock, p, honest, mode, rkey in VARIANTS:
    rows = []
    for w in WINS[clock]:
        d = w[0]
        for t in day_trades(w, p, honest, mode):
            sd = 'long' if t['side'] > 0 else 'short'
            fm, xm = lon_m(t['i'], d), lon_m(t['xj'], d)
            wp = (t['H'] - t['L']) / ((t['H'] + t['L']) / 2) * 100
            pc = wdict.get(d)
            rows.append(dict(id=f'{key}-{d}-{sd}', date=str(d), yr=d.year, mon=str(d)[:7], half='2016-20' if d.year <= 2020 else '2021-26',
                             side=sd, fill=hhmm(fm), fill_m=fm, exit_t=hhmm(xm), exit_m=xm, dur=int(T[t['xj']] - T[t['i']]),
                             rs_m=t['rs'], lv_m=t['lv'], xe_m=t['xe'], H=round(t['H'], 3), L=round(t['L'], 3), wPct=round(wp, 3),
                             wBucket=None if pc is None else ('narrow' if pc < 1 / 3 else 'medium' if pc < 2 / 3 else 'wide'),
                             entry=round(t['entry'], 3), stop=round(t['stop'], 3), exit=round(t['exit'], 3), oc=t['oc'],
                             risk=round(t['entry'] * p, 3), r=round(t['r'], 5), gR=round(t['gR'], 5), costR=round(t['gR'] - t['r'], 5),
                             maeR=round(t['maeR'], 4), mfeR=round(t['mfeR'], 4), spread=round(t['spread'], 3),
                             sameBar=bool(t.get('both_same_bar', False))))
    tot = sum(x['r'] for x in rows)
    want = RES[rkey]['sumR']
    assert abs(tot - want) < 0.01, (key, tot, want)
    print(key, len(rows), round(tot, 3), 'matches results.json', flush=True)
    json.dump(rows, open(OUT / f'trades_{key}.json', 'w'), separators=(',', ':'))
    s = RES[rkey]
    meta_vars.append(dict(key=key, label=label, stopPct=p * 100, registered=key == 'V0', n=len(rows),
                          mean=s['mean'], lo=s['lo'], hi=s['hi'], mde=s['mde'], h1=s['h1'], h2=s['h2'], long=s['long'], short=s['short']))

# drift baseline per day: long at the orders-live bar, same 0.5% stop, out at the exit bar (fixed clock)
drift = {}
for w in WINS['fixed']:
    d, r0, r1, w0, w1, xi = w
    fill = AO[w0]; sl = fill * 0.995; hit = np.nonzero(BL[w0:xi] <= sl)[0]
    px = (min(sl, BO[w0 + hit[0]]) if hit[0] > 0 else sl) if hit.size else BO[xi]
    drift[str(d)] = round(float((px - fill) / (0.005 * fill)), 4)

# 5-min candles per trading day: 17:00 UTC the evening before to 15:30 UTC (covers both clocks), London minutes
print('candles...', flush=True)
by_year = {}
for d in pd.date_range('2016-10-25', '2026-12-03', freq='B', tz='UTC'):
    a, b = np.searchsorted(T, [mins(d - pd.Timedelta(hours=7)), mins(d + pd.Timedelta(hours=15, minutes=30))])
    if b - a < 60: continue
    dd = d.date(); o0 = MO[a]; bars = []
    k = a
    while k < b:
        g = int(T[k] // 5 * 5); e = k
        while e < b and T[e] // 5 * 5 == g: e += 1
        q = lambda v: int(round((v - o0) * 100))
        bars.append([lon_m(k, dd), q(MO[k]), q(MH[k:e].max()), q(ML[k:e].min()), q(MC[e - 1])])
        k = e
    by_year.setdefault(dd.year, {})[str(dd)] = {'o': round(float(o0), 3), 't': 0.01, 'b': bars}
for y, v in by_year.items():
    json.dump(v, open(OUT / f'days_{y}.json', 'w'), separators=(',', ':'))

meta = dict(system='Gold night-range breakout (trader video, 2026-12-08)', instrument='Gold (XAU/USD, OANDA bid/ask M1)',
            start='2016-10-25', end=RES['data_end'][:10], verdict=RES['verdict'], gate=RES['gate'], placebo=RES['placebo'],
            components=RES['components'], positive_control=RES['positive_control'], drift_baseline=RES['drift_baseline'],
            variants=meta_vars, drift=drift, years=sorted(by_year),
            prereg='forge/GOLD_NIGHT_RANGE_BREAKOUT_PREREG.md', results='analysis/output/gold-night-range-breakout/RESULTS.md',
            seed=RES['seed'], ranAt=RES['ranAt'])
def clean(o):
    if isinstance(o, float): return None if math.isnan(o) or math.isinf(o) else o
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    if isinstance(o, list): return [clean(v) for v in o]
    return o
json.dump(clean(meta), open(OUT / 'meta.json', 'w'), separators=(',', ':'), allow_nan=False)
print('done', flush=True)
