"""gold-line-system-base A4 (forge/GOLD_LINE_SYSTEM_BASE_PREREG.md, amendment A4 2026-12-13): honest-fill re-run of the
18-line gold base system. Four arms on the identical engine, costs and lines:

  base  as banked  - same-minute fill if that minute's own CLOSE comes back through the line (run.py:108-110)
  next  no same-minute fill at all                       - the honest M1 bound, needs no ticks
  pess  same-minute fill always taken                    - the other M1 bound
  tick  the real order inside each arming minute, from the local Dukascopy XAUUSD tick cache (2021-2026)

Headline per the owner's standing intrabar rule: the honest fill. `tick` where tick data covers the trade, `next`
elsewhere; A4 makes `next` the headline outright if tick coverage is below 80% of OOS fills.

CONTROL FIRST, AND IT IS A GATE. A4's "ratio-1 identity": the `base` arm must reproduce the banked Evidence Book
numbers (`gold-line-system-base-mae`) before anything is patched. If it does not, the script writes the control record
and stops: no arm numbers come out of an unverified harness.

    .venv/Scripts/python.exe scripts/gold-line-system-base/tick_rerun_a4.py [n_fake]      (default 100 fakes)
"""
import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)   # noqa: E702  (laptop records broadcasts)

import importlib.util
import json
import lzma
import os
import sys
import time
import types
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

warnings.filterwarnings("ignore")
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis/output/gold-line-system-base"
CACHE = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "MacroFXModel" / "dukascopy" / "XAUUSD"
SYM = "GOLD"

# The banked entry, js/deskEvidence.js id gold-line-system-base-mae (and GOLD/results.json of the 2026-11-27 run).
BANKED = dict(IS_R=0.04407005, OOS_R=0.10579976, OOS_lo=0.03194274, OOS_hi=0.16005537, OOS_n=2119, OOS_totR=224.18969)
TOL = dict(R=5e-4, CI=1e-3, totR=0.5)
PRIMARY = "S2|vwap+0.5s|BEoff"       # the banked arm: S2 rolling-MAE stop, VWAP +/- 0.5 sigma_v, BE off, 18 lines

# A5 2026-12-13 (owner decision 1): the widths are rebuilt on the corrected bars and the `base` arm re-banked on that
# corrected pair as the new ratio-1 reference. Nothing else changes: the arms, costs, seeds and pass marks are A4's.
#   A5_WIDTHS  the widths parquet to read            (unset -> the pre-fix 2026-11-27 build, i.e. A4 as it ran)
#   A5_REF     json with the reference numbers       (unset -> A4's withdrawn banked entry)
#   A5_EQ      the reference run's equity.csv        (unset -> the banked GOLD/equity.csv)
#   A5_MD      the markdown file to write            (unset -> a4_tick_rerun.md)
WIDTHS = Path(os.environ.get("A5_WIDTHS") or ROOT / f"analysis/output/gold-rolling-mae-window/widths/F_{SYM}.parquet")
PREREG = "A4 2026-12-13"
_ref = os.environ.get("A5_REF")
if _ref:
    _r = json.load(open(_ref))
    BANKED = {k: (int(_r[k]) if k == "OOS_n" else float(_r[k])) for k in BANKED}
    PREREG = "A5 2026-12-13 (A4 arms, re-banked reference on the corrected bars + rebuilt widths)"
MD = os.environ.get("A5_MD") or "a4_tick_rerun.md"


def _imp(name, rel):
    sp = importlib.util.spec_from_file_location(name, ROOT / rel)
    m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


B = _imp("lsb_a4", "scripts/gold-line-system-base/run.py")          # the banked engine, unpatched
_TC = _imp("ltc_a4", "scripts/gold-line-tick-check/common.py")      # utc_minutes (proven by the 8-line sibling)

# the two literal fill-rule lines of the 18-line base engine (run.py:108-110)
FILL_S = "hit_c = H[j] >= lv + 1.2 * s_; hit_f = (C[j] <= lv) if same else (Lo[j] <= lv)"
FILL_L = "hit_c = Lo[j] <= lv - 1.2 * s_; hit_f = (C[j] >= lv) if same else (H[j] >= lv)"


