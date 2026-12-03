"""E1: expected change in volatility from the forecaster (C.OG 28/09 state variable; his pick 2026-12-01), and
direction-free trades on it. Brief: book section 17 (owner go 2026-12-01). Exploratory; review blocks only, sealed
blocks (test start >= 2025-04-01) written to a separate file, unopened. Lockbox untouched.

PART 1 (tool check). At every 5-minute mark 07:00-20:00, from data up to the minute before:
  realised  : log RV over the last 5 / 30 / 60 / 120 / 240 minutes, previous session, mean of previous 5 sessions
  forecaster: log( sigma_daily^2 x trailing-252-session share of daily variance in the window ) for the next H and the
              last H (the forecaster's time-of-day-shaped expectation)
  target    : log RV over the next H (H = 60, 240), inside the session
Models, fitted walk-forward per 6-month block on the 3 years before it (OLS):
  M0 no change           : next = last H
  M1 raw rate of change  : change ~ (last H - the H before it)            <- what C1-C3 used, in this form
  M2 forecaster only     : change ~ forecaster next-H vs last-H
  M3 expected change (EC): change ~ all realised + forecaster inputs       <- C.OG's "expected change in volatility"
Score: out-of-sample R^2 of the actual change (vs M0 = 0), pooled and per block; and smoothness (how much each
signal jumps from one 5-minute mark to the next, relative to its spread).
PART 2 (market finding, no direction view). First touch of each HL p50 / p75 line (each side), 07:00-20:00.
  bracket : buy stop line + 0.1 sigma, sell stop line - 0.1 sigma, from the minute after the touch; first fill
            wins, the other trigger is the stop (risk 0.2 sigma), target 2R, time exit 4 h / 22:00
  fade    : enter at the line, target the line inside (p50 -> open, p75 -> p50), stop the next line out
            (p75 / p90), time exit 4 h / 22:00
  rule    : EC (H = 60) in the calibration window's top third -> bracket, bottom third -> fade, else stand aside
  compared: always bracket, always fade, rule with EC shuffled within the block (placebo); R by EC fifth per arm
  costs   : COST % round trip (C1); pessimistic fills = headline (same-minute stop/target or both triggers -> worst
            case; the touch minute can stop a fade), optimistic = upper bound

  python scripts/vol-term-structure/e1_expected_vol.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import sys
import time

import numpy as np
import pandas as pd

import c1_calibration as C1
import c3_sweep as C3
from common import NMIN, TABLES, save_json

SEAL = C3.SEAL
HS = (60, 240)
MARKS = np.arange(420, 1201, 5)
BRK = 0.1
RNG = np.random.default_rng(20261204)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


class Vol:
    """point-in-time realised and forecaster-expected variance for any (session, minute, window)."""

    def __init__(self, X, fc):
        self.S = S = len(X["dates"])
        r2 = X["r"] ** 2
        self.cs = np.concatenate([np.zeros((S, 1)), np.cumsum(r2, 1)], 1)          # within-session cumulative
        day = r2.sum(1)
        ok = X["valid"] & (X["present"].mean(1) >= 0.5)
        self.sig2 = (fc["pit_sig_daily"].to_numpy() / 100) ** 2
        dser = pd.Series(np.where(ok, day, np.nan))
        self.prev1 = dser.shift(1).to_numpy()
        self.prev5 = dser.shift(1).rolling(5, min_periods=3).mean().to_numpy()
        # trailing share of daily variance for every 5-minute start and window length (causal: shift(1))
        self.share = {}
        for W in (5, 30, 60, 120, 240):
            starts = np.arange(0, NMIN - W + 1, 5)
            nx = np.stack([self.cs[:, m + W] - self.cs[:, m] for m in starts], 1)
            self.share[W] = pd.DataFrame(np.where(ok[:, None], nx / np.where(day > 0, day, np.nan)[:, None], np.nan)) \
                .shift(1).rolling(252, min_periods=120).mean().to_numpy()

    def rv(self, s, a, b):
        return self.cs[s, b] - self.cs[s, a]

    def fc(self, s, m, W):
        j = np.clip(m // 5, 0, self.share[W].shape[1] - 1)
        return self.sig2[s] * self.share[W][s, j]


def feats(V, s, m):
    """vectorised over arrays s, m. Uses minutes < m only for inputs; targets use minutes m .. m+H-1."""
    out = {}
    lg = lambda x, floor: np.log(np.maximum(x, floor))
    floor = V.sig2[s] * 1e-4
    for W in (5, 30, 60, 120, 240):
        a = np.maximum(m - W, 0)
        out[f"r{W}"] = lg(V.rv(s, a, m) * W / np.maximum(m - a, 1), floor * W / 60)
    out["d1"] = lg(V.prev1[s], floor * 20)
    out["d5"] = lg(V.prev5[s], floor * 20)
    out["lsig"] = np.log(V.sig2[s])
    for H in HS:
        out[f"fn{H}"] = lg(V.fc(s, m, H), floor * H / 60)               # forecaster: next H
        out[f"fp{H}"] = lg(V.fc(s, np.maximum(m - H, 0), H), floor * H / 60)   # forecaster: the last H (seasonal)
        ok = m + H <= NMIN
        out[f"y{H}"] = np.where(ok, lg(V.rv(s, m, np.minimum(m + H, NMIN)), floor * H / 60), np.nan)
        a2 = np.maximum(m - 2 * H, 0)
        out[f"rp{H}"] = lg(V.rv(s, a2, np.maximum(m - H, 0)) * H / np.maximum(np.maximum(m - H, 0) - a2, 1), floor * H / 60)
    return pd.DataFrame(out)


def design(F, H):
    last = F[f"r{H}"]
    chg = F[f"y{H}"] - last
    M1 = np.c_[np.ones(len(F)), last - F[f"rp{H}"]]
    M2 = np.c_[np.ones(len(F)), F[f"fn{H}"] - F[f"fp{H}"], F[f"fn{H}"] - last]
    cols = ["r5", "r30", "r60", "r120", "r240", "d1", "d5", "lsig", f"fn{H}", f"fp{H}"]
    M3 = np.c_[np.ones(len(F)), F[cols].to_numpy() - last.to_numpy()[:, None], F[f"fn{H}"] - F[f"fp{H}"]]
    return chg.to_numpy(), {"M1": M1, "M2": M2, "M3": M3}


def ols(A, y):
    return np.linalg.lstsq(A, y, rcond=None)[0]


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    V = Vol(X, fc)
    S = len(X["dates"])
    good = np.where(X["valid"] & np.isfinite(V.sig2) & np.isfinite(fc["pit_oh_p50"].to_numpy()))[0]
    ss = np.repeat(good, len(MARKS))
    mm = np.tile(MARKS, len(good))
    F = feats(V, ss, mm)
    F["s"], F["m"] = ss, mm
    F["date"] = X["dates"][ss]
    log(f"  {name}: {len(F)} marks  {time.time() - t0:.0f}s")
    # ---------------- touch events (first touch of HL p50 / p75 each side) + trade outcomes
    hi, lo, cl = X["hi"], X["lo"], X["cl"]
    op = fc["open"].to_numpy()
    sig = np.sqrt(V.sig2)
    Lv = {(k, p): fc[f"pit_{k}_{p}"].to_numpy() / 100 for k in ("oh", "ol") for p in ("p50", "p75", "p90")}
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    cost = C1.COST[name] / 100
    ev = []
    for s in good:
        o = op[s]
        Hs = np.where(np.isfinite(hi[s]), hi[s], -np.inf)
        Ls = np.where(np.isfinite(lo[s]), lo[s], np.inf)
        for side, key in ((1, "oh"), (-1, "ol")):
            for lvl, nxt, back in (("p50", "p75", None), ("p75", "p90", "p50")):
                line = o * (1 + side * Lv[(key, lvl)][s])
                hit = (Hs >= line) if side > 0 else (Ls <= line)
                if not hit.any():
                    continue
                m = int(np.argmax(hit))
                if m < 420 or m > 1200:
                    continue
                end = min(m + 240, NMIN)
                last_c = clf[s, end - 1]
                # bracket
                b = BRK * sig[s] * o
                up_t, dn_t = line + b, line - b
                h, l = Hs[m + 1:end], Ls[m + 1:end]
                iu = np.argmax(h >= up_t) if (h >= up_t).any() else None
                idn = np.argmax(l <= dn_t) if (l <= dn_t).any() else None
                res = {}
                for bound in ("pes", "opt"):
                    if iu is None and idn is None:
                        R = np.nan                                   # no fill: no trade
                    else:
                        if iu is not None and (idn is None or iu < idn or (iu == idn and bound == "opt")):
                            d, i0, ent = 1, iu, up_t
                        else:
                            d, i0, ent = -1, idn, dn_t
                        if iu is not None and idn is not None and iu == idn and bound == "pes":
                            R = -1.0                                 # both triggers in one minute: filled and stopped
                        else:
                            stp, tgt = ent - d * 2 * b, ent + d * 4 * b
                            hh, ll = h[i0:], l[i0:]
                            st = (ll <= stp) if d > 0 else (hh >= stp)
                            tg = (hh >= tgt) if d > 0 else (ll <= tgt)
                            if bound == "opt":
                                st = st.copy(); st[0] = False        # fill minute cannot stop (upper bound)
                            ist = np.argmax(st) if st.any() else 10 ** 6
                            itg = np.argmax(tg) if tg.any() else 10 ** 6
                            if itg < ist or (itg == ist and bound == "opt" and itg < 10 ** 6):
                                R = 2.0
                            elif ist < 10 ** 6:
                                R = -1.0
                            else:
                                R = d * (last_c - ent) / (2 * b)
                        R -= cost * o / (2 * b)
                    res["brk_" + bound] = R
                # fade
                out = o * (1 + side * Lv[(key, nxt)][s])
                inn = o if back is None else o * (1 + side * Lv[(key, back)][s])
                risk, rew = abs(out - line), abs(line - inn)
                for bound, start in (("pes", m), ("opt", m + 1)):
                    h2, l2 = Hs[start:end], Ls[start:end]
                    st = (h2 >= out) if side > 0 else (l2 <= out)
                    tg = (l2 <= inn) if side > 0 else (h2 >= inn)
                    if bound == "pes":
                        tg = tg.copy(); tg[0] = False               # the touch minute can stop, not pay
                    ist = np.argmax(st) if st.any() else 10 ** 6
                    itg = np.argmax(tg) if tg.any() else 10 ** 6
                    if itg < ist:
                        R = rew / risk
                    elif ist < 10 ** 6:
                        R = -1.0
                    else:
                        R = -side * (last_c - line) / risk
                    res["fade_" + bound] = R - cost * o / risk
                ev.append((s, m, side, int(lvl == "p75"), res["brk_pes"], res["brk_opt"], res["fade_pes"], res["fade_opt"]))
    E = pd.DataFrame(ev, columns=["s", "m", "side", "is75", "brk_pes", "brk_opt", "fade_pes", "fade_opt"])
    FE = feats(V, E["s"].to_numpy(), E["m"].to_numpy())
    E = pd.concat([E.reset_index(drop=True), FE], axis=1)
    E["date"] = X["dates"][E["s"].to_numpy()]
    log(f"  {name}: {len(E)} first touches  {time.time() - t0:.0f}s")
    # ---------------- walk-forward
    tool = {H: {"rows": []} for H in HS}
    E["EC60"] = np.nan
    E["EC240"] = np.nan
    smooth_src = []
    for c0, t0b, t1 in C1.blocks():
        cal = F[(F.date >= c0) & (F.date < t0b)]
        te = F[(F.date >= t0b) & (F.date < t1)]
        if len(cal) < 5000 or len(te) < 500:
            continue
        for H in HS:
            ycal, Mc = design(cal, H)
            yte, Mt = design(te, H)
            okc = np.isfinite(ycal) & np.all([np.isfinite(M).all(1) for M in Mc.values()], 0)
            okt = np.isfinite(yte) & np.all([np.isfinite(M).all(1) for M in Mt.values()], 0)
            pr = {"date": te["date"].to_numpy()[okt], "y": yte[okt], "sealed": t0b >= SEAL, "M0": np.zeros(okt.sum())}
            for k in Mc:
                beta = ols(Mc[k][okc], ycal[okc])
                pr[k] = Mt[k][okt] @ beta
                if k == "M3":
                    yE, ME = design(E.loc[(E.date >= t0b) & (E.date < t1)], H)
                    idx = E.index[(E.date >= t0b) & (E.date < t1)]
                    E.loc[idx, f"EC{H}"] = ME["M3"] @ beta
                    # calibration-window EC on touches (for the tercile thresholds)
                    calE = E[(E.date >= c0) & (E.date < t0b)]
                    if len(calE):
                        _, MEc = design(calE, H)
                        E.loc[calE.index, f"ECcal{H}_{t0b.date()}"] = MEc["M3"] @ beta
                if H == 60 and k in ("M1", "M3"):
                    v = Mt[k][okt] @ beta
                    smooth_src.append((k, te["s"].to_numpy()[okt], te["m"].to_numpy()[okt], v))
            tool[H]["rows"].append(pr)
        log(f"    block {t0b.date()} fitted")
    # tool-check summary
    out = {"instrument": name, "label": "E1 expected change in vol (exploratory), all blocks (seal off: VTS_SEAL unset)", "review_until": str(SEAL.date())}
    sealed_out = {"instrument": name, "label": "E1 SEALED blocks: open once, for the recorded picks only"}
    for H in HS:
        for sealed, dst in ((False, out), (True, sealed_out)):
            rr = [r for r in tool[H]["rows"] if r["sealed"] == sealed]
            if not rr:
                continue
            y = np.concatenate([r["y"] for r in rr])
            sse0 = (y ** 2).sum()
            res = {k: round(float(1 - ((y - np.concatenate([r[k] for r in rr])) ** 2).sum() / sse0), 4) for k in ("M1", "M2", "M3")}
            res["corr_EC_actual"] = round(float(np.corrcoef(np.concatenate([r["M3"] for r in rr]), y)[0, 1]), 4)
            res["per_block_M3"] = [round(float(1 - ((r["y"] - r["M3"]) ** 2).sum() / (r["y"] ** 2).sum()), 4) for r in rr]
            res["per_block_M1"] = [round(float(1 - ((r["y"] - r["M1"]) ** 2).sum() / (r["y"] ** 2).sum()), 4) for r in rr]
            res["n"] = int(len(y))
            dst[f"tool_H{H}"] = res
    # smoothness (review only): std of the 5-minute step / std of the level, and the same for its 30-minute change
    sm = {}
    for k in ("M1", "M3"):
        parts = [(s, m, v) for kk, s, m, v in smooth_src if kk == k]
        s_ = np.concatenate([p[0] for p in parts]); m_ = np.concatenate([p[1] for p in parts]); v_ = np.concatenate([p[2] for p in parts])
        D = pd.DataFrame({"s": s_, "m": m_, "v": v_}).sort_values(["s", "m"])
        D = D[X["dates"][D["s"].to_numpy()] < SEAL]
        st = D.groupby("s")["v"].diff()
        d30 = D.groupby("s")["v"].diff(6)
        acc = d30.groupby(D["s"]).diff(6)
        sm[k] = {"step_over_level": round(float(st.std() / D["v"].std()), 3),
                 "lag1_autocorr": round(float(D["v"].corr(D.groupby("s")["v"].shift(1))), 3),
                 "accel30_lag1_autocorr": round(float(acc.corr(acc.groupby(D["s"]).shift(1))), 3)}
    out["smoothness_H60"] = sm
    # ---------------- trades
    def trades(sealed):
        rows = []
        for c0, t0b, t1 in C1.blocks():
            if (t0b >= SEAL) != sealed:
                continue
            col = f"ECcal60_{t0b.date()}"
            if col not in E.columns:
                continue
            cal = E[col].dropna()
            if len(cal) < 100:
                continue
            lo_t, hi_t = np.quantile(cal, [1 / 3, 2 / 3])
            te = E[(E.date >= t0b) & (E.date < t1)].dropna(subset=["EC60"]).copy()
            te["arm"] = np.where(te.EC60 >= hi_t, "bracket", np.where(te.EC60 <= lo_t, "fade", "none"))
            perm = RNG.permutation(te.EC60.to_numpy())
            te["arm_placebo"] = np.where(perm >= hi_t, "bracket", np.where(perm <= lo_t, "fade", "none"))
            te["q"] = pd.qcut(te.EC60.rank(method="first"), 5, labels=False)
            rows.append(te)
        if not rows:
            return None
        T = pd.concat(rows)
        u, inv = np.unique(T["date"].astype(str), return_inverse=True)
        B = RNG.integers(0, len(u), (1000, len(u)))

        def stat(r):
            r = np.asarray(r, float)
            m = np.isfinite(r)
            if m.sum() < 20:
                return {"n": int(m.sum())}
            sums = np.bincount(inv[m], r[m], len(u)); cnt = np.bincount(inv[m], minlength=len(u))
            bs = sums[B].sum(1) / np.maximum(cnt[B].sum(1), 1)
            return {"n": int(m.sum()), "meanR": round(float(r[m].mean()), 4), "ci95": [round(float(np.percentile(bs, 2.5)), 4), round(float(np.percentile(bs, 97.5)), 4)],
                    "totalR": round(float(r[m].sum()), 1)}
        res = {}
        for b in ("pes", "opt"):
            rule = np.where(T.arm == "bracket", T[f"brk_{b}"], np.where(T.arm == "fade", T[f"fade_{b}"], np.nan))
            plac = np.where(T.arm_placebo == "bracket", T[f"brk_{b}"], np.where(T.arm_placebo == "fade", T[f"fade_{b}"], np.nan))
            res[b] = {"always_bracket": stat(T[f"brk_{b}"]), "always_fade": stat(T[f"fade_{b}"]), "rule": stat(rule), "rule_placebo": stat(plac),
                      "rule_bracket_part": stat(np.where(T.arm == "bracket", T[f"brk_{b}"], np.nan)),
                      "rule_fade_part": stat(np.where(T.arm == "fade", T[f"fade_{b}"], np.nan)),
                      "bracket_by_EC_fifth": [stat(np.where(T.q == q, T[f"brk_{b}"], np.nan)) for q in range(5)],
                      "fade_by_EC_fifth": [stat(np.where(T.q == q, T[f"fade_{b}"], np.nan)) for q in range(5)],
                      "by_line": {lv: {"bracket": stat(np.where(T.is75 == i, T[f"brk_{b}"], np.nan)), "fade": stat(np.where(T.is75 == i, T[f"fade_{b}"], np.nan))} for lv, i in (("p50", 0), ("p75", 1))}}
        return res
    out["trades"] = trades(False)
    sealed_out["trades"] = trades(True)
    save_json(out, TABLES / f"e1_expected_vol_{name}.json")
    save_json(sealed_out, TABLES / f"e1_SEALED_{name}.json")
    t = out.get("tool_H60", {})
    tr = out["trades"]["pes"] if out["trades"] else {}
    log(f"  {name}: R2 H60 M1 {t.get('M1')} M2 {t.get('M2')} M3 {t.get('M3')} | always_brk {tr.get('always_bracket', {}).get('meanR')} "
        f"always_fade {tr.get('always_fade', {}).get('meanR')} rule {tr.get('rule', {}).get('meanR')} placebo {tr.get('rule_placebo', {}).get('meanR')}  {time.time() - t0:.0f}s")


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GBPUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"e1_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    log(f"E1 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
