"""prop-all-systems: the prop simulator (forge/PROP_ALL_SYSTEMS_PREREG.md section 3).

The challenge phases follow scripts/overnight-hold-toolkit/toolkit.py (block bootstrap of daily rows, intraday low =
day start x (1 + worst), static max loss) with two changes the firms' rules need: the minimum-days rule counts trading
days (FTMO) or profitable days >= 0.5% (Goat), and the daily limit is measured from the day's start (Goat) or from the
day's start minus 5% of initial (FTMO). The funded stage is new: payouts every 10 trading days, the Goat caps, profit
cap and Goat Guard, the FTMO fee refund, and the EV-modeler outputs (P any withdrawal, days to first, payouts by week).
All amounts are fractions of the initial account.
"""
import numpy as np

PATHS = 5000
BLOCK = 5
MAX_DAYS = 500
FUNDED_DAYS = 252
WEEKS = {4: 20, 8: 40, 12: 60, 26: 130, 52: 252}

FIRMS = {
    'ftmo': dict(name='FTMO 2-step', phases=[0.10, 0.05], max_loss=0.10, daily='initial', daily_pct=0.05,
                 min_days=4, min_kind='trading', split=0.80, pay_every=10, refund=True, fee=0.0054,
                 pay_cap=None, pay_cap_n=0, min_prof_days_payout=0, daily_profit_cap=None, guard=None),
    'goat': dict(name='Goat 2-Step GOAT', phases=[0.08, 0.06], max_loss=0.10, daily='start', daily_pct=0.04,
                 min_days=3, min_kind='profitable', split=0.80, pay_every=10, refund=False, fee=0.00458,
                 pay_cap=0.06, pay_cap_n=2, min_prof_days_payout=4, daily_profit_cap=0.04,
                 guard=dict(trigger=0.01, splits=[0.80, 0.60, 0.40, 0.20])),
}
PROFIT_DAY = 0.005