def engine(mode):
    """The 18-line base module with the arming-minute fill rule text-patched (same approach as
    scripts/gold-line-tick-check/common.py:engine, applied to the base engine instead of the 8-line sibling)."""
    if mode == "base":
        return B
    p = ROOT / "scripts/gold-line-system-base/run.py"
    s = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    assert FILL_S in s and FILL_L in s, "base fill rule not found: run.py:108-110 changed, re-read before patching"
    new = {"pess": "True", "next": "False"}[mode]
    s = (s.replace(FILL_S, FILL_S.replace("(C[j] <= lv) if same else (Lo[j] <= lv)", f"{new} if same else (Lo[j] <= lv)"))
          .replace(FILL_L, FILL_L.replace("(C[j] >= lv) if same else (H[j] >= lv)", f"{new} if same else (H[j] >= lv)")))
    m = types.ModuleType("lsb_" + mode); m.__file__ = str(p)
    exec(compile(s, str(p), "exec"), m.__dict__)
    m.A4_FILL = [ln.strip() for ln in s.split("\n") if "hit_f =" in ln]   # what the engine actually compiled
    assert all(f"hit_f = {new} if same" in ln for ln in m.A4_FILL), m.A4_FILL
    return m


# ------------------------------------------------------------------ data
def setup():
    W = pd.read_parquet(WIDTHS)
    W["date"] = pd.to_datetime(W["date"]); W = W.sort_values("date").reset_index(drop=True)
    DV, tick_raw = B.LT.sessions(SYM)
    W = W[W["date"].isin(DV.keys())].reset_index(drop=True)
    nsess = len(W)
    Dold = {d: (x[1], x[2], x[3], float(x[0][0])) for d, x in DV.items()}
    tick = float(tick_raw)
    costs = (0.10, 0.10, 0.12); floor = 5 * tick                   # the banked GOLD costs / 5-tick floor
    T = B.R.touches(Dold, W)
    stops = B.R.rolling_stops(T, nsess, "usd", wins=["3m"])
    sstops = B.R.rolling_stops(T, nsess, "sig", wins=["6m"])
    return W, DV, Dold, tick, nsess, costs, floor, stops, sstops, B.prep(DV, W)


