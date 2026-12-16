"""Decompose the ema9-vwap-cross-3m-oot null on the ten-year sample.

forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md Sec. 8: "Null -> ... the decomposition from the
first run (the cross's direction call, the exit against fixed time exits, the cost drag,
each against the shuffled null) is repeated on the long sample to see whether any part
survives length." Same three parts, same horizons, same seed as
scripts/ema9-vwap-cross-3m/decompose.py -- on the ten-year store with the volume VWAP.

    python scripts/ema9-vwap-cross-3m/decompose_oot.py

Below-normal priority (root CLAUDE.md), set here as well as by the launcher.
"""
from __future__ import annotations

import argparse, json, sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(getattr(psutil, "BELOW_NORMAL_PRIORITY_CLASS", 10))
except Exception:
    pass

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import engine as E          # noqa: E402
import core as K            # noqa: E402
import study as S           # noqa: E402

SEED, B, HORIZONS = 20261216, 2000, [5, 10, 20, 40]
PAIRS = {"NQ": "nq", "SPX500": "spx500", "DOW": "us30", "RUT": "us2000"}


def parse():
    a = argparse.ArgumentParser()
    a.add_argument("--root", default="portfolioBacktest/cache")
    a.add_argument("--instruments", default="NQ,SPX500,DOW,RUT")
    a.add_argument("--start", default="")
    a.add_argument("--end", default="2026-07-25")
    a.add_argument("--vwap", default="volume", choices=["volume", "twap", "range"])
    a.add_argument("--shuffles", type=int, default=20, help="full shuffled passes for P1 (first run: 20)")
    a.add_argument("--cost-bp", type=float, default=S.COST_RT)
    a.add_argument("--out", default="analysis/output/ema9-vwap-cross-3m-oot")
    return a.parse_args()


def weights(o, h, l, c, vol, mode):
    if mode == "twap":
        return None
    w = (h - l) if mode == "range" else vol
    if w is None or not np.isfinite(w).all():
        raise ValueError(f"vwap_mode={mode!r} needs a complete volume column")
    pos = w[w > 0]
    return np.where(w > 0, w, np.median(pos) if pos.size else 1.0)


def pass_rows(data, mode, shuffle=None):
    """Every cross, with forward returns at fixed horizons and the rule's own exit."""
    rows = []
    for name, sess in data.items():
        for s in sess:
            o, h, l, c, vol = s["o"], s["h"], s["l"], s["c"], s.get("v")
            if shuffle is not None:
                p = shuffle.permutation(len(c))
                o, h, l, c = o[p], h[p], l[p], c[p]
                if vol is not None:
                    vol = vol[p]
            e = K.ema9(c)
            v = K.vwap_ohlc4(o, h, l, c, weights(o, h, l, c, vol, mode))
            diff = np.sign(e - v)
            diff[~np.isfinite(diff)] = 0.0
            n = len(c)
            for t in range(9, n - 1):
                if diff[t] == 0 or diff[t] == diff[t - 1]:
                    continue
                side, px0 = diff[t], o[t + 1]
                r = dict(inst=name, date=s["date"], slot=t, side=side)
                for H in HORIZONS:
                    j = min(n - 1, t + H)
                    r[f"h{H}"] = float(side * np.log(c[j] / px0) * 1e4)
                r["to_close"] = float(side * np.log(c[n - 1] / px0) * 1e4)
                out_px = None                      # the rule's own exit, from this entry
                for u in range(t + 1, n - 1):
                    if (side == 1 and c[u] < e[u]) or (side == -1 and c[u] > e[u]):
                        out_px = o[u + 1]; r["bars"] = u - t; break
                if out_px is None:
                    out_px = c[n - 1]; r["bars"] = (n - 1) - t
                r["rule_exit"] = float(side * np.log(out_px / px0) * 1e4)
                rows.append(r)
    return pd.DataFrame(rows)


def boot(vals, dates, b=B, seed=SEED):
    """Date-clustered bootstrap of a mean (the vectorised form study.boot_mean uses)."""
    uniq, inv = np.unique(dates, return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(uniq))]
    r = np.random.default_rng(seed)
    sums = np.array([vals[ix].sum() for ix in by])
    cnts = np.array([len(ix) for ix in by], dtype=float)
    pick = r.integers(0, len(by), (b, len(by)))
    out = sums[pick].sum(axis=1) / cnts[pick].sum(axis=1)
    return float(vals.mean()), float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5))


