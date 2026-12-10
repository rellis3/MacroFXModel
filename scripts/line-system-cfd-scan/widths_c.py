"""line-system-cfd-scan: walk-forward shadow (N7_ALL) line widths on the CFD track (OANDA M1), extended to LS_EXT_TO,
the same calc as gold-rolling-mae-window/widths.py (futures) with the CFD export's per-line base arms
(js/ladderV2QlikeCfdParams.json). Old rows are checked against the existing per-line CFD build where one exists.

    set LS_EXT_TO=2026-12-02
    python scripts/line-system-cfd-scan/widths_c.py EURJPY UK100 ...   -> <ext_build>/widths/C_<SYM>.parquet
"""
from __future__ import annotations

import importlib.util, json, os, sys, traceback
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/line-system-tick-3mkt"))
import extend  # noqa: E402

L = extend.apply()
PARAMS = ROOT / "js/ladderV2QlikeCfdParams.json"
LINES = ("hl", "oh", "ol", "oc", "cup", "cdn")
NEW = ["N1_HARQ", "N2_QL_HARCJ", "N3_SESS", "N4_FRESH", "N5_RR", "N6_HARCJ_IV", "N7_ALL"]
IV = {"NQ": "VXN", "SPX500": "VIX", "US30": "VXD", "US2000": "RVX", "SILVER": "VXSLV", "WTI": "OVX", "GOLD": "GVZ"}
OUT = extend.EXT / "widths"


def de30_fresh(G):
    """DE30 only (amendment A2): FDAX / the DAX CFD has no bars 22:00-24:00 London, so the pre-open-hour RV is missing on
    every day and the calc's common sample is empty. A closed market has zero pre-open RV, so the existing floor
    (FRESH_FLOOR x rv) applies: fill the missing value with 0. Every other symbol is untouched (byte-identical)."""
    real = G.features

    def features(track):
        F, b = real(track)
        F["fresh"] = F["fresh"].fillna(0.0)
        return F, b
    G.features = features


def build(sym):
    bd = str((extend.EXT / f"c_{sym.lower()}").relative_to(ROOT)).replace("\\", "/")
    os.environ["LADDER_OUT"] = bd
    (ROOT / bd).mkdir(parents=True, exist_ok=True)
    if not (ROOT / bd / "rows_C.parquet").exists():
        S, _ = L.build(sym, "C")
        S.to_parquet(ROOT / bd / "rows_C.parquet")
    sp = importlib.util.spec_from_file_location("gold_up_c", ROOT / "scripts/gold-calc-upgrades/score.py")
    G = importlib.util.module_from_spec(sp); sp.loader.exec_module(G)
    assert G.L is L, "score.py did not pick up the patched ladder module"
    if sym == "DE30":
        de30_fresh(G)
    P = json.loads(PARAMS.read_text())["instruments"][sym]
    G.SYM = sym; G.BUILD = bd
    G.BASE = {"C": {q: P["lines"][q]["arm"] for q in LINES}}
    ivc = IV.get(sym)
    G.TESTED = [a for a in NEW if ivc or a != "N6_HARCJ_IV"]
    real_iv, orig_design = G.L.iv_series, G.design

    def iv_series(code):
        return real_iv(ivc) if ivc else pd.Series(20.0, index=pd.date_range("2005-01-01", "2027-12-31", freq="D"))

    def design(F, iv):
        X, nxt = orig_design(F, iv)
        if not ivc:
            X.pop("N6_HARCJ_IV")
            f, y, how = X["N7_ALL"]
            X["N7_ALL"] = (f.drop(columns="iv"), y, how)
        return X, nxt

    G.L.iv_series, G.design = iv_series, design
    T, Q, masks, test, _ = G.run("C")
    rec = {"date": pd.to_datetime(T["date"]).to_numpy()[test], "year": T["year"].to_numpy()[test]}
    rec["sig"] = T["N7_ALL"].to_numpy(float)[test]
    for q in ("oh", "ol", "hl", "cup", "cdn"):
        _, lvl = G.hits_and_gap(T, "N7_ALL", test, masks[q], q)
        for t in (50, 75, 90):
            rec[f"{q}{t}"] = lvl[t][test]
    OUT.mkdir(parents=True, exist_ok=True)
    W = pd.DataFrame(rec); W.to_parquet(OUT / f"C_{sym}.parquet")
    old = ROOT / f"analysis/output/ladder-v2-{sym.lower()}/rows_C.parquet"
    msg = ""
    if old.exists():
        a = pd.read_parquet(old); b = pd.read_parquet(ROOT / bd / "rows_C.parquet")
        a["date"] = pd.to_datetime(a["date"]); b["date"] = pd.to_datetime(b["date"])
        j = a.merge(b, on="date", suffixes=("_o", "_n"))
        num = [c for c in a.columns if c not in ("date", "year") and pd.api.types.is_numeric_dtype(a[c]) and f"{c}_n" in j]
        d = max(float(np.nanmax(np.abs(j[f"{c}_o"] - j[f"{c}_n"]) / np.maximum(np.abs(j[f"{c}_o"]), 1e-12))) for c in num)
        msg = f"rows_C old {len(a)} matched {len(j)} max rel diff {d:.2e}"
    after = W[W.date > pd.Timestamp("2026-08-21")]
    print(f"{sym}: C widths {len(W)} ({W.date.min().date()} -> {W.date.max().date()}), after 2026-08-21 {len(after)}; {msg}",
          flush=True)


if __name__ == "__main__":
    real_iv = L.iv_series
    for s in sys.argv[1:]:
        L.iv_series = real_iv          # build() patches it in place; never let one symbol's IV leak into the next
        try:
            build(s)
        except BaseException as e:  # noqa: BLE001
            print(f"{s}: FAILED {type(e).__name__}: {e}\n{traceback.format_exc()[-1500:]}", flush=True)
