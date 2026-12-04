"""S1: earning from size alone on calm days, "range completion" bracket (book section 28, owner go 2026-12-04).
Market finding, exploratory.

From the London-midnight open (forecast_history open): buy stop at open + b*sigma, sell stop at open - b*sigma, live
00:05-16:00 London; first fill wins. Target = the price that makes the day's range equal the HL p50 line (long: day's
low so far + HL p50 * open; short: day's high so far - HL p50 * open), fixed at the fill; a target already inside the
fill = no trade. Stop: the other trigger ("other"), or 0.5 / 1 sigma from the entry. Out at 20:00 London (last bid /
ask close). sigma = pit_sig_daily (% of the open).
Fills on real bid/ask (data/m1_bidask, then data/m1_forward): buy stop fills when the ASK high reaches it, at the
trigger or the ask open if it opened beyond; sell stop on the BID low. Long exits on the BID, short on the ASK.
Pessimistic (headline): both triggers in one minute = filled and stopped; in the fill minute only the stop can hit;
stop before target inside a minute. Optimistic: in the fill minute nothing exits; target before stop inside a minute.
R = net move / risk (entry to stop); also bp of price.
Regime (C.OG ATR(14) percentile, yesterday's close, from r1_residuals.frame). Walk-forward: the design with the best
mean pessimistic R on calm days of the 3 years before each 6-month block, traded on calm days of the block.

    python scripts/vol-term-structure/s1_calm_range.py [INSTR ...]
"""
import itertools
import json
import sys

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

import i1_intraday_momentum as I1
import layers as LY
import r1_residuals as R1

BS = (0.10, 0.25, 0.50)
STOPS = ("other", 0.5, 1.0)
T_ON, T_OFF, T_EXIT = 5, 960, 1200          # London minutes: 00:05, 16:00, 20:00
RNG = np.random.default_rng(20261204)
TABLES = R1.TABLES                      # tables/ (Forecast base) or tables_qlike/ (VTS_BASE=qlike)


def grids(a):
    lt = a.index.tz_convert("Europe/London")
    day = pd.DatetimeIndex(lt.date)
    mod = lt.hour * 60 + lt.minute
    keep = (day.dayofweek < 5) & (mod < 1320)
    a, day, mod = a[keep], day[keep], mod[keep]
    days, di = np.unique(day.values, return_inverse=True)
    G = {}
    for c in ("bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c"):
        g = np.full((len(days), 1320), np.nan)
        g[di, mod] = a[c].to_numpy(float)
        G[c] = g
    return pd.DatetimeIndex(days), G


def first(mask, start=0):
    """index of the first True at or after start, else -1."""
    m = mask[start:]
    i = int(np.argmax(m)) if m.size and m.any() else -1
    return start + i if i >= 0 else -1


def one_day(g, op, sig, hl50, b, stop):
    """one day, one design -> (side, R_pess, R_opt, bp_pess, bp_opt) or None."""
    up, dn = op + b * sig, op - b * sig
    ah, bl = g["ask_h"], g["bid_l"]
    win = np.zeros(1320, bool)
    win[T_ON:T_OFF] = True
    iu = first((np.nan_to_num(ah, nan=-np.inf) >= up) & win)
    idn = first((np.nan_to_num(bl, nan=np.inf) <= dn) & win)
    if iu < 0 and idn < 0:
        return None
    both = iu >= 0 and iu == idn
    if iu >= 0 and (idn < 0 or iu < idn or both):
        side, t = 1, iu
        entry = max(up, g["ask_o"][t]) if np.isfinite(g["ask_o"][t]) else up
    else:
        side, t = -1, idn
        entry = min(dn, g["bid_o"][t]) if np.isfinite(g["bid_o"][t]) else dn
    # range so far (mid of bid/ask highs/lows up to and including the fill minute)
    mid_h = np.nanmax((g["bid_h"][:t + 1] + g["ask_h"][:t + 1]) / 2)
    mid_l = np.nanmin((g["bid_l"][:t + 1] + g["ask_l"][:t + 1]) / 2)
    if side > 0:
        tgt = mid_l + hl50 * op
        st = dn if stop == "other" else entry - stop * sig
        if tgt <= entry:
            return None
        hitS = np.nan_to_num(g["bid_l"], nan=np.inf) <= st
        hitT = np.nan_to_num(g["bid_h"], nan=-np.inf) >= tgt
        ex_o, ex_c = g["bid_o"], g["bid_c"]
    else:
        tgt = mid_h - hl50 * op
        st = up if stop == "other" else entry + stop * sig
        if tgt >= entry:
            return None
        hitS = np.nan_to_num(g["ask_h"], nan=-np.inf) >= st
        hitT = np.nan_to_num(g["ask_l"], nan=np.inf) <= tgt
        ex_o, ex_c = g["ask_o"], g["ask_c"]
    risk = abs(entry - st)
    if risk <= 0:
        return None
    last = np.where(np.isfinite(ex_c[:T_EXIT]))[0]
    last = last[-1] if len(last) else t

    def settle(pess):
        if pess and (both or hitS[t]):
            return st if not both else st
        s0 = t + 1
        iS, iT = first(hitS[:T_EXIT], s0), first(hitT[:T_EXIT], s0)
        if not pess and hitT[t] and not both:
            iT = t
        if iS < 0 and iT < 0:
            return ex_c[last]
        if iT < 0 or (iS >= 0 and (iS < iT or (iS == iT and pess))):
            o = ex_o[iS]
            return (min(st, o) if side > 0 else max(st, o)) if np.isfinite(o) else st
        return tgt
    out = [side]
    xs = [settle(True), settle(False)]
    out += [side * (x - entry) / risk for x in xs]
    out += [side * (x - entry) / entry * 1e4 for x in xs]
    return out


