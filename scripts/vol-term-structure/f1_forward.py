"""F1: the forward scorer (book section 28, owner go 2026-12-04). Tool. Scores the two candidates pre-registered in
section 27 on sessions from 2026-12-04 only, with the fits FROZEN as they stood on 2026-12-03 (forward/frozen_2026-12-03.json;
nothing is refitted on new days).

  1  `calm` on HL p50, gold and NQ: on calm-regime days, share of days beyond the HL p50 line, base vs base x frozen
     calm multiplier. Pass: the layer nearer 50% than the base, once >= 30 calm days.
  2  I1 NQ `trade_L3`: trade the ROD direction when the frozen L3 prediction > 0; mean net bp per trade.
     Pass: mean > 0 after >= 120 trades.
  3  (added 2026-12-04, owner: the QLIKE lines are the base) the daily-rebuilt QLIKE lines (Q3; each day fitted only on the
     days before it, so nothing needs freezing): share of forward days beyond HL p50 / p75 / p90 (target 50 / 25 / 10),
     overall and by regime, CFD (EURUSD, GBPUSD, GOLD, NQ) and futures (NQ, GOLD, EURUSD), next to the Forecast lines.
     Read once >= 60 forward days: nearer the targets than the Forecast lines, calm days included.
  4  (added 2026-12-05, owner "Ok run") U1 lead: at Proj H / Proj L touches on GOLD and EURUSD, the which-way odds with
     C.OG's vol layers beat the normal odds (log-loss, through / rejected / neither within 4 h). Each day's odds come from
     the walk-forward model fitted only on earlier blocks, so new days are scored as they come (no freeze needed).
     Pass: lift > 0 on the forward Proj touches of both, once each has >= 300. Needs the U1 chain rerun on new data
     (a1_surface, a2_seasonal --run 3, a3_state_vars, VTS_LINES=qlike u1_levels.py).

  5  (added 2026-12-10, book section 39) the frozen base engines (be1_base_engine.py final): scored by be1_forward.py on the
     same refreshed data (engine vs frozen old control, calibration by fifth); read once >= 500 forward rows per market.

Bring the data up to the last complete session first (all read-only on outside sources):
    railway run python scripts/fetch_m1_forward.py --refetch      (main repo; OANDA, free)
    python scripts/extend_m1_cache.py                             (main repo)
    node scripts/forecast_history/build.mjs                       (main repo)
    python scripts/vol-term-structure/q3_qlike_daily.py C <all 34, DOW as US30>   (main repo cwd; extends the daily QLIKE lines)
    python scripts/vol-term-structure/q3_qlike_daily.py F <the 13 with futures>   (NT8 futures need a fresh export past 2026-11-19)
then
    python scripts/vol-term-structure/f1_forward.py               (writes forward/f1_tally.json)
    python scripts/vol-term-structure/f1_forward.py --freeze      (once, 2026-12-03 data: stores the frozen fits)
"""
import json
import sys

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import i1_intraday_momentum as I1
import layer_cuts as LC
import layers as LY
import r1_residuals as R1

FDIR = LY.HERE / "analysis" / "output" / "vol-term-structure-surface" / "forward"
FROZEN = FDIR / "frozen_2026-12-03.json"
RNG = np.random.default_rng(20261204)


def freeze():
    out = {"frozen_on": "2026-12-03", "forward_from": str(LY.FWD.date()), "calm": {}, "i1": {}}
    for inst in ("GOLD", "NQ"):
        f = R1.frame(inst).copy()
        f = f[f["date"] < LY.FWD]
        _, fits = LY.fit_cut(f, LC.labels("calm", f))
        out["calm"][inst] = {"data_last": str(f["date"].max().date()), "multipliers": fits[str(LY.FWD.date())]}
    I1.run("NQ")
    b = json.loads((LY.LDIR / "i1" / "beta_fit_NQ.json").read_text())
    out["i1"]["NQ"] = {"data_last": b["data_last"], "beta_L3": b["beta"]["L3_regime"],
                       "features": "x0=1, z=|ROD|/sigma, vol1d low, vol1d high, range so far/sigma, z*range so far, regime low, regime high, z*low, z*high"}
    FDIR.mkdir(parents=True, exist_ok=True)
    FROZEN.write_text(json.dumps(out, indent=1), encoding="utf-8")
    print("frozen:", json.dumps(out)[:600])


def boot(v):
    v = np.asarray(v, float)
    if len(v) < 10:
        return [round(float(v.mean()), 3), None, None, int(len(v))] if len(v) else None
    bs = v[RNG.integers(0, len(v), (2000, len(v)))].mean(1)
    return [round(float(v.mean()), 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3), int(len(v))]


