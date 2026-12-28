"""yield-gap-shock-bidask (forge/YIELD_GAP_SHOCK_BIDASK_PREREG.md). Seed 20261228.

python scripts/yield-gap-shock-bidask/run.py <dataDir>
dataDir: prices.json (node scripts/midnight-daily-bias-backfill/fetch.mjs <dataDir>), y2.json (2y yields 2015-09 on: js/yield2y.js sources;
USD from FRED DGS2 with the Treasury file on top, GBP from the BoE GLC nominal spot archive, 2y column), rows.json
(DUMP_ROWS=<dataDir>/rows.json node scripts/midnight-daily-bias-backfill/run.mjs <dataDir>).
The panel, z-score, daily portfolio and bootstrap are scripts/macro-input-horizon-map/map.py, executed up to its scoring loop (as confirm.py does).
Fills: data/m1_bidask/<pair>_m1.parquet (OANDA M1 bid/ask; highs and lows of each side are the bar's own bid_h/bid_l/ask_h/ask_l columns).
"""
import json, os, sys
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '..', 'macro-input-horizon-map', 'map.py')).read().split('cells, mom =')[0]
G = {'__name__': 'map_prefix'}
exec(src, G)
SEED = 20261228
G['rng'] = np.random.default_rng(SEED)                      # this study's one seed drives the parent's boot()
d, daily, boot, px, COST_RT, NPLAC = G['d'], G['daily'], G['boot'], G['px'], G['COST_RT'], G['NPLAC']
rng = G['rng']
OUT = 'analysis/output/yield-gap-shock-bidask'
H, Q, FROM, LOCK_E, MID = 3, 1.5, '2016-11-01', '2026-08-22', '2021-09-30'
MAXLATE = 30                                                  # minutes after the target time a first bar may be

# the parent's A1 screen (confirm.py), unchanged
bad = {}
for p_, s in px.items():
    o = np.array([x['o'] for x in s]); r = np.diff(np.log(o))
    for i in range(20, len(r)):
        sdv = r[i - 20:i].std(ddof=1)
        if sdv > 0 and abs(r[i]) > 8 * sdv:
            bad.setdefault(p_, set()).add(i)
d['bad'] = [any((j in bad.get(p_, ())) for j in range(i, i + H)) for p_, i in zip(d.p, d.i)]

call = d[f'R{H}'].notna() & d.z_F5.notna() & (d.z_F5.abs() >= Q)
c = d[call & (d.D >= FROM) & (d[f'E{H}'] <= LOCK_E)].copy()
c['side'] = np.sign(c.z_F5); c['E'] = c[f'E{H}']; c['Ry'] = c[f'R{H}']

# ── fills from OANDA M1 bid/ask ──
fin = pd.read_parquet('data/costs/financing_daily.parquet'); fin['date'] = fin['date'].astype(str)
COLS = ['open', 'bid_o', 'bid_h', 'bid_l', 'ask_o', 'ask_h', 'ask_l']
parts = []
for p_, g in c.groupby('p'):
    m1 = pd.read_parquet(f'data/m1_bidask/{p_.lower()}_m1.parquet', columns=['time'] + COLS)
    lt = pd.to_datetime(m1.time).dt.tz_localize('UTC').dt.tz_convert('Europe/London')
    m1['ld'] = lt.dt.strftime('%Y-%m-%d'); m1['mod'] = lt.dt.hour * 60 + lt.dt.minute
    first = {}
    for tag, t0 in (('00', 0), ('07', 420)):
        x = m1[(m1['mod'] >= t0) & (m1['mod'] <= t0 + MAXLATE)].groupby('ld').first()   # first bar at or after the target, at most 30 min late
        first[tag] = x
    g = g.copy()
    for tag in ('00', '07'):
        e = first[tag].reindex(g.D.values); x = first[tag].reindex(g.E.values)
        for k in COLS:
            g[f'e{tag}_{k}'] = e[k].values; g[f'x{tag}_{k}'] = x[k].values
    f = fin[fin.instrument == f'{p_[:3]}_{p_[3:]}'].set_index('date')
    g['fl'] = f.long_pct.reindex(g.D.values).values; g['fs'] = f.short_pct.reindex(g.D.values).values
    parts.append(g); del m1