# ------------------------------------------------------------------ tick path
def hour_ticks(h, cache={}):
    """One UTC hour of Dukascopy XAUUSD ticks from the local cache: (minute, mid). None = hour not cached."""
    if h in cache: return cache[h]
    t = pd.Timestamp(h * 3600, unit="s")
    p = CACHE / f"{t.year}" / f"{t.month - 1:02d}" / f"{t.day:02d}" / f"{t.hour:02d}h_ticks.bi5"
    r = None
    if p.exists():
        b = p.read_bytes()
        if b:
            raw = np.frombuffer(lzma.decompress(b), dtype=">u4").reshape(-1, 5)
            ms = raw[:, 0].astype(np.int64); mid = (raw[:, 1].astype(float) + raw[:, 2].astype(float)) / 2000.0
            r = (h * 60 + ms // 60000, mid)
        else:
            r = (np.zeros(0, np.int64), np.zeros(0))
    if len(cache) > 64: cache.clear()
    cache[h] = r
    return r


def tick_path(O, H, Lo, C, um, stats):
    """Intra-minute price path: the spot mid-tick order inside each minute, mapped linearly onto that minute's GC
    [low, high], GC open first and GC close last. Minutes with no usable ticks fall back to O/L/H/C (C >= O) or
    O/H/L/C. -> (path, minute index per point, per-minute 'had real ticks' flag)."""
    px, mi = [], []
    fl = np.zeros(len(O), bool)
    hrs = {}
    for h in np.unique(um // 60):
        r = hour_ticks(int(h))
        if r is not None: hrs[int(h)] = r
    for j in range(len(O)):
        h = int(um[j] // 60); x = None
        if h in hrs:
            mm, mid = hrs[h]; sel = mid[mm == um[j]]
            if len(sel) >= 2 and sel.max() > sel.min(): x = sel
        if x is None:
            seq = [O[j], Lo[j], H[j], C[j]] if C[j] >= O[j] else [O[j], H[j], Lo[j], C[j]]
            stats["fallback"] += 1
        else:
            y = Lo[j] + (x - x.min()) / (x.max() - x.min()) * (H[j] - Lo[j])
            seq = np.r_[O[j], y, C[j]]; stats["tick"] += 1; fl[j] = True
            stats["cpos"].append(((C[j] - Lo[j]) / (H[j] - Lo[j]) if H[j] > Lo[j] else np.nan,
                                  (x[-1] - x.min()) / (x.max() - x.min())))
        px.append(np.asarray(seq, float)); mi.append(np.full(len(seq), j))
    return np.concatenate(px), np.concatenate(mi), fl


def run_tick(sess, UM, stops, costs, floor, stats):
    """The banked engine on the tick path: every point is its own bar, so a fill needs a tick back at the line AFTER
    the poke -- no decision uses the arming minute's own close. 18 lines, no mask."""
    si_, so, cm = costs
    out = np.zeros((64, 12)); cnt = np.zeros(4, np.int64); rows = []
    for (si, d, O, H, Lo, C, VB, sv, P, sg, o, p90) in sess:
        if d < B.START: continue
        um = UM[pd.Timestamp(d)]
        assert len(um) == len(O), f"minute index does not line up with the session arrays on {d}"
        x, mi, fl = tick_path(O, H, Lo, C, um, stats)
        st = B.stop_vec("S2", si, sg, p90, stops, None, floor)
        Pt = np.ascontiguousarray(P[:, mi]); VBt = np.ascontiguousarray(VB[mi])
        nt = B.sim(x, x, x, x, VBt, sv, Pt, B.SHORT_V, st, sg, o, 1, 0, si_, so, cm, out, cnt)
        for r in out[:nt]:
            am, fm, em = int(mi[int(r[7])]), int(mi[int(r[8])]), int(mi[int(r[9])])
            rows.append((d, si, am, fm, em, bool(fl[am]), bool(fl[fm]), bool(fl[em]), bool(fl[am:em + 1].all()))
                        + tuple(r))
    X = pd.DataFrame(rows, columns=["date", "si", "arm_m", "fill_m", "exit_m", "tk_arm", "tk_fill", "tk_exit",
                                    "tk_all", "k", "entry", "exit", "S", "oc", "R", "gR", "armbar", "fillbar",
                                    "exitbar", "tp", "notgt"])
    return X, dict(zip(["armed", "chased", "cancelled", "filled"], cnt.tolist()))


def minute_has_ticks(um_block):
    """Per minute of a session: does the local cache hold >= 2 distinct ticks for that UTC minute? (The same test
    tick_path uses to decide tick vs fallback, without building the path.)"""
    out = np.zeros(len(um_block), bool)
    hrs = {}
    for h in np.unique(um_block // 60):
        r = hour_ticks(int(h))
        if r is not None: hrs[int(h)] = r
    for i, mn in enumerate(um_block):
        h = int(mn // 60)
        if h in hrs:
            mm, mid = hrs[h]; sel = mid[mm == mn]
            out[i] = len(sel) >= 2 and sel.max() > sel.min()
    return out


def cache_coverage(X, UM):
    """How much of this arm's trades the local tick cache actually covers -- A4's 80%-of-OOS-fills test. Measured on
    the base arm's fills, so it does not need the tick arm to have run."""
    rows, need = [], set()
    for d, g in X.groupby("date"):
        u = UM[pd.Timestamp(d)]; fl = minute_has_ticks(u)
        for a, f, e in zip(g.armbar.astype(int), g.fillbar.astype(int), g.exitbar.astype(int)):
            rows.append((d, fl[a], fl[f], fl[e], fl[a:e + 1].all()))
            for mn in range(u[max(a - 5, 0)] // 60 * 60, u[e] + 1, 60): need.add(mn // 60)
    C = pd.DataFrame(rows, columns=["date", "arm", "fill", "exit", "all"])
    o = C[C.date.dt.year > B.IS_END]
    cov = dict(oos_fills=int(len(o)), arm_minute=float(o.arm.mean()),
               arm_fill_exit=float((o.arm & o.fill & o["exit"]).mean()), whole_window=float(o["all"].mean()),
               all_fills=int(len(C)), all_arm_fill_exit=float((C.arm & C.fill & C["exit"]).mean()),
               hours_needed=int(len(need)), hours_cached=int(sum(1 for h in need if hour_ticks(int(h)) is not None)))
    cov["headline"] = "tick" if cov["arm_fill_exit"] >= 0.80 else "next"
    cov["rule"] = ("A4: 'Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm "
                   "descriptive.' Coverage = the share of OOS fills whose arm, fill and exit minutes all hold real "
                   "ticks, as the 8-line sibling reported it (it had 97%).")
    return cov


# ------------------------------------------------------------------ stats
def boot(dates, R, rng, lo_hi):
    """B.R.boot with a choosable CI: 63-session moving blocks, B = 2000, as pre-registered."""
    df = pd.DataFrame({"d": dates, "R": R}).dropna()
    g = df.groupby("d")["R"]; r, n = g.sum().to_numpy(), g.count().to_numpy()
    N = len(r); nb = int(np.ceil(N / B.BLOCK)); v = np.empty(B.B)
    for b in range(B.B):
        st = rng.integers(0, max(N - B.BLOCK + 1, 1), nb)
        ii = (st[:, None] + np.arange(B.BLOCK)).ravel()[:N] % N
        v[b] = r[ii].sum() / max(n[ii].sum(), 1)
    return float(r.sum() / n.sum()), np.percentile(v, lo_hi).tolist(), int(n.sum()), float(r.sum())


def top_cut(x, q):
    s = np.sort(x)[::-1]; k = int(np.ceil(q * len(s)))
    return float(s[k:].sum())


def summ(X, arm, seed, arm_m="armbar", fill_m="fillbar"):
    """IS / OOS mean R with the banked 90% CI and A4's 95% CI, n, total R, total without the best 1%, the
    same-minute fill split, exit mix and by year."""
    yr = X["date"].dt.year
    a = dict(arm=arm, n_trades=int(len(X)))
    for lab, m in (("IS", yr <= B.IS_END), ("OOS", yr > B.IS_END)):
        pt, ci90, n, tot = boot(X["date"][m].to_numpy(), X["R"][m].to_numpy(), np.random.default_rng(seed), [5, 95])
        _, ci95, _, _ = boot(X["date"][m].to_numpy(), X["R"][m].to_numpy(), np.random.default_rng(seed), [2.5, 97.5])
        x = X[m]
        a.update({f"{lab}_R": pt, f"{lab}_lo90": ci90[0], f"{lab}_hi90": ci90[1], f"{lab}_lo95": ci95[0],
                  f"{lab}_hi95": ci95[1], f"{lab}_n": n, f"{lab}_totR": tot, f"{lab}_gross": float(x.gR.mean()),
                  f"{lab}_pf": float(x.R[x.R > 0].sum() / max(-x.R[x.R < 0].sum(), 1e-9))})
    o = X[yr > B.IS_END]
    same = o[arm_m] == o[fill_m]
    a.update(OOS_tot_wo_top1=top_cut(o.R.to_numpy(), 0.01), OOS_tot_wo_top5=top_cut(o.R.to_numpy(), 0.05),
             OOS_same_min_n=int(same.sum()), OOS_same_min_share=float(same.mean()) if len(o) else float("nan"),
             OOS_same_min_R=float(o.R[same].mean()) if same.any() else float("nan"),
             OOS_later_n=int((~same).sum()), OOS_later_R=float(o.R[~same].mean()) if (~same).any() else float("nan"),
             OOS_win=100 * float((o.R > 0).mean()), OOS_tgt=100 * float((o.oc == B.TGT).mean()),
             OOS_stop=100 * float((o.oc == B.STP).mean()), OOS_time=100 * float((o.oc == B.TIME).mean()),
             by_year=X.groupby(yr).R.agg(["count", "mean", "sum"]).round(3).reset_index().values.tolist())
    return a


# ------------------------------------------------------------------ control gate
def control(sess, stops, sstops, costs, floor):
    """A4's ratio-1 identity. Replays the banked run's arm order so the shared rng -- and therefore the bootstrap CI --
    lands on the same draws for the primary arm, then compares with the Evidence Book entry."""
    rng = np.random.default_rng(B.SEED)
    got = None
    for kind in ("S1", "S2", "S2pooled", "S2sig6m"):
        for tm in range(4):
            for be in (0, 1):
                X, cnt = B.run(sess, kind, tm, be, stops, sstops, costs, floor)
                lab = f"{kind}|{B.TNAMES[tm]}|BE{'on' if be else 'off'}"
                a = B.summarise(X, rng, lab)                      # consumes the rng exactly as the banked run did
                if lab == PRIMARY:
                    got = (a, X, cnt)
    a, X, cnt = got
    d = {k: float(a[k]) - BANKED[k] for k in BANKED}
    ok = (abs(d["IS_R"]) < TOL["R"] and abs(d["OOS_R"]) < TOL["R"] and abs(d["OOS_lo"]) < TOL["CI"]
          and abs(d["OOS_hi"]) < TOL["CI"] and int(a["OOS_n"]) == BANKED["OOS_n"] and abs(d["OOS_totR"]) < TOL["totR"])
    rep = dict(reproduced=bool(ok), banked=BANKED,
               got={k: (int(a[k]) if k == "OOS_n" else float(a[k])) for k in BANKED}, diff=d, counts=cnt)
    # where it starts to differ, against the banked equity curve (stored rounded to 3 dp, so compare the cumulative
    # curve with a tolerance above that rounding, not the daily differences)
    eq = Path(os.environ.get("A5_EQ") or ROOT / f"analysis/output/gold-line-system-base/{SYM}/equity.csv")
    if eq.exists():
        E = pd.read_csv(eq, parse_dates=["date"]).set_index("date")["S2"]
        mine = X.groupby("date").R.sum().cumsum()
        j = pd.DataFrame({"bank": E, "mine": mine}).dropna()
        gap = (j.mine - j.bank).abs()
        dv = j.index[gap > 2e-3]
        rep.update(banked_dates=int(len(E)), now_dates=int(len(mine)),
                   dates_only_banked=int(len(E.index.difference(mine.index))),
                   dates_only_now=int(len(mine.index.difference(E.index))),
                   divergent_dates=int(len(dv)), first_divergent=str(dv[0].date()) if len(dv) else None,
                   identical_through=str(j.index[j.index < dv[0]][-1].date()) if len(dv) else "all",
                   is_identical=bool(gap[j.index.year <= B.IS_END].max() <= 2e-3))
    return rep, X, a


CONTROL_FAILED_MD = """# A4 honest-fill re-run of the 18-line gold base system: STOPPED at the control

Pre-registration: `forge/GOLD_LINE_SYSTEM_BASE_PREREG.md`, amendment **A4 - 2026-12-13**. Script
`scripts/gold-line-system-base/tick_rerun_a4.py`. Machine numbers: `a4_tick_rerun.json`.

**A4's control is a gate and it did not pass, so no arm was run.** A4 requires the ratio-1 identity -- the `base` arm
reproduced byte-for-byte before the fill rule is patched -- and the commissioning brief requires the run to stop and
say exactly what differed if the banked entry (`js/deskEvidence.js`, `gold-line-system-base-mae`) cannot be
reproduced to within rounding. The `next`, `pess` and `tick` arms and the 100 fake-line permutations are implemented
in the script and were not run.

```
{log}
```

## What differed (reading of 2026-12-13)

- **The engine is the banked engine.** In-sample 2021-2022 reproduces exactly: 1,070 trades, +0.04407R, and the daily
  equity curve is identical, date for date, to the banked `GOLD/equity.csv` through 2023-01-06 (its last trade date
  before the first divergence).
- **The input bars changed after the entry was banked.** The first divergent date is 2023-01-11. The GC continuous
  minute file (`analysis/output/nt8/continuous/GC_1m_unadj.parquet`) was rebuilt on 2026-12-07, after the 2026-11-27
  run, by the NT8 "merge back-adjusted" fix (bridge DoNotMerge + `nt8_stitch.drop_merged()`).
  `analysis/output/line-system-nt8fix-rerun/RESULTS.md` records that since 2020 five roll windows of about two weeks
  held the next contract shifted by a constant ($16.8 to $34.3) -- **May 2020, Jan 2023, Mar 2024, Nov 2024, May
  2026**, plus 25-26 Nov 2026. No window falls in 2021 or 2022, which is exactly why the in-sample half is untouched
  and the divergence starts in the Jan 2023 window.
- That same file says these earlier studies were **not** re-run on the corrected minutes: "Not re-run: the earlier
  studies (gold-line-system-base / -jordan, tick-check, poke-size) ... expect the same small downward shift."
- The widths the base reads (`analysis/output/gold-rolling-mae-window/widths/F_GOLD.parquet`) are still the pre-fix
  2026-11-27 build; the corrected gold widths were rebuilt only under
  `analysis/output/line-system-tick-3mkt/ext_build_2026-12-02/widths/`. So today the study runs on **corrected bars
  with pre-fix widths**, which is neither the banked state nor the corrected state.
- Consequence for the Evidence Book: the banked OOS +0.106R / +224R is not reproducible on any data now on disk. On
  today's bars the same arm is +0.0998R / +211.5R, before any fill-rule change.

## Tick coverage is already decided, and it is not the tick arm

This part does not depend on the data question: coverage is measured on the base arm's own fills. The local
Dukascopy XAUUSD cache was fetched for the **8-line** sibling (`scripts/gold-line-tick-check/hours.py` lists only the
hours that study's ~1,200 trades needed), and the 18-line base trades more than three times as often. Just over half
of its OOS fills have real ticks at the arm, fill and exit minutes, against the 97% the 8-line study had. A4 says:
"Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm descriptive." So on the
cache as it stands the headline arm is **`next`**, the no-same-minute-fill M1 bound, and `tick` is descriptive.

Two consequences the owner should see, neither of them this run's to settle:
1. A4's pass mark is written only for the `tick` arm ("the entry stays VALIDATED only if the `tick` arm's OOS mean R
   keeps a 95% CI lower bound above 0 and the total without the best 1% stays positive"). It does not restate a pass
   mark for `next`, so if `next` is the headline the pass mark has to be read across, or amended.
2. Full tick coverage is reachable: the arm-to-exit windows need about 7,000 distinct UTC hours and about 3,000 are
   cached. `scripts/gold-line-tick-check/fetch.py` would pull the rest from the free Dukascopy feed. This run was
   instructed not to fetch anything.

## What A4 needs before it can run

A decision the owner owns, not this run: which base the honest-fill comparison is made against. Either
(a) re-bank the `base` arm on the corrected bars (and decide whether the gold widths are rebuilt with them, as the
nt8fix re-run did), making that the new ratio-1 reference; or (b) restore the pre-fix GC minutes, which are
knowingly wrong. Once a reference is agreed, `BANKED` in the script is set to it and the four arms run unchanged.
"""


# ------------------------------------------------------------------ main
def main():
    nfake = int(sys.argv[1]) if len(sys.argv) > 1 else B.NPERM
    OUT.mkdir(parents=True, exist_ok=True)
    log = []

    def say(s=""):
        print(s, flush=True); log.append(s)

    t0 = time.time()
    W, DV, Dold, tick, nsess, costs, floor, stops, sstops, sess = setup()
    say(f"prereg {PREREG}")
    say(f"widths {WIDTHS.relative_to(ROOT)}  mtime {pd.Timestamp(WIDTHS.stat().st_mtime, unit='s').date()}")
    say(f"bars   {Path(B.LT.L.m1_paths(SYM, 'F', 'unadj')).relative_to(ROOT)}  mtime "
        f"{pd.Timestamp(Path(B.LT.L.m1_paths(SYM, 'F', 'unadj')).stat().st_mtime, unit='s').date()}")
    say(f"{SYM}: {nsess} sessions with widths, {len(sess)} with VWAP history; tick {tick:g}; costs {costs}; "
        f"18 lines, S2 rolling-MAE stop, VWAP +/- 0.5 sigma_v, BE off  [{time.time() - t0:.0f}s]")

    # ---- CONTROL (gate)
    rep, Xbase, abase = control(sess, stops, sstops, costs, floor)
    say(f"\nCONTROL (A4 ratio-1 identity, arm {PRIMARY} on M1, nothing patched):")
    for k in BANKED:
        say(f"  {k:9s} banked {BANKED[k]:>12.5f}   now {rep['got'][k]:>12.5f}   diff {rep['diff'][k]:+.5f}")
    if "first_divergent" in rep:
        say(f"  banked trade dates {rep['banked_dates']}, now {rep['now_dates']} ({rep['dates_only_banked']} banked "
            f"dates now trade-free, {rep['dates_only_now']} new); equity curve identical through "
            f"{rep['identical_through']}, then {rep['divergent_dates']} of the shared dates differ (first "
            f"{rep['first_divergent']}); IS 2021-22 identical: {rep['is_identical']}")
    # Tick coverage: measured on the base arm's own fills, so it is known whatever the control gate does.
    UM = _TC.utc_minutes(B)
    pre = cache_coverage(Xbase, UM)
    say(f"\nTICK COVERAGE of the base arm's fills (local Dukascopy XAUUSD cache, nothing fetched):")
    say(f"  {pre['oos_fills']} OOS fills: arm minute {100 * pre['arm_minute']:.1f}%, arm+fill+exit "
        f"{100 * pre['arm_fill_exit']:.1f}%, whole arm->exit window {100 * pre['whole_window']:.1f}%")
    say(f"  the arm->exit windows need {pre['hours_needed']} distinct UTC hours; {pre['hours_cached']} are cached, "
        f"{pre['hours_needed'] - pre['hours_cached']} are not")
    say(f"  -> A4 headline arm = {pre['headline']}  ({pre['rule']})")

    if not rep["reproduced"]:
        say("\nCONTROL FAILED -> STOPPING. No arm is run and no number is reported from an unverified harness "
            "(A4: the base arm must be reproduced byte-for-byte before patching).")
        inp = {"m1": str(B.LT.L.m1_paths(SYM, "F", "unadj")), "widths": str(WIDTHS)}
        for k, v in inp.items():
            say(f"  input {k:7s} mtime {pd.Timestamp(Path(v).stat().st_mtime, unit='s').date()}  {v}")
        json.dump({"prereg": PREREG, "status": "control_failed", "control": rep, "coverage": pre,
                   "inputs": inp}, open(OUT / "a4_tick_rerun.json", "w"), indent=1, default=float)
        (OUT / MD).write_text(CONTROL_FAILED_MD.format(log="\n".join(log)), encoding="utf-8")
        return 1
    say("  control reproduces the banked entry -> proceeding to the arms")

    # ---- arms
    stats = {"tick": 0, "fallback": 0, "cpos": []}
    res = {"base": summ(Xbase, "base", B.SEED + 7)}
    res["base"]["counts"] = rep["counts"]
    keep = {"base": Xbase}
    for mode in ("next", "pess"):
        M = engine(mode)
        X, cnt = M.run(sess, "S2", 1, 0, stops, sstops, costs, floor)
        res[mode] = summ(X, mode, B.SEED + 7); res[mode]["counts"] = cnt; keep[mode] = X
    Xt, cntt = run_tick(sess, UM, stops, costs, floor, stats)
    res["tick"] = summ(Xt, "tick", B.SEED + 7, "arm_m", "fill_m"); res["tick"]["counts"] = cntt; keep["tick"] = Xt

    # ---- tick coverage, on OOS fills
    ot = Xt[Xt["date"].dt.year > B.IS_END]
    cov = dict(tick_minutes=stats["tick"], fallback_minutes=stats["fallback"],
               minute_share=float(stats["tick"] / max(stats["tick"] + stats["fallback"], 1)),
               oos_fills=int(len(ot)), arm_minute=float(ot.tk_arm.mean()),
               arm_fill_exit=float((ot.tk_arm & ot.tk_fill & ot.tk_exit).mean()), whole_window=float(ot.tk_all.mean()))
    cp = np.array(stats["cpos"]) if stats["cpos"] else np.zeros((0, 2))
    if len(cp):
        okc = np.isfinite(cp).all(1)
        cov["close_position_corr"] = float(np.corrcoef(cp[okc, 0], cp[okc, 1])[0, 1])
    # A4: tick coverage below 80% of OOS fills -> `next` is the headline and the tick arm is descriptive
    headline = "tick" if cov["arm_fill_exit"] >= 0.80 else "next"
    cov["headline"] = headline
    cov["rule"] = ("A4: 'Tick coverage below 80% of OOS fills -> report `next` as the headline and mark the tick arm "
                   "descriptive.' Coverage = the share of OOS fills whose arm, fill and exit minutes all have real "
                   f"ticks ({100 * cov['arm_fill_exit']:.1f}%), as the 8-line sibling reported it.")

    # ---- the existing 100 fake-line permutations, on the headline arm
    fake = []
    if nfake:
        prng = np.random.default_rng(B.SEED + 1)                   # the banked placebo stream
        yrs = W["date"].dt.year.to_numpy()
        M = engine(headline) if headline != "tick" else B
        for p in range(nfake):
            perm = np.arange(nsess)
            for y in np.unique(yrs):
                m = yrs == y; perm[m] = prng.permutation(perm[m])
            spp = B.R.rolling_stops(B.R.touches(Dold, W, perm), nsess, "usd", wins=["3m"])
            sp_ = B.prep(DV, W, perm)
            if headline == "tick":
                Xp, _ = run_tick(sp_, UM, spp, costs, floor, {"tick": 0, "fallback": 0, "cpos": []})
            else:
                Xp, _ = M.run(sp_, "S2", 1, 0, spp, None, costs, floor)
            fake.append(float(Xp.R[Xp["date"].dt.year > B.IS_END].mean()))
            if p % 10 == 9: print(f"  fake {p + 1}/{nfake}", flush=True)
        h = res[headline]
        h.update(fake_mean=float(np.mean(fake)), fake_p95=float(np.percentile(fake, 95)),
                 fake_rank=float((np.array(fake) < h["OOS_R"]).mean()))

    # ---- report
    say(f"\ntick coverage: {cov['tick_minutes']} tick minutes vs {cov['fallback_minutes']} fallback "
        f"({100 * cov['minute_share']:.1f}%); of {cov['oos_fills']} OOS fills, arm minute {100 * cov['arm_minute']:.1f}%, "
        f"arm+fill+exit {100 * cov['arm_fill_exit']:.1f}%, whole window {100 * cov['whole_window']:.1f}% "
        f"-> headline = {headline}")
    say("\nARMS (18 lines, S2 stop, VWAP +/- 0.5 sigma_v, BE off; A4's pass mark reads the 95% CI):")
    for nm in ("base", "next", "pess", "tick"):
        a = res[nm]
        say(f"{nm:5s} IS {a['IS_R']:+.3f} [{a['IS_lo95']:+.3f},{a['IS_hi95']:+.3f}] n {a['IS_n']:5d} | "
            f"OOS {a['OOS_R']:+.3f} 95% [{a['OOS_lo95']:+.3f},{a['OOS_hi95']:+.3f}] 90% [{a['OOS_lo90']:+.3f},"
            f"{a['OOS_hi90']:+.3f}] n {a['OOS_n']:5d} | total {a['OOS_totR']:+.1f}R, w/o top 1% "
            f"{a['OOS_tot_wo_top1']:+.1f}R | PF {a['OOS_pf']:.2f} | same-minute fills {a['OOS_same_min_n']} "
            f"({100 * a['OOS_same_min_share']:.0f}%) at {a['OOS_same_min_R']:+.3f} vs later {a['OOS_later_n']} at "
            f"{a['OOS_later_R']:+.3f}"
            + (f" | fake {a['fake_mean']:+.3f} p95 {a['fake_p95']:+.3f} rank {100 * a['fake_rank']:.0f}%"
               if "fake_mean" in a else ""))
        say(f"      counts {a['counts']} | by year {a['by_year']}")
    h = res[headline]
    say(f"\nA4 pass mark on the headline arm ({headline}): 'the entry stays VALIDATED only if the `tick` arm's OOS mean R "
        f"keeps a 95% CI lower bound above 0 AND the total without the best 1% of trades stays positive. CI spanning 0 "
        f"-> NULL; CI above 0 but the trimmed total negative -> UNDERPOWERED with the reason.'")
    say(f"  95% CI lower bound {h['OOS_lo95']:+.3f} ({'above' if h['OOS_lo95'] > 0 else 'spans/below'} 0); "
        f"total w/o top 1% {h['OOS_tot_wo_top1']:+.1f}R "
        f"({'positive' if h['OOS_tot_wo_top1'] > 0 else 'negative'}) -> pass marks imply "
        f"{'NULL' if h['OOS_lo95'] <= 0 else ('VALIDATED' if h['OOS_tot_wo_top1'] > 0 else 'UNDERPOWERED')} "
        f"(verdict not applied here: owner's call)")

    for nm, X in keep.items():
        X.to_parquet(OUT / f"a4_trades_{nm}.parquet")
    json.dump({"prereg": PREREG, "status": "ran", "seed": B.SEED, "n_fake": nfake,
               "inputs": {"m1": str(B.LT.L.m1_paths(SYM, "F", "unadj")), "widths": str(WIDTHS)},
               "reference": BANKED, "control": rep, "coverage": cov, "headline": headline, "arms": res,
               "fake_means": fake}, open(OUT / "a4_tick_rerun.json", "w"), indent=1, default=float)
    (OUT / MD).write_text("# Honest-fill re-run of the 18-line gold base system (" + PREREG + ")\n\n```\n"
                          + "\n".join(log) + "\n```\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
