"""Freeze the section 53 return-touch engine (version B) on every return touch to the data end, for the live page.

Same freeze as be1_base_engine.final: C on the last 6 months, the engine and its old control (the forward benchmark) on all rows.
  be9_freeze.py <I>      engine/be9_return_<I>.json; core 4 also engine/be9_fixture_<I>.json (return rows on the parity
                         fixture's sessions, for js/volLineEngine.test.mjs)
  be9_freeze.py EXPORT   js/volLineEngineParams.json instruments[I].ret (nothing else touched) + rows_ret in js/volLineEngine.fixture.json
                         only markets eligible in tables/be9_summary.json
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
ROOT = Path(__file__).resolve().parents[2]
ENG = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine"
PAR, FIX = ROOT / "js" / "volLineEngineParams.json", ROOT / "js" / "volLineEngine.fixture.json"
LIVE = {"DOW": "US30"}

if sys.argv[1] == "EXPORT":
    raw = PAR.read_text(encoding="utf-8")
    P, F = json.loads(raw), json.loads(FIX.read_text(encoding="utf-8"))
    before = json.loads(raw)
    elig = json.loads((ENG.parent / "tables" / "be9_summary.json").read_text(encoding="utf-8"))["markets_eligible"]
    for n in elig:
        P["instruments"][LIVE.get(n, n)]["ret"] = json.loads((ENG / f"be9_return_{n}.json").read_text(encoding="utf-8"))
    for k, v in before["instruments"].items():
        assert {a: b for a, b in P["instruments"][k].items() if a != "ret"} == {a: b for a, b in v.items() if a != "ret"}, k
    for n, days in F["instruments"].items():
        R = json.loads((ENG / f"be9_fixture_{n}.json").read_text(encoding="utf-8"))
        for d in days:
            d["rows_ret"] = R[d["date"]]
    ind = (len(raw[2:]) - len(raw[2:].lstrip(" "))) if raw.startswith("{\n") else None       # keep the file's own layout
    PAR.write_bytes(json.dumps(P, indent=ind).encode("utf-8") + (b"\n" if raw.endswith("\n") else b""))
    FIX.write_bytes(json.dumps(F).encode("utf-8"))
    print("exported", len(elig), "rows_ret", {n: [len(d["rows_ret"]) for d in v] for n, v in F["instruments"].items()})
    sys.exit(0)

NAME = sys.argv[1]
src = (Path(__file__).parent / "be9_return_touch.py").read_text(encoding="utf-8").rstrip()
assert src.endswith("main()")
exec(compile(src[:-len("main()")], "be9_return_touch.py", "exec"))          # its table(), B, C1, KEEP; the study itself is not run
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.preprocessing import StandardScaler  # noqa: E402

C1.LOG = open(os.devnull, "w")
U1.C3B.LOG = C1.LOG
D, slim, old = table(True)
v0 = D.date.max() - pd.DateOffset(months=6)
tr, va = D[D.date < v0], D[D.date >= v0]


def freeze(cols, nb):
    best = min(C1.CS, key=lambda c: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.y.to_numpy(), va[cols].to_numpy(), c, 2, nb), va.y.to_numpy()).mean())
    sc = StandardScaler().fit(D[cols].to_numpy())
    w = np.ones(len(cols))
    w[:nb] = C1.BASE_W
    m = LogisticRegression(C=best, max_iter=2000).fit(sc.transform(D[cols].to_numpy()) * w, D.y.to_numpy())
    p = m.predict_proba(sc.transform(D[cols].to_numpy()) * w)[:, 1]
    return {"columns": cols, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(), "weight": w.tolist(),
            "coef": m.coef_[0].tolist(), "intercept": float(m.intercept_[0]), "C": best}, p


# base-column weight as be1 final (whole slim set) so the two live engines are fitted the same way
e, p = freeze(slim, len(slim))
o, po = freeze(old, len(old))
out = {"instrument": NAME, "mode": "return touch", "lines": "qlike", "frozen_through": str(D.date.max().date()), "keep": KEEP, "rows": int(len(D)),
       **e, "old_control": o, "target": "big move next 60 min after a return touch (price back at a Close / Proj line from outside)"}
(ENG / f"be9_return_{NAME}.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
print(NAME, len(D), "mean odds", round(p.mean() * 100, 2), "happened", round(D.y.mean() * 100, 2), "C", e["C"])
F = json.loads(FIX.read_text(encoding="utf-8"))["instruments"]
if NAME in F:
    num = lambda v: None if not np.isfinite(v) else float(v)
    R, res = D.assign(p=p, p_old=po), {}
    for d in F[NAME]:
        q = R[R.date == pd.Timestamp(d["date"])]
        res[d["date"]] = [{"key": r.key, "side": int(r.side), "m": int(r.m), "n": int(r.touch_n), "y": int(r.y), "lv": float(r.lv_pct),
                           "f": {c: num(r[c]) for c in slim}, "p": float(r.p), "p_old": float(r.p_old)} for _, r in q.iterrows()]
    (ENG / f"be9_fixture_{NAME}.json").write_text(json.dumps(res), encoding="utf-8")