def boot(v):
    v = np.asarray(v, float)
    v = v[np.isfinite(v)]
    if len(v) < 30:
        return None if len(v) == 0 else [round(float(v.mean()), 3), None, None, int(len(v))]
    bs = v[RNG.integers(0, len(v), (2000, len(v)))].mean(1)
    return [round(float(v.mean()), 3), round(float(np.percentile(bs, 2.5)), 3), round(float(np.percentile(bs, 97.5)), 3), int(len(v))]


def run(inst):
    a, seam = I1.load(inst, ("bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c"))
    days, G = grids(a)
    del a
    f = R1.frame(inst).set_index("date").reindex(days)
    op = f["open"].to_numpy()
    sig = f["pit_sig_daily"].to_numpy() / 100 * op
    hl50 = f["pit_hl_p50"].to_numpy() / 100
    reg = f["regime"].to_numpy()
    designs = list(itertools.product(BS, STOPS))
    T = {}
    for b, s in designs:
        rows = np.full((len(days), 5), np.nan)
        for i in range(len(days)):
            if not (np.isfinite(op[i]) and np.isfinite(sig[i]) and np.isfinite(hl50[i])) or reg[i] < 0:
                continue
            g = {k: v[i] for k, v in G.items()}
            r = one_day(g, op[i], sig[i], hl50[i], b, s)
            if r is not None:
                rows[i] = r
        T[(b, s)] = rows
    yrs = days.year
    half1 = days < pd.Timestamp("2023-01-01")
    res = {"instrument": inst, "label": "S1 calm-day range completion bracket, market finding, exploratory",
           "data": [str(days.min().date()), str(days.max().date())], "seam": seam, "designs": {}}
    for (b, s), rows in T.items():
        key = f"b{b}_stop{s}"
        d = {}
        for k, nm in enumerate(R1.BANDS):
            m = (reg == k) & np.isfinite(rows[:, 1])
            d[nm] = {"trades": int(m.sum()), "R_pess": boot(rows[m, 1]), "R_opt": boot(rows[m, 2]), "bp_pess": boot(rows[m, 3]),
                     "win_pess": round(float((rows[m, 1] > 0).mean()), 3) if m.any() else None,
                     "R_pess_2018_22": boot(rows[m & half1 & (yrs >= 2018), 1]), "R_pess_2023_26": boot(rows[m & ~half1, 1])}
        res["designs"][key] = d
    # walk-forward on calm days
    picks, wf = {}, np.full(len(days), np.nan)
    wfo = np.full(len(days), np.nan)
    for s0, e0 in LY.blocks(days.max()):
        cal = (days >= s0 - pd.DateOffset(years=3)) & (days < s0) & (reg == 0)
        te = (days >= s0) & (days < e0) & (reg == 0)
        sc = {k: np.nanmean(v[cal, 1]) for k, v in T.items() if np.isfinite(v[cal, 1]).sum() >= 30}
        if not sc or not te.any():
            continue
        best = max(sc, key=sc.get)
        picks[str(s0.date())] = f"b{best[0]}_stop{best[1]}"
        wf[te] = T[best][te, 1]
        wfo[te] = T[best][te, 2]
    blk = []
    for s0, e0 in LY.blocks(days.max()):
        k = (days >= s0) & (days < e0) & np.isfinite(wf)
        if k.sum() >= 5:
            blk.append(round(float(np.nansum(wf[k])), 2))
    res["walk_forward_calm"] = {"picks": picks, "R_pess": boot(wf), "R_opt": boot(wfo), "blocks_positive": f"{sum(x > 0 for x in blk)}/{len(blk)}", "blocks_sumR": blk}
    TABLES.mkdir(parents=True, exist_ok=True)
    (TABLES / f"s1_calm_range_{inst}.json").write_text(json.dumps(res, indent=1), encoding="utf-8")
    print(f"{inst} {res['data']}", flush=True)
    for key, d in res["designs"].items():
        print(f"   {key:16s} " + " | ".join(f"{nm} n{v['trades']} R {v['R_pess'] and v['R_pess'][:3]} opt {v['R_opt'] and v['R_opt'][0]}" for nm, v in d.items()), flush=True)
    w = res["walk_forward_calm"]
    print(f"   walk-forward calm: R pess {w['R_pess']} opt {w['R_opt']} blocks+ {w['blocks_positive']} picks {set(w['picks'].values())}", flush=True)
    return res


if __name__ == "__main__":
    for n in (sys.argv[1:] or ["GOLD", "NQ", "EURUSD", "GBPUSD"]):
        run(n)
