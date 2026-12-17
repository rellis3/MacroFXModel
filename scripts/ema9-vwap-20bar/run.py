"""ema9-vwap-20bar: does the 20-bar direction cell replicate, and does it pay?

Pre-registration: forge/EMA9_VWAP_20BAR_PREREG.md (committed before this ran). Seed 20261216.

Q1 (gross) and Q2 (net) on DE30 + UK100, ten years of their own cash sessions with the real
volume VWAP; the US strip 2026-07-27 -> 2026-12-11 as a descriptive secondary. The rule code
is the family's (engine.py / core.py); only the exit differs - a fixed 20-bar hold.

    python scripts/ema9-vwap-20bar/run.py

Below-normal priority (root CLAUDE.md): set here as well as by the launcher.
"""
from __future__ import annotations

import argparse, gzip, json, subprocess, sys
from pathlib import Path

import numpy as np
import pandas as pd

try:
    import psutil
    psutil.Process().nice(getattr(psutil, "BELOW_NORMAL_PRIORITY_CLASS", 10))
except Exception:
    pass

HERE = Path(__file__).resolve().parent
FAMILY = HERE.parent / "ema9-vwap-cross-3m"
sys.path.insert(0, str(FAMILY))
import engine as E          # noqa: E402
import core as K            # noqa: E402
import study as S           # noqa: E402

SEED, B, HOLD = 20261216, 2000, 20
# prereg s3: round trip in bp, per instrument (scripts/market-stats/playbook.py COST_EST_PCT)
COST = {"DE30": 0.70, "UK100": 1.20, "NQ": 0.68, "SPX500": 0.80, "DOW": 0.60, "RUT": 1.30}
PRIMARY = {"DE30": ("de30", "DE"), "UK100": ("uk100", "UK")}
SECONDARY = {"NQ": ("nq", "US"), "SPX500": ("spx500", "US"), "DOW": ("us30", "US"), "RUT": ("us2000", "US")}
IN_SAMPLE_GROSS = 0.703     # the cell as measured in ema9-vwap-cross-3m-oot (reference only)


def parse():
    a = argparse.ArgumentParser()
    a.add_argument("--root", default="portfolioBacktest/cache")
    a.add_argument("--draws", type=int, default=500)
    a.add_argument("--deff", type=float, default=0.35, help="prereg s5: conservative, from the 4-index run")
    a.add_argument("--out", default="analysis/output/ema9-vwap-20bar")
    return a.parse_args()


# ------------------------------------------------------------------ the rule, with a 20-bar exit
def crosses(data, shuffle=None, anchor=0, vwap_mode="volume", perfect=False,
            random_side=None, mirror=False, hold=HOLD, exit_on="close", one_at_a_time=False,
            fill="honest", ema_reset=True):
    """Every cross with its 20-bar outcome. Returns inst, date, slot, side, gross_bp (before cost)."""
    rows = []
    for name, sess in data.items():
        carry = None
        for s in sess:
            o, h, l, c, vol = s["o"], s["h"], s["l"], s["c"], s.get("v")
            if shuffle is not None:
                p = shuffle.permutation(len(c))
                o, h, l, c = o[p], h[p], l[p], c[p]
                if vol is not None:
                    vol = vol[p]
            if vwap_mode == "volume":
                if vol is None or not np.isfinite(vol).all():
                    raise ValueError(f"{name}: volume VWAP needs a complete volume column")
                pos = vol[vol > 0]
                w = np.where(vol > 0, vol, np.median(pos) if pos.size else 1.0)
            elif vwap_mode == "twap":
                w = None
            else:
                raise ValueError(vwap_mode)
            e = K.ema9(c) if (ema_reset or carry is None) else K.ema9(np.concatenate(([carry], c)))[1:]
            carry = e[-1]
            n = len(c)
            if anchor:
                v = np.full(n, np.nan)
                p4 = (o + h + l + c) / 4.0
                if w is None:
                    v[anchor:] = np.cumsum(p4[anchor:]) / np.arange(1, n - anchor + 1)
                else:
                    v[anchor:] = np.cumsum(p4[anchor:] * w[anchor:]) / np.cumsum(w[anchor:])
            else:
                v = K.vwap_ohlc4(o, h, l, c, w)
            diff = np.sign(e - v)
            diff[~np.isfinite(diff)] = 0.0
            busy_to = -1
            for t in range(max(9, anchor + 9), n - 1):
                if diff[t] == 0 or diff[t] == diff[t - 1]:
                    continue
                if one_at_a_time and t <= busy_to:
                    continue
                side = diff[t]
                if mirror:
                    side = -side
                if random_side is not None:
                    side = 1.0 if random_side.random() < 0.5 else -1.0
                px0 = c[t] if fill == "optimistic" else o[t + 1]
                j = min(n - 1, t + hold)
                px1 = o[j] if (exit_on == "open" and j < n) else c[j]
                g = float(side * np.log(px1 / px0) * 1e4)
                if perfect:
                    g = abs(g)
                busy_to = j
                rows.append((name, s["date"], t, float(side), g))
    return pd.DataFrame(rows, columns=["inst", "date", "slot", "side", "gross_bp"])


