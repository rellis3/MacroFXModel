"""Builds the page files and the write-up from scripts/market-stats/playbook.py outputs.

    python scripts/market-stats/playbook_summarise.py
Writes analysis/output/market-stats/web/<INST>.json (one per market, read by market-stats.html), web/index.json and
analysis/output/market-stats/PLAYBOOK.md.
"""
import glob
import json
import os

import numpy as np

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(REPO, "analysis", "output", "market-stats", "playbook")
WEB = os.path.join(REPO, "analysis", "output", "market-stats", "web")
MD = os.path.join(REPO, "analysis", "output", "market-stats", "PLAYBOOK.md")
ORDER = {"USIDX": 0, "EUIDX": 1, "GOLD": 2, "FX": 3}


def main():
    os.makedirs(WEB, exist_ok=True)
    data = {}
    for p in sorted(glob.glob(os.path.join(SRC, "*.json"))):
        nm = os.path.basename(p)[:-5]
        if nm.startswith("_") or nm.endswith("_quick"):
            continue
        data[nm] = json.load(open(p))
    tags = json.load(open(os.path.join(SRC, "_event_tags.json")))
    cands, negs, drift, claims, evdiff = [], [], [], [], []
    for inst, d in data.items():
        with open(os.path.join(WEB, inst + ".json"), "w") as f:
            json.dump(d, f, separators=(",", ":"))
        for fr, F in d["frames"].items():
            for k, t in F["trades"].items():
                row = dict(inst=inst, cls=d["cls"], frame=fr, key=k, **{x: t[x] for x in
                           ("n", "win", "loss", "exp_honest", "exp_opt", "cost_R", "exp_net", "ci_net", "null_exp",
                            "h1_net", "h2_net", "r250_net", "q", "flag")})
                (cands if t["flag"] == "edge_candidate" else negs if t["flag"] == "negative" else []).append(row)
            for k, r in F["rates"].items():
                if r["r250"] is not None and r["n250"] >= 100 and r["n"] >= 500 and abs(r["r250"] - r["rate"]) >= 0.10:
                    drift.append(dict(inst=inst, frame=fr, key=k, rate=r["rate"], r250=r["r250"], n250=r["n250"]))
                a, b = r["ev"].get("any", [None, 0]), r["ev"].get("none", [None, 0])
                if a[0] is not None and b[0] is not None and a[1] >= 60 and abs(a[0] - b[0]) >= 0.10:
                    evdiff.append(dict(inst=inst, frame=fr, key=k, ev=a[0], n_ev=a[1], other=b[0], n_other=b[1]))
                if k.startswith("CLAIM|"):
                    claims.append(dict(inst=inst, key=k, n=r["n"], rate=r["rate"], null=r["null"], r250=r["r250"]))
    index = dict(built=max(F["last"] for d in data.values() for F in d["frames"].values()),
                 markets={i: dict(cls=d["cls"], frames=list(d["frames"])) for i, d in data.items()},
                 cal_end=tags["cal_end"], edge_candidates=cands, negative_count=len(negs),
                 n_templates=sum(len(F["trades"]) for d in data.values() for F in d["frames"].values()))
    with open(os.path.join(WEB, "index.json"), "w") as f:
        json.dump(index, f, separators=(",", ":"))

    L = ["# Market stats playbook (prereg A3): results", "",
         f"Built {index['built']}; {len(data)} markets; seed 20261212; 1-minute vol-clock null, 2 shuffles per day. "
         "Descriptive (verdict stays CONTEXT). Page: `market-stats.html` (Live and Playbook tabs).", "",
         f"## Trade templates: {index['n_templates']} cells, {len(cands)} edge candidates, {len(negs)} reliably negative", "",
         "Edge candidate = honest-fill net R with a 95% day-block CI above 0, both halves above 0, BH q <= 0.10 within the "
         "market. These are inputs for a new prereg with a forward test, not results.", "",
         "| Market | Day | Template | n | Win | Loss | Net R | CI | 1st half | 2nd half | Last 250 | Optimistic R | Random walk R |",
         "|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for c in sorted(cands, key=lambda x: (ORDER[x["cls"]], x["inst"], -x["exp_net"])):
        r250 = "" if c["r250_net"] is None else format(c["r250_net"], "+.3f")
        L.append(f"| {c['inst']} | {c['frame']} | {c['key']} | {c['n']} | {c['win']:.0%} | {c['loss']:.0%} | {c['exp_net']:+.3f} | "
                 f"{c['ci_net'][0]:+.3f} to {c['ci_net'][1]:+.3f} | {c['h1_net']:+.3f} | {c['h2_net']:+.3f} | {r250} | "
                 f"{c['exp_opt'] - c['cost_R']:+.3f} | {c['null_exp']:+.3f} |")
    L += ["", "## The 'overnight high taken, low ~2%' claim, US indices (Globex = 18:00-09:30 NY)", "",
          "| Market | Reading | n | Real | Random walk | Last 250 |", "|---|---|---|---|---|---|"]
    for c in sorted(claims, key=lambda x: (x["inst"], x["key"])):
        if c["inst"] in ("NQ", "SPX500", "US30", "US2000"):
            L.append(f"| {c['inst']} | {c['key'][6:]} | {c['n']} | {c['rate']:.1%} | {c['null']:.1%} | "
                     f"{'' if c['r250'] is None else format(c['r250'], '.1%')} |")
    L += ["", f"## Rates that moved 10+ points in the last 250 sessions ({len(drift)} rows)", "",
          "| Market | Day | Statistic | All | Last 250 |", "|---|---|---|---|---|"]
    for r in sorted(drift, key=lambda x: -abs(x["r250"] - x["rate"]))[:40]:
        L.append(f"| {r['inst']} | {r['frame']} | {r['key']} | {r['rate']:.1%} | {r['r250']:.1%} |")
    L += ["", f"## US event days (CPI / NFP / FOMC) vs other days, 10+ points apart, 60+ event days ({len(evdiff)} rows)", "",
          "| Market | Day | Statistic | Event days | n | Other days |", "|---|---|---|---|---|---|"]
    for r in sorted(evdiff, key=lambda x: -abs(x["ev"] - x["other"]))[:40]:
        L.append(f"| {r['inst']} | {r['frame']} | {r['key']} | {r['ev']:.1%} | {r['n_ev']} | {r['other']:.1%} |")
    open(MD, "w", encoding="utf-8").write("\n".join(L) + "\n")
    print(f"{len(data)} markets; {index['n_templates']} templates; {len(cands)} edge candidates; {len(negs)} negative; "
          f"{len(drift)} drift rows; {len(evdiff)} event rows")


if __name__ == "__main__":
    main()
