"""market-stats playbook (prereg A3, descriptive): the numbers a statistical trader trades from, per range and market.

Per range: touch rates with adverse move before the touch and time of touch, the break-and-return / continuation path,
a clock table every 30 minutes (what is still to come given what has happened), weekday and US event-day splits, the
last-250-session rate, the "overnight high taken -> low ~2%" claim under several definitions, and fixed trade templates in
R after costs (honest and optimistic fill bounds). Every rate has the 1-minute vol-clock null beside it.

    python scripts/market-stats/playbook.py            # all 34, 6 workers, below-normal priority
    python scripts/market-stats/playbook.py EURUSD NQ  # some
    python scripts/market-stats/playbook.py --quick NQ # last 400 sessions
Then: python scripts/market-stats/playbook_summarise.py
"""
import json
import os
import sys
import time
from multiprocessing import Pool

os.environ["MS_SLOT"] = "1"           # the A2 null: 1-minute vol-clock slots
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np                    # noqa: E402
import pandas as pd                   # noqa: E402
import run as base                    # noqa: E402
from run import INF, first, level_hit, win, hilo   # noqa: E402

SEED = base.SEED
NSH = 2
BLOCK = 20
BOOT = 500
STEP = 30
OUT = os.path.join(base.REPO, "analysis", "output", "market-stats", "playbook")
SPREADS = os.path.join(base.REPO, "analysis", "output", "market-stats", "spread_profile_2026-12-12.json")

# round-trip cost in % of price where no measured spread exists (estimates; OANDA CFD typical quotes, Dec 2026)
COST_EST_PCT = {"NQ": 0.0068, "SPX500": 0.008, "US30": 0.006, "US2000": 0.013, "DE30": 0.007, "UK100": 0.012,
                "GOLD": 0.0225}
USED_B = [(0, .4, "<0.4"), (.4, .6, "0.4-0.6"), (.6, .8, "0.6-0.8"), (.8, 1.0, "0.8-1.0"), (1.0, 1.3, "1.0-1.3"),
          (1.3, 99, ">=1.3")]
FADE = [("mid", .5, k) for k in (.25, .5, 1.0)] + [("other", 1.0, k) for k in (.25, .5, 1.0)]
BREAK = [(0.5, .25), (0.5, .5), (1.0, .5), (1.0, 1.0)]       # (target beyond, stop back inside)


# ----------------------------------------------------------------------------------------------- definitions
def specs(frame, cls):
    """(name, build window or None, eval window, po rule, min bars, prev window for prior-range specs)."""
    if frame == "U":
        return [("GLOBEX", (0, 930), (930, 1320), "at930", 200, None),
                ("RTH_IB", (930, 990), (990, 1320), "pre", 30, None),
                ("RTH_OR15", (930, 945), (945, 1320), "pre", 8, None),
                ("RTH_PD", None, (930, 1320), "at930", 0, (930, 1320))]
    s = [("ASIA", (0, 360), (360, 1320), "pre", 120, None),
         ("PD", None, (0, 1320), "at0", 0, (0, 1320))]
    if cls in ("FX", "GOLD"):
        s += [("LON_IB", (480, 540), (540, 1320), "pre", 24, None),
              ("NY_IB", "ny", (None, 1320), "pre", 24, None)]
    if cls == "EUIDX":
        s += [("PRECASH", (0, 480), (480, 990), "at480", 30, None),
              ("CASH_IB", (480, 540), (540, 990), "pre", 24, None),
              ("CASH_PD", None, (480, 990), "at480", 0, (480, 990))]
    return s


