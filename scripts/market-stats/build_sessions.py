#!/usr/bin/env python3
"""market-stats, step 1: build the session table (one row per instrument x anchor x day).

Exploratory, not pre-registered (register row `market-stats`). Descriptive "market stats
report" in the style the owner asked for (2026-12-12): IB, overnight, opening-range and
prior-day touch odds, range distributions in % and sigma, timing, plus Asia -> London/NY
range. Every touch flag is computed twice: on the real day, and on the same day's M1 bars
in shuffled order (K shuffles). The shuffle keeps the day's own bar sizes and the fixed
reference levels (overnight, prior day) but destroys ordering, so it is the "would a
random walk with today's volatility do this anyway?" baseline. A stat is only
informative where real minus shuffle is clearly non-zero.

Data rules applied (see .claude/skills/data-rules):
  * M1 from the research cache (OANDA mid). FX/gold root VolRangeForecaster/data/m1,
    indices portfolioBacktest/cache.
  * Lockbox: sessions after 2026-08-21 are dropped (--end).
  * sigma / ADR are as of the PRIOR NY-close daily bar (17:00 New York), never today.
  * Weekends dropped; sessions with fewer than 60% of their expected minutes dropped
    and counted.

Usage:
  python scripts/market-stats/build_sessions.py nq spx500 gold        # writes parquet
  python scripts/market-stats/build_sessions.py --all
  python scripts/market-stats/build_sessions.py nq --root-index X --root-fx Y --shuffles 20
On the laptop: run at below-normal priority (CLAUDE.md).
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO))

OUT = REPO / "analysis/output/market-stats"
SEED = 20261212
LOCKBOX_END = "2026-08-21"

INDEX_KEYS = ("nq", "spx500", "us30", "us2000", "de30", "uk100")
FX_KEYS = (
    "eurusd", "gbpusd", "usdjpy", "usdchf", "usdcad", "audusd", "nzdusd",
    "eurgbp", "eurjpy", "eurchf", "euraud", "eurcad", "eurnzd", "gbpjpy", "gbpchf",
    "gbpaud", "gbpcad", "gbpnzd", "audjpy", "audcad", "audchf", "audnzd", "cadjpy",
    "cadchf", "chfjpy", "nzdjpy", "nzdcad", "nzdchf",
)


@dataclass(frozen=True)
class Anchor:
    """A 'cash session' with its own initial balance, and the overnight window before it."""
    name: str
    tz: str
    start: str          # local HH:MM, session open
    end: str            # local HH:MM, session close
    on_start: str       # local HH:MM of the overnight window start (on the previous day if > start)
    ib_min: int = 60


US_RTH = Anchor("rth", "America/New_York", "09:30", "16:00", "18:00")
ANCHORS = {
    # US index futures-style: overnight = Globex 18:00 NY (prior evening) -> 09:30 NY.
    "nq": [US_RTH], "spx500": [US_RTH], "us30": [US_RTH], "us2000": [US_RTH],
    "de30": [Anchor("xetra", "Europe/Berlin", "09:00", "17:30", "00:00")],
    # UK100 has no Asia bars in the cache: its overnight is whatever exists 00:00-08:00.
    "uk100": [Anchor("lse", "Europe/London", "08:00", "16:30", "00:00")],
}
# Gold and FX: two anchors. London (overnight = Asia, 00:00-08:00 London) and New York
# (overnight = 00:00 London -> 08:30 NY, i.e. Asia + London morning, expressed in NY time).
FX_ANCHORS = [
    Anchor("ldn", "Europe/London", "08:00", "16:30", "00:00"),
    Anchor("ny", "America/New_York", "08:30", "16:00", "19:00"),  # 19:00 NY = 00:00 London (GMT)
]


def anchors_for(key: str) -> list[Anchor]:
    return ANCHORS.get(key, FX_ANCHORS)


def root_for(key: str, root_fx: str, root_idx: str) -> str:
    return root_idx if key in INDEX_KEYS else root_fx


# ── daily sigma / ADR (NY-close bars, as of the prior day) ──────────────────────────────

def ny_close_daily(m1: pd.DataFrame) -> pd.DataFrame:
    ny = m1.tz_convert("America/New_York")
    key = (ny.index + pd.Timedelta(hours=7)).normalize()   # 17:00 NY rolls to next day
    g = ny.groupby(key)
    d = pd.DataFrame({"open": g["open"].first(), "high": g["high"].max(), "low": g["low"].min(),
                      "close": g["close"].last(), "n": g["close"].size()})
    d = d[(d["n"] >= 60) & (pd.DatetimeIndex(d.index).dayofweek < 5)]
    d.index = pd.DatetimeIndex(d.index).tz_localize(None).date
    hl = (d["high"] - d["low"]) / d["open"] * 100
    r = np.log(d["close"]).diff()
    # as of the PRIOR bar: shift(1)
    d["adr20"] = hl.rolling(20, min_periods=20).median().shift(1)
    d["sigma"] = (r.rolling(60, min_periods=60).std() * 100).shift(1)       # daily %, close-to-close
    d["hl_pct"] = hl
    return d


# ── per-session geometry ─────────────────────────────────────────────────────────────────

def first_idx(mask: np.ndarray) -> int:
    i = np.flatnonzero(mask)
    return int(i[0]) if i.size else -1


def session_features(o, h, l, c, ib_n, lv):
    """Touch / order features for one session path. o,h,l,c are arrays of the session's M1
    bars (in time order). lv: dict of fixed reference levels (may hold NaN). Returns a dict of
    flags and first-touch minutes (-1 = never). Used identically on real and shuffled paths."""
    n = len(c)
    f = {}
    ib_n = min(ib_n, n)
    ib_h, ib_l = h[:ib_n].max(), l[:ib_n].min()
    ibr = ib_h - ib_l
    f["ib_h"], f["ib_l"] = ib_h, ib_l
    f["day_h"], f["day_l"], f["close"] = h.max(), l.min(), c[-1]
    post_h, post_l = h[ib_n:], l[ib_n:]
    t_ibh = first_idx(post_h > ib_h)
    t_ibl = first_idx(post_l < ib_l)
    f["ib_break_h"], f["ib_break_l"] = t_ibh >= 0, t_ibl >= 0
    f["ib_break_any"] = f["ib_break_h"] or f["ib_break_l"]
    f["ib_break_both"] = f["ib_break_h"] and f["ib_break_l"]
    f["ib_t_h"] = ib_n + t_ibh if t_ibh >= 0 else -1
    f["ib_t_l"] = ib_n + t_ibl if t_ibl >= 0 else -1
    if f["ib_break_both"]:
        f["ib_first"] = "h" if t_ibh < t_ibl else ("l" if t_ibl < t_ibh else "same")
    elif f["ib_break_h"]:
        f["ib_first"] = "h"
    elif f["ib_break_l"]:
        f["ib_first"] = "l"
    else:
        f["ib_first"] = "none"
    # IB extensions (measured from the broken side, in IB widths)
    for k in (0.5, 1.0, 2.0):
        f[f"ib_ext_up_{k}"] = bool(ibr > 0 and (post_h >= ib_h + k * ibr).any())
        f[f"ib_ext_dn_{k}"] = bool(ibr > 0 and (post_l <= ib_l - k * ibr).any())
    # Opening ranges
    for m in (5, 15, 30):
        mm = min(m, n)
        orh, orl = h[:mm].max(), l[:mm].min()
        f[f"or{m}_both"] = bool((h[mm:] > orh).any() and (l[mm:] < orl).any())
    # Fixed levels: overnight, prior day, prior IB. Touch = price trades AT the level: a bar whose
    # range spans it, or consecutive closes either side of it. Direction-agnostic, so after a gap
    # above the prior-day high, "touched" means price came back down to it (not bar 0 being above it).
    for name in ("on_h", "pdh", "pib_h", "on_l", "pdl", "pib_l", "pdc"):
        x = lv.get(name, np.nan)
        if not np.isfinite(x):
            f[f"t_{name}"], f[f"hit_{name}"] = -1, np.nan
            continue
        side = np.sign(c - x)
        cross = np.concatenate([[False], side[1:] * side[:-1] < 0])
        t = first_idx(((l <= x) & (h >= x)) | cross)
        f[f"t_{name}"], f[f"hit_{name}"] = t, t >= 0
    # overnight: both / order
    if np.isfinite(lv.get("on_h", np.nan)):
        th, tl = f["t_on_h"], f["t_on_l"]
        f["on_any"] = th >= 0 or tl >= 0
        f["on_both"] = th >= 0 and tl >= 0
        f["on_first"] = ("h" if (th >= 0 and (tl < 0 or th < tl)) else
                         "l" if (tl >= 0 and (th < 0 or tl < th)) else
                         "same" if th >= 0 else "none")
    # prior day: both
    if np.isfinite(lv.get("pdh", np.nan)):
        f["pd_both"] = f["t_pdh"] >= 0 and f["t_pdl"] >= 0
    # time of the day's high / low (minute index)
    f["t_dayh"], f["t_dayl"] = int(np.argmax(h)), int(np.argmin(l))
    return f


SHUF_KEYS = ("ib_break_any", "ib_break_both", "ib_break_h", "ib_break_l",
             "ib_ext_up_0.5", "ib_ext_up_1.0", "ib_ext_up_2.0", "ib_ext_dn_0.5", "ib_ext_dn_1.0", "ib_ext_dn_2.0",
             "or5_both", "or15_both", "or30_both",
             "hit_on_h", "hit_on_l", "on_any", "on_both", "hit_pdh", "hit_pdl", "pd_both", "hit_pdc",
             "hit_pib_h", "hit_pib_l")


def shuffled_paths(o, h, l, c, prev_close, rng, k):
    """Yield k paths with the session's bars in random order. Each bar is kept as moves relative
    to the previous bar's close (gap, high, low, close), so bar sizes and intrabar extremes are
    preserved and the path starts from the same open."""
    prev = np.concatenate([[prev_close], c[:-1]])
    g, dh, dl, dc = o - prev, h - o, l - o, c - o
    for _ in range(k):
        p = rng.permutation(len(c))
        cc = prev_close + np.cumsum(g[p] + dc[p])     # close_i = start + sum of (gap + body)
        oo = cc - dc[p]
        yield oo, oo + dh[p], oo + dl[p], cc


def build(key: str, root: str, end: str, shuffles: int, rng) -> tuple[pd.DataFrame, dict]:
    from forge.bars import load_m1
    m1 = load_m1(key, REPO / root if not Path(root).is_absolute() else root)
    m1 = m1[m1.index < pd.Timestamp(end, tz="Europe/London") + pd.Timedelta(days=1)]
    daily = ny_close_daily(m1)
    rows, audit = [], {}
    for a in anchors_for(key):
        loc = m1.tz_convert(a.tz)
        dates = pd.DatetimeIndex(loc.index.normalize().unique())
        dates = dates[dates.dayofweek < 5]
        s_h, s_m = map(int, a.start.split(":")); e_h, e_m = map(int, a.end.split(":"))
        o_h, o_m = map(int, a.on_start.split(":"))
        exp_min = (e_h * 60 + e_m) - (s_h * 60 + s_m)
        idx = loc.index
        O, H, L, C = (loc[k].to_numpy(float) for k in ("open", "high", "low", "close"))
        ts = idx.as_unit("ns").asi8   # parquet may round-trip as us; .value below is ns
        drop_short = 0
        prev = None   # previous session's features (for prior day / prior IB)
        dkeys = np.array(daily.index, dtype="datetime64[D]")
        for d in dates:
            # wall-clock times localised per day, so DST change days keep 09:30 at 09:30
            d0 = d.tz_localize(None)
            wall = lambda hh, mm, back=0: (d0 - pd.Timedelta(days=back) + pd.Timedelta(hours=hh, minutes=mm)).tz_localize(a.tz, nonexistent="shift_forward", ambiguous=False)
            t0, t1 = wall(s_h, s_m), wall(e_h, e_m)
            back = (3 if d.dayofweek == 0 else 1) if (o_h * 60 + o_m) > (s_h * 60 + s_m) else 0
            on0 = wall(o_h, o_m, back)
            i0, i1 = np.searchsorted(ts, t0.value), np.searchsorted(ts, t1.value)
            j0 = np.searchsorted(ts, on0.value)
            if i1 - i0 < 0.6 * exp_min:
                if i1 > i0:
                    drop_short += 1
                continue
            o, h, l, c = O[i0:i1], H[i0:i1], L[i0:i1], C[i0:i1]
            on_h = H[j0:i0].max() if i0 - j0 >= 30 else np.nan
            on_l = L[j0:i0].min() if i0 - j0 >= 30 else np.nan
            prev_close = C[i0 - 1] if i0 > 0 else o[0]
            lv = {"on_h": on_h, "on_l": on_l}
            if prev is not None:
                lv.update(pdh=prev["day_h"], pdl=prev["day_l"], pdc=prev["close"],
                          pib_h=prev["ib_h"], pib_l=prev["ib_l"])
            f = session_features(o, h, l, c, a.ib_min, lv)
            ld = d.date()
            # daily row keyed to the NY-close day ending at/after this date's 17:00 NY; its adr20/sigma
            # columns are already shifted to the prior bar, so they are known before the session.
            di = np.searchsorted(dkeys, np.datetime64(ld, "D"), side="right") - 1
            dprev = daily.iloc[di:di + 1] if di >= 0 else daily.iloc[0:0]
            row = {"inst": key, "anchor": a.name, "date": ld, "n_bars": len(c), "open": o[0],
                   "on_h": on_h, "on_l": on_l, **{k: lv.get(k, np.nan) for k in ("pdh", "pdl", "pdc", "pib_h", "pib_l")},
                   "adr20": dprev["adr20"].iloc[-1] if len(dprev) else np.nan,
                   "sigma": dprev["sigma"].iloc[-1] if len(dprev) else np.nan,
                   **{k: v for k, v in f.items()}}
            # open location (known at the open)
            op = o[0]
            row["open_in_on"] = bool(np.isfinite(on_h) and on_l <= op <= on_h) if np.isfinite(on_h) else np.nan
            if prev is not None:
                row["open_in_pib"] = bool(prev["ib_l"] <= op <= prev["ib_h"])
                row["open_in_pd"] = bool(prev["day_l"] <= op <= prev["day_h"])
                row["gap_up_pdh"] = bool(op > prev["day_h"])
                row["gap_dn_pdl"] = bool(op < prev["day_l"])
                row["gap_pct"] = (op - prev["close"]) / prev["close"] * 100
            # sizes, % of open
            row["rng_pct"] = (f["day_h"] - f["day_l"]) / op * 100
            row["ib_pct"] = (f["ib_h"] - f["ib_l"]) / op * 100
            row["on_pct"] = (on_h - on_l) / op * 100 if np.isfinite(on_h) else np.nan
            row["oc_pct"] = abs(f["close"] - op) / op * 100
            # shuffle baseline: mean of each flag over k shuffled paths of this session
            if shuffles:
                acc = {k: [] for k in SHUF_KEYS}
                for so, sh, sl, sc in shuffled_paths(o, h, l, c, prev_close, rng, shuffles):
                    sf = session_features(so, sh, sl, sc, a.ib_min, lv)
                    for k in SHUF_KEYS:
                        v = sf.get(k, np.nan)
                        if v is not None and np.isfinite(float(v)):
                            acc[k].append(float(v))
                for k in SHUF_KEYS:
                    row[f"rw_{k}"] = float(np.mean(acc[k])) if acc[k] else np.nan
            rows.append(row)
            prev = f
        audit[a.name] = {"sessions": sum(1 for r in rows if r["anchor"] == a.name), "dropped_short": drop_short}
    return pd.DataFrame(rows), audit


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("keys", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--root-fx", default="VolRangeForecaster/data/m1")
    ap.add_argument("--root-index", default="portfolioBacktest/cache")
    ap.add_argument("--end", default=LOCKBOX_END)
    ap.add_argument("--shuffles", type=int, default=20)
    ap.add_argument("--out", default=str(OUT))
    args = ap.parse_args(argv)
    keys = list(INDEX_KEYS) + ["gold"] + list(FX_KEYS) if args.all else args.keys
    if not keys:
        ap.error("name instruments or pass --all")
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(SEED)
    audit_all = {}
    for k in keys:
        root = root_for(k, args.root_fx, args.root_index)
        try:
            df, audit = build(k, root, args.end, args.shuffles, rng)
        except FileNotFoundError as e:
            print(f"[skip] {k}: {e}"); audit_all[k] = {"error": "missing"}; continue
        df.to_parquet(out / f"sessions_{k}.parquet", index=False)
        audit_all[k] = audit
        print(f"{k}: {len(df)} rows {audit}")
    (out / "build_audit.json").write_text(json.dumps({"seed": SEED, "end": args.end, "shuffles": args.shuffles,
                                                      "instruments": audit_all}, indent=2, default=str))


if __name__ == "__main__":
    main()
