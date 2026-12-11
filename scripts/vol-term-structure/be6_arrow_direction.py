"""BE6 stage 1: does the live arrow (through vs rejected lean) say which way price goes? Descriptive, no trades. Book section 44.
Owner go 2026-12-11 ("don't burn any of the existing analysis"): READ-ONLY on the BE4 rows; writes only engine/be6/ and
tables/be6_arrow_direction.json.

Rows: engine/be4/rows_<I>_t125.parquet (the live rule set: touches 02:05-20:00, walk-forward which-way odds w0 through,
w1 rejected, w2 neither; y240 = what happened in the 4 h from the next minute, 0/1/2).
  arrow  = through if w0 >= w1 else rejected (as the live page), margin = |w0 - w1|.
  price direction of a call: through -> side, rejected -> -side (side > 0 = approached from below).

Benchmarks on the SAME rows: always-rejected, always-through, and the line's own history (per key x side, the larger of
through / rejected in the years before the row's year; walk-forward).

Pre-registered pass, per market: (a) arrow hit rate rises with the margin (top margin fifth minus bottom fifth > 0, day-
bootstrap CI above 0) AND (b) in the top margin fifth the arrow beats the best of the three simple rules on those rows by
>= 5 pp, CI above 0. Stage 1 passes on >= 3 of 4 markets; otherwise NULL and stage 2 (trade replay) does not run.
Also reported (no pass rule): splits by line family / side / hour / touch number, the 'neither' share, and the owner's
flip idea (2nd touch of a line whose arrow points the other price direction from the 1st: which view was right).

    python scripts/vol-term-structure/be6_arrow_direction.py
"""
import json
import sys

import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)

import numpy as np
import pandas as pd

sys.path.insert(0, __file__.rsplit("\\", 1)[0].rsplit("/", 1)[0])
from common import ROOT

E4 = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine" / "be4"
E6 = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine" / "be6"
TAB = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "tables"
NAMES = ["GOLD", "EURUSD", "NQ", "GBPUSD"]
RNG = np.random.default_rng(20261211)


def boot_diff(dates, a, b, nb=1000):
    """mean(a) - mean(b) in pp, a and b 0/1 arrays on possibly different rows; day bootstrap."""
    da, db = dates[0], dates[1]
    ud = np.unique(np.r_[da, db])
    ia, ib = np.searchsorted(ud, da), np.searchsorted(ud, db)
    sa, na = np.bincount(ia, a, len(ud)), np.bincount(ia, minlength=len(ud))
    sb, nb_ = np.bincount(ib, b, len(ud)), np.bincount(ib, minlength=len(ud))
    bs = RNG.integers(0, len(ud), (nb, len(ud)))
    r = (sa[bs].sum(1) / na[bs].sum(1) - sb[bs].sum(1) / nb_[bs].sum(1)) * 100
    return {"pp": round(float((a.mean() - b.mean()) * 100), 2), "ci": [round(float(np.percentile(r, 2.5)), 2), round(float(np.percentile(r, 97.5)), 2)]}


def fam(k):
    return "open" if k == "open" else ("Close+" if k.startswith("C+") else "Close-" if k.startswith("C-") else "ProjH" if k.startswith("PH") else "ProjL")


