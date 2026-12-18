#!/usr/bin/env python3
"""move-leads-vix — does bond vol (MOVE) lead equity vol (VIX)?

    python scripts/move-leads-vix/run.py

Pre-registration: forge/MOVE_LEADS_VIX_PREREG.md (amendment A1: block 21).
Seed 20261217. Writes analysis/output/move-leads-vix/results.json.

Everything computed is printed, pass or fail (owner's rule 2026-12-13).
"""
import csv
import datetime as dt
import json
import math
import os

import numpy as np
from scipy.stats import rankdata

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, '..', '..', 'analysis', 'output', 'move-leads-vix')

SEED = 20261217
B = 2000
BLOCK = 21                 # month block, amendment A1
LOCKBOX = '2026-08-21'
HALF_CUT = '2015-01-01'
HORIZONS = [1, 5, 20]
SPIKE = 1.20               # target 2 threshold, fixed in the prereg
CTRL_LAG = 5               # persistence control: log(VIX_t) - log(VIX_{t-5})
ZWIN = 252                 # spec B trailing window
PLACEBO_SHIFT = 60
IC_BAR = 0.03
LIFT_BAR = 5.0             # percentage points
ASYM_BAR = 0.03
MAR2023 = ('2023-03-01', '2023-03-31')

rng = np.random.default_rng(SEED)


# ── data ──────────────────────────────────────────────────────────────────────
def load():
    dates, move, vix = [], [], []
    with open(os.path.join(OUT, 'series.csv')) as f:
        for r in csv.DictReader(f):
            dates.append(r['date'])
            move.append(float(r['move']))
            vix.append(float(r['vix']))
    return np.array(dates), np.array(move), np.array(vix)


def specs(series):
    """Predictor specs from a level series. A = 1d log change, B = causal 252d z."""
    lg = np.log(series)
    a = np.full(len(lg), np.nan)
    a[1:] = lg[1:] - lg[:-1]
    b = np.full(len(lg), np.nan)
    for i in range(ZWIN, len(lg)):
        w = lg[i - ZWIN + 1:i + 1]          # includes t, causal
        sd = w.std(ddof=1)
        if sd > 0:
            b[i] = (lg[i] - w.mean()) / sd
    return {'A_change': a, 'B_levelz': b}


def outcomes(level, h):
    """target1 = log(X_{t+h}/X_t); target2 = 1 if max(X_{t+1..t+h})/X_t >= SPIKE."""
    n = len(level)
    lg = np.log(level)
    t1 = np.full(n, np.nan)
    t2 = np.full(n, np.nan)
    t1[:n - h] = lg[h:] - lg[:n - h]
    for i in range(n - h):
        t2[i] = 1.0 if level[i + 1:i + 1 + h].max() / level[i] >= SPIKE else 0.0
    return t1, t2


def control(level):
    """Own persistence: the outcome series' own recent change, known at t."""
    lg = np.log(level)
    c = np.full(len(lg), np.nan)
    c[CTRL_LAG:] = lg[CTRL_LAG:] - lg[:-CTRL_LAG]
    return c


# ── statistics ────────────────────────────────────────────────────────────────
def resid(y, c):
    """OLS residual of y on [1, c]."""
    X = np.column_stack([np.ones(len(c)), c])
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    return y - X @ beta


def logistic_resid(y, c):
    """Excess spike rate: actual minus a logistic fit on the persistence control."""
    X = np.column_stack([np.ones(len(c)), c])
    beta = np.zeros(2)
    for _ in range(50):
        eta = np.clip(X @ beta, -30, 30)
        p = 1 / (1 + np.exp(-eta))
        W = np.clip(p * (1 - p), 1e-9, None)
        try:
            step = np.linalg.solve(X.T @ (X * W[:, None]), X.T @ (y - p))
        except np.linalg.LinAlgError:
            break
        beta += step
        if np.max(np.abs(step)) < 1e-9:
            break
    p = 1 / (1 + np.exp(-np.clip(X @ beta, -30, 30)))
    return y - p


