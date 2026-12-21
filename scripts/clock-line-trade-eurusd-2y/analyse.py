"""clock-line-trade-eurusd-2y (EXPLORATORY): EV of the screenshot rule on EURUSD, last two years, with context.

Reads the trade files written by trades.mjs. Prints and writes results.json:
  - last two years: mean net R, a 20-day moving-block bootstrap CI over calendar days, win rate, each year, each side,
    doubled cost, the months after the earlier study's cut (2026-08-24 on), and the coin-flip placebo (random side, 2,000 draws)
  - every rolling two-year window since 2020-10 (how often two years looks like this one, and whether it carried on)
  - the account at 0.5% risk a trade (return, worst drawdown, losing streak)
  - FTMO 2-step through scripts/prop-all-systems/propsim.py at 0.5% risk, against two zero-edge twins
"""
import importlib.util
import json
import os
import sys

import numpy as np
import pandas as pd
import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'analysis', 'output', 'clock-line-trade-eurusd-2y')
SEED, B, BLOCK, RISK = 20261221, 2000, 20, 0.005
FROM2Y = '2024-12-02'
LOCKBOX = '2026-08-24'

spec = importlib.util.spec_from_file_location('propsim', os.path.join(ROOT, 'scripts', 'prop-all-systems', 'propsim.py'))
propsim = importlib.util.module_from_spec(spec)
spec.loader.exec_module(propsim)


def load(name):
    d = pd.read_csv(os.path.join(OUT, name), parse_dates=['date'])
    d['net_r'] = d['net_r'].fillna(0.0)
    return d


