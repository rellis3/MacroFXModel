"""Q1 of forge/MULTIVERSE_ENGINE_PREREG.md: is the date-block resampler realistic?

    python scripts/multiverse-engine/realism.py --all           # laptop, real libraries, to 2026-08-21
    python scripts/multiverse-engine/realism.py --dev EURUSD    # cloud plumbing check on a dev library (no verdict)

Per instrument: excess kurtosis of session returns; |r| autocorrelation at lags 1-10 (real, with a 95% moving-block
bootstrap band, vs the median over 20 universes); the gate's classifier AUC on 20-session windows; and, across the
panel, how far the synthetic cross-market correlation matrix sits from the real one.
GATE Q1: AUC < 0.60 on >= 80% of instruments AND synthetic |r| ACF lags 1-5 inside the real band on >= 80%.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from scipy.stats import kurtosis
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import cross_val_score, StratifiedKFold

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from multiverse import Panel, Universe  # noqa: E402

WIN = 20
N_UNIV_ACF = 20
B_BAND = 500


def acf_abs(x: np.ndarray, lags=range(1, 11)) -> np.ndarray:
    a = np.abs(x) - np.abs(x).mean()
    d = (a * a).sum()
    return np.array([(a[l:] * a[:-l]).sum() / d for l in lags])


def acf_band(x: np.ndarray, rng, block=20, B=B_BAND) -> tuple[np.ndarray, np.ndarray]:
    """95% moving-block bootstrap band of the real |r| ACF estimate (lags 1-10)."""
    n = len(x); nb = int(np.ceil(n / block)); out = []
    for _ in range(B):
        s = rng.integers(0, n - block + 1, size=nb)
        out.append(acf_abs(np.concatenate([x[i:i + block] for i in s])[:n]))
    out = np.array(out)
    return np.quantile(out, 0.025, axis=0), np.quantile(out, 0.975, axis=0)


def window_features(r: np.ndarray, rv: np.ndarray, sig: np.ndarray, rng_sig: np.ndarray) -> np.ndarray:
    """Features of consecutive non-overlapping 20-session windows (prereg section 3)."""
    rows = []
    for s in range(0, len(r) - WIN + 1, WIN):
        rr, vv, ss, gg = r[s:s + WIN], rv[s:s + WIN], sig[s:s + WIN], rng_sig[s:s + WIN]
        if not (np.all(np.isfinite(ss)) and np.all(vv > 0)):
            continue
        z = rr / ss; cum = np.cumsum(z)
        a = np.abs(rr) - np.abs(rr).mean()
        ac1 = (a[1:] * a[:-1]).sum() / max((a * a).sum(), 1e-30)
        rows.append([np.log(vv.mean()), np.log(vv).std(), ac1, kurtosis(z), gg.mean(),
                     (np.maximum.accumulate(cum) - cum).max()])
    return np.array(rows)


def series(panel_or_u, a: int, synth: bool):
    """Session return, RV, sigma_pt and range/sigma for instrument a, available sessions only, in order."""
    if synth:
        u = panel_or_u; has = u.has[a]
        r = u.r[a][has]; rv = u.rv()[a][has]; sig = u.sigma_pt()[a][has]
        _, H, L = u.chl(a); H = H[has]; L = L[has]
    else:
        p = panel_or_u; has = p.has[a]
        r = p.r[a][has]; rv = p.rv[a][has]; sig, _ = C.sigma_and_volmom(rv)
        H = p.H[a][has]; L = p.L[a][has]
    rng_sig = (H.max(1) - L.min(1)) / sig
    return r, rv, sig, rng_sig


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("insts", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--dev", action="store_true")
    a = ap.parse_args()
    rng = np.random.default_rng(C.SEED)
    panel = Panel.load(None if a.all or not a.insts else [i.upper() for i in a.insts], dev=a.dev)
    univs = [Universe.draw(panel, rng) for _ in range(N_UNIV_ACF)]
    out = dict(dev=a.dev, seed=C.SEED, insts={}, end=C.LOCKBOX_END)
    for i, inst in enumerate(panel.insts):
        r, rv, sig, gs = series(panel, i, False)
        lo, hi = acf_band(r, rng)
        real_acf = acf_abs(r)
        syn_acf = np.median([acf_abs(series(u, i, True)[0]) for u in univs], axis=0)
        inside = bool(np.all((syn_acf[:5] >= lo[:5]) & (syn_acf[:5] <= hi[:5])))
        fr = window_features(r, rv, sig, gs)
        rs, rvs, ss, gss = series(univs[0], i, True)
        fs = window_features(rs, rvs, ss, gss)
        X = np.vstack([fr, fs]); y = np.r_[np.ones(len(fr)), np.zeros(len(fs))]
        ok = np.all(np.isfinite(X), axis=1)
        cv = StratifiedKFold(5, shuffle=True, random_state=C.SEED)
        auc = float(cross_val_score(HistGradientBoostingClassifier(random_state=C.SEED), X[ok], y[ok], cv=cv,
                                    scoring="roc_auc").mean())
        out["insts"][inst] = dict(n=int(len(r)), kurt_real=float(kurtosis(r / sig, nan_policy="omit")),
                                  kurt_syn=float(kurtosis(rs / ss, nan_policy="omit")), acf_real=real_acf.round(4).tolist(),
                                  acf_band_lo=lo.round(4).tolist(), acf_band_hi=hi.round(4).tolist(),
                                  acf_syn=syn_acf.round(4).tolist(), acf_inside=inside, auc=round(auc, 4),
                                  windows=[int(len(fr)), int(len(fs))])
        print(f"{inst}: AUC {auc:.3f}  |r| ACF1-5 real {real_acf[:5].round(3)} syn {syn_acf[:5].round(3)} inside={inside}")
    if len(panel.insts) > 1:
        def corr(rmat, has):
            m = np.where(has, rmat, np.nan)
            import pandas as pd
            return pd.DataFrame(m.T).corr(min_periods=50).values
        cr = corr(panel.r, panel.has); cs = corr(univs[0].r, univs[0].has)
        iu = np.triu_indices(len(panel.insts), 1)
        out["corr_mean_abs_diff"] = float(np.nanmean(np.abs(cr[iu] - cs[iu])))
        print(f"cross-market correlation: mean |real - synthetic| = {out['corr_mean_abs_diff']:.4f}")
    v = list(out["insts"].values())
    out["gate"] = dict(auc_share=float(np.mean([x["auc"] < 0.60 for x in v])),
                       acf_share=float(np.mean([x["acf_inside"] for x in v])))
    out["gate"]["pass"] = bool(out["gate"]["auc_share"] >= 0.8 and out["gate"]["acf_share"] >= 0.8)
    print(f"GATE Q1: AUC<0.60 share {out['gate']['auc_share']:.2f}, ACF inside share {out['gate']['acf_share']:.2f} "
          f"-> {'PASS' if out['gate']['pass'] else 'FAIL'}{'  (DEV DATA: no verdict)' if a.dev else ''}")
    C.OUT.mkdir(parents=True, exist_ok=True)
    (C.OUT / f"realism{'_dev' if a.dev else ''}.json").write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