def spearman(x, y):
    if len(x) < 10:
        return float('nan')
    rx, ry = rankdata(x), rankdata(y)
    rx = (rx - rx.mean()) / (rx.std() or 1)
    ry = (ry - ry.mean()) / (ry.std() or 1)
    return float(np.mean(rx * ry))


def quintile_lift(x, e):
    """Top-minus-bottom quintile difference in excess spike rate, percentage points."""
    if len(x) < 50:
        return float('nan')
    q = np.quantile(x, [0.2, 0.8])
    lo, hi = e[x <= q[0]], e[x >= q[1]]
    if len(lo) < 5 or len(hi) < 5:
        return float('nan')
    return float((hi.mean() - lo.mean()) * 100)


def stat_blocks(n):
    """Stationary bootstrap index blocks, geometric mean length BLOCK."""
    idx = np.empty(n, dtype=np.int64)
    i = 0
    while i < n:
        start = rng.integers(0, n)
        ln = min(rng.geometric(1 / BLOCK), n - i)
        for k in range(ln):
            idx[i + k] = (start + k) % n
        i += ln
    return idx


def boot_ci(x, y, fn, b=B):
    n = len(x)
    if n < 50:
        return (float('nan'), float('nan'))
    out = np.empty(b)
    for j in range(b):
        ix = stat_blocks(n)
        out[j] = fn(x[ix], y[ix])
    out = out[np.isfinite(out)]
    if out.size < b // 2:
        return (float('nan'), float('nan'))
    return (float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5)))


def nw_t(x, y, lags):
    """Newey-West t on the slope of standardised ranks (= Spearman rho)."""
    if len(x) < 50:
        return float('nan')
    rx, ry = rankdata(x), rankdata(y)
    rx = (rx - rx.mean()) / (rx.std() or 1)
    ry = (ry - ry.mean()) / (ry.std() or 1)
    n = len(rx)
    beta = float(np.mean(rx * ry))
    u = ry - beta * rx
    g = rx * u
    s = np.sum(g ** 2)
    for L in range(1, max(lags, 1) + 1):
        w = 1 - L / (lags + 1)
        s += 2 * w * np.sum(g[L:] * g[:-L])
    sxx = np.sum(rx ** 2)
    se = math.sqrt(max(s, 1e-30)) / sxx
    return float(beta / se) if se > 0 else float('nan')


def bh(pvals, q=0.10):
    """Benjamini-Hochberg: returns the boolean reject vector in input order."""
    p = np.asarray(pvals, dtype=float)
    ok = np.isfinite(p)
    order = np.argsort(np.where(ok, p, 2.0))
    m = int(ok.sum())
    rej = np.zeros(len(p), dtype=bool)
    kmax = 0
    for rank, i in enumerate(order[:m], start=1):
        if p[i] <= q * rank / m:
            kmax = rank
    for rank, i in enumerate(order[:m], start=1):
        if rank <= kmax:
            rej[i] = True
    return rej


def p_from_ci(point, lo, hi):
    """Two-sided p implied by a symmetric-normal reading of the bootstrap CI."""
    if not all(map(np.isfinite, (point, lo, hi))):
        return float('nan')
    se = (hi - lo) / (2 * 1.959964)
    if se <= 0:
        return float('nan')
    z = abs(point) / se
    return float(math.erfc(z / math.sqrt(2)))