def market(name):
    A = pd.read_parquet(E4 / f"rows_{name}_t125.parquet")
    A = A[A.w0.notna() & (A.y240 >= 0)].copy().sort_values(["date", "m"]).reset_index(drop=True)
    A["y240"] = A.y240.astype(int)
    A["yr"] = A.date.dt.year
    A["arrow"] = np.where(A.w0 >= A.w1, 0, 1)
    A["margin"] = (A.w0 - A.w1).abs()
    A["hit"] = (A.y240 == A.arrow).astype(float)
    A["thr"], A["rej"], A["nei"] = (A.y240 == 0).astype(float), (A.y240 == 1).astype(float), (A.y240 == 2).astype(float)
    # line history, walk-forward by year: per key x side, larger of through / rejected in earlier years
    hist = np.full(len(A), np.nan)
    for Y in sorted(A.yr.unique()):
        tr = A[A.yr < Y]
        if len(tr) < 500:
            continue
        g = tr.groupby(["key", "side"])[["thr", "rej"]].mean()
        call = (g.rej > g.thr).astype(int)
        te = A.yr == Y
        hist[te.to_numpy()] = [call.get((k, s), np.nan) for k, s in zip(A.key[te], A.side[te])]
    A["lh"] = hist
    A["hist_hit"] = np.where(A.lh.isna(), np.nan, (A.y240 == A.lh).astype(float))
    A["dirn"] = np.where(A.arrow == 0, A.side, -A.side)
    A["moved"] = np.where(A.y240 == 0, A.side, np.where(A.y240 == 1, -A.side, 0))
    E6.mkdir(parents=True, exist_ok=True)
    A.to_parquet(E6 / f"rows_{name}.parquet")

    B = A[A.lh.notna()].copy()   # rows where all benchmarks exist
    B["q"] = pd.qcut(B.margin.rank(method="first"), 5, labels=False)
    by_q = []
    for q in range(5):
        s = B[B.q == q]
        by_q.append({"fifth": q + 1, "n": int(len(s)), "margin_mean": round(float(s.margin.mean() * 100), 1),
                     "arrow_hit": round(float(s.hit.mean() * 100), 1), "always_rej": round(float(s.rej.mean() * 100), 1),
                     "always_thr": round(float(s.thr.mean() * 100), 1), "line_hist": round(float(s.hist_hit.mean() * 100), 1),
                     "neither": round(float(s.nei.mean() * 100), 1), "arrow_through_share": round(float((s.arrow == 0).mean() * 100), 1)})
    top, bot = B[B.q == 4], B[B.q == 0]
    rise = boot_diff((top.date.to_numpy(), bot.date.to_numpy()), top.hit.to_numpy(), bot.hit.to_numpy())
    best = max(("always_rej", "rej"), ("always_thr", "thr"), ("line_hist", "hist_hit"), key=lambda t: top[t[1]].mean())
    d = top.date.to_numpy()
    edge = boot_diff((d, d), top.hit.to_numpy(), top[best[1]].to_numpy())
    # hit among decided touches only (neither excluded), top fifth
    dec = top[top.y240 < 2]
    res = {"instrument": name, "rows": int(len(B)), "from": str(B.date.min().date()), "to": str(B.date.max().date()),
           "shares_pct": {"through": round(float(B.thr.mean() * 100), 1), "rejected": round(float(B.rej.mean() * 100), 1), "neither": round(float(B.nei.mean() * 100), 1)},
           "all_rows": {"arrow_hit": round(float(B.hit.mean() * 100), 1), "always_rej": round(float(B.rej.mean() * 100), 1),
                        "always_thr": round(float(B.thr.mean() * 100), 1), "line_hist": round(float(B.hist_hit.mean() * 100), 1)},
           "by_margin_fifth": by_q, "top_minus_bottom": rise, "top_best_simple": best[0], "top_arrow_minus_best": edge,
           "top_decided_arrow_right_pct": round(float(dec.hit.mean() * 100), 1), "top_decided_n": int(len(dec))}
    res["rule"] = {"rises": rise["ci"][0] > 0, "beats_simple_5pp": edge["pp"] >= 5 and edge["ci"][0] > 0}
    res["rule"]["pass"] = bool(res["rule"]["rises"] and res["rule"]["beats_simple_5pp"])

    # splits (descriptive): arrow hit vs best simple rule within each group
    def split(col):
        out = {}
        for g, s in B.groupby(col):
            if len(s) < 200:
                continue
            bs = max(s.rej.mean(), s.thr.mean(), s.hist_hit.mean())
            out[str(g)] = {"n": int(len(s)), "arrow_hit": round(float(s.hit.mean() * 100), 1), "best_simple": round(float(bs * 100), 1),
                           "arrow_minus_best": round(float((s.hit.mean() - bs) * 100), 1), "neither": round(float(s.nei.mean() * 100), 1)}
        return out
    B["family"] = B.key.map(fam)
    B["hour"] = (B.m // 60).astype(int)
    B["touch"] = B.touch_n.clip(upper=4)
    res["splits"] = {c: split(c) for c in ["family", "side", "hour", "touch"]}
    res["splits"]["family_side"] = split(B.family + "/" + B.side.astype(str))

    # owner's flip idea: consecutive touches of the same line on the same day
    F = A.copy()
    F["prev_dirn"] = F.groupby(["date", "key"]).dirn.shift(1)
    F = F[F.prev_dirn.notna()]
    fl = F[F.dirn != F.prev_dirn]
    same = F[F.dirn == F.prev_dirn]
    def view(s, col):
        dec = s[s.moved != 0]
        return round(float((dec[col] == dec.moved).mean() * 100), 1) if len(dec) else None
    res["flip"] = {"repeat_touches": int(len(F)), "flipped": int(len(fl)), "flipped_neither_pct": round(float((fl.moved == 0).mean() * 100), 1),
                   "flipped_new_arrow_right_pct_of_decided": view(fl, "dirn"), "flipped_old_view_right_pct_of_decided": view(fl, "prev_dirn"),
                   "flipped_new_arrow_right_pct_all": round(float((fl.dirn == fl.moved).mean() * 100), 1),
                   "flipped_old_view_right_pct_all": round(float((fl.prev_dirn == fl.moved).mean() * 100), 1),
                   "not_flipped": int(len(same)), "not_flipped_arrow_right_pct_all": round(float((same.dirn == same.moved).mean() * 100), 1)}
    if len(fl):
        res["flip"]["new_minus_old_pp"] = boot_diff((fl.date.to_numpy(), fl.date.to_numpy()), (fl.dirn == fl.moved).to_numpy().astype(float),
                                                    (fl.prev_dirn == fl.moved).to_numpy().astype(float))
    return res


if __name__ == "__main__":
    out = {n: market(n) for n in NAMES}
    p = sum(v["rule"]["pass"] for v in out.values())
    out["_verdict"] = {"passes": f"{p} of 4", "verdict": "PASS -> stage 2 brief" if p >= 3 else "NULL -> no stage 2"}
    (TAB / "be6_arrow_direction.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    for n, v in out.items():
        if n.startswith("_"):
            print(n, v)
            continue
        print(f"\n{n}: {v['rows']} rows {v['from']}..{v['to']} shares {v['shares_pct']} all {v['all_rows']}")
        for q in v["by_margin_fifth"]:
            print("   ", q)
        print(f"   top-bottom {v['top_minus_bottom']}  top vs {v['top_best_simple']} {v['top_arrow_minus_best']}  decided right {v['top_decided_arrow_right_pct']}% n {v['top_decided_n']}  {v['rule']}")
        for c, s in v["splits"].items():
            print(f"   {c}: " + "; ".join(f"{k} n{x['n']} a{x['arrow_hit']} b{x['best_simple']} d{x['arrow_minus_best']:+} nei{x['neither']}" for k, x in s.items()))
        print("   flip", v["flip"])
