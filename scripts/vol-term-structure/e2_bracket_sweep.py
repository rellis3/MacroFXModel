"""E2: tune the direction-free bracket from E1 (owner go 2026-12-01: tune first, GOLD / EURUSD / NQ). Book section 18.
Exploratory, full grid kept. Review blocks only (test start < 2025-04-01); sealed blocks to e2_SEALED_<I>.json, unopened.

Event: first touch of each HL p50 / p75 line (each side), 07:00-20:00. Expected change in vol (EC) at H = 60 and 240
from the E1 model (walk-forward OLS per block), read from data before the touch minute.
Bracket: buy stop line + b, sell stop line - b (b in sigma_daily units), active from the minute after the touch; first
fill wins and the other trigger is the stop (risk 2b).
  b       : 0.05 / 0.10 / 0.15 / 0.20 sigma
  target  : 1R / 2R / 3R / "line" = the next forecast line in the fill's direction (p50 upper: up -> p75, down -> open;
            p75 upper: up -> p90, down -> p50; mirrored for the lower lines); a line already inside the fill -> no trade
  exit    : 60 / 120 / 240 minutes after the touch (and 22:00), at the last close
  gate    : always / EC top third / EC top fifth of the calibration window's touches, EC at H = 60 or 240
Pessimistic fills (headline): both triggers in one minute = filled and stopped; stop before target inside a minute.
Optimistic = the fill minute cannot stop. Costs C1.COST per round trip.

  python scripts/vol-term-structure/e2_bracket_sweep.py [INSTR ...]
"""
import os
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")
import itertools
import sys
import time

import numpy as np
import pandas as pd

import c1_calibration as C1
import c3_sweep as C3
import e1_expected_vol as E1
from common import NMIN, TABLES, save_json

SEAL = C3.SEAL
BS = (0.05, 0.10, 0.15, 0.20)
TGTS = ("1R", "2R", "3R", "line")
EXITS = (60, 120, 240)
RNG = np.random.default_rng(20261205)
LOG = None


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.write(s + "\n")
    LOG.flush()


def bracket(Hs, Ls, clf_s, m, line, b, tgt_up, tgt_dn, ex, cost, o):
    """R for (pes, opt). tgt_up / tgt_dn: target prices for an up / down fill (None = use R multiple)."""
    end = min(m + 1 + ex, NMIN)
    h, l = Hs[m + 1:end], Ls[m + 1:end]
    if len(h) == 0:
        return np.nan, np.nan
    up_t, dn_t = line + b, line - b
    au, ad = h >= up_t, l <= dn_t
    iu = int(np.argmax(au)) if au.any() else None
    idn = int(np.argmax(ad)) if ad.any() else None
    if iu is None and idn is None:
        return np.nan, np.nan
    last_c = clf_s[end - 1]
    out = []
    for bound in ("pes", "opt"):
        if iu is not None and idn is not None and iu == idn and bound == "pes":
            out.append(-1.0 - cost * o / (2 * b))
            continue
        if iu is not None and (idn is None or iu <= idn):
            d, i0, ent, tg_p = 1, iu, up_t, tgt_up
        else:
            d, i0, ent, tg_p = -1, idn, dn_t, tgt_dn
        if tg_p is None or (d > 0 and tg_p <= ent) or (d < 0 and tg_p >= ent):
            out.append(np.nan)
            continue
        stp = ent - d * 2 * b
        hh, ll = h[i0:], l[i0:]
        st = (ll <= stp) if d > 0 else (hh >= stp)
        tg = (hh >= tg_p) if d > 0 else (ll <= tg_p)
        if bound == "opt":
            st = st.copy(); st[0] = False
        ist = int(np.argmax(st)) if st.any() else 10 ** 6
        itg = int(np.argmax(tg)) if tg.any() else 10 ** 6
        if itg < ist or (itg == ist and itg < 10 ** 6 and bound == "opt"):
            R = abs(tg_p - ent) / (2 * b)
        elif ist < 10 ** 6:
            R = -1.0
        else:
            R = d * (last_c - ent) / (2 * b)
        out.append(R - cost * o / (2 * b))
    return out[0], out[1]


