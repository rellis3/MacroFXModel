"""market-stats: descriptive touch / break / size statistics of every reference range, each vs a vol-clock null.

Prereg: forge/MARKET_STATS_PREREG.md (A1: whole-day vol-standardised shuffle null).
Outputs: analysis/output/market-stats/<INST>.json, then summarise.py builds RESULTS.md, results.json and the page data.

    python scripts/market-stats/run.py                # all 34, 6 workers, below-normal priority
    python scripts/market-stats/run.py EURUSD NQ      # some
    python scripts/market-stats/run.py --quick EURUSD # last 400 sessions, debug
"""
import json
import os
import sys
import time
from multiprocessing import Pool

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS if os.name == "nt" else 10)
except Exception:
    pass

SEED = 20261212
NSH = 2          # shuffles per day
B = 1000         # bootstrap resamples
BLOCK = 20       # sessions per bootstrap block
MIN_N = 100      # rows below this are shown greyed, never INFORMATIVE
SLOT = int(os.environ.get("MS_SLOT", "30"))  # null vol-clock slot in minutes (A1: 30, A2: 1)

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
VRF = os.path.join(REPO, "VolRangeForecaster", "data", "m1")
PBC = os.path.join(REPO, "portfolioBacktest", "cache")
FH = os.path.join(REPO, "analysis", "output", "forecast_history")
OUT = os.path.join(REPO, "analysis", "output", "market-stats", *([] if SLOT == 30 else [f"slot{SLOT}"]))

FX = ["AUDCAD", "AUDCHF", "AUDJPY", "AUDNZD", "AUDUSD", "CADCHF", "CADJPY", "CHFJPY", "EURAUD", "EURCAD", "EURCHF",
      "EURGBP", "EURJPY", "EURNZD", "EURUSD", "GBPAUD", "GBPCAD", "GBPCHF", "GBPJPY", "GBPNZD", "GBPUSD", "NZDCAD",
      "NZDJPY", "NZDUSD", "USDCAD", "USDCHF", "USDJPY"]
INSTR = {k: (os.path.join(VRF, k.lower() + "_m1.parquet"), k, "FX") for k in FX}
INSTR.update({
    "GOLD": (os.path.join(VRF, "gold_m1.parquet"), "GOLD", "GOLD"),
    "NQ": (os.path.join(PBC, "nq_m1.parquet"), "NQ", "USIDX"),
    "SPX500": (os.path.join(PBC, "spx500_m1.parquet"), "SPX500", "USIDX"),
    "US30": (os.path.join(PBC, "us30_m1.parquet"), "DOW", "USIDX"),
    "US2000": (os.path.join(PBC, "us2000_m1.parquet"), "US2000", "USIDX"),
    "DE30": (os.path.join(PBC, "de30_m1.parquet"), "DE30", "EUIDX"),
    "UK100": (os.path.join(PBC, "uk100_m1.parquet"), "UK100", "EUIDX"),
})

INF = 10 ** 9
CPS_L = [480, 600, 720, 870, 960, 1200]          # 08:00 10:00 12:00 14:30 16:00 20:00 London
CPS_U = [960, 1020, 1080, 1200]                  # 10:00 11:00 12:00 14:00 NY (frame U minutes from 18:00 NY)
CPS_E = [540, 600, 720, 870, 960]                # 09:00 10:00 12:00 14:30 16:00 London
HOUR_BUCKETS = [(0, 480, "00-08"), (480, 720, "08-12"), (720, 960, "12-16"), (960, 1320, "16-22")]
D_CPS = [(480, "0800"), (600, "1000"), (870, "1430"), (960, "1600")]
D_BUCKETS = [(0, 0.5, "lt0.5"), (0.5, 0.8, "0.5-0.8"), (0.8, 1.0, "0.8-1.0"), (1.0, 99, "ge1.0")]


