"""market-stats-prior-break (prereg forge/MARKET_STATS_PRIOR_BREAK_PREREG.md).

The A3 template edge candidates under cost x1.5, next-bar entry, a same-width placebo level and a shuffled-path
control; the 48-cell index prior-range BREAK family pooled. Uses the A3 code (playbook.py / run.py) unchanged.

  python scripts/market-stats/prior_break.py [--after YYYY-MM-DD]   (--after: forward window, H6)
  MS_DATA_REPO=<clone with the M1 caches> when run from a worktree without them.
"""
import json
import os
import sys
import time
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(__file__))
import numpy as np                    # noqa: E402
import playbook as pb                 # noqa: E402  (sets MS_SLOT=1, the A2 null)
import run as base                    # noqa: E402
from run import INF, first, level_hit, win, hilo   # noqa: E402

DATA = os.environ.get("MS_DATA_REPO")
if DATA:
    for k, (p, a, c) in list(base.INSTR.items()):
        base.INSTR[k] = (p.replace(base.REPO, DATA), a, c)
    pb.SPREADS = pb.SPREADS.replace(base.REPO, DATA)

SEED = base.SEED
B = 2000
OUT = os.path.join(base.REPO, "analysis", "output", "market-stats", "prior-break")
IDX = ["NQ", "SPX500", "US30", "US2000", "DE30", "UK100"]
MARKETS = IDX + ["EURJPY"]
BREAK = pb.BREAK
CANDS = [("NQ", "U", "RTH_PD|BREAK_t1_s0.5"), ("NQ", "U", "RTH_PD|BREAK_t1_s1"),
         ("US2000", "U", "RTH_PD|BREAK_t0.5_s0.25"), ("US2000", "U", "RTH_PD|BREAK_t0.5_s0.5"),
         ("DE30", "L", "CASH_PD|BREAK_t0.5_s0.25"), ("DE30", "L", "CASH_PD|BREAK_t0.5_s0.5"),
         ("DE30", "L", "PD|BREAK_t0.5_s0.5"), ("UK100", "L", "PD|FADE_other_s1"), ("EURJPY", "L", "PD|BREAK_t1_s1")]


def prior_specs(frame, cls):
    return [s for s in pb.specs(frame, cls) if s[5] is not None]


def cells(d, RH, RL, ew, cost, spec, fade):
    """{template: (net, net_cost1.5, next_net, next_net_cost1.5)} for one day, one range. Same trade as A3."""
    m, o, h, l, c = d["m"], d["o"], d["h"], d["l"], d["c"]
    j0, j1 = win(m, *ew)
    W = RH - RL
    if W <= 0 or j1 - j0 < 10:
        return {}
    po = o[j0]
    if not (RL < po < RH):
        return {}
    oe, he, le, ce = o[j0:j1], h[j0:j1], l[j0:j1], c[j0:j1]
    tH, tL = first(level_hit(he, le, po, RH)), first(level_hit(he, le, po, RL))
    if min(tH, tL) >= INF or tH == tL:
        return {}
    up = tH < tL
    t = tH if up else tL
    brk = RH if up else RL
    sg = 1 if up else -1
    out = {}

    def one(direction, entry, target, stop, tt):
        r = pb.sim(oe, he, le, ce, tt, direction, entry, target, stop)
        if not r:
            return None
        cr = cost / (abs(entry - stop) / entry * 100)
        return r[0] - cr, r[0] - 1.5 * cr

    def nxt(direction, target, stop):
        if t + 1 >= len(oe):
            return None
        e2 = oe[t + 1]
        if direction > 0 and (e2 <= stop or e2 >= target):
            return None
        if direction < 0 and (e2 >= stop or e2 <= target):
            return None
        return one(direction, e2, target, stop, t + 1)

    for tb, sb in BREAK:
        entry = max(brk, oe[t]) if up else min(brk, oe[t])
        target, stop = brk + sg * tb * W, brk - sg * sb * W
        a = one(sg, entry, target, stop, t)
        if a:
            b = nxt(sg, target, stop)
            out[f"{spec}|BREAK_t{tb:g}_s{sb:g}"] = a + (b if b else (np.nan, np.nan))
    if fade:
        stop, target = brk + sg * 1.0 * W, brk - sg * 1.0 * W
        a = one(-sg, brk, target, stop, t)
        if a:
            b = nxt(-sg, target, stop)
            out[f"{spec}|FADE_other_s1"] = a + (b if b else (np.nan, np.nan))
    return out


