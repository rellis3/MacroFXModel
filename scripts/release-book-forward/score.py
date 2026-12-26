"""Scorer for forge/RELEASE_BOOK_FORWARD_PREREG.md (rule frozen 2026-12-14; reading rules in its amendment A1, written before any price was read).

  python scripts/release-book-forward/score.py --freeze   save the new prints of the book's stated series (read-only GET of the surprise store; no price)
  python scripts/release-book-forward/score.py            coverage and power from those prints only: no price is read, no outcome printed
  python scripts/release-book-forward/score.py --score    THE ONE LOOK. Needs the M1 caches (laptop). Refuses if a result exists or a cache is missing or stale

The 30-minute move is scripts/release-book/measure.py's own code (last close before the release minute to +30), imported, not copied.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from scipy.stats import binomtest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "release-book"))
import measure as M  # noqa: E402  (also sets below-normal priority)

BOOK = ROOT / "analysis" / "output" / "release-book"
OUT = ROOT / "analysis" / "output" / "release-book-forward"
URL = "https://macrofxmodel-production.up.railway.app/api/econ-surprise?history=1&since=2025-04-08"
SEED = 20261214
START = pd.Timestamp("2025-04-08", tz="UTC")
MIN_SIDE = 3
FLIPS, SIMS = 10000, 4000
PASS_SHARE, PASS_P, PASS_DIFF = 0.70, 0.01, 0.15
KILL_SHARE, KILL_DIFF = 0.55, 0.05
MAX_STALE_DAYS = 7
TZ = {"US": "America/New_York", "EU": "Europe/Berlin", "GB": "Europe/London", "JP": "Asia/Tokyo", "AU": "Australia/Sydney",
      "NZ": "Pacific/Auckland", "CA": "America/Toronto", "CH": "Europe/Zurich"}


def stated_cells() -> pd.DataFrame:
    b = json.loads((BOOK / "release_book.json").read_text(encoding="utf-8"))
    c = [x for x in b["cells"] if x["direction"] == "stated"]
    return pd.DataFrame([{"key": f"{x['country']}|{x['event'].strip().lower()}", "event": x["event"], "impact": x["impact"],
                          "instrument": x["instrument"], "s": int(np.sign(x["effect"])), "book_effect": x["effect"],
                          "pb": x["beat"]["up"] / x["beat"]["n"], "pm": x["miss"]["up"] / x["miss"]["n"]} for x in c])


def book_clocks() -> dict:
    """each series' usual local clock (minutes) in the frozen release table since 2021, where one clock holds >= 60% of prints"""
    r = pd.read_parquet(BOOK / "releases.parquet", columns=["econ", "Event", "t0"])
    r = r[r["t0"] >= "2021-01-01"]
    out = {}
    for (c, e), g in r.groupby(["econ", "Event"]):
        loc = g["t0"].dt.tz_convert(TZ[c])
        v = (loc.dt.hour * 60 + loc.dt.minute).value_counts()
        if v.iloc[0] / v.sum() >= 0.6:
            out[f"{c}|{e.strip().lower()}"] = int(v.index[0])
    return out


def clean(prints: pd.DataFrame, clocks: dict) -> tuple[pd.DataFrame, dict]:
    """A1 clock and duplicate rules. prints: key, t0 (UTC), sign (+1 beat, -1 miss)."""
    p = prints.sort_values(["key", "t0"]).reset_index(drop=True)
    off = []
    for k, t in zip(p["key"], p["t0"]):
        loc = t.tz_convert(TZ[k[:2]])
        off.append(loc.hour * 60 + loc.minute - clocks[k] if k in clocks else 0)
    p["off"] = off
    hour = p["off"].abs() == 60
    p.loc[hour, "t0"] = p.loc[hour, "t0"] - pd.to_timedelta(p.loc[hour, "off"], unit="m")
    wild = p["off"].abs() > 120
    log = {"prints": int(len(p)), "on_book_clock": int((p["off"] == 0).sum()), "one_hour_fault_moved": int(hour.sum()),
           "more_than_2h_off_dropped": int(wild.sum()), "other_offset_kept": int(((p["off"] != 0) & ~hour & ~wild).sum())}
    p = p[~wild]
    keep, dup, clash = [], 0, 0
    for _, g in p.groupby("key", sort=False):
        block = (g["t0"].diff() > pd.Timedelta(days=5)).cumsum()
        for _, h in g.groupby(block):
            if len(h) > 1:
                dup += len(h) - 1
                if h["sign"].nunique() > 1:      # two copies that disagree: neither is trusted
                    clash += 1
                    continue
                h = h.assign(a=h["off"].abs()).sort_values(["a", "t0"], ascending=[True, False])
            keep.append(h.index[0])
    log["duplicate_copies_dropped"], log["disagreeing_groups_dropped"] = dup, clash
    return p.loc[sorted(keep), ["key", "t0", "sign"]].reset_index(drop=True), log


