"""Score ema9-vwap-cross-3m: base cell, 6 variants, 6 controls, date-clustered bootstrap.

Pre-registration: forge/EMA9_VWAP_CROSS_3M_PREREG.md. Seed 20261216.
Run: python3 -I scripts/ema9-vwap-cross-3m/score.py
"""
import json, os, sys
import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import engine as E          # noqa: E402  (readable reference implementation)
import core as K            # noqa: E402  (fast numpy twin)

SEED = 20261216
B = 2000
COST_RT = 0.68              # bp, round trip (cost_table.json, OANDA NQ CFD model 2026-10-25)
OUT = "analysis/output/ema9-vwap-cross-3m"
DRAWS = 500
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(SEED)


# ---------------------------------------------------------------- data
def sessions_for(key):
    bars = E.rth_3m_bars(E.load_m1(key))
    out = []
    for d, g in bars.groupby("session", sort=True):
        g = g.sort_values("slot")
        out.append(dict(date=pd.Timestamp(d), o=g["open"].to_numpy(float), h=g["high"].to_numpy(float),
                        l=g["low"].to_numpy(float), c=g["close"].to_numpy(float)))
    return out


DATA = {name: sessions_for(key) for name, key in E.INSTRUMENTS.items()}
DATES = sorted({s["date"] for v in DATA.values() for s in v})
print(f"instruments {list(DATA)}  sessions {len(DATES)}  "
      f"{DATES[0].date()} -> {DATES[-1].date()}", flush=True)


def run_rule(fill="honest", exit_rule="close", vwap_mode="twap", ema_reset=True, shuffle=None,
             anchor=0, perfect=False):
    """One pass of the rule over every instrument/session. Returns a trade DataFrame."""
    rows = []
    for name, sess in DATA.items():
        carry = None
        for s in sess:
            o, h, l, c = s["o"], s["h"], s["l"], s["c"]
            if shuffle is not None:
                p = shuffle.permutation(len(c))
                o, h, l, c = o[p], h[p], l[p], c[p]
            w = (h - l) if vwap_mode == "range" else None
            if w is not None:
                w = np.where(w > 0, w, np.median(w[w > 0]) if (w > 0).any() else 1.0)
            if anchor:
                v = np.full(len(c), np.nan)
                p4 = (o + h + l + c) / 4.0
                v[anchor:] = np.cumsum(p4[anchor:]) / np.arange(1, len(c) - anchor + 1)
            else:
                v = K.vwap_ohlc4(o, h, l, c, w)
            if ema_reset or carry is None:
                e = K.ema9(c)
            else:
                cc = np.concatenate(([carry], c))
                e = K.ema9(cc)[1:]
            carry = e[-1]
            sides, px0, px1, i0, i1 = K.simulate(o, h, l, c, e, v, fill=fill, exit_rule=exit_rule,
                                                 warmup=max(9, anchor + 9))
            if len(sides) == 0:
                continue
            g = K.trade_bp(sides, px0, px1)
            if perfect:
                g = np.abs(g)
                sides = np.sign(np.log(px1 / px0))
            for k in range(len(sides)):
                rows.append((name, s["date"], float(sides[k]), int(i0[k]), int(i1[k]), float(g[k])))
    return pd.DataFrame(rows, columns=["inst", "date", "side", "i0", "i1", "gross_bp"])


# ---------------------------------------------------------------- statistics
def boot_mean(tr, cost=COST_RT, b=B, seed=SEED):
    """Date-clustered bootstrap of the mean net bp per trade (clusters = session dates)."""
    net = tr["gross_bp"].to_numpy() - cost
    dates = tr["date"].to_numpy()
    uniq, inv = np.unique(dates, return_inverse=True)
    by = [np.where(inv == i)[0] for i in range(len(uniq))]
    r = np.random.default_rng(seed)
    out = np.empty(b)
    for i in range(b):
        pick = r.integers(0, len(by), len(by))
        idx = np.concatenate([by[j] for j in pick])
        out[i] = net[idx].mean()
    return float(net.mean()), float(np.percentile(out, 2.5)), float(np.percentile(out, 97.5)), out


def summary(tr, cost=COST_RT, label=""):
    net = tr["gross_bp"] - cost
    return dict(label=label, n=int(len(tr)), gross_bp=round(float(tr.gross_bp.mean()), 3),
                net_bp=round(float(net.mean()), 3), win_rate=round(float((net > 0).mean()), 4),
                median_bp=round(float(net.median()), 3),
                net_bp_per_session=round(float(net.sum() / len(DATES) / len(DATA)), 2),
                breakeven_cost_bp=round(float(tr.gross_bp.mean()), 3),
                bars_held=round(float((tr.i1 - tr.i0).mean()), 2))


