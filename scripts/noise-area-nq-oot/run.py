"""noise-area-nq-oot: noise-area momentum V3 on the NAS100 CFD, 2005-01-03 -> 2015-12-24 (forge/NOISE_AREA_NQ_OOT_PREREG.md).

The banked engine (scripts/noise-area-momentum/engine.py) is imported unchanged; only the day builder is new (CFD only).
Usage: python run.py [--draws 200] [--no-prop]
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/noise-area-momentum'))
sys.path.insert(0, str(ROOT / 'scripts/prop-all-systems'))
import engine as E  # noqa: E402

SEED = 20261220
B = 2000
SRC = ROOT / 'VolRangeForecaster/data/m1_long/nq_m1.parquet'
OUT = ROOT / 'analysis/output/noise-area-nq-oot'
BUILD_FROM, SCORE_FROM, SCORE_TO = '2004-12-01', '2005-01-03', '2015-12-24'
C1 = 0.725           # banked futures round trip, index points
C2_FALLBACK = 1.0    # 2012-13 median quoted spread, used where OANDA shows bid = ask (before 2012)
NY = 'America/New_York'


def build():
    d = pd.read_parquet(SRC, columns=['time', 'open', 'high', 'low', 'close', 'volume', 'bid_c', 'ask_c'])
    d = d[(d.time >= BUILD_FROM) & (d.time < '2015-12-26')]
    start = d['time'].dt.tz_localize('UTC').dt.tz_convert(NY)  # OANDA open-stamped, naive UTC (as engine._load_cfd)
    mins = start.dt.hour * 60 + start.dt.minute - (9 * 60 + 30)
    keep = (mins >= 0) & (mins < E.NBAR) & (start.dt.dayofweek < 5)
    d = d[keep].copy()
    d['m'] = mins[keep].to_numpy()
    d['day'] = start[keep].dt.tz_localize(None).dt.normalize().to_numpy()
    d = d[d['day'] <= pd.Timestamp(SCORE_TO)].drop_duplicates(['day', 'm'], keep='last')
    days = np.array(sorted(d['day'].unique()))
    A = E._matrix(d, days)
    sp = (d.ask_c - d.bid_c).groupby(d['day']).median().reindex(days).to_numpy()
    C = A['close']
    nn = ~np.isnan(C)
    last0 = np.where(nn.any(1), E.NBAR - 1 - np.argmax(nn[:, ::-1], axis=1), -1)
    valid = ~np.isnan(A['open'][:, 0]) & (nn.sum(1) >= 200) & (last0 >= 220)
    days, sp = days[valid], sp[valid]
    O, H, L, V, C = (A[k][valid] for k in ('open', 'high', 'low', 'volume', 'close'))
    last = np.array([np.max(np.nonzero(~np.isnan(r))[0]) for r in C])
    Cf = pd.DataFrame(C).ffill(axis=1).to_numpy()
    after = np.arange(E.NBAR)[None, :] > last[:, None]
    miss = np.isnan(C) & ~after
    H = np.where(miss, Cf, H)
    L = np.where(miss, Cf, L)
    V = np.where(miss, 0.0, V)
    C = np.where(after, np.nan, Cf)
    H[after] = L[after] = V[after] = np.nan
    O0 = O[:, 0].copy()
    dc = C[np.arange(len(last)), last]
    prev = np.full(len(O0), np.nan)
    prev[1:] = dc[:-1]
    dd = days.astype('datetime64[D]').astype('int64')
    gap = np.zeros(len(O0), bool)
    gap[1:] = np.diff(dd) > 5
    prev[gap] = np.nan
    Z = dict(days=dd, open=O0, close=C, high=H, low=L, vol=V, last=last, uopen=O0.copy(), src=np.ones(len(O0), int), prev=prev)
    c2 = np.where(sp > 0, sp, C2_FALLBACK)
    return Z, c2


def sharpe(r):
    r = r[np.isfinite(r)]
    s = r.std(ddof=1)
    return float(r.mean() / s * np.sqrt(252)) if s > 0 else 0.0


def week_ids(days):
    iso = pd.to_datetime(days, unit='D').isocalendar()
    return (iso.year.astype(int) * 100 + iso.week.astype(int)).to_numpy()


def boot(r, wk, rng):
    u, inv = np.unique(wk, return_inverse=True)
    groups = [np.nonzero(inv == i)[0] for i in range(len(u))]
    m, s = np.empty(B), np.empty(B)
    for b in range(B):
        idx = np.concatenate([groups[i] for i in rng.integers(0, len(groups), len(groups))])
        m[b] = r[idx].mean()
        s[b] = sharpe(r[idx])
    return [float(np.percentile(m, 2.5)), float(np.percentile(m, 97.5))], [float(np.percentile(s, 2.5)), float(np.percentile(s, 97.5))]


def cell(R, i0, days, wk, rng, label):
    net = R['net'][i0:]
    half = np.arange(len(net)) < len(net) // 2
    ci_m, ci_s = boot(net, wk, rng)
    yrs = pd.to_datetime(days, unit='D').year
    by_year = {int(y): dict(n=int((yrs == y).sum()), net_pct=float(net[yrs == y].sum() * 100), sharpe=round(sharpe(net[yrs == y]), 3))
               for y in sorted(set(yrs))}
    return dict(label=label, n_days=int(len(net)), mean_bp=float(net.mean() * 1e4), ci_mean_bp=[x * 1e4 for x in ci_m],
                sharpe=sharpe(net), ci_sharpe=ci_s, half1=sharpe(net[half]), half2=sharpe(net[~half]),
                long_pct=float(R['glong'][i0:].sum() * 100), short_pct=float(R['gshort'][i0:].sum() * 100),
                total_net_pct=float(net.sum() * 100), traded_days=int((R['units'][i0:] > 0).sum()), by_year=by_year)


def trades_df(Z, R, c2, cost_kind):
    """Per-trade rows for the prop sim, as prop-all-systems _noise: R = net bp x lev / 100 (% of account), MAE from bars."""
    lev = np.nan_to_num(R['lev'])
    tr = E.trades(R['P'], Z, lev, C1)
    C, H, L, O, last, uo = Z['close'], Z['high'], Z['low'], Z['open'], Z['last'], Z['uopen']
    rows = []
    for d, k, ek, side, g, n in tr:
        cost_bp = (C1 if cost_kind == 'C1' else c2[d]) / uo[d] * 1e4
        net = g - cost_bp
        a0 = E.CHECKS[k]
        a1 = E.CHECKS[ek] if ek < 12 else int(last[d])
        px0 = C[d, a0]
        path = L[d, a0:a1 + 1] if side > 0 else H[d, a0:a1 + 1]
        worst = side * (np.nanmin(path) - px0 if side > 0 else np.nanmax(path) - px0) / O[d] * 1e4 - cost_bp / 2
        rows.append((d, net * lev[d] / 100.0, min(worst, net, 0) * lev[d] / 100.0))
    t = pd.DataFrame(rows, columns=['d', 'R', 'mae'])
    t['date'] = pd.to_datetime(Z['days'][t.d], unit='D').strftime('%Y-%m-%d')
    return t[['date', 'R', 'mae']]


def prop(series, block=250):
    import importlib.util
    import propsim
    spec = importlib.util.spec_from_file_location('prop_run', ROOT / 'scripts/prop-all-systems/run.py')
    PR = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(PR)  # its own name, so it cannot collide with noise-area-momentum/run.py
    propsim.BLOCK = block
    out = {}
    for name, df in series.items():
        g, scale, _ = PR.daily(df, 'nostop')
        out[name] = {}
        for fi, firm in enumerate(('ftmo', 'goat')):
            c = PR.cells(g.R.to_numpy(float), g.mae.to_numpy(float), scale, [0.25, 0.5, 1.0], firm, (777, fi))
            out[name][firm] = {s: dict(funded=v['system']['funded'], twin_funded=v['twin']['funded'], ev=v['system']['ev'],
                                       twin_ev=v['twin']['ev'], gap=v['ev_gap'], blown_12m=v['system'].get('funded_blown_12m'))
                               for s, v in c.items()}
            print(name, firm, {s: f"{x['funded']:.0%}/{x['twin_funded']:.0%} EV {x['ev']*100:+.2f}/{x['twin_ev']*100:+.2f}" for s, x in out[name][firm].items()}, flush=True)
    return out


def main():
    a = sys.argv[1:]
    draws = int(a[a.index('--draws') + 1]) if '--draws' in a else 200
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    Z, c2 = build()
    F = E.features(Z, 14, 1.0)
    ok = np.isfinite(F['sdaily']) & np.isfinite(F['ub'][:, E.CHECKS[0]])
    i0 = max(int(np.argmax(ok)), int(np.searchsorted(Z['days'], pd.Timestamp(SCORE_FROM).value // 86_400_000_000_000)))
    days = Z['days'][i0:]
    wk = week_ids(days)
    print(f'days built {len(Z["days"])}, scored {len(days)} {pd.to_datetime(days[0], unit="D").date()} -> '
          f'{pd.to_datetime(days[-1], unit="D").date()}, {time.time() - t0:.0f}s', flush=True)
    runs = {'V3_C1': E.run_variant(Z, F, 'V3', C1, True), 'V3_2xC1': E.run_variant(Z, F, 'V3', 2 * C1, True),
            'V3_C2': E.run_variant(Z, F, 'V3', c2, True), 'V3_2xC2': E.run_variant(Z, F, 'V3', 2 * c2, True),
            'V2_1x_C1': E.run_variant(Z, F, 'V2', C1, False)}
    res = dict(study='noise-area-nq-oot', seed=SEED, B=B, draws=draws, window=[SCORE_FROM, SCORE_TO],
               scored=[str(pd.to_datetime(days[0], unit='D').date()), str(pd.to_datetime(days[-1], unit='D').date())],
               n_days=int(len(days)), c2_fallback_days=int((c2[i0:] == C2_FALLBACK).sum()),
               c2_median_bp=float(np.median(c2[i0:] / Z['uopen'][i0:] * 1e4)), c1_median_bp=float(np.median(C1 / Z['uopen'][i0:] * 1e4)),
               cells={})
    for k, R in runs.items():
        res['cells'][k] = cell(R, i0, days, wk, np.random.default_rng([SEED, len(res['cells'])]), k)
        c = res['cells'][k]
        print(f"{k:10s} Sharpe {c['sharpe']:+.2f} CI {c['ci_sharpe'][0]:+.2f}..{c['ci_sharpe'][1]:+.2f} mean {c['mean_bp']:+.2f}bp "
              f"CI [{c['ci_mean_bp'][0]:+.2f}, {c['ci_mean_bp'][1]:+.2f}] halves {c['half1']:+.2f}/{c['half2']:+.2f}", flush=True)
    # permutation null (V3 sized, C1 and C2 from the same draws)
    null_c1, null_c2 = [], []
    for k in range(draws):
        Zp = E.permute(Z, np.random.default_rng(SEED + k))
        Fp = E.features(Zp)
        null_c1.append(sharpe(E.run_variant(Zp, Fp, 'V3', C1, True)['net'][i0:]))
        null_c2.append(sharpe(E.run_variant(Zp, Fp, 'V3', c2, True)['net'][i0:]))
        if k % 20 == 19:
            print(f'  null {k + 1}/{draws} {time.time() - t0:.0f}s', flush=True)
    res['null'] = dict(C1=null_c1, C2=null_c2)
    if draws:
        res['null_pct'] = dict(C1=float((np.array(null_c1) < res['cells']['V3_C1']['sharpe']).mean() * 100),
                               C2=float((np.array(null_c2) < res['cells']['V3_C2']['sharpe']).mean() * 100),
                               C1_p975=float(np.percentile(null_c1, 97.5)), C2_p975=float(np.percentile(null_c2, 97.5)))

    def gate(base, dbl, pk):
        c, c2x = res['cells'][base], res['cells'][dbl]
        g = dict(a_beats_null=bool(draws and res['null_pct'][pk] > 97.5), b_mean_ci_above_0=c['ci_mean_bp'][0] > 0,
                 c_both_halves=c['half1'] > 0 and c['half2'] > 0, d_2x_cost_ci_above_0=c2x['ci_mean_bp'][0] > 0)
        g['all'] = all(g.values())
        g['null_rule_sharpe_upper_below_0.58'] = c['ci_sharpe'][1] < 0.58
        g['verdict'] = 'VALIDATED' if g['all'] else ('NULL' if g['null_rule_sharpe_upper_below_0.58'] else 'UNDERPOWERED')
        return g
    res['gate_C1'] = gate('V3_C1', 'V3_2xC1', 'C1')
    res['beside_C2'] = gate('V3_C2', 'V3_2xC2', 'C2')
    res['verdict'] = res['gate_C1']['verdict']
    print('GATE C1', res['gate_C1'], '\nBESIDE C2', res['beside_C2'], flush=True)
    json.dump(res, open(OUT / 'results.json', 'w'), indent=1, default=float)
    if '--no-prop' not in a:
        sys.path.insert(0, str(ROOT / 'scripts/prop-all-systems'))
        import systems
        banked = systems.SYSTEMS['noise-area-momentum-NQ'][0]()
        res['prop_block250'] = prop({'banked_2015_2026': banked, 'oot_2005_2015_C2': trades_df(Z, runs['V3_C2'], c2, 'C2'),
                                     'oot_2005_2015_C1': trades_df(Z, runs['V3_C1'], c2, 'C1')})
        json.dump(res, open(OUT / 'results.json', 'w'), indent=1, default=float)
    print(f'done {time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    main()
