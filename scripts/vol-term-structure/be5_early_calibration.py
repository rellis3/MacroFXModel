"""BE5: a small calibration layer for touches 00:01-02:04 (book section 43). Owner go 2026-12-11.

Reads the BE4 rule-B rows (engine/be4/rows_<I>_t1.parquet: walk-forward p_eng, p_old, w0..w2 per touch) and fits, per market,
a correction for early touches only (m < 125). The 02:05 engine and its live odds are not touched.

  big move : logistic on [logit p_eng, m/125, logit p_eng * m/125]          (4 numbers)
  which way: multinomial logistic on [log w0, log w1, log w2, m/125]         (15 numbers, L2 C=1)

Walk-forward by year: fit on early touches dated before year Y, grade on year Y, Y = 2021..2026. Graded rows pooled.

Pre-registered pass rule, per market (all three):
  1. corrected big-move odds within 3 pp of the hit rate in every fifth;
  2. corrected odds beat the old forecast+clock control (p_old), day-bootstrap 95% CI above 0;
  3. corrected which-way odds within 3 pp in every fifth, for each of through / rejected / neither.
VALIDATED if 3-4 markets pass, NULL if 2 or fewer; UNDERPOWERED if the smallest graded fifth holds under 100 touches.

    python scripts/vol-term-structure/be5_early_calibration.py
"""
import json
import sys

import psutil

psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression

sys.path.insert(0, __file__.rsplit("\\", 1)[0].rsplit("/", 1)[0])
from common import ROOT
from be4_summary import ll2, ll3, lift, fifths

E = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine" / "be4"
TAB = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "tables"
NAMES = ["GOLD", "EURUSD", "NQ", "GBPUSD"]
OUTN = ["through", "rejected", "neither"]
YEARS = range(2021, 2027)


def lg(p):
    p = np.clip(p, 1e-4, 1 - 1e-4)
    return np.log(p / (1 - p))


def xb(D):
    l, t = lg(D.p_eng.to_numpy()), D.m.to_numpy() / 125
    return np.c_[l, t, l * t]


def xw(D):
    return np.c_[np.log(np.clip(D[["w0", "w1", "w2"]].to_numpy(), 1e-4, 1)), D.m.to_numpy() / 125]


def market(name):
    B = pd.read_parquet(E / f"rows_{name}_t1.parquet")
    D = B[(B.m < 125) & B.p_eng.notna() & B.p_old.notna()].copy()
    D["yr"] = D.date.dt.year
    big, wh = [], []
    for Y in YEARS:
        tr, te = D[D.yr < Y], D[D.yr == Y]
        if len(te) == 0 or tr.y.nunique() < 2:
            continue
        mb = LogisticRegression(C=1e6, max_iter=2000).fit(xb(tr), tr.y.astype(int))
        t = te.copy()
        t["p_cor"] = mb.predict_proba(xb(te))[:, 1]
        big.append(t)
        trw, tew = tr[(tr.y240 >= 0) & tr.w0.notna()], te[(te.y240 >= 0) & te.w0.notna()]
        if len(tew) and trw.y240.nunique() == 3:
            mw = LogisticRegression(C=1.0, max_iter=4000).fit(xw(trw), trw.y240.astype(int))
            P = mw.predict_proba(xw(tew))
            u = tew.copy()
            u[["c0", "c1", "c2"]] = P[:, np.argsort(mw.classes_)]
            wh.append(u)
    G, W = pd.concat(big), pd.concat(wh)
    y = G.y.to_numpy().astype(float)
    yw = W.y240.astype(int).to_numpy()
    Pc, Pr = W[["c0", "c1", "c2"]].to_numpy(), W[["w0", "w1", "w2"]].to_numpy()
    r = {"instrument": name, "graded": f"{G.date.min().date()}..{G.date.max().date()}", "n": int(len(G)), "days": int(G.date.nunique()),
         "share_big_pct": round(float(y.mean() * 100), 1),
         "raw_fifths": fifths(G.p_eng.to_numpy(), y), "cor_fifths": fifths(G.p_cor.to_numpy(), y),
         "cor_over_old": lift(G.date.to_numpy(), ll2(G.p_cor.to_numpy(), y), ll2(G.p_old.to_numpy(), y)),
         "cor_over_raw": lift(G.date.to_numpy(), ll2(G.p_cor.to_numpy(), y), ll2(G.p_eng.to_numpy(), y)),
         "which_n": int(len(W)),
         "which_raw_fifths": {OUTN[i]: fifths(Pr[:, i], (yw == i).astype(float)) for i in range(3)},
         "which_cor_fifths": {OUTN[i]: fifths(Pc[:, i], (yw == i).astype(float)) for i in range(3)},
         "which_cor_over_raw": lift(W.date.to_numpy(), ll3(Pc, yw), ll3(Pr / Pr.sum(1, keepdims=True), yw))}
    c1 = r["cor_fifths"]["max_gap_pp"] <= 3
    c2 = r["cor_over_old"]["ci"][0] > 0
    c3 = all(v["max_gap_pp"] <= 3 for v in r["which_cor_fifths"].values())
    minn = min([r["cor_fifths"]["min_n"]] + [v["min_n"] for v in r["which_cor_fifths"].values()])
    r["rule"] = {"calibrated": c1, "beat_old": c2, "which_calibrated": c3, "min_fifth_n": minn, "pass": bool(c1 and c2 and c3)}
    return r


if __name__ == "__main__":
    out = {n: market(n) for n in NAMES}
    passes = sum(v["rule"]["pass"] for v in out.values())
    under = min(v["rule"]["min_fifth_n"] for v in out.values()) < 100
    out["_verdict"] = {"passes": f"{passes} of 4", "verdict": "UNDERPOWERED" if under and passes < 3 else ("VALIDATED" if passes >= 3 else "NULL")}
    (TAB / "be5_early_calibration.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    for n, v in out.items():
        if n.startswith("_"):
            print(n, v)
            continue
        print(f"{n}: n {v['n']} days {v['days']} big {v['share_big_pct']}% | big gap raw {v['raw_fifths']['max_gap_pp']} -> cor {v['cor_fifths']['max_gap_pp']} "
              f"(min n {v['cor_fifths']['min_n']}) | cor over old {v['cor_over_old']} | cor over raw {v['cor_over_raw']}")
        print(f"   which n {v['which_n']} gaps raw {[x['max_gap_pp'] for x in v['which_raw_fifths'].values()]} -> cor "
              f"{[x['max_gap_pp'] for x in v['which_cor_fifths'].values()]} | which cor over raw {v['which_cor_over_raw']} | {v['rule']}")
        print("   cor fifths said/happened/n", v["cor_fifths"]["said_happened_n"])
