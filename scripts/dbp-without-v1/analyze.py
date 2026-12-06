"""dbp-without-v1 step 3: the registered statistics (forge/DBP_WITHOUT_V1_PREREG.md) from rows.csv.gz and h2h.json.
    python -X utf8 scripts/dbp-without-v1/analyze.py [--no-pack]
Writes analysis/output/dbp-without-v1/results.json (every number quoted in RESULTS.md) and the evidence pack.
Seed 20261117 (js/deskBiasH2H.js SEED), B = 2000 day-cluster resamples.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'analysis' / 'output' / 'dbp-without-v1'
SEED, B, NPLACEBO, BAR = 20261117, 2000, 500, 0.05
HALF = '2018-05-25'
GROUP = {m: 'fx' for m in ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'NZDUSD', 'USDCAD', 'USDCHF', 'GBPJPY', 'EURJPY']}
GROUP.update({'GOLD': 'gold', 'NQ': 'idx', 'SPX500': 'idx', 'US30': 'idx'})
LON = 'Europe/London'


def load():
    r = pd.read_csv(OUT / 'rows.csv.gz')
    r['group'] = r['market'].map(GROUP)
    for c in ['A', 'B', 'C']:
        r[c] = r[c].fillna(0).astype(int)
    r['mside'] = r['mside'].fillna(0).astype(int)
    r['sside'] = r['sside'].fillna(0).astype(int)
    return r


def end_times(r):
    """Outcome end times (ms UTC): 21:00 London on D and 07:00 London on the next weekday."""
    d = pd.to_datetime(r['date'])
    nxt = d + pd.offsets.BDay(1)
    loc = lambda x, h: (x + pd.Timedelta(hours=h)).dt.tz_localize(LON).dt.tz_convert('UTC').astype('int64') // 10**6
    return loc(d, 21), loc(nxt, 7)


def add_b0(r):
    """Point-in-time B0: share of up-moves over the previous <= 750 outcomes (same market, target) whose end < T; >= 250 needed."""
    r['end_d21'], r['end_n07'] = end_times(r)
    for t in ('d21', 'n07'):
        r[f'b0_{t}'] = 0.5
        for m, g in r.groupby('market'):
            v = g[g[f'{t}_y'].notna()].sort_values(f'end_{t}')
            ends, ys = v[f'end_{t}'].to_numpy(), v[f'{t}_y'].to_numpy().astype(float)
            cs = np.concatenate([[0], np.cumsum(ys)])
            k = np.searchsorted(ends, g['T'].to_numpy(), side='left')       # outcomes ending strictly before T
            lo = np.maximum(0, k - 750)
            n = k - lo
            p = np.where(n >= 250, (cs[k] - cs[lo]) / np.maximum(n, 1), 0.5)
            r.loc[g.index, f'b0_{t}'] = p
    return r


def arm_cols(r, arm):
    s = r[arm]
    out = pd.DataFrame(index=r.index)
    for t in ('d21', 'n07'):
        y = r[f'{t}_y']
        out[f'hit_{t}'] = np.where(s > 0, y, 1 - y)
        out[f'exc_{t}'] = out[f'hit_{t}'] - np.where(s > 0, r[f'b0_{t}'], 1 - r[f'b0_{t}'])
        out.loc[y.isna(), [f'hit_{t}', f'exc_{t}']] = np.nan
    out['Rnet'] = r[f'{arm}_Rnet']
    out['R'] = r[f'{arm}_R']
    return out


# ── day-cluster bootstrap of a difference of group means (vectorised on per-day sums) ─────────────────────────
def day_matrix(dates, n_days, rng, b=B, block=1):
    """b x n_days resample counts. block=1: day clusters; block>1: moving blocks of `block` consecutive days."""
    if block == 1:
        idx = rng.integers(0, n_days, size=(b, n_days))
    else:
        nb = math.ceil(n_days / block)
        starts = rng.integers(0, n_days - block + 1, size=(b, nb))
        idx = (starts[:, :, None] + np.arange(block)[None, None, :]).reshape(b, -1)[:, :n_days]
    W = np.zeros((b, n_days), dtype=np.float32)
    for i in range(b):
        W[i] = np.bincount(idx[i], minlength=n_days)
    return W


class Boot:
    def __init__(self, r, rng, block=1):
        self.days = np.sort(r['date'].unique())
        self.pos = {d: i for i, d in enumerate(self.days)}
        self.W = day_matrix(None, len(self.days), rng, block=block)

    def sums(self, df, col):
        v = df[col]
        ok = v.notna()
        di = df.loc[ok, 'date'].map(self.pos).to_numpy()
        S = np.bincount(di, weights=v[ok].to_numpy(dtype=float), minlength=len(self.days))
        N = np.bincount(di, minlength=len(self.days)).astype(float)
        return S, N

    def mean(self, df, col):
        S, N = self.sums(df, col)
        est = S.sum() / N.sum() if N.sum() else np.nan
        bs = (self.W @ S) / np.maximum(self.W @ N, 1e-9)
        return est, bs

    def diff(self, a, b, col):
        ea, ba = self.mean(a, col)
        eb, bb = self.mean(b, col)
        return ea - eb, ba - bb


def ci(est, bs):
    lo, hi = np.nanpercentile(bs, [2.5, 97.5])
    se = float(np.nanstd(bs, ddof=1))
    return {'est': round(float(est), 4), 'ci': [round(float(lo), 4), round(float(hi), 4)], 'se': round(se, 4)}


def p_from_ci(c):
    se = (c['ci'][1] - c['ci'][0]) / (2 * 1.96)
    if not se or not np.isfinite(se):
        return 1.0
    z = abs(c['est']) / se
    return float(math.erfc(z / math.sqrt(2)))


def bh(ps, q=0.10):
    ps = np.asarray(ps)
    n = len(ps)
    o = np.argsort(ps)
    thr = q * (np.arange(1, n + 1)) / n
    passed = ps[o] <= thr
    k = np.max(np.where(passed)[0]) + 1 if passed.any() else 0
    out = np.zeros(n, dtype=bool)
    out[o[:k]] = True
    return out


def verdict(c, gate_ok=None):
    if gate_ok:
        return 'VALIDATED'
    return 'NULL' if c['ci'][1] < BAR else 'UNDERPOWERED'


def relation(r):
    rel = np.where(r['mside'] == r['B'], 'agree', np.where(r['mside'] == -r['B'], 'disagree', 'none'))
    return pd.Series(np.where(r['B'] != 0, rel, ''), index=r.index)


def main():
    rng = np.random.default_rng(SEED)
    r = add_b0(load())
    r['rel'] = relation(r)
    boot = Boot(r, rng)
    boot21 = Boot(r, np.random.default_rng(SEED), block=21)
    res = {'seed': SEED, 'B': B, 'bar': BAR, 'half_split': HALF, 'n_rows': int(len(r)), 'n_days': int(r['date'].nunique()),
           'first': str(r['date'].min()), 'last': str(r['date'].max())}
    res['event_states'] = r['event'].fillna('none').value_counts().to_dict()
    res['b0_mean'] = {t: round(float(r[f'b0_{t}'].mean()), 4) for t in ('d21', 'n07')}
    # sanity: A's called rows are exactly B's agree rows
    res['check_A_equals_agree'] = {'A_called': int((r['A'] != 0).sum()), 'B_agree': int((r['rel'] == 'agree').sum()),
                                   'same_rows_same_side': bool(((r['A'] != 0) == (r['rel'] == 'agree')).all() and (r.loc[r['A'] != 0, 'A'] == r.loc[r['A'] != 0, 'B']).all())}
    res['unresolved'] = {arm: {'called': int((r[arm] != 0).sum()), 'no_trade': int(((r[arm] != 0) & r[f'{arm}_Rnet'].isna()).sum()),
                               'no_d21': int(((r[arm] != 0) & r['d21_y'].isna()).sum())} for arm in 'ABC'}
    groups = {'pooled': r.index, 'fx': r.index[r['group'] == 'fx'], 'gold': r.index[r['group'] == 'gold'], 'idx': r.index[r['group'] == 'idx']}

    # ── per arm, descriptive (hit vs B0, net R per call) ──
    arms = {}
    for arm in 'ABC':
        X = pd.concat([r[['date', 'market', 'group', arm]], arm_cols(r, arm)], axis=1)
        arms[arm] = {}
        for g, ix in groups.items():
            sub = X.loc[ix][X.loc[ix, arm] != 0]
            cell = {'n': int(len(sub)), 'share_of_market_days': round(len(sub) / max(len(ix), 1), 4)}
            for col in ('hit_d21', 'exc_d21', 'hit_n07', 'exc_n07', 'Rnet', 'R'):
                cell[col] = ci(*boot.mean(sub, col))
            arms[arm][g] = cell
    res['arms'] = arms

    # ── PRIMARY: B's called rows split by V1 relation ──
    XB = pd.concat([r[['date', 'market', 'group', 'B', 'rel', 'mscore', 'mside', 'crowded', 'regSupB']], arm_cols(r, 'B')], axis=1)
    XB = XB[XB['B'] != 0]
    prim, disagg = {}, []
    for g, ix in groups.items():
        sub = XB[XB.index.isin(ix)]
        cell = {'by_relation': {}}
        for rel in ('agree', 'disagree', 'none'):
            s = sub[sub['rel'] == rel]
            cell['by_relation'][rel] = {'n': int(len(s)), **{col: ci(*boot.mean(s, col)) for col in ('hit_d21', 'exc_d21', 'exc_n07', 'Rnet', 'R')}}
        A_, D_, N_ = (sub[sub['rel'] == k] for k in ('agree', 'disagree', 'none'))
        cell['delta_Rnet_agree_minus_disagree'] = ci(*boot.diff(A_, D_, 'Rnet'))
        cell['delta_Rnet_agree_minus_none'] = ci(*boot.diff(A_, N_, 'Rnet'))
        cell['delta_exc_d21_agree_minus_disagree'] = ci(*boot.diff(A_, D_, 'exc_d21'))
        cell['delta_exc_d21_agree_minus_none'] = ci(*boot.diff(A_, N_, 'exc_d21'))
        cell['delta_exc_n07_agree_minus_disagree'] = ci(*boot.diff(A_, D_, 'exc_n07'))
        cell['delta_Rnet_block21'] = ci(*boot21.diff(A_, D_, 'Rnet'))
        cell['mde_delta'] = round(2.8 * cell['delta_Rnet_agree_minus_disagree']['se'], 4)
        # halves
        cell['halves'] = {}
        for h, mask in (('H1', sub['date'] < HALF), ('H2', sub['date'] >= HALF)):
            s = sub[mask]
            cell['halves'][h] = ci(*boot.diff(s[s['rel'] == 'agree'], s[s['rel'] == 'disagree'], 'Rnet'))
        prim[g] = cell
        for k in ('delta_Rnet_agree_minus_disagree', 'delta_Rnet_agree_minus_none', 'delta_exc_d21_agree_minus_disagree', 'delta_exc_d21_agree_minus_none'):
            if g != 'pooled' or k != 'delta_Rnet_agree_minus_disagree':
                disagg.append({'cell': f'H1 {g} {k}', **cell[k]})
    res['primary'] = prim

    # ── placebo: V1 macro sides moved in 21-weekday blocks (same move for every market) ──
    days = np.sort(r['date'].unique())
    nd = len(days)
    pos = pd.Series(np.arange(nd), index=days)
    MS = r.pivot(index='date', columns='market', values='mside').reindex(days).fillna(0).astype(int)
    bidx = r.loc[r['B'] != 0]
    di, mk = bidx['date'].map(pos).to_numpy(), bidx['market'].to_numpy()
    mcol = {m: i for i, m in enumerate(MS.columns)}
    mi = np.array([mcol[m] for m in mk])
    msarr = MS.to_numpy()
    bside, rnet = bidx['B'].to_numpy(), bidx['B_Rnet'].to_numpy()
    ok = np.isfinite(rnet)
    prng = np.random.default_rng(SEED + 1)
    blocks = [np.arange(i, min(i + 21, nd)) for i in range(0, nd, 21)]
    plc = []
    for _ in range(NPLACEBO):
        order = np.concatenate([blocks[k] for k in prng.permutation(len(blocks))])
        sh = msarr[order[di], mi]
        ag, dg = ok & (sh == bside), ok & (sh == -bside)
        plc.append(rnet[ag].mean() - rnet[dg].mean())
    plc = np.asarray(plc)
    real = prim['pooled']['delta_Rnet_agree_minus_disagree']['est']
    res['placebo'] = {'n': NPLACEBO, 'mean': round(float(plc.mean()), 4), 'p2_5': round(float(np.percentile(plc, 2.5)), 4),
                      'p95': round(float(np.percentile(plc, 95)), 4), 'p97_5': round(float(np.percentile(plc, 97.5)), 4),
                      'real': real, 'real_percentile': round(float((plc < real).mean() * 100), 1)}

    # ── the gate ──
    P = prim['pooled']
    gate = {'1_ci_excludes_0_positive': P['delta_Rnet_agree_minus_disagree']['ci'][0] > 0,
            '2_agree_beats_none': P['delta_Rnet_agree_minus_none']['est'] > 0,
            '3_both_halves_positive': all(P['halves'][h]['est'] > 0 for h in ('H1', 'H2')),
            '4_above_placebo_p95': real > res['placebo']['p95'],
            '5_hit_excess_diff_positive': P['delta_exc_d21_agree_minus_disagree']['est'] > 0}
    gate['all'] = all(gate.values())
    gate['mirror_harmful'] = P['delta_Rnet_agree_minus_disagree']['ci'][1] < 0
    res['gate'] = gate
    res['verdict_primary'] = verdict(P['delta_Rnet_agree_minus_disagree'], gate['all'])
    res['verdict_by_group'] = {g: verdict(prim[g]['delta_Rnet_agree_minus_disagree']) for g in ('fx', 'gold', 'idx')}

    # ── S2: conviction bumps on B's rows ──
    bumps = {}
    for g, ix in groups.items():
        sub = XB[XB.index.isin(ix)]
        ag = sub[sub['rel'] == 'agree']
        strong = ag['mscore'].abs() >= 0.8
        cr = sub['crowded'].fillna(0).astype(float) == sub['B']
        cell = {'strong_vs_weak_agree': {'n': [int(strong.sum()), int((~strong).sum())], 'Rnet': ci(*boot.diff(ag[strong], ag[~strong], 'Rnet')), 'exc_d21': ci(*boot.diff(ag[strong], ag[~strong], 'exc_d21'))},
                'regime_supports_vs_not': {'n': [int((sub['regSupB'] == 1).sum()), int((sub['regSupB'] == 0).sum())], 'Rnet': ci(*boot.diff(sub[sub['regSupB'] == 1], sub[sub['regSupB'] == 0], 'Rnet')),
                                           'exc_d21': ci(*boot.diff(sub[sub['regSupB'] == 1], sub[sub['regSupB'] == 0], 'exc_d21'))},
                'cot_crowded_same_side_vs_not': {'n': [int(cr.sum()), int((~cr).sum())], 'Rnet': ci(*boot.diff(sub[cr], sub[~cr], 'Rnet')), 'exc_d21': ci(*boot.diff(sub[cr], sub[~cr], 'exc_d21'))}}
        bumps[g] = cell
        for f, v in cell.items():
            for k in ('Rnet', 'exc_d21'):
                disagg.append({'cell': f'S2 {g} {f} {k}', **v[k]})
    res['bumps'] = bumps
    # A's conviction calibration (descriptive)
    XA = pd.concat([r[['date', 'A', 'Aconv']], arm_cols(r, 'A')], axis=1)
    XA = XA[XA['A'] != 0]
    res['A_by_conviction'] = {int(k): {'n': int(len(s)), 'hit_d21': round(float(s['hit_d21'].mean()), 4), 'exc_d21': round(float(s['exc_d21'].mean()), 4), 'Rnet': round(float(s['Rnet'].mean()), 4)}
                              for k, s in XA.groupby('Aconv')}

    # ── S3 arm C cells into the disaggregation family ──
    for g in ('pooled', 'fx', 'gold', 'idx'):
        disagg.append({'cell': f'S3 C {g} Rnet', **arms['C'][g]['Rnet']})
        disagg.append({'cell': f'S3 C {g} exc_d21', **arms['C'][g]['exc_d21']})
    ps = [p_from_ci(c) for c in disagg]
    passed = bh(ps)
    for c, p, ok_ in zip(disagg, ps, passed):
        c['p'] = round(p, 4)
        c['bh_q10'] = bool(ok_)
    res['disaggregation'] = disagg

    # ── sensitivity: no event gate (hits only; trades were only run on gated rows) ──
    sens = {}
    S = r[r['sside'] != 0].copy()
    S['rel0'] = np.where(S['mside'] == S['sside'], 'agree', np.where(S['mside'] == -S['sside'], 'disagree', 'none'))
    yy = S['d21_y']
    S['exc_d21'] = np.where(S['sside'] > 0, yy, 1 - yy) - np.where(S['sside'] > 0, S['b0_d21'], 1 - S['b0_d21'])
    S.loc[yy.isna(), 'exc_d21'] = np.nan
    for rel in ('agree', 'disagree', 'none'):
        s = S[S['rel0'] == rel]
        sens[rel] = {'n': int(len(s)), 'exc_d21': ci(*boot.mean(s, 'exc_d21'))}
    sens['delta_exc_d21_agree_minus_disagree'] = ci(*boot.diff(S[S['rel0'] == 'agree'], S[S['rel0'] == 'disagree'], 'exc_d21'))
    res['sensitivity_no_event_gate'] = sens

    # ── by year (descriptive) ──
    XB['year'] = XB['date'].str[:4]
    res['by_year'] = {y: {'n_agree': int((s['rel'] == 'agree').sum()), 'n_disagree': int((s['rel'] == 'disagree').sum()),
                          'delta_Rnet': round(float(s.loc[s['rel'] == 'agree', 'Rnet'].mean() - s.loc[s['rel'] == 'disagree', 'Rnet'].mean()), 4)}
                      for y, s in XB.groupby('year')}

    # ── secondary: head to head (imported headToHead, trade-rule R) ──
    H = json.loads((OUT / 'h2h.json').read_text())
    res['h2h'] = {'pooled': {t['competitor']: {'records': t['all']['records'], 'speaking': t['all']['speaking'], **t['all']['R']} for t in H['pooled']['table']},
                  'byGroup': {g: {t['competitor']: {'speaking': t['speaking'], **t['R']} for t in v} for g, v in H['byGroup'].items()},
                  'days': H['pooled']['days'], 'first': H['pooled']['first'], 'last': H['pooled']['last'], 'seed': H['pooled']['seed']}
    cells = [{'name': f'H1 {g}: net R agree - disagree', 'n': [res['primary'][g]['by_relation'][k]['n'] for k in ('agree', 'disagree')],
              'est': res['primary'][g]['delta_Rnet_agree_minus_disagree']['est'], 'lo': res['primary'][g]['delta_Rnet_agree_minus_disagree']['ci'][0],
              'hi': res['primary'][g]['delta_Rnet_agree_minus_disagree']['ci'][1], 'mde': res['primary'][g]['mde_delta'],
              'verdict': (res['verdict_primary'] if g == 'pooled' else res['verdict_by_group'][g]).lower()} for g in ('pooled', 'fx', 'gold', 'idx')]
    head = {'id': 'dbp-without-v1', 'verdict': res['verdict_primary'].lower(), 'ranAt': pd.Timestamp.now(tz='UTC').strftime('%Y-%m-%dT%H:%M:%SZ'),
            'prereg': 'forge/DBP_WITHOUT_V1_PREREG.md', 'preregCommit': '3a6495df1', 'branch': 'research/dbp-without-v1', 'cells': cells}
    res = {**head, **res}
    (OUT / 'results.json').write_text(json.dumps(res, indent=1, default=float))
    print(json.dumps({'primary_pooled': P['delta_Rnet_agree_minus_disagree'], 'gate': gate, 'verdict': res['verdict_primary'], 'placebo': res['placebo']}, default=float))

    if '--no-pack' not in sys.argv:
        sys.path.insert(0, str(ROOT / 'scripts' / 'evidence_pack'))
        from pack import build_pack
        rows = XB[XB['Rnet'].notna()].copy()
        rows = pd.DataFrame({'date': rows['date'], 'inst': rows['market'], 'signal': rows['rel'].map({'agree': 1, 'disagree': -1, 'none': 0}).astype(float),
                             'side': rows['B'], 'outcome': rows['Rnet'], 'd21_ret': r.loc[rows.index, 'd21_ret'].to_numpy()})

        def est(x):
            a, d = x.loc[x['signal'] == 1, 'outcome'], x.loc[x['signal'] == -1, 'outcome']
            return a.mean() - d.mean() if len(a) and len(d) else np.nan

        def plant(x, eff, g):
            y = x.copy()
            y.loc[y['signal'] == 1, 'outcome'] += eff
            return y

        def leak(x, g):
            y = x.copy()
            right = np.sign(y['side'] * y['d21_ret'].fillna(0))
            y['signal'] = np.where(right > 0, 1.0, -1.0)
            return y
        build_pack(rows, slug='dbp-without-v1', out=str(OUT), estimate_fn=est, bar=BAR, unit='R per call (net)', plant_fn=plant, leak_fn=leak,
                   verdict_word=res['verdict_primary'], seed=SEED, B=500, n_placebo=200, n_plants=20, signal_is_state=True,
                   notes='rows = arm B (structure only) called rows; signal = V1 relation (+1 agree, -1 disagree, 0 none); estimate = net R agree - disagree')


if __name__ == '__main__':
    main()
