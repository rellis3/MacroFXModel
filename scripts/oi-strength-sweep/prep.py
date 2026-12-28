#!/usr/bin/env python3
"""oi-strength-sweep (EXPLORATORY, not pre-registered): the nightly capture file with the two known capture faults handled, ready for
scripts/oi-strike-cross-section/build.py (unchanged).  python prep.py
  DATA_SPEC #30: days to expiry taken from the settlement term table (scripts/oi-hedge-bot/lib.py fix_dte)
  DATA_SPEC #31: roll-week market-days left out (lib.roll_fault)
"""
import json, sys
from pathlib import Path
import pandas as pd
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "oi-hedge-bot"))
import lib
out = ROOT / "data" / "oi-strength-sweep" / "root" / "data" / "oi_strike_xs" / "strikes.jsonl"
n = dropped = moved = 0
with open(out, "w") as f:
    for line in open(ROOT / "data" / "oi-hedge-bot" / "strikes.jsonl"):
        r = json.loads(line)
        if lib.roll_fault(r["fk"], r["date"]):
            dropped += 1; continue
        if r["legs"]:
            a = pd.DataFrame(dict(dte=[l["dte"] for l in r["legs"]], code=[l["code"] for l in r["legs"]]))
            new = lib.fix_dte(r["fk"], r["date"], a)
            for l, d in zip(r["legs"], new):
                moved += int(d != l["dte"]); l["dte"] = int(d)
            r["legs"] = [l for l in r["legs"] if l["dte"] >= 0]
        f.write(json.dumps(r) + "\n"); n += 1
print("records", n, "roll-week dropped", dropped, "expiries whose days changed", moved)
