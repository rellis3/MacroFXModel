"""Shared helpers for gold-line-tick-check (exploratory)."""
import os, re, types, importlib.util
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/gold-line-tick-check"
CACHE = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "MacroFXModel" / "dukascopy" / "XAUUSD"


def engine(mode="base"):
    """entry_rules with the arming-minute fill rule: base (close back through), pess (always), next (never)."""
    p = ROOT / "scripts/gold-line-system-jordan/entry_rules.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    a = "hit_f = (C[j] <= lv) if same else (Lo[j] <= lv)"; b = "hit_f = (C[j] >= lv) if same else (H[j] >= lv)"
    assert a in s and b in s
    if mode == "pess":
        s = s.replace(a, "hit_f = True if same else (Lo[j] <= lv)").replace(b, "hit_f = True if same else (H[j] >= lv)")
    elif mode == "next":
        s = s.replace(a, "hit_f = False if same else (Lo[j] <= lv)").replace(b, "hit_f = False if same else (H[j] >= lv)")
    m = types.ModuleType("er_" + mode); m.__file__ = str(p); exec(compile(s, str(p), "exec"), m.__dict__)
    return m


def utc_minutes(S):
    """date -> UTC epoch minute of every bar, aligned with the session arrays (same filter as export_backtest)."""
    m = S.LT.L.load_m1("GOLD", "F", "unadj")
    idx = m.index
    lt = idx.tz_convert("Europe/London")
    keep = (lt.hour < 22) & (lt.dayofweek < 5)
    lt = lt[keep]; u = idx[keep].as_unit("s").asi8 // 60
    di = pd.Index(lt.tz_localize(None).normalize())
    starts = np.flatnonzero(np.r_[True, di[1:] != di[:-1]]); ends = np.r_[starts[1:], len(di)]
    return {di[s]: u[s:e] for s, e in zip(starts, ends) if e - s >= 600}