c = pd.concat(parts).sort_values(['D', 'p']).reset_index(drop=True)
den = c.sig * np.sqrt(H)
for tag in ('00', '07'):
    # honest: worst quote inside the entry and exit minutes; optimistic: the opening quotes
    c[f'L{tag}'] = np.log(c[f'x{tag}_bid_l'] / c[f'e{tag}_ask_h']) / den; c[f'S{tag}'] = -np.log(c[f'x{tag}_ask_h'] / c[f'e{tag}_bid_l']) / den
    c[f'Lo{tag}'] = np.log(c[f'x{tag}_bid_o'] / c[f'e{tag}_ask_o']) / den; c[f'So{tag}'] = -np.log(c[f'x{tag}_ask_o'] / c[f'e{tag}_bid_o']) / den
    c[f'M{tag}'] = np.log(c[f'x{tag}_open'] / c[f'e{tag}_open']) / den          # OANDA mid opens, long terms
nights = (pd.to_datetime(c.E) - pd.to_datetime(c.D)).dt.days
c['finL'] = c.fl / 100 * nights / 365 / den; c['finS'] = c.fs / 100 * nights / 365 / den
n_all = len(c); ok = c.L00.notna() & c.S00.notna()
dropped = {'calls': int(n_all), 'noBar': int((~ok).sum()), 'noBar07': int((c.L07.isna() | c.S07.isna()).sum()), 'noFinancing': int((c.fl.isna() | c.fs.isna())[ok].sum())}
c = c[ok].copy()
pick = lambda s, L, S: np.where(s > 0, L, S)
c['hon'] = pick(c.side, c.L00, c.S00); c['opt'] = pick(c.side, c.Lo00, c.So00); c['mid'] = c.side * c.M00; c['yah'] = c.side * c.Ry
c['finc'] = pick(c.side, c.finL, c.finS); c['honfin'] = c.hon + c.finc.fillna(0)
c['mir'] = pick(-c.side, c.L00, c.S00); c['hon07'] = pick(c.side, c.L07, c.S07)


def book(x, D):                                                # the parent's daily(): mean over the day's calls
    g = pd.DataFrame({'D': D, 'g': x}).groupby('D').g.mean(); return g.values


def stat(col, m, ci=True):
    x = c.loc[m, col].dropna(); b = book(x.values, c.loc[x.index, 'D'].values)
    o = {'calls': int(len(x)), 'days': int(len(b)), 'net': float(b.mean()), 'hit': float((x > 0).mean())}
    if ci:
        o['netCI'], o['pOneSided'] = boot(b, H)
    return o


scr = ~c.bad
res = {'honest': stat('hon', scr), 'honestUnscreened': stat('hon', scr | True), 'optimistic': stat('opt', scr), 'withFinancing': stat('honfin', scr),
       'mirror': stat('mir', scr), 'oandaMidGross': stat('mid', scr, ci=False), 'yahooGross': stat('yah', scr, ci=False), 'entry07honest': stat('hon07', scr)}
