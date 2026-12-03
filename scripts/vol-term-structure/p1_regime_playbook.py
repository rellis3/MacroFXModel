"""P1: C.OG's regime playbook, tested claim by claim. Brief: book section 25 (owner go 2026-12-03).

Regime = ATR(14) of London-session daily bars, percentile vs the previous 252 (and 126) sessions, bands 25 / 75, known
at the previous session's close. Clocks: daily, and weekly (the regime at the week's first session held all week).
Claims (his Lesson 03 words): 1 range by regime (0.5-0.7x / near average / 1.5-3x normal), 2 duration and asymmetry,
3 weekly range 2-3x daily, 4 strategy type at the forecast lines (fade in low, breakouts in high), 5 trend follow-through
(normal), 6 continuation after vol jumps (high), 7 noise / whipsaw at k x ATR around the open (0.75x low, 1x normal,
1.5-2x high). Descriptive market finding; no entries, exits or costs. All data to DATA_END.

  python scripts/vol-term-structure/p1_regime_playbook.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time

import numpy as np
import pandas as pd

import c1_calibration as C1
import c2_which_way as C2
from common import TABLES, save_json

BANDS = ["low", "normal", "high"]
KS = (0.75, 1.0, 1.5, 2.0)
RNG = np.random.default_rng(20261203)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def ci(v, g):
    """mean of v with a 95% bootstrap interval resampling groups (sessions)."""
    v, g = np.asarray(v, float), np.asarray(g)
    ok = np.isfinite(v)
    v, g = v[ok], g[ok]
    if len(v) < 20:
        return None
    u, inv = np.unique(g, return_inverse=True)
    s, n = np.bincount(inv, v, len(u)), np.bincount(inv, None, len(u))
    B = RNG.integers(0, len(u), (1000, len(u)))
    bs = s[B].sum(1) / n[B].sum(1)
    return [round(float(v.mean()), 4), round(float(np.percentile(bs, 2.5)), 4), round(float(np.percentile(bs, 97.5)), 4), int(len(v))]


def by_reg(v, g, reg):
    return {BANDS[k]: ci(np.asarray(v)[reg == k], np.asarray(g)[reg == k]) for k in range(3)}


def runs(seq):
    out, i, n = [], 0, len(seq)
    while i < n:
        j = i
        while j + 1 < n and seq[j + 1] == seq[i]:
            j += 1
        out.append((int(seq[i]), j - i + 1, i))
        i = j + 1
    return out


def run(name):
    t0 = time.time()
    X = C1.features(name)
    dates = X["dates"]
    fc = C2.forecast(name, dates)
    S = len(dates)
    ok = X["valid"] & (X["present"].mean(1) >= 0.5) & np.isfinite(fc["open"].to_numpy())
    hi = np.where(np.isnan(X["hi"]), -np.inf, X["hi"]).max(1)
    lo = np.where(np.isnan(X["lo"]), np.inf, X["lo"]).min(1)
    clf = pd.DataFrame(X["cl"]).ffill(axis=1).to_numpy()
    cls = clf[:, -1]
    op = fc["open"].to_numpy()
    hl50 = fc["pit_hl_p50"].to_numpy() / 100
    # daily bars on valid sessions only (in order)
    idx = np.where(ok & np.isfinite(hi) & np.isfinite(lo) & np.isfinite(cls))[0]
    H, L, Cc, O = hi[idx], lo[idx], cls[idx], op[idx]
    Cp = np.concatenate([[np.nan], Cc[:-1]])
    TR = np.fmax(H - L, np.fmax(np.abs(H - Cp), np.abs(L - Cp)))
    TR[0] = H[0] - L[0]
    ATR = pd.Series(TR).rolling(14).mean().to_numpy()
    rngv = H - L
    med252 = pd.Series(rngv).shift(1).rolling(252, min_periods=200).median().to_numpy()
    n = len(idx)
    reg = {}
    for look in (252, 126):
        pct = np.full(n, np.nan)
        for t in range(look + 15, n):
            h = ATR[t - 1 - look:t - 1]                    # previous `look` ATRs before yesterday's
            cur = ATR[t - 1]                               # yesterday's close ATR: known before today
            if np.isfinite(cur) and np.isfinite(h).sum() >= look * 0.8:
                pct[t] = float((h[np.isfinite(h)] < cur).mean())
        reg[f"daily{look}"] = np.where(np.isfinite(pct), np.where(pct < 0.25, 0, np.where(pct > 0.75, 2, 1)), -1)
    wk = pd.DatetimeIndex(dates[idx]).to_period("W").astype(str).to_numpy()
    r252 = reg["daily252"]
    wreg = r252.copy()
    for w in np.unique(wk):
        j = np.where(wk == w)[0]
        wreg[j] = r252[j[0]]
    reg["weekly252"] = wreg
    day_id = pd.Series(dates[idx]).astype(str).to_numpy()
    ATRp = np.concatenate([[np.nan], ATR[:-1]])           # yesterday's ATR (known before today)
    # per-day measures
    rr_hist = rngv / med252
    rr_fc = (rngv / O) / hl50[idx]
    p12 = clf[idx, 719]
    d12 = np.sign(p12 - O)
    cont = np.where(d12 != 0, (np.sign(Cc - p12) == d12).astype(float), np.nan)
    contmag = np.where(d12 != 0, (Cc - p12) * d12 / ATRp, np.nan)
    dd = np.sign(Cc - O)
    ydd = np.concatenate([[0], dd[:-1]])
    carry = np.where((dd != 0) & (ydd != 0), (dd == ydd).astype(float), np.nan)
    # noise vs stops: on a day that closes away from the open, how far did price first go the other way (from the open), in ATR
    adv = np.where(dd > 0, (O - L) / ATRp, np.where(dd < 0, (H - O) / ATRp, np.nan))
    whip = {k: np.where(np.isfinite(adv), (adv >= k).astype(float), np.nan) for k in KS}
    reach = {k: ((H >= O + k * ATRp) | (L <= O - k * ATRp)).astype(float) for k in KS}
    # C2 events (first touches of HL p50/p75 lines, and first vol-gap jumps)
    D = C2.build(name, X, fc)
    del X
    pos = {s: i for i, s in enumerate(idx)}
    D = D[D["s"].isin(pos)].copy()
    D["i"] = D["s"].map(pos)
    out = {"instrument": name, "label": "P1 C.OG regime playbook (Lesson 03), claim by claim, descriptive market finding",
           "data_end": str(C1.LAST.date()), "first_day_with_regime": None, "clocks": {}}
    for clk, R in reg.items():
        have = R >= 0
        if out["first_day_with_regime"] is None and have.any():
            out["first_day_with_regime"] = day_id[np.argmax(have)]
        g = day_id
        c = {"share_of_days": {BANDS[k]: float((R[have] == k).mean()) for k in range(3)}}
        c["1_range_vs_252d_median"] = by_reg(rr_hist, g, R)
        c["1_range_vs_forecast_p50"] = by_reg(rr_fc, g, R)
        rl = [(v, Ln) for v, Ln, st in runs(R) if v >= 0]
        c["2_run_days"] = {BANDS[k]: ({"n": len(x), "median": float(np.median(x)), "mean": float(np.mean(x)), "p90": float(np.percentile(x, 90))}
                                      if (x := [Ln for v, Ln in rl if v == k]) else None) for k in range(3)}
        up, down = [], []
        last = {0: None, 2: None}
        for t in range(n):
            if R[t] == 0:
                if last[2] is not None and (not down or down[-1][0] != last[2]):
                    down.append((last[2], t - last[2]))
                last[0] = t
            elif R[t] == 2:
                if last[0] is not None and (not up or up[-1][0] != last[0]):
                    up.append((last[0], t - last[0]))
                last[2] = t
        c["2_days_low_to_high"] = {"n": len(up), "median": float(np.median([x for _, x in up])) if up else None}
        c["2_days_high_to_low"] = {"n": len(down), "median": float(np.median([x for _, x in down])) if down else None}
        c["4_lines"] = {}
        Ln_ = D[D.kind == "line"]
        Rl = R[Ln_["i"].to_numpy()]
        for lab, sel in (("all", np.ones(len(Ln_), bool)), ("p50", Ln_["is75"].to_numpy() == 0), ("p75", Ln_["is75"].to_numpy() == 1)):
            y, gg, rr = Ln_["y"].to_numpy()[sel], day_id[Ln_["i"].to_numpy()[sel]], Rl[sel]
            c["4_lines"][lab] = {"reversion": by_reg((y == 1).astype(float), gg, rr), "breakout": by_reg((y == 0).astype(float), gg, rr),
                                 "neither": by_reg((y == 2).astype(float), gg, rr)}
        c["5_noon_trend_carries_to_close"] = by_reg(cont, g, R)
        c["5_noon_trend_extra_move_atr"] = by_reg(contmag, g, R)
        c["5_yesterday_direction_repeats"] = by_reg(carry, g, R)
        Gp = D[D.kind == "gap"]
        Rg, yg, gg = R[Gp["i"].to_numpy()], Gp["y"].to_numpy(), day_id[Gp["i"].to_numpy()]
        c["6_gap_jump_carries_on"] = by_reg((yg == 0).astype(float), gg, Rg)
        c["6_gap_jump_reverses"] = by_reg((yg == 1).astype(float), gg, Rg)
        c["7_stop_hit_on_right_way_days"] = {str(k): by_reg(whip[k], g, R) for k in KS}
        c["7_adverse_move_atr"] = by_reg(adv, g, R)
        c["7_reach_one_side"] = {str(k): by_reg(reach[k], g, R) for k in KS}
        early = np.array([x < "2023-01-01" for x in day_id])
        c["splits"] = {}
        for lab, m in (("2017-22", early), ("2023-26", ~early)):
            Rm = np.where(m, R, -1)
            mi = m[Ln_["i"].to_numpy()]
            c["splits"][lab] = {"range_vs_252d": by_reg(rr_hist, g, Rm),
                                "line_reversion": by_reg((Ln_["y"].to_numpy() == 1).astype(float), day_id[Ln_["i"].to_numpy()], np.where(mi, Rl, -1)),
                                "line_breakout": by_reg((Ln_["y"].to_numpy() == 0).astype(float), day_id[Ln_["i"].to_numpy()], np.where(mi, Rl, -1)),
                                "noon_trend_carries": by_reg(cont, g, Rm), "stop_hit_0.75atr": by_reg(whip[0.75], g, Rm)}
        out["clocks"][clk] = c
    # claim 3: weekly range vs average daily range
    wr = []
    for w in np.unique(wk):
        j = np.where(wk == w)[0]
        if len(j) >= 4:
            wr.append((H[j].max() - L[j].min()) / rngv[j].mean())
    out["3_week_range_over_avg_day"] = {"n_weeks": len(wr), "median": float(np.median(wr)), "p25": float(np.percentile(wr, 25)), "p75": float(np.percentile(wr, 75))}
    save_json(out, TABLES / f"p1_regime_playbook_{name}.json")
    c = out["clocks"]["daily252"]
    f = lambda d: " ".join(f"{k} {v[0]:.2f}" if v else f"{k} -" for k, v in d.items())
    log(f"  {name}: {time.time() - t0:.0f}s | days {f({k: [v] for k, v in c['share_of_days'].items()})}")
    log(f"    1 range/252d median: {f(c['1_range_vs_252d_median'])} | vs forecast p50: {f(c['1_range_vs_forecast_p50'])}")
    log(f"    2 run days median: " + " ".join(f"{k} {v['median']:.0f}" if v else k for k, v in c['2_run_days'].items())
        + f" | low->high {c['2_days_low_to_high']} high->low {c['2_days_high_to_low']}")
    log(f"    3 week/avg day {out['3_week_range_over_avg_day']['median']:.2f}")
    log(f"    4 line reversion: {f(c['4_lines']['all']['reversion'])} | breakout: {f(c['4_lines']['all']['breakout'])}")
    log(f"    5 noon trend carries: {f(c['5_noon_trend_carries_to_close'])} | yday repeats: {f(c['5_yesterday_direction_repeats'])}")
    log(f"    6 gap carries on: {f(c['6_gap_jump_carries_on'])} | reverses: {f(c['6_gap_jump_reverses'])}")
    log(f"    7 adverse move (ATR) {f(c['7_adverse_move_atr'])} | stop hit 0.75/1/1.5/2 ATR: " + " | ".join(f(c['7_stop_hit_on_right_way_days'][str(k)]) for k in KS))


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"p1_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    C2.LOG = LOG
    log(f"P1 start {pd.Timestamp.now()}  {names}")
    for nm in names:
        run(nm)
