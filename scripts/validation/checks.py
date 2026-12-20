"""Validation checklist: the statistical checks, generic over any system.

Feed it a daily net return series (account fraction, one value per trading day, 0 on flat days), the dates, optionally a
per-trade R series in trade order. Each function returns a dict of numbers plus `pass` (True/False/None for descriptive).
The checklist and its pass marks: .claude/skills/validation-checklist/SKILL.md. Adapters per system live beside this
file (run_<system>.py); they own the system's engine calls (costs, neighbourhood, exits) and call these functions.

No function here reads data or chooses a parameter: everything arrives as arguments, so a study's prereg fixes them.
"""
import math

import numpy as np
import pandas as pd
from scipy import stats

EULER = 0.5772156649015329


# ----------------------------------------------------------------------------------------------- basics
def sharpe_ann(r, periods=252):
    r = np.asarray(r, float)
    r = r[np.isfinite(r)]
    s = r.std(ddof=1)
    return float(r.mean() / s * math.sqrt(periods)) if s > 0 else 0.0


def week_ids(dates):
    iso = pd.DatetimeIndex(pd.to_datetime(dates)).isocalendar()
    return (iso.year.astype(int) * 100 + iso.week.astype(int)).to_numpy()


def cluster_boot(r, clusters, rng, stat=np.mean, B=2000):
    """Percentile CI of stat(r), resampling whole clusters (e.g. ISO weeks) with replacement."""
    r = np.asarray(r, float)
    u, inv = np.unique(clusters, return_inverse=True)
    order = np.argsort(inv, kind="stable")
    bounds = np.searchsorted(inv[order], np.arange(len(u) + 1))
    groups = [order[bounds[i]:bounds[i + 1]] for i in range(len(u))]
    vals = np.empty(B)
    for b in range(B):
        pick = rng.integers(0, len(groups), len(groups))
        vals[b] = stat(r[np.concatenate([groups[i] for i in pick])])
    return [float(np.percentile(vals, 2.5)), float(np.percentile(vals, 97.5))]


def drawdown_stats(r):
    """Max drawdown depth (fraction) and longest underwater spell (periods) of the compounded path of r."""
    eq = np.cumprod(1.0 + np.asarray(r, float))
    peak = np.maximum.accumulate(np.concatenate([[1.0], eq]))[1:]
    dd = 1.0 - eq / peak
    under = dd > 1e-12
    longest = cur = 0
    for u in under:
        cur = cur + 1 if u else 0
        longest = max(longest, cur)
    return float(dd.max()), int(longest), dd


# ----------------------------------------------------------------------------------------------- check 1
def deflated_sharpe(r, n_trials):
    """Bailey & Lopez de Prado (2014). Per-period SR; benchmark SR0 = expected max of n_trials zero-edge SR estimates,
    whose sampling variance is the skew/kurtosis-adjusted variance of an SR estimate at zero (conservative stand-in when
    the trials' own SR spread is not on file). Returns the probability that the true SR exceeds SR0."""
    r = np.asarray(r, float)
    r = r[np.isfinite(r)]
    T = len(r)
    sr = r.mean() / r.std(ddof=1)
    g3 = float(stats.skew(r))
    g4 = float(stats.kurtosis(r, fisher=False))
    var0 = 1.0 / (T - 1)  # variance of SR-hat when true SR = 0 (skew/kurt terms vanish at SR = 0)
    if n_trials > 1:
        z1 = stats.norm.ppf(1 - 1.0 / n_trials)
        z2 = stats.norm.ppf(1 - 1.0 / (n_trials * math.e))
        sr0 = math.sqrt(var0) * ((1 - EULER) * z1 + EULER * z2)
    else:
        sr0 = 0.0
    denom = math.sqrt(max(1e-12, 1 - g3 * sr + (g4 - 1) / 4.0 * sr ** 2))
    dsr = float(stats.norm.cdf((sr - sr0) * math.sqrt(T - 1) / denom))
    return dict(T=T, sr_period=float(sr), sr_ann=float(sr * math.sqrt(252)), skew=g3, kurt=g4, n_trials=n_trials,
                sr0_period=float(sr0), sr0_ann=float(sr0 * math.sqrt(252)), dsr=dsr)


# ----------------------------------------------------------------------------------------------- check 2
def out_of_time(r, dates, min_days=100, share_cap=0.5, frac_years=0.7):
    r = np.asarray(r, float)
    d = pd.DatetimeIndex(pd.to_datetime(dates))
    s = pd.Series(r, index=d)
    yr = s.groupby(s.index.year)
    years = {int(y): dict(n=int(len(v)), net=float(v.sum()), sharpe=sharpe_ann(v.to_numpy())) for y, v in yr}
    full = {y: v for y, v in years.items() if v["n"] >= min_days}
    pos = sum(v["net"] > 0 for v in full.values())
    half = len(r) // 2
    h1, h2 = sharpe_ann(r[:half]), sharpe_ann(r[half:])
    total = float(r.sum())
    best_year = max(full, key=lambda y: full[y]["net"])
    best_share = full[best_year]["net"] / total if total > 0 else float("inf")
    ok = (pos / len(full) >= frac_years) and h1 > 0 and h2 > 0 and best_share <= share_cap
    return dict(years=years, full_years=len(full), positive_years=pos, frac_positive=pos / len(full),
                sharpe_h1=h1, sharpe_h2=h2, total_net=total, best_year=best_year, best_year_share=best_share, **{"pass": bool(ok)})


