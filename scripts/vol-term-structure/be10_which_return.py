"""BE10 parts 1 and 2 (book section 54, owner 2026-12-15): one through / reject read for every touch, whichever side price came from,
and the same odds on C.OG's lines.

THROUGH / REJECTED are named by the way price is TRAVELLING when it reaches the line:
  inside touch  through = next line out first, rejected = level behind first (as live, unchanged);
  return touch  through = level behind (back inside) first, rejected = next line out first (bounces back outside).
Outcome within 4 h from the minute after the touch; neither = no target first. Model N = the live which-way columns (be2_whichway.BASE);
S = N + log distance to each target in day sigmas. Benchmark = the line's own shares (key x side) in the same calibration window.

    python scripts/vol-term-structure/be10_which_return.py GOLD qlike      which-way, inside + return (GOLD EURUSD NQ: also the big-move odds)
    python scripts/vol-term-structure/be10_which_return.py GOLD cog        the same on C.OG's replica lines (GOLD EURUSD NQ)
    python scripts/vol-term-structure/be10_which_return.py SUMMARY
"""
import json
import os
import sys

NAME, LS = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "qlike")
TRIO = ["GOLD", "EURUSD", "NQ"]
sys.argv = ["be1", "final", "touch", LS]
os.environ["BE1_GAP"] = "off"
import be1_base_engine as B  # noqa: E402  (below-normal priority, line set, the minute-after offset)
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import be2_whichway as W  # noqa: E402
import c1_calibration as C1  # noqa: E402
import strong_ctrl as SC  # noqa: E402
import u1_levels as U1  # noqa: E402

_orig = SC.INSTRUMENTS


class _USD(dict):
    def __getitem__(self, k):
        return (_orig[k][0], ("USD",))


SC.INSTRUMENTS = _USD()
OUT = B.ENGINE.parent / "data" / "be10"
DIST = ["ld_out", "ld_in"]
KEEP = ["rv30", "rvday", "rel"]


def table(ret):
    """be1's touch rows (inside or return) + the 4-hour which-way label by travel side + target distances."""
    orig = U1.build
    U1.build = lambda X, fc: orig(X, fc, ret=ret)
    try:
        T, C = B.rows(NAME)
    finally:
        U1.build = orig
    sg = np.exp(T["lsig"]) * 100
    T["ld_out"] = np.log(((T.thr_pct - T.lv_pct).abs() / sg).clip(lower=0.01))
    T["ld_in"] = np.log(((T.rej_pct - T.lv_pct).abs() / sg).clip(lower=0.01))
    w = T["y240"].astype(int)
    T["w"] = w.map({0: 1, 1: 0, 2: 2}) if ret else w
    T["cell"] = T["key"] + "|" + T["side"].astype(str)
    slim = B.strong_cols(C, KEEP)
    return T.dropna(subset=sorted(set(slim + C["gaps"] + C["hours"] + W.BASE + DIST))).copy(), slim, C["core"] + C["hours"]


def walk(T, ycol, K, models, lookup=False):
    """walk-forward odds (C1 blocks, C on the last 6 calibration months) for each {tag: columns}; optional line-share benchmark."""
    P, ix = {k: [] for k in list(models) + (["table"] if lookup else [])}, []
    for c0, t0, t1 in C1.blocks():
        cal, te = T[(T.date >= c0) & (T.date < t0)], T[(T.date >= t0) & (T.date < t1)]
        if len(te) == 0 or len(cal) < 200:
            continue
        v0 = t0 - pd.DateOffset(months=6)
        tr, va = cal[cal.date < v0], cal[cal.date >= v0]
        for k, (cols, nb) in models.items():
            best = min(C1.CS, key=lambda c: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr[ycol].to_numpy(), va[cols].to_numpy(), c, K, nb), va[ycol].to_numpy()).mean())
            P[k].append(C1.fit_pred(cal[cols].to_numpy(), cal[ycol].to_numpy(), te[cols].to_numpy(), best, K, nb))
        if lookup:
            sh = cal.groupby("cell")[ycol].apply(lambda v: np.bincount(v, minlength=K) + 1).to_dict()
            al = np.bincount(cal[ycol], minlength=K) + 1
            P["table"].append(np.array([(lambda c: c / c.sum())(sh.get(c, al)) for c in te.cell]))
        ix.append(te.index.to_numpy())
    return np.concatenate(ix), {k: np.concatenate(v) for k, v in P.items()}