def run_one(inst):
    t0 = time.time()
    path, _, cls = base.INSTR[inst]
    rng = np.random.default_rng([SEED, sum(map(ord, inst)), 7])
    df = base.load_m1(path)
    rows = []
    for frame in ["L"] + (["U"] if cls == "USIDX" else []):
        days = base.build_days(df, frame)
        prof = base.slot_profile(days)
        cost, cost_src, _ = pb.cost_pct_of(inst, days)
        nd = len(days)
        sps = prior_specs(frame, cls)
        if inst == "EURJPY":
            sps = [s for s in sps if s[0] == "PD"]
        for i in range(1, nd):
            d = days[i]
            for name, _, ew, po_rule, _, prevw in sps:
                pv = hilo(days[i - 1], *prevw)
                if pv is None:
                    continue
                RH, RL = pv[0], pv[1]
                a = int(po_rule[2:])
                ew2 = (a, ew[1])
                fade = inst == "UK100" and name == "PD"
                W = RH - RL
                variants = [("real", RH, RL, d)]
                for k in range(2):
                    s = rng.uniform(0.25, 0.75) * rng.choice([-1, 1])
                    variants.append((f"plac{k}", RH + s * W, RL + s * W, d))
                variants.append(("null", RH, RL, base.shuffle(d, prof, rng)))
                for var, h_, l_, dd in variants:
                    for key, v in cells(dd, h_, l_, ew2, cost, name, fade).items():
                        rows.append((inst, frame, key, d["date"], i, nd, var) + tuple(float(x) for x in v))
        print(f"{inst} {frame}: {nd} sessions to {days[-1]['date']}, cost {cost:.4f}% ({cost_src})", flush=True)
    print(f"{inst}: {len(rows)} trade rows in {time.time() - t0:.0f}s", flush=True)
    return rows


# ----------------------------------------------------------------------------------------------- stats
def month_w(months, rng):
    u = np.unique(months)
    w = rng.multinomial(len(u), np.full(len(u), 1 / len(u)), size=B).astype(float)
    return u, w


def cluster_mean_ci(x, months, rng, lo=.025, hi=.975):
    if len(x) < 30:
        return None
    u, w = month_w(months, rng)
    ix = np.searchsorted(u, months)
    s, n = np.bincount(ix, x, len(u)), np.bincount(ix, None, len(u))
    mb = (w @ s) / np.maximum(w @ n, 1e-9)
    return [round(float(np.quantile(mb, lo)), 4), round(float(np.quantile(mb, hi)), 4)]


def cluster_diff_ci(x, mx, y, my, rng):
    if len(x) < 30 or len(y) < 30:
        return None
    u = np.union1d(np.unique(mx), np.unique(my))
    w = rng.multinomial(len(u), np.full(len(u), 1 / len(u)), size=B).astype(float)
    ix, iy = np.searchsorted(u, mx), np.searchsorted(u, my)
    sx, nx = np.bincount(ix, x, len(u)), np.bincount(ix, None, len(u))
    sy, ny = np.bincount(iy, y, len(u)), np.bincount(iy, None, len(u))
    db = (w @ sx) / np.maximum(w @ nx, 1e-9) - (w @ sy) / np.maximum(w @ ny, 1e-9)
    return [round(float(np.quantile(db, .025)), 4), round(float(np.quantile(db, .975)), 4)]


def a3_rule(net, half, rng):
    """The A3 candidate rule on one cell: block CI > 0, both halves > 0 (p for BH returned)."""
    from math import erf, sqrt
    ci = pb.boot_mean_ci(net, rng)
    se = net.std(ddof=1) / np.sqrt(len(net))
    z = net.mean() / se if se > 0 else 0.0
    p = 2 * (1 - 0.5 * (1 + erf(abs(z) / sqrt(2))))
    ok = bool(ci and ci[0] > 0 and net[half].mean() > 0 and net[~half].mean() > 0)
    return ok, p, ci


