"""ladder-v2-fair-rerun summary (forge/LADDER_V2_FAIR_RERUN_PREREG.md §4, §6). Reads every
analysis/output/ladder-v2-fair-rerun/<sym>/results{,_iv}.json written by run_all.py, applies BH q = 0.10 across cells
and the inventory hold, and compares with the banked verdicts in analysis/output/ladder-v2-<sym>/.

    python scripts/ladder-v2-fair-rerun/summarise.py [--root DIR]  -> DIR/RESULTS.md, DIR/results.json

Writes nothing else: the Evidence Book, register and evidenceAudit are updated in the banking change (prereg §8).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/ladder-v2"))
import ladder as L  # noqa: E402
from bank_rollout import bh, p_approx  # noqa: E402

LOCK_DATE = "2026-08-21"


def ledger_id(sym, track, race):
    s = sym.lower()
    return f"ladder-v2-{s}-iv" if race == "iv" else (f"ladder-v2-{s}" if track == "C" else f"ladder-v2-{s}-fut")


def banked(sym, track, race):
    p = ROOT / f"analysis/output/ladder-v2-{sym.lower()}/results{'_iv' if race == 'iv' else ''}.json"
    if not p.exists():
        return None
    r = json.loads(p.read_text()).get(track)
    if not r:
        return None
    v = "UNDERPOWERED" if (sym, track) in L.INVENTORY_FAIL else r["verdict"]
    return {"verdict": v, "chosen": r["chosen"], "A0": r["arms"]["A0"]["primary"],
            "chosen_primary": r["arms"][r["chosen"]]["primary"], "n": r["n"]}


def collect(out):
    cells, missing = [], []
    for sym in L.SYMS:
        for race, fn in (("main", "results.json"), ("iv", "results_iv.json")):
            if race == "iv" and sym != "EURUSD":
                continue
            for track in (("C",) if race == "iv" else ("C", "F")):
                b = banked(sym, track, race)
                if b is None:
                    continue
                cid = ledger_id(sym, track, race)
                if (sym, track) in L.INVENTORY_FAIL:
                    cells.append({"id": cid, "sym": sym, "track": track, "race": race, "held": True, "banked": b,
                                  "p": 1.0, "verdict": "UNDERPOWERED", "why": "inventory fail (rollout A2), not re-scored"})
                    continue
                p = out / sym.lower() / fn
                if not p.exists():
                    missing.append(cid)
                    continue
                R = json.loads(p.read_text())
                if R.get("lock") != LOCK_DATE or R.get("regime") != "neutral":
                    raise SystemExit(f"{p}: lock {R.get('lock')} regime {R.get('regime')} - not a fair-rerun result")
                x = R.get(track)
                if x is None:
                    missing.append(cid)
                    continue
                f, rr, c = x["fair"], x["regime_report"], x["chosen"]
                ci = x["chosen_minus_A0_ci90_reselected"]
                cells.append({"id": cid, "sym": sym, "track": track, "race": race, "held": False, "banked": b,
                              "n": x["n"], "chosen": c, "A0": x["arms"]["A0"]["primary"],
                              "chosen_primary": x["arms"][c]["primary"], "ci_neutral": ci, "p": p_approx(ci),
                              "gates": f["gates"], "verdict_cell": f["verdict"],
                              "own": rr["groupings"]["own"], "live": rr["groupings"]["live"],
                              "pinball": rr["pinball_vs_A0"][c], "qlike": rr.get("qlike_minus_A0", {}).get(c),
                              "floor_p90": x["floor_p90"],
                              "fails": [k for k, v in x["checks"].items() if "descriptive" not in k and v["ci90"][1] >= 0]})
    return cells, missing


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(ROOT / "analysis/output/ladder-v2-fair-rerun"))
    out = Path(ap.parse_args().root)
    cells, missing = collect(out)
    keep = bh([c["p"] for c in cells], 0.10)
    for c, k in zip(cells, keep):
        c["bh_keep"] = bool(k)
        if not c["held"]:
            v = c["verdict_cell"]
            c["verdict"] = v if (v != "VALIDATED" or k) else "UNDERPOWERED"
            if v == "VALIDATED" and not k:
                c["why"] = "fails BH q=0.10 across cells"
    tally = {w: sum(c["verdict"] == w for c in cells) for w in ("VALIDATED", "NULL", "UNDERPOWERED")}
    was = sum(c["banked"]["verdict"] == "VALIDATED" for c in cells)
    chance = round(0.05 * len([c for c in cells if not c["held"]]), 1)
    res = {"study": "ladder-v2-fair-rerun", "prereg": "forge/LADDER_V2_FAIR_RERUN_PREREG.md", "lock": LOCK_DATE,
           "regime": "neutral", "seed": L.SEED, "B": L.B, "block": L.BLOCK, "cells": cells, "missing": missing,
           "tally": tally, "banked_validated_in_family": was, "chance_validated_approx": chance}
    (out / "results.json").write_text(json.dumps(res, indent=1))
    lines = ["# ladder-v2-fair-rerun — RESULTS", "",
             f"Prereg `forge/LADDER_V2_FAIR_RERUN_PREREG.md`. Lock {LOCK_DATE}, neutral regime groups, seed {L.SEED}, "
             f"B {L.B}, {L.BLOCK}-session blocks. {len(cells)} cells; {len(missing)} missing: {', '.join(missing) or 'none'}.", "",
             f"**Tally:** VALIDATED {tally['VALIDATED']}, NULL {tally['NULL']}, UNDERPOWERED {tally['UNDERPOWERED']} "
             f"(was {was} VALIDATED under the live-arm groups). Chance VALIDATED under a one-sided 5% rule: about {chance}.", "",
             "| cell | n | banked (live groups) | chosen | A0 / chosen neutral PRIMARY pp | neutral re-sel CI | own chosen-A0 CI | "
             "pinball chosen/A0 [CI] | QLIKE diff [CI] | gates failed | BH | verdict |",
             "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for c in cells:
        b = c["banked"]
        bt = f"{b['verdict']} {b['chosen']} {b['A0']:.2f}->{b['chosen_primary']:.2f}"
        if c["held"]:
            lines.append(f"| {c['id']} | — | {bt} | — | — | — | — | — | — | {c['why']} | — | {c['verdict']} |")
            continue
        g = [k for k, v in c["gates"].items() if not v] + [f"check: {k}" for k in c["fails"]]
        q = c["qlike"]
        lines.append(
            f"| {c['id']} | {c['n']} | {bt} | {c['chosen']} | {c['A0']:.2f} / {c['chosen_primary']:.2f} | "
            f"[{c['ci_neutral'][0]:+.2f}, {c['ci_neutral'][1]:+.2f}] | "
            f"[{c['own']['chosen_minus_A0_ci90'][0]:+.2f}, {c['own']['chosen_minus_A0_ci90'][1]:+.2f}] | "
            f"{c['pinball']['ratio']:.3f} [{c['pinball']['ci90'][0]:.3f}, {c['pinball']['ci90'][1]:.3f}] | "
            + (f"{q['diff']:+.4f} [{q['ci90'][0]:+.4f}, {q['ci90'][1]:+.4f}]" if q else "—")
            + f" | {'; '.join(g) or '—'} | {'keep' if c['bh_keep'] else 'drop'} | {c['verdict']} |")
    (out / "RESULTS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({"tally": tally, "missing": missing}, indent=1))


if __name__ == "__main__":
    main()