def gaps(P, y):
    g = [B.calib((y == k).astype(int), P[:, k])["mean_abs_gap_pp"] for k in range(P.shape[1])]
    return {"through": g[0], "rejected": g[1], "neither": g[2], "worst": max(g)}


def lean(P, y):
    """decided touches only: how often the larger of through / rejected was right, against always calling the commoner one."""
    d = y < 2
    return {"decided": int(d.sum()), "lean_right_pct": round(float(((P[d, 0] < P[d, 1]).astype(int) == y[d]).mean() * 100), 1),
            "always_commoner_pct": round(float(max((y[d] == 0).mean(), (y[d] == 1).mean()) * 100), 1)}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    C1.LOG = open(C1.DATA / f"be10_{NAME}_{LS}.log", "a", encoding="utf-8")
    U1.C3B.LOG = C1.LOG
    res = {"instrument": NAME, "lines": LS}
    for tag, ret in (("inside", False), ("return", True)):
        T, slim, old = table(ret)
        n0 = len(W.BASE)
        ix, P = walk(T, "w", 3, {"N": (W.BASE, n0), "S": (W.BASE + DIST, n0 + 2)}, lookup=True)
        y = T.loc[ix, "w"].to_numpy()
        ll = {k: C1.ll_rows(np.clip(v, 1e-6, 1), y) for k, v in P.items()}
        r = {"rows": int(len(T)), "oos": int(len(ix)), "to": str(T.date.max().date()),
             "shares_pct": {k: round(float((y == i).mean() * 100), 1) for i, k in enumerate(("through", "rejected", "neither"))},
             "N_over_table": B.score(T, ix, ll["N"], ll["table"]), "S_over_table": B.score(T, ix, ll["S"], ll["table"]), "S_over_N": B.score(T, ix, ll["S"], ll["N"]),
             "gap_pp": {k: gaps(P[k], y) for k in ("N", "S")}, "lean": {k: lean(P[k], y) for k in ("N", "S")}}
        keep = pd.DataFrame({"date": T.loc[ix, "date"].to_numpy(), "fam": T.loc[ix, "fam"].to_numpy(), "q": T.loc[ix, "q"].to_numpy(), "w": y,
                             "ll_N": ll["N"], "ll_S": ll["S"], "ll_T": ll["table"], **{f"{k}{i}": P[k][:, i] for k in ("N", "S") for i in range(3)}}, index=ix)
        if NAME in TRIO:
            jx, Q = walk(T, "y", 2, {"eng": (slim, len(old)), "old": (old, len(old))})
            assert (jx == ix).all()
            yb = T.loc[ix, "y"].to_numpy()
            le, lo = C1.ll_rows(Q["eng"], yb), C1.ll_rows(Q["old"], yb)
            r["big"] = {"share_pct": round(float(yb.mean() * 100), 1), "over_old": B.score(T, ix, le, lo), "gap_pp": B.calib(yb, Q["eng"][:, 1])["mean_abs_gap_pp"]}
            keep["y"], keep["p"], keep["ll_eng"], keep["ll_old"] = yb, Q["eng"][:, 1], le, lo
        keep.to_parquet(OUT / f"rows_{LS}_{NAME}_{tag}.parquet")
        res[tag] = r
    (B.TABLES / f"be10_which_{LS}_{NAME}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(NAME, LS, "done", flush=True)


def paired(a, b, f, g, reps=2000):
    """100*(1 - sum f / sum g) on set a minus the same on set b, resampling the same days in both."""
    days = np.union1d(a.date.unique(), b.date.unique())
    s = lambda d, c: np.bincount(np.searchsorted(days, d.date.to_numpy()), d[c].to_numpy(), len(days))
    af, ag, bf, bg = s(a, f), s(a, g), s(b, f), s(b, g)
    k = np.random.default_rng(20261215).integers(0, len(days), (reps, len(days)))
    d = 100 * (bf[k].sum(1) / bg[k].sum(1) - af[k].sum(1) / ag[k].sum(1))
    return {"his": round(100 * (1 - af.sum() / ag.sum()), 2), "ours": round(100 * (1 - bf.sum() / bg.sum()), 2),
            "diff": round(100 * (bf.sum() / bg.sum() - af.sum() / ag.sum()), 2), "ci": [round(float(x), 2) for x in np.percentile(d, [2.5, 97.5])]}


def summary():
    MK = ["GOLD", "EURUSD", "GBPUSD", "NQ", "USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DOW", "US2000", "DE30", "UK100",
          "AUDCAD", "AUDCHF", "AUDJPY", "AUDNZD", "CADCHF", "CADJPY", "CHFJPY", "EURAUD", "EURCAD", "EURCHF", "EURJPY", "EURNZD", "GBPAUD", "GBPCAD",
          "GBPCHF", "GBPNZD", "NZDCAD", "NZDJPY", "NZDUSD", "USDCHF", "SILVER", "COPPER", "WTI", "BRENT", "PLATINUM", "PALLADIUM"]
    R = {n: json.loads((B.TABLES / f"be10_which_qlike_{n}.json").read_text(encoding="utf-8")) for n in MK}
    better = [n for n in MK if R[n]["return"]["S_over_N"]["pass"]]
    use = "S" if len(better) >= 28 else "N"
    ok = [n for n in MK if R[n]["return"]["oos"] >= 500 and R[n]["return"][f"{use}_over_table"]["pass"]]
    out = {"use": use, "S_beats_N_return": len(better), "S_beats_N_inside": sum(R[n]["inside"]["S_over_N"]["pass"] for n in MK), "pass": len(ok), "of": len(MK),
           "verdict": "VALIDATED" if len(ok) >= 28 else "partial" if len(ok) >= 20 else "NULL", "fail": [n for n in MK if n not in ok],
           "flagged_over_3pp": {n: R[n]["return"]["gap_pp"][use]["worst"] for n in MK if R[n]["return"]["gap_pp"][use]["worst"] > 3}, "markets_eligible": ok, "his_vs_ours": {}}
    for n in TRIO:
        c = json.loads((B.TABLES / f"be10_which_cog_{n}.json").read_text(encoding="utf-8"))
        for t in ("inside", "return"):
            a, b = (pd.read_parquet(OUT / f"rows_{l}_{n}_{t}.parquet") for l in ("cog", "qlike"))
            o = {"which_" + m: paired(a, b, "ll_" + m, "ll_T") for m in ("N", "S")}
            o["big"] = paired(a, b, "ll_eng", "ll_old")
            o["gap_his_ours"] = {"which_" + m: [c[t]["gap_pp"][m]["worst"], R[n][t]["gap_pp"][m]["worst"]] for m in ("N", "S")} | {"big": [c[t]["big"]["gap_pp"], R[n][t]["big"]["gap_pp"]]}
            o["shares_his"], o["shares_ours"], o["n"] = c[t]["shares_pct"], R[n][t]["shares_pct"], [c[t]["oos"], R[n][t]["oos"]]
            out["his_vs_ours"][f"{n} {t}"] = o
    (B.TABLES / "be10_summary.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    for n in MK:
        r = R[n]["return"]
        f = lambda x: f"{x['lift_pct']:+5.2f} {x['ci']} {x['halves']}"
        print(f"{n:9s} n {r['oos']} {list(r['shares_pct'].values())} N {f(r['N_over_table'])} S {f(r['S_over_table'])} S-N {f(r['S_over_N'])} gap {r['gap_pp']['N']['worst']}/{r['gap_pp']['S']['worst']} lean {r['lean'][use]} | in S-N {f(R[n]['inside']['S_over_N'])} gap {R[n]['inside']['gap_pp']['N']['worst']}/{R[n]['inside']['gap_pp']['S']['worst']}")
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    summary() if NAME == "SUMMARY" else main()
