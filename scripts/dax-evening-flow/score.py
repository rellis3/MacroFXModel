"""dax-evening-flow: score the ForexLAB "DAX Evening Flow" rule (preset C01) on OANDA DE30 M1 bid/ask.

Prereg: forge/DAX_EVENING_FLOW_PREREG.md. Read it before changing anything here.

Stages (run in this order; the prereg's Amendment A1 sits between the first and the second):
  python scripts/dax-evening-flow/score.py --stage power     control-sample SD and MDE only; scores no filtered trade
  python scripts/dax-evening-flow/score.py --stage run       everything, writes analysis/output/dax-evening-flow/results.json
  python scripts/dax-evening-flow/score.py --synthetic ...   same pipeline on a made-up zero-drift series (harness check)

Where highs and lows come from: the M1 bid_h/bid_l (long exits) and ask_h/ask_l (mirror exits) columns of
data/m1_bidask/dax_m1.parquet. H1 bars for the filters are built from the M1 mid columns.

Port notes against the MQL5 source:
  - Wilder ATR(14): the EA restarts a 168-bar warm-up at every call; here it is one recursive pass
    (ewm alpha=1/14). After 168 bars the seed's weight is (13/14)^168 = 4e-6, so the two agree to rounding.
  - Server clock = New York wall-clock + 7 hours (UTC+2 winter, UTC+3 summer, US daylight-saving dates).
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "analysis" / "output" / "dax-evening-flow"
SEED = 20261231
CUT_LONDON = "2026-08-21"          # last London session date scored (lockbox)
SPLIT = pd.Timestamp("2020-01-01")  # segment P before, segment F from
# preset C01_relative_baseline.set
P_LOOK, P_CEIL = 80, 2.0
A_LOOK, A_REF, A_CEIL = 252, 1008, 1.20
F_LOOK, F_NORM, F_FLOOR = 20, 50, 0.6
SIG_FROM, SIG_TO, EXE_FROM, EXE_TO = 17, 20, 17, 22
STOP_K, TGT_K = 4.0, 1.5
DEADLINE_MIN = 22 * 60 + 55
BLOCK, B_BOOT, N_PLACEBO = 20, 2000, 2000
PASS_BAR_BP = 3.0


def load(path):
    cols = ["time", "open", "high", "low", "close", "volume",
            "bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c"]
    m = pd.read_parquet(path, columns=cols).sort_values("time").reset_index(drop=True)
    t = pd.to_datetime(m["time"])
    assert t.dt.year.min() > 2000, "timestamps collapsed (BAM column-order fault): see data-rules"
    utc = t.dt.tz_localize("UTC")
    london_date = utc.dt.tz_convert("Europe/London").dt.strftime("%Y-%m-%d")
    m = m[(london_date <= CUT_LONDON).to_numpy()].reset_index(drop=True)
    utc = pd.to_datetime(m["time"]).dt.tz_localize("UTC")
    m["st"] = utc.dt.tz_convert("America/New_York").dt.tz_localize(None) + pd.Timedelta(hours=7)
    assert m["st"].is_monotonic_increasing and not m["st"].duplicated().any()
    return m


def synthetic(seed, days=1500):
    """Zero-drift random walk, 21 hours a day, random spread and tick counts. Harness check only."""
    rng = np.random.default_rng(seed)
    idx = pd.date_range("2018-01-01", periods=days * 1440, freq="min")
    idx = idx[(idx.dayofweek < 5) & (idx.hour >= 1) & (idx.hour < 22)]
    n = len(idx)
    mid = 12000 * np.exp(np.cumsum(rng.standard_normal(n) * 0.00025))
    o = np.r_[mid[0], mid[:-1]]
    hi = np.maximum(o, mid) * (1 + np.abs(rng.standard_normal(n)) * 0.0001)
    lo = np.minimum(o, mid) * (1 - np.abs(rng.standard_normal(n)) * 0.0001)
    half = 0.00005 * mid
    m = pd.DataFrame({"time": idx, "open": o, "high": hi, "low": lo, "close": mid,
                      "volume": rng.poisson(40, n) + 1})
    for s, sign in (("bid", -1), ("ask", 1)):
        for k, v in (("o", o), ("h", hi), ("l", lo), ("c", mid)):
            m[f"{s}_{k}"] = v + sign * half
    m["st"] = m["time"]
    return m


def h1_bars(m):
    g = m.groupby(m["st"].dt.floor("h"), sort=True)
    h = pd.DataFrame({"o": g["open"].first(), "h": g["high"].max(), "l": g["low"].min(),
                      "c": g["close"].last(), "v": g["volume"].sum().astype(float),
                      "i0": g["open"].apply(lambda s: s.index[0])})
    h["dev"] = (h.c - h.c.rolling(P_LOOK).mean()) / h.c.rolling(P_LOOK).std(ddof=1)
    recent = h.v.rolling(A_LOOK).mean()
    ref = h.v.rolling(A_REF).mean().shift(A_LOOK)
    h["act"] = recent / ref.where(ref > 0)
    rng_ = h.h - h.l
    loc = ((h.c - h.l) / rng_.where(rng_ > 0)).fillna(0.5)
    h["flow"] = (h.v * (2 * loc - 1)).rolling(F_LOOK).sum() / (
        h.v.rolling(F_NORM).std(ddof=1) * math.sqrt(F_LOOK)).replace(0, np.nan)
    pc = h.c.shift(1)
    tr = np.maximum(h.h - h.l, np.maximum((h.h - pc).abs(), (h.l - pc).abs()))
    atr = tr.ewm(alpha=1 / 14, adjust=False).mean()
    atr[: 14 * 12 + 1] = np.nan
    h["atr"] = atr
    return h


def slots(h, sig_from=SIG_FROM, sig_to=SIG_TO, exe_from=EXE_FROM, exe_to=EXE_TO):
    """One row per candidate entry bar: the bar just closed (k) supplies the signal, bar k+1 is entered."""
    s = pd.DataFrame({"entry_st": h.index[1:], "i0": h.i0.to_numpy()[1:],
                      "sig_hour": h.index.hour[:-1], "sig_dow": h.index.dayofweek[:-1],
                      "dev": h.dev.to_numpy()[:-1], "act": h.act.to_numpy()[:-1],
                      "flow": h.flow.to_numpy()[:-1], "atr": h.atr.to_numpy()[:-1]})
    eh = s.entry_st.dt.hour
    ok = ((eh >= exe_from) & (eh <= exe_to) & (s.sig_hour >= sig_from) & (s.sig_hour <= sig_to)
          & (s.sig_dow < 5) & s[["dev", "act", "flow", "atr"]].notna().all(axis=1) & (s.atr > 0))
    return s[ok].reset_index(drop=True)


class Path1m:
    def __init__(self, m):
        self.st = m["st"].to_numpy().astype("datetime64[m]").astype(np.int64)
        self.a = {k: m[k].to_numpy(float) for k in
                  ("bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c")}
        day = self.st // 1440
        last = pd.Series(self.st).groupby(day).max()
        self.day_last = dict(zip(last.index.to_numpy(), last.to_numpy()))
        flat = (self.a["bid_h"] == self.a["bid_l"]) & (self.a["ask_h"] == self.a["ask_l"])
        self.flat_share = float(flat.mean())

    def trade(self, i0, atr, side=1, optimistic=False, brackets=True, hold_min=None):
        """Returns (ret_bp, exit_st_minutes, exit_kind) or None when no trade is possible."""
        st, a = self.st, self.a
        t0 = st[i0]
        day = t0 // 1440
        if hold_min is None:
            dl = min(day * 1440 + DEADLINE_MIN, self.day_last[day] + 1 - 5)
        else:
            dl = min(t0 + hold_min, self.day_last[day] + 1 - 5)
        if t0 >= dl:
            return None
        j_end = int(np.searchsorted(st, dl, "left"))
        if side == 1:
            entry, xo, xh, xl = a["ask_o"][i0], a["bid_o"], a["bid_h"], a["bid_l"]
        else:
            entry, xo, xh, xl = a["bid_o"][i0], a["ask_o"], -a["ask_l"], -a["ask_h"]
        stop, tgt = entry - side * STOP_K * atr, entry + side * TGT_K * atr
        px, kind = None, "time"
        if brackets:
            lo, hi = xl[i0:j_end], xh[i0:j_end]
            hs = lo <= (stop if side == 1 else -stop)
            ht = hi >= (tgt if side == 1 else -tgt)
            both = hs | ht
            if both.any():
                j = int(np.argmax(both))
                is_stop = hs[j] and not (optimistic and ht[j])
                if is_stop:
                    gap = xo[i0 + j]
                    px, kind = (min(stop, gap) if side == 1 else max(stop, gap)), "stop"
                else:
                    px, kind = tgt, "target"
                j_end = i0 + j
        if px is None:
            px = xo[j_end]
        return side * (px - entry) / entry * 1e4, st[j_end], kind


def run_rule(p, s, mask, **kw):
    """Sequential pass with one position at a time."""
    rows, busy_until = [], -1
    for i in np.flatnonzero(mask):
        t0 = p.st[s.i0[i]]
        if t0 <= busy_until:
            continue
        r = p.trade(int(s.i0[i]), float(s.atr[i]), **kw)
        if r is None:
            continue
        rows.append((s.entry_st[i], r[0], r[2], t0, r[1]))
        busy_until = r[1]
    t = pd.DataFrame(rows, columns=["entry_st", "bp", "kind", "t0", "t1"])
    t["entry_st"] = pd.to_datetime(t.entry_st)
    t["date"] = t.entry_st.dt.normalize()
    return t


def hour_matched(filt, sl):
    """Filtered mean minus the mean of the standalone always-long trades in `sl` (the rejected slots),
    weighted to the filtered trades' entry-hour mix (A2)."""
    if len(filt) == 0:
        return float("nan"), float("nan")
    by_h = sl.dropna(subset=["sa_bp"]).groupby("hour").sa_bp.mean()
    w = filt.entry_st.dt.hour.value_counts(normalize=True)
    ctrl = float(sum(w[h] * by_h.get(h, np.nan) for h in w.index))
    return float(filt.bp.mean() - ctrl), ctrl


