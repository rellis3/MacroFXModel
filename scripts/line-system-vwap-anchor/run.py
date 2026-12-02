"""line-system-vwap-anchor (forge/LINE_SYSTEM_VWAP_ANCHOR_PREREG.md): the line-system-dynamic-vwap targets with VWAP
reset at the CME Globex open (18:00 New York, normally 23:00 London) instead of 00:00 London. Everything else frozen.

    python scripts/line-system-vwap-anchor/run.py SYM [london|globex]      (globex = the test; london = positive control)
"""
import sys, importlib.util
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
sp = importlib.util.spec_from_file_location("dynv", ROOT / "scripts/line-system-dynamic-vwap/run.py")
D = importlib.util.module_from_spec(sp); sp.loader.exec_module(D)
M = D.M
LT, L = M.S.LT, M.L
ANCHOR = sys.argv[2] if len(sys.argv) > 2 else "globex"


def sessions(sym, track="F"):
    """LT.sessions with the VWAP reset chosen by ANCHOR. 'london' must reproduce LT.sessions exactly."""
    m = L.load_m1(sym, track, "unadj")
    raw = pd.read_parquet(L.m1_paths(sym, "F", "unadj"), columns=["timestamp", "volume", "close"])
    raw.index = pd.to_datetime(raw.pop("timestamp"), utc=True) - pd.Timedelta(minutes=1)
    raw = raw[~raw.index.duplicated()]
    m["volume"] = raw["volume"].reindex(m.index).fillna(0).astype(float)
    tick_raw = LT.tick_of(raw["close"].to_numpy(float)[-200000:])
    # VWAP over ALL minutes (incl. 22:00-24:00 London) grouped by the reset day
    hl3_all = ((m["high"] + m["low"] + m["close"]) / 3).to_numpy()
    v_all = m["volume"].to_numpy()
    if ANCHOR == "globex":
        ny = m.index.tz_convert("America/New_York").tz_localize(None)
        grp = (ny + pd.Timedelta(hours=6)).normalize()          # 18:00 NY starts the next CME trade date
    else:
        grp = m.index.tz_convert("Europe/London").tz_localize(None).normalize()
    g = pd.Series(grp)
    cv = pd.Series(v_all).groupby(g.values).cumsum().to_numpy()
    cpv = pd.Series(hl3_all * v_all).groupby(g.values).cumsum().to_numpy()
    run_all = np.where(cv > 0, cpv / np.maximum(cv, 1e-12), np.nan)
    first = np.r_[True, g.values[1:] != g.values[:-1]]
    vb_all = np.r_[np.nan, run_all[:-1]]; vb_all[first] = np.nan   # completed minutes of the same reset day only
    lt = m.index.tz_convert("Europe/London")
    keep = (lt.hour < 22) & (lt.dayofweek < 5)
    m, lt = m[keep], lt[keep]
    run_k, vb_k = run_all[keep], vb_all[keep]
    di = pd.Index(lt.tz_localize(None).normalize())
    O, H, Lo, C, V = (m[c].to_numpy(float) for c in ("open", "high", "low", "close", "volume"))
    starts = np.flatnonzero(np.r_[True, di[1:] != di[:-1]])
    ends = np.r_[starts[1:], len(di)]
    hist, out = [], {}
    for s, e in zip(starts, ends):
        h, l, c, o = H[s:e], Lo[s:e], C[s:e], O[s:e]
        sv = float(np.median(hist[-LT.NHIST:])) if len(hist) >= LT.NHIST else np.nan
        hl3 = (h + l + c) / 3
        if ANCHOR == "london":       # exactly LT.sessions (first minute nan, running VWAP from 00:00)
            v = V[s:e]; cvs = np.cumsum(v)
            run_ = np.where(cvs > 0, np.cumsum(hl3 * v) / np.maximum(cvs, 1e-12), np.nan)
            vb = np.r_[np.nan, run_[:-1]]
        else:
            run_ = run_k[s:e]; vb = vb_k[s:e]
        ok = np.isfinite(run_)
        if ok.sum() > 1:
            hist.append(float(np.sqrt(np.mean((hl3[ok] - run_[ok]) ** 2))))
        if e - s < 600:
            continue
        out[di[s]] = (np.ascontiguousarray(o), np.ascontiguousarray(h), np.ascontiguousarray(l),
                      np.ascontiguousarray(c), np.ascontiguousarray(vb), sv, tick_raw)
    return out, tick_raw


M.S.LT.sessions = sessions
M.ARMS = {"base": (False, 1), "vwap_fix": (False, 2), "vwap_dyn": (False, 6)}
M.OUT = ROOT / "analysis/output/line-system-vwap-anchor" / ANCHOR
M.OUT.mkdir(parents=True, exist_ok=True)

if __name__ == "__main__":
    M.main(sys.argv[1] if len(sys.argv) > 1 else "GOLD")
