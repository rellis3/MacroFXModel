"""release-book step 3: cells, Fisher + BH, halves, placebo, positive control -> release_book.json + results.json.

    python scripts/release-book/book.py

Rules exactly as forge/RELEASE_BOOK_PREREG.md §3-§4 (frozen 2026-12-14 before any outcome was computed).
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import fisher_exact

HERE = Path(__file__).resolve().parents[2]
OUT = HERE / "analysis" / "output" / "release-book"
SEED = 20261214
FDR = 0.10
SPLIT = pd.Timestamp("2021-01-01", tz="UTC")
MIN_SIDE = 8
MIN_HALF_SIDE = 3
MIN_CELL = 4
POWER_SIDE = 40


def bh(p: np.ndarray) -> np.ndarray:
    """Benjamini-Hochberg adjusted q-values."""
    p = np.asarray(p, float)
    n = len(p)
    if n == 0:
        return p
    o = np.argsort(p)
    q = p[o] * n / np.arange(1, n + 1)
    q = np.minimum.accumulate(q[::-1])[::-1]
    out = np.empty(n)
    out[o] = np.minimum(q, 1.0)
    return out


def r1(x, d=1):
    return None if x is None or not np.isfinite(x) else round(float(x), d)


def side_counts(m: np.ndarray):
    m = m[np.isfinite(m) & (m != 0)]
    return len(m), int((m > 0).sum()), int((m < 0).sum())


def effect(bm: np.ndarray, mm: np.ndarray):
    nb, ub, _ = side_counts(bm)
    nm, um, _ = side_counts(mm)
    if nb == 0 or nm == 0:
        return np.nan, nb, nm
    return ub / nb - um / nm, nb, nm


def direction_cells(df: pd.DataFrame, time_col: str) -> pd.DataFrame:
    """df: rows with country, event, instrument, sign, m30, time_col. Returns one row per tested cell."""
    out = []
    d = df[np.isfinite(df["m30"]) & (df["m30"] != 0) & (df["sign"] != 0)]
    for (c, e, i), g in d.groupby(["country", "event", "instrument"], sort=False):
        b = g.loc[g["sign"] > 0, "m30"].to_numpy()
        m = g.loc[g["sign"] < 0, "m30"].to_numpy()
        if len(b) < MIN_SIDE or len(m) < MIN_SIDE:
            continue
        ub, um = int((b > 0).sum()), int((m > 0).sum())
        p = fisher_exact([[ub, len(b) - ub], [um, len(m) - um]])[1]
        eff = ub / len(b) - um / len(m)
        h = g[time_col] < SPLIT
        e1, nb1, nm1 = effect(g.loc[h & (g["sign"] > 0), "m30"].to_numpy(), g.loc[h & (g["sign"] < 0), "m30"].to_numpy())
        e2, nb2, nm2 = effect(g.loc[~h & (g["sign"] > 0), "m30"].to_numpy(), g.loc[~h & (g["sign"] < 0), "m30"].to_numpy())
        ok1 = nb1 >= MIN_HALF_SIDE and nm1 >= MIN_HALF_SIDE
        ok2 = nb2 >= MIN_HALF_SIDE and nm2 >= MIN_HALF_SIDE
        s = np.sign(eff)
        halves_ok = bool(ok1 and ok2 and s != 0 and np.sign(e1) == s and np.sign(e2) == s)
        out.append({"country": c, "event": e, "instrument": i, "nb": len(b), "nm": len(m), "ub": ub, "um": um,
                    "eff": eff, "p": p, "h1": e1 if ok1 else np.nan, "h2": e2 if ok2 else np.nan,
                    "halves_ok": halves_ok})
    t = pd.DataFrame(out)
    if len(t):
        t["q"] = bh(t["p"].to_numpy())
        t["stated"] = (t["q"] <= FDR) & t["halves_ok"]
    return t


def sgn(x):
    return None if x is None or not np.isfinite(x) else int(np.sign(x))


def main() -> None:
    rows = pd.read_parquet(OUT / "rows.parquet")
    rows["t0"] = pd.to_datetime(rows["t0"], utc=True)
    prows = pd.read_parquet(OUT / "placebo_rows.parquet")
    prows["tp_ts"] = pd.to_datetime(prows["tp"].clip(lower=0) * 60_000_000_000, utc=True)
    rel = pd.read_parquet(OUT / "releases.parquet")
    rel["t0"] = pd.to_datetime(rel["t0"], utc=True)
    rel = rel[(rel["t0"] >= pd.Timestamp("2016-01-05", tz="UTC")) & (rel["t0"] < pd.Timestamp("2025-04-08", tz="UTC"))]

    # series: modal impact
    imp = rel.groupby(["econ", "Event"])["impact"].agg(lambda s: s.value_counts().index[0])
    series = []
    for (c, e), g in rel.groupby(["econ", "Event"]):
        series.append({"country": c, "event": e, "impact": imp[(c, e)], "prints": int(len(g)),
                       "withForecast": int(g["f"].notna().sum()),
                       "first": str(g["t0"].min().date()), "last": str(g["t0"].max().date())})
    imp_map = {(s["country"], s["event"]): s["impact"] for s in series}

    # real direction cells
    dc = direction_cells(rows, "t0")
    dkey = {(r.country, r.event, r.instrument): r for r in dc.itertuples()} if len(dc) else {}

    cells = []
    meas = rows[np.isfinite(rows["m30"])]
    for (c, e, i), g in meas.groupby(["country", "event", "instrument"], sort=False):
        if len(g) < MIN_CELL:
            continue
        a30 = np.median(np.abs(g["m30"]))
        bs = g["base30"].to_numpy()
        u30 = np.median(bs[np.isfinite(bs)]) if np.isfinite(bs).sum() >= MIN_CELL else np.nan
        b = g[g["sign"] > 0]
        m = g[g["sign"] < 0]
        nb, ubb, dbb = side_counts(b["m30"].to_numpy())
        nm, umm, dmm = side_counts(m["m30"].to_numpy())
        t = dkey.get((c, e, i))
        cells.append({
            "country": c, "event": e, "impact": imp_map[(c, e)], "instrument": i, "n": int(len(g)),
            "size": {"abs30": r1(a30), "usual30": r1(u30), "x30": r1(a30 / u30, 2) if np.isfinite(u30) and u30 > 0 else None},
            "beat": {"n": int(len(b)), "up": ubb, "down": dbb, "m30": r1(np.median(b["m30"])) if len(b) else None},
            "miss": {"n": int(len(m)), "up": umm, "down": dmm, "m30": r1(np.median(m["m30"])) if len(m) else None},
            "close": {"beatMed": r1(np.nanmedian(b["close"])) if np.isfinite(b["close"]).any() else None,
                      "missMed": r1(np.nanmedian(m["close"])) if np.isfinite(m["close"]).any() else None,
                      "beat4h": r1(np.nanmedian(b["h4"])) if np.isfinite(b["h4"]).any() else None,
                      "miss4h": r1(np.nanmedian(m["h4"])) if np.isfinite(m["h4"]).any() else None},
            "tested": t is not None,
            "direction": "stated" if (t is not None and bool(t.stated)) else "none",
            "effect": r1(t.eff, 3) if t is not None else None,
            "halves": {"h1Sign": sgn(t.h1) if t is not None else None, "h2Sign": sgn(t.h2) if t is not None else None},
            "p": float(f"{t.p:.3g}") if t is not None else None,
            "q": float(f"{t.q:.3g}") if t is not None else None,
        })

    # placebo
    plac = []
    for k, g in prows.groupby("rep"):
        pc = direction_cells(g[g["tp"] > 0], "tp_ts")
        plac.append({"rep": int(k), "tested": int(len(pc)), "passed": int(pc["stated"].sum()) if len(pc) else 0,
                     "fisherP05": int((pc["p"] < 0.05).sum()) if len(pc) else 0,
                     "bhOnly": int((pc["q"] <= FDR).sum()) if len(pc) else 0})
    plac_mean = float(np.mean([p["passed"] for p in plac]))

    # positive control (planted 0.75 / 0.25 split on placebo rep 0)
    rng = np.random.default_rng(SEED)
    g0 = prows[(prows["rep"] == 0) & (prows["tp"] > 0) & np.isfinite(prows["m30"]) & (prows["m30"] != 0)].copy()
    g0 = g0[g0["sign"] != 0]
    agree = rng.random(len(g0)) < 0.75
    up = np.sign(g0["m30"].to_numpy())
    g0["sign"] = np.where(agree, up, -up)
    pcc = direction_cells(g0, "tp_ts")
    big = pcc[(pcc["nb"] >= POWER_SIDE) & (pcc["nm"] >= POWER_SIDE)] if len(pcc) else pcc
    pos = {"tested": int(len(pcc)), "stated": int(pcc["stated"].sum()) if len(pcc) else 0,
           "bigCells": int(len(big)), "bigStated": int(big["stated"].sum()) if len(big) else 0}
    pos["bigShare"] = round(pos["bigStated"] / pos["bigCells"], 3) if pos["bigCells"] else None
    pos["pass"] = bool(pos["bigShare"] is not None and pos["bigShare"] >= 0.90)

    # book-level gate
    n_tested = int(len(dc))
    n_stated = int(dc["stated"].sum()) if n_tested else 0
    n_powered = int(((dc["nb"] >= POWER_SIDE) & (dc["nm"] >= POWER_SIDE)).sum()) if n_tested else 0
    if n_stated >= 10 and (plac_mean == 0 or n_stated >= 5 * plac_mean):
        verdict = "VALIDATED"
    elif n_stated <= max(2, 2 * plac_mean):
        verdict = "NULL" if n_powered >= 50 else "UNDERPOWERED"
    else:
        verdict = "CONTEXT"
    if not pos["pass"]:
        verdict_note = "positive control FAILED: code fault, verdict not valid"
    else:
        verdict_note = "positive control passed"

    built = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    book = {"built": built, "window": {"from": "2016-01-05", "to": "2025-04-07"}, "fdr": FDR,
            "source": "ForexFactory archive (timing repaired as surprise-size-pooled), OANDA M1 mid; forge/RELEASE_BOOK_PREREG.md",
            "units": "bp of log return; m30 = last close before the release minute to t+30; close = to 21:00 London",
            "note": "The 30-minute move starts before the print: it describes how the print was priced, it is not an entry. "
                    "direction 'stated' = n>=8 each side, Fisher BH q<=0.10 across all tested cells, same sign 2016-20 and 2021-25.",
            "cells": cells,
            "placebo": {"cells": plac[0]["tested"], "passed": plac[0]["passed"], "replicates": plac, "meanPassed": plac_mean},
            "series": series}
    (OUT / "release_book.json").write_text(json.dumps(book, separators=(",", ":")))

    # n bands among tested
    bands = {}
    if n_tested:
        mn = np.minimum(dc["nb"], dc["nm"])
        for lo, hi, lab in ((8, 20, "8-19"), (20, 40, "20-39"), (40, 100, "40-99"), (100, 10 ** 9, "100+")):
            sel = (mn >= lo) & (mn < hi)
            bands[lab] = {"tested": int(sel.sum()), "stated": int(dc.loc[sel, "stated"].sum()),
                          "bhOnly": int((dc.loc[sel, "q"] <= FDR).sum())}
    by_imp = {}
    if n_tested:
        dc["impact"] = [imp_map[(c, e)] for c, e in zip(dc["country"], dc["event"])]
        for k, g in dc.groupby("impact"):
            by_imp[k] = {"tested": int(len(g)), "stated": int(g["stated"].sum()), "bhOnly": int((g["q"] <= FDR).sum())}
    res = {"id": "release-book", "verdict": verdict.lower(), "ranAt": built, "seed": SEED, "B": None,
           "prereg": "forge/RELEASE_BOOK_PREREG.md", "branch": "main",
           "gate": {"stated": n_stated, "tested": n_tested, "poweredCells40": n_powered, "placeboMeanPassed": plac_mean,
                    "rule": "VALIDATED iff stated>=10 and stated>=5x placebo mean; NULL iff stated<=max(2,2x placebo) and >=50 cells with 40+ a side"},
           "positiveControl": pos, "verdictNote": verdict_note, "placebo": plac,
           "bhOnly": int((dc["q"] <= FDR).sum()) if n_tested else 0,
           "halvesFailAmongBH": int(((dc["q"] <= FDR) & ~dc["halves_ok"]).sum()) if n_tested else 0,
           "nBands": bands, "byImpact": by_imp,
           "counts": {"series": len(series), "seriesWithCells": len({(c["country"], c["event"]) for c in cells}),
                      "instruments": len({c["instrument"] for c in cells}), "cells": len(cells)},
           "cells": [{"name": f"{r.country}|{r.event}|{r.instrument}", "n": int(r.nb + r.nm), "est": round(float(r.eff), 3),
                      "p": float(f"{r.p:.3g}"), "q": float(f"{r.q:.3g}"),
                      "verdict": "validated" if r.stated else "none"} for r in dc.itertuples()] if n_tested else []}
    (OUT / "results.json").write_text(json.dumps(res, indent=1))
    dc.to_csv(OUT / "direction_cells.csv", index=False)
    print(json.dumps({k: v for k, v in res.items() if k != "cells"}, indent=1))
    print("book bytes", (OUT / "release_book.json").stat().st_size)


if __name__ == "__main__":
    main()
