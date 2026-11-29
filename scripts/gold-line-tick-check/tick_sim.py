"""gold-line-tick-check (exploratory): the gold line system's own engine (entry_rules.sim2, unchanged) run on a tick
path instead of M1 bars. Inside each GC minute the Dukascopy XAUUSD spot mid-tick path is mapped linearly onto that
minute's GC [low, high], with the GC open first and the GC close last, so every M1 high/low (every poke) is kept and
only the order inside the minute comes from ticks. Minutes without downloaded ticks use O, L, H, C (C >= O) or
O, H, L, C. Lines, stops, VWAP target, costs: as the tested system. A fill needs a tick back at the line after the
poke, so there is no intrabar lookahead (given the proxy).
    python scripts/gold-line-tick-check/tick_sim.py [n_fake]
"""
import sys, json, lzma, struct
import numpy as np, pandas as pd
from common import engine, utc_minutes, OUT, CACHE

ER = engine("base"); S, J = ER.S, ER.J


def hour_ticks(h, cache={}):
    if h in cache: return cache[h]
    t = pd.Timestamp(h * 3600, unit="s")
    p = CACHE / f"{t.year}" / f"{t.month - 1:02d}" / f"{t.day:02d}" / f"{t.hour:02d}h_ticks.bi5"
    r = None
    if p.exists():
        b = p.read_bytes()
        if b:
            raw = np.frombuffer(lzma.decompress(b), dtype=">u4").reshape(-1, 5)
            ms = raw[:, 0].astype(np.int64); mid = (raw[:, 1].astype(float) + raw[:, 2].astype(float)) / 2000.0
            r = (h * 60 + ms // 60000, mid)
        else:
            r = (np.zeros(0, np.int64), np.zeros(0))
    if len(cache) > 64: cache.clear()
    cache[h] = r
    return r


def tick_path(O, H, Lo, C, um, stats):
    """-> price path and minute index per tick."""
    px, mi = [], []
    hrs = {}
    for h in np.unique(um // 60):
        r = hour_ticks(int(h))
        if r is not None: hrs[int(h)] = r
    for j in range(len(O)):
        h = int(um[j] // 60); x = None
        if h in hrs:
            mm, mid = hrs[h]; sel = mid[mm == um[j]]
            if len(sel) >= 2 and sel.max() > sel.min(): x = sel
        if x is None:
            seq = [O[j], Lo[j], H[j], C[j]] if C[j] >= O[j] else [O[j], H[j], Lo[j], C[j]]
            stats["fallback"] += 1
        else:
            y = Lo[j] + (x - x.min()) / (x.max() - x.min()) * (H[j] - Lo[j])
            seq = np.r_[O[j], y, C[j]]; stats["tick"] += 1
            stats["cpos"].append(((C[j] - Lo[j]) / (H[j] - Lo[j]) if H[j] > Lo[j] else np.nan,
                                  (x[-1] - x.min()) / (x.max() - x.min())))
        px.append(np.asarray(seq, float)); mi.append(np.full(len(seq), j))
    return np.concatenate(px), np.concatenate(mi)


def run(sess, UM, stops, costs, floor, zmin=-1e9, stats=None, keep_paths=None):
    si_, so, cm = costs; ign, cs, _ = ER.VARIANTS["fill_any"]
    out = np.zeros((64, 12)); cnt = np.zeros(5, np.int64); rows = []
    for (si, d, O, H, Lo, C, VB, sv, P, sg, o, p90) in sess:
        if d < S.START: continue
        um = UM[pd.Timestamp(d)]; assert len(um) == len(O)
        if keep_paths is not None and d in keep_paths: x, mi = keep_paths[d]
        else:
            x, mi = tick_path(O, H, Lo, C, um, stats)
            if keep_paths is not None: keep_paths[d] = (x, mi)
        st = np.where(J.MASK8, S.stop_vec("S2", si, sg, p90, stops, None, floor), np.nan)
        Pt = np.ascontiguousarray(P[:, mi]); VBt = VB[mi]
        nt = ER.sim2(x, x, x, x, VBt, sv, Pt, ER.SHORT_V, st, sg, o, 1, 0, si_, so, cm, out, cnt, ER.FAMID, ign, cs,
                     zmin, -1.0, np.zeros(1))
        for r in out[:nt]:
            rows.append((d, si, mi[int(r[7])], mi[int(r[8])], mi[int(r[9])]) + tuple(r))
    X = pd.DataFrame(rows, columns=["date", "si", "arm_m", "fill_m", "exit_m", "k", "entry", "exit", "S", "oc", "R", "gR",
                                    "armbar", "fillbar", "exitbar", "tp", "notgt"])
    return X, dict(zip(["armed", "chased", "cancelled", "filled", "skipped"], cnt.tolist()))


def summ(X, rng, nm):
    a = S.summarise(X, rng, nm); o = X[X["date"].dt.year > S.IS_END]
    a["OOS_tot_wo_top1"] = J.top_cut(o.R.to_numpy(), 0.01)
    a["OOS_same_min_n"] = int((o.arm_m == o.fill_m).sum()); a["OOS_same_min_R"] = float(o.R[o.arm_m == o.fill_m].mean())
    a["OOS_later_R"] = float(o.R[o.arm_m != o.fill_m].mean())
    a["by_year"] = X.groupby(X["date"].dt.year).R.agg(["count", "mean"]).round(3).reset_index().values.tolist()
    return a


def main():
    NF = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    W, DV, Dold, tick, nsess, costs, floor, stops, sess = ER.setup()
    UM = utc_minutes(S)
    rng = np.random.default_rng(20261128)
    stats = {"tick": 0, "fallback": 0, "cpos": []}
    res, lines = {}, []
    for nm, z in (("tick", -1e9), ("tick__vwap2", 2.0)):
        X, cnt = run(sess, UM, stops, costs, floor, z, stats if nm == "tick" else {"tick": 0, "fallback": 0, "cpos": []})
        a = summ(X, rng, nm); a["counts"] = cnt; res[nm] = a
        X.to_parquet(OUT / f"trades_{nm}.parquet")
    cp = np.array(stats["cpos"]); ok = np.isfinite(cp).all(1)
    val = dict(tick_minutes=stats["tick"], fallback_minutes=stats["fallback"],
               close_position_corr=float(np.corrcoef(cp[ok, 0], cp[ok, 1])[0, 1]))
    pl = {k: [] for k in res}
    if NF:
        prng = np.random.default_rng(20261128 + 1); yrs = W["date"].dt.year.to_numpy()
        for p in range(NF):
            perm = np.arange(nsess)
            for y in np.unique(yrs):
                mm = yrs == y; perm[mm] = prng.permutation(perm[mm])
            spp = S.R.rolling_stops(S.R.touches(Dold, W, perm), nsess, "usd", wins=["3m"]); sp_ = S.prep(DV, W, perm)
            for nm, z in (("tick", -1e9), ("tick__vwap2", 2.0)):
                Xp, _ = run(sp_, UM, spp, costs, floor, z, {"tick": 0, "fallback": 0, "cpos": []})
                pl[nm].append(float(Xp.R[Xp["date"].dt.year > S.IS_END].mean()))
            print(f"fake {p + 1}/{NF}", flush=True)
        for nm in res:
            res[nm].update(fake_mean=float(np.mean(pl[nm])), fake_p95=float(np.percentile(pl[nm], 95)),
                           fake_rank=float((np.array(pl[nm]) < res[nm]["OOS_R"]).mean()))
    lines.append(f"validation: {val}")
    for nm, a in res.items():
        lines.append(f"{nm:12s} IS {a['IS_R']:+.3f} (n {a['IS_n']}) | OOS {a['OOS_R']:+.3f} [{a['OOS_lo']:+.3f},{a['OOS_hi']:+.3f}] "
                     f"n {a['OOS_n']} total {a['OOS_totR']:+.1f}R w/o top1% {a['OOS_tot_wo_top1']:+.1f}R PF {a['OOS_pf']:.2f} | "
                     f"same-minute fills {a['OOS_same_min_n']} at {a['OOS_same_min_R']:+.3f}, later {a['OOS_later_R']:+.3f}"
                     + (f" | fake {a['fake_mean']:+.3f} p95 {a['fake_p95']:+.3f} rank {100 * a['fake_rank']:.0f}%" if NF else "")
                     + f"\n  counts {a['counts']}\n  by year {a['by_year']}")
    print("\n".join(lines))
    json.dump({"seed": 20261128, "n_fake": NF, "validation": val, "variants": res, "fake": pl},
              open(OUT / "results.json", "w"), indent=1, default=float)
    (OUT / "log.txt").write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
