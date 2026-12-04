"""Layer combiner and the shared walk-forward fit for cut layers (book section 27, the layer structure).

Base = the Forecast lines (analysis/output/forecast_history/<I>.csv, main repo copy, never edited), or with VTS_BASE=qlike
the daily-rebuilt QLIKE CFD lines (Q3); those layers go to layers_qlike/ so the two bases never mix.
A layer = layers/<name>/<I>.csv (date, m_<line>_p<50|75|90>: a multiplier on that line and quantile, 1 = no change)
plus layers/<name>/meta.json. Layers multiply; a layer never reads another layer's output.

Scoring (out of sample only, 6-month blocks from 2020-10-01, the multiplier for each block fitted on the 3 years before):
  pinball loss of p50/p75/p90 for HL, O-H, O-L, |O-C| (the proper score for a quantile line; lower = better),
  shown as % change vs the base with a 95% session-bootstrap range and blocks better / all;
  beyond rates vs 50 / 25 / 10; the R1 cut table with the layer on.

    python scripts/vol-term-structure/layers.py EURUSD calm,weekday,event     (with/without table)
"""
import json
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parents[2]
MAIN = Path(os.environ.get("MFX_MAIN", r"c:/Users/relli/OneDrive/Documents/Programming/Trading/v2 trading model/MacroFXModel"))
FH = MAIN / "analysis" / "output" / "forecast_history"
BASE = os.environ.get("VTS_BASE", "forecast")              # forecast | qlike (daily-rebuilt QLIKE CFD lines; own folder)
LDIR = HERE / "analysis" / "output" / "vol-term-structure-surface" / ("layers" if BASE == "forecast" else "layers_qlike")
LINES = ["hl", "oh", "ol", "oc"]
TAUS = {50: 0.5, 75: 0.75, 90: 0.9}
MCOLS = [f"m_{ln}_p{t}" for ln in LINES for t in TAUS]
FIRST_TEST = pd.Timestamp("2020-10-01")
CAL_YEARS = 3
FWD = pd.Timestamp("2026-12-04")            # forward holdout starts here
RNG = np.random.default_rng(20261203)


def base(name):
    import r1_residuals as R1
    f = pd.read_csv(FH / f"{name}.csv")
    f["date"] = pd.to_datetime(f["date"])
    return R1.swap_base(f.sort_values("date").reset_index(drop=True).copy(), name)


def blocks(last):
    out, s = [], FIRST_TEST
    while s <= last:
        e = s + pd.DateOffset(months=6)
        out.append((s, min(e, last + pd.Timedelta(days=1))))
        s = e
    return out


def fit_cut(f, labels, neutral=(), min_n=60, shuffle=False, seed=0):
    """Walk-forward multiplier per line, quantile and label: tau-quantile(actual/p50 | label) / tau-quantile(actual/p50 | all),
    fitted on the 3 years before each block (v1, 2026-12-03, used the median for all three quantiles: it fixed HL p50 on
    calm days but stretched the p90 tails too far). Labels in `neutral` (or unseen / thin) get 1. shuffle=True: the placebo, labels permuted
    across days (within the calibration and within the test block separately)."""
    lab = pd.Series(np.asarray(labels, dtype=object), index=f.index)
    rng = np.random.default_rng(seed)
    M = pd.DataFrame(1.0, index=f.index, columns=MCOLS)
    fits = {}
    last = f["date"].max()
    for s, e in blocks(last) + [(FWD, FWD + pd.Timedelta(days=3650))]:
        cal = (f["date"] >= s - pd.DateOffset(years=CAL_YEARS)) & (f["date"] < s) & (f["date"] < FWD)
        te = (f["date"] >= s) & (f["date"] < e)
        lc, lt = lab[cal].copy(), lab[te].copy()
        if shuffle:
            lc[:] = rng.permutation(lc.to_numpy())
            lt[:] = rng.permutation(lt.to_numpy())
        bf = {}
        for ln in LINES:
            ratio = (f.loc[cal, f"r_{ln}"] / f.loc[cal, f"pit_{ln}_p50"]).where(lambda x: np.isfinite(x))
            for k in pd.unique(lc):
                if k is None or (isinstance(k, float) and np.isnan(k)) or k in neutral:
                    continue
                r = ratio[lc == k].dropna()
                if len(r) < min_n:
                    continue
                idx = lt.index[lt.to_numpy() == k]
                for t, tau in TAUS.items():
                    m = float(r.quantile(tau) / ratio.quantile(tau))
                    bf[(f"{ln}_p{t}", k)] = round(m, 4)
                    M.loc[idx, f"m_{ln}_p{t}"] = m
        fits[str(s.date())] = {f"{ln}|{k}": v for (ln, k), v in bf.items()}
    return M, fits


def pinball(a, q, tau):
    return (tau - (a < q)) * (a - q)


def losses(f, M=None):
    """per-session pinball loss summed over the 4 lines x 3 quantiles (rows with all present), and beyond flags."""
    tot = np.zeros(len(f))
    ok = np.ones(len(f), bool)
    beyond = {}
    for ln in LINES:
        a = f[f"r_{ln}"].to_numpy(float)
        for t, tau in TAUS.items():
            m = 1.0 if M is None else M[f"m_{ln}_p{t}"].to_numpy(float)
            q = f[f"pit_{ln}_p{t}"].to_numpy(float) * m
            ok &= np.isfinite(a) & np.isfinite(q)
            tot += np.nan_to_num(pinball(a, q, tau) / f["pit_hl_p50"].to_numpy(float))     # scale-free: in HL p50 units
            beyond[f"{ln}_p{t}"] = (a > q).astype(float)
    return tot, ok, beyond