def r4(x):
    return None if x is None or not np.isfinite(x) else round(float(x), 4)


def summarise(rows, after):
    import pandas as pd
    df = pd.DataFrame(rows, columns=["inst", "frame", "cell", "date", "i", "nd", "var", "net", "net15", "nnet", "nnet15"])
    df["date"] = pd.to_datetime(df["date"])
    df["month"] = (df["date"].dt.year * 12 + df["date"].dt.month).astype(int)
    df["half1"] = df["i"] < df["nd"] // 2
    if after:
        df = df[df["date"] > pd.Timestamp(after)]
    rng = np.random.default_rng([SEED, 7, 1])
    a3 = {}
    for inst in MARKETS:
        p = os.path.join(base.REPO if not DATA else DATA, "analysis", "output", "market-stats", "playbook", inst + ".json")
        if os.path.exists(p):
            a3[inst] = json.load(open(p))["frames"]
    res = {"after": after, "cells": {}, "family": {}, "control": {}}
    fam_keys = []
    for (inst, frame, cell), g in df.groupby(["inst", "frame", "cell"]):
        real, pl, nu = g[g["var"] == "real"], g[g["var"].str.startswith("plac")], g[g["var"] == "null"]
        if len(real) < 30:
            continue
        net = real["net"].to_numpy()
        nn = real["nnet"].dropna()
        nn15 = real["nnet15"].dropna()
        row = {"n": len(real), "net": r4(net.mean()), "ci_month": cluster_mean_ci(net, real["month"].to_numpy(), rng),
               "h1": r4(net[real["half1"].to_numpy()].mean()) if real["half1"].any() else None,
               "h2": r4(net[~real["half1"].to_numpy()].mean()) if (~real["half1"]).any() else None,
               "net15": r4(real["net15"].mean()),
               "ci15_month": cluster_mean_ci(real["net15"].to_numpy(), real["month"].to_numpy(), rng),
               "next_n": int(len(nn)), "next_net": r4(nn.mean()) if len(nn) else None,
               "next_net15": r4(nn15.mean()) if len(nn15) else None,
               "plac_n": len(pl), "plac_net": r4(pl["net"].mean()) if len(pl) else None,
               "real_minus_plac": r4(net.mean() - pl["net"].mean()) if len(pl) else None,
               "ci_diff_month": cluster_diff_ci(net, real["month"].to_numpy(), pl["net"].to_numpy(),
                                                pl["month"].to_numpy(), rng),
               "null_n": len(nu), "null_net": r4(nu["net"].mean()) if len(nu) else None}
        fr = a3.get(inst, {}).get(frame, {}).get("trades", {}).get(cell)
        if fr:
            row["a3_n"], row["a3_net"] = fr["n"], fr["exp_net"]
        key = f"{inst}|{frame}|{cell}"
        res["cells"][key] = row
        if inst in IDX and "BREAK" in cell:
            fam_keys.append((inst, frame, cell))
    # verdicts for the 9 candidates
    for inst, frame, cell in CANDS:
        r = res["cells"].get(f"{inst}|{frame}|{cell}")
        if not r:
            continue
        h2 = bool(r["ci15_month"] and r["ci15_month"][0] > 0)
        h3 = bool(r["next_net"] is not None and r["next_net"] > 0)
        d, ci = r["real_minus_plac"], r["ci_diff_month"]
        h4 = ("level-specific" if ci and ci[0] > 0 else "not the level" if d is None or d <= 0 else "unclear")
        r["H2_cost"] = h2
        r["H3_entry"] = h3
        r["H4_level"] = h4
        r["H1_reproduce"] = (abs(r["net"] - r["a3_net"]) <= 0.005) if "a3_net" in r else None
        r["backward"] = "KEPT" if (h2 and h3 and h4 != "not the level") else "DEMOTED"
    # family pooled
    df["key"] = df["inst"] + "|" + df["frame"] + "|" + df["cell"]
    fam = df[df["key"].isin({f"{a}|{b}|{c}" for a, b, c in fam_keys})]
    for var, lab in (("real", "real"), ("null", "null")):
        g = fam[fam["var"] == var]
        res["family"][lab] = {"cells": len(fam_keys), "n": len(g), "net": r4(g["net"].mean()),
                              "ci_month": cluster_mean_ci(g["net"].to_numpy(), g["month"].to_numpy(), rng),
                              "net15": r4(g["net15"].mean()),
                              "ci15_month": cluster_mean_ci(g["net15"].to_numpy(), g["month"].to_numpy(), rng)}
    gp = fam[fam["var"].str.startswith("plac")]
    gr = fam[fam["var"] == "real"]
    res["family"]["placebo"] = {"n": len(gp), "net": r4(gp["net"].mean()),
                                "real_minus_plac": r4(gr["net"].mean() - gp["net"].mean()) if len(gp) else None,
                                "ci_diff_month": cluster_diff_ci(gr["net"].to_numpy(), gr["month"].to_numpy(),
                                                                 gp["net"].to_numpy(), gp["month"].to_numpy(), rng)}
    # shuffled-path control: the A3 rule over the 48 cells on the null paths, and on the real paths for comparison
    for var in ("null", "real"):
        ps, oks, names = [], [], []
        for inst, frame, cell in fam_keys:
            g = fam[(fam["var"] == var) & (fam["key"] == f"{inst}|{frame}|{cell}")]
            if len(g) < 30:
                continue
            ok, p, _ = a3_rule(g["net"].to_numpy(), g["half1"].to_numpy(), rng)
            ps.append(p); oks.append(ok); names.append(f"{inst}|{frame}|{cell}")
        q = pb.bh(ps)
        picked = [nm for nm, ok, qq in zip(names, oks, q) if ok and qq <= 0.10]
        res["control"][var] = {"cells": len(names), "candidates": len(picked), "which": picked}
    return res


