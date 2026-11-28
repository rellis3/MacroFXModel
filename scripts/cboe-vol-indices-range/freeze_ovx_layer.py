"""cboe-vol-indices-range -> the optional OVX range layer (js/ovxRangeLayer.js). Freezes the shipped cells' coefficients.

Shipped cells (one form per cell, the form that VALIDATED; where both did, the lower pinball ratio):
    WTI 1d Lin (0.940) · WTI 5d Ext (0.951, Lin was UNDERPOWERED) · BRENT 1d Lin (0.950) · BRENT 5d Lin (0.929)

The fit is score.py's run_cell maths, unchanged, on the latest walk-forward year (benchmark = the 2026 ladder-v2 chosen
sigma, B_har_garcht with GARCH-t fitted before 2026, which is what js/ladderV2Shadow.js computes live), with the train
window extended to every session up to the 2026-08-21 lockbox (5d: windows that END on or before it). The 2026
walk-forward fit (train before 2026-01-01) is stored beside it for provenance, and the study's 2026 test-year ratio is
re-scored with run_cell as a reproduction check.

Writes js/ovxRangeLayerParams.json and js/ovxRangeLayer.fixture.json (the JS test checks the maths against it).

    python scripts/cboe-vol-indices-range/freeze_ovx_layer.py
"""
from __future__ import annotations

import importlib.util
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve()
spec = importlib.util.spec_from_file_location("score", HERE.parent / "score.py")
S = importlib.util.module_from_spec(spec)
spec.loader.exec_module(S)
V = S.V
REPO = S.REPO
LOCK = S.LOCK

CELLS = [("WTI", 1, "Lin"), ("WTI", 5, "Ext"), ("BRENT", 1, "Lin"), ("BRENT", 5, "Lin")]
IDS = {("WTI", 1): "cboe-vol-range-ovx-wti-1d", ("WTI", 5): "cboe-vol-range-ovx-wti-5d",
       ("BRENT", 1): "cboe-vol-range-ovx-brent-1d", ("BRENT", 5): "cboe-vol-range-ovx-brent-5d"}
STUDY_COMMIT = "8f149f78"   # cboe-vol-indices-range results + bank


def fit(P, F, h, variant, trm):
    """run_cell's per-year fit, returning the frozen parts. trm = train mask (before the ok filter, as run_cell)."""
    R = P["R1"] if h == 1 else P["R5"]
    Bs = P["B"] * np.sqrt(h)
    Z, lvl, edges = S.design(F, variant, trm, P["B"], False)
    ok = np.isfinite(R) & np.isfinite(Bs) & (Bs > 0) & np.isfinite(Z).all(axis=1) & (R > 0)
    tr = trm & ok
    y = np.log(R / Bs)
    mu, sd = Z[tr].mean(0), Z[tr].std(0); sd[sd == 0] = 1.0
    Zs = (Z - mu) / sd
    A_ = Zs[tr]; b_ = y[tr] - y[tr].mean()
    beta = np.linalg.solve(A_.T @ A_ + S.LAM * np.eye(Z.shape[1]), A_.T @ b_)
    adj = Zs @ beta
    off = float(adj[tr].mean())
    SL = Bs * np.exp(adj - off)
    wL = {f"{int(t * 100)}": V.fit_width_multiplier(SL[tr], R[tr], t) for t in S.TAUS}
    wB = {f"{int(t * 100)}": V.fit_width_multiplier(Bs[tr], R[tr], t) for t in S.TAUS}
    out = {"mu": mu.tolist(), "sd": sd.tolist(), "beta": beta.tolist(), "adj_offset": off,
           "widths_layer": wL, "widths_base": wB, "n_train": int(tr.sum()),
           "train": [str(pd.Timestamp(S_dates[tr].min()).date()), str(pd.Timestamp(S_dates[tr].max()).date())]}
    if edges is not None:
        out["edges"] = {"lvl": [float(x) for x in edges["lvl"]], "d5": [float(x) for x in edges["d5"]]}
    return out, SL, Bs, R, ok