def boot(filt, sl, dates, rng, B=B_BOOT):
    """Date-clustered block bootstrap of mean(filtered), the hour-matched control and their difference."""
    hours = sorted(sl.hour.unique())
    d = pd.DataFrame(0.0, index=dates, columns=["fs"] + [f"{k}{h}" for k in ("fn", "ss", "sn") for h in hours])
    d["fs"] = filt.groupby("date").bp.sum().reindex(dates).fillna(0.0)
    ok = sl.dropna(subset=["sa_bp"])
    for h in hours:
        d[f"fn{h}"] = filt[filt.entry_st.dt.hour == h].groupby("date").size().reindex(dates).fillna(0.0)
        g = ok[ok.hour == h].groupby("date").sa_bp.agg(["sum", "count"]).reindex(dates).fillna(0.0)
        d[f"ss{h}"], d[f"sn{h}"] = g["sum"], g["count"]
    a = d.to_numpy()
    nh, n = len(hours), len(d)
    nb = math.ceil(n / BLOCK)
    out = np.full((B, 3), np.nan)
    for b in range(B):
        ix = ((rng.integers(0, n, nb)[:, None] + np.arange(BLOCK)[None, :]) % n).ravel()[:n]
        t = a[ix].sum(axis=0)
        fn, ss, sn = t[1:1 + nh], t[1 + nh:1 + 2 * nh], t[1 + 2 * nh:]
        if fn.sum() == 0 or (sn[fn > 0] == 0).any():
            continue
        mf = t[0] / fn.sum()
        mc = float(sum(fn[k] / fn.sum() * ss[k] / sn[k] for k in range(nh) if fn[k] > 0))
        out[b] = mf, mc, mf - mc
    res = {}
    for k, name in enumerate(("filtered", "control", "diff")):
        x = out[:, k][~np.isnan(out[:, k])]
        res[name] = {"se": float(x.std(ddof=1)), "lo": float(np.percentile(x, 2.5)),
                     "hi": float(np.percentile(x, 97.5))}
    return res