# ---------------------------------------------------------------- base cell
print("base cell ...", flush=True)
base = run_rule()
# cross-check the fast core against the readable engine on NQ
ind = E.add_indicators(E.rth_3m_bars(E.load_m1(E.INSTRUMENTS["NQ"])))
ref = E.run(ind, fill="honest", cost_bp_rt=COST_RT)
b_nq = base[base.inst == "NQ"]
assert len(ref) == len(b_nq), (len(ref), len(b_nq))
assert np.allclose(np.sort(ref.gross_bp.to_numpy()), np.sort(b_nq.gross_bp.to_numpy()), atol=1e-8)
print(f"  core == engine on NQ: {len(ref)} trades agree", flush=True)

res = {"meta": dict(seed=SEED, bootstrap=f"date-clustered, B={B}", cost_bp_round_trip=COST_RT,
                    sessions=len(DATES), window=[str(DATES[0].date()), str(DATES[-1].date())],
                    instruments=list(DATA), draws=DRAWS)}
m, lo, hi, dist = boot_mean(base)
res["base"] = summary(base, label="base: honest fill, close exit, TWAP-OHLC4 VWAP, session EMA, cost x1")
res["base"].update(ci95=[round(lo, 3), round(hi, 3)], t=round(m / ((hi - lo) / 3.92), 2) if hi > lo else None)
print("  ", res["base"], flush=True)