def main():
    global S_dates
    res = json.loads((REPO / "analysis/output/cboe-vol-indices-range/results.json").read_text())
    study = {(c["inst"], c["h"], c["variant"]): c for c in res["cells"] if c["index"] == "OVX" and c["role"] == "primary"}
    ovx = S.cboe("OVX")
    params = {"id": "ovx-range-layer", "study": "cboe-vol-indices-range", "prereg": "forge/CBOE_VOL_INDICES_RANGE_PREREG.md",
              "results": "analysis/output/cboe-vol-indices-range/RESULTS.md", "study_commit": STUDY_COMMIT,
              "frozen_by": "scripts/cboe-vol-indices-range/freeze_ovx_layer.py",
              "frozen_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
              "code_commit": subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=REPO, capture_output=True, text=True).stdout.strip(),
              "lockbox": str(LOCK.date()), "index": "OVX", "track": "cfd",
              "max_ovx_age_days": 4,
              "note": ("sigma_layer = sigma_base * sqrt(h) * exp(z . beta - adj_offset), z = (x - mu) / sd. Lin x = [ln(OVX/sqrt252/sigma_base), "
                       "1d ln change, 5d ln change]; Ext x = decile flags [lvl>=q90, lvl<=q10, d5>=q90, d5<=q10]. HL lines = widths_layer[tau] * "
                       "sigma_layer (% of the London-midnight open). Benchmark = ladder-v2 chosen sigma (B_har_garcht). Range size only."),
              "skipped": {"WTI 5d Lin": "UNDERPOWERED in the study (0.944 [0.901, 1.004], Holm no); the 5d WTI cell ships as Ext, which VALIDATED"},
              "cells": {}}
    fixture = {"rows": [], "ovx": [[str(d.date()), float(v)] for d, v in ovx[(ovx.index >= "2025-10-01") & (ovx.index <= LOCK)].items()]}
    for inst in ("WTI", "BRENT"):
        fr = S.build_frame(inst, "C", None)
        S_dates = np.asarray(fr["dates"])
        print(f"{inst}: chosen {fr['arm']}, sigma repro max rel err {fr['repro_max_rel_err']:.2e}")
        feats = S.feats_for(fr, "OVX")
        P = fr["years"][2026]
        dates = fr["dates"]
        for (ci, h, variant) in [c for c in CELLS if c[0] == inst]:
            key = f"{inst}_{h}d"
            st = study[(inst, h, variant)]
            # reproduction: run_cell's 2026 test-year ratio vs the study's by_year
            T = S.run_cell({"dates": fr["dates"], "years": {2026: P}}, h, variant, False, feats)
            r26 = float(T["lL"].sum() / T["lB"].sum())
            print(f"  {key} {variant}: run_cell 2026 ratio {r26:.4f} vs study {st['by_year'].get('2026')}")
            assert abs(r26 - st["by_year"]["2026"]) < 5e-4, "reproduction failed"
            # walk-forward 2026 fit (train before 2026) and the frozen fit (train to the lockbox)
            trm_wf = P["tr1"] if h == 1 else P["tr5"]
            wf, *_ = fit(P, feats, h, variant, trm_wf)
            R = P["R1"] if h == 1 else P["R5"]
            trm_all = np.asarray(dates <= LOCK) & np.isfinite(R)
            fz, SL, Bs, Rr, ok = fit(P, feats, h, variant, trm_all)
            params["cells"][key] = {
                "inst": inst, "h": h, "form": variant, "evidence": IDS[(inst, h)],
                "study": {"ratio": st["ratio"], "ci": [st["lo"], st["hi"]], "verdict": st["verdict"], "holm": st["holm"],
                          "halves": st["halves"], "placebo_median": st["placebo"]["median"], "n_test": st["n"],
                          "test_dates": st["dates"], "bench": st["bench_arm"],
                          "other_form": {v: {"ratio": study[(inst, h, v)]["ratio"], "verdict": study[(inst, h, v)]["verdict"]}
                                         for v in ("Lin", "Ext") if v != variant}},
                "fit_window": fz["train"], **{k: fz[k] for k in fz if k != "train"},
                "walk_forward_2026": {"train": wf["train"], "beta": wf["beta"], "n_train": wf["n_train"]},
            }
            # fixture: the last 40 sessions to the lockbox with every input the JS needs and the expected output
            idx = np.where(ok & np.asarray(dates <= LOCK))[0][-40:]
            for i in idx:
                fixture["rows"].append({"cell": key, "session": str(pd.Timestamp(dates[i]).date()), "sigma_base": float(P["B"][i]),
                                        "lev": float(feats["lev"][i]), "d1": float(feats["d1"][i]), "d5": float(feats["d5"][i]),
                                        "sigma_layer": float(SL[i]),
                                        "hl": {t: float(fz["widths_layer"][t] * SL[i]) for t in ("50", "75", "90")}})
            print(f"  frozen {key}: beta {np.round(fz['beta'], 4).tolist()} (wf-2026 {np.round(wf['beta'], 4).tolist()}), widths L {fz['widths_layer']}")
    # OVX age before a session in the study frame: how often is the as-of close more than N calendar days old?
    sess = pd.DatetimeIndex(S_dates)
    od = pd.Series(ovx.index, index=ovx.index)
    prev = od.reindex(sess - pd.Timedelta(days=1), method="ffill").to_numpy()
    age = (sess.to_numpy() - prev).astype("timedelta64[D]").astype(float)
    params["ovx_age_in_study"] = {str(k): int(v) for k, v in pd.Series(age).value_counts().sort_index().items()}
    print("OVX age (days) before session in the study:", params["ovx_age_in_study"])
    (REPO / "js/ovxRangeLayerParams.json").write_text(json.dumps(params, indent=1))
    (REPO / "js/ovxRangeLayer.fixture.json").write_text(json.dumps(fixture))
    print("wrote js/ovxRangeLayerParams.json, js/ovxRangeLayer.fixture.json")


S_dates = None
if __name__ == "__main__":
    main()
