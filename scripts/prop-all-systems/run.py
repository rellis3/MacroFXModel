"""prop-all-systems: every pass-1 system x firm x size, each against its zero-edge twin (forge/PROP_ALL_SYSTEMS_PREREG.md).

    python scripts/prop-all-systems/run.py [system-id ...]
    python scripts/prop-all-systems/run.py --pass2 [system-id ...]   (amendment A3: results_pass2.json; gate Holm joint with pass 1)

Writes analysis/output/prop-all-systems/results.json and toolkit/<id>.csv (+ _ZERO_EDGE) in C.OG's Date,Return %,MAE %
format at 1% risk per trade. Runs at below-normal priority (CLAUDE.md).
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

sys.path.insert(0, str(Path(__file__).resolve().parent))
from systems import SYSTEMS, EXCLUDED, ROOT  # noqa: E402
from systems2 import SYSTEMS2  # noqa: E402
from propsim import FIRMS, simulate  # noqa: E402

SEED = 20261214
SIZES = [0.1, 0.25, 0.5, 1.0, 2.0]
OUT = ROOT / 'analysis/output/prop-all-systems'
PLANT = 'cog-setup-a'


def daily(df, kind):
    """Trades -> one row per weekday (R units at 1R = 1): sum of results, sum of worst points; plus scale for no-stop."""
    df = df.dropna(subset=['R']).copy()
    df['mae'] = np.minimum(df['mae'].fillna(np.minimum(df.R, 0)), 0)
    df['mae'] = np.minimum(df['mae'], np.minimum(df.R, 0))
    scale = 1.0 / float(df.R.std()) if kind == 'nostop' else 1.0
    g = df.groupby('date').agg(R=('R', 'sum'), mae=('mae', 'sum'), n=('R', 'size'))
    cal = pd.bdate_range(g.index.min(), g.index.max()).strftime('%Y-%m-%d')
    g = g.reindex(cal, fill_value=0)
    return g, scale, df


def stationary_boot_mean(x, rng, B=2000, block=10):
    n = len(x)
    p = 1.0 / block
    out = np.empty(B)
    for b in range(B):
        idx = np.empty(n, int)
        i = rng.integers(n)
        for k in range(n):
            if k and rng.random() < p:
                i = rng.integers(n)
            idx[k] = i
            i = (i + 1) % n
        out[b] = x[idx].mean()
    return out


def holm(ps):
    order = np.argsort(ps)
    m = len(ps)
    adj = np.empty(m)
    run = 0.0
    for rank, i in enumerate(order):
        run = max(run, (m - rank) * ps[i])
        adj[i] = min(1.0, run)
    return adj


def cells(R, M, scale, sizes, firm, rng_key):
    out = {}
    for si, s in enumerate(sizes):
        r = R * scale * s / 100.0
        m = np.minimum(np.minimum(M * scale * s / 100.0, r), 0)
        mu = r.mean()
        rt = r - mu
        mt = np.minimum(np.minimum(m - mu, rt), 0)
        sysr = simulate(r, m, FIRMS[firm], np.random.default_rng([SEED, *rng_key, si, 0]))
        twin = simulate(rt, mt, FIRMS[firm], np.random.default_rng([SEED, *rng_key, si, 1]))
        out[str(s)] = {'system': sysr, 'twin': twin, 'ev_gap': sysr['ev'] - twin['ev']}
    return out


def main(only, pass2=False, merge=False):
    global SYSTEMS
    if pass2:
        SYSTEMS = SYSTEMS2
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'toolkit').mkdir(exist_ok=True)
    ids = [s for s in SYSTEMS if not only or s in only]
    res = {'seed': SEED, 'sizes': SIZES, 'firms': {k: {kk: v for kk, v in f.items() if kk != 'guard'} | {'guard': f['guard']}
                                                     for k, f in FIRMS.items()},
           'excluded': EXCLUDED, 'systems': {}}
    pvals = {}
    parts = OUT / 'pass2_parts'
    if merge:   # A3: systems run in separate processes; Holm and calls computed once over all parts
        for sid in SYSTEMS:
            e = json.load(open(parts / f'{sid}.json'))
            res['systems'][sid] = e
            pvals[sid] = e['p_one_sided']
        ids = []
    for k0, sid in enumerate(ids):
        # pass 2: random streams keyed by the system's fixed position in SYSTEMS2 (+1000), so a subset run gives the same numbers
        k = 1000 + list(SYSTEMS).index(sid) if pass2 else k0
        loader, kind, note = SYSTEMS[sid]
        trades = loader()
        g, scale, clean = daily(trades, kind)
        R, M = g.R.to_numpy(float), g.mae.to_numpy(float)
        x = R * scale
        boot = stationary_boot_mean(x, np.random.default_rng([SEED, k, 99]))
        p = float((boot <= 0).mean())
        pvals[sid] = p
        tk = g[g.n > 0]
        pd.DataFrame({'Date': tk.index, 'Return %': (tk.R * scale).round(4), 'MAE %': (np.minimum(np.minimum(tk.mae, tk.R), 0) * scale).round(4)}
                     ).to_csv(OUT / 'toolkit' / f'{sid}.csv', index=False)
        mu = (g.R * scale).mean()
        pd.DataFrame({'Date': g.index, 'Return %': (g.R * scale - mu).round(4),
                      'MAE %': np.minimum(np.minimum(g.mae * scale - mu, g.R * scale - mu), 0).round(4)}
                     ).to_csv(OUT / 'toolkit' / f'{sid}_ZERO_EDGE.csv', index=False)
        entry = {'kind': kind, 'note': note, 'trades': int(len(clean)), 'days': int(len(g)), 'trade_days': int((g.n > 0).sum()),
                 'from': g.index[0], 'to': g.index[-1], 'mae_stored': bool(trades['mae'].notna().mean() > 0.5),
                 'mean_trade': float(clean.R.mean() * scale), 'scale': scale,
                 'mean_daily': float(x.mean()), 'ci_daily': [float(np.percentile(boot, 2.5)), float(np.percentile(boot, 97.5))],
                 'p_one_sided': p, 'firms': {}}
        for fi, firm in enumerate(FIRMS):
            entry['firms'][firm] = cells(R, M, scale, SIZES, firm, (k, fi))
        res['systems'][sid] = entry
        if pass2:
            parts.mkdir(exist_ok=True)
            json.dump(entry, open(parts / f'{sid}.json', 'w'), indent=1, default=float)
        best = {f: max(entry['firms'][f].items(), key=lambda kv: kv[1]['system']['ev']) for f in FIRMS}
        print(f"{sid:28s} n={entry['trades']:6d} meanR={entry['mean_trade']:+.3f} p={p:.3f} | " +
              ' | '.join(f"{f} best {b[0]}%: funded {b[1]['system']['funded']:.0%} vs twin {b[1]['twin']['funded']:.0%}, "
                         f"EV {100 * b[1]['system']['ev']:+.2f}% vs {100 * b[1]['twin']['ev']:+.2f}%" for f, b in best.items()), flush=True)
    if pass2 and not merge:
        return
    # Holm across ranked systems, then the gate
    adj = dict(zip(pvals, holm(np.array(list(pvals.values()))))) if pvals else {}
    if pass2:
        # A3: the gate's Holm runs jointly over pass 1's ranked systems and pass 2's (pass 1 calls stay as banked)
        p1 = {('p1:' + k): v['p_one_sided'] for k, v in json.load(open(OUT / 'results.json'))['systems'].items()}
        allp = {**p1, **pvals}
        adj_all = dict(zip(allp, holm(np.array(list(allp.values())))))
        adj_own = adj
        adj = {k: adj_all[k] for k in pvals}
        res['holm'] = {'joint_with_pass1': len(allp), 'pass2_only': {k: float(v) for k, v in adj_own.items()}}
    for sid, e in res['systems'].items():
        e['p_holm'] = float(adj[sid])
        e['verdicts'] = {}
        for f in FIRMS:
            s, c = max(e['firms'][f].items(), key=lambda kv: kv[1]['system']['ev'])
            gate = c['ev_gap'] > 0 and e['ci_daily'][0] > 0 and e['p_holm'] < 0.05
            e['verdicts'][f] = {'best_size': float(s), 'ev': c['system']['ev'], 'ev_twin': c['twin']['ev'], 'ev_gap': c['ev_gap'],
                                'funded': c['system']['funded'], 'funded_twin': c['twin']['funded'],
                                'call': "doesn't pay" + (' (beats its twin)' if gate else '') if c['system']['ev'] <= 0 else ('pays from its edge' if gate else 'pays from the structure only')}
    # the mirror: a planted +0.1R per trade on one system's twin must lift the funded rate
    if PLANT in SYSTEMS and (not only or PLANT in only) and not pass2:
        g, scale, _ = daily(SYSTEMS[PLANT][0](), SYSTEMS[PLANT][1])
        R, M, n = g.R.to_numpy(float), g.mae.to_numpy(float), g.n.to_numpy(float)
        Rt = R - R.mean()
        Mt = np.minimum(np.minimum(M - R.mean(), Rt), 0)
        mirror = {}
        for f in FIRMS:
            a = simulate(Rt * 0.005, Mt * 0.005, FIRMS[f], np.random.default_rng([SEED, 7, 0]))['funded']
            b = simulate((Rt + 0.1 * n) * 0.005, np.minimum(Mt * 0.005, (Rt + 0.1 * n) * 0.005), FIRMS[f], np.random.default_rng([SEED, 7, 1]))['funded']
            mirror[f] = {'twin_funded': a, 'planted_funded': b, 'ok': b > a + 0.02}
        res['mirror'] = {'system': PLANT, 'size': 0.5, 'planted_R_per_trade': 0.1, **mirror}
        print('mirror', mirror)
    json.dump(res, open(OUT / ('results_pass2.json' if pass2 else 'results.json'), 'w'), indent=1, default=float)


if __name__ == '__main__':
    a = sys.argv[1:]
    main(set(x for x in a if not x.startswith('--')), pass2='--pass2' in a, merge='--merge' in a)
