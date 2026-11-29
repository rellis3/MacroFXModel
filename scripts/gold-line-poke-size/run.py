"""gold-line-poke-size (forge/GOLD_LINE_POKE_SIZE_PREREG.md): 10 poke sizes on the gold-line-tick-check tick engine.
Pick on IS (2021-22), judge the pick on OOS (2023 -> 2026-08-21).
    python scripts/gold-line-poke-size/run.py
"""
import sys, json, types
from pathlib import Path
import numpy as np, pandas as pd
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/gold-line-tick-check"))
import tick_sim as T
import fetch as F
from common import utc_minutes

OUT = ROOT / "analysis/output/gold-line-poke-size"
OUT.mkdir(parents=True, exist_ok=True)
SEED, B, BLOCK = 20261129, 2000, 63
ARMS = [("pct05", .05, 0), ("pct10", .10, 0), ("pct20", .20, 0), ("pct35", .35, 0), ("pct50", .50, 0),
        ("usd0.30", 0, .30), ("usd0.60", 0, .60), ("usd1.00", 0, 1.0), ("usd1.50", 0, 1.5), ("usd2.50", 0, 2.5)]
BASE = "pct10"
COLS = ["date", "si", "arm_m", "fill_m", "exit_m", "k", "entry", "exit", "S", "oc", "R", "gR", "armbar", "fillbar",
        "exitbar", "tp", "notgt"]


def engine(f, d):
    p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    assert s.count("0.10 * S_[k]") == 3
    s = s.replace("0.10 * S_[k]", f"({f!r} * S_[k] + {d!r})")
    m = types.ModuleType(f"er_{f}_{d}")
    m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    return m


def run_all(sess, UM, stops, costs, floor, engines):
    si_, so, cm = costs
    rows = {k: [] for k in engines}
    cnts = {k: np.zeros(5, np.int64) for k in engines}
    ER0, S, J = T.ER, T.S, T.J
    ign, cs, _ = ER0.VARIANTS["fill_any"]
    for (si, d, O, H, Lo, C, VB, sv, P, sg, o, p90) in sess:
        if d < S.START:
            continue
        um = UM[pd.Timestamp(d)]
        x, mi = T.tick_path(O, H, Lo, C, um, {"tick": 0, "fallback": 0, "cpos": []})
        st = np.where(J.MASK8, S.stop_vec("S2", si, sg, p90, stops, None, floor), np.nan)
        Pt = np.ascontiguousarray(P[:, mi])
        VBt = VB[mi]
        for key, (m, z) in engines.items():
            out = np.zeros((64, 12))
            nt = m.sim2(x, x, x, x, VBt, sv, Pt, ER0.SHORT_V, st, sg, o, 1, 0, si_, so, cm, out, cnts[key], ER0.FAMID,
                        ign, cs, z, -1.0, np.zeros(1))
            for r in out[:nt]:
                rows[key].append((d, si, mi[int(r[7])], mi[int(r[8])], mi[int(r[9])]) + tuple(r))
    names = ["armed", "chased", "cancelled", "filled", "skipped"]
    return {k: (pd.DataFrame(v, columns=COLS), dict(zip(names, cnts[k].tolist()))) for k, v in rows.items()}