def score():
    Z = json.loads(FROZEN.read_text())
    tally = {"as_of": None, "forward_from": Z["forward_from"], "frozen_on": Z["frozen_on"], "calm": {}, "i1": {}}
    last = []
    for inst, fz in Z["calm"].items():
        f = R1.frame(inst).copy()
        last.append(f["date"].max())
        fw = f[(f["date"] >= LY.FWD) & (f["regime"] >= 0)]
        lab = np.array(R1.BANDS)[fw["regime"].to_numpy()]
        m = np.array([fz["multipliers"].get(f"hl_p50|{k}", 1.0) for k in lab])
        a, q = fw["r_hl"].to_numpy(), fw["pit_hl_p50"].to_numpy()
        calm = lab == "low"
        nb = int(calm.sum())
        base = float((a[calm] > q[calm]).mean() * 100) if nb else None
        lay = float((a[calm] > q[calm] * m[calm]).mean() * 100) if nb else None
        tally["calm"][inst] = {"forward_days": int(len(fw)), "calm_days": nb, "beyond_p50_base_pct": base and round(base, 1),
                               "beyond_p50_layer_pct": lay and round(lay, 1), "calm_multiplier_hl_p50": fz["multipliers"].get("hl_p50|low"),
                               "rule": "pass if |layer - 50| < |base - 50| once calm_days >= 30",
                               "status": ("waiting (need 30 calm days)" if nb < 30 else ("pass" if abs(lay - 50) < abs(base - 50) else "fail"))}
    I1.run("NQ")                                   # rebuilds features and realised net for every day (fits ignored here)
    L = pd.read_csv(LY.LDIR / "i1" / "NQ.csv", parse_dates=["date"])
    fw = L[L["date"] >= LY.FWD]
    beta = np.array(Z["i1"]["NQ"]["beta_L3"])
    X = fw[[f"x{j}" for j in range(len(beta))]].to_numpy(float)
    pred = X @ beta
    tr = pred > 0
    net = fw["net_bp"].to_numpy()[tr]
    last.append(L["date"].max())
    tally["i1"]["NQ"] = {"forward_days": int(len(fw)), "trades": int(tr.sum()), "net_bp_per_trade": boot(net) if len(net) else None,
                         "trades_list": [{"date": str(d.date()), "side": int(s), "net_bp": float(n)} for d, s, n in zip(fw["date"][tr], fw["side"][tr], net)],
                         "rule": "pass if mean net > 0 after >= 120 trades",
                         "status": ("waiting (need 120 trades)" if tr.sum() < 120 else ("pass" if net.mean() > 0 else "fail"))}
    tally["qlike_daily"] = qlike_forward()
    tally["u1_proj"] = u1_forward()
    tally["as_of"] = str(min(last).date())
    FDIR.mkdir(parents=True, exist_ok=True)
    (FDIR / "f1_tally.json").write_text(json.dumps(tally, indent=1), encoding="utf-8")
    print(json.dumps({k: v for k, v in tally.items() if k != "i1"}, indent=1))
    print("I1 NQ:", {k: v for k, v in tally["i1"]["NQ"].items() if k != "trades_list"})


def u1_forward():
    """Block 4: U1 Proj H/L which-way, vol layers vs normal, on forward days."""
    import glob
    out = {"rule": "pass if log-loss lift (vol layers vs normal) > 0 on forward Proj H/L touches, GOLD and EURUSD, once each has >= 300",
           "instruments": {}}
    for inst in ("GOLD", "EURUSD"):
        lf, lb = [], []
        last = None
        for fpath in sorted(glob.glob(str(LY.HERE / "analysis" / "output" / "vol-term-structure-surface" / "replay_levels" / f"{inst}_*.json"))):
            J = json.loads(open(fpath, encoding="utf-8").read())
            for d, D in J["days"].items():
                last = max(last or d, d)
                if pd.Timestamp(d) < LY.FWD:
                    continue
                for e in D["ev"]:
                    if not e["line"].startswith("P") or e.get("out") is None:
                        continue
                    k = ["through", "rejected", "neither"].index(e["out"])
                    lf.append(-np.log(max(e["p"][k] / 1000, 1e-6)))
                    lb.append(-np.log(max(e["p0"][k] / 1000, 1e-6)))
        n = len(lf)
        lift = round(float((1 - np.sum(lf) / np.sum(lb)) * 100), 2) if n else None
        out["instruments"][inst] = {"forward_proj_touches": n, "lift_pct": lift, "data_last": last,
                                    "status": "waiting (need 300 touches)" if n < 300 else ("pass" if lift > 0 else "fail")}
    return out


def qlike_forward():
    """Block 3: daily-rebuilt QLIKE lines vs Forecast lines on forward days, by regime."""
    import q3_qlike_daily as Q3
    out = {"rule": "read once >= 60 forward days: daily QLIKE nearer 50 / 25 / 10 than the Forecast lines", "tracks": {}}
    for tr in ("cfd", "fut"):
        for sym in sorted(p.stem for p in (Q3.OUT / tr).glob("*.csv") if p.stem != "US30"):
            p = Q3.OUT / tr / f"{sym}.csv"
            if not p.exists():
                continue
            q = pd.read_csv(p, parse_dates=["date"]).set_index("date")
            f = R1.frame(sym).set_index("date")
            act = f["r_hl"] if tr == "cfd" else Q3.sessions({"DOW": "US30"}.get(sym, sym), "F")["hl"]
            idx = q.index[q.index >= LY.FWD].intersection(f.index).intersection(act.dropna().index)
            row = {"forward_days": int(len(idx)), "status": "waiting (need 60 forward days)" if len(idx) < 60 else "readable"}
            for band in ("all", "low", "normal", "high"):
                m = np.ones(len(idx), bool) if band == "all" else (f.loc[idx, "regime"].to_numpy() == R1.BANDS.index(band))
                if not m.any():
                    continue
                a = act.loc[idx[m]].to_numpy()
                row[band] = {"n": int(m.sum()), **{f"{k}_p{t}": round(float((a > src.loc[idx[m], c].to_numpy()).mean() * 100), 1)
                                                   for k, src, cf in (("qlike", q, "pit_hl_p{}"), ("forecast", f, "pit_hl_p{}"))
                                                   for t in (50, 75, 90) for c in [cf.format(t)]}}
            out["tracks"][f"{tr}_{sym}"] = row
    return out


if __name__ == "__main__":
    freeze() if "--freeze" in sys.argv else score()