def costs_of(tr, mult=1.0):
    return tr["inst"].map(COST).to_numpy(float) * mult


def boot(vals, dates, b=B, seed=SEED):
    uniq, inv = np.unique(dates, return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(uniq))]
    r = np.random.default_rng(seed)
    sums = np.array([vals[ix].sum() for ix in by])
    cnts = np.array([len(ix) for ix in by], dtype=float)
    pick = r.integers(0, len(by), (b, len(by)))
    out = sums[pick].sum(axis=1) / cnts[pick].sum(axis=1)
    return float(vals.mean()), float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5)), out


def cell(tr, label="", mult=1.0, demean=None):
    g = tr["gross_bp"].to_numpy(float)
    if demean is not None:
        g = g - demean
    net = g - costs_of(tr, mult)
    dates = tr["date"].to_numpy()
    mg, glo, ghi, gdist = boot(g, dates)
    mn, nlo, nhi, ndist = boot(net, dates)
    # bootstrap p for "mean <= 0", the share of resamples at or below zero (one-sided)
    p_gross = float((gdist <= 0).mean())
    p_net = float((ndist <= 0).mean())
    return dict(label=label, n=int(len(tr)), gross_bp=round(mg, 3), gross_ci95=[round(glo, 3), round(ghi, 3)],
                net_bp=round(mn, 3), net_ci95=[round(nlo, 3), round(nhi, 3)],
                hit_rate=round(float((g > 0).mean()), 4), median_bp=round(float(np.median(g)), 3),
                mean_cost_bp=round(float(costs_of(tr, mult).mean()), 3),
                breakeven_cost_bp=round(mg, 3), p_gross_one_sided=round(p_gross, 5),
                p_net_one_sided=round(p_net, 5))


def slot_drift(data, hold=HOLD):
    """C7, as the prereg defines it: for each instrument and each slot, the mean 20-bar forward
    return across EVERY session (not only the crossed ones) - the market's own time-of-day drift."""
    out = {}
    for name, sess in data.items():
        n = len(sess[0]["c"])
        tot, cnt = np.zeros(n), np.zeros(n)
        for s in sess:
            o, c = s["o"], s["c"]
            for t in range(n - 1):
                j = min(n - 1, t + hold)
                tot[t] += np.log(c[j] / o[t + 1]) * 1e4
                cnt[t] += 1
        out[name] = np.divide(tot, np.maximum(cnt, 1))
    return out


def slot_means(tr, drift):
    """The drift the trade's own side rides: side x the market's mean move from that slot."""
    m = np.array([drift[i][t] for i, t in zip(tr["inst"], tr["slot"])])
    return tr["side"].to_numpy(float) * m


