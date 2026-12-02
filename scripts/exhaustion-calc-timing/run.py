"""exhaustion-calc-timing (forge/EXHAUSTION_CALC_TIMING_PREREG.md): which vol calc, and which calculation time, lands
Jordan's lines (HL, Close+, Close-) best as EXHAUSTION lines, scored by pinball loss (the proper score for a
percentile line) instead of QLIKE. GC / NQ / 6E futures, research window only (<= 2026-08-21).

    python scripts/exhaustion-calc-timing/run.py SYM [--smoke]

Anchors (the time the lines are drawn; window runs to 22:00 London; lines measured from the price at the anchor):
  g2300 = 23:00 London the evening before, 0000 = 00:00 London (current), 0700, 0800, us = 09:30 New York.
Calcs: every ladder-v2 arm (walk-forward by year, as the live race) + N7_ALL (the shadow calc) + SOFAR (HARCJ plus the
realised variance from the previous NY close to the anchor, walk-forward OLS on the window's log range) + NAIVE
(trailing 20-session median of the same window target: the benchmark for skill).
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT)); sys.path.insert(0, str(ROOT / "scripts/ladder-v2"))
import ladder as L  # noqa: E402
from forge import vol as V  # noqa: E402

SEED, B, BLOCK = 20261201, 2000, 63
LINES, TAUS = ("hl", "cup", "cdn"), (0.50, 0.75, 0.90)
FIT0, TEST = 2018, range(2021, 2027)
HALVES = {"2021-23": (2021, 2023), "2024-26": (2024, 2026)}
PICK = range(2022, 2027)          # A1: picks need a scored year behind them; pick-based tests run 2022 -> 2026-08
ANCHORS = ("g2300", "0000", "0700", "0800", "us")
BUILD = {"GOLD": "analysis/output/ladder-per-line/build/gold", "NQ": "analysis/output/ladder-per-line/build/nq",
         "EURUSD": "analysis/output/ladder-per-line/build/eurusd"}
OUT = ROOT / "analysis/output/exhaustion-calc-timing"


# ------------------------------------------------------------------ calcs (daily sigma, %, known before 00:00 London)
def calcs(sym):
    os.environ["LADDER_OUT"] = BUILD[sym]
    L.TAUS = (50, 75, 90)
    S = pd.read_parquet(ROOT / BUILD[sym] / "rows_F.parquet")
    S["rel"] = S["A0"] / S["A0"].rolling(250, min_periods=60).median().shift(1)
    arms = list(L.arms_for(sym))
    T = L.walk_forward(S, sym, "F", arms, quiet=True).sort_values("date")
    T = T[T["date"] <= L.LOCK]
    Cc = T.set_index(pd.to_datetime(T["date"]))[arms].astype(float)
    W = pd.read_parquet(ROOT / f"analysis/output/gold-rolling-mae-window/widths/F_{sym}.parquet")
    Cc["N7_ALL"] = W.set_index(pd.to_datetime(W["date"]))["sig"].reindex(Cc.index)
    return Cc


# ------------------------------------------------------------------ window targets per anchor
def windows(sym):
    m = L.load_m1(sym, "F", "unadj")
    m = m[m.index < pd.Timestamp("2026-08-22 23:00", tz="UTC")]
    lt = m.index.tz_convert("Europe/London").tz_localize(None)
    ny = m.index.tz_convert("America/New_York").tz_localize(None)
    O, H, Lo, C = (m[c].to_numpy(float) for c in ("open", "high", "low", "close"))
    lr = np.r_[0.0, np.diff(np.log(C))] ** 2                               # 1-min squared log returns
    cs = np.cumsum(lr)
    ldate = lt.normalize()
    nyc = (ny - pd.Timedelta(hours=17)).normalize()                         # NY-close day key
    days = pd.DatetimeIndex(sorted(set(ldate[(lt.hour < 22) & (lt.dayofweek < 5)])))
    t_ns = m.index.as_unit("ns").asi8
    rows = []
    for d in days:
        if d > L.LOCK:
            continue
        end = pd.Timestamp(d + pd.Timedelta(hours=22)).tz_localize("Europe/London").value
        nyclose = (pd.Timestamp(d).tz_localize("Europe/London").tz_convert("America/New_York").tz_localize(None)
                   - pd.Timedelta(hours=7)).normalize() + pd.Timedelta(hours=17)   # last 17:00 NY before 00:00 London
        nyc_ns = nyclose.tz_localize("America/New_York").value
        at = {"g2300": pd.Timestamp(d - pd.Timedelta(hours=1)).tz_localize("Europe/London").value,
              "0000": pd.Timestamp(d).tz_localize("Europe/London").value,
              "0700": pd.Timestamp(d + pd.Timedelta(hours=7)).tz_localize("Europe/London").value,
              "0800": pd.Timestamp(d + pd.Timedelta(hours=8)).tz_localize("Europe/London").value,
              "us": pd.Timestamp(d + pd.Timedelta(hours=9, minutes=30)).tz_localize("America/New_York").value}
        i_end = np.searchsorted(t_ns, end)
        i_nyc = np.searchsorted(t_ns, nyc_ns)
        for a, ts in at.items():
            i0 = np.searchsorted(t_ns, ts)
            nmin = (end - ts) / 6e10
            if i0 >= i_end or (i_end - i0) < 0.8 * nmin:
                continue
            p = O[i0]
            hi, lo, cl = H[i0:i_end].max(), Lo[i0:i_end].min(), C[i_end - 1]
            c = (cl - p) / p * 100
            sofar = cs[i0 - 1] - cs[i_nyc - 1] if i0 > i_nyc and i_nyc > 0 else np.nan
            rows.append((d, a, (hi - lo) / p * 100, c if c > 0 else np.nan, -c if c < 0 else np.nan,
                         np.sqrt(sofar) * 100 if np.isfinite(sofar) and sofar > 0 else np.nan))
    return pd.DataFrame(rows, columns=["date", "anchor", "hl", "cup", "cdn", "sofar"])


# ------------------------------------------------------------------ scoring
def pinball(y, q, t):
    u = y - q
    return np.where(np.isfinite(y) & np.isfinite(q), np.maximum(t * u, (t - 1) * u), np.nan)


def lines_for(sig, y, yrs, t):
    """Walk-forward width multiplier per test year (fitted on FIT0..Y-1), line = m * sigma."""
    out = np.full(len(y), np.nan)
    for Y in TEST:
        tr = (yrs >= FIT0) & (yrs < Y) & np.isfinite(sig) & np.isfinite(y)
        te = yrs == Y
        if tr.sum() >= 30 and te.any():
            out[te] = V.fit_width_multiplier(sig[tr], y[tr], t) * sig[te]
    return out


def sofar_sigma(base, sofar, hl, yrs):
    """Walk-forward OLS: log(window HL) on [1, log base sigma, log so-far vol]; sigma' = exp(fit)."""
    out = np.full(len(hl), np.nan)
    X = np.column_stack([np.ones(len(hl)), np.log(base), np.log(np.maximum(sofar, 1e-6))])
    yy = np.log(hl)
    ok = np.isfinite(X).all(axis=1) & np.isfinite(yy)
    for Y in TEST:
        tr = ok & (yrs >= FIT0) & (yrs < Y)
        te = (yrs == Y) & np.isfinite(X).all(axis=1)
        if tr.sum() >= 100:
            coef, *_ = np.linalg.lstsq(X[tr], yy[tr], rcond=None)
            out[te] = np.exp(X[te] @ coef)
    return out


