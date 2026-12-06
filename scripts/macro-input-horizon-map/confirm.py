"""macro-input-horizon-map-confirm (forge/MACRO_INPUT_HORIZON_MAP_CONFIRM_PREREG.md). Seed 20261206.

python scripts/macro-input-horizon-map/confirm.py <dataDir>
dataDir: prices.json from 2004 (PERIOD1=1072915200 node scripts/midnight-daily-bias-backfill/fetch.mjs <dataDir>), y2.json from 2005,
rows.json (LOCK=2015-12-31 DUMP_ROWS=<dataDir>/rows.json node scripts/midnight-daily-bias-backfill/run.mjs <dataDir>).
Reuses map.py's panel, outcome, cost, daily-portfolio and bootstrap code unchanged (executed up to its scoring loop).
"""
import json, os, sys
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'map.py')).read().split('cells, mom =')[0]
G = {'__name__': 'map_prefix'}
exec(src, G)
d, daily, boot, rng, COST_RT, NPLAC = G['d'], G['daily'], G['boot'], G['rng'], G['COST_RT'], G['NPLAC']
px = G['px']
OUT = 'analysis/output/macro-input-horizon-map-confirm'
FROM, TO, MID = '2005-07-01', '2015-12-31', '2010-12-31'
CELLS = [('F5', 3, 1.5, 'primary'), ('L', 10, 1.0, 'secondary'), ('L', 20, 1.0, 'secondary')]

# A1 screen: pair-days whose midnight-to-midnight move exceeds 8 sigma_20 (bad prints)
bad = {}
for p_, s in px.items():
    o = np.array([x['o'] for x in s]); r = np.diff(np.log(o))
    for i in range(20, len(r)):
        sdv = r[i - 20:i].std(ddof=1)
        if sdv > 0 and abs(r[i]) > 8 * sdv:
            bad.setdefault(p_, set()).add(i)          # move from index i to i+1
d['badwin'] = False
for h in [3, 10, 20]:
    d[f'bad{h}'] = [any((j in bad.get(p_, ())) for j in range(i, i + h)) for p_, i in zip(d.p, d.i)]


def run(k, h, q, screen, frm=FROM, to=TO, placebo=True):
    m = d[f'R{h}'].notna() & d[f'z_{k}'].notna() & (d.D >= frm) & (d[f'E{h}'] <= to)
    if screen:
        m &= ~d[f'bad{h}']
    z = d.loc[m, f'z_{k}'].values; R = d.loc[m, f'R{h}'].values; D = d.loc[m, 'D'].values
    pos = np.where(np.abs(z) >= q, np.sign(z), 0.0)
    dates, g, n = daily(pos, R, D, h)
    out = {'days': int(len(dates)), 'calls': int((pos != 0).sum()), 'gross': float(g.mean()), 'net': float(n.mean()),
           'hit': float(((pos * R)[pos != 0] > 0).mean())}
    if placebo:
        ci, p = boot(n, h); out['netCI'], out['pOneSided'] = ci, p
        pl = np.array([daily(np.where(pos != 0, rng.choice([-1.0, 1.0], len(pos)), 0.0), R, D, h)[1].mean() for _ in range(NPLAC)])
        out['placeboMean'], out['placeboP95'] = float(pl.mean()), float(np.quantile(pl, .95))
    return out


res = []
for k, h, q, role in CELLS:
    c = {'id': f'macro-input-horizon-map-confirm-{k}-h{h}', 'input': k, 'h': h, 'q': q, 'role': role,
         'screened': run(k, h, q, True), 'unscreened': run(k, h, q, False),
         'half1': run(k, h, q, True, FROM, MID, placebo=False), 'half2': run(k, h, q, True, '2011-01-01', TO, placebo=False)}
    s = c['screened']
    c['gates'] = {'ciLow': s['netCI'][0] > 0, 'placebo': s['gross'] > s['placeboP95'], 'bothHalves': c['half1']['net'] > 0 and c['half2']['net'] > 0}
    # by year and by pair, descriptive
    m = d[f'R{h}'].notna() & d[f'z_{k}'].notna() & (d.D >= FROM) & (d[f'E{h}'] <= TO) & ~d[f'bad{h}'] & (d[f'z_{k}'].abs() >= q)
    x = d[m].assign(pr=lambda t: np.sign(t[f'z_{k}']) * t[f'R{h}'] - COST_RT / np.sqrt(h))
    c['byYear'] = {y: round(v, 3) for y, v in x.groupby(x.D.str[:4]).pr.mean().items()}
    c['byPair'] = {p_: round(v, 3) for p_, v in x.groupby('p').pr.mean().sort_values().items()}
    res.append(c)
# multiplicity: primary alone at 0.05; secondaries Holm over 2
prim = res[0]; prim['alpha'] = 0.05; prim['pass'] = all(prim['gates'].values()) and prim['screened']['pOneSided'] <= 0.05
sec = sorted(res[1:], key=lambda c: c['screened']['pOneSided'])
stop = False
for j, c in enumerate(sec):
    thr = 0.05 / (2 - j); ok = (not stop) and all(c['gates'].values()) and c['screened']['pOneSided'] <= thr
    if not ok: stop = True
    c['alpha'], c['pass'] = thr, ok
for c in res:
    lo, hi = c['screened']['netCI']; mde = 2.8 * (hi - lo) / (2 * 1.96); c['mde'] = mde
    c['verdict'] = 'VALIDATED' if c['pass'] else ('UNDERPOWERED' if hi >= 0.05 and mde > 0.05 else 'NULL')
    s, u = c['screened'], c['unscreened']
    print(f"{c['id']}: net {s['net']:+.4f} CI [{s['netCI'][0]:+.4f},{s['netCI'][1]:+.4f}] p {s['pOneSided']:.3f} gross {s['gross']:+.4f} plc95 {s['placeboP95']:+.4f} "
          f"hit {s['hit']:.3f} calls {s['calls']} days {s['days']} | unscreened {u['net']:+.4f} | halves {c['half1']['net']:+.4f} / {c['half2']['net']:+.4f} | gates {c['gates']} -> {c['verdict']}")
    print('   years', c['byYear']); print('   pairs', c['byPair'])
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'macro-input-horizon-map-confirm', 'seed': G['SEED'], 'prereg': 'forge/MACRO_INPUT_HORIZON_MAP_CONFIRM_PREREG.md',
           'window': [FROM, TO], 'screenedPairDays': {p_: len(v) for p_, v in bad.items()}, 'cells': res},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