def covered(X, UM):
    miss, ok = set(), []
    for r in X.itertuples():
        u = UM[pd.Timestamp(r.date)]
        good = True
        for mm in {int(r.arm_m), int(r.fill_m), int(r.exit_m)}:
            h = int(u[mm] // 60)
            t = T.hour_ticks(h)
            if t is None:
                miss.add(h)
                good = False
            elif len(t[0]) == 0:
                good = False
        ok.append(good)
    return np.array(ok, bool), miss


def daily(X, days):
    g = X.groupby("date")["R"]
    return g.sum().reindex(days, fill_value=0).to_numpy(), g.count().reindex(days, fill_value=0).to_numpy()


def boot_mean_and_diff(Xa, Xb, days, rng):
    """Day-block bootstrap: 90% CI of Xb's mean R and of (Xb - Xa)."""
    sa, na = daily(Xa, days)
    sb, nb = daily(Xb, days)
    N = len(days)
    nbk = int(np.ceil(N / BLOCK))
    m, dd = np.empty(B), np.empty(B)
    for b in range(B):
        st = rng.integers(0, N - BLOCK + 1, nbk)
        ii = (st[:, None] + np.arange(BLOCK)).ravel()[:N]
        mb = sb[ii].sum() / max(nb[ii].sum(), 1)
        ma = sa[ii].sum() / max(na[ii].sum(), 1)
        m[b], dd[b] = mb, mb - ma
    return np.percentile(m, [5, 95]).tolist(), np.percentile(dd, [5, 95]).tolist()


def top_cut(r, q=0.01):
    r = np.sort(np.asarray(r))[::-1]
    return float(r[int(np.ceil(q * len(r))):].sum())


def stats(X, cov):
    out = {}
    for lab, msk in (("IS", X.date.dt.year <= 2022), ("OOS", X.date.dt.year > 2022)):
        x = X[msk]
        if not len(x):
            out[lab] = dict(n=0, mean=np.nan, tot=0.0, wo_top1=0.0, stop=np.nan, same_min_R=np.nan, later_R=np.nan)
            continue
        same = x.arm_m == x.fill_m
        out[lab] = dict(n=len(x), mean=float(x.R.mean()), tot=float(x.R.sum()), wo_top1=top_cut(x.R),
                        stop=float((x.oc == T.S.STP).mean() * 100),
                        same_min_R=float(x.R[same].mean()) if same.any() else np.nan,
                        later_R=float(x.R[~same].mean()) if (~same).any() else np.nan)
    out["coverage"] = float(cov.mean() * 100) if len(cov) else np.nan
    return out


def main():
    W, DV, Dold, tick, nsess, costs, floor, stops, sess = T.ER.setup()
    UM = utc_minutes(T.S)
    engines = {}
    for nm, f, d in ARMS:
        m = engine(f, d)
        engines[nm] = (m, -1e9)
        engines[nm + "__vwap2"] = (m, 2.0)
    for it in range(4):
        R = run_all(sess, UM, stops, costs, floor, engines)
        miss, covs = set(), {}
        for k, (X, _) in R.items():
            c, ms = covered(X, UM)
            covs[k] = c
            miss |= ms
        worst = min(c.mean() for c in covs.values())
        print(f"pass {it + 1}: worst coverage {100 * worst:.1f}%, missing hours {len(miss)}", flush=True)
        if not miss:
            break
        for h in sorted(miss):
            F.get(h)
        T.hour_ticks.__defaults__[0].clear()
    rng = np.random.default_rng(SEED)
    res = {"seed": SEED, "arms": {}}
    oos_days = sorted({s[1] for s in sess if s[1].year > 2022 and s[1] >= T.S.START})
    for k, (X, cnt) in R.items():
        a = stats(X, covs[k])
        a["counts"] = cnt
        res["arms"][k] = a
        X.to_parquet(OUT / f"trades_{k}.parquet")
    for suf in ("", "__vwap2"):
        elig = [nm for nm, _, _ in ARMS if res["arms"][nm + suf]["IS"]["n"] >= 150]
        pick = max(elig, key=lambda nm: res["arms"][nm + suf]["IS"]["mean"])
        Xp, Xb = R[pick + suf][0], R[BASE + suf][0]
        ci_m, ci_d = boot_mean_and_diff(Xb[Xb.date.dt.year > 2022], Xp[Xp.date.dt.year > 2022], oos_days, rng)
        a = res["arms"][pick + suf]
        g1 = ci_m[0] > 0
        g2 = (ci_d[0] > 0) if pick != BASE else None
        g3 = a["OOS"]["wo_top1"] > 0
        passed = g1 and g3 and (g2 if g2 is not None else True)
        res["pick" + suf] = dict(arm=pick, oos_ci=ci_m, diff_vs_base_ci=ci_d, gates=dict(G1=g1, G2=g2, G3=g3),
                                 verdict=("UNDERPOWERED" if passed else "NULL") if suf == "" else "descriptive",
                                 by_year=Xp.groupby(Xp.date.dt.year).R.agg(["count", "mean"]).round(3).reset_index().values.tolist())
    lines = []
    for k, a in res["arms"].items():
        lines.append(f"{k:16s} IS {a['IS']['mean']:+.3f} (n {a['IS']['n']}) | OOS {a['OOS']['mean']:+.3f} (n {a['OOS']['n']}, "
                     f"{a['OOS']['tot']:+.0f}R, w/o top1% {a['OOS']['wo_top1']:+.0f}R, stop {a['OOS']['stop']:.0f}%) | "
                     f"cancelled {a['counts']['cancelled']} | coverage {a['coverage']:.1f}%")
    for suf in ("", "__vwap2"):
        p = res["pick" + suf]
        lines.append(f"PICK{suf}: {p['arm']} | OOS 90% CI {p['oos_ci'][0]:+.3f},{p['oos_ci'][1]:+.3f} | vs base diff "
                     f"{p['diff_vs_base_ci'][0]:+.3f},{p['diff_vs_base_ci'][1]:+.3f} | gates {p['gates']} -> {p['verdict']}\n"
                     f"  by year {p['by_year']}")
    print("\n".join(lines))
    json.dump(res, open(OUT / "results.json", "w"), indent=1, default=float)
    (OUT / "report.txt").write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
