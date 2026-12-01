"""E3: fill check of the E2 bracket with real bid/ask quotes (owner go 2026-12-01). Book section 18, "Brief E3".
Tool check on fills, then market finding. Review blocks only: the bid/ask file is read only before 2025-04-01 00:00
UTC, so nothing from the sealed blocks is touched.

Same first touches, same expected-change gates (E1/E2 walk-forward) as E2. Fills from data/m1_bidask/<key>_m1.parquet:
  buy stop  : fills when the ASK high reaches the trigger, at the trigger (or the ask open if it opened beyond)
  sell stop : fills when the BID low reaches the trigger, at the trigger (or the bid open if it opened beyond)
  long exit : stop when the BID low reaches it (at the stop or the bid open if beyond); target when the BID high
              reaches it; time exit at the bid close
  short exit: mirror on the ASK
  slippage  : 0 / 0.5 / 1 x the instrument's median spread, added against us on the entry and on stop exits
  no quote in a minute = nothing can fill in it. Pessimistic: both triggers in one minute = filled and stopped; stop
  before target inside a minute. No other cost (the spread is now explicit).
R = signed exit - entry, over the nominal risk 2b. Also the E2 mid-price R for the same trades (E2.bracket, with the
E2 cost) for a like-for-like comparison.
Designs: b 0.05 / 0.10 sigma x target 2R / 3R / next line x gate EC 1 h / 4 h top fifth, exit 4 h.

  python scripts/vol-term-structure/e3_fill_check.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import itertools
import sys
import time

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

import c1_calibration as C1
import c3_sweep as C3
import e1_expected_vol as E1
import e2_bracket_sweep as E2
from common import INSTRUMENTS, NMIN, ROOT, TABLES, load_events, save_json

SEAL = C3.SEAL
CUT_UTC = pd.Timestamp("2025-04-01 00:00:00")          # read nothing from the sealed blocks
BS = (0.05, 0.10)
TGTS = ("2R", "3R", "line")
SLIPS = (0.0, 0.5, 1.0)
EXIT = 240
RNG = np.random.default_rng(20261206)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def quotes(name, dates):
    """bid/ask OHLC on the (session, minute) grid; NaN where no quote."""
    key = INSTRUMENTS[name][0]
    g = np.load(C1.DATA / f"a1_grid_{name}.npz", allow_pickle=True)
    pos = {str(d): i for i, d in enumerate(g["dates"])}
    utc0 = g["utc0"][[pos[str(d.date())] for d in dates]].astype(np.int64)
    tb = pq.read_table(C1.IN_ROOT / "data" / "m1_bidask" / f"{key}_m1.parquet",
                       columns=["time", "bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c"],
                       filters=[("time", "<", CUT_UTC)]).to_pandas()
    assert tb["time"].max() < CUT_UTC, "sealed-period guard"
    ts = tb["time"].to_numpy().astype("datetime64[s]").astype(np.int64)          # naive UTC -> epoch seconds
    order = np.argsort(utc0)
    si = np.searchsorted(utc0[order], ts, side="right") - 1
    ok = si >= 0
    s = np.full(len(ts), -1); s[ok] = order[si[ok]]
    k = np.where(ok, (ts - utc0[np.maximum(s, 0)]) // 60, -1)
    ok &= (k >= 0) & (k < NMIN)
    Q = {}
    for c in ("bid_o", "bid_h", "bid_l", "bid_c", "ask_o", "ask_h", "ask_l", "ask_c"):
        a = np.full((len(dates), NMIN), np.nan)
        a[s[ok], k[ok]] = tb[c].to_numpy()[ok]
        Q[c] = a
    spr = (Q["ask_c"] - Q["bid_c"]).ravel()
    Q["med_spread"] = float(np.nanmedian(spr[spr > 0]))
    Q["utc0"] = utc0
    return Q


def bracket_q(Q, s, m, line, b, tgt_up, tgt_dn, slip):
    """pessimistic R with bid/ask fills; returns (R, info) or (nan, None) for no fill / no trade."""
    end = min(m + 1 + EXIT, NMIN)
    sl = slice(m + 1, end)
    ah, bl = Q["ask_h"][s, sl], Q["bid_l"][s, sl]
    up_t, dn_t = line + b, line - b
    au = np.nan_to_num(ah, nan=-np.inf) >= up_t
    ad = np.nan_to_num(bl, nan=np.inf) <= dn_t
    iu = int(np.argmax(au)) if au.any() else None
    idn = int(np.argmax(ad)) if ad.any() else None
    if iu is None and idn is None:
        return np.nan, None
    if iu is not None and idn is not None and iu == idn:
        return -1.0 - 2 * slip / (2 * b), {"same_minute": True}
    if iu is not None and (idn is None or iu < idn):
        d, i0 = 1, iu
        ao = Q["ask_o"][s, m + 1 + i0]
        ent = max(up_t, ao if np.isfinite(ao) else up_t) + slip
        tg_p = tgt_up
    else:
        d, i0 = -1, idn
        bo = Q["bid_o"][s, m + 1 + i0]
        ent = min(dn_t, bo if np.isfinite(bo) else dn_t) - slip
        tg_p = tgt_dn
    trig = up_t if d > 0 else dn_t
    if tg_p is None or (d > 0 and tg_p <= trig) or (d < 0 and tg_p >= trig):
        return np.nan, None
    stp = trig - d * 2 * b
    j0 = m + 1 + i0
    if d > 0:
        xo, xh, xl, xc = (Q[c][s, j0:end] for c in ("bid_o", "bid_h", "bid_l", "bid_c"))
        st = np.nan_to_num(xl, nan=np.inf) <= stp
        tg = np.nan_to_num(xh, nan=-np.inf) >= tg_p
    else:
        xo, xh, xl, xc = (Q[c][s, j0:end] for c in ("ask_o", "ask_h", "ask_l", "ask_c"))
        st = np.nan_to_num(xh, nan=-np.inf) >= stp
        tg = np.nan_to_num(xl, nan=np.inf) <= tg_p
    tg = tg.copy(); tg[0] = False                     # the fill minute can stop us but cannot pay (order unknown)
    ist = int(np.argmax(st)) if st.any() else 10 ** 6
    itg = int(np.argmax(tg)) if tg.any() else 10 ** 6
    if itg < ist:
        ex = tg_p
    elif ist < 10 ** 6:
        o_ = xo[ist]
        gap = np.isfinite(o_) and ((d > 0 and o_ < stp) or (d < 0 and o_ > stp))
        ex = (o_ if gap else stp) - d * slip
    else:
        fin = xc[np.isfinite(xc)]
        ex = fin[-1] if len(fin) else ent
    sp_fill = Q["ask_o"][s, j0] - Q["bid_o"][s, j0]
    return d * (ex - ent) / (2 * b), {"same_minute": False, "spread_fill": sp_fill,
                                      "entry_worse": d * (ent - trig) - slip}


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    V = E1.Vol(X, fc)
    Q = quotes(name, X["dates"])
    med = Q["med_spread"]
    log(f"  {name}: quotes on grid, median spread {med:.6g}  {time.time() - t0:.0f}s")
    good = np.where(X["valid"] & np.isfinite(V.sig2) & np.isfinite(fc["pit_oh_p50"].to_numpy()))[0]
    ss = np.repeat(good, len(E1.MARKS)); mm = np.tile(E1.MARKS, len(good))
    F = E1.feats(V, ss, mm); F["date"] = X["dates"][ss]
    hi, lo, cl = X["hi"], X["lo"], X["cl"]
    op = fc["open"].to_numpy(); sig = np.sqrt(V.sig2)
    Lv = {(k, p): fc[f"pit_{k}_{p}"].to_numpy() / 100 for k in ("oh", "ol") for p in ("p50", "p75", "p90")}
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    cost = C1.COST[name] / 100
    ev_t = load_events(INSTRUMENTS[name][1])["t"]
    ev_s = pd.DatetimeIndex(ev_t).tz_convert("UTC").tz_localize(None).to_numpy().astype("datetime64[s]").astype(np.int64)
    combos = list(itertools.product(BS, TGTS))
    rows = []
    for s in good:
        if X["dates"][s] >= SEAL:
            continue
        o = op[s]
        Hs = np.where(np.isfinite(hi[s]), hi[s], -np.inf); Ls = np.where(np.isfinite(lo[s]), lo[s], np.inf)
        for side, key in ((1, "oh"), (-1, "ol")):
            for lvl, nxt, back in (("p50", "p75", None), ("p75", "p90", "p50")):
                line = o * (1 + side * Lv[(key, lvl)][s])
                hit = (Hs >= line) if side > 0 else (Ls <= line)
                if not hit.any():
                    continue
                m = int(np.argmax(hit))
                if m < 420 or m > 1200:
                    continue
                outer = o * (1 + side * Lv[(key, nxt)][s])
                inner = o if back is None else o * (1 + side * Lv[(key, back)][s])
                lu, ld = (outer, inner) if side > 0 else (inner, outer)
                t_utc = Q["utc0"][s] + 60 * m
                j = np.searchsorted(ev_s, t_utc)
                near = any(abs(ev_s[q] - t_utc) <= 300 for q in (j - 1, j) if 0 <= q < len(ev_s))
                rec = {"s": s, "m": m, "is75": int(lvl == "p75"), "release5": near}
                for b_, tg in combos:
                    b = b_ * sig[s] * o
                    tu, td = (lu, ld) if tg == "line" else (line + b + float(tg[0]) * 2 * b, line - b - float(tg[0]) * 2 * b)
                    rec[f"mid|{b_}|{tg}"] = E2.bracket(Hs, Ls, clf[s], m, line, b, tu, td, EXIT, cost, o)[0]
                    for sp in SLIPS:
                        R, info = bracket_q(Q, s, m, line, b, tu, td, sp * med)
                        rec[f"q|{b_}|{tg}|{sp}"] = R
                        if sp == 0 and info is not None and not info["same_minute"]:
                            rec[f"spr|{b_}|{tg}"] = info["spread_fill"]
                            rec[f"worse|{b_}|{tg}"] = info["entry_worse"]
                rows.append(rec)
    E = pd.DataFrame(rows)
    E = pd.concat([E, E1.feats(V, E["s"].to_numpy(), E["m"].to_numpy())], axis=1)
    E["date"] = X["dates"][E["s"].to_numpy()]
    log(f"  {name}: {len(E)} review touches simulated  {time.time() - t0:.0f}s")
    # gates: identical construction to E2 (walk-forward EC, calibration-window top fifth)
    gm = {H: np.zeros(len(E), bool) for H in E1.HS}
    blk = np.full(len(E), -1)
    for bi, (c0, tb, t1) in enumerate(C1.blocks()):
        if tb >= SEAL:
            continue
        cal = F[(F.date >= c0) & (F.date < tb)]
        te_idx = E.index[(E.date >= tb) & (E.date < t1)]
        ca_idx = E.index[(E.date >= c0) & (E.date < tb)]
        if len(cal) < 5000 or len(te_idx) == 0 or len(ca_idx) < 100:
            continue
        blk[te_idx] = bi
        for H in E1.HS:
            ycal, Mc = E1.design(cal, H)
            ok = np.isfinite(ycal) & np.isfinite(Mc["M3"]).all(1)
            beta = E1.ols(Mc["M3"][ok], ycal[ok])
            ec_te = E1.design(E.loc[te_idx], H)[1]["M3"] @ beta
            ec_ca = E1.design(E.loc[ca_idx], H)[1]["M3"] @ beta
            thr = np.quantile(ec_ca[np.isfinite(ec_ca)], 0.8)
            gm[H][te_idx] = np.isfinite(ec_te) & (ec_te >= thr)
    d = E["date"].astype(str).to_numpy()
    u, inv = np.unique(d, return_inverse=True)
    B = RNG.integers(0, len(u), (1000, len(u)))

    def stat(r, mask):
        m = mask & np.isfinite(r)
        if m.sum() < 20:
            return {"n": int(m.sum())}
        sums = np.bincount(inv[m], r[m], len(u)); cnt = np.bincount(inv[m], minlength=len(u))
        bs = sums[B].sum(1) / np.maximum(cnt[B].sum(1), 1)
        per = [float(r[m & (blk == k)].mean()) for k in np.unique(blk[m]) if (m & (blk == k)).sum() >= 5]
        return {"n": int(m.sum()), "meanR": round(float(r[m].mean()), 4), "lo": round(float(np.percentile(bs, 2.5)), 4),
                "hi": round(float(np.percentile(bs, 97.5)), 4), "totalR": round(float(r[m].sum()), 1),
                "blocks_pos": sum(x > 0 for x in per), "n_blocks": len(per)}
    out = {"instrument": name, "label": "E3 bid/ask fill check (review blocks only; bid/ask read < 2025-04-01 UTC)",
           "median_spread": med, "designs": []}
    for H in E1.HS:
        g = gm[H] & (blk >= 0)
        for b_, tg in combos:
            rec = {"gate": f"EC{H}_top5th", "b": b_, "target": tg, "mid_E2_cost": stat(E[f"mid|{b_}|{tg}"].to_numpy(float), g)}
            for sp in SLIPS:
                rec[f"bidask_slip{sp}"] = stat(E[f"q|{b_}|{tg}|{sp}"].to_numpy(float), g)
            rel = E["release5"].to_numpy(bool)
            rec["bidask_slip1_release5"] = stat(E[f"q|{b_}|{tg}|1.0"].to_numpy(float), g & rel)
            rec["bidask_slip1_no_release"] = stat(E[f"q|{b_}|{tg}|1.0"].to_numpy(float), g & ~rel)
            if f"spr|{b_}|{tg}" in E:
                spf = E.loc[g, f"spr|{b_}|{tg}"].dropna(); wr = E.loc[g, f"worse|{b_}|{tg}"].dropna()
                rec["spread_at_fill_median_x"] = round(float(spf.median() / med), 2) if len(spf) else None
                rec["spread_at_fill_p90_x"] = round(float(spf.quantile(0.9) / med), 2) if len(spf) else None
                rec["entry_worse_than_1spread_share"] = round(float((wr > med).mean()), 3) if len(wr) else None
                rec["risk_in_spreads_median"] = round(float(np.median((2 * b_ * sig[E.loc[g, 's']] * op[E.loc[g, 's']])) / med), 1)
            out["designs"].append(rec)
    save_json(out, TABLES / f"e3_fill_check_{name}.json")
    log(f"  {name}: done {time.time() - t0:.0f}s")
    for r in out["designs"]:
        f = lambda x: f"{x.get('meanR', float('nan')):+.3f}[{x.get('lo', float('nan')):+.2f}]" if "meanR" in x else f"n{x['n']}"
        log(f"   {r['gate']} b{r['b']} {r['target']}: mid {f(r['mid_E2_cost'])} | ba0 {f(r['bidask_slip0.0'])} ba.5 {f(r['bidask_slip0.5'])} "
            f"ba1 {f(r['bidask_slip1.0'])} | rel {f(r['bidask_slip1_release5'])} norel {f(r['bidask_slip1_no_release'])} | "
            f"spr@fill {r.get('spread_at_fill_median_x')}x p90 {r.get('spread_at_fill_p90_x')}x worse>1spr {r.get('entry_worse_than_1spread_share')} risk/spr {r.get('risk_in_spreads_median')}")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"e3_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"E3 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
