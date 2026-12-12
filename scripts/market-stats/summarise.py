"""market-stats: pool the per-instrument JSONs into results.json, the page data (market-stats.json) and a RESULTS draft.

    python scripts/market-stats/summarise.py
"""
import glob
import json
import os
from collections import defaultdict
from statistics import median

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(REPO, "analysis", "output", "market-stats")
CLASS_ORDER = ["USIDX", "EUIDX", "GOLD", "FX"]


def r3(x):
    return None if x is None else round(x, 4)


def _load(folder):
    data = {}
    for p in sorted(glob.glob(os.path.join(folder, "*.json"))):
        b = os.path.basename(p)
        if b.startswith(("results", "_", "control")) or "quick" in b:
            continue
        d = json.load(open(p))
        data[d["inst"]] = d
    return data


def load():
    """Prereg A2: numbers from the 1-minute-slot null (slot1/); a row is INFORMATIVE only if it is INFORMATIVE under
    both the 1-minute and the 30-minute (A1) null. Post-hoc fix, so it may only demote."""
    fine, coarse = _load(os.path.join(OUT, "slot1")), _load(OUT)
    if not fine:
        return coarse
    for inst, d in fine.items():
        for fr, f in d["frames"].items():
            lab30 = {r["key"]: r["label"] for r in coarse.get(inst, {}).get("frames", {}).get(fr, {}).get("rows", [])}
            for r in f["rows"]:
                r["label1"] = r["label"]
                r["label30"] = lab30.get(r["key"])
                if r["label"] == "INFORMATIVE" and r["label30"] != "INFORMATIVE":
                    r["label"] = "BETWEEN"
    return fine


def pooled(data):
    """Per class and frame, per row key: median real/null/gap across instruments, and label counts."""
    acc = defaultdict(list)
    for inst, d in data.items():
        for fr, f in d["frames"].items():
            for r in f["rows"]:
                acc[(d["cls"], fr, r["key"])].append((inst, r))
    out = []
    for (cls, fr, key), lst in acc.items():
        rs = [r for _, r in lst]
        gaps = [r["gap"] for r in rs if r["gap"] is not None and r["null"] == r["null"]]
        out.append(dict(cls=cls, frame=fr, key=key, instruments=len(rs),
                        n_median=int(median(r["n"] for r in rs)),
                        rate=r3(median(r["rate"] for r in rs)),
                        null=r3(median(r["null"] for r in rs if r["null"] == r["null"])) if gaps else None,
                        gap=r3(median(gaps)) if gaps else None,
                        informative=sum(r["label"] == "INFORMATIVE" for r in rs),
                        inf_pos=sum(r["label"] == "INFORMATIVE" and r["gap"] > 0 for r in rs),
                        inf_neg=sum(r["label"] == "INFORMATIVE" and r["gap"] < 0 for r in rs),
                        structural=sum(r["label"] == "STRUCTURAL" for r in rs)))
    return out


def page_data(data, pool):
    insts = {}
    for inst, d in data.items():
        fr_out = {}
        for fr, f in d["frames"].items():
            fr_out[fr] = dict(sessions=f["sessions"], first=f["first"], last=f["last"],
                              nullHlRatio=r3(f.get("null_hl_ratio")),
                              sizes={k: {kk: r3(vv) if isinstance(vv, float) else vv for kk, vv in v.items()}
                                     for k, v in f["sizes"].items()},
                              cols=["key", "n", "rate", "null", "gap", "lo", "hi", "h1", "h2", "q", "label",
                                    "regLo", "regMid", "regHi"],
                              rows=[[r["key"], r["n"], r3(r["rate"]), r3(r["null"]) if r["null"] == r["null"] else None,
                                     r3(r["gap"]) if r["gap"] == r["gap"] else None, r3(r["ci"][0]), r3(r["ci"][1]),
                                     r3(r["h1"]), r3(r["h2"]), r3(r["q"]), r["label"],
                                     r3(r["regime"][0][0]), r3(r["regime"][1][0]), r3(r["regime"][2][0])]
                                    for r in f["rows"]])
        insts[inst] = dict(cls=d["cls"], frames=fr_out)
    return dict(study="market-stats", prereg="forge/MARKET_STATS_PREREG.md", seed=20261212,
                built=max(f["last"] for d in data.values() for f in d["frames"].values()),
                instruments=insts,
                pooled=[[p["cls"], p["frame"], p["key"], p["instruments"], p["n_median"], p["rate"], p["null"],
                         p["gap"], p["informative"], p["inf_pos"], p["inf_neg"], p["structural"]] for p in pool],
                pooledCols=["cls", "frame", "key", "instruments", "nMedian", "rate", "null", "gap", "informative",
                            "infPos", "infNeg", "structural"])


def main():
    data = load()
    pool = pooled(data)
    labels = defaultdict(int)
    for d in data.values():
        for f in d["frames"].values():
            for r in f["rows"]:
                labels[r["label"]] += 1
    res = dict(study="market-stats", verdict="CONTEXT", seed=20261212, instruments=sorted(data),
               row_labels=dict(labels), null_hl_ratio={i: {fr: f.get("null_hl_ratio") for fr, f in d["frames"].items()}
                                                         for i, d in data.items()},
               pooled=pool)
    json.dump(res, open(os.path.join(OUT, "results.json"), "w"), indent=1)
    pd_ = page_data(data, pool)
    s = json.dumps(pd_, separators=(",", ":"))
    open(os.path.join(REPO, "market-stats.json"), "w").write(s)
    print(f"{len(data)} instruments, labels {dict(labels)}, page data {len(s) / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