# per instrument and halves
half = DATES[len(DATES) // 2]
res["by_instrument"] = {k: summary(base[base.inst == k], label=k) for k in DATA}
res["by_half"] = {"h1": summary(base[base.date < half], label=f"< {half.date()}"),
                  "h2": summary(base[base.date >= half], label=f">= {half.date()}")}
res["by_month"] = {str(p): summary(base[base.date.dt.to_period("M") == p], label=str(p))
                   for p in sorted(base.date.dt.to_period("M").unique())}
res["by_instrument_half"] = {}
for k in DATA:
    for hn, sel in (("h1", base.date < half), ("h2", base.date >= half)):
        t = base[(base.inst == k) & sel]
        mm, ll, hh, _ = boot_mean(t)
        res["by_instrument_half"][f"{k}:{hn}"] = dict(n=int(len(t)), net_bp=round(mm, 3),
                                                      ci95=[round(ll, 3), round(hh, 3)])

# ---------------------------------------------------------------- variants
print("variants ...", flush=True)
V = {
    "V1_optimistic_fill": dict(fill="optimistic"),
    "V2_range_weighted_vwap": dict(vwap_mode="range"),
    "V3_wick_exit": dict(exit_rule="wick"),
    "V4_continuous_ema": dict(ema_reset=False),
}
res["variants"] = {}
for name, kw in V.items():
    tr = run_rule(**kw)
    mm, ll, hh, _ = boot_mean(tr)
    res["variants"][name] = summary(tr, label=name) | {"ci95": [round(ll, 3), round(hh, 3)]}
    print("  ", name, res["variants"][name]["net_bp"], res["variants"][name]["ci95"], flush=True)
res["variants"]["V5_cost_x1.5"] = summary(base, cost=COST_RT * 1.5, label="base at 1.5x cost")
res["variants"]["V6_gross"] = summary(base, cost=0.0, label="base, no cost")

# ---------------------------------------------------------------- controls
print("controls ...", flush=True)
ctl = {}

# C1 mirror
mir = base.copy(); mir["gross_bp"] = -mir["gross_bp"]
mm, ll, hh, _ = boot_mean(mir)
ctl["C1_mirror"] = summary(mir, label="every signal reversed") | {"ci95": [round(ll, 3), round(hh, 3)]}

# C2 random side, same entry bars and holds
r2 = np.random.default_rng(SEED + 2)
c2 = []
for _ in range(DRAWS):
    s = r2.choice([-1.0, 1.0], len(base))
    c2.append(float((base.gross_bp.to_numpy() * s * base.side.to_numpy() - COST_RT).mean()))
c2 = np.array(c2)
ctl["C2_random_side"] = dict(draws=DRAWS, mean=round(float(c2.mean()), 3), sd=round(float(c2.std()), 3),
                             p95=round(float(np.percentile(c2, 95)), 3),
                             real_percentile=round(float((c2 < res["base"]["net_bp"]).mean() * 100), 1))

# C3 shifted VWAP anchor (random bar in the first hour)
r3 = np.random.default_rng(SEED + 3)
c3 = []
for i in range(DRAWS):               # each draw is a full re-run of the rule
    a = int(r3.integers(1, 21))
    t = run_rule(anchor=a)
    c3.append(float((t.gross_bp - COST_RT).mean()))
c3 = np.array(c3)
ctl["C3_shifted_anchor"] = dict(draws=len(c3), mean=round(float(c3.mean()), 3), sd=round(float(c3.std()), 3),
                                p95=round(float(np.percentile(c3, 95)), 3),
                                real_percentile=round(float((c3 < res["base"]["net_bp"]).mean() * 100), 1))
print("  C3", ctl["C3_shifted_anchor"], flush=True)

# C4 within-session shuffled bars (the geometry null)
r4 = np.random.default_rng(SEED + 4)
c4 = []
for i in range(DRAWS):
    t = run_rule(shuffle=r4)
    c4.append(float((t.gross_bp - COST_RT).mean()))
c4 = np.array(c4)
ctl["C4_shuffled_bars"] = dict(draws=len(c4), mean=round(float(c4.mean()), 3), sd=round(float(c4.std()), 3),
                               p95=round(float(np.percentile(c4, 95)), 3),
                               real_percentile=round(float((c4 < res["base"]["net_bp"]).mean() * 100), 1))
print("  C4", ctl["C4_shuffled_bars"], flush=True)

# C5 always-long RTH benchmark (09:33 open -> 16:00 close)
rows = []
for name, sess in DATA.items():
    for s in sess:
        rows.append((name, s["date"], 1.0, 1, 129, float(np.log(s["c"][-1] / s["o"][1]) * 1e4)))
longb = pd.DataFrame(rows, columns=["inst", "date", "side", "i0", "i1", "gross_bp"])
mm, ll, hh, _ = boot_mean(longb)
ctl["C5_always_long"] = summary(longb, label="long 09:33 open -> 16:00 close") | {"ci95": [round(ll, 3), round(hh, 3)]}

# C6 perfect foresight on the same entries/exits (plumbing check)
pf = run_rule(perfect=True)
ctl["C6_perfect_foresight"] = summary(pf, label="same entries/exits, correct side")

res["controls"] = ctl

# ---------------------------------------------------------------- gate
g = res["base"]
gate = {
    "1_ci_above_zero": bool(g["ci95"][0] > 0),
    "2_above_C4_p95": bool(g["net_bp"] > ctl["C4_shuffled_bars"]["p95"]),
    "3_above_C3_p95": bool(g["net_bp"] > ctl["C3_shifted_anchor"]["p95"]),
    "4_both_halves_positive": bool(res["by_half"]["h1"]["net_bp"] > 0 and res["by_half"]["h2"]["net_bp"] > 0),
    "5_three_of_four_instruments": bool(sum(res["by_instrument"][k]["net_bp"] > 0 for k in DATA) >= 3),
    "6_survives_1.5x_cost": bool(res["variants"]["V5_cost_x1.5"]["net_bp"] > 0),
}
mde = 2.24
gate["mde_bp"] = mde
gate["ci_top_below_mde"] = bool(g["ci95"][1] < mde)
gate["ci_top_below_pass_bar_zero"] = bool(g["ci95"][1] < 0)
gate["ruled_out_at_or_above_bp"] = round(g["ci95"][1], 3)
gate["passed"] = all(v for k, v in gate.items() if k.startswith(("1_", "2_", "3_", "4_", "5_", "6_")))
# Verdict by the protocol's rule, not the prereg §5 shortcut (see Amendment A1, 2026-12-16):
# the registered pass bar is "net > 0", and a cell whose CI still contains that bar is
# UNDERPOWERED, never null -- even when it rules out every effect large enough to matter.
if gate["passed"]:
    verdict = "validated"
elif gate["ci_top_below_pass_bar_zero"]:
    verdict = "null"
else:
    verdict = "underpowered"
res["gate"] = gate
res["verdict"] = verdict
print("GATE", gate, "->", verdict, flush=True)

# ---------------------------------------------------------------- canonical block
import subprocess, datetime
sha = subprocess.run(["git", "log", "-1", "--format=%h", "--", "forge/EMA9_VWAP_CROSS_3M_PREREG.md"],
                     capture_output=True, text=True).stdout.strip()
res["id"] = "ema9-vwap-cross-3m"
res["ranAt"] = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
res["seed"] = SEED
res["B"] = B
res["prereg"] = "forge/EMA9_VWAP_CROSS_3M_PREREG.md"
res["preregCommit"] = sha
res["branch"] = "claude/exciting-ritchie-rgofvf"
res["cells"] = [dict(name="pooled net bp per trade (honest fill, base arms, cost x1)", n=res["base"]["n"],
                     est=res["base"]["net_bp"], lo=res["base"]["ci95"][0], hi=res["base"]["ci95"][1],
                     mde=2.24, bar=0.0, p=None, verdict=verdict)]

base.to_csv(f"{OUT}/trades_base.csv", index=False)
with open(f"{OUT}/results.json", "w") as f:
    json.dump(res, f, indent=1, default=str)
print(f"wrote {OUT}/results.json and trades_base.csv")
