"""Freeze the section 39 engines on the section 48 markets for the live page (book section 48 outcome: CONFIRMED 10 of 10).
Exactly BE8's spec: touch = slim (rv30, rvday, US majors, hour), no gap; cp = slim + 15-min clock + C.OG's gap forced in;
US majors for every market (strong_ctrl.INSTRUMENTS overridden to USD, as be8_replicate.py). Writes engine/be1_<tag>.json and
tables/be1_final_<tag>.json through be1_base_engine.final.

    python scripts/vol-term-structure/be8_freeze.py touch USDJPY
    python scripts/vol-term-structure/be8_freeze.py cp USDJPY
"""
import os
import sys

MODE, NAME = sys.argv[1], sys.argv[2]
os.environ["BE1_GAP"] = "off" if MODE == "touch" else "force"
sys.argv = ["be1", "final", MODE, "qlike"]
import be1_base_engine as B  # noqa: E402
import strong_ctrl as SC  # noqa: E402
import c1_calibration as C1  # noqa: E402

_orig = SC.INSTRUMENTS


class _USD(dict):
    def __getitem__(self, k):
        return (_orig[k][0], ("USD",))


SC.INSTRUMENTS = _USD()
C1.LOG = open(C1.DATA / f"be8_freeze_{MODE}_{NAME}.log", "a", encoding="utf-8")
B.U1.C3B.LOG = C1.LOG
B.final(NAME, ["rv30", "rvday", "rel"] + (["clock"] if MODE == "cp" else []))
print("frozen", MODE, NAME)