def p_two_sided(est, se):
    z = abs(est) / se if se > 0 else 0.0
    return math.erfc(z / math.sqrt(2))


def placebo(sl, filt, rng, draws=N_PLACEBO):
    """Each draw: per (year, entry hour), shuffle the eligible slots and accept non-overlapping ones until that
    cell's filtered-trade count is reached (A2: matched by entry hour as well as year)."""
    ok = sl.dropna(subset=["sa_bp"])
    t0, t1, bp = ok.t0.to_numpy(), ok.sa_t1.to_numpy(), ok.sa_bp.to_numpy()
    key = (ok.entry_st.dt.year * 100 + ok.hour).to_numpy()
    want = (filt.entry_st.dt.year * 100 + filt.entry_st.dt.hour).value_counts().to_dict()
    cands = {k: np.flatnonzero(key == k) for k in want}
    means = np.empty(draws)
    day = t0 // 1440
    for d in range(draws):
        taken, by_day = [], {}
        for k, n_k in want.items():
            got = 0
            for i in rng.permutation(cands[k]):
                # A3 (post-hoc, bug audit): compare with every slot already taken that DAY, not the last 12 taken
                if all(t0[i] > t1[j] or t1[i] < t0[j] for j in by_day.get(day[i], ())):
                    by_day.setdefault(day[i], []).append(i)
                    taken.append(i)
                    got += 1
                    if got == n_k:
                        break
        means[d] = bp[taken].mean() if taken else np.nan
    return means


