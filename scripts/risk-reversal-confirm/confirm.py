"""risk-reversal-confirm (forge/RISK_REVERSAL_CONFIRM_PREREG.md). Seed 20261206.

python scripts/risk-reversal-confirm/confirm.py <panelDir> <driverDir>
panelDir: prices.json from 2004 + rows.json to 2019-12-31 (LOCK=2019-12-31 DUMP_ROWS=... run.mjs); driverDir: the
daily-driver files fetched from 2003. Executes scripts/swing-engine-gap-test/map.py up to its scoring code, so every
input, lag, exposure, outcome, cost, portfolio and bootstrap is the scored studies' own.
"""
import json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SW = os.path.join(HERE, '..', 'swing-engine-gap-test', 'map.py')
G = {'__name__': 'sw_prefix', '__file__': SW}
exec(open(SW).read().split('\n\ndef win(')[0], G)
d, daily, boot, rng, COST_RT, NPLAC, px = (G[k] for k in ['d', 'daily', 'boot', 'rng', 'COST_RT', 'NPLAC', 'px'])
OUT = 'analysis/output/risk-reversal-confirm'
FROM, TO, MID = '2005-07-01', '2019-12-31', '2012-06-30'
CELLS = [('VIX20-h40', 'VIX20', 40, 1.5, -1, 'primary'), ('SPX20-h40', 'SPX20', 40, 1.0, -1, 'secondary'),
         ('SPX20-h10', 'SPX20', 10, 1.0, -1, 'secondary'), ('VIX-d5-h5', 'VIX_d5', 5, 1.0, 1, 'secondary')]

bad = {}
for p_, s in px.items():
    o = np.array([x['o'] for x in s]); r = np.diff(np.log(o))
    for i in range(20, len(r)):
        sdv = r[i - 20:i].std(ddof=1)
        if sdv > 0 and abs(r[i]) > 8 * sdv: bad.setdefault(p_, set()).add(i)
for h in {c[2] for c in CELLS}:
    d[f'bad{h}'] = [any((j in bad.get(p_, ())) for j in range(i, i + h)) for p_, i in zip(d.p, d.i)]


def run(col, h, q, k, screen, frm=FROM, to=TO, placebo=True):
    m = d[f'R{h}'].notna() & d[f'z_{col}'].notna() & (d.D >= frm) & (d.D <= to) & (d[f'E{h}'] <= TO)
    if screen: m &= ~d[f'bad{h}']
    z = d.loc[m, f'z_{col}'].values; R = d.loc[m, f'R{h}'].values; D = d.loc[m, 'D'].values
    pos = k * np.where(np.abs(z) >= q, np.sign(z), 0.0)
    dates, g, n = daily(pos, R, D, h)
    out = {'days': int(len(dates)), 'calls': int((pos != 0).sum()), 'gross': float(g.mean()), 'net': float(n.mean()),
           'hit': float(((pos * R)[pos != 0] > 0).mean())}
    if placebo:
        ci, p = boot(n, h); out['netCI'], out['pOneSided'] = ci, p
        pl = np.array([daily(np.where(pos != 0, rng.choice([-1.0, 1.0], len(pos)), 0.0), R, D, h)[1].mean() for _ in range(NPLAC)])
        out['placeboMean'], out['placeboP95'] = float(pl.mean()), float(np.quantile(pl, .95))
        x = d.loc[m].assign(pr=pos * R - COST_RT / np.sqrt(h))[pos != 0]
        out['byYear'] = {y: round(v, 3) for y, v in x.groupby(x.D.str[:4]).pr.mean().items()}
        out['byPair'] = {p_: round(v, 3) for p_, v in x.groupby('p').pr.mean().sort_values().items()}
        out['activeDaysByYear'] = {y: int(v) for y, v in x.groupby(x.D.str[:4]).D.nunique().items()}
    return out


res = []
for cid, col, h, q, k, role in CELLS:
    c = {'id': f'risk-reversal-confirm-{cid}', 'cell': cid, 'input': col, 'h': h, 'q': q, 'k': k, 'role': role,
         'screened': run(col, h, q, k, True), 'unscreened': run(col, h, q, k, False),
         'half1': run(col, h, q, k, True, FROM, MID, False), 'half2': run(col, h, q, k, True, '2012-07-01', TO, False)}
    s = c['screened']
    c['gates'] = {'ciLow': s['netCI'][0] > 0, 'placebo': s['gross'] > s['placeboP95'], 'bothHalves': c['half1']['net'] > 0 and c['half2']['net'] > 0}
    res.append(c)
prim = res[0]; prim['alpha'] = 0.05; prim['pass'] = all(prim['gates'].values()) and prim['screened']['pOneSided'] <= 0.05
sec = sorted(res[1:], key=lambda c: c['screened']['pOneSided']); stop = False
for j, c in enumerate(sec):
    thr = 0.05 / (3 - j); ok = (not stop) and all(c['gates'].values()) and c['screened']['pOneSided'] <= thr
    if not ok: stop = True
    c['alpha'], c['pass'] = thr, ok
for c in res:
    lo, hi = c['screened']['netCI']; c['mde'] = 2.8 * (hi - lo) / (2 * 1.96)
    c['verdict'] = 'VALIDATED' if c['pass'] else ('UNDERPOWERED' if hi >= 0.05 and c['mde'] > 0.05 else 'NULL')
    s, u = c['screened'], c['unscreened']
    print(f"{c['id']}: net {s['net']:+.4f} [{s['netCI'][0]:+.4f},{s['netCI'][1]:+.4f}] p {s['pOneSided']:.3f} gross {s['gross']:+.4f} plc95 {s['placeboP95']:+.4f} plcMean {s['placeboMean']:+.4f} "
          f"hit {s['hit']:.3f} calls {s['calls']} days {s['days']} | unscr {u['net']:+.4f} | halves {c['half1']['net']:+.4f}/{c['half2']['net']:+.4f} | {c['gates']} mde {c['mde']:.3f} -> {c['verdict']}")
    print('   years', s['byYear']); print('   active', s['activeDaysByYear']); print('   pairs', s['byPair'])
os.makedirs(OUT, exist_ok=True)
json.dump({'study': 'risk-reversal-confirm', 'seed': 20261206, 'prereg': 'forge/RISK_REVERSAL_CONFIRM_PREREG.md', 'window': [FROM, TO],
           'screenedPairDays': {p_: len(v) for p_, v in bad.items()}, 'cells': res},
          open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=float)
