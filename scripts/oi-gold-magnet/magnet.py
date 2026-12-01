#!/usr/bin/env python3
"""oi-gold-magnet (forge/OI_GOLD_MAGNET_PREREG.md): reach / close-pin of OI Profile lines vs distance-matched placebos, plus expiry-window hold.
    python scripts/oi-gold-magnet/magnet.py <dataDir> <outDir> [--zero-only]
dataDir = data/oi_gold_history (profiles_T2.jsonl, sessions_T2.jsonl, m1/GOLD.parquet, touches_outcomes_T2.parquet).
Sites and placebos come from scripts/oi-profile-gold-history/events.py (sites_of, sessions), unchanged.
--zero-only runs only the §4 zero control (no real-site outcome is computed).
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

D, OUT = Path(sys.argv[1]), Path(sys.argv[2])
ZERO_ONLY = "--zero-only" in sys.argv
OUT.mkdir(parents=True, exist_ok=True)
SEED, B = 20261130, 2000
LDN = "Europe/London"
TYPES = ["call_wall", "put_wall", "gamma_peak", "max_pain"]
BIN_W, DMAX, DMIN, PIN_R, MIN_PLC = 0.10, 3.0, 0.10, 0.10, 20

# re-use the banked site/placebo builder byte for byte
sys.argv = [sys.argv[0], str(D), "--profiles", "profiles_T2.jsonl", "--tag", "T2"]
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "oi-profile-gold-history"))
import events as EV  # noqa: E402


def front_expiry():
    out = {}
    for line in open(D / "sessions_T2.jsonl"):
        r = json.loads(line)
        ex = sorted(e["exp_date"] for e in r["expiries"] if e["exp_date"] >= r["S"])
        if ex:
            out[r["S"]] = (ex[0], int(np.busday_count(r["S"], ex[0])))
    return out


def build_sites():
    m1 = pd.read_parquet(D / "m1" / "GOLD.parquet", columns=["high", "low", "close"])
    fx = front_expiry()
    rows = []
    for r, t0 in EV.sessions():
        U, S = r["dayMove"], r["date"]
        end = pd.Timestamp(S + " 22:00", tz=LDN).tz_convert("UTC")
        bars = m1.loc[t0.ceil("min"):end - pd.Timedelta(minutes=1)]
        if len(bars) < 120:
            continue
        hi, lo, cl = bars["high"].to_numpy(), bars["low"].to_numpy(), bars["close"].to_numpy()
        spot = r["spot"]
        exp, bd = fx.get(S, (None, None))
        for s in EV.sites_of(r):
            d = (s["price"] - spot) / U
            row = {"date": S, "kind": s["kind"], "shift": s["shift"], "types": "|".join(s["types"]), "d": d, "U": U,
                   "exp": exp, "bd_to_exp": bd, "excl": None}
            if abs(d) < DMIN:
                row["excl"] = "at_open"
            elif abs(d) > DMAX:
                row["excl"] = "too_far"
            if s["price"] >= spot:
                hit = np.nonzero(hi >= s["price"])[0]
            else:
                hit = np.nonzero(lo <= s["price"])[0]
            row["reach"] = float(len(hit) > 0)
            row["mins_to_reach"] = float(hit[0]) if len(hit) else np.nan
            row["pin"] = float(abs(cl[-1] - s["price"]) <= PIN_R * U)
            rows.append(row)
    d = pd.DataFrame(rows)
    d["bin"] = np.clip(np.floor((d.d + DMAX) / BIN_W), 0, int(2 * DMAX / BIN_W) - 1).astype(int)
    d["year"] = d.date.str[:4]
    return d


class Scorer:
    def __init__(self, d):
        self.d = d.reset_index(drop=True)
        self.dates = np.array(sorted(d.date.unique()))
        self.di = self.d.date.map({x: i for i, x in enumerate(self.dates)}).values
        nd = len(self.dates)
        rng = np.random.default_rng(SEED)
        self.W = np.vstack([np.ones(nd)] + [np.bincount(rng.integers(0, nd, nd), minlength=nd) for _ in range(B)]).astype(float)
        self.h1 = np.arange(nd) < nd // 2
        self.nb = int(2 * DMAX / BIN_W)

    def _mat(self, m, y):
        """per-date x per-bin sums of y and counts, for rows m."""
        nd = len(self.dates)
        idx = self.di[m] * self.nb + self.d.bin.values[m]
        s = np.bincount(idx, weights=y[m], minlength=nd * self.nb).reshape(nd, self.nb)
        n = np.bincount(idx, minlength=nd * self.nb).reshape(nd, self.nb).astype(float)
        return s, n

    def _E(self, Wt, rs, rn, ps, pn):
        """Wt: (k, nd) date weights. Returns E (k,) = mean real - mean expected (distance-matched)."""
        PS, PN = Wt @ ps, Wt @ pn            # (k, nb)
        RS, RN = Wt @ rs, Wt @ rn
        # bins with < MIN_PLC placebos borrow bins +-1; still short -> real sites in that bin dropped
        PS3 = PS + np.roll(PS, 1, 1) + np.roll(PS, -1, 1)
        PN3 = PN + np.roll(PN, 1, 1) + np.roll(PN, -1, 1)
        with np.errstate(invalid="ignore", divide="ignore"):
            rate = np.where(PN >= MIN_PLC, PS / PN, np.where(PN3 >= MIN_PLC, PS3 / PN3, np.nan))
        ok = np.isfinite(rate) & (RN > 0)
        exp = np.where(ok, rate * RN, 0).sum(1)
        obs = np.where(ok, RS, 0).sum(1)
        n = np.where(ok, RN, 0).sum(1)
        with np.errstate(invalid="ignore", divide="ignore"):
            return (obs - exp) / n, obs / n, exp / n, n

    def cell(self, mreal, mplc, col):
        y = self.d[col].values.astype(float)
        rs, rn = self._mat(mreal, y)
        ps, pn = self._mat(mplc, y)
        E, ob, ex, n = self._E(self.W, rs, rn, ps, pn)
        bt = E[1:][np.isfinite(E[1:])]
        lo, hi = np.percentile(bt, [2.5, 97.5])
        hv = [self._E(h[None, :].astype(float), rs, rn, ps, pn)[0][0] for h in (self.h1, ~self.h1)]
        return {"E_pp": r2(100 * E[0]), "ci_pp": [r2(100 * lo), r2(100 * hi)], "halves_pp": [r2(100 * x) for x in hv],
                "rate_real": r2(100 * ob[0], 1), "rate_expected": r2(100 * ex[0], 1), "n_real": int(n[0]),
                "n_real_rows": int(mreal.sum()), "n_plc": int(mplc.sum()), "dates": int(len(np.unique(self.di[mreal])))}


def r2(x, k=2):
    return None if x is None or not np.isfinite(x) else round(float(x), k)


def verdict(c, bar):
    lo, hi = c["ci_pp"]
    h = c["halves_pp"]
    if c["E_pp"] >= bar and lo > 0 and all(x is not None and x > 0 for x in h):
        return "VALIDATED"
    if hi < bar:
        return "NULL"
    return "UNDERPOWERED"


def note_neg(c):
    return "against the claim (CI upper < 0)" if c["ci_pp"][1] < 0 else None


def hold_expiry(exp_dates):
    """M5: banked first-touch hold E (shifted-copy placebo), expiry-window sessions; same cell as oi-profile-gold-history G1."""
    t = pd.read_parquet(D / "touches_outcomes_T2.parquet")
    t = t[t.date.isin(exp_dates) & (t.n == 1) & t.res.isin(["back", "through"])].copy()
    t["y"] = (t.res == "back").astype(float)
    dates = np.array(sorted(t.date.unique()))
    di = t.date.map({x: i for i, x in enumerate(dates)}).values
    nd = len(dates)
    rng = np.random.default_rng(SEED)
    W = np.vstack([np.ones(nd)] + [np.bincount(rng.integers(0, nd, nd), minlength=nd) for _ in range(B)]).astype(float)
    real = (t.kind == "real").values
    s = lambda m: (np.bincount(di[m], weights=t.y.values[m], minlength=nd), np.bincount(di[m], minlength=nd).astype(float))
    br, nr = s(real)
    bp, npl = s(~real)
    with np.errstate(invalid="ignore", divide="ignore"):
        E = (W @ br) / (W @ nr) - (W @ bp) / (W @ npl)
    h1 = np.arange(nd) < nd // 2
    hv = [br[h].sum() / nr[h].sum() - bp[h].sum() / npl[h].sum() for h in (h1, ~h1)]
    bt = E[1:][np.isfinite(E[1:])]
    lo, hi = np.percentile(bt, [2.5, 97.5])
    return {"E_pp": r2(100 * E[0]), "ci_pp": [r2(100 * lo), r2(100 * hi)], "halves_pp": [r2(100 * x) for x in hv],
            "held_real": r2(100 * br.sum() / nr.sum(), 1), "held_plc": r2(100 * bp.sum() / npl.sum(), 1), "n_real": int(nr.sum()), "n_plc": int(npl.sum()), "dates": int((nr > 0).sum())}


def main():
    cache = D / "magnet_sites_T2.parquet"
    d = pd.read_parquet(cache) if cache.exists() else build_sites()
    if not cache.exists():
        d.to_parquet(cache)
    counts = {"rows": len(d), "excluded": d.excl.value_counts(dropna=False).to_dict(),
              "real_sites": int((d.kind == "real").sum()), "placebo_sites": int((d.kind == "placebo").sum()), "sessions": int(d.date.nunique())}
    d = d[d.excl.isna()].reset_index(drop=True)
    S = Scorer(d)
    plc = (d.kind == "placebo").values
    expw = d.bd_to_exp.between(0, 3).values
    expd = d.bd_to_exp.between(0, 1).values
    res = {"seed": SEED, "B": B, "counts": counts,
           "sessions_expiry_window": int(d[expw].date.nunique()), "sessions_expiry_day": int(d[expd].date.nunique())}

    # §4 zero control: +0.25 family as pseudo-real vs the other three families
    z = (d["shift"] == 0.25).values
    res["zero_control"] = {"M1": S.cell(z, plc & ~z, "reach"), "M3": S.cell(z & expw, plc & ~z & expw, "reach")}
    zc = res["zero_control"]
    res["zero_control"]["pass"] = bool(abs(zc["M1"]["E_pp"]) < 2 and abs(zc["M3"]["E_pp"]) < 4)
    print("zero control:", json.dumps(res["zero_control"]))
    if ZERO_ONLY or not res["zero_control"]["pass"]:
        (OUT / "results.json").write_text(json.dumps(res, indent=1))
        sys.exit(0 if ZERO_ONLY else 2)

    real = (d.kind == "real").values
    has = {t: d.types.str.contains(t).values for t in TYPES}
    c = S.cell(real, plc, "reach"); c["verdict"] = verdict(c, 5); c["note"] = note_neg(c); res["M1"] = c
    m2 = {}
    for t in TYPES:
        c = S.cell(real & has[t], plc & has[t], "reach")
        c["p_boot"] = None
        m2[t] = c
    # BH q 0.10 across the 4: one-sided p from the bootstrap share <= 0 (recomputed here)
    pv = {}
    for t in TYPES:
        y = d["reach"].values.astype(float)
        rs, rn = S._mat(real & has[t], y)
        ps, pn = S._mat(plc & has[t], y)
        E = S._E(S.W, rs, rn, ps, pn)[0][1:]
        E = E[np.isfinite(E)]
        pv[t] = float(max((E <= 0).mean(), 1 / len(E)))
    order = sorted(TYPES, key=lambda t: pv[t])
    k_pass = 0
    for i, t in enumerate(order, 1):
        if pv[t] <= 0.10 * i / len(TYPES):
            k_pass = i
    for i, t in enumerate(order, 1):
        m2[t]["p_one_sided"] = r2(pv[t], 4)
        m2[t]["bh_pass"] = i <= k_pass
        v = verdict(m2[t], 8)
        if v == "VALIDATED" and not m2[t]["bh_pass"]:
            v = "UNDERPOWERED"
        m2[t]["verdict"] = v
        m2[t]["note"] = note_neg(m2[t])
    res["M2"] = m2
    c = S.cell(real & expw, plc & expw, "reach"); c["verdict"] = verdict(c, 8); c["note"] = note_neg(c); res["M3"] = c
    gpmp = (has["gamma_peak"] | has["max_pain"]) & (np.abs(d.d.values) <= 1.0)
    c = S.cell(real & expd & gpmp, plc & expd & gpmp, "pin"); c["verdict"] = verdict(c, 8); c["note"] = note_neg(c); res["M4"] = c
    exp_dates = sorted(d[expw].date.unique())
    c = hold_expiry(set(exp_dates)); c["verdict"] = verdict(c, 8); c["note"] = note_neg(c); res["M5"] = c

    # reported, not gated
    rep = {}
    ad = np.abs(d.d.values)
    for nm, m in {"near_<=0.5": ad <= 0.5, "mid_0.5-1": (ad > 0.5) & (ad <= 1), "far_>1": ad > 1}.items():
        rep[f"M1_dist_{nm}"] = S.cell(real & m, plc & m, "reach")
    p05 = plc & (np.abs(d["shift"].values) == 0.5)
    rep["M1_pm05_only"] = S.cell(real, p05, "reach")
    rep["pin_all_days_gp_mp"] = S.cell(real & gpmp, plc & gpmp, "pin")
    rep["M3_per_type"] = {t: S.cell(real & expw & has[t], plc & expw & has[t], "reach") for t in TYPES}
    rep["per_year_M1"] = {y: S.cell(real & (d.year == y).values, plc & (d.year == y).values, "reach") for y in sorted(d.year.unique())}
    rr = d[real & (d.reach == 1)]
    pr = d[plc & (d.reach == 1)]
    rep["median_mins_to_reach"] = {"real": float(rr.mins_to_reach.median()), "placebo": float(pr.mins_to_reach.median())}
    rep["median_abs_d"] = {"real": float(np.median(ad[real])), "placebo": float(np.median(ad[plc]))}
    res["reported"] = rep
    (OUT / "results.json").write_text(json.dumps(res, indent=1))
    for k in ("M1", "M3", "M4", "M5"):
        print(k, {kk: res[k][kk] for kk in ("E_pp", "ci_pp", "halves_pp", "n_real", "verdict")})
    for t in TYPES:
        print("M2", t, {kk: m2[t][kk] for kk in ("E_pp", "ci_pp", "halves_pp", "n_real", "p_one_sided", "verdict")})


if __name__ == "__main__":
    main()
