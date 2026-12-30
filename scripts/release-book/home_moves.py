"""release-home-moves: how much a release usually moves the HOME currency's main pair, after 30 minutes and by 21:00 London (register row release-home-moves,
EXPLORATORY, descriptive: no rule, no trade, nothing tested).

    python scripts/release-book/home_moves.py [--m1 DIR]      (DIR: the M1 caches, default VolRangeForecaster/data/m1; read only)

Reads rows.parquet and releases.parquet, the release book's own measurements (forge/RELEASE_BOOK_PREREG.md: 2016-01-05 to 2025-04-07, from the last close BEFORE the
print). Prints after that date are left unread on purpose: release-book-forward still has its one look at them to come.
Writes home_moves.json. Per series: every print, then above / in line with / below forecast; the median and the middle half of the SIZE of the move; how often the home
currency rose, as a count with a 95% Wilson interval; what the same clock time to 21:00 does on ordinary weekdays; which other releases usually share the minute.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import measure as M  # noqa: E402  (also sets below-normal priority)

if "--m1" in sys.argv:
    M.M1_ROOT = Path(sys.argv[sys.argv.index("--m1") + 1])

PAIR = {"USD": "EURUSD", "EUR": "EURUSD", "GBP": "GBPUSD", "JPY": "USDJPY", "AUD": "AUDUSD", "NZD": "NZDUSD", "CAD": "USDCAD", "CHF": "USDCHF"}
MIN_KEEP = 3      # a series with fewer measured prints is left out (the page then says none is held)


def wilson(k: int, n: int) -> list[float]:
    z, p = 1.959964, k / n
    d = 1 + z * z / n
    c, h = (p + z * z / (2 * n)) / d, z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(float(c - h), 2), round(float(c + h), 2)]


def side(x: pd.Series, home: int) -> dict | None:
    v = x[np.isfinite(x)].to_numpy(float)
    if not len(v):
        return None
    a, up, moved = np.abs(v), int((v * home > 0).sum()), int((v != 0).sum())
    q = np.percentile(a, [25, 50, 75])
    return {"n": len(v), "med": round(float(q[1]), 1), "lo": round(float(q[0]), 1), "hi": round(float(q[2]), 1),
            "rose": up, "of": moved, "ci": wilson(up, moved) if moved else None}


def cell(g: pd.DataFrame, home: int) -> dict:
    return {"n": int(len(g)), "m30": side(g["m30"], home), "close": side(g["close"], home)}


def ordinary_close(px: M.Px, t0: pd.DatetimeIndex, excl: np.ndarray) -> np.ndarray:
    """As measure.baseline, from the same clock time to 21:00 London: the median size over the first 20 of the previous 40 days that are weekdays with no
    high or medium release of the pair's currencies within 30 minutes of the start (later releases that day stay in, as they do for the print itself)."""
    naive = t0.tz_convert(M.LON).tz_localize(None)
    vals = np.full((len(t0), 40), np.nan)
    for k in range(1, 41):
        d = naive - pd.Timedelta(days=k)
        a = M.london_wall_to_min(d)
        c = M.london_wall_to_min(d.normalize() + pd.Timedelta(hours=21))
        m = np.abs(px.move_bp(a, c))
        m[~np.asarray(d.dayofweek < 5) | M.near_any(excl, a, 30, 30) | (c <= a + 30)] = np.nan
        vals[:, k - 1] = m
    out = np.full(len(t0), np.nan)
    for e in range(len(t0)):
        v = vals[e][np.isfinite(vals[e])][:20]
        if len(v) >= 10:
            out[e] = np.median(v)
    return out


def main() -> None:
    r = M.load_releases()
    rows = pd.read_parquet(M.OUT / "rows.parquet")
    rows["ccy"] = rows["country"].map(M.ECON_CCY)
    rows = rows[rows["instrument"] == rows["ccy"].map(PAIR)].merge(r[["pid", "has_f", "a", "f"]], on="pid", validate="one_to_one")
    rows = rows[np.isfinite(rows["m30"])].copy()
    chk = np.where(rows["has_f"], np.sign(rows["a"] - rows["f"]), 0)
    assert (chk == rows["sign"]).all(), "rows.parquet and releases.parquet no longer line up"
    hm = r[r["impact"].isin(["high", "medium"])]
    by = {c: np.sort(np.unique(M.minutes(g["t0"]))) for c, g in hm.groupby("ccy")}
    rows["ordc"] = np.nan
    for inst, g in rows.groupby("instrument"):
        excl = np.sort(np.concatenate([by.get(c, np.array([], np.int64)) for c in M.inst_ccys(inst)]))
        # every series at one minute shares its ordinary day: worked out once a minute
        t = pd.DatetimeIndex(np.sort(g["t0"].unique()))
        v = pd.Series(ordinary_close(M.Px(inst), t, excl), index=t)
        rows.loc[g.index, "ordc"] = v.reindex(pd.DatetimeIndex(g["t0"])).to_numpy()
        print(inst, len(g), "ordinary close", int(np.isfinite(v).sum()), "of", len(t), flush=True)
    rank = {"high": 0, "medium": 1, "low": 2}
    mates = {k: list(zip(g["Event"], g["impact"])) for k, g in r.groupby(["country", "t0"])}
    out = []
    for (country, event), g in rows.groupby(["country", "event"]):
        if len(g) < MIN_KEEP:
            continue
        g = g.sort_values("t0")
        inst = g["instrument"].iloc[0]
        ccy = g["ccy"].iloc[0]
        home = 1 if inst.startswith(ccy) else -1
        seen: dict = {}
        for t in g["t0"]:
            for e, i in set(mates.get((country, t), [])):
                if e != event:
                    seen[(e, i)] = seen.get((e, i), 0) + 1
        w = sorted([(rank.get(i, 3), -k, e) for (e, i), k in seen.items() if k >= len(g) / 2 and i in ("high", "medium")])
        med = lambda x: round(float(np.nanmedian(x)), 1) if np.isfinite(x).any() else None  # noqa: E731
        out.append({"country": country, "event": event, "pair": inst, "ccy": ccy, "n": int(len(g)),
                    "first": g["t0"].iloc[0].strftime("%Y-%m-%d"), "last": g["t0"].iloc[-1].strftime("%Y-%m-%d"),
                    "ord30": med(g["base30"].to_numpy(float)), "ordClose": med(g["ordc"].to_numpy(float)),
                    "all": cell(g, home), "above": cell(g[g["sign"] > 0], home), "inline": cell(g[(g["sign"] == 0) & g["has_f"]], home),
                    "below": cell(g[g["sign"] < 0], home), "noForecast": int((~g["has_f"]).sum()), "with": [e for _, _, e in w[:4]]})
    doc = {"id": "release-home-moves", "window": {"from": str(rows["t0"].min())[:10], "to": str(rows["t0"].max())[:10]},
           "units": "bp of log return from the last close before the print; m30 = to 30 minutes after, close = to 21:00 London; med = median size, lo and hi = its middle half; rose = times the home currency rose, of = times it moved at all, ci = 95% Wilson",
           "source": "analysis/output/release-book/rows.parquet (OANDA M1 mid; ForexFactory archive)", "series": out}
    (M.OUT / "home_moves.json").write_text("{" + ",\n".join(f'"{k}": ' + (json.dumps(v) if k != "series" else "[\n" + ",\n".join(json.dumps(s, separators=(",", ":")) for s in v) + "\n]") for k, v in doc.items()) + "}\n", encoding="utf-8", newline="\n")
    print(len(out), "series")


if __name__ == "__main__":
    main()