def main():
    A = parse()
    COST = A.cost_bp
    data, cov = {}, {}
    for name in [x.strip() for x in A.instruments.split(",") if x.strip()]:
        bars = E.rth_3m_bars(E.load_m1_root(PAIRS[name], A.root))
        if A.start:
            bars = bars[bars.session >= pd.Timestamp(A.start).date()]
        if A.end:
            bars = bars[bars.session <= pd.Timestamp(A.end).date()]
        data[name] = S.sessions_from_bars(bars)
        cov[name] = dict(sessions=int(bars.session.nunique()),
                         first=str(bars.session.min()), last=str(bars.session.max()))
        print(f"{name:7s} {cov[name]['sessions']:5d} sessions  "
              f"{cov[name]['first']} -> {cov[name]['last']}", flush=True)

    real = pass_rows(data, A.vwap)
    dates = real["date"].to_numpy()
    res = {"meta": dict(seed=SEED, cost_bp=COST, vwap=A.vwap, window=[A.start or str(min(c["first"] for c in cov.values())), A.end],
                        crosses=int(len(real)), shuffles=A.shuffles, coverage=cov,
                        prereg="forge/EMA9_VWAP_CROSS_3M_OOT_PREREG.md")}
    print(f"crosses: {len(real)}", flush=True)

    # ---- P1: does the cross call direction at all? (gross, no cost, pure direction)
    rng = np.random.default_rng(SEED + 11)
    shuf = []
    for i in range(A.shuffles):
        shuf.append(pass_rows(data, A.vwap, shuffle=rng))
        print(f"  shuffled pass {i + 1}/{A.shuffles}", flush=True)
    p1 = {}
    for H in [f"h{x}" for x in HORIZONS] + ["to_close"]:
        m, lo, hi = boot(real[H].to_numpy(), dates)
        sm = np.array([d[H].mean() for d in shuf])
        p1[H] = dict(gross_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)],
                     hit_rate=round(float((real[H] > 0).mean()), 4),
                     shuffled_mean=round(float(sm.mean()), 3), shuffled_sd=round(float(sm.std()), 3),
                     real_pctile_vs_shuffled=round(float((sm < m).mean() * 100), 1))
        print("  P1", H, json.dumps(p1[H]), flush=True)
    res["P1_direction_at_fixed_horizons"] = p1

    # ---- P2: the exit rule vs fixed time exits, same entries
    p2 = {}
    for col, lab in [("rule_exit", "rule: close back through EMA9")] + \
                    [(f"h{H}", f"fixed {H} bars") for H in HORIZONS] + [("to_close", "hold to 16:00")]:
        m, lo, hi = boot(real[col].to_numpy() - COST, dates)
        p2[lab] = dict(net_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)],
                       win_rate=round(float((real[col] - COST > 0).mean()), 4))
        print("  P2", lab, json.dumps(p2[lab]), flush=True)
    res["P2_exit_vs_time_exits"] = p2
    res["P2_hold_bars"] = dict(mean=round(float(real.bars.mean()), 2), median=float(real.bars.median()),
                               p90=float(real.bars.quantile(.9)))

    # ---- P3: cost drag and concentration
    g = real["rule_exit"].to_numpy()
    k = max(1, int(round(0.01 * len(g))))
    top = np.argsort(g)[-k:]
    mask = np.ones(len(g), bool); mask[top] = False
    m_all, _, _ = boot(g - COST, dates)
    m_ex, lo_ex, hi_ex = boot((g - COST)[mask], dates[mask])
    res["P3_cost_and_concentration"] = dict(
        gross_bp=round(float(g.mean()), 3), cost_bp=COST, net_bp=round(m_all, 3),
        net_without_top1pct=round(m_ex, 3), ci95_without_top1pct=[round(lo_ex, 3), round(hi_ex, 3)],
        top1pct_trades=int(k),
        top1pct_share_of_gross=round(float(g[top].sum() / abs(g.sum())), 2) if g.sum() else None,
        win_rate=round(float((g - COST > 0).mean()), 4), median_net_bp=round(float(np.median(g - COST)), 3),
        mean_abs_bp=round(float(np.abs(g).mean()), 2))
    print("  P3", json.dumps(res["P3_cost_and_concentration"]), flush=True)

    # ---- per-year direction at the one horizon the first run flagged (20 bars)
    yr = {}
    years = pd.DatetimeIndex(real["date"]).year
    for y in sorted(set(years)):
        sel = years == y
        m, lo, hi = boot(real.loc[sel, "h20"].to_numpy(), dates[sel])
        yr[str(y)] = dict(n=int(sel.sum()), gross_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)])
    res["P1b_h20_by_year"] = yr

    out = Path(A.out); out.mkdir(parents=True, exist_ok=True)
    (out / "decomposition.json").write_text(json.dumps(res, indent=1, default=str))
    print(f"wrote {out}/decomposition.json", flush=True)


if __name__ == "__main__":
    main()
