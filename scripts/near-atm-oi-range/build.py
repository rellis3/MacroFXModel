#!/usr/bin/env python3
"""near-atm-oi-range + expiry-cut-pin: the predictor tables (no outcome is computed here).

  python scripts/near-atm-oi-range/build.py own|hist      -> data/oi_papers/<src>_pred.parquet, <src>_exp.parquet

Sessions and books come from scripts/oi-strike-cross-section/build.py own()/hist() (strikes already in OANDA spot terms by
expiry; hist = the Databento book public before the session, own = the morning capture). Per market-session:
  *_pred   share of open interest within one day-move of price by expiry bucket, ATM implied vol, days to the nearest expiry
  *_exp    for the expiry that ends today (dte 0) and, as placebo, tomorrow (dte 1): the open interest at every listed strike
Price reference: the last M1 close before 08:00 London. day-move U = the shipped forecast (own) or 20-session sigma (hist).
"""
import importlib.util, re, sys
from pathlib import Path
import numpy as np
import pandas as pd
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "oi_papers"
SRC = sys.argv[1]
_a = sys.argv; sys.argv = ["build.py", SRC, str(ROOT)]
_s = importlib.util.spec_from_file_location("xs", ROOT / "scripts/oi-strike-cross-section/build.py")
xs = importlib.util.module_from_spec(_s); _s.loader.exec_module(xs); sys.argv = _a
LDN = "Europe/London"
IDX = {"NQ", "SPX500", "US30", "US2000"}
MON = {c: i + 1 for i, c in enumerate("FGHJKMNQUVXZ")}
QTR = ("NQ", "ES", "YM", "RTO")                    # quarterly index options settle at 09:30 New York; every other index code at 16:00


def fix_dte(fk, d, a):
    """QuikStrike's morning 'DTE' on our own captures is a rounded number of days (found 2026-12-22): an index weekly that expires
    at 16:00 New York today reads 1, tomorrow's reads 2; gold (13:30) lands on either side. FX (10:00) reads right.
    Index: subtract one. Gold weeklies: the date is in the code (OG2Z6 = 2nd Friday of December, G2WZ6 = 2nd Wednesday)."""
    if fk in IDX:
        return np.maximum(a.dte - 1, 0)
    if fk != "GOLD":
        return a.dte
    D = pd.Timestamp(d); out = {}
    for c in a.code.unique():
        m = re.fullmatch(r"(?:OG(\d)|G(\d)([MTWR]))([FGHJKMNQUVXZ])(\d)", c)
        if not m:
            out[c] = None; continue
        n, wd = int(m[1] or m[2]), 4 if m[1] else "MTWR".index(m[3])
        first = pd.Timestamp(2020 + int(m[5]), MON[m[4]], 1)
        out[c] = (first + pd.Timedelta(days=(wd - first.dayofweek) % 7 + 7 * (n - 1)) - D).days
    e = a.code.map(out)
    bad = (e - a.dte).abs() > 1                      # a code that disagrees by more than rounding: keep the stated number, never call it today's
    return e.where(e.notna() & ~bad, np.maximum(a.dte, 2)).astype(int)


def main():
    m1c, P, E, drop = {}, [], [], {"late": 0, "noprice": 0}
    for s in (xs.own() if SRC == "own" else xs.hist()):
        fk, d = s["fk"], s["date"]
        m1 = s.get("m1")
        if m1 is None:
            if fk not in m1c:
                m1c[fk] = pd.read_parquet(ROOT / "data/oi_profile_lines/m1" / f"{fk}.parquet", columns=["open", "high", "low", "close"])
            m1 = m1c[fk]
        ref = pd.Timestamp(d + " 08:00", tz=LDN).tz_convert("UTC")
        late = SRC == "own" and s["t0"] > ref       # too late for the range window; still early enough for an afternoon expiry
        ref = max(ref, s["t0"]) if late else ref
        i = m1.index.searchsorted(ref) - 1
        if i < 0 or (ref - m1.index[i]) > pd.Timedelta("30min"):
            drop["noprice"] += 1; continue
        p = float(m1.close.iloc[i])
        a = s["book"]
        if SRC == "own":
            a["dte"] = fix_dte(fk, d, a)
            a = a[a.dte >= 0]
        U = s["U"] or s["s_ret"] * p
        x = (a.K - p).abs() / U
        tot = a.oi.sum()
        near = x <= 1
        n = a[a.dte >= 3]
        iv = np.nan
        if SRC == "own" and len(n):
            iv = float(n.loc[n.dte.sub(30).abs().idxmin(), "iv"])
        if late:
            drop["late"] += 1
        else:
            P.append(dict(fk=fk, date=d, p=p, U=U, tot=tot, iv=iv, min_dte=int(a.dte.min()),
                      sh07=a.oi[near & (a.dte <= 7)].sum() / tot, sh845=a.oi[near & a.dte.between(8, 45)].sum() / tot,
                      oi07=a.oi[near & (a.dte <= 7)].sum(), all07=a.oi[a.dte <= 7].sum()))
        for q in (0, 1):
            e = a[a.dte == q]
            if SRC == "own" and fk in IDX and len(e):
                e = e[~e.code.str.startswith(QTR)]
            if len(e):
                g = e.groupby("k").agg(K=("K", "mean"), oi=("oi", "sum")).reset_index()
                g = g[(g.K - p).abs() <= 6 * U]
                E.append(g.assign(fk=fk, date=d, dte=q, U=U))
    OUT.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(P).to_parquet(OUT / f"{SRC}_pred.parquet", index=False)
    pd.concat(E).to_parquet(OUT / f"{SRC}_exp.parquet", index=False)
    P = pd.DataFrame(P); E = pd.concat(E)
    print(SRC, "sessions", len(P), "dates", P.date.nunique(), P.date.min(), P.date.max(), drop)
    print(P.groupby("fk").agg(n=("sh07", "size"), has07=("sh07", lambda z: (z > 0).sum()), med=("sh07", "median"), iv=("iv", "median")).round(3))
    print("expiry market-days", E[["fk", "date", "dte"]].drop_duplicates().groupby(["dte", "fk"]).size().to_dict())


main()