# ----------------------------------------------------------------------------------------------- loading
def load_m1(path):
    df = pd.read_parquet(path)
    if "datetime" in df.columns:
        df = df.set_index("datetime")
    idx = pd.DatetimeIndex(df.index)
    if idx.tz is None:
        idx = idx.tz_localize("UTC")
    df.index = idx
    df = df[~df.index.duplicated(keep="first")].sort_index()
    return df[["open", "high", "low", "close"]].astype(float)


def build_days(df, frame):
    """frame L: London date, minutes 00:00-22:00 London. frame U: NY session, minutes from 18:00 NY prev to 16:00 NY."""
    if frame == "L":
        loc = df.index.tz_convert("Europe/London")
        ny = df.index.tz_convert("America/New_York")
        mins = loc.hour * 60 + loc.minute
        keyd = loc.normalize().tz_localize(None)
        nyoff = (ny.hour * 60 + ny.minute) - mins
        nyoff = ((nyoff + 720) % 1440) - 720
    else:
        ny = df.index.tz_convert("America/New_York") + pd.Timedelta(hours=6)
        mins = ny.hour * 60 + ny.minute
        keyd = ny.normalize().tz_localize(None)
        nyoff = np.zeros(len(df), dtype=int)
    mins = np.asarray(mins)
    keep = (mins < 1320) & (np.asarray(keyd.weekday) < 5)
    o, h, l, c = (df[x].to_numpy()[keep] for x in ("open", "high", "low", "close"))
    mins, keyd, nyoff = mins[keep], np.asarray(keyd)[keep], np.asarray(nyoff)[keep]
    br = np.flatnonzero(np.diff(keyd.astype("datetime64[D]").astype(np.int64))) + 1
    starts = np.r_[0, br]
    ends = np.r_[br, len(mins)]
    days = []
    for s, e in zip(starts, ends):
        if frame == "L" and e - s < 600:
            continue
        if frame == "U" and np.count_nonzero((mins[s:e] >= 930)) < 300:
            continue
        days.append(dict(date=pd.Timestamp(keyd[s]).strftime("%Y-%m-%d"), m=mins[s:e].astype(np.int32),
                         o=o[s:e], h=h[s:e], l=l[s:e], c=c[s:e], nyoff=int(nyoff[s])))
    return days