def main():
    A = parse()
    out = Path(A.out); out.mkdir(parents=True, exist_ok=True)
    res = {"meta": dict(seed=SEED, bootstrap=f"date-clustered, B={B}", hold_bars=HOLD, draws=A.draws,
                        deff=A.deff, cost_bp=COST, root=A.root,
                        prereg="forge/EMA9_VWAP_20BAR_PREREG.md")}

    def load(spec):
        data, cov = {}, {}
        for name, (pair, sess) in spec.items():
            m1 = E.load_m1_root(pair, A.root)
            bars = E.rth_3m_bars(m1, session=sess)
            if sess == "US":
                bars = bars[bars.session >= pd.Timestamp("2026-07-27").date()]
            vol_ok = "volume" in bars.columns and bool(np.isfinite(bars["volume"].to_numpy(float)).all())
            cov[name] = dict(pair=pair, session=sess, m1_rows=int(len(m1)),
                             scored_sessions=int(bars.session.nunique()),
                             first_session=str(bars.session.min()), last_session=str(bars.session.max()),
                             bars_per_session=int(bars.groupby("session").size().median()),
                             has_volume=vol_ok,
                             bars_with_positive_volume=round(float((bars["volume"] > 0).mean()), 4),
                             cost_bp_round_trip=COST[name])
            if not vol_ok:
                raise SystemExit(f"STOP: {name} has no complete volume column under {A.root}")
            print(f"{name:7s} {cov[name]['scored_sessions']:5d} sessions  {cov[name]['first_session']} -> "
                  f"{cov[name]['last_session']}  {cov[name]['bars_per_session']} bars/session  "
                  f"vol {cov[name]['bars_with_positive_volume']:.3f}  cost {COST[name]} bp", flush=True)
            data[name] = S.sessions_from_bars(bars)
        return data, cov

    print("loading the scored markets (DE30, UK100) ...", flush=True)
    DATA, cov = load(PRIMARY)
    res["coverage"] = cov
    dates = sorted({s["date"] for v in DATA.values() for s in v})
    print(f"pooled: {len(dates)} session dates, {dates[0].date()} -> {dates[-1].date()}", flush=True)

    real = crosses(DATA)
    res["scored"] = {"Q1_gross_and_Q2_net": cell(real, "DE30+UK100, 20-bar hold, volume VWAP, honest fill")}
    print("  scored:", json.dumps(res["scored"]["Q1_gross_and_Q2_net"]), flush=True)

    # ---- power, from the control sample (the unsigned move of the same entries)
    unsigned = np.abs(real["gross_bp"].to_numpy(float))
    sd = float(unsigned.std())
    mde = 2.8 * sd / np.sqrt(len(real) * A.deff)
    # realised clustering: clustered CI width vs an iid one
    _, lo_i, hi_i, _ = boot(real["gross_bp"].to_numpy(float), np.arange(len(real)))
    _, lo_c, hi_c, _ = boot(real["gross_bp"].to_numpy(float), real["date"].to_numpy())
    res["power"] = dict(control_sd_bp=round(sd, 2), n=int(len(real)), design_effect=A.deff,
                        mde_bp=round(float(mde), 3), in_sample_effect_bp=IN_SAMPLE_GROSS,
                        clustered_over_iid_ci_width=round((hi_c - lo_c) / (hi_i - lo_i), 2),
                        note="2.8 * SD / sqrt(n * deff), SD from the unsigned 20-bar move of the same entries")
    print("  power:", json.dumps(res["power"]), flush=True)

    # ---- disaggregation
    def rows(by):
        o = {}
        for k, g in real.groupby(by):
            o[str(k)] = cell(g, str(k))
        return o
    res["by_instrument"] = rows("inst")
    half = pd.Timestamp(dates[len(dates) // 2])
    real_h = real.assign(half=np.where(pd.DatetimeIndex(real["date"]) < half, "h1", "h2"))
    res["by_half"] = {k: cell(g, f"{k} ({'<' if k == 'h1' else '>='} {half.date()})")
                      for k, g in real_h.groupby("half")}
    res["by_year"] = {str(y): cell(g, str(y)) for y, g in real.groupby(pd.DatetimeIndex(real["date"]).year)}
    for k in ("by_instrument", "by_half", "by_year"):
        print(f"  {k}:", {kk: (v["gross_bp"], v["net_bp"]) for kk, v in res[k].items()}, flush=True)

    # ---- variants (descriptive)
    V = {}
    V["V1_one_at_a_time"] = cell(crosses(DATA, one_at_a_time=True), "one position at a time")
    V["V2_twap_vwap"] = cell(crosses(DATA, vwap_mode="twap"), "TWAP VWAP")
    V["V3_optimistic_fill"] = cell(crosses(DATA, fill="optimistic"), "entry at the signal bar's close")
    V["V4_continuous_ema"] = cell(crosses(DATA, ema_reset=False), "EMA carried across sessions")
    V["V7_exit_on_open"] = cell(crosses(DATA, exit_on="open"), "exit at the 20th bar's open")
    V["V5_cost_x1.5"] = cell(real, "cost x1.5", mult=1.5)
    V["V8_cost_x3"] = cell(real, "cost x3", mult=3.0)
    V["V6_gross"] = cell(real, "no cost", mult=0.0)
    res["variants"] = V
    for k, v in V.items():
        print(f"  {k}: gross {v['gross_bp']} net {v['net_bp']} {v['net_ci95']}", flush=True)

    # ---- controls
    rng = np.random.default_rng(SEED + 7)
    C = {}
    C["C1_mirror"] = cell(crosses(DATA, mirror=True), "every signal reversed")
    C["C6_perfect_foresight"] = cell(crosses(DATA, perfect=True), "same entries, correct side")
    dem = slot_means(real, slot_drift(DATA))
    C["C7_slot_demeaned"] = cell(real, "time-of-day drift removed", demean=dem)
    C["C7_drift_share_bp"] = round(float(dem.mean()), 3)

    def placebo(make, label):
        vals = []
        for i in range(A.draws):
            tr = make(i)
            vals.append(float(tr["gross_bp"].mean()))
            if (i + 1) % 100 == 0:
                print(f"    {label} {i + 1}/{A.draws}", flush=True)
        v = np.array(vals)
        real_mean = float(real["gross_bp"].mean())
        return dict(draws=A.draws, mean=round(float(v.mean()), 3), sd=round(float(v.std()), 3),
                    p95=round(float(np.percentile(v, 95)), 3),
                    real_percentile=round(float((v < real_mean).mean() * 100), 1))

    C["C2_random_side"] = placebo(lambda i: crosses(DATA, random_side=np.random.default_rng(SEED + 1000 + i)),
                                  "C2 random side")
    C["C3_shifted_anchor"] = placebo(lambda i: crosses(DATA, anchor=int(np.random.default_rng(SEED + 2000 + i)
                                                                        .integers(1, 21))), "C3 shifted anchor")
    C["C4_shuffled_bars"] = placebo(lambda i: crosses(DATA, shuffle=np.random.default_rng(SEED + 3000 + i)),
                                    "C4 shuffled bars")
    # C5 always-long over the same session, entered at the first scored bar
    rows5 = []
    for name, sess in DATA.items():
        for s in sess:
            rows5.append((name, s["date"], 10, 1.0, float(np.log(s["c"][-1] / s["o"][10]) * 1e4)))
    C["C5_always_long"] = cell(pd.DataFrame(rows5, columns=real.columns), "long bar 10 open -> session close")
    res["controls"] = C
    print("  controls:", json.dumps({k: v for k, v in C.items() if not isinstance(v, dict) or "draws" in v}), flush=True)

    # ---- the registered gates
    q = res["scored"]["Q1_gross_and_Q2_net"]
    insts = res["by_instrument"]
    halves = res["by_half"]
    years = res["by_year"]
    g1 = {
        "1_gross_ci_above_zero": q["gross_ci95"][0] > 0,
        "2_above_C4_p95": q["gross_bp"] > C["C4_shuffled_bars"]["p95"],
        "3_above_C3_p95": q["gross_bp"] > C["C3_shifted_anchor"]["p95"],
        "4_survives_slot_demeaning": C["C7_slot_demeaned"]["gross_ci95"][0] > 0,
        "5_both_halves_positive": all(v["gross_bp"] > 0 for v in halves.values()),
        "6_both_instruments_positive": all(v["gross_bp"] > 0 for v in insts.values()),
        "7_majority_of_years_positive": sum(v["gross_bp"] > 0 for v in years.values()) > len(years) / 2,
    }
    g1["passed"] = all(g1.values())
    g2 = dict(g1)
    g2["8_net_ci_above_zero"] = q["net_ci95"][0] > 0
    g2["9_survives_1.5x_cost"] = V["V5_cost_x1.5"]["net_bp"] > 0
    g2["passed"] = all(v for k, v in g2.items() if k != "passed")

    mde = res["power"]["mde_bp"]
    def word(gate, est, hi, bar=0.0):
        if gate["passed"]:
            return "validated"
        if hi <= bar:
            return "null"
        return "underpowered"

    res["gate"] = {"Q1": g1, "Q2": g2, "mde_bp": mde,
                   "holm_note": "two scored cells: the smaller p clears 0.025, the larger 0.05",
                   "p_gross_one_sided": q["p_gross_one_sided"],
                   "ruled_out_at_or_above_bp": {"Q1_gross": q["gross_ci95"][1], "Q2_net": q["net_ci95"][1]}}
    vq1 = word(g1, q["gross_bp"], q["gross_ci95"][1])
    vq2 = word(g2, q["net_bp"], q["net_ci95"][1])
    res["verdict_Q1"], res["verdict_Q2"] = vq1, vq2
    # prereg s8: both pass -> validated; the tilt is real but does not pay -> context (a measured
    # state, no edge); Q1 null -> null; anything that could not reach its own bar -> underpowered.
    if vq1 == "validated" and vq2 == "validated":
        res["verdict"] = "validated"
    elif vq1 == "validated" and vq2 == "null":
        res["verdict"] = "context"
    elif vq1 == "null":
        res["verdict"] = "null"
    else:
        res["verdict"] = "underpowered"

    # ---- secondary: the US strip, out of time, descriptive only
    print("loading the US out-of-time strip ...", flush=True)
    US, cov_us = load(SECONDARY)
    us = crosses(US)
    res["secondary_us_strip"] = {"coverage": cov_us,
                                 "cell": cell(us, "NQ+SPX500+DOW+RUT, 2026-07-27 -> 2026-12-11"),
                                 "by_instrument": {str(k): cell(g, str(k)) for k, g in us.groupby("inst")},
                                 "note": "descriptive: n is far below the MDE, never scored (prereg s4e)"}
    print("  US strip:", json.dumps(res["secondary_us_strip"]["cell"]), flush=True)

    res.update(id="ema9-vwap-20bar", seed=SEED, B=B,
               ranAt=pd.Timestamp.now("UTC").strftime("%Y-%m-%dT%H:%M:%SZ"),
               prereg="forge/EMA9_VWAP_20BAR_PREREG.md",
               preregCommit=subprocess.run(["git", "log", "-1", "--format=%h", "--",
                                            "forge/EMA9_VWAP_20BAR_PREREG.md"],
                                           capture_output=True, text=True).stdout.strip(),
               branch=subprocess.run(["git", "rev-parse", "--abbrev-ref", "HEAD"],
                                     capture_output=True, text=True).stdout.strip(),
               cells=[dict(name="Q1 pooled gross bp per cross (DE30+UK100, 20-bar hold)", n=q["n"],
                           est=q["gross_bp"], lo=q["gross_ci95"][0], hi=q["gross_ci95"][1], mde=mde, bar=0.0,
                           p=q["p_gross_one_sided"], verdict=vq1),
                      dict(name="Q2 pooled net bp per cross (same, per-instrument costs)", n=q["n"],
                           est=q["net_bp"], lo=q["net_ci95"][0], hi=q["net_ci95"][1], mde=mde, bar=0.0,
                           p=None, verdict=vq2)])

    (Path(A.out) / "results.json").write_text(json.dumps(res, indent=1, default=str))
    with gzip.open(Path(A.out) / "trades_scored.csv.gz", "wt", newline="") as f:
        real.to_csv(f, index=False)
    print("GATE Q1", json.dumps(g1), "->", vq1, flush=True)
    print("GATE Q2", json.dumps(g2), "->", vq2, flush=True)
    print(f"wrote {A.out}/results.json", flush=True)


if __name__ == "__main__":
    main()