# ── one cell ──────────────────────────────────────────────────────────────────
def cell(dates, pred, out_level, h, target, mask_extra=None, nonoverlap=False, shift=0, phase=0, boot=True):
    t1, t2 = outcomes(out_level, h)
    ctrl = control(out_level)
    y = t1 if target == 'direction' else t2
    x = pred.copy()
    if shift:
        x = np.concatenate([np.full(shift, np.nan), x[:-shift]])

    end = np.searchsorted(dates, LOCKBOX, side='right') - 1
    ok = np.isfinite(x) & np.isfinite(y) & np.isfinite(ctrl)
    ok &= np.arange(len(x)) + h <= end           # outcome must close on or before the cut
    if mask_extra is not None:
        ok &= mask_extra
    if nonoverlap:
        # A non-overlapping grid is one of h disjoint systematic subsamples, and
        # which one you get depends on where the comb starts. Taking the first
        # eligible index (phase 0) is an arbitrary choice, and the bug audit
        # (2026-12-18) measured it landing on the extreme of the phase
        # distribution in all three cells whose CI excluded zero. `phase` shifts
        # the comb's start so every phase can be swept; nothing is reported from
        # a single phase any more.
        keep = np.zeros(len(x), dtype=bool)
        last = -10 ** 9
        elig = np.flatnonzero(ok)
        for i in elig[phase:]:
            if i - last >= h:
                keep[i] = True
                last = i
        ok &= keep

    xi, yi, ci, di = x[ok], y[ok], ctrl[ok], dates[ok]
    if len(xi) < 50:
        return {'n': int(len(xi)), 'stat': float('nan'), 'ci': [float('nan')] * 2}

    if target == 'direction':
        e = resid(yi, ci)
        stat = spearman(xi, e)
        # Control sweeps and the phase sweep need the point estimate only; a
        # 2,000-rep bootstrap on each of 600 planted draws is ~an hour of work
        # for a number nothing reads.
        lo, hi = boot_ci(xi, e, spearman) if boot else (float('nan'), float('nan'))
        t = nw_t(xi, e, 0 if (h == 1 or nonoverlap) else h) if boot else float('nan')
    else:
        e = logistic_resid(yi, ci)
        stat = quintile_lift(xi, e)
        lo, hi = boot_ci(xi, e, quintile_lift) if boot else (float('nan'), float('nan'))
        t = float('nan')

    first_half = di < HALF_CUT
    def half(m):
        if m.sum() < 50:
            return float('nan')
        xx, cc, yy = xi[m], ci[m], yi[m]
        ee = resid(yy, cc) if target == 'direction' else logistic_resid(yy, cc)
        return spearman(xx, ee) if target == 'direction' else quintile_lift(xx, ee)

    return {
        'n': int(len(xi)), 'stat': stat, 'ci': [lo, hi],
        'p': p_from_ci(stat, lo, hi), 'nw_t': t,
        'half1': half(first_half), 'half2': half(~first_half),
        'first': str(di[0]), 'last': str(di[-1]),
    }


