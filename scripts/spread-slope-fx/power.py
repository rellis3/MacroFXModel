#!/usr/bin/env python3
"""spread-slope-fx, amendment A1: the power table. PRE-RESULTS.

Prereg: forge/SPREAD_SLOPE_FX_PREREG.md (registered 2026-12-17, before this ran).

This script computes ONLY the null sampling distribution of the estimator and the MDE
that follows from it. It never fits the regression on unpermuted signs, so no real
b1, b2 or b3 is computed, printed or stored anywhere. The sample counts, the SD of the
outcome and the SDs of the regressors are control-sample quantities, which the prereg
template allows before results.

Null design, per the prereg's uncertainty block: sign flips are applied in BLOCKS of
max(21, h) trading days and the same flip is applied to every market on a date, so the
null preserves both the serial correlation of the regressor and the cross-market
(dollar-factor) correlation. Flipping per row would destroy both and understate the SE.

  python3 scripts/spread-slope-fx/power.py
"""
import json, pathlib, sys
import numpy as np
import pandas as pd

SEED = 20261217
LOCKBOX = pd.Timestamp("2026-08-21")
HORIZONS = [20, 40]
DRAWS = 500
ZWIN, ZMIN = 250, 60
SIGWIN = 20
BAR = 0.05          # the desk's standing effect bar, in R_h sigma units
POWER_K = 2.8       # 80% power at alpha 0.05, two-sided

DATA = pathlib.Path("data/fx-short-term-fair-value")
OUT = pathlib.Path("analysis/output/spread-slope-fx")

# market -> (2y key, 10y key, fx key, invert: True if the FX series is foreign-per-USD)
MARKETS = {
    "DE": ("DE2", "DE10", "DEXUSEU", False),   # USD per EUR
    "JP": ("JP2", "JP10", "DEXJPUS", True),    # JPY per USD -> invert
    "CA": ("CA2", "CA10", "DEXCAUS", True),    # CAD per USD -> invert
    "AU": ("AU2", "AU10", "DEXUSAL", False),   # USD per AUD
    "GB": ("GB2", "GB10", "DEXUSUK", False),   # USD per GBP; GB2 is a 5y par yield -> descriptive only
}
POOL = ["DE", "JP", "CA", "AU"]                # primary pool: true 2y legs


def series(name):
    raw = json.loads((DATA / f"{name}.json").read_text())
    s = pd.Series({pd.Timestamp(p["date"]): float(p["value"]) for p in raw if p["value"] is not None})
    return s[~s.index.duplicated(keep="last")].sort_index()


def trailing_z(x):
    """(x_t - mean) / sd over the STRICTLY previous ZWIN rows (>= ZMIN). No lookahead.

    Amendment A1 (PRE-RESULTS, 2026-12-17): the prereg wrote z = x / sd. For a CHANGE
    variable whose mean is ~0 that is a z-score; for a persistent LEVEL like HP it is not
    - A1 measured sd(HP_z) = 4.97 with a mean near 5. Uncentred, b1 would be the spread
    effect at HP_z = 0, a state that never occurs, and the 0.05 bar would not be in
    per-standard-deviation units. Centring makes every regressor unit-variance so the bar
    reads as 'sigma of R per one-SD move in each regressor'. No outcome had been scored."""
    prev = x.shift(1)
    mu = prev.rolling(ZWIN, min_periods=ZMIN).mean()
    sd = prev.rolling(ZWIN, min_periods=ZMIN).std()
    return (x - mu) / sd.replace(0.0, np.nan)