# ----------------------------------------------------------------------------------------------- check 7
def ljung_box(x, lags=5):
    from statsmodels.stats.diagnostic import acorr_ljungbox
    out = acorr_ljungbox(np.asarray(x, float), lags=list(range(1, lags + 1)), return_df=True)
    acf = [float(pd.Series(x).autocorr(k)) for k in range(1, lags + 1)]
    return dict(acf=acf, lb_p=[float(p) for p in out["lb_pvalue"]])


def runs_test(wins):
    w = np.asarray(wins, bool)
    n1, n2 = int(w.sum()), int((~w).sum())
    runs = 1 + int((w[1:] != w[:-1]).sum())
    mu = 2 * n1 * n2 / (n1 + n2) + 1
    var = 2 * n1 * n2 * (2 * n1 * n2 - n1 - n2) / ((n1 + n2) ** 2 * (n1 + n2 - 1))
    z = (runs - mu) / math.sqrt(var)
    return dict(n_win=n1, n_loss=n2, runs=runs, expected=mu, z=float(z), p=float(2 * stats.norm.sf(abs(z))))


def longest_streak(wins, value=False):
    best = cur = 0
    for w in wins:
        cur = cur + 1 if bool(w) == value else 0
        best = max(best, cur)
    return best


def stationary_block_indices(n, mean_block, rng):
    idx = np.empty(n, int)
    i = 0
    p = 1.0 / mean_block
    while i < n:
        start = rng.integers(0, n)
        L = rng.geometric(p)
        for k in range(L):
            if i >= n:
                break
            idx[i] = (start + k) % n
            i += 1
    return idx


def drawdown_vs_shuffles(r, rng, draws=2000, mean_block=20):
    r = np.asarray(r, float)
    mdd, dur, _ = drawdown_stats(r)
    iid_d, iid_t, blk_d, blk_t = [], [], [], []
    for _ in range(draws):
        a, b, _ = drawdown_stats(r[rng.permutation(len(r))])
        iid_d.append(a), iid_t.append(b)
        a, b, _ = drawdown_stats(r[stationary_block_indices(len(r), mean_block, rng)])
        blk_d.append(a), blk_t.append(b)
    pct = lambda v, arr: float((np.asarray(arr) < v).mean() * 100)
    q = lambda arr: [float(np.percentile(arr, x)) for x in (5, 50, 95)]
    clustered = mdd > np.percentile(iid_d, 95)
    return dict(max_dd=mdd, longest_dd_days=dur,
                iid=dict(dd_q5_50_95=q(iid_d), dur_q5_50_95=q(iid_t), dd_pct=pct(mdd, iid_d), dur_pct=pct(dur, iid_t)),
                block=dict(mean_block=mean_block, dd_q5_50_95=q(blk_d), dur_q5_50_95=q(blk_t),
                           dd_pct=pct(mdd, blk_d), dur_pct=pct(dur, blk_t)),
                flag="CLUSTERED" if clustered else "I.I.D. ADEQUATE")


def after_drawdown(R, rng, horizon=20, draws=2000):
    """C.OG's expansion question: mean of the next `horizon` trades after an entry made while the per-trade equity
    sits deeper in drawdown than its median drawdown depth, vs after the other entries. Shuffle trade order for the null.
    The state at trade i uses trades < i only (equity before the trade is taken)."""
    R = np.asarray(R, float)

    def stat(x):
        eq = np.cumprod(1 + x)
        before = np.concatenate([[1.0], eq[:-1]])            # equity before trade i
        peak = np.maximum.accumulate(before)
        dd = 1 - before / peak
        thr = np.median(dd[dd > 0]) if (dd > 0).any() else 0.0
        cs = np.concatenate([[0.0], np.cumsum(x)])
        n = len(x)
        idx = np.arange(n - horizon)
        fwd = (cs[idx + horizon] - cs[idx]) / horizon        # mean of trades i .. i+h-1 (trade i included: it is taken in that state)
        deep = dd[idx] > thr
        return float(fwd[deep].mean() - fwd[~deep].mean()), float(fwd[deep].mean()), float(fwd[~deep].mean()), int(deep.sum()), float(thr)

    diff, m_in, m_out, n_in, thr = stat(R)
    null = np.array([stat(R[rng.permutation(len(R))])[0] for _ in range(draws)])
    return dict(horizon=horizon, threshold_dd=thr, n_entries_in_dd=n_in, mean_next_in_dd=m_in, mean_next_other=m_out,
                diff=diff, null_pct=float((null < diff).mean() * 100),
                null_q5_50_95=[float(np.percentile(null, x)) for x in (5, 50, 95)])


def trade_sequence(R, daily_r, rng, draws=2000, mean_block=20, horizon=20):
    R = np.asarray(R, float)
    wins = R > 0
    real_streak = longest_streak(wins, False)
    sh = [longest_streak(wins[rng.permutation(len(wins))], False) for _ in range(draws)]
    return dict(ljung_box=ljung_box(R), runs=runs_test(wins),
                longest_losing_streak=real_streak,
                streak_null_q5_50_95=[float(np.percentile(sh, x)) for x in (5, 50, 95)],
                streak_pct=float((np.asarray(sh) < real_streak).mean() * 100),
                drawdown=drawdown_vs_shuffles(daily_r, rng, draws, mean_block),
                after_drawdown=after_drawdown(R, rng, horizon, draws), **{"pass": None})
