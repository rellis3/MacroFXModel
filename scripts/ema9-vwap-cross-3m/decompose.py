"""Decompose the ema9-vwap-cross-3m null (owner's rule: a null gets decomposed).

Parts, all pre-listed in forge/EMA9_VWAP_CROSS_3M_PREREG.md §8:
  P1 the cross's direction call at fixed horizons (5/10/20/40 bars), vs shuffled bars
  P2 the exit rule against fixed time exits and hold-to-close, on the same entries
  P3 cost drag and concentration (top 1% of trades, per-year/month already in results.json)
Run: python3 -I scripts/ema9-vwap-cross-3m/decompose.py
"""
import json, os, sys
import numpy as np, pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import engine as E, core as K                                   # noqa: E402

SEED, B, COST, OUT, DRAWS = 20261216, 2000, 0.68, "analysis/output/ema9-vwap-cross-3m", 200
HORIZONS = [5, 10, 20, 40]


def sessions_for(key):
    bars = E.rth_3m_bars(E.load_m1(key)); out = []
    for d, g in bars.groupby("session", sort=True):
        g = g.sort_values("slot")
        out.append(dict(date=pd.Timestamp(d), o=g["open"].to_numpy(float), h=g["high"].to_numpy(float),
                        l=g["low"].to_numpy(float), c=g["close"].to_numpy(float)))
    return out


DATA = {n: sessions_for(k) for n, k in E.INSTRUMENTS.items()}


def boot(vals, dates, b=B, seed=SEED):
    uniq, inv = np.unique(dates, return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(uniq))]
    r = np.random.default_rng(seed); o = np.empty(b)
    for i in range(b):
        idx = np.concatenate([by[j] for j in r.integers(0, len(by), len(by))])
        o[i] = vals[idx].mean()
    return float(vals.mean()), float(np.percentile(o, 2.5)), float(np.percentile(o, 97.5))


def pass_rows(shuffle=None):
    """Every cross, with forward returns at fixed horizons and the rule's own exit."""
    rows = []
    for name, sess in DATA.items():
        for s in sess:
            o, h, l, c = s["o"], s["h"], s["l"], s["c"]
            if shuffle is not None:
                p = shuffle.permutation(len(c)); o, h, l, c = o[p], h[p], l[p], c[p]
            e, v = K.ema9(c), K.vwap_ohlc4(o, h, l, c)
            diff = np.sign(e - v); n = len(c)
            for t in range(9, n - 1):
                if diff[t] == 0 or diff[t] == diff[t - 1]:
                    continue
                side = diff[t]
                px0 = o[t + 1]
                r = dict(inst=name, date=s["date"], slot=t, side=side)
                for H in HORIZONS:
                    j = min(n - 1, t + H)
                    r[f"h{H}"] = float(side * np.log(c[j] / px0) * 1e4)
                r["to_close"] = float(side * np.log(c[n - 1] / px0) * 1e4)
                # the rule's own exit, from this entry
                pos, out_px = side, None
                for u in range(t + 1, n - 1):
                    if (pos == 1 and c[u] < e[u]) or (pos == -1 and c[u] > e[u]):
                        out_px = o[u + 1]; r["bars"] = u - t; break
                if out_px is None:
                    out_px = c[n - 1]; r["bars"] = (n - 1) - t
                r["rule_exit"] = float(side * np.log(out_px / px0) * 1e4)
                rows.append(r)
    return pd.DataFrame(rows)


real = pass_rows()
res = {"meta": dict(seed=SEED, cost_bp=COST, crosses=int(len(real)), draws=DRAWS)}

# ---- P1: does the cross call direction at all? (gross, no cost, pure direction)
rng = np.random.default_rng(SEED + 11)
shuf = [pass_rows(shuffle=rng) for _ in range(DRAWS // 10)]       # 20 full shuffled passes
p1 = {}
for H in [f"h{x}" for x in HORIZONS] + ["to_close"]:
    m, lo, hi = boot(real[H].to_numpy(), real["date"].to_numpy())
    sm = np.array([d[H].mean() for d in shuf])
    p1[H] = dict(gross_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)],
                 hit_rate=round(float((real[H] > 0).mean()), 4),
                 shuffled_mean=round(float(sm.mean()), 3), shuffled_sd=round(float(sm.std()), 3),
                 real_pctile_vs_shuffled=round(float((sm < m).mean() * 100), 1))
res["P1_direction_at_fixed_horizons"] = p1

# ---- P2: the exit rule vs fixed time exits, same entries
p2 = {}
for col, lab in [("rule_exit", "rule: close back through EMA9")] + \
                [(f"h{H}", f"fixed {H} bars") for H in HORIZONS] + [("to_close", "hold to 16:00")]:
    m, lo, hi = boot(real[col].to_numpy() - COST, real["date"].to_numpy())
    p2[lab] = dict(net_bp=round(m, 3), ci95=[round(lo, 3), round(hi, 3)],
                   win_rate=round(float((real[col] - COST > 0).mean()), 4))
res["P2_exit_vs_time_exits"] = p2
res["P2_hold_bars"] = dict(mean=round(float(real.bars.mean()), 2), median=float(real.bars.median()),
                           p90=float(real.bars.quantile(.9)))

# ---- P3: cost drag and concentration
g = real["rule_exit"].to_numpy()
k = max(1, int(round(0.01 * len(g))))
top = np.argsort(g)[-k:]
mask = np.ones(len(g), bool); mask[top] = False
m_all, lo_all, hi_all = boot(g - COST, real["date"].to_numpy())
m_ex, lo_ex, hi_ex = boot((g - COST)[mask], real["date"].to_numpy()[mask])
res["P3_cost_and_concentration"] = dict(
    gross_bp=round(float(g.mean()), 3), cost_bp=COST, net_bp=round(m_all, 3),
    net_without_top1pct=round(m_ex, 3), ci95_without_top1pct=[round(lo_ex, 3), round(hi_ex, 3)],
    top1pct_trades=int(k), top1pct_share_of_gross=round(float(g[top].sum() / abs(g.sum())) if g.sum() else None, 2),
    win_rate=round(float((g - COST > 0).mean()), 4), median_net_bp=round(float(np.median(g - COST)), 3),
    mean_abs_bp=round(float(np.abs(g).mean()), 2))

with open(f"{OUT}/decomposition.json", "w") as f:
    json.dump(res, f, indent=1, default=str)
for k_, v in res.items():
    print(k_, json.dumps(v, default=str)[:1200], flush=True)
print(f"wrote {OUT}/decomposition.json")