def compare(f, M_new, M_old=None, sel=None):
    """% change in pinball loss of M_new vs M_old (None = base) on test rows, session bootstrap, per block."""
    l1, ok1, b1 = losses(f, M_new)
    l0, ok0, b0 = losses(f, M_old)
    m = ok1 & ok0 & (f["date"] >= FIRST_TEST).to_numpy() & (f["date"] < FWD).to_numpy()
    if sel is not None:
        m &= sel
    x1, x0 = l1[m], l0[m]
    if len(x1) < 30:
        return None
    B = RNG.integers(0, len(x1), (1000, len(x1)))
    bs = 100 * (x1[B].sum(1) / x0[B].sum(1) - 1)
    d = f["date"][m].reset_index(drop=True)
    blk = []
    for s, e in blocks(f["date"].max()):
        k = ((d >= s) & (d < e)).to_numpy()
        if k.sum() > 20:
            blk.append(round(float(100 * (x1[k].sum() / x0[k].sum() - 1)), 2))
    br = {k: round(float(np.mean(v[m]) * 100), 1) for k, v in b1.items()}
    per = {}
    for ln in LINES:
        a = f[f"r_{ln}"].to_numpy(float)
        for t, tau in TAUS.items():
            q = f[f"pit_{ln}_p{t}"].to_numpy(float)
            m1 = 1.0 if M_new is None else M_new[f"m_{ln}_p{t}"].to_numpy(float)
            m0 = 1.0 if M_old is None else M_old[f"m_{ln}_p{t}"].to_numpy(float)
            per[f"{ln}_p{t}"] = round(float(100 * (pinball(a, q * m1, tau)[m].sum() / pinball(a, q * m0, tau)[m].sum() - 1)), 2)
    return {"pinball_change_pct": [round(float(100 * (x1.sum() / x0.sum() - 1)), 2), round(float(np.percentile(bs, 2.5)), 2),
                                   round(float(np.percentile(bs, 97.5)), 2), int(m.sum())],
            "blocks_better": f"{sum(b < 0 for b in blk)}/{len(blk)}", "blocks": blk, "beyond_pct": br, "per_line_pct": per}


def load_layer(name, inst, f):
    p = LDIR / name / f"{inst}.csv"
    L = pd.read_csv(p)
    L["date"] = pd.to_datetime(L["date"])
    L = L.set_index("date").reindex(f["date"]).fillna(1.0)
    return L[MCOLS].reset_index(drop=True)


def stack(f, inst, names):
    M = pd.DataFrame(1.0, index=f.index, columns=MCOLS)
    for n in names:
        M = M * load_layer(n, inst, f)
    return M


def write_layer(name, inst, f, M, fits, meta_extra, placebo_M):
    d = LDIR / name
    d.mkdir(parents=True, exist_ok=True)
    out = pd.concat([f[["date"]].reset_index(drop=True), M.reset_index(drop=True).round(4)], axis=1)
    out.assign(date=out["date"].dt.strftime("%Y-%m-%d")).to_csv(d / f"{inst}.csv", index=False)
    res = {"instrument": inst, "fits_per_block": fits, "vs_base": compare(f, M), "placebo_vs_base": compare(f, placebo_M)}
    res.update(meta_extra)
    (d / f"score_{inst}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    return res


def write_meta(name, meta):
    d = LDIR / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "meta.json").write_text(json.dumps(meta, indent=1), encoding="utf-8")


def with_without(inst, names):
    f = base(inst)
    full = stack(f, inst, names)
    res = {"instrument": inst, "layers": names, "full_stack_vs_base": compare(f, full), "alone": {}, "removed_from_stack": {}}
    for n in names:
        res["alone"][n] = compare(f, stack(f, inst, [n]))
        rest = [x for x in names if x != n]
        # removing n from the stack: the stack without n vs the full stack (positive = the stack is worse without it)
        res["removed_from_stack"][n] = compare(f, stack(f, inst, rest), full)
        c = res["removed_from_stack"][n]
        res["removed_from_stack"][n]["redundant"] = bool(c is not None and c["pinball_change_pct"][1] <= 0)
    (LDIR / f"combined_{inst}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"{inst} stack {names}: {res['full_stack_vs_base']['pinball_change_pct']} blocks {res['full_stack_vs_base']['blocks_better']}")
    for n in names:
        print(f"   {n}: alone {res['alone'][n]['pinball_change_pct']}  removed -> {res['removed_from_stack'][n]['pinball_change_pct']} redundant {res['removed_from_stack'][n]['redundant']}")
    return res


if __name__ == "__main__":
    names = sys.argv[2].split(",") if len(sys.argv) > 2 else os.environ.get("VTS_LAYERS", "calm").split(",")
    insts = sys.argv[1].split(",") if len(sys.argv) > 1 else ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    for i in insts:
        with_without(i, names)