def draws(rng, n_rows, n_paths, n_days):
    nb = -(-n_days // BLOCK)
    starts = rng.integers(0, n_rows, size=(n_paths, nb))
    idx = (starts[:, :, None] + np.arange(BLOCK)[None, None, :]) % n_rows
    return idx.reshape(n_paths, nb * BLOCK)[:, :n_days]


def _breach(E, low, f):
    """Daily-loss or max-loss breach at a day's worst point; E = equity at the day's start."""
    lim = E - f['daily_pct'] if f['daily'] == 'initial' else E * (1 - f['daily_pct'])
    return (low < lim) | (low < 1 - f['max_loss'])


def run_phase(rng, r, m, target, f, n_paths=PATHS):
    """One phase from balance 1.0: outcome (1 pass, 0 fail, 2 timeout) and days used."""
    idx = draws(rng, len(r), n_paths, MAX_DAYS)
    R, M = r[idx], m[idx]
    E = np.cumprod(1 + R, axis=1)
    Ep = np.concatenate([np.ones((n_paths, 1)), E[:, :-1]], axis=1)
    low = Ep * (1 + M)
    fail = _breach(Ep, low, f) | (E < 1 - f['max_loss'])
    count = np.cumsum((R != 0) if f['min_kind'] == 'trading' else (Ep * R >= PROFIT_DAY), axis=1)
    hit = (E >= 1 + target) & (count >= f['min_days'])
    fi = np.where(fail.any(1), fail.argmax(1), -1)
    hi = np.where(hit.any(1), hit.argmax(1), -1)
    passed = (hi >= 0) & ((fi < 0) | (hi < fi))
    failed = (fi >= 0) & ((hi < 0) | (fi <= hi))
    out = np.full(n_paths, 2)
    days = np.full(n_paths, MAX_DAYS)
    out[passed], days[passed] = 1, hi[passed] + 1
    out[failed], days[failed] = 0, fi[failed] + 1
    return out, days


def funded(rng, r, m, f, n):
    """12 funded months for n paths: total paid (incl. refund flag handled by caller), first payout day, paid by week."""
    if n == 0:
        return None
    idx = draws(rng, len(r), n, FUNDED_DAYS)
    R, M = r[idx], m[idx]
    E = np.ones(n)
    alive = np.ones(n, bool)
    paid = np.zeros(n)
    npay = np.zeros(n, int)
    first = np.full(n, -1)
    prof = np.zeros(n, int)
    trig = np.zeros(n, int)
    by_week = {}
    g = f['guard']
    for d in range(FUNDED_DAYS):
        low = E * (1 + M[:, d])
        br = alive & _breach(E, low, f)
        if g:
            hitg = alive & ~br & (low - E <= -g['trigger'])
            trig += hitg
            br |= trig >= len(g['splits'])
        alive &= ~br
        gain = E * R[:, d]
        if f['daily_profit_cap'] is not None:
            gain = np.minimum(gain, f['daily_profit_cap'])
        E = np.where(alive, E + gain, E)
        alive &= E >= 1 - f['max_loss']
        prof += alive & (gain >= PROFIT_DAY)
        if (d + 1) % f['pay_every'] == 0:
            can = alive & (E > 1) & (prof >= f['min_prof_days_payout'])
            if can.any():
                prof_amt = E - 1
                if f['pay_cap'] is not None:
                    prof_amt = np.where(npay < f['pay_cap_n'], np.minimum(prof_amt, f['pay_cap']), prof_amt)
                split = np.array(g['splits'])[np.minimum(trig, len(g['splits']) - 1)] if g else f['split']
                amt = np.where(can, split * prof_amt, 0.0)
                paid += amt
                E = np.where(can, 1.0, E)   # the whole profit leaves the account: above a cap it is deducted (Goat rewards page)
                first = np.where(can & (first < 0), d + 1, first)
                npay += can
                prof = np.where(can, 0, prof)
        if (d + 1) in WEEKS.values():
            by_week[d + 1] = paid.copy()
    return dict(paid=paid, first=first, by_week=by_week, blown=float(1 - alive.mean()))


def simulate(r, m, f, rng):
    """Both phases then the funded stage. r, m: daily return and worst point as fractions of the day's start."""
    alive = np.ones(PATHS, bool)
    days = np.zeros(PATHS)
    phases = []
    for tgt in f['phases']:
        out, d = run_phase(rng, r, m, tgt, f)
        phases.append({'pass': float((out == 1).mean()), 'fail': float((out == 0).mean()), 'timeout': float((out == 2).mean())})
        days += np.where(alive, d, 0)
        alive &= out == 1
    pf = float(alive.mean())
    res = {'funded': pf, 'phases': phases, 'median_days_to_funded': float(np.median(days[alive])) if alive.any() else None}
    fs = funded(rng, r, m, f, int(alive.sum()))
    fee = f['fee']
    if fs is None:
        res.update(p_any_withdrawal=0.0, median_days_to_first=None, payout_12m=0.0, ev=-fee, breakeven_fee=0.0,
                   weeks={}, funded_blown_12m=None)
        return res
    got = fs['paid'] > 0
    q = float(got.mean())
    mean_paid = float(fs['paid'].mean())
    refund = fee * q if f['refund'] else 0.0
    res['p_any_withdrawal'] = pf * q
    res['median_days_to_first'] = float(np.median(fs['first'][got])) if got.any() else None
    res['payout_12m'] = mean_paid
    res['funded_blown_12m'] = fs['blown']
    res['ev'] = pf * (mean_paid + refund) - fee
    res['breakeven_fee'] = pf * mean_paid / (1 - pf * q) if f['refund'] else pf * mean_paid
    res['weeks'] = {str(w): {k: float(np.percentile(fs['by_week'][dd], p)) for k, p in (('p25', 25), ('p50', 50), ('p75', 75))}
                    for w, dd in WEEKS.items()}
    return res