def slot_profile(days):
    """RMS of bar log return by 30-minute slot of the frame (null scale)."""
    ss = np.zeros(1320 // SLOT + 1)
    nn = np.zeros(1320 // SLOT + 1)
    for d in days:
        pc = np.r_[d["o"][0], d["c"][:-1]]
        r = np.log(d["c"] / pc)
        sl = d["m"] // SLOT
        np.add.at(ss, sl, r * r)
        np.add.at(nn, sl, 1)
    prof = np.sqrt(ss / np.maximum(nn, 1))
    good = prof[prof > 0]
    floor = good.min() if len(good) else 1e-6
    return np.where(prof > 0, prof, floor)


def shuffle(d, prof, rng):
    o0 = d["o"][0]
    pc = np.r_[o0, d["c"][:-1]]
    sl = d["m"] // SLOT
    sc = prof[sl]
    z = np.stack([np.log(d["c"] / pc), np.log(d["h"] / pc), np.log(d["l"] / pc)]) / sc
    z = z[:, rng.permutation(len(sc))] * sc
    c = o0 * np.exp(np.cumsum(z[0]))
    pc2 = np.r_[o0, c[:-1]]
    return dict(d, o=pc2, h=pc2 * np.exp(z[1]), l=pc2 * np.exp(z[2]), c=c)


# ----------------------------------------------------------------------------------------------- stats
def first(mask):
    if mask.size == 0:
        return INF
    k = int(np.argmax(mask))
    return k if mask[k] else INF


def level_hit(h, l, po, lev):
    """Mask of bars that touch `lev`, approaching from the side `po` is on."""
    if po < lev:
        return h >= lev
    if po > lev:
        return l <= lev
    return np.ones_like(h, dtype=bool)


def win(m, a, b):
    return int(np.searchsorted(m, a, "left")), int(np.searchsorted(m, b, "left"))


def range_block(R, S, p, d, bwin, ewin, cps, min_bars, po=None, prev=None, prev_px=None, ext=True, adr=None):
    """Build a range over minutes bwin, count touches over ewin. Writes rows into R and sizes into S.
    Returns (RH, RL) or None."""
    m, h, l, c = d["m"], d["h"], d["l"], d["c"]
    if bwin is not None:
        i0, i1 = win(m, *bwin)
        if i1 - i0 < min_bars:
            return None
        RH, RL = float(h[i0:i1].max()), float(l[i0:i1].min())
    else:
        RH, RL = prev[0], prev[1]
        prev = None
    W = RH - RL
    j0, j1 = win(m, *ewin)
    if W <= 0 or j1 <= j0:
        return None
    if po is None:
        po = c[j0 - 1] if j0 > 0 else d["o"][0]
    S[p + "|width_pct"] = W / d["o"][0] * 100
    if adr:
        S[p + "|width_adr"] = W / d["o"][0] * 100 / adr
    he, le, me = h[j0:j1], l[j0:j1], m[j0:j1]
    tH = first(level_hit(he, le, po, RH))
    tL = first(level_hit(he, le, po, RL))
    pos = "in" if RL < po < RH else ("above" if po >= RH else "below")
    for cond in ("all", pos):
        R[f"{p}|touch_high|{cond}"] = float(tH < INF)
        R[f"{p}|touch_low|{cond}"] = float(tL < INF)
        R[f"{p}|touch_either|{cond}"] = float(min(tH, tL) < INF)
        R[f"{p}|touch_both|{cond}"] = float(max(tH, tL) < INF)
    tE = min(tH, tL)
    ext_hits = {}
    for cp in cps:
        if cp > ewin[0]:
            R[f"{p}|either_by_{cp:04d}|all"] = float(tE < INF and me[tE] < cp)
    if pos == "in":
        if tH < INF and tH < tL:
            R[f"{p}|low_after_high|in"] = float(tL < INF)
            R[f"{p}|other_after_first|in"] = float(tL < INF)
        elif tL < INF and tL < tH:
            R[f"{p}|high_after_low|in"] = float(tH < INF)
            R[f"{p}|other_after_first|in"] = float(tH < INF)
        if ext and tE < INF and tH != tL:
            up = tH < tL
            for k in (1.5, 2.0, 3.0):
                if up:
                    hit = he[tH:].max() >= RL + k * W
                else:
                    hit = le[tL:].min() <= RH - k * W
                R[f"{p}|ext{k:g}x_after_first|in"] = float(hit)
                ext_hits[k] = float(hit)
    if prev is not None and prev_px is not None:
        pin = "inPrev" if prev[1] < prev_px < prev[0] else "outPrev"
        R[f"{p}|touch_either|{pin}"] = float(tE < INF)
        R[f"{p}|touch_both|{pin}"] = float(max(tH, tL) < INF)
        if pin == "inPrev" and pos == "in" and tE < INF and tH != tL:
            R[f"{p}|other_after_first|inPrev"] = float(max(tH, tL) < INF)
        # A4 (2026-12-22): extension after the first break, split by where the session opened against yesterday's
        # range of the same kind ("opens inside the prior IB, the break is explosive").
        for k, hit in ext_hits.items():
            R[f"{p}|ext{k:g}x_after_first|{pin}"] = hit
    return RH, RL


def lines_block(R, d, w):
    """Group C: ladder lines (point-in-time widths, % of the session open)."""
    m, h, l, c = d["m"], d["h"], d["l"], d["c"]
    o0 = d["o"][0]
    hl = (h.max() - l.min()) / o0 * 100
    oc = abs(c[-1] - o0) / o0 * 100
    t = {}
    for side, sgn in (("OH", 1), ("OL", -1)):
        for q in (50, 75, 90):
            lev = o0 * (1 + sgn * w[f"{side.lower()}_p{q}"] / 100)
            t[side, q] = first(h >= lev) if sgn > 0 else first(l <= lev)
            R[f"C|{side}{q}|touch|all"] = float(t[side, q] < INF)
            if t[side, q] < INF:
                R[f"C|{side}{q}|close_back_inside|touched"] = float((c[-1] < lev) if sgn > 0 else (c[-1] > lev))
        for q1, q2 in ((50, 75), (75, 90)):
            if t[side, q1] < INF:
                R[f"C|{side}{q2}|touch|given_{side}{q1}"] = float(t[side, q2] < INF)
        if t[side, 50] < INF:
            hb = next(nm for a, b, nm in HOUR_BUCKETS if a <= m[t[side, 50]] < b)
            R[f"C|{side}75|touch|given_{side}50_at_{hb}"] = float(t[side, 75] < INF)
            lev = o0 * (1 + sgn * w[f"{side.lower()}_p50"] / 100)
            R[f"C|{side}50|close_back_inside|touched_at_{hb}"] = float((c[-1] < lev) if sgn > 0 else (c[-1] > lev))
            if m[t[side, 50]] < 360:
                R[f"C|{side}75|touch|given_{side}50_in_asia"] = float(t[side, 75] < INF)
    for a, b in (("OH", "OL"), ("OL", "OH")):
        if t[a, 50] < INF and not (t[b, 50] <= t[a, 50]):
            R[f"C|{b}50|touch|after_{a}50_first"] = float(t[b, 50] < INF)
    for q in (50, 75, 90):
        R[f"C|HL{q}|reach|all"] = float(hl >= w[f"hl_p{q}"])
        R[f"C|OC{q}|reach|all"] = float(oc >= w[f"oc_p{q}"])
    # Group D: day so far
    for cp, nm in D_CPS:
        k = int(np.searchsorted(m, cp, "left"))
        if k == 0 or k >= len(m):
            continue
        Hs, Ls = h[:k].max(), l[:k].min()
        used = (Hs - Ls) / o0 * 100 / w["hl_p50"]
        bk = next(n for a, b, n in D_BUCKETS if a <= used < b)
        R[f"D|{nm}|new_high_or_low|used_{bk}"] = float(h[k:].max() > Hs or l[k:].min() < Ls)
        R[f"D|{nm}|HL75_reach|used_{bk}"] = float(hl >= w["hl_p75"])
        R[f"D|{nm}|HL90_reach|used_{bk}"] = float(hl >= w["hl_p90"])
    return hl


def asia_block(R, d, rhl, qs, w):
    """Group B: Asia interaction by Asia-size tercile (point-in-time thresholds from real history)."""
    if rhl is None or qs is None:
        return
    RH, RL = rhl
    o0 = d["o"][0]
    width = (RH - RL) / o0 * 100
    bk = "small" if width < qs[0] else ("large" if width >= qs[1] else "mid")
    m, h, l = d["m"], d["h"], d["l"]
    j0 = int(np.searchsorted(m, 360, "left"))
    if j0 >= len(m):
        return
    he, le = h[j0:], l[j0:]
    tH, tL = first(he >= RH), first(le <= RL)
    for cond in ("all", bk):
        R[f"B|asia|both_sides_after_0600|{cond}"] = float(max(tH, tL) < INF)
        R[f"B|asia|extreme_holds_as_day_extreme|{cond}"] = float(he.max() <= RH or le.min() >= RL)
        tE = min(tH, tL)
        if tE < INF:
            mid = (RH + RL) / 2
            R[f"B|asia|mid_revisit_after_first_break|{cond}"] = float(np.any((le[tE:] <= mid) & (he[tE:] >= mid)))
        if w is not None:
            hl = (h.max() - l.min()) / o0 * 100
            R[f"B|asia|day_HL50_reach|{cond}"] = float(hl >= w["hl_p50"])
            R[f"B|asia|day_HL75_reach|{cond}"] = float(hl >= w["hl_p75"])


def stats_L(d, cls, ctx):
    """All frame-L statistics for one path. ctx holds the fixed (real, point-in-time) externals."""
    R, S = {}, {}
    adr = ctx.get("adr")
    j6 = int(np.searchsorted(d["m"], 360, "left"))
    px0600 = (d["c"][j6 - 1] if j6 > 0 else d["o"][0]) if j6 < len(d["m"]) else None
    asia = range_block(R, S, "ASIA", d, (0, 360), (360, 1320), CPS_L, 120, prev=ctx.get("prev_asia"),
                       prev_px=px0600, adr=adr)
    if ctx.get("prev_day") is not None:
        pdh, pdl, pdc = ctx["prev_day"]
        range_block(R, S, "PD", d, None, (0, 1320), CPS_L, 0, po=d["o"][0], prev=(pdh, pdl), ext=False)
        R["PD|touch_prior_close|all"] = float(level_hit(d["h"], d["l"], d["o"][0], pdc).any())
    if cls in ("FX", "GOLD"):
        px0800 = None
        k = int(np.searchsorted(d["m"], 480, "left"))
        if 0 < k < len(d["m"]):
            px0800 = d["o"][k]
        range_block(R, S, "LON_IB", d, (480, 540), (540, 1320), CPS_L, 24, prev=ctx.get("prev_lonib"),
                    prev_px=px0800, adr=adr)
        nyib = 480 - d["nyoff"]
        range_block(R, S, "NY_IB", d, (nyib, nyib + 60), (nyib + 60, 1320), CPS_L, 24, prev=ctx.get("prev_nyib"),
                    prev_px=None, adr=adr)
        for k_ in (5, 15, 30):
            range_block(R, S, f"LON_OR{k_}", d, (480, 480 + k_), (480 + k_, 1320), CPS_L, max(3, k_ // 2), adr=adr)
    if cls == "EUIDX":
        range_block(R, S, "PRECASH", d, (0, 480), (480, 990), CPS_E, 30, adr=adr)
        px0800 = None
        k = int(np.searchsorted(d["m"], 480, "left"))
        if 0 < k < len(d["m"]):
            px0800 = d["o"][k]
        range_block(R, S, "CASH_IB", d, (480, 540), (540, 990), CPS_E, 24, prev=ctx.get("prev_cashib"),
                    prev_px=px0800, adr=adr)
        for k_ in (5, 15, 30):
            range_block(R, S, f"CASH_OR{k_}", d, (480, 480 + k_), (480 + k_, 990), CPS_E, max(3, k_ // 2), adr=adr)
        if ctx.get("prev_cash") is not None and px0800 is not None:
            ph, pl, pc_ = ctx["prev_cash"]
            range_block(R, S, "CASH_PD", d, None, (480, 990), CPS_E, 0, po=px0800, prev=(ph, pl), ext=False)
            j0, j1 = win(d["m"], 480, 990)
            R["CASH_PD|touch_prior_close|all"] = float(level_hit(d["h"][j0:j1], d["l"][j0:j1], px0800, pc_).any())
    if ctx.get("lines") is not None:
        lines_block(R, d, ctx["lines"])
    asia_block(R, d, asia, ctx.get("asia_q"), ctx.get("lines"))
    return R, S


def stats_U(d, ctx):
    R, S = {}, {}
    adr = ctx.get("adr")
    k = int(np.searchsorted(d["m"], 930, "left"))
    if k >= len(d["m"]):
        return R, S
    rth_open = d["o"][k]
    range_block(R, S, "GLOBEX", d, (0, 930), (930, 1320), CPS_U, 200, po=rth_open, prev=ctx.get("prev_globex"),
                prev_px=rth_open, adr=adr)
    range_block(R, S, "RTH_IB", d, (930, 990), (990, 1320), CPS_U, 30, prev=ctx.get("prev_rthib"),
                prev_px=rth_open, adr=adr)
    for k_ in (5, 15, 30):
        range_block(R, S, f"RTH_OR{k_}", d, (930, 930 + k_), (930 + k_, 1320), CPS_U, max(3, k_ // 2), adr=adr)
    if ctx.get("prev_rth") is not None:
        ph, pl, pc_ = ctx["prev_rth"]
        range_block(R, S, "RTH_PD", d, None, (930, 1320), CPS_U, 0, po=rth_open, prev=(ph, pl), ext=False)
        R["RTH_PD|touch_prior_close|all"] = float(level_hit(d["h"][k:], d["l"][k:], rth_open, pc_).any())
        if rth_open > ph:
            R["RTH_PD|gap_above_PDH_back_to_PDH|above"] = float((d["l"][k:] <= ph).any())
        elif rth_open < pl:
            R["RTH_PD|gap_below_PDL_back_to_PDL|below"] = float((d["h"][k:] >= pl).any())
    S["RTH|day_range_pct"] = (d["h"][k:].max() - d["l"][k:].min()) / rth_open * 100
    return R, S


def hilo(d, a, b):
    i0, i1 = win(d["m"], a, b)
    if i1 - i0 < 10:
        return None
    return float(d["h"][i0:i1].max()), float(d["l"][i0:i1].min()), float(d["c"][i1 - 1])


# ----------------------------------------------------------------------------------------------- per-instrument run
def pit_rank_terciles(x, look=250, min_hist=120):
    """Point-in-time tercile thresholds and tercile label of x[i] vs x[i-look:i]."""
    q, lab = [None] * len(x), [None] * len(x)
    for i in range(len(x)):
        hist = x[max(0, i - look):i]
        hist = hist[np.isfinite(hist)]
        if len(hist) >= min_hist:
            q[i] = (np.quantile(hist, 1 / 3), np.quantile(hist, 2 / 3))
            if np.isfinite(x[i]):
                lab[i] = 0 if x[i] < q[i][0] else (2 if x[i] >= q[i][1] else 1)
    return q, lab


def run_frame(days, frame, cls, lines_by_date, rng, log):
    prof = slot_profile(days)
    nd = len(days)
    hl = np.array([(d["h"].max() - d["l"].min()) / d["o"][0] * 100 for d in days])
    adr = np.full(nd, np.nan)
    for i in range(20, nd):
        adr[i] = np.median(hl[i - 20:i])
    _, regime = pit_rank_terciles(adr)
    asia_w = np.full(nd, np.nan)
    if frame == "L":
        for i, d in enumerate(days):
            i0, i1 = win(d["m"], 0, 360)
            if i1 - i0 >= 120:
                asia_w[i] = (d["h"][i0:i1].max() - d["l"][i0:i1].min()) / d["o"][0] * 100
    asia_q, _ = pit_rank_terciles(asia_w)
    real, nulls, sizes = [], [], []
    matched = 0
    odiff = []
    hl_ratio = []
    for i, d in enumerate(days):
        ctx = {"adr": adr[i] if np.isfinite(adr[i]) else None}
        if i > 0:
            p = days[i - 1]
            if frame == "L":
                ctx["prev_day"] = (float(p["h"].max()), float(p["l"].min()), float(p["c"][-1]))
                for nm, (a, b) in (("prev_asia", (0, 360)), ("prev_lonib", (480, 540)), ("prev_cashib", (480, 540))):
                    r = hilo(p, a, b)
                    ctx[nm] = r[:2] if r else None
                nyib = 480 - p["nyoff"]
                r = hilo(p, nyib, nyib + 60)
                ctx["prev_nyib"] = r[:2] if r else None
                ctx["prev_cash"] = hilo(p, 480, 990)
            else:
                ctx["prev_rth"] = hilo(p, 930, 1320)
                r = hilo(p, 0, 930)
                ctx["prev_globex"] = r[:2] if r else None
                r = hilo(p, 930, 990)
                ctx["prev_rthib"] = r[:2] if r else None
        if frame == "L":
            w = lines_by_date.get(d["date"])
            if w is not None:
                matched += 1
                odiff.append(abs(w.get("open", d["o"][0]) / d["o"][0] - 1))
            ctx["lines"] = w
            ctx["asia_q"] = asia_q[i]
            fn = lambda dd: stats_L(dd, cls, ctx)  # noqa: E731
        else:
            fn = lambda dd: stats_U(dd, ctx)  # noqa: E731
        R, S = fn(d)
        real.append(R)
        sizes.append(S)
        nl = []
        for _ in range(NSH):
            dn = shuffle(d, prof, rng)
            nl.append(fn(dn)[0])
            hl_ratio.append((dn["h"].max() - dn["l"].min()) / max(d["h"].max() - d["l"].min(), 1e-12))
        nulls.append(nl)
    if frame == "L":
        log(f"  frame L: {nd} sessions, lines matched {matched}/{nd} ({matched / max(nd, 1):.0%}), open vs forecast_history median |diff| {np.median(odiff) if odiff else float('nan'):.2e}, p99 {np.quantile(odiff, .99) if odiff else float('nan'):.2e}")
    else:
        log(f"  frame U: {nd} sessions")
    log(f"  frame {frame}: null/real day range ratio median {np.median(hl_ratio):.3f}")
    return dict(null_hl_ratio=float(np.median(hl_ratio)), days=[d["date"] for d in days], real=real, nulls=nulls, sizes=sizes, regime=regime, hl=hl, adr=adr)


def bh(p):
    p = np.asarray(p, float)
    n = len(p)
    if n == 0:
        return p
    o = np.argsort(p)
    q = p[o] * n / np.arange(1, n + 1)
    q = np.minimum.accumulate(q[::-1])[::-1]
    out = np.empty(n)
    out[o] = np.minimum(q, 1)
    return out


def boot_weights(nd, rng):
    nb = int(np.ceil(nd / BLOCK))
    W = np.zeros((B, nd), dtype=np.float32)
    starts = rng.integers(0, max(1, nd - BLOCK + 1), size=(B, nb))
    for b in range(B):
        idx = (starts[b][:, None] + np.arange(BLOCK)[None, :]).ravel()[:nd]
        np.add.at(W[b], idx, 1)
    return W


def aggregate(res, rng):
    nd = len(res["days"])
    keys = sorted({k for R in res["real"] for k in R} | {k for N in res["nulls"] for R in N for k in R})
    W = boot_weights(nd, rng)
    half = np.arange(nd) < nd // 2
    reg = np.array([-1 if r is None else r for r in res["regime"]])
    rows = []
    for k in keys:
        rv = np.array([R.get(k, np.nan) for R in res["real"]])
        nv = np.array([[N[s].get(k, np.nan) for N in res["nulls"]] for s in range(NSH)])
        rok, nok = np.isfinite(rv), np.isfinite(nv)
        n = int(rok.sum())
        if n == 0:
            continue
        rate = float(np.nanmean(rv))
        nrate = float(np.nanmean(nv)) if nok.any() else float("nan")
        r0, n0 = np.where(rok, rv, 0), np.where(nok, nv, 0)
        rb = (W @ r0) / np.maximum(W @ rok, 1e-9)
        nb_ = (W @ n0.sum(0)) / np.maximum(W @ nok.sum(0), 1e-9)
        diff = rb - nb_
        gap = rate - nrate
        p = 2 * min((diff <= 0).mean(), (diff >= 0).mean())
        p = max(p, 1.0 / B)
        hs = []
        for msk in (half, ~half):
            a = rv[msk & rok]
            bnull = nv[:, msk][nok[:, msk]]
            hs.append(float(np.mean(a) - np.mean(bnull)) if len(a) and len(bnull) else None)
        regs = []
        for g in (0, 1, 2):
            a = rv[(reg == g) & rok]
            regs.append([float(a.mean()) if len(a) else None, int(len(a))])
        parts = k.split("|")
        rows.append(dict(key=k, range=parts[0], stat="|".join(parts[1:-1]), cond=parts[-1], n=n, rate=rate,
                         null=nrate, n_null=int(nok.sum()), gap=gap,
                         ci=[float(np.quantile(diff, 0.025)), float(np.quantile(diff, 0.975))], p=float(p),
                         h1=hs[0], h2=hs[1], regime=regs))
    q = bh([r["p"] for r in rows])
    for r, qq in zip(rows, q):
        r["q"] = float(qq)
        g = r["gap"]
        if not np.isfinite(g):
            r["label"] = "NO_NULL"
        elif r["n"] < MIN_N:
            r["label"] = "SMALL_N"
        elif abs(g) <= 0.03:
            r["label"] = "STRUCTURAL"
        elif (abs(g) >= 0.05 and (r["ci"][0] > 0 or r["ci"][1] < 0) and qq <= 0.10 and r["h1"] is not None
              and r["h2"] is not None and np.sign(r["h1"]) == np.sign(g) == np.sign(r["h2"])
              and abs(r["h1"]) >= 0.03 and abs(r["h2"]) >= 0.03):
            r["label"] = "INFORMATIVE"
        else:
            r["label"] = "BETWEEN"
    return rows


def size_summary(res):
    out = {}
    keys = sorted({k for S in res["sizes"] for k in S})
    for k in keys:
        v = np.array([S[k] for S in res["sizes"] if k in S and np.isfinite(S[k])])
        if len(v) < 20:
            continue
        out[k] = dict(n=int(len(v)), mean=float(v.mean()), sd=float(v.std(ddof=1)),
                      p25=float(np.quantile(v, .25)), p50=float(np.quantile(v, .5)),
                      p75=float(np.quantile(v, .75)), p90=float(np.quantile(v, .9)),
                      last250_p50=float(np.median(v[-250:])))
    hl = res["hl"][np.isfinite(res["hl"])]
    out["DAY|hl_pct"] = dict(n=int(len(hl)), mean=float(hl.mean()), sd=float(hl.std(ddof=1)),
                             p25=float(np.quantile(hl, .25)), p50=float(np.quantile(hl, .5)),
                             p75=float(np.quantile(hl, .75)), p90=float(np.quantile(hl, .9)),
                             last250_p50=float(np.median(hl[-250:])))
    return out


def load_lines(fh_name):
    p = os.path.join(FH, fh_name + ".csv")
    if not os.path.exists(p):
        return {}
    df = pd.read_csv(p)
    cols = [f"pit_{a}_p{q}" for a in ("oh", "ol", "hl", "oc") for q in (50, 75, 90)]
    df = df.dropna(subset=cols)
    out = {}
    for r in df[["date"] + cols].itertuples(index=False):
        out[r[0]] = {c[4:]: float(v) for c, v in zip(cols, r[1:])}
    for r in pd.read_csv(p, usecols=["date", "open"]).itertuples(index=False):
        if r[0] in out:
            out[r[0]]["open"] = float(r[1])
    return out


def run_one(args):
    inst, quick = args
    t0 = time.time()
    path, fh_name, cls = INSTR[inst]
    lines = []
    log = lines.append
    rng = np.random.default_rng([SEED, sum(map(ord, inst))])
    df = load_m1(path)
    log(f"{inst}: {len(df):,} M1 bars {df.index[0]} -> {df.index[-1]}")
    out = dict(inst=inst, cls=cls, seed=SEED, slot=SLOT, nsh=NSH, B=B, block=BLOCK, frames={})
    lines_by_date = load_lines(fh_name)
    frames = ["L"] + (["U"] if cls == "USIDX" else [])
    for fr in frames:
        days = build_days(df, fr)
        if quick:
            days = days[-400:]
        res = run_frame(days, fr, cls, lines_by_date, rng, log)
        out["frames"][fr] = dict(sessions=len(days), first=res["days"][0], last=res["days"][-1],
                                 null_hl_ratio=res["null_hl_ratio"],
                                 rows=aggregate(res, rng), sizes=size_summary(res))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{inst}{'_quick' if quick else ''}.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    log(f"{inst}: done in {time.time() - t0:.0f}s")
    return "\n".join(lines)


if __name__ == "__main__":
    argv = sys.argv[1:]
    quick = "--quick" in argv
    names = [a.upper() for a in argv if not a.startswith("--")] or list(INSTR)
    workers = int(os.environ.get("MS_WORKERS", "6"))
    jobs = [(n, quick) for n in names]
    if len(jobs) == 1:
        print(run_one(jobs[0]), flush=True)
    else:
        with Pool(min(workers, len(jobs))) as pool:
            for msg in pool.imap_unordered(run_one, jobs):
                print(msg, flush=True)
