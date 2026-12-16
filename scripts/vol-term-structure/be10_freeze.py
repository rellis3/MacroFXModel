"""Freeze the section 54 through / rejected odds for RETURN touches on every return touch to the data end, for the live page.

Version S (the live which-way columns + log distance to each target in day sigmas), outcomes named by the way price is travelling.
  be10_freeze.py <I>      engine/be10_retwhich_<I>.json (+ a shuffled-label control for GOLD); core 4 also engine/be10_fixture_<I>.json
  be10_freeze.py EXPORT   js/volLineEngineParams.json instruments[I].ret.which (nothing else touched) + w / pw on rows_ret in
                          js/volLineEngine.fixture.json; only markets eligible in tables/be10_summary.json
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
ROOT = Path(__file__).resolve().parents[2]
ENG = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine"
TAB = ENG.parent / "tables"
PAR, FIX = ROOT / "js" / "volLineEngineParams.json", ROOT / "js" / "volLineEngine.fixture.json"
LIVE = {"DOW": "US30"}
NAME = sys.argv[1]

if NAME == "EXPORT":
    raw = PAR.read_text(encoding="utf-8")
    P, before, F = json.loads(raw), json.loads(raw), json.loads(FIX.read_text(encoding="utf-8"))
    S = json.loads((TAB / "be10_summary.json").read_text(encoding="utf-8"))
    assert S["use"] == "S"
    for n in S["markets_eligible"]:
        P["instruments"][LIVE.get(n, n)]["ret"]["which"] = json.loads((ENG / f"be10_retwhich_{n}.json").read_text(encoding="utf-8"))
    for k, v in before["instruments"].items():
        a, b = dict(P["instruments"][k]), dict(v)
        a["ret"], b["ret"] = ({x: y for x, y in z["ret"].items() if x != "which"} for z in (a, b))
        assert a == b, k
    for n, days in F["instruments"].items():
        R = json.loads((ENG / f"be10_fixture_{n}.json").read_text(encoding="utf-8"))
        for d in days:
            for r in d["rows_ret"]:
                r.update(R[d["date"]][f"{r['key']}|{r['side']}|{r['m']}"])
    ind = (len(raw[2:]) - len(raw[2:].lstrip(" "))) if raw.startswith("{\n") else None
    PAR.write_bytes(json.dumps(P, indent=ind).encode("utf-8") + (b"\n" if raw.endswith("\n") else b""))
    FIX.write_bytes(json.dumps(F).encode("utf-8"))
    print("exported", len(S["markets_eligible"]))
    sys.exit(0)

sys.argv = ["be10", NAME, "qlike"]
import os  # noqa: E402
import be10_which_return as R10  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.preprocessing import StandardScaler  # noqa: E402

C1, W = R10.C1, R10.W
C1.LOG = open(os.devnull, "w")
R10.U1.C3B.LOG = C1.LOG
T, _, _ = R10.table(True)
cols, nb = W.BASE + R10.DIST, len(W.BASE) + 2
assert set(T.w.unique()) <= {0, 1, 2}
v0 = T.date.max() - pd.DateOffset(months=6)
tr, va = T[T.date < v0], T[T.date >= v0]
best = min(C1.CS, key=lambda c: C1.ll_rows(C1.fit_pred(tr[cols].to_numpy(), tr.w.to_numpy(), va[cols].to_numpy(), c, 3, nb), va.w.to_numpy()).mean())
sc = StandardScaler().fit(T[cols].to_numpy())
w = np.full(len(cols), C1.BASE_W)
Z = sc.transform(T[cols].to_numpy()) * w
m = LogisticRegression(C=best, max_iter=2000).fit(Z, T.w.to_numpy())
assert list(m.classes_) == [0, 1, 2]
P = m.predict_proba(Z)
gap = json.loads((TAB / f"be10_which_qlike_{NAME}.json").read_text(encoding="utf-8"))["return"]["gap_pp"]["S"]["worst"]
(ENG / f"be10_retwhich_{NAME}.json").write_text(json.dumps({
    "columns": cols, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(), "weight": w.tolist(), "coef": m.coef_.tolist(), "intercept": m.intercept_.tolist(),
    "C": best, "classes": W.OUTN, "frozen_through": str(T.date.max().date()), "touches": int(len(T)), "gap_pp": gap,
    "target": "return touch, within 4 h from the next minute, by the way price travels: through = level behind (back inside) first, rejected = next line out first, neither"},
    indent=1), encoding="utf-8")
print(NAME, len(T), "mean", (P.mean(0) * 100).round(2), "happened", (np.bincount(T.w, minlength=3) / len(T) * 100).round(2), "C", best, flush=True)
F = json.loads(FIX.read_text(encoding="utf-8"))["instruments"]
if NAME in F:
    D = T.reset_index(drop=True)
    res = {}
    for d in F[NAME]:
        q = D[D.date == pd.Timestamp(d["date"])]
        res[d["date"]] = {f"{r.key}|{int(r.side)}|{int(r.m)}": {"w": int(r.w), "ld_out": float(r.ld_out), "ld_in": float(r.ld_in), "pw": P[i].tolist()} for i, r in q.iterrows()}
    (ENG / f"be10_fixture_{NAME}.json").write_text(json.dumps(res), encoding="utf-8")
if NAME == "GOLD":                  # control: outcomes shuffled across days within each line must carry nothing
    U = T.copy()
    U["w"] = U.groupby("cell").w.transform(lambda v: np.random.default_rng(7).permutation(v.to_numpy()))
    ix, Q = R10.walk(U, "w", 3, {"S": (cols, nb)}, lookup=True)
    y = U.loc[ix, "w"].to_numpy()
    s = R10.B.score(U, ix, C1.ll_rows(np.clip(Q["S"], 1e-6, 1), y), C1.ll_rows(np.clip(Q["table"], 1e-6, 1), y))
    print("SHUFFLED", s)
    (TAB / "be10_control_shuffled_GOLD.json").write_text(json.dumps(s, indent=1), encoding="utf-8")