def boot_ci(daily, rng, b=B, block=BLOCK):
    """Mean net R a trade with a moving-block bootstrap over calendar days (daily: trade flag and net R per day)."""
    n = len(daily)
    t, r = daily['trade'].to_numpy(float), daily['net_r'].to_numpy(float)
    nb = -(-n // block)
    est = []
    for _ in range(b):
        idx = ((rng.integers(0, n, nb)[:, None] + np.arange(block)[None, :]) % n).ravel()[:n]
        k = t[idx].sum()
        if k:
            est.append(r[idx].sum() / k)
    return [float(np.percentile(est, 2.5)), float(np.percentile(est, 97.5))]


def stats(d, rng, label):
    tr = d[d.trade == 1]
    if tr.empty:
        return {'label': label, 'n': 0}
    return {'label': label, 'from': str(d.date.min().date()), 'to': str(d.date.max().date()), 'days': len(d), 'n': len(tr),
            'net_r': round(float(tr.net_r.mean()), 4), 'ci95': [round(x, 4) for x in boot_ci(d, rng)],
            'gross_r': round(float(tr.gross_r.mean()), 4), 'win_rate': round(float((tr.outcome == 'target').mean()), 3),
            'stop_rate': round(float((tr.outcome == 'stop').mean()), 3), 'time_rate': round(float((tr.outcome == 'time').mean()), 3),
            'net_2x_cost': round(float((tr.gross_r - 2 * tr.cost_r).mean()), 4), 'cost_r': round(float(tr.cost_r.mean()), 4),
            'sd_r': round(float(tr.net_r.std()), 3)}


def coin_null(tr, rng, draws=B):
    """Random side on the same trades: fade outcome (sign -side) or follow outcome, each with p 0.5, same cost."""
    f, g, c = tr.gross_r.to_numpy(), tr.follow_gross_r.to_numpy(), tr.cost_r.to_numpy()
    pick = rng.random((draws, len(tr))) < 0.5
    return (np.where(pick, f, g) - c).mean(1)


def account(d):
    r = d.net_r.to_numpy() * RISK
    eq = np.cumprod(1 + r)
    dd = eq / np.maximum.accumulate(eq) - 1
    tr = d[d.trade == 1].net_r.to_numpy()
    streak = best = 0
    for x in tr:
        streak = streak + 1 if x < 0 else 0
        best = max(best, streak)
    return {'return_pct': round(float(eq[-1] - 1) * 100, 2), 'max_dd_pct': round(float(dd.min()) * 100, 2),
            'longest_losing_run': int(best)}


def prop(d, rng):
    """FTMO 2-step at 0.5% risk: the rule, a coin-flip twin and a demeaned twin (same trades, mean net set to zero)."""
    propsim.BLOCK = BLOCK
    t = d.trade.to_numpy() == 1
    worst = d.worst_r.fillna(0).to_numpy()
    r = d.net_r.to_numpy()
    m = np.minimum(worst - d.cost_r.fillna(0).to_numpy() * t, r)
    out = {}
    cr = np.where(t, d.coin_net_r.fillna(0).to_numpy(), 0.0)
    cm = np.minimum(np.where(t, d.coin_worst_r.fillna(0).to_numpy() - d.cost_r.fillna(0).to_numpy(), 0.0), cr)
    dm = np.where(t, r - r[t].mean(), 0.0)
    for name, rr, mm in (('rule', r, m), ('coin_twin', cr, cm), ('zero_edge_twin', dm, np.minimum(m, dm))):
        s = propsim.simulate(rr * RISK, mm * RISK, propsim.FIRMS['ftmo'], np.random.default_rng(SEED))
        out[name] = {k: (round(v, 4) if isinstance(v, float) else v) for k, v in s.items()
                     if k in ('funded', 'median_days_to_funded', 'p_any_withdrawal', 'payout_12m', 'ev', 'breakeven_fee')}
        out[name]['phase_pass'] = [round(p['pass'], 3) for p in s['phases']]
        out[name]['phase_timeout'] = [round(p['timeout'], 3) for p in s['phases']]
    return out


def main():
    rng = np.random.default_rng(SEED)
    full = load('trades_EURUSD_20201001_20261231.csv')
    two = full[full.date >= FROM2Y].reset_index(drop=True)
    res = {'id': 'clock-line-trade-eurusd-2y', 'status': 'EXPLORATORY (not pre-registered)', 'seed': SEED,
           'rule': '15:00 London: above Close+ p50 sell, below Close- p50 buy; stop 0.5 x OC50; target 1.5R; flat 20:55',
           'cost': 'PAIR_COST_PCT eurusd 0.008% round trip (the banked study cost)'}
    res['last_2y'] = stats(two, rng, 'last two years')
    y1 = two[two.date < '2025-12-01']
    y2 = two[two.date >= '2025-12-01']
    res['year1'] = stats(y1, rng, '2024-12 to 2025-11')
    res['year2'] = stats(y2, rng, '2025-12 to 2026-12')
    res['after_cut'] = stats(two[two.date >= LOCKBOX], rng, 'after the earlier study cut (2026-08-24 on)')
    res['whole'] = stats(full, rng, 'whole history 2020-10 to 2026-12')
    tr2 = two[two.trade == 1]
    res['sides'] = {s: {'n': int((tr2.dir == s).sum()), 'net_r': round(float(tr2[tr2.dir == s].net_r.mean()), 4)} for s in ('buy', 'sell')}
    res['mirror_follow_net_r'] = round(float((tr2.follow_gross_r - tr2.cost_r).mean()), 4)
    null = coin_null(tr2, rng)
    res['coin_null'] = {'median': round(float(np.median(null)), 4), 'p95': round(float(np.percentile(null, 95)), 4),
                        'pct_rank_of_rule': round(float((null < res['last_2y']['net_r']).mean()), 3)}
    # rolling two-year windows, stepped by month
    roll = []
    starts = pd.date_range('2020-10-01', '2024-12-01', freq='MS')
    for s in starts:
        w = full[(full.date >= s) & (full.date < s + pd.DateOffset(years=2))]
        nxt = full[(full.date >= s + pd.DateOffset(years=2)) & (full.date < s + pd.DateOffset(years=3))]
        tw, tn = w[w.trade == 1], nxt[nxt.trade == 1]
        roll.append({'start': str(s.date()), 'n': len(tw), 'net_r': round(float(tw.net_r.mean()), 4),
                     'next_year_net_r': round(float(tn.net_r.mean()), 4) if len(tn) > 30 else None})
    rn = np.array([x['net_r'] for x in roll])
    pairs = [(x['net_r'], x['next_year_net_r']) for x in roll if x['next_year_net_r'] is not None]
    res['rolling_2y'] = {'windows': len(roll), 'share_positive': round(float((rn > 0).mean()), 3),
                         'min': round(float(rn.min()), 4), 'max': round(float(rn.max()), 4),
                         'share_at_or_above_last_2y': round(float((rn >= res['last_2y']['net_r'] - 1e-9).mean()), 3),
                         'next_year_when_2y_positive': round(float(np.mean([b for a, b in pairs if a > 0])), 4) if any(a > 0 for a, _ in pairs) else None,
                         'n_pairs_2y_positive': sum(1 for a, _ in pairs if a > 0),
                         'corr_2y_vs_next_year': round(float(np.corrcoef([a for a, _ in pairs], [b for _, b in pairs])[0, 1]), 3),
                         'series': roll}
    by_year = full[full.trade == 1].groupby(full.date.dt.year).net_r.agg(['count', 'mean']).round(4)
    res['by_year'] = {int(k): {'n': int(v['count']), 'net_r': float(v['mean'])} for k, v in by_year.iterrows()}
    res['account_0p5pct_last_2y'] = account(two)
    res['account_0p5pct_whole'] = account(full)
    res['mde_r_last_2y'] = round(2.8 * res['last_2y']['sd_r'] / np.sqrt(res['last_2y']['n']), 3)
    res['ftmo_0p5pct_last_2y'] = prop(two, rng)
    res['ftmo_0p5pct_whole'] = prop(full, rng)
    with open(os.path.join(OUT, 'results.json'), 'w') as f:
        json.dump(res, f, indent=1)
    slim = {k: v for k, v in res.items() if k != 'rolling_2y'}
    slim['rolling_2y'] = {k: v for k, v in res['rolling_2y'].items() if k != 'series'}
    print(json.dumps(slim, indent=1))


if __name__ == '__main__':
    sys.exit(main())