def run(name):
    t0 = time.time()
    X = C1.features(name)
    fc = C3.forecast(name, X["dates"])
    V = E1.Vol(X, fc)
    good = np.where(X["valid"] & np.isfinite(V.sig2) & np.isfinite(fc["pit_oh_p50"].to_numpy()))[0]
    ss = np.repeat(good, len(E1.MARKS)); mm = np.tile(E1.MARKS, len(good))
    F = E1.feats(V, ss, mm); F["s"], F["m"] = ss, mm; F["date"] = X["dates"][ss]
    hi, lo, cl = X["hi"], X["lo"], X["cl"]
    op = fc["open"].to_numpy(); sig = np.sqrt(V.sig2)
    Lv = {(k, p): fc[f"pit_{k}_{p}"].to_numpy() / 100 for k in ("oh", "ol") for p in ("p50", "p75", "p90")}
    clf = pd.DataFrame(cl).ffill(axis=1).to_numpy()
    cost = C1.COST[name] / 100
    combos = list(itertools.product(BS, TGTS, EXITS))
    ev, R = [], []
    for s in good:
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
                lu, ld = (outer, inner) if side > 0 else (inner, outer)       # next line above / below
                row = []
                for b_, tg, ex in combos:
                    b = b_ * sig[s] * o
                    if tg == "line":
                        tu, td = lu, ld
                    else:
                        k = float(tg[0])
                        tu, td = line + b + k * 2 * b, line - b - k * 2 * b
                    row.extend(bracket(Hs, Ls, clf[s], m, line, b, tu, td, ex, cost, o))
                ev.append((s, m, side, int(lvl == "p75")))
                R.append(row)
    E = pd.DataFrame(ev, columns=["s", "m", "side", "is75"])
    RA = np.array(R, float)                                                 # n x (len(combos) * 2)
    E = pd.concat([E, E1.feats(V, E["s"].to_numpy(), E["m"].to_numpy())], axis=1)
    E["date"] = X["dates"][E["s"].to_numpy()]
    log(f"  {name}: {len(E)} touches x {len(combos)} designs simulated  {time.time() - t0:.0f}s")
    # EC per block (walk-forward), plus calibration-window EC for the gate thresholds
    gate = {}
    for c0, tb, t1 in C1.blocks():
        cal = F[(F.date >= c0) & (F.date < tb)]
        if len(cal) < 5000:
            continue
        te_idx = E.index[(E.date >= tb) & (E.date < t1)]
        ca_idx = E.index[(E.date >= c0) & (E.date < tb)]
        if len(te_idx) == 0 or len(ca_idx) < 100:
            continue
        g = {"sealed": tb >= SEAL, "idx": te_idx}
        for H in E1.HS:
            ycal, Mc = E1.design(cal, H)
            ok = np.isfinite(ycal) & np.isfinite(Mc["M3"]).all(1)
            beta = E1.ols(Mc["M3"][ok], ycal[ok])
            ec_te = E1.design(E.loc[te_idx], H)[1]["M3"] @ beta
            ec_ca = E1.design(E.loc[ca_idx], H)[1]["M3"] @ beta
            ec_ca = ec_ca[np.isfinite(ec_ca)]
            g[f"EC{H}"] = ec_te
            g[f"thr{H}"] = (np.quantile(ec_ca, 2 / 3), np.quantile(ec_ca, 0.8))
        gate[str(tb.date())] = g
    log(f"  {name}: gates fitted {time.time() - t0:.0f}s")
    dates = E["date"].astype(str).to_numpy()
    is75 = E["is75"].to_numpy()

    def summarise(sealed):
        blocks = [(k, g) for k, g in gate.items() if g["sealed"] == sealed]
        if not blocks:
            return []
        idx = np.concatenate([g["idx"] for _, g in blocks])
        blk = np.concatenate([[i] * len(g["idx"]) for i, (_, g) in enumerate(blocks)])
        masks = {"always": np.ones(len(idx), bool)}
        for H in E1.HS:
            ec = np.concatenate([g[f"EC{H}"] for _, g in blocks])
            t3 = np.concatenate([[g[f"thr{H}"][0]] * len(g["idx"]) for _, g in blocks])
            t5 = np.concatenate([[g[f"thr{H}"][1]] * len(g["idx"]) for _, g in blocks])
            masks[f"EC{H}_top3rd"] = np.isfinite(ec) & (ec >= t3)
            masks[f"EC{H}_top5th"] = np.isfinite(ec) & (ec >= t5)
        d = dates[idx]
        u, inv = np.unique(d, return_inverse=True)
        B = RNG.integers(0, len(u), (500, len(u)))
        rows = []
        for ci, (b_, tg, ex) in enumerate(combos):
            for bi, bound in enumerate(("pes", "opt")):
                r_all = RA[idx, 2 * ci + bi]
                for gname, gm in masks.items():
                    for lname, lm in (("both", np.ones(len(idx), bool)), ("p50", is75[idx] == 0), ("p75", is75[idx] == 1)):
                        m = gm & lm & np.isfinite(r_all)
                        if bound == "opt" and lname != "both":
                            continue
                        rec = {"b": b_, "target": tg, "exit": ex, "fill": bound, "gate": gname, "line": lname, "n": int(m.sum())}
                        if m.sum() >= 30:
                            r = r_all[m]
                            sums = np.bincount(inv[m], r, len(u)); cnt = np.bincount(inv[m], minlength=len(u))
                            bs = sums[B].sum(1) / np.maximum(cnt[B].sum(1), 1)
                            per_blk = [float(r_all[m & (blk == k)].mean()) for k in range(len(blocks)) if (m & (blk == k)).sum() >= 5]
                            rec.update(meanR=round(float(r.mean()), 4), lo=round(float(np.percentile(bs, 2.5)), 4),
                                       hi=round(float(np.percentile(bs, 97.5)), 4), totalR=round(float(r.sum()), 1),
                                       win=round(float((r > 0).mean()), 3), blocks_pos=sum(x > 0 for x in per_blk), n_blocks=len(per_blk))
                        rows.append(rec)
        return rows

    rev = summarise(False)
    save_json({"instrument": name, "label": "E2 bracket sweep, REVIEW blocks only (test start < 2025-04-01)",
               "designs": len(combos), "gates": 5, "rows": rev}, TABLES / f"e2_bracket_{name}.json")
    save_json({"instrument": name, "label": "E2 SEALED blocks: open once, for the recorded picks only", "rows": summarise(True)},
              TABLES / f"e2_SEALED_{name}.json")
    best = sorted([r for r in rev if r.get("meanR") is not None and r["fill"] == "pes" and r["line"] == "both"], key=lambda r: -r["meanR"])[:3]
    log(f"  {name}: done {time.time() - t0:.0f}s; top3 (pes, both lines): " + " | ".join(
        f"b{r['b']} {r['target']} {r['exit']}m {r['gate']} {r['meanR']:+.3f} [{r['lo']:+.3f},{r['hi']:+.3f}] n{r['n']} {r['blocks_pos']}/{r['n_blocks']}" for r in best))


if __name__ == "__main__":
    names = sys.argv[1:] or ["EURUSD", "GOLD", "NQ"]
    LOG = open(C1.DATA / f"e2_{'_'.join(names)}.log", "a", encoding="utf-8")
    C1.LOG = LOG
    E1.LOG = LOG
    log(f"E2 start {pd.Timestamp.now()}  {names}")
    for n in names:
        run(n)