# placebo: random sides on the same calls and fills
cs = c[scr]; pl = np.array([book(pick(rng.choice([-1.0, 1.0], len(cs)), cs.L00.values, cs.S00.values), cs.D.values).mean() for _ in range(NPLAC)])
res['placebo'] = {'mean': float(pl.mean()), 'p95': float(np.quantile(pl, .95)), 'pctOfHonest': float((pl < res['honest']['net']).mean())}
res['halves'] = {'h1': stat('hon', scr & (c.D <= MID), ci=False), 'h2': stat('hon', scr & (c.D > MID), ci=False)}
res['parentSplit'] = {'2016-22': stat('hon', scr & (c.E <= '2022-12-31')), '2023-26': stat('hon', scr & (c.D >= '2023-01-01'))}
cost = (c.mid - c.hon)[scr]
res['cost'] = {'meanSigmaSqrtH': float(cost.mean()), 'medianSigmaSqrtH': float(cost.median()), 'roundTripDailySigmaMean': float(cost.mean() * np.sqrt(H)), 'roundTripDailySigmaMedian': float(cost.median() * np.sqrt(H)),
               'p90': float(cost.quantile(.9) * np.sqrt(H)), 'parentFlat': COST_RT, 'financingMean': float(c.finc[scr].mean()),
               'byWeekday': {str(k): round(float(v * np.sqrt(H)), 4) for k, v in cost.groupby(pd.to_datetime(c.D[scr]).dt.dayofweek).mean().items()}}
res['byYear'] = {y: round(float(v), 3) for y, v in c[scr].groupby(c.D.str[:4]).hon.mean().items()}
res['byPair'] = {p_: round(float(v), 3) for p_, v in c[scr].groupby('p').hon.mean().sort_values().items()}
res['bySide'] = {('long' if k > 0 else 'short'): round(float(v), 3) for k, v in c[scr].groupby('side').hon.mean().items()}
# control: the parent's own arithmetic on its OOS window, and OANDA mid against Yahoo
m = d[f'R{H}'].notna() & d.z_F5.notna() & (d.D >= '2023-01-01') & (d[f'E{H}'] <= LOCK_E)
z = d.loc[m, 'z_F5'].values; pos = np.where(np.abs(z) >= Q, np.sign(z), 0.0)
_, g_, n_ = daily(pos, d.loc[m, f'R{H}'].values, d.loc[m, 'D'].values, H)
corr = float(np.corrcoef(c.mid[scr], c.yah[scr])[0, 1])
res['control'] = {'parentOOSnet': float(n_.mean()), 'banked': 0.131, 'withinTol': bool(abs(n_.mean() - 0.131) <= 0.03), 'calls': int((pos != 0).sum()), 'corrOandaMidYahoo': corr, 'corrOk': bool(corr >= 0.95)}
res['control']['pass'] = res['control']['withinTol'] and res['control']['corrOk']
h = res['honest']; lo, hi = h['netCI']; mde = 2.8 * (hi - lo) / (2 * 1.96)
gates = {'ciLow': lo > 0, 'placebo': h['net'] > res['placebo']['p95'], 'bothHalves': res['halves']['h1']['net'] > 0 and res['halves']['h2']['net'] > 0, 'control': res['control']['pass']}
verdict = 'FAULT (control failed)' if not gates['control'] else 'VALIDATED' if all(gates.values()) and h['pOneSided'] <= 0.05 else ('UNDERPOWERED' if hi >= 0.05 and mde > 0.05 else 'NULL')
out = {'study': 'yield-gap-shock-bidask', 'seed': SEED, 'prereg': 'forge/YIELD_GAP_SHOCK_BIDASK_PREREG.md', 'window': [FROM, LOCK_E], 'rule': {'input': 'F5', 'h': H, 'q': Q},
       'dropped': dropped, 'screenedCalls': int((~scr).sum()), 'gates': gates, 'mde': mde, 'verdict': verdict, **res}
os.makedirs(OUT, exist_ok=True)
json.dump(out, open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
print(json.dumps({k: out[k] for k in ['verdict', 'gates', 'mde', 'dropped', 'screenedCalls', 'control', 'honest', 'optimistic', 'withFinancing', 'mirror', 'placebo', 'halves', 'parentSplit', 'oandaMidGross', 'yahooGross', 'entry07honest', 'cost', 'byYear', 'byPair', 'bySide']}, indent=1, default=float))