def qlike_loss(y, sig, yrs):
    h = np.full(len(y), np.nan)
    x2, s2 = y ** 2, sig ** 2
    for Y in TEST:
        tr = (yrs >= FIT0) & (yrs < Y) & np.isfinite(x2) & np.isfinite(s2) & (s2 > 0)
        te = yrs == Y
        if tr.sum() > 50:
            h[te] = np.mean(x2[tr] / s2[tr]) * s2[te]
    r = x2 / h
    return np.where(np.isfinite(r) & (r > 0), r - np.log(np.where(r > 0, r, np.nan)) - 1, np.nan)


def wf_pick(loss_by_arm, yrs, pool, has_y):
    """A1 fix: per pick year Y >= 2022, the arm with the lowest mean loss over 2021..Y-1 (every arm, N7_ALL included,
    has losses from 2021), on the rows where this line has a target; arms missing > 5% of those rows are skipped."""
    sel = {}
    for Y in PICK:
        tr = (yrs >= 2021) & (yrs < Y) & has_y
        best, bv = None, np.inf
        for a in pool:
            v = loss_by_arm[a][tr]
            if v.size == 0 or np.isnan(v).mean() > 0.05:
                continue
            mv = float(np.nanmean(v))
            if mv < bv:
                best, bv = a, mv
        sel[Y] = best
    return sel