def summary(t):
    if len(t) == 0:
        return {"n": 0}
    w, l = t.bp[t.bp > 0].sum(), -t.bp[t.bp < 0].sum()
    return {"n": int(len(t)), "mean_bp": float(t.bp.mean()), "sd_bp": float(t.bp.std(ddof=1)),
            "win_rate": float((t.bp > 0).mean()), "profit_factor": float(w / l) if l > 0 else None,
            "total_bp": float(t.bp.sum()),
            "by_kind": {k: {"share": float(len(g) / len(t)), "mean_bp": float(g.bp.mean())}
                        for k, g in t.groupby("kind")}}


def mde(sd, n1, n2=None, alpha=0.025, power=0.80):
    from statistics import NormalDist
    z = NormalDist().inv_cdf(1 - alpha / 2) + NormalDist().inv_cdf(power)
    return z * sd * math.sqrt(1 / n1 + (1 / n2 if n2 else 0))


def plant(m, p, traded_i0, bp=5.0, minutes=60):
    """Positive control: +bp of drift spread over the `minutes` after each TAKEN filtered entry (prereg A2).
    Starts the minute after entry, so the entry price itself is not lifted."""
    add = np.zeros(len(m))
    for a in traded_i0:
        b = int(np.searchsorted(p.st, p.st[a] + minutes, "left"))
        add[a + 1:b] += bp / 1e4 / max(b - a - 1, 1)
    mult = np.exp(np.cumsum(add))
    m2 = m.copy()
    for c in m.columns:
        if c not in ("time", "st", "volume"):
            m2[c] = m[c].to_numpy() * mult
    return m2


def add_standalone(p, s):
    """Every eligible slot traded on its own (overlaps allowed): the like-for-like always-long trade for that slot."""
    sa = np.full((len(s), 2), np.nan)
    for i in range(len(s)):
        r = p.trade(int(s.i0[i]), float(s.atr[i]))
        if r is not None:
            sa[i] = r[0], r[1]
    s = s.copy()
    s["sa_bp"], s["sa_t1"] = sa[:, 0], sa[:, 1]
    s["t0"] = p.st[s.i0.to_numpy()]
    s["hour"] = s.entry_st.dt.hour
    s["date"] = s.entry_st.dt.normalize()
    return s


