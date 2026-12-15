"""Export the frozen section 48 engines into js/volLineEngineParams.json for the live page (book section 48 outcome).
Per market: the touch engine (engine/be1_touch_qlike_<I>.json) at the top level and the checkpoint engine
(engine/be1_cp_<I>.json) under "cp", the same fields the core 4 carry. Research DOW is the board's US30: stored as US30.
Run be2_whichway.py on the research names afterwards for the "which" base rates, then this script with --rename.

    python scripts/vol-term-structure/be8_export.py            write touch + cp for the ten (research names)
    python scripts/vol-term-structure/be8_export.py --rename   move DOW -> US30
"""
import json
import sys

from common import ROOT

ENG = ROOT / "analysis" / "output" / "vol-term-structure-surface" / "engine"
PAR = ROOT / "js" / "volLineEngineParams.json"
MK = ["USDJPY", "AUDUSD", "USDCAD", "EURGBP", "GBPJPY", "SPX500", "DE30", "UK100", "DOW", "US2000"]
TOUCH = ["columns", "mean", "scale", "weight", "coef", "intercept", "C", "old_control", "frozen_through", "target", "releases"]
CP = ["columns", "mean", "scale", "weight", "coef", "intercept", "C", "old_control", "frozen_through", "target", "gap_in"]

ARGN = [a for a in sys.argv[1:] if not a.startswith("--")]
if ARGN:
    MK = ARGN                                  # book section 51: the 20 FX
P = json.loads(PAR.read_text())
if "--rename" in sys.argv:
    if "DOW" in P["instruments"]:
        P["instruments"]["US30"] = P["instruments"].pop("DOW")
else:
    for m in MK:
        t = json.loads((ENG / f"be1_touch_qlike_{m}.json").read_text())
        c = json.loads((ENG / f"be1_cp_{m}.json").read_text())
        assert t["mode"] == "touch" and not t["gap_in"] and c["mode"] == "cp" and c["gap_in"], m
        P["instruments"][m] = {**{k: t[k] for k in TOUCH}, "cp": {k: c[k] for k in CP}}
        print(m, len(t["columns"]), len(c["columns"]), t["frozen_through"])
P["note"] = P["note"].split(" Section 48")[0] + " Section 48 markets (BE8 confirmed 10 of 10) and section 51 FX (20 of 20) added 2026-12-15 by be8_export.py."
PAR.write_text(json.dumps(P, indent=0))
print(sorted(P["instruments"]))