def build(mkt):
    k2, k10, kfx, invert = MARKETS[mkt]
    us2, us10 = series("US2"), series("US10")
    f2, f10, fx = series(k2), series(k10), series(kfx)
    if invert:
        fx = 1.0 / fx
    df = pd.concat({"us2": us2, "us10": us10, "f2": f2, "f10": f10, "x": fx}, axis=1).dropna()
    if df.empty:
        return None
    df["LS"] = (df.us10 - df.f10) * 100.0      # bp
    df["SS"] = (df.us2 - df.f2) * 100.0        # bp
    df["HP"] = df.LS - df.SS                   # US 2s10s - foreign 2s10s, bp
    df["dLS"] = df.LS - df.LS.shift(20)
    r1 = np.log(df.x).diff()
    df["sig"] = r1.rolling(SIGWIN).std()
    df["mom"] = np.log(df.x) - np.log(df.x.shift(20))
    df["dLS_z"] = trailing_z(df.dLS)
    df["HP_z"] = trailing_z(df.HP)
    df["mom_z"] = trailing_z(df.mom)
    for h in HORIZONS:
        fwd = np.log(df.x.shift(-h)) - np.log(df.x)
        df[f"R{h}"] = fwd / (df.sig * np.sqrt(h))
        # the outcome date must be on or before the lockbox
        df[f"ok{h}"] = pd.Series(df.index, index=df.index).shift(-h) <= LOCKBOX
    return df


def panel(mkts, h):
    rows = []
    for m in mkts:
        df = build(m)
        if df is None:
            continue
        cols = ["dLS_z", "HP_z", "mom_z", f"R{h}", f"ok{h}"]
        d = df[cols].dropna()
        d = d[d[f"ok{h}"]]
        d = d.drop(columns=[f"ok{h}"]).rename(columns={f"R{h}": "R"})
        d["mkt"] = m
        d["date"] = d.index
        rows.append(d.reset_index(drop=True))
    return pd.concat(rows, ignore_index=True) if rows else pd.DataFrame()


def fit(y, X):
    """OLS; returns coefficients only. Called ONLY on permuted data."""
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    return beta



def cluster_se(y, X, cluster, j):
    """Block-clustered sandwich SE of coefficient j. Called on PERMUTED y only, so the
    residuals are null residuals; since a null fit explains nothing, its residual variance
    is an upper bound on the real one and this SE is conservative."""
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    u = y - X @ beta
    XtX_inv = np.linalg.pinv(X.T @ X)
    meat = np.zeros((X.shape[1], X.shape[1]))
    for g in np.unique(cluster):
        m = cluster == g
        Xg, ug = X[m], u[m]
        sg = Xg.T @ ug
        meat += np.outer(sg, sg)
    V = XtX_inv @ meat @ XtX_inv
    return float(np.sqrt(max(V[j, j], 0.0)))


def design(p, sign):
    """Columns: const, dLS_z, HP_z, dLS_z*HP_z, mom_z. `sign` flips dLS_z (and so the interaction)."""
    d = p.dLS_z.to_numpy() * sign
    hp = p.HP_z.to_numpy()
    return np.column_stack([np.ones(len(p)), d, hp, d * hp, p.mom_z.to_numpy()])


def block_signs(dates, block, rng):
    """One +1/-1 per block of `block` trading days, shared by every market on a date."""
    uniq = np.sort(pd.unique(dates))
    flip = rng.choice([-1.0, 1.0], size=int(np.ceil(len(uniq) / block)))
    per_date = dict(zip(uniq, np.repeat(flip, block)[: len(uniq)]))
    return np.array([per_date[d] for d in dates])