def clock_ts(a, b):
    t0 = (a // STEP + 1) * STEP
    return list(range(t0, b, STEP))


# ----------------------------------------------------------------------------------------------- trade simulation
def sim(o, h, l, c, t, direction, entry, target, stop):
    """One trade entered on bar t (eval-slice index). Returns (R honest, R optimistic). R = 1 at the stop distance.
    honest: stop counts from the entry bar, target from the next bar, a bar with both is a loss.
    optimistic: target counts from the entry bar, stop from the next bar, a bar with both is a win."""
    risk = abs(entry - stop)
    if risk <= 0:
        return None
    rw = abs(target - entry) / risk
    if direction > 0:
        sm, tm = l[t:] <= stop, h[t:] >= target
    else:
        sm, tm = h[t:] >= stop, l[t:] <= target
    out, code = [], 0
    for honest in (True, False):
        if honest:
            s = first(sm)
            g = first(tm[1:])
            g = g + 1 if g < INF else INF
            if s < INF and s <= g:
                out.append(-1.0)
                code = -1
                continue
        else:
            g = first(tm)
            s = first(sm[1:])
            s = s + 1 if s < INF else INF
            if g < INF and g <= s:
                out.append(rw)
                continue
            if s < INF:
                out.append(-1.0)
                continue
        if g < INF:
            out.append(rw)
            if honest:
                code = 1
        else:
            out.append(direction * (c[-1] - entry) / risk)
    return out[0], out[1], code


# ----------------------------------------------------------------------------------------------- one range on one path
def range_obs(d, name, RH, RL, ew, po_rule, cost_pct, R, D, T, K):
    m, o, h, l, c = d["m"], d["o"], d["h"], d["l"], d["c"]
    j0, j1 = win(m, *ew)
    W = RH - RL
    if W <= 0 or j1 - j0 < 10:
        return
    if po_rule == "pre":
        po = c[j0 - 1] if j0 > 0 else o[0]
    else:
        po = o[j0]
    oe, he, le, ce, me = o[j0:j1], h[j0:j1], l[j0:j1], c[j0:j1], m[j0:j1]
    tH, tL = first(level_hit(he, le, po, RH)), first(level_hit(he, le, po, RL))
    pos = "in" if RL < po < RH else ("above" if po >= RH else "below")
    p = name
    for side, tt, lev in (("high", tH, RH), ("low", tL, RL)):
        for cond in ("all", pos):
            R[f"{p}|touch_{side}|{cond}"] = float(tt < INF)
        if tt < INF:
            # adverse move before the touch (range units): how far price went the other way from po first
            adv = (po - le[:tt + 1].min()) if lev >= po else (he[:tt + 1].max() - po)
            D[f"{p}|touch_{side}|{pos}|adverse_W"] = max(adv, 0.0) / W
            D[f"{p}|touch_{side}|{pos}|time"] = float(me[tt])
    for cond in ("all", pos):
        R[f"{p}|touch_either|{cond}"] = float(min(tH, tL) < INF)
        R[f"{p}|touch_both|{cond}"] = float(max(tH, tL) < INF)
    tE = min(tH, tL)
    if tE < INF:
        D[f"{p}|touch_either|{pos}|time"] = float(me[tE])
    if pos != "in":
        return
    # ---- after the first break (opened inside)
    if tE < INF and tH != tL:
        up = tH < tL
        t, tO = (tH, tL) if up else (tL, tH)
        brk, oth = (RH, RL) if up else (RL, RH)
        sg = 1 if up else -1
        R[f"{p}|other_after_first|in"] = float(tO < INF)
        R[f"{p}|other_after_first_{'high' if up else 'low'}|in"] = float(tO < INF)
        end = tO if tO < INF else len(he) - 1
        ext = (he[t:end + 1].max() - brk) if up else (brk - le[t:end + 1].min())
        D[f"{p}|other_after_first|in|ext_before_W"] = max(ext, 0.0) / W
        if tO < INF:
            D[f"{p}|other_after_first|in|ext_before_W_hit"] = max(ext, 0.0) / W
            D[f"{p}|other_after_first|in|time"] = float(me[tO])
        for k in (0.5, 1.0):
            lev = brk + sg * k * W
            R[f"{p}|beyond_{k:g}W_after_first|in"] = float((he[t:] >= lev).any() if up else (le[t:] <= lev).any())
        mid = (RH + RL) / 2
        R[f"{p}|mid_after_first|in"] = float(((le[t + 1:] <= mid) & (he[t + 1:] >= mid)).any() if t + 1 < len(he) else 0.0)
        # trade templates, one per day, at the first break
        for tgt, tdist, k in FADE:
            stop = brk + sg * k * W
            target = brk - sg * tdist * W
            r = sim(oe, he, le, ce, t, -sg, brk, target, stop)
            if r:
                T[f"{p}|FADE_{tgt}_s{k:g}"] = (r[0], r[1], cost_pct / (abs(brk - stop) / brk * 100), r[2])
        for tb, sb in BREAK:
            entry = max(brk, oe[t]) if up else min(brk, oe[t])
            target = brk + sg * tb * W
            stop = brk - sg * sb * W
            r = sim(oe, he, le, ce, t, sg, entry, target, stop)
            if r:
                T[f"{p}|BREAK_t{tb:g}_s{sb:g}"] = (r[0], r[1], cost_pct / (abs(entry - stop) / entry * 100), r[2])
    # ---- range clock: every 30 minutes, the state so far and what came later
    pmax, pmin = np.maximum.accumulate(he), np.minimum.accumulate(le)
    smax = np.maximum.accumulate(he[::-1])[::-1]
    smin = np.minimum.accumulate(le[::-1])[::-1]
    for ts in clock_ts(ew[0], ew[1]):
        k = int(np.searchsorted(me, ts, "left"))
        if k <= 0 or k >= len(me):
            continue
        hT, lT = tH < k, tL < k
        if hT and lT:
            continue
        if not hT and not lT:
            st = "none_up" if ce[k - 1] >= (RH + RL) / 2 else "none_dn"
            K[f"{p}|{ts}|{st}"] = (float(tH < INF), float(tL < INF))
        elif hT:
            K[f"{p}|{ts}|high"] = (float(tL < INF), float(smax[k] > pmax[k - 1]))
        else:
            K[f"{p}|{ts}|low"] = (float(tH < INF), float(smin[k] < pmin[k - 1]))


def day_clock(d, a, b, adr_pct, tag, K):
    """Day clock: at each 30 minutes, the range so far in ADR units and where price sits; what came later."""
    if not adr_pct or not np.isfinite(adr_pct):
        return
    m = d["m"]
    i0, i1 = win(m, a, b)
    if i1 - i0 < 30:
        return
    hh, ll, cc, mm = d["h"][i0:i1], d["l"][i0:i1], d["c"][i0:i1], m[i0:i1]
    unit = adr_pct / 100 * d["o"][i0]
    pmax, pmin = np.maximum.accumulate(hh), np.minimum.accumulate(ll)
    smax = np.maximum.accumulate(hh[::-1])[::-1]
    smin = np.minimum.accumulate(ll[::-1])[::-1]
    for ts in clock_ts(a + 30, b):
        k = int(np.searchsorted(mm, ts, "left"))
        if k <= 0 or k >= len(mm):
            continue
        Hs, Ls = pmax[k - 1], pmin[k - 1]
        used = (Hs - Ls) / unit
        bk = next(n for x, y, n in USED_B if x <= used < y)
        fr = (cc[k - 1] - Ls) / (Hs - Ls) if Hs > Ls else 0.5
        pz = "low" if fr < 1 / 3 else ("high" if fr > 2 / 3 else "mid")
        ext = max(smax[k] - Hs, Ls - smin[k], 0.0) / unit
        K[f"{tag}|{ts}|{bk}|{pz}"] = (float(smax[k] > Hs), float(smin[k] < Ls), ext)


def claims(d, RH, RL, R):
    """'Takes out the overnight high -> probability of the low ~2%': several readings (U frame, Globex = overnight)."""
    m, o, h, l = d["m"], d["o"], d["h"], d["l"]
    j0, j1 = win(m, 930, 1320)
    if j1 - j0 < 60 or RH <= RL:
        return
    he, le, me = h[j0:j1], l[j0:j1], m[j0:j1]
    op = o[j0]
    mid = (RH + RL) / 2
    tH, tL = first(he >= RH), first(le <= RL)
    for up in (True, False):
        nm = "ONH" if up else "ONL"
        t1, t2 = (tH, tL) if up else (tL, tH)
        inside = RL < op < RH
        if inside and t1 < INF and t1 < t2:
            R[f"CLAIM|{nm}_first_then_other|in"] = float(t2 < INF)
            for lim, lab in ((945, "15m"), (960, "30m"), (990, "IB")):
                if me[t1] < lim:
                    R[f"CLAIM|{nm}_taken_in_{lab}_then_other|in"] = float(t2 < INF)
            if (op >= mid) == up:
                R[f"CLAIM|{nm}_first_open_on_that_half_then_other|in"] = float(t2 < INF)
            # held: price never back inside by more than 25% of the range within 30 minutes of the break
            k = int(np.searchsorted(me, me[t1] + 30, "left"))
            back = (le[t1:k].min() < RH - .25 * (RH - RL)) if up else (he[t1:k].max() > RL + .25 * (RH - RL))
            if not back:
                R[f"CLAIM|{nm}_first_held_30m_then_other|in"] = float(t2 < INF)
        if (op > RH) if up else (op < RL):
            R[f"CLAIM|open_beyond_{nm}_then_other|out"] = float(t2 < INF)
            R[f"CLAIM|open_beyond_{nm}_back_inside|out"] = float(((le <= RH).any()) if up else ((he >= RL).any()))


# ----------------------------------------------------------------------------------------------- one path (real or null)
def path_obs(d, frame, cls, ctx, cost_pct):
    R, D, T, K = {}, {}, {}, {}
    for name, bw, ew, po_rule, minb, prevw in specs(frame, cls):
        if bw == "ny":
            a = 480 - d["nyoff"]
            bw, ew = (a, a + 60), (a + 60, 1320)
        if bw is not None:
            i0, i1 = win(d["m"], *bw)
            if i1 - i0 < minb:
                continue
            RH, RL = float(d["h"][i0:i1].max()), float(d["l"][i0:i1].min())
        else:
            pv = ctx.get(("prev",) + prevw)
            if pv is None:
                continue
            RH, RL = pv[0], pv[1]
        if po_rule.startswith("at"):
            a = int(po_rule[2:])
            ew = (a, ew[1])
            po_rule = "at"
        range_obs(d, name, RH, RL, ew, po_rule, cost_pct, R, D, T, K)
        if name == "GLOBEX":
            claims(d, RH, RL, R)
    if frame == "L":
        day_clock(d, 0, 1320, ctx.get("adr"), "DAY", K)
    else:
        day_clock(d, 930, 1320, ctx.get("adr_rth"), "RTH", K)
    return R, D, T, K


# ----------------------------------------------------------------------------------------------- calendar tags
def event_tags():
    """US CPI / NFP / FOMC release dates, and the last date the calendar covers."""
    sys.path.insert(0, os.path.join(base.REPO, "scripts", "calendar"))
    from fetch_nasdaq_calendar import load_calendar, OLD_END
    df = load_calendar(("United States",))
    ev = df["event"].fillna("")
    old = df["date"] <= OLD_END
    cpi = (old & ev.str.match(r"(?i)^inflation rate month")) | (~old & ev.str.match(r"(?i)^(consumer price index|cpi)\b"))
    nfp = ev.str.match(r"(?i)^(payroll jobs growth|nonfarm payrolls)$")
    fomc = ev.str.match(r"(?i)^fed interest rate decision")
    tags = {}
    for nm, msk in (("CPI", cpi), ("NFP", nfp), ("FOMC", fomc)):
        for dt in df.loc[msk, "date"].unique():
            tags.setdefault(dt, set()).add(nm)
    per_year = {nm: df.loc[msk].groupby(df["date"].str[:4])["date"].nunique().to_dict() for nm, msk in
                (("CPI", cpi), ("NFP", nfp), ("FOMC", fomc))}
    return tags, df["date"].max(), per_year


# ----------------------------------------------------------------------------------------------- aggregation
def qs(v, ps=(25, 50, 75, 90)):
    v = np.asarray(v, float)
    v = v[np.isfinite(v)]
    if len(v) == 0:
        return None
    return [round(float(np.percentile(v, q)), 4) for q in ps]


def boot_mean_ci(x, rng):
    n = len(x)
    if n < 30:
        return None
    nb = int(np.ceil(n / BLOCK))
    st = rng.integers(0, max(1, n - BLOCK + 1), size=(BOOT, nb))
    idx = (st[:, :, None] + np.arange(BLOCK)[None, None, :]).reshape(BOOT, -1)[:, :n]
    mb = x[idx].mean(1)
    return [round(float(np.quantile(mb, .025)), 4), round(float(np.quantile(mb, .975)), 4)]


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


def aggregate(dates, real, nulls, tags, cal_end, rng):
    nd = len(dates)
    dow = np.array([pd.Timestamp(x).weekday() for x in dates])
    covered = np.array([x <= cal_end for x in dates])
    evd = np.array([bool(tags.get(x)) for x in dates])
    kinds = {nm: np.array([nm in tags.get(x, ()) for x in dates]) for nm in ("CPI", "NFP", "FOMC")}
    last = np.arange(nd) >= nd - 250
    half = np.arange(nd) < nd // 2
    out = {"rates": {}, "dist": {}, "trades": {}, "clock": {}}
    # binary rates (dense matrices once; a per-key dict scan was the slow part)
    keys = sorted({k for r in real for k in r[0]})
    ki = {k: j for j, k in enumerate(keys)}
    RV = np.full((nd, len(keys)), np.nan)
    NV = np.full((nd * NSH, len(keys)), np.nan)
    for i, r in enumerate(real):
        for k, v in r[0].items():
            RV[i, ki[k]] = v
    for i, n_ in enumerate(nulls):
        for s_ in range(NSH):
            for k, v in n_[s_][0].items():
                if k in ki:
                    NV[i * NSH + s_, ki[k]] = v
    base_m = covered & ~evd
    for k in keys:
        rv, nv = RV[:, ki[k]], NV[:, ki[k]]
        ok = np.isfinite(rv)
        n = int(ok.sum())
        if n < 20:
            continue
        row = {"n": n, "rate": round(float(np.nanmean(rv)), 4),
               "null": round(float(np.nanmean(nv)), 4) if np.isfinite(nv).any() else None,
               "r250": round(float(np.nanmean(rv[last])), 4) if ok[last].sum() >= 30 else None,
               "n250": int(ok[last].sum()),
               "h1": round(float(np.nanmean(rv[half])), 4) if ok[half].any() else None,
               "h2": round(float(np.nanmean(rv[~half])), 4) if ok[~half].any() else None,
               "dow": [[round(float(np.nanmean(rv[dow == i])), 4) if ok[dow == i].sum() >= 20 else None,
                        int(ok[dow == i].sum())] for i in range(5)]}
        ev = {}
        for nm, msk in [("any", evd)] + list(kinds.items()) + [("none", base_m)]:
            a_ = rv[msk & ok]
            ev[nm] = [round(float(a_.mean()), 4) if len(a_) >= 15 else None, int(len(a_))]
        row["ev"] = ev
        out["rates"][k] = row
    # distributions
    keys = sorted({k for r in real for k in r[1]})
    for k in keys:
        rv = [r[1][k] for r in real if k in r[1]]
        if len(rv) < 20:
            continue
        nv = [n_[s][1][k] for n_ in nulls for s in range(NSH) if k in n_[s][1]]
        out["dist"][k] = {"n": len(rv), "q": qs(rv), "null_q": qs(nv) if len(nv) >= 20 else None}
    # trades
    keys = sorted({k for r in real for k in r[2]})
    prow = []
    for k in keys:
        arr = np.array([r[2].get(k, (np.nan, np.nan, np.nan, np.nan)) for r in real], float)
        ok = np.isfinite(arr[:, 0])
        n = int(ok.sum())
        if n < 30:
            continue
        hon, opt, cst, code = arr[ok, 0], arr[ok, 1], arr[ok, 2], arr[ok, 3]
        net = hon - cst
        nv = np.array([n_[s][2][k][0] for n_ in nulls for s in range(NSH) if k in n_[s][2]], float)
        hh = half[ok]
        ci = boot_mean_ci(net, rng)
        se = net.std(ddof=1) / np.sqrt(n)
        z = net.mean() / se if se > 0 else 0.0
        from math import erf, sqrt
        p = 2 * (1 - 0.5 * (1 + erf(abs(z) / sqrt(2))))
        row = {"n": n, "win": round(float(np.mean(code == 1)), 4), "loss": round(float(np.mean(code == -1)), 4),
               "R_win": round(float(np.max(hon)), 3),
               "exp_honest": round(float(hon.mean()), 4), "exp_opt": round(float(opt.mean()), 4),
               "cost_R": round(float(cst.mean()), 4), "exp_net": round(float(net.mean()), 4), "ci_net": ci,
               "null_exp": round(float(nv.mean()), 4) if len(nv) else None,
               "h1_net": round(float(net[hh].mean()), 4) if hh.any() else None,
               "h2_net": round(float(net[~hh].mean()), 4) if (~hh).any() else None,
               "r250_net": round(float(net[last[ok]].mean()), 4) if last[ok].sum() >= 30 else None, "p": p}
        out["trades"][k] = row
        prow.append(k)
    qv = bh([out["trades"][k]["p"] for k in prow])
    for k, q in zip(prow, qv):
        r = out["trades"][k]
        r["q"] = round(float(q), 4)
        r["flag"] = ("edge_candidate" if (r["ci_net"] and (r["ci_net"][0] > 0) and q <= 0.10 and r["h1_net"] > 0
                                          and r["h2_net"] > 0) else
                     "negative" if (r["ci_net"] and r["ci_net"][1] < 0) else "none")
        del r["p"]
    # clocks (dense: days x cells x outcomes)
    keys = sorted({k for r in real for k in r[3]})
    ki = {k: j for j, k in enumerate(keys)}
    RC = np.full((nd, len(keys), 3), np.nan)
    NC = np.full((nd * NSH, len(keys), 2), np.nan)
    for i, r in enumerate(real):
        for k, v in r[3].items():
            RC[i, ki[k], :len(v)] = v
    for i, n_ in enumerate(nulls):
        for s_ in range(NSH):
            for k, v in n_[s_][3].items():
                if k in ki:
                    NC[i * NSH + s_, ki[k], :] = v[:2]
    cnt = np.isfinite(RC[:, :, 0]).sum(0)
    ncnt = np.isfinite(NC[:, :, 0]).sum(0)
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        mr = np.nanmean(RC[:, :, :2], 0)
        me = np.nanmedian(RC[:, :, 2], 0)
        mn = np.nanmean(NC, 0)
    for k, j in ki.items():
        if cnt[j] < 15:
            continue
        row = [int(cnt[j]), round(float(mr[j, 0]), 4), round(float(mr[j, 1]), 4)]
        if np.isfinite(me[j]):
            row.append(round(float(me[j]), 4))
        row += [round(float(mn[j, 0]), 4), round(float(mn[j, 1]), 4)] if ncnt[j] >= 15 else [None, None]
        out["clock"][k] = row
    return out


# ----------------------------------------------------------------------------------------------- per instrument
def cost_pct_of(inst, days):
    px = float(np.median([d["c"][-1] for d in days[-250:]]))
    if inst in COST_EST_PCT and inst != "GOLD":
        return COST_EST_PCT[inst], "estimate", px
    sp = json.load(open(SPREADS))["pairs"]
    sym = "XAU_USD" if inst == "GOLD" else inst[:3] + "_" + inst[3:]
    if inst == "GOLD":
        return COST_EST_PCT["GOLD"], "OANDA cost model (cost-verification, conservative vs measured)", px
    pip = 0.01 if inst.endswith("JPY") else 0.0001
    if sym not in sp:   # not in the spread tracker's universe: the median measured cross spread, as an estimate
        pips = float(np.median([v["entryHoursMean"] for k, v in sp.items() if "USD" not in k]))
        return pips * pip / px * 100, f"estimate: median measured cross spread {pips:.2f} pips (pair not tracked)", px
    pips = sp[sym]["entryHoursMean"]
    return pips * pip / px * 100, f"measured OANDA spread {pips} pips (entry hours mean)", px


def run_one(args):
    inst, quick, tags, cal_end = args
    t0 = time.time()
    path, fh_name, cls = base.INSTR[inst]
    rng = np.random.default_rng([SEED, sum(map(ord, inst)), 3])
    df = base.load_m1(path)
    msg = [f"{inst}: {len(df):,} M1 bars"]
    res = dict(inst=inst, cls=cls, seed=SEED, slot=1, nsh=NSH, frames={})
    for frame in ["L"] + (["U"] if cls == "USIDX" else []):
        days = base.build_days(df, frame)
        if quick:
            days = days[-400:]
        prof = base.slot_profile(days)
        cost, cost_src, px = cost_pct_of(inst, days)
        hl = np.array([(d["h"].max() - d["l"].min()) / d["o"][0] * 100 for d in days])
        rth = np.full(len(days), np.nan)
        for i, d in enumerate(days):
            r = hilo(d, 930, 1320) if frame == "U" else None
            if r:
                k = int(np.searchsorted(d["m"], 930, "left"))
                rth[i] = (r[0] - r[1]) / d["o"][k] * 100
        real, nulls, dates = [], [], []
        wins = {s[5] for s in specs(frame, cls) if s[5]}
        for i, d in enumerate(days):
            ctx = {"adr": float(np.median(hl[i - 20:i])) if i >= 20 else None,
                   "adr_rth": float(np.nanmedian(rth[i - 20:i])) if i >= 20 and np.isfinite(rth[i - 20:i]).sum() >= 10 else None}
            if i > 0:
                for wv in wins:
                    ctx[("prev",) + wv] = hilo(days[i - 1], *wv)
            real.append(path_obs(d, frame, cls, ctx, cost))
            nulls.append([path_obs(base.shuffle(d, prof, rng), frame, cls, ctx, cost) for _ in range(NSH)])
            dates.append(d["date"])
        agg = aggregate(dates, real, nulls, tags, cal_end, rng)
        adr_last = float(np.median(hl[-20:]))
        res["frames"][frame] = dict(sessions=len(days), first=dates[0], last=dates[-1], cost_pct=cost, cost_src=cost_src,
                                    px=px, adr_last=adr_last,
                                    adr_rth_last=float(np.nanmedian(rth[-20:])) if frame == "U" else None, **agg)
        msg.append(f"  {frame}: {len(days)} sessions, cost {cost:.4f}% ({cost_src}), {len(agg['rates'])} rates, "
                   f"{len(agg['trades'])} trades, {len(agg['clock'])} clock cells")
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f"{inst}{'_quick' if quick else ''}.json"), "w") as f:
        json.dump(res, f, separators=(",", ":"))
    msg.append(f"{inst}: done in {time.time() - t0:.0f}s")
    return "\n".join(msg)


if __name__ == "__main__":
    argv = sys.argv[1:]
    quick = "--quick" in argv
    names = [a.upper() for a in argv if not a.startswith("--")] or list(base.INSTR)
    if "--resume" in argv:
        names = [n for n in names if not os.path.exists(os.path.join(OUT, n + ".json"))]
    tags, cal_end, per_year = event_tags()
    print(f"calendar: {len(tags)} US event dates, covered to {cal_end}; per year {json.dumps(per_year)}", flush=True)
    os.makedirs(OUT, exist_ok=True)
    json.dump({"cal_end": cal_end, "per_year": per_year, "dates": {k: sorted(v) for k, v in sorted(tags.items())}},
              open(os.path.join(OUT, "_event_tags.json"), "w"))
    jobs = [(n, quick, tags, cal_end) for n in names]
    workers = int(os.environ.get("MS_WORKERS", "6"))
    if len(jobs) == 1:
        print(run_one(jobs[0]), flush=True)
    else:
        with Pool(min(workers, len(jobs))) as pool:
            for m_ in pool.imap_unordered(run_one, jobs):
                print(m_, flush=True)