def block_ci(diff_by_day, rng):
    v = diff_by_day[np.isfinite(diff_by_day)]
    n = len(v)
    if n < 2 * BLOCK:
        return [np.nan, np.nan, np.nan]
    nb = int(np.ceil(n / BLOCK)); bs = np.empty(B)
    for b in range(B):
        ii = (rng.integers(0, n - BLOCK + 1, nb)[:, None] + np.arange(BLOCK)).ravel()[:n]
        bs[b] = v[ii].mean()
    return np.percentile(bs, [5, 95]).tolist() + [float(min(1.0, 2 * min((bs <= 0).mean(), (bs >= 0).mean())))]


def main(sym, smoke=False):
    OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(SEED)
    Cc = calcs(sym)
    Wd = windows(sym); Wd["date"] = pd.to_datetime(Wd["date"])
    arms = [c for c in Cc.columns]
    res = {"sym": sym, "seed": SEED, "arms": arms, "anchors": {}}
    per_day = {}
    for a in ANCHORS:
        X = Wd[Wd.anchor == a].set_index("date").join(Cc, how="inner")
        X = X[X.index.year >= FIT0].drop(columns="anchor").astype(float)
        X["NAIVE"] = X["hl"].rolling(20, min_periods=10).median().shift(1)
        X["SOFAR"] = sofar_sigma(X["HARCJ"].to_numpy(), X["sofar"].to_numpy(), X["hl"].to_numpy(), X.index.year.to_numpy())
        yrs = X.index.year.to_numpy()
        pool = arms + ["SOFAR"]
        allarms = pool + ["NAIVE"]
        if smoke:
            print(a, X.shape, {q: int(X[q].notna().sum()) for q in LINES}, "sofar n", int(X["sofar"].notna().sum()))
            continue
        PB = {}; QL = {}
        for q in LINES:
            y = X[q].to_numpy()
            for arm in allarms:
                if arm != "NAIVE":
                    s = X[arm].to_numpy(float)
                else:                                                  # trailing median of the last 20 values of this line
                    v = pd.Series(y, index=X.index).dropna()
                    s = v.rolling(20, min_periods=10).median().shift(1).reindex(X.index).ffill().to_numpy()
                    if q == "hl":
                        s = X["NAIVE"].to_numpy(float)
                PB[(q, arm)] = sum(pinball(y, lines_for(s, y, yrs, t), t) for t in TAUS)
                QL[(q, arm)] = qlike_loss(y, s, yrs)
        test = np.isin(yrs, list(TEST))
        cell = {}
        for q in LINES:
            nav = PB[(q, "NAIVE")]
            skill = {arm: float(1 - np.nanmean(PB[(q, arm)][test]) / np.nanmean(nav[test])) for arm in allarms}
            has_y = np.isfinite(X[q].to_numpy())
            pq = wf_pick({k: QL[(q, k)] for k in pool}, yrs, pool, has_y)
            pp = wf_pick({k: PB[(q, k)] for k in pool}, yrs, pool, has_y)
            lq =np.array([PB[(q, pq[Y])][i] if (Y in pq and pq[Y]) else np.nan for i, Y in enumerate(yrs)])
            lp = np.array([PB[(q, pp[Y])][i] if (Y in pp and pp[Y]) else np.nan for i, Y in enumerate(yrs)])
            nm = np.nanmean(nav[test])
            cell[q] = dict(n=int(np.isfinite(PB[(q, "NAIVE")][test]).sum()), skill=skill,
                           qlike_pick={int(k): v for k, v in pq.items()}, pinball_pick={int(k): v for k, v in pp.items()},
                           pick_skill_qlike=float(1 - np.nanmean(lq[test]) / nm),
                           pick_skill_pinball=float(1 - np.nanmean(lp[test]) / nm))
            per_day[(a, q, "pick_diff")] = pd.Series((lp - lq) / nm, index=X.index)[test]
            per_day[(a, q, "sofar_diff")] = pd.Series((PB[(q, "SOFAR")] - PB[(q, "HARCJ")]) / nm, index=X.index)[test]
            per_day[(a, q, "skill_best")] = pd.Series(1 - lp / nm, index=X.index)[test]   # pinball-picked calc
        res["anchors"][a] = cell
        print(f"{sym} {a}: done", flush=True)
    if smoke:
        return
    # H1: pinball pick vs QLIKE pick at 00:00, pooled over the 3 lines (negative = pinball pick lands lines better)
    def pooled(a, key):
        s = pd.concat([per_day[(a, q, key)] for q in LINES], axis=1).mean(axis=1)
        return s
    H = {}
    for a in ANCHORS:
        for key in ("pick_diff", "sofar_diff"):
            s = pooled(a, key)
            halves = {h: float(s[(s.index.year >= y0) & (s.index.year <= y1)].mean()) for h, (y0, y1) in HALVES.items()}
            ci = block_ci(s.to_numpy(), rng)
            H[f"{a}:{key}"] = dict(mean=float(s.mean()), ci90=ci[:2], p=ci[2], halves=halves, n=int(s.notna().sum()))
    s0 = pooled("0000", "skill_best")
    for a in ANCHORS:
        if a == "0000":
            continue
        s = pooled(a, "skill_best")
        j = pd.concat([s, s0], axis=1, keys=["a", "z"]).dropna()
        d = j["a"] - j["z"]
        ci = block_ci(d.to_numpy(), rng)
        H[f"{a}:skill_vs_0000"] = dict(mean=float(d.mean()), ci90=ci[:2], p=ci[2], n=len(d),
                                       halves={h: float(d[(d.index.year >= y0) & (d.index.year <= y1)].mean())
                                               for h, (y0, y1) in HALVES.items()})
    res["H"] = H
    json.dump(res, open(OUT / f"results_{sym}.json", "w"), indent=1, default=float)
    lines = [f"{sym}: skill vs naive (1 - pinball / naive pinball), OOS 2021-2026-08"]
    for a in ANCHORS:
        for q in LINES:
            c = res["anchors"][a][q]
            top = sorted(c["skill"].items(), key=lambda kv: -kv[1])[:3]
            lines.append(f"  {a:5s} {q:3s} n {c['n']}: QLIKE pick {c['pick_skill_qlike']:+.3f} | pinball pick "
                         f"{c['pick_skill_pinball']:+.3f} | N7 {c['skill'].get('N7_ALL', np.nan):+.3f} | SOFAR "
                         f"{c['skill']['SOFAR']:+.3f} | top {[(k, round(v, 3)) for k, v in top]}")
    lines.append("tests (pooled over HL/Close+/Close-, share of naive pinball; negative diff = better):")
    for k, v in H.items():
        lines.append(f"  {k:22s} {v['mean']:+.4f} [{v['ci90'][0]:+.4f},{v['ci90'][1]:+.4f}] p {v.get('p', float('nan')):.4f} halves "
                     f"{ {h: round(x, 4) for h, x in v['halves'].items()} } n {v['n']}")
    (OUT / f"report_{sym}.txt").write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines), flush=True)


if __name__ == "__main__":
    main(sys.argv[1], "--smoke" in sys.argv)
