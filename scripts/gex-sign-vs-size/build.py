#!/usr/bin/env python3
"""gex-sign-vs-size: call and put gamma sums per CME date for ES and NQ, the same surface script 01 built (DTE <= 45, OI forward
filled up to 5 dates, gamma at the NY-close spot with rv20). Only the split into calls and puts is new: script 27's frame kept the
net. The check printed is that calls - puts reproduces the banked net_gex_sum. No range is read here.
  -> data/oi_papers/gex_parts_<ES|NQ>.parquet"""
import importlib.util, sys
from pathlib import Path
import numpy as np
import pandas as pd
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass
ROOT = Path(__file__).resolve().parents[2]
_s = importlib.util.spec_from_file_location("m", ROOT / "oi_research_book/scripts/27_gex_range_es.py")
m = importlib.util.module_from_spec(_s); _s.loader.exec_module(m)
MULT = {"ES": 50, "NQ": 20}
CSV = {"ES": "OI Data/SPX500_USD.csv", "NQ": "OI Data/NAS100_USD.csv"}

for name in ("ES", "NQ"):
    r = pd.read_csv(ROOT / CSV[name], usecols=["date", "expiry", "strike", "right", "settlement", "open_interest"])
    r["date"] = pd.to_datetime(r["date"])
    r["expiry"] = pd.to_datetime(r["expiry"], utc=True).dt.tz_localize(None)
    r = r.sort_values(["expiry", "strike", "right", "date"])
    r["oi"] = r.groupby(["expiry", "strike", "right"], sort=False)["open_interest"].ffill(limit=5)
    r["dte"] = (r.expiry - r.date).dt.days
    r = r[(r.dte <= 45) & r.oi.notna()]
    if "--basis" in sys.argv:            # audit fault F3 (DATA_SPEC 12): move each expiry's strikes by its own futures-minus-CFD gap, from put-call parity at the settle minute
        p = r[r.settlement > 0].pivot_table(index=["date", "expiry", "strike"], columns="right", values="settlement", aggfunc="first").dropna().reset_index()
        p["F"], p["a"] = p.strike + p.C - p.P, (p.C - p.P).abs()
        F = p.sort_values(["date", "expiry", "a"]).groupby(["date", "expiry"]).head(4).groupby(["date", "expiry"]).F.median().rename("F").reset_index()
        c = pd.read_parquet(ROOT / "VolRangeForecaster/data/m1" / {"ES": "spx500_m1.parquet", "NQ": "nas100_usd_m1.parquet"}[name], columns=["close"]).close
        c = c[c.index >= "2020-09-01"]; ct = c.index.tz_convert("America/Chicago"); k = (ct.hour == 14) & (ct.minute == 59)
        F["b"] = F.F - F.date.map(pd.Series(c.to_numpy()[k], index=ct[k].tz_localize(None).normalize()))
        r = r.merge(F[["date", "expiry", "b"]], on=["date", "expiry"], how="left"); r["strike"] = r.strike - r.b.fillna(0)
    s = m.sessions(m.INSTR[name]["px"])
    px = pd.DataFrame({"spot": s["close"], "sig": s["sig"]})
    r = r.join(px, on="date", how="inner")
    sg = (r.sig * np.sqrt(252)).fillna(px.sig.median() * np.sqrt(252)).clip(lower=1e-4)
    t = np.maximum(r.dte / 365.0, 1 / 365)
    d1 = (np.log(r.spot / r.strike) + .5 * sg ** 2 * t) / (sg * np.sqrt(t))
    g = np.exp(-d1 ** 2 / 2) / np.sqrt(2 * np.pi) / (r.spot * sg * np.sqrt(t)) * r.oi * MULT[name] * r.spot
    near = (r.strike - r.spot).abs() <= r.spot * r.sig
    f = pd.DataFrame({"date": r.date, "dte": r.dte, "call": np.where(r.right == "C", g, 0.), "put": np.where(r.right == "P", g, 0.),
                      "near": np.where(near, g, 0.), "oi": r.oi})
    o = f.groupby("date").agg(call=("call", "sum"), put=("put", "sum"), near=("near", "sum"), oi=("oi", "sum"), min_dte=("dte", "min")).reset_index()
    dm = pd.read_parquet(m.WORK / "nyc" / f"daily_master_near_{m.INSTR[name]['pair']}.parquet")[["date", "net_gex_sum"]]
    dm["date"] = pd.to_datetime(dm["date"])
    j = o.merge(dm, on="date")
    net = j.call - j.put
    print(name, "dates", len(o), "matched", len(j), "of", len(dm), "corr", round(float(np.corrcoef(net, j.net_gex_sum)[0, 1]), 5),
          "same sign", round(float((np.sign(net) == np.sign(j.net_gex_sum)).mean()), 4), "ratio", round(float((net / j.net_gex_sum).median()), 4))
    o.to_parquet(ROOT / "data/oi_papers" / f"gex_parts_{name}{'_basis' if '--basis' in sys.argv else ''}.parquet", index=False)
