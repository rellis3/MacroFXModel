#!/usr/bin/env python3
"""market-stats, step 2: session table -> stats report (RESULTS.md, results.json, stats.csv).

Exploratory, not pre-registered. Every probability row carries:
  hit  real hit rate on the condition's days (n days)
  ci   95% bootstrap CI over days (seed below)
  rw   the same stat on the same days' bars in shuffled order (random-walk baseline)
  gap  hit - rw, with a bootstrap CI, and the gap in each half of the sample
  label STRUCTURAL   |gap| <= 3pp: true, but a random walk with today's volatility does it too
        INFORMATIVE  |gap| > 5pp, gap CI excludes 0, same sign and > 2pp in both halves
        WEAK         anything else
Labels were fixed before any real data was run (owner chat 2026-12-12). None of this is a
trading result: a row only becomes one after it is turned into a rule and tested with costs
on the post-2026-08-21 holdout.

Usage: python scripts/market-stats/compute_stats.py [--in analysis/output/market-stats]
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

SEED = 20261212
B = 1000
REPO = Path(__file__).resolve().parents[2]


def _f(s):
    return pd.to_numeric(s, errors="coerce").astype(float)


def boot_ci(fn, n, rng, with_p=False):
    """Percentile CI of fn(idx) over B resamples of day indices; with_p adds a two-sided bootstrap p for 0."""
    vals = np.array([fn(rng.integers(0, n, n)) for _ in range(B)])
    vals = vals[np.isfinite(vals)]
    ci = (float(np.percentile(vals, 2.5)), float(np.percentile(vals, 97.5))) if vals.size else (np.nan, np.nan)
    if not with_p:
        return ci
    p = min(1.0, 2 * min((vals <= 0).mean(), (vals >= 0).mean())) if vals.size else np.nan
    return ci, float(max(p, 1 / B))


def bh(pvals, q=0.10):
    """Benjamini-Hochberg pass flags."""
    p = np.asarray(pvals, float); m = np.isfinite(p).sum()
    order = np.argsort(np.where(np.isfinite(p), p, 2)); passed = np.zeros(len(p), bool)
    k = 0
    for rank, i in enumerate(order[:m], 1):
        if p[i] <= q * rank / m:
            k = rank
    passed[order[:k]] = True
    return passed


def label(gap, ci, halves, bh_pass=True):
    """STRUCTURAL / INFORMATIVE / WEAK. INFORMATIVE also needs the row to pass BH q=0.10 across every
    probability row in the run: on a synthetic random walk 3 of ~75 rows cleared the other gates by chance."""
    if not np.isfinite(gap):
        return "n/a"
    if abs(gap) <= 0.03:
        return "STRUCTURAL"
    if (bh_pass and abs(gap) > 0.05 and np.isfinite(ci[0]) and (ci[0] > 0 or ci[1] < 0)
            and all(np.isfinite(h) and np.sign(h) == np.sign(gap) and abs(h) > 0.02 for h in halves)):
        return "INFORMATIVE"
    return "WEAK"


def prob_row(df, name, cond, num, den=None, rw_num=None, rw_den=None, rng=None):
    """P(num | cond [, den]) on real days vs the shuffle baseline.
    Unconditional: hit = mean(num[cond]); rw = mean(rw_num[cond]).
    Conditional on an in-session event `den` (e.g. IB high broke): hit = sum(num & den)/sum(den) over
    cond days; rw = sum(rw_num)/sum(rw_den) over the same cond days (ratio of shuffle expectations)."""
    d = df[cond].reset_index(drop=True)
    if den is None:
        x = _f(num[cond]).reset_index(drop=True); r = _f(rw_num[cond]).reset_index(drop=True)
        ok = x.notna() & r.notna(); x, r = x[ok].to_numpy(), r[ok].to_numpy()
        n = len(x)
        if n < 30:
            return None
        hit, rw = x.mean(), r.mean()
        f_hit = lambda i: x[i].mean()
        f_gap = lambda i: x[i].mean() - r[i].mean()
        half = n // 2
        halves = (x[:half].mean() - r[:half].mean(), x[half:].mean() - r[half:].mean())
    else:
        a = _f(num[cond]).reset_index(drop=True); b = _f(den[cond]).reset_index(drop=True)
        ra = _f(rw_num[cond]).reset_index(drop=True); rb = _f(rw_den[cond]).reset_index(drop=True)
        ok = a.notna() & b.notna() & ra.notna() & rb.notna()
        a, b, ra, rb = (v[ok].to_numpy() for v in (a, b, ra, rb))
        n = int(b.sum())
        if n < 30:
            return None
        both = a * b
        hit, rw = both.sum() / b.sum(), ra.sum() / rb.sum()
        f_hit = lambda i: both[i].sum() / max(b[i].sum(), 1)
        f_gap = lambda i: both[i].sum() / max(b[i].sum(), 1) - ra[i].sum() / max(rb[i].sum(), 1e-9)
        half = len(b) // 2
        halves = tuple(both[s].sum() / max(b[s].sum(), 1) - ra[s].sum() / max(rb[s].sum(), 1e-9)
                       for s in (slice(0, half), slice(half, None)))
    m = len(both) if den is not None else n
    ci = boot_ci(f_hit, m, rng)
    gci, gp = boot_ci(f_gap, m, rng, with_p=True)
    gap = hit - rw
    return {"stat": name, "n": n, "hit": hit, "ci_lo": ci[0], "ci_hi": ci[1], "rw": rw, "gap": gap,
            "gap_lo": gci[0], "gap_hi": gci[1], "gap_p": gp, "gap_h1": halves[0], "gap_h2": halves[1],
            "label": label(gap, gci, halves)}   # relabelled after BH across the run, in main()


def size_rows(g):
    out = []
    for col, nm in (("rng_pct", "session range"), ("ib_pct", "IB range"), ("on_pct", "overnight range"),
                    ("oc_pct", "|close-open|")):
        x = _f(g[col]).dropna()
        s = (_f(g[col]) / _f(g["sigma"])).dropna()
        if len(x) < 30:
            continue
        out.append({"stat": nm, "n": len(x), "mean_pct": x.mean(), "sd_pct": x.std(), "mean_plus_1sd_pct": x.mean() + x.std(),
                    "p50_pct": x.quantile(.5), "p75_pct": x.quantile(.75), "p90_pct": x.quantile(.9),
                    "p50_sigma": s.quantile(.5) if len(s) else np.nan, "p75_sigma": s.quantile(.75) if len(s) else np.nan,
                    "p90_sigma": s.quantile(.9) if len(s) else np.nan})
    return out


def timing_rows(g):
    out = []
    n = len(g)
    for m in (30, 60, 120):
        out.append({"stat": f"day high or low set in first {m} min", "share": float(((g.t_dayh < m) | (g.t_dayl < m)).mean()), "n": n})
    for col, nm in (("ib_t_h", "IB high break"), ("ib_t_l", "IB low break")):
        t = _f(g[col]); t = t[t >= 0]
        if len(t):
            out.append({"stat": f"median minutes from open to {nm}", "median_min": float(t.median()), "n": int(len(t))})
    return out


def overnight_to_session(g, rng):
    """Does the overnight (Asia for the London anchor) range, in sigma, predict the session range in
    sigma beyond sigma itself? log(rng) ~ a + b*log(sigma) + c*log(on). Reports c with a bootstrap CI,
    and the session range by overnight-range quintile (in sigma)."""
    d = pd.DataFrame({"rng": _f(g.rng_pct), "on": _f(g.on_pct), "sig": _f(g.sigma)}).dropna()
    d = d[(d.rng > 0) & (d.on > 0) & (d.sig > 0)]
    if len(d) < 200:
        return None
    X = np.column_stack([np.ones(len(d)), np.log(d.sig), np.log(d.on)]); y = np.log(d.rng.to_numpy())
    beta = lambda i: np.linalg.lstsq(X[i], y[i], rcond=None)[0][2]
    c = beta(np.arange(len(d)))
    ci = boot_ci(beta, len(d), rng)
    d["q"] = pd.qcut(d.on / d.sig, 5, labels=False)
    q = d.groupby("q").apply(lambda z: pd.Series({"on_sig_med": (z.on / z.sig).median(), "rng_sig_med": (z.rng / z.sig).median(), "n": len(z)}))
    rho = float(pd.Series(d.on / d.sig).corr(pd.Series(d.rng / d.sig), method="spearman"))
    return {"n": len(d), "coef_log_on": float(c), "ci_lo": ci[0], "ci_hi": ci[1], "spearman_on_rng_sigma_units": rho,
            "quintiles": q.reset_index().to_dict("records")}


def stats_for(g, rng):
    g = g.sort_values("date").reset_index(drop=True)
    T = pd.Series(True, index=g.index)
    rows = []
    def add(*a, **k):
        r = prob_row(g, *a, rng=rng, **k)
        if r: rows.append(r)
    inon = _f(g.get("open_in_on")).eq(1); inpib = _f(g.get("open_in_pib")).eq(1); inpd = _f(g.get("open_in_pd")).eq(1)
    add("IB high or low broken", T, g.ib_break_any, rw_num=g.rw_ib_break_any)
    add("IB high or low broken | open inside prior IB", inpib, g.ib_break_any, rw_num=g.rw_ib_break_any)
    add("both IB sides broken", T, g.ib_break_both, rw_num=g.rw_ib_break_both)
    add("IB low broken | IB high broken", T, g.ib_break_l, den=g.ib_break_h, rw_num=g.rw_ib_break_both, rw_den=g.rw_ib_break_h)
    add("IB high broken | IB low broken", T, g.ib_break_h, den=g.ib_break_l, rw_num=g.rw_ib_break_both, rw_den=g.rw_ib_break_l)
    for k in ("0.5", "1.0", "2.0"):
        add(f"IB +{k}x extension | IB high broken", T, g[f"ib_ext_up_{k}"], den=g.ib_break_h, rw_num=g[f"rw_ib_ext_up_{k}"], rw_den=g.rw_ib_break_h)
        add(f"IB -{k}x extension | IB low broken", T, g[f"ib_ext_dn_{k}"], den=g.ib_break_l, rw_num=g[f"rw_ib_ext_dn_{k}"], rw_den=g.rw_ib_break_l)
    add("overnight high or low touched | open inside overnight", inon, g.on_any, rw_num=g.rw_on_any)
    add("both overnight sides touched | open inside overnight", inon, g.on_both, rw_num=g.rw_on_both)
    add("overnight low touched | overnight high touched, open inside", inon, g.hit_on_l, den=g.hit_on_h, rw_num=g.rw_on_both, rw_den=g.rw_hit_on_h)
    add("overnight high touched | overnight low touched, open inside", inon, g.hit_on_h, den=g.hit_on_l, rw_num=g.rw_on_both, rw_den=g.rw_hit_on_l)
    for m in (5, 15, 30):
        add(f"both sides of {m}-min opening range taken", T, g[f"or{m}_both"], rw_num=g[f"rw_or{m}_both"])
    add("prior-day high touched | open gapped above it", _f(g.get("gap_up_pdh")).eq(1), g.hit_pdh, rw_num=g.rw_hit_pdh)
    add("prior-day low touched | open gapped below it", _f(g.get("gap_dn_pdl")).eq(1), g.hit_pdl, rw_num=g.rw_hit_pdl)
    add("both prior-day extremes touched | open inside prior day", inpd, g.pd_both, rw_num=g.rw_pd_both)
    add("prior-day close revisited", T, g.hit_pdc, rw_num=g.rw_hit_pdc)
    return {"n_sessions": len(g), "first": str(g.date.iloc[0]), "last": str(g.date.iloc[-1]),
            "probabilities": rows, "sizes": size_rows(g), "timing": timing_rows(g),
            "overnight_to_session": overnight_to_session(g, rng)}


def md(res):
    L = ["# market-stats: session statistics book", "",
         "**Exploratory, not pre-registered.** Descriptive odds for targets and context, not trading results.",
         "`rw` = the same days' M1 bars in shuffled order (a random walk with the day's own volatility).",
         "STRUCTURAL = within 3pp of rw (geometry, not edge). INFORMATIVE = >5pp from rw, CI excludes 0, both halves agree, and passes BH q=0.10 across every row in the run.", ""]
    for key, r in res.items():
        L += [f"## {key}  ({r['n_sessions']} sessions, {r['first']} to {r['last']})", "",
              "| stat | n | hit | 95% CI | rw | gap | gap CI | halves | label |", "|---|---|---|---|---|---|---|---|---|"]
        for p in r["probabilities"]:
            L.append(f"| {p['stat']} | {p['n']} | {p['hit']:.1%} | {p['ci_lo']:.1%} to {p['ci_hi']:.1%} | {p['rw']:.1%} | "
                     f"{p['gap']*100:+.1f}pp | {p['gap_lo']*100:+.1f} to {p['gap_hi']*100:+.1f} | "
                     f"{p['gap_h1']*100:+.1f} / {p['gap_h2']*100:+.1f} | {p['label']} |")
        L += ["", "| size | n | mean % | sd % | mean+1sd % | p50 % | p75 % | p90 % | p50 σ | p75 σ | p90 σ |", "|---|---|---|---|---|---|---|---|---|---|---|"]
        for s in r["sizes"]:
            L.append(f"| {s['stat']} | {s['n']} | {s['mean_pct']:.3f} | {s['sd_pct']:.3f} | {s['mean_plus_1sd_pct']:.3f} | "
                     f"{s['p50_pct']:.3f} | {s['p75_pct']:.3f} | {s['p90_pct']:.3f} | {s['p50_sigma']:.2f} | {s['p75_sigma']:.2f} | {s['p90_sigma']:.2f} |")
        L += [""] + [f"- {t['stat']}: " + (f"{t['share']:.1%}" if "share" in t else f"{t['median_min']:.0f} min") + f" (n {t['n']})" for t in r["timing"]]
        o = r["overnight_to_session"]
        if o:
            L += ["", f"Overnight range → session range (beyond σ): coefficient on log(overnight) {o['coef_log_on']:+.3f} "
                  f"[{o['ci_lo']:+.3f}, {o['ci_hi']:+.3f}], Spearman in σ units {o['spearman_on_rng_sigma_units']:+.2f}, n {o['n']}.", "",
                  "| overnight quintile | overnight (σ) | session range (σ) | n |", "|---|---|---|---|"]
            for q in o["quintiles"]:
                L.append(f"| Q{int(q['q'])+1} | {q['on_sig_med']:.2f} | {q['rng_sig_med']:.2f} | {int(q['n'])} |")
        L.append("")
    return "\n".join(L)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", default=str(REPO / "analysis/output/market-stats"))
    args = ap.parse_args(argv)
    inp = Path(args.inp)
    rng = np.random.default_rng(SEED)
    res, flat = {}, []
    for f in sorted(inp.glob("sessions_*.parquet")):
        df = pd.read_parquet(f)
        for (inst, anc), g in df.groupby(["inst", "anchor"]):
            key = f"{inst} / {anc}"
            res[key] = stats_for(g, rng)
            print(key, len(g))
    allp = [p for r in res.values() for p in r["probabilities"]]
    passed = bh([p["gap_p"] for p in allp])
    for p, ok in zip(allp, passed):
        p["bh_pass"] = bool(ok)
        p["label"] = label(p["gap"], (p["gap_lo"], p["gap_hi"]), (p["gap_h1"], p["gap_h2"]), bh_pass=ok)
    for key, r in res.items():
        inst, anc = key.split(" / ")
        flat += [{"inst": inst, "anchor": anc, **p} for p in r["probabilities"]]
    (inp / "results.json").write_text(json.dumps({"slug": "market-stats", "verdict": "CONTEXT", "exploratory": True,
                                                  "seed": SEED, "bootstrap": B, "results": res}, indent=1, default=float))
    pd.DataFrame(flat).to_csv(inp / "stats.csv", index=False)
    (inp / "RESULTS.md").write_text(md(res))


if __name__ == "__main__":
    main()