if __name__ == "__main__":
    argv = sys.argv[1:]
    after = argv[argv.index("--after") + 1] if "--after" in argv else None
    os.makedirs(OUT, exist_ok=True)
    cache = os.path.join(OUT, "_rows.parquet")
    if "--summarise-only" in argv and os.path.exists(cache):
        import pandas as pd
        rows = list(pd.read_parquet(cache).itertuples(index=False, name=None))
    else:
        with Pool(int(os.environ.get("MS_WORKERS", "4"))) as pool:
            parts = pool.map(run_one, MARKETS)
        rows = [r for p in parts for r in p]
        import pandas as pd
        pd.DataFrame(rows, columns=["inst", "frame", "cell", "date", "i", "nd", "var", "net", "net15", "nnet",
                                    "nnet15"]).to_parquet(cache)
    res = summarise(rows, after)
    fn = "forward.json" if after else "results.json"
    json.dump(res, open(os.path.join(OUT, fn), "w"), indent=1)
    if not after:   # the page's per-candidate check (market-stats.html, edge candidates table)
        web = {k: {f: res["cells"][k].get(f) for f in ("backward", "H2_cost", "H3_entry", "H4_level", "net15", "ci15_month",
                                                       "next_net", "real_minus_plac", "ci_diff_month")}
               for k in (f"{a}|{b}|{c}" for a, b, c in CANDS) if k in res["cells"]}
        json.dump({"prereg": "forge/MARKET_STATS_PRIOR_BREAK_PREREG.md", "family": res["family"], "control": res["control"],
                   "cells": web}, open(os.path.join(base.REPO, "analysis", "output", "market-stats", "web", "prior-break.json"), "w"),
                  indent=1)
    print(json.dumps({k: res["cells"].get(f"{a}|{b}|{c}", {}) for a, b, c in CANDS for k in [f"{a}|{b}|{c}"]},
                     indent=1))
    print(json.dumps(res["family"], indent=1))
    print(json.dumps(res["control"], indent=1))