def run(mkts, label, out):
    rng = np.random.default_rng(SEED)
    for h in HORIZONS:
        p = panel(mkts, h)
        if p.empty:
            continue
        block = max(21, h)
        dates = p.date.to_numpy()
        y = p.R.to_numpy()
        uniq = np.sort(pd.unique(dates))
        n_dates = len(uniq)
        dcode = np.searchsorted(uniq, dates)
        mkt_u = list(dict.fromkeys(p.mkt))
        mcode = np.array([mkt_u.index(m) for m in p.mkt])
        nb = int(np.ceil(n_dates / block))
        blocks = np.array_split(np.arange(n_dates), nb)

        # --- null 1: block sign-flip of dLS_z, shared across markets. Kills b1 and b3. ---
        b1s, b3s = [], []
        for _ in range(DRAWS):
            flip = rng.choice([-1.0, 1.0], size=nb)
            per_date = np.concatenate([np.full(len(b), f) for b, f in zip(blocks, flip)])
            b = fit(y, design(p, per_date[dcode]))
            b1s.append(b[1]); b3s.append(b[3])

        # --- null 2: block-permute HP_z across dates (same blocks for every market). Kills b2. ---
        HPmat = np.full((n_dates, len(mkt_u)), np.nan)
        HPmat[dcode, mcode] = p.HP_z.to_numpy()
        ones = np.ones(len(p))
        b2s = []
        for _ in range(DRAWS):
            src = np.concatenate([blocks[i] for i in rng.permutation(nb)])[:n_dates]
            newhp = HPmat[src[dcode], mcode]
            keep = ~np.isnan(newhp)
            q = p.loc[keep].copy(); q["HP_z"] = newhp[keep]
            b = fit(y[keep], design(q, ones[keep]))
            b2s.append(b[2])

        # --- clustered sandwich SE on permuted data, as a conservative second estimate ---
        cl = np.repeat(np.arange(nb), [len(b) for b in blocks])[dcode]
        cse3, cse2 = [], []
        for _ in range(50):
            flip = rng.choice([-1.0, 1.0], size=nb)
            per_date = np.concatenate([np.full(len(b), f) for b, f in zip(blocks, flip)])
            Xp = design(p, per_date[dcode])
            cse3.append(cluster_se(y, Xp, cl, 3))
            cse2.append(cluster_se(y, Xp, cl, 2))
        cse3 = float(np.median(cse3)); cse2 = float(np.median(cse2))

        se3, se1, se2 = float(np.std(b3s, ddof=1)), float(np.std(b1s, ddof=1)), float(np.std(b2s, ddof=1))
        rec = {
            "cell": f"{label}-h{h}", "markets": mkts, "h": h,
            "n_rows": int(len(p)), "n_dates": int(n_dates),
            "n_blocks": nb, "block": block,
            "first": str(pd.Timestamp(uniq.min()).date()), "last": str(pd.Timestamp(uniq.max()).date()),
            "sd_R": float(np.std(y, ddof=1)),
            "sd_dLS_z": float(p.dLS_z.std()), "sd_HP_z": float(p.HP_z.std()),
            "null_mean_b3": float(np.mean(b3s)), "se_b3_signflip": se3, "se_b3_clustered": cse3,
            "se_b3": max(se3, cse3), "mde_b3": POWER_K * max(se3, cse3),
            "null_mean_b1": float(np.mean(b1s)), "se_b1": se1, "mde_b1": POWER_K * se1,
            "null_mean_b2": float(np.mean(b2s)), "se_b2_perm": se2, "se_b2_clustered": cse2,
            "se_b2": max(se2, cse2), "mde_b2": POWER_K * max(se2, cse2),
            "bar": BAR, "powered_at_bar": bool(POWER_K * max(se3, cse3) <= BAR),
            "per_market_rows": {m: int((p.mkt == m).sum()) for m in mkts},
        }
        out.append(rec)
        print(f"{rec['cell']:<20} n {rec['n_rows']:>6}  dates {rec['n_dates']:>5}  blocks {rec['n_blocks']:>4}  "
              f"sd(R) {rec['sd_R']:.3f}  SE(b3) flip {se3:.4f} / clust {cse3:.4f}  "
              f"MDE(b3) {rec['mde_b3']:.3f}  "
              f"{'POWERED' if rec['powered_at_bar'] else 'UNDERPOWERED'} at bar {BAR}", flush=True)


def main():
    out = []
    run(POOL, "primary", out)
    run(["DE"], "eurusd", out)
    run(["GB"], "gb-descriptive", out)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "a1_power.json").write_text(json.dumps(
        {"study": "spread-slope-fx", "amendment": "A1", "stage": "PRE-RESULTS", "seed": SEED,
         "draws": DRAWS, "lockbox": str(LOCKBOX.date()), "power_k": POWER_K, "bar": BAR,
         "note": "Null sampling distribution only. No unpermuted regression was fitted.",
         "cells": out}, indent=2))
    print(f"\nwrote {OUT/'a1_power.json'}")


if __name__ == "__main__":
    main()