def protocol_fields(res):
    """The fields scripts/research_qa.mjs and bank_result.mjs read (research-protocol, results-and-banking.md)."""
    import datetime
    c, m_ = res["cells"], res["mde"]
    cell = lambda name, k, mk: {"name": name, "n": res["filtered"]["n"], "est": c[k]["est_bp"], "lo": c[k]["lo"],
                                "hi": c[k]["hi"], "mde": m_[mk], "bar": m_["pass_bar_bp"], "p": c[k]["holm_p"],
                                "unit": "bp per trade, net", "verdict": res["verdict"].lower()}
    return {"id": "dax-evening-flow", "verdict": res["verdict"].lower(),
            "ranAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "B": B_BOOT, "prereg": "forge/DAX_EVENING_FLOW_PREREG.md", "branch": "claude/epic-knuth-ubvgu5",
            "cell_detail": c,
            "cells": [cell("dax-evening-flow-net", "a_net", "net_bp"),
                      cell("dax-evening-flow-filter", "b_filter", "filter_bp")]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stage", choices=["power", "run"], default="power")
    ap.add_argument("--data", default=str(ROOT / "data" / "m1_bidask" / "dax_m1.parquet"))
    ap.add_argument("--synthetic", action="store_true")
    ap.add_argument("--syn-seed", type=int, default=SEED, help="seed of the made-up series (harness check only)")
    ap.add_argument("--fast", action="store_true", help="200 bootstrap and placebo draws (debugging only)")
    a = ap.parse_args()
    rng = np.random.default_rng(SEED)
    B = 200 if a.fast else B_BOOT
    m = synthetic(a.syn_seed) if a.synthetic else load(a.data)
    h = h1_bars(m)
    p = Path1m(m)
    s = add_standalone(p, slots(h))
    n_sa = int(s.sa_bp.notna().sum())
    sd = float(s.sa_bp.std(ddof=1))
    res = {"slug": "dax-evening-flow", "seed": SEED, "synthetic": a.synthetic, "stage": a.stage,
           "data": {"m1_rows": int(len(m)), "from": str(m.st.iloc[0]), "to": str(m.st.iloc[-1]),
                    "h1_bars": int(len(h)), "eligible_slots": int(len(s)), "standalone_trades": n_sa,
                    "flat_minute_share": p.flat_share}}
    fm = {"dev": (s.dev < P_CEIL).to_numpy(), "act": (s.act < A_CEIL).to_numpy(),
          "flow": (s.flow > F_FLOOR).to_numpy()}
    f_mask = fm["dev"] & fm["act"] & fm["flow"]
    all_mask = np.ones(len(s), bool)
    rej = s[~f_mask]                      # control for cell b: eligible slots the filters reject (A2)
    n_rej = int(rej.sa_bp.notna().sum())
    if a.stage == "power":
        # A1: SD from the standalone always-long trades only. Only the COUNT of filtered trades is kept;
        # their returns are discarded unread, and no mean is printed.
        n_f = int(len(run_rule(p, s, f_mask)))
        res["power"] = {"control_sd_bp": sd, "filtered_trades_n": n_f, "rejected_slots_n": n_rej,
                        "mde_net_bp": mde(sd, n_f), "mde_filter_bp": mde(sd, n_f, n_rej / 4),
                        "note": "standalone slots overlap within an evening: effective n taken as n/4",
                        "pass_bar_bp": PASS_BAR_BP}
        print(json.dumps(res, indent=1))
        if not a.synthetic:
            OUT.mkdir(parents=True, exist_ok=True)
            (OUT / "power.json").write_text(json.dumps(res, indent=1))
        return

    dates = pd.DatetimeIndex(sorted(m.st.dt.normalize().unique()))
    filt = run_rule(p, s, f_mask)
    seq = run_rule(p, s, all_mask)
    res["filtered"] = summary(filt)
    res["filtered_optimistic"] = summary(run_rule(p, s, f_mask, optimistic=True))
    res["always_long_sequential"] = summary(seq)          # question c, descriptive
    bt = boot(filt, rej, dates, rng, B)
    est_a = float(filt.bp.mean())
    est_b, ctrl_hm = hour_matched(filt, rej)
    pa, pb = p_two_sided(est_a, bt["filtered"]["se"]), p_two_sided(est_b, bt["diff"]["se"])
    order = sorted([("a", pa), ("b", pb)], key=lambda x: x[1])
    holm = {order[0][0]: min(1.0, 2 * order[0][1])}
    holm[order[1][0]] = min(1.0, max(holm[order[0][0]], order[1][1]))
    res["cells"] = {"a_net": {"est_bp": est_a, **bt["filtered"], "p": pa, "holm_p": holm["a"]},
                    "b_filter": {"est_bp": est_b, **bt["diff"], "p": pb, "holm_p": holm["b"]},
                    "control_hour_matched": {"est_bp": ctrl_hm, **bt["control"]}}

    pl = placebo(s, filt, rng, 200 if a.fast else N_PLACEBO)
    res["placebo"] = {"draws": int(len(pl)), "mean_bp": float(np.nanmean(pl)), "sd_bp": float(np.nanstd(pl, ddof=1)),
                      "p95_bp": float(np.nanpercentile(pl, 95)),
                      "real_percentile": float((pl < est_a).mean() * 100)}

    # A3 (post-hoc, descriptive): items the bug audit found unreported
    day_last = pd.Series(p.st).groupby(p.st // 1440).max()
    early = set(day_last.index[(day_last % 1440) + 1 - 5 < DEADLINE_MIN])
    res["early_feed_stop"] = {"days": int(len(early)), "filtered_trades": int(filt.t0.floordiv(1440).isin(early).sum())}
    passing = s[f_mask & s.sa_bp.notna().to_numpy()]
    w = passing.hour.value_counts(normalize=True)
    rej_by_h = s[~f_mask].groupby("hour").sa_bp.mean()
    res["all_passing_slots_standalone"] = {
        "n": int(len(passing)), "mean_bp": float(passing.sa_bp.mean()),
        "diff_vs_rejected_hour_matched_bp": float(passing.sa_bp.mean() - sum(w[h] * rej_by_h[h] for h in w.index)),
        "skipped_position_open": {"n": int(len(passing) - len(filt)),
                                  "mean_bp": float(passing[~passing.t0.isin(filt.t0)].sa_bp.mean())}}

    seg = {}
    for name, sel in (("P_pre2020", lambda t: t[t.entry_st < SPLIT]), ("F_2020on", lambda t: t[t.entry_st >= SPLIT])):
        f_ = sel(filt)
        d_, c_ = hour_matched(f_, sel(rej))
        seg[name] = {"filtered": summary(f_), "control_hour_matched_bp": c_, "diff_bp": d_}
    res["segments"] = seg

    # positive control: plant +5 bp in the hour after each taken filtered entry; ORIGINAL signals and ATR
    i0_of = dict(zip(s.t0.to_numpy(), s.i0.to_numpy()))
    p2 = Path1m(plant(m, p, [int(i0_of[t]) for t in filt.t0]))
    s2 = add_standalone(p2, s.drop(columns=["sa_bp", "sa_t1", "t0", "hour", "date"]))
    f2 = run_rule(p2, s2, f_mask)
    d2, _ = hour_matched(f2, s2[~f_mask])
    shift = float(f2.bp.mean() - filt.bp.mean())
    res["positive_control"] = {"planted_bp": 5.0, "filtered_shift_bp": shift, "diff_shift_bp": float(d2 - est_b),
                               "recovered": bool(3.0 <= shift <= 5.5 and d2 - est_b >= 2.0)}

    # mirror (descriptive)
    mm = ((s.dev > -P_CEIL) & (s.act < A_CEIL) & (s.flow < -F_FLOOR)).to_numpy()
    mir = run_rule(p, s, mm, side=-1)
    sm = s.copy()
    sm["sa_bp"] = [(lambda r: r[0] if r else np.nan)(p.trade(int(i), float(x), side=-1)) for i, x in zip(s.i0, s.atr)]
    res["mirror"] = {"filtered": summary(mir), "diff_bp": hour_matched(mir, sm[~mm])[0]}

    # pre-registered decomposition (descriptive)
    dec = {}
    for name, keys in (("dev", ["dev"]), ("act", ["act"]), ("flow", ["flow"]), ("dev+act", ["dev", "act"]),
                       ("dev+flow", ["dev", "flow"]), ("act+flow", ["act", "flow"])):
        km = np.logical_and.reduce([fm[k] for k in keys])
        t = run_rule(p, s, km)
        dec[name] = {"n": int(len(t)), "mean_bp": float(t.bp.mean()),
                     "diff_hour_matched_bp": hour_matched(t, s[~km])[0] if (~km).any() else None}
    nb_f = run_rule(p, s, f_mask, brackets=False)
    sn = s.copy()
    sn["sa_bp"] = [(lambda r: r[0] if r else np.nan)(p.trade(int(i), float(x), brackets=False)) for i, x in zip(s.i0, s.atr)]
    dec["no_stop_or_target"] = {"filtered": summary(nb_f), "diff_hour_matched_bp": hour_matched(nb_f, sn[~f_mask])[0]}
    res["decomposition"] = dec
    for name, t in (("by_year", filt.groupby(filt.entry_st.dt.year)), ("by_entry_hour", filt.groupby(filt.entry_st.dt.hour)),
                    ("by_weekday", filt.groupby(filt.entry_st.dt.dayofweek))):
        res[name] = {str(k): {"n": int(len(g)), "mean_bp": float(g.bp.mean())} for k, g in t}
    # hour of day: always long from each hour, same stop/target, a fixed 3h55m time exit for every hour (A2)
    hod = {}
    for hr in range(0, 24):
        sh = slots(h, sig_from=0, sig_to=23, exe_from=hr, exe_to=hr)
        t = run_rule(p, sh, np.ones(len(sh), bool), hold_min=235)
        if len(t):
            hod[str(hr)] = {"n": int(len(t)), "mean_bp": float(t.bp.mean())}
    res["always_long_by_entry_hour_235min"] = hod
    # descriptive buy and hold, mid to mid, no financing (flatters buy and hold)
    res["buy_hold"] = {"total_pct": float((m.close.iloc[-1] / m.open.iloc[0] - 1) * 100),
                       "years": (m.st.iloc[-1] - m.st.iloc[0]).days / 365.25,
                       "rule_total_bp": float(filt.bp.sum()), "always_long_sequential_total_bp": float(seq.bp.sum())}

    mde_a, mde_b = mde(sd, len(filt)), mde(sd, len(filt), n_rej / 4)
    c = res["cells"]
    gate = {"1_net_holm": bool(est_a > 0 and c["a_net"]["lo"] > 0 and holm["a"] < 0.05),
            "2_filter_holm": bool(est_b > 0 and c["b_filter"]["lo"] > 0 and holm["b"] < 0.05),
            "3_placebo_p95": bool(res["placebo"]["real_percentile"] >= 95),
            "4_segment_P": bool(seg["P_pre2020"]["filtered"].get("mean_bp", -1) > 0 and seg["P_pre2020"]["diff_bp"] > 0),
            "5_segment_F": bool(seg["F_2020on"]["filtered"].get("mean_bp", -1) > 0 and seg["F_2020on"]["diff_bp"] > 0),
            "6_positive_control": res["positive_control"]["recovered"],
            "7_mde_within_bar": bool(max(mde_a, mde_b) <= PASS_BAR_BP)}
    res["mde"] = {"net_bp": mde_a, "filter_bp": mde_b, "pass_bar_bp": PASS_BAR_BP}
    res["gate"] = gate
    res["verdict"] = ("VALIDATED" if all(gate.values()) else
                      "UNDERPOWERED" if not gate["7_mde_within_bar"] else "NULL")
    res.update(protocol_fields(res))
    txt = json.dumps(res, indent=1, default=str)
    print(txt)
    if not a.synthetic:
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / "results.json").write_text(txt)
        filt.to_csv(OUT / "trades_filtered.csv", index=False)
        s.drop(columns=["i0"]).to_csv(OUT / "slots_standalone.csv", index=False)


if __name__ == "__main__":
    main()