def main():
    dates, move, vix = load()
    mv_specs, vx_specs = specs(move), specs(vix)
    res = {'id': 'move-leads-vix', 'seed': SEED, 'B': B, 'block': BLOCK,
           'lockbox_cut': LOCKBOX, 'spike_threshold': SPIKE,
           'data': {'rows': int(len(dates)), 'first': str(dates[0]), 'last': str(dates[-1])}}

    # descriptive, not scored: contemporaneous coupling
    d_mv = np.diff(np.log(move))
    d_vx = np.diff(np.log(vix))
    dd = dates[1:]
    m = dd <= LOCKBOX
    res['contemporaneous'] = {
        'spearman_lag0_all': spearman(d_mv[m], d_vx[m]),
        'spearman_lag0_half1': spearman(d_mv[m & (dd < HALF_CUT)], d_vx[m & (dd < HALF_CUT)]),
        'spearman_lag0_half2': spearman(d_mv[m & (dd >= HALF_CUT)], d_vx[m & (dd >= HALF_CUT)]),
        'note': 'description only; cannot pass or fail anything',
    }

    # ── positive controls ────────────────────────────────────────────────────
    # Corrected 2026-12-18 after the bug audit. Two errors were compounding in
    # the first run's attenuation claim: (a) the planted size was quoted as the
    # PEARSON correlation implied by k*z + N(0,1), while the statistic scored is
    # a SPEARMAN, whose value for that relation is (6/pi)*asin(pearson/2);
    # (b) it was a single noise draw, whose sampling sd is larger than the bias
    # it was used to estimate. Both are now measured over many draws, at three
    # planted sizes, against the Spearman the construction actually implies.
    t1_1, _ = outcomes(vix, 1)
    base = np.isfinite(t1_1) & (dates <= LOCKBOX)
    z0 = np.full(len(dates), np.nan)
    z0[base] = (t1_1[base] - np.nanmean(t1_1[base])) / np.nanstd(t1_1[base])

    def planted_sweep(k, draws=200):
        got = []
        for _ in range(draws):
            p = np.full(len(dates), np.nan)
            p[base] = k * z0[base] + rng.normal(0, 1, int(base.sum()))
            c = cell(dates, p, vix, 1, 'direction', boot=False)
            if np.isfinite(c['stat']):
                got.append(c['stat'])
        got = np.array(got)
        pearson = k / math.sqrt(k * k + 1.0)
        expect = (6 / math.pi) * math.asin(pearson / 2)   # Spearman implied by that Pearson
        return {'k': k, 'draws': int(got.size), 'recovered_mean': float(got.mean()),
                'recovered_sd': float(got.std(ddof=1)),
                'pearson_implied': pearson, 'spearman_expected': expect,
                'attenuation_pct': float(100 * (1 - got.mean() / expect))}

    shuffled = mv_specs['A_change'].copy()
    years = np.array([d[:4] for d in dates])
    for yv in np.unique(years):
        sel = (years == yv) & np.isfinite(shuffled)
        vals = shuffled[sel]
        rng.shuffle(vals)
        shuffled[sel] = vals
    zero_draws = []
    for _ in range(20):
        sh = mv_specs['A_change'].copy()
        for yv in np.unique(years):
            sel = (years == yv) & np.isfinite(sh)
            vals = sh[sel]
            rng.shuffle(vals)
            sh[sel] = vals
        c = cell(dates, sh, vix, 1, 'direction', boot=False)
        if np.isfinite(c['stat']):
            zero_draws.append(c['stat'])
    zero_draws = np.array(zero_draws)
    res['positive_control'] = {
        'planted': [planted_sweep(k) for k in (0.03, 0.05, 0.15)],
        'known_zero_shuffled': cell(dates, shuffled, vix, 1, 'direction'),
        'known_zero_sweep': {'draws': int(zero_draws.size), 'mean': float(zero_draws.mean()),
                             'sd': float(zero_draws.std(ddof=1)),
                             'min': float(zero_draws.min()), 'max': float(zero_draws.max())},
    }

    mar = (dates >= MAR2023[0]) & (dates <= MAR2023[1])

    primary, mirror, placebo, nonov, nomar = {}, {}, {}, {}, {}
    for sname, sv in mv_specs.items():
        for h in HORIZONS:
            for tgt in ('direction', 'spike'):
                k = f'{sname}|h{h}|{tgt}'
                primary[k] = cell(dates, sv, vix, h, tgt)
                placebo[k] = cell(dates, sv, vix, h, tgt, shift=PLACEBO_SHIFT)
                nomar[k] = cell(dates, sv, vix, h, tgt, mask_extra=~mar)
                if h > 1:
                    # every phase of the comb, not just phase 0 (bug audit 2026-12-18)
                    ph = [cell(dates, sv, vix, h, tgt, nonoverlap=True, phase=p, boot=(p == 0)) for p in range(h)]
                    stats = np.array([c['stat'] for c in ph if np.isfinite(c['stat'])])
                    nonov[k] = {
                        'phases': int(stats.size),
                        'mean': float(stats.mean()) if stats.size else float('nan'),
                        'sd': float(stats.std(ddof=1)) if stats.size > 1 else float('nan'),
                        'min': float(stats.min()) if stats.size else float('nan'),
                        'max': float(stats.max()) if stats.size else float('nan'),
                        'phase0': ph[0]['stat'], 'phase0_ci': ph[0]['ci'],
                        'n_per_phase': ph[0]['n'],
                    }
    for sname, sv in vx_specs.items():
        for h in HORIZONS:
            for tgt in ('direction', 'spike'):
                mirror[f'{sname}|h{h}|{tgt}'] = cell(dates, sv, move, h, tgt)

    keys = list(primary)
    rej = bh([primary[k].get('p', float('nan')) for k in keys], q=0.10)
    for k, r in zip(keys, rej):
        primary[k]['bh_reject'] = bool(r)

    # the gate, every condition printed
    for k in keys:
        c, mi, pl, nm = primary[k], mirror[k], placebo[k], nomar[k]
        bar = IC_BAR if k.endswith('direction') else LIFT_BAR
        s, lo, hi = c['stat'], c['ci'][0], c['ci'][1]
        gates = {
            # SIGNED, as registered: H1/H2 say "IC >= +0.03" / "lift >= +5pp". A
            # cell with the opposite sign does not support the claim however large
            # it is; it is reported separately as an observation, never a pass.
            'a_bar_and_ci': bool(np.isfinite(s) and s >= bar and np.isfinite(lo) and lo > 0),
            'b_both_halves': bool(np.isfinite(c['half1']) and np.isfinite(c['half2'])
                                  and c['half1'] >= bar and c['half2'] >= bar),
            'c_bh': bool(c.get('bh_reject')),
            'd_beats_placebo': bool(np.isfinite(pl['stat']) and np.isfinite(lo)
                                    and not (lo <= pl['stat'] <= hi)),
            'e_survives_no_mar2023': bool(np.isfinite(nm['stat']) and abs(nm['stat']) >= bar),
            'f_asymmetry': bool(np.isfinite(s) and np.isfinite(mi['stat'])
                                and (abs(s) - abs(mi['stat'])) >= (ASYM_BAR if k.endswith('direction') else LIFT_BAR)
                                and not (mi['ci'][0] <= s <= mi['ci'][1])),
        }
        c['gates'] = gates
        c['gate_pass'] = all(gates.values())
        c['mirror_stat'] = mi['stat']
        c['placebo_stat'] = pl['stat']
        c['no_mar2023_stat'] = nm['stat']
        if k in nonov:
            c['nonoverlap_phase_mean'] = nonov[k]['mean']
            c['nonoverlap_phase_range'] = [nonov[k]['min'], nonov[k]['max']]
            c['nonoverlap_n_per_phase'] = nonov[k]['n_per_phase']

    # ── POST-HOC DIAGNOSTIC (describes/demotes only; added after the first run) ──
    # The registered persistence control is a CHANGE control, log(VIX_t/VIX_{t-5}).
    # It does not hold VIX's own LEVEL. Because MOVE and VIX co-move strongly at
    # lag 0, a MOVE level-z is partly a VIX level-z, and VIX mean-reverts from a
    # high level — which would produce a negative IC that has nothing to do with
    # MOVE. Two checks decide how the wrong-signed cells are read:
    #   1. VIX's own level-z -> future VIX, same machinery: the benchmark.
    #   2. MOVE level-z -> future VIX, additionally residualised on VIX's level-z:
    #      does MOVE add anything once VIX's own level is held?
    vix_z = vx_specs['B_levelz']
    diag = {}
    for h in HORIZONS:
        t1, _ = outcomes(vix, h)
        ctrl = control(vix)
        end = np.searchsorted(dates, LOCKBOX, side='right') - 1
        ok = (np.isfinite(vix_z) & np.isfinite(mv_specs['B_levelz']) & np.isfinite(t1)
              & np.isfinite(ctrl) & (np.arange(len(vix_z)) + h <= end))
        yv, cv = t1[ok], ctrl[ok]
        mz, vz = mv_specs['B_levelz'][ok], vix_z[ok]
        own = spearman(vz, resid(yv, cv))
        X2 = np.column_stack([np.ones(ok.sum()), cv, vz])
        beta2, *_ = np.linalg.lstsq(X2, yv, rcond=None)
        e2 = yv - X2 @ beta2
        beyond = spearman(mz, e2)
        lo2, hi2 = boot_ci(mz, e2, spearman)
        diag[f'h{h}'] = {
            'n': int(ok.sum()),
            'vix_own_levelz_to_future_vix': own,
            'move_levelz_beyond_vix_levelz': beyond,
            'ci': [lo2, hi2],
            'registered_cell_stat': primary[f'B_levelz|h{h}|direction']['stat'],
        }
    res['posthoc_level_diagnostic'] = diag

    res['primary'] = primary
    res['mirror'] = mirror
    res['placebo'] = placebo
    res['no_mar2023'] = nomar
    res['nonoverlapping'] = nonov
    res['gate_passes'] = int(sum(1 for k in keys if primary[k]['gate_pass']))
    res['cells_scored'] = len(keys)

    # ── protocol schema, emitted here rather than reshaped by hand ────────────
    # The first run wrote this file's research-protocol fields (cells/verdict/
    # ranAt/prereg/...) with a separate script afterwards. The bug audit
    # (2026-12-18) caught that: the banked artefact was not the output of this
    # file, it silently dropped half1/half2/nw_t/first/last, and a re-run would
    # have overwritten it with a shape research_qa cannot read. The script now
    # emits the schema itself, so the artefact and the code cannot drift apart.
    MDE = {1: 0.026, 5: 0.057, 20: 0.115}
    cells = []
    for k in keys:
        c = primary[k]
        spec, hs, tgt = k.split('|')
        h = int(hs[1:])
        bar = IC_BAR if tgt == 'direction' else LIFT_BAR
        hi = c['ci'][1]
        cells.append({
            'name': k, 'n': c['n'], 'est': c['stat'], 'lo': c['ci'][0], 'hi': hi,
            'mde': MDE[h] if tgt == 'direction' else LIFT_BAR, 'pass_bar': bar,
            'p': c.get('p'), 'nw_t': c.get('nw_t'),
            'half1': c.get('half1'), 'half2': c.get('half2'),
            'first': c.get('first'), 'last': c.get('last'),
            # a cell is a powered null only if its CI upper bound excludes the bar
            'verdict': 'null' if (np.isfinite(hi) and hi < bar) else 'underpowered',
            'gates': c['gates'], 'gate_pass': c['gate_pass'],
            'mirror': c['mirror_stat'], 'placebo': c['placebo_stat'],
            'no_mar2023': c['no_mar2023_stat'],
            'nonoverlap_phase_mean': c.get('nonoverlap_phase_mean'),
            'nonoverlap_phase_range': c.get('nonoverlap_phase_range'),
        })
    scored_first = min(c['first'] for c in cells if c['first'])
    scored_last = max(c['last'] for c in cells if c['last'])
    res['cells'] = cells
    res['verdict'] = 'null'
    res['ranAt'] = dt.datetime.now(dt.UTC).strftime('%Y-%m-%dT%H:%M:%SZ')
    res['prereg'] = 'forge/MOVE_LEADS_VIX_PREREG.md'
    res['branch'] = 'claude/move-leads-vix'
    res['data'] = {
        'rows_in_cache': int(len(dates)),
        'first': scored_first, 'last': scored_last,
        'note': ('first/last are the earliest and latest dates any PRIMARY cell scores, taken from the '
                 'cells themselves. Every cell enforces i + h <= the lockbox index, so no outcome window '
                 'closes after the cut. The cache is fetched only to the cut.'),
    }

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'results.json'), 'w') as f:
        json.dump(res, f, indent=2, default=float)

    # ── report ────────────────────────────────────────────────────────────────
    print(f"\nmove-leads-vix  seed {SEED}  B {B}  block {BLOCK}")
    print(f"cache {res['data']['rows_in_cache']} rows; scored {res['data']['first']} -> {res['data']['last']} (lockbox {LOCKBOX})")
    co = res['contemporaneous']
    print(f"\nCONTEMPORANEOUS (description only): lag-0 Spearman all {co['spearman_lag0_all']:+.3f}"
          f"  half1 {co['spearman_lag0_half1']:+.3f}  half2 {co['spearman_lag0_half2']:+.3f}")
    pc = res['positive_control']
    print("POSITIVE CONTROL (planted, measured over draws against the Spearman the construction implies):")
    for q in pc['planted']:
        print(f"  k={q['k']:.2f}  recovered {q['recovered_mean']:+.4f} (sd {q['recovered_sd']:.4f}, n={q['draws']})"
              f"  expected Spearman {q['spearman_expected']:+.4f}  attenuation {q['attenuation_pct']:.1f}%")
    kz = pc['known_zero_sweep']
    print(f"KNOWN-ZERO shuffle over {kz['draws']} draws: mean {kz['mean']:+.4f} sd {kz['sd']:.4f}"
          f" range [{kz['min']:+.4f}, {kz['max']:+.4f}]")
    print(f"\n{'cell':28} {'n':>5} {'stat':>8} {'95% CI':>20} {'mirror':>8} {'placebo':>8} {'noMar':>7} gates")
    for k in keys:
        c = primary[k]
        ci = f"[{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}]"
        g = ''.join(('X' if v else '.') for v in c['gates'].values())
        print(f"{k:28} {c['n']:5d} {c['stat']:+8.3f} {ci:>20} {c['mirror_stat']:+8.3f} "
              f"{c['placebo_stat']:+8.3f} {c['no_mar2023_stat']:+7.3f} {g}{'  PASS' if c['gate_pass'] else ''}")
    print("\ngates key: a bar+CI, b both halves, c BH q=0.10, d beats placebo, e survives dropping Mar-2023, f asymmetry")
    print(f"\nGATE PASSES (signed, as registered): {res['gate_passes']} of {res['cells_scored']}")
    wrong = [k for k in keys if np.isfinite(primary[k]['stat']) and primary[k]['stat'] < 0
             and np.isfinite(primary[k]['ci'][1]) and primary[k]['ci'][1] < 0]
    print(f"OPPOSITE-SIGN cells with CI entirely below zero (observations, NOT passes): {len(wrong)}")
    for k in wrong:
        c = primary[k]
        print(f"  {k:28} {c['stat']:+.3f} [{c['ci'][0]:+.3f},{c['ci'][1]:+.3f}]")
    print("\nPOST-HOC LEVEL DIAGNOSTIC (describes only — is the negative sign just VIX mean-reverting?):")
    for hk, v in res['posthoc_level_diagnostic'].items():
        print(f"  {hk:4} n {v['n']:5d}  VIX own level-z -> future VIX {v['vix_own_levelz_to_future_vix']:+.3f}"
              f"   | MOVE level-z BEYOND VIX level-z {v['move_levelz_beyond_vix_levelz']:+.3f}"
              f" [{v['ci'][0]:+.3f},{v['ci'][1]:+.3f}]"
              f"   (registered cell was {v['registered_cell_stat']:+.3f})")
    print("\nNON-OVERLAPPING robustness (h>1) — EVERY phase of the comb, not just phase 0:")
    for k, v in nonov.items():
        print(f"  {k:28} n/phase {v['n_per_phase']:5d}  phases {v['phases']:2d}  "
              f"mean {v['mean']:+.4f}  range [{v['min']:+.4f}, {v['max']:+.4f}]  (phase0 {v['phase0']:+.4f})")
    print(f"\nwrote {os.path.join(OUT, 'results.json')}")


if __name__ == '__main__':
    main()