def freeze() -> None:
    raw = json.loads(urllib.request.urlopen(URL, timeout=120).read())
    keys = set(stated_cells()["key"])
    rows = [{"key": k, "ms": int(x["ms"]), "actual": x["actual"], "estimate": x["estimate"], "beat": x["beat"]}
            for k, v in raw["series"].items() if k in keys for x in v if x["ms"] >= START.value // 1_000_000]
    d = pd.DataFrame(rows).sort_values(["key", "ms"])
    d.insert(1, "utc", pd.to_datetime(d["ms"], unit="ms", utc=True).dt.strftime("%Y-%m-%d %H:%M"))
    OUT.mkdir(parents=True, exist_ok=True)
    d.to_csv(OUT / "releases.csv", index=False, lineterminator="\n")
    print(f"froze {len(d)} prints of {d['key'].nunique()} of {len(keys)} stated series, {d['utc'].min()} to {d['utc'].max()}")


def load_prints() -> tuple[pd.DataFrame, dict]:
    d = pd.read_csv(OUT / "releases.csv")
    d["t0"] = pd.to_datetime(d["ms"], unit="ms", utc=True).dt.floor("min")
    d["sign"] = d["beat"].map({"above": 1, "below": -1}).fillna(0).astype(int)
    log = {"stored": int(len(d)), "in_line_or_no_consensus": int((d["sign"] == 0).sum()), "last_print": str(d["t0"].max())}
    p, l2 = clean(d[d["sign"] != 0], book_clocks())
    return p, {**log, **l2}


class Design:
    """rows (print x stated cell) -> eligible cells and the two pooled statistics, for one or many vectors of moves"""

    def __init__(self, rows: pd.DataFrame):
        n = rows.groupby(["cell", "sign"]).size().unstack(fill_value=0).reindex(columns=[1, -1], fill_value=0)
        self.cells = n.index[(n[1] >= MIN_SIDE) & (n[-1] >= MIN_SIDE)]
        r = rows[rows["cell"].isin(self.cells)].reset_index(drop=True)
        self.r = r
        lab = r["sign"].to_numpy()
        ci = pd.Categorical(r["cell"], categories=self.cells).codes
        self.mi, um = pd.factorize(r["t0"])
        self.n_cells, self.n_min = len(self.cells), len(um)
        side = n.loc[self.cells]
        ns = np.where(lab > 0, side[1].to_numpy()[ci], side[-1].to_numpy()[ci]) if len(r) else np.array([])
        # y = +1 when the move went up in a cell whose book effect is positive (down in a negative one), else -1. up-share difference = sum(w y)
        self.w_cell = lab / ns / 2
        self.w_pool = np.where(lab > 0, 1 / max((lab > 0).sum(), 1), -1 / max((lab < 0).sum(), 1)) / 2
        self.ci = ci
        self.C = csr_matrix((self.w_cell, (ci, np.arange(len(r)))), shape=(self.n_cells, len(r)))

    def stats(self, y: np.ndarray):
        d = self.C @ y
        return (d > 1e-12).mean(axis=0), self.w_pool @ y

    def flips(self, y: np.ndarray, rng, k: int):
        """null: every release minute's moves turned over together at random (keeps the dependence between markets and between series)"""
        f = rng.choice([-1.0, 1.0], size=(self.n_min, k))
        A = csr_matrix((self.w_cell * y, (self.ci, self.mi)), shape=(self.n_cells, self.n_min))
        b = np.bincount(self.mi, self.w_pool * y, self.n_min)
        return ((A @ f) > 1e-12).mean(axis=0), b @ f

    def binom_ok(self, share):
        k = np.rint(np.atleast_1d(share) * self.n_cells).astype(int)
        ok = np.array([binomtest(int(j), self.n_cells).pvalue < PASS_P and j > self.n_cells / 2 for j in range(self.n_cells + 1)])
        return ok[k]


def power(ds: Design, cells: pd.DataFrame, rng) -> dict:
    """pass rate if the book's own up-shares hold at full, half and zero size; every market moves together inside a release minute (worst case)"""
    r = ds.r.join(cells[["pb", "pm"]], on="cell")
    lab = r["sign"].to_numpy()
    up = np.where(lab > 0, r["pb"], r["pm"])
    orient = np.where(r["s"] > 0, up, 1 - up)                       # chance of an oriented "up"
    mid = np.where(r["s"] > 0, (r["pb"] + r["pm"]) / 2, 1 - (r["pb"] + r["pm"]) / 2)
    out = {}
    crit = np.quantile(ds.flips(np.ones(len(r)), rng, FLIPS)[0], 0.99)
    for name, f in (("full", 1.0), ("half", 0.5), ("none", 0.0)):
        q = mid + f * (orient - mid)
        u = rng.random((ds.n_min, SIMS))[ds.mi]
        y = np.where(u < q[:, None], 1.0, -1.0)
        if f == 0:                                                   # no link to the label: one shared coin a minute
            y = np.where(u < 0.5, 1.0, -1.0)
        sh, df = ds.stats(y)
        reg = (sh >= PASS_SHARE) & (df > PASS_DIFF) & ds.binom_ok(sh)
        out[name] = {"pass_as_registered": round(float(reg.mean()), 4), "pass_with_A1": round(float((reg & (sh > crit)).mean()), 4),
                     "sign_test_alone_p01": round(float(ds.binom_ok(sh).mean()), 4),
                     "kill": round(float(((sh <= KILL_SHARE) | (df <= KILL_DIFF)).mean()), 4)}
    out["share_needed_at_1pct"] = round(float(crit), 3)
    return out


def verdict(share: float, diff: float, p_sign: float, p_flip: float, power_full: float) -> str:
    if share >= PASS_SHARE and p_sign < PASS_P and diff > PASS_DIFF:
        return "VALIDATED" if p_flip < PASS_P else "CONTEXT"
    if share <= KILL_SHARE or diff <= KILL_DIFF:
        return "NULL" if power_full >= 0.8 else "UNDERPOWERED"
    return "CONTEXT"


class Px(M.Px):
    """M.Px with the same prices and lookups, but its minutes come from a nanosecond index: M.Px divides the raw integers by 6e10, which is
    wrong without any error when pandas 3 hands back a microsecond or millisecond index"""

    def __init__(self, inst: str):
        c = pd.read_parquet(M.inst_file(inst), columns=["close"])["close"]
        c.index = pd.DatetimeIndex(c.index).as_unit("ns")
        if c.index.tz is None:
            sys.exit(f"REFUSED: the {inst} M1 cache has no time zone")
        c = c[~c.index.duplicated()].sort_index()
        c = c[c.index >= START - pd.Timedelta(days=7)]
        self.t = (c.index.asi8 // 60_000_000_000).astype(np.int64)
        self.c = c.to_numpy(float)


def make_rows(p: pd.DataFrame, cells: pd.DataFrame) -> pd.DataFrame:
    return p.merge(cells.reset_index(names="cell")[["cell", "key", "instrument", "s"]], on="key")


def score(p: pd.DataFrame, cells: pd.DataFrame) -> dict:
    last = p["t0"].max()
    rows = make_rows(p, cells)
    insts = sorted(rows["instrument"].unique())
    missing = [i for i in insts if not M.inst_file(i).exists()]
    if missing:
        sys.exit(f"REFUSED: no M1 cache for {', '.join(missing)} under {M.M1_ROOT}")
    rows["m30"] = np.nan
    ends, stale = {}, []
    for i in insts:
        px = Px(i)
        end = pd.Timestamp(int(px.t[-1]) * 60, unit="s", tz="UTC") if len(px.t) else START
        ends[i] = str(end)
        if end < last - pd.Timedelta(days=MAX_STALE_DAYS):
            stale.append(f"{i} ({end.date()})")
            continue
        m = rows["instrument"] == i
        T = M.minutes(pd.DatetimeIndex(rows.loc[m, "t0"]).as_unit("ns"))
        rows.loc[m, "m30"] = px.move_bp(T, T + 30)
    if stale:
        sys.exit(f"REFUSED: bring these M1 caches up to {last.date()} first: {', '.join(stale)}")
    got = rows[np.isfinite(rows["m30"]) & (rows["m30"] != 0)].copy()
    ds = Design(got)
    if not ds.n_cells:
        sys.exit("REFUSED: no cell has 3 beats and 3 misses")
    y = np.sign(ds.r["m30"].to_numpy()) * ds.r["s"].to_numpy()
    rng = np.random.default_rng(SEED)
    share, diff = ds.stats(y)
    fs, fd = ds.flips(y, rng, FLIPS)
    p_sign = float(binomtest(int(round(share * ds.n_cells)), ds.n_cells).pvalue)
    p_flip = float((1 + (fs >= share - 1e-12).sum()) / (1 + FLIPS))
    pw = power(ds, cells, rng)
    d = ds.C @ y
    per = cells.loc[ds.cells, ["key", "event", "impact", "instrument", "book_effect"]].copy()
    cnt = ds.r.groupby(["cell", "sign"]).size().unstack(fill_value=0)
    per["beats"], per["misses"] = cnt[1], cnt[-1]
    per["new_effect"] = np.round(d * per["book_effect"].apply(np.sign), 3)
    per["held"] = d > 1e-12
    v = verdict(share, diff, p_sign, p_flip, pw["full"]["pass_with_A1"])
    res = {"id": "release-book-forward", "seed": SEED, "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "prereg": "forge/RELEASE_BOOK_FORWARD_PREREG.md", "verdict": v,
           "window": {"from": str(START.date()), "to": str(last)},
           "counts": {"stated_cells": len(cells), "eligible_cells": ds.n_cells, "held": int(per["held"].sum()), "release_minutes": ds.n_min,
                      "series": int(per["key"].nunique()), "print_market_rows": len(rows), "measured_nonzero": len(got)},
           "gate": {"share": {"value": round(float(share), 4), "pass": bool(share >= PASS_SHARE), "mark": f">= {PASS_SHARE}"},
                    "sign_test_p": {"value": p_sign, "pass": bool(p_sign < PASS_P and share > 0.5), "mark": f"< {PASS_P}"},
                    "pooled_difference": {"value": round(float(diff), 4), "pass": bool(diff > PASS_DIFF), "mark": f"> {PASS_DIFF}"},
                    "minute_flip_p": {"value": p_flip, "pass": bool(p_flip < PASS_P), "mark": f"< {PASS_P} (A1)"}},
           "flip_null": {"share_mean": round(float(fs.mean()), 3), "share_p99": round(float(np.quantile(fs, .99)), 3), "diff_p99": round(float(np.quantile(fd, .99)), 3)},
           "power": pw, "m1_ends": ends,
           "by_impact": per.groupby("impact")["held"].agg(["size", "sum"]).rename(columns={"size": "cells", "sum": "held"}).to_dict("index"),
           "cells": [{"name": f"{r.key}|{r.instrument}", "n": int(r.beats + r.misses), "est": float(r.new_effect), "book": r.book_effect,
                      "held": bool(r.held)} for r in per.itertuples()]}
    return res


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--freeze", action="store_true")
    a.add_argument("--score", action="store_true")
    a = a.parse_args()
    if a.freeze:
        if (OUT / "results.json").exists():
            sys.exit("REFUSED: already scored; the next look is a year later (prereg, When read)")
        return freeze()
    cells = stated_cells()
    p, log = load_prints()
    if not a.score:
        ds = Design(make_rows(p, cells))
        el = cells.loc[ds.cells]
        cov = {"no_price_read": True, "prints": log, "stated_cells": len(cells), "stated_series": int(cells["key"].nunique()),
               "eligible_cells_at_most": ds.n_cells, "eligible_series": int(el["key"].nunique()), "release_minutes": ds.n_min,
               "eligible_by_series": el.groupby("key").size().to_dict(), "power": power(ds, cells, np.random.default_rng(SEED))}
        (OUT / "coverage.json").write_text(json.dumps(cov, indent=1), encoding="utf-8")
        return print(json.dumps(cov, indent=1))
    if (OUT / "results.json").exists():
        sys.exit("REFUSED: already scored once (results.json exists)")
    res = {**score(p, cells), "prints": log}
    (OUT / "results.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(json.dumps({k: v for k, v in res.items() if k != "cells"}, indent=1))


if __name__ == "__main__":
    main()
