"""pa-bias-model: write RESULTS.md from results.json, mirror_<cls>.json and long_leg.json.
Run: python scripts/pa-bias-model/report.py"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "analysis/output/pa-bias-model"
MDE = {"fx": 0.08, "metal": 0.18, "index": 0.16}


def p_pos(c):
    return 1 - c["p"] / 2 if c["paired"] > 0 else c["p"] / 2


def verdict(c, cls, mirror_ok):
    if c.get("gate") and mirror_ok:
        return "VALIDATED"
    pp = p_pos(c)
    if c["ci"][1] < MDE[cls] and pp < 0.6:
        return "NULL"
    return "UNDERPOWERED"


def main():
    R = json.loads((OUT / "results.json").read_text())
    L = json.loads((OUT / "long_leg.json").read_text())
    mir = {c: json.loads((OUT / f"mirror_{c}.json").read_text()) for c in ("fx", "metal", "index") if (OUT / f"mirror_{c}.json").exists()}
    f = lambda x, p=3: f"{x:+.{p}f}"
    lines = ["# pa-bias-model: results", "",
             "Pre-registered: `forge/PA_BIAS_MODEL_PREREG.md` (+ A1, pre-results). Seed 20261208. Test years 2019-2026, walk-forward refit each 1 January. "
             "Paired = (model side - drift side) x 5-session forward return in sigma, per call; CI = date-block bootstrap (block 20, 2,000). "
             "MDE (from the prereg): FX 0.08, gold 0.18, indices 0.16 sigma.", "",
             "## H1: per call, against the drift side", "",
             "| cell | n | paired | 95% CI | Holm p | P(edge > 0) | 2019-22 | 2023-26 | years + | side z | drift z | barrier hit | long share | mirror (perm 95% range; real pctile) | verdict |",
             "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    verdicts = {}
    for k, c in R["cells"].items():
        arm, cls = k.split(":")
        m = mir.get(cls) if arm == "B" else None
        mtxt = f"[{f(m['perm_p2.5'])}, {f(m['perm_p97.5'])}]; {m['real_pctile']:.0%}" if m else ("random sides (no fit)" if arm == "A" else "pending")
        mirror_ok = (m is not None and m["perm_p2.5"] < 0 < m["perm_p97.5"]) if arm == "B" else True
        v = verdict(c, cls, mirror_ok); verdicts[k] = v
        lines.append(f"| {k} | {c['n']:,} | {f(c['paired'])} | [{f(c['ci'][0])}, {f(c['ci'][1])}] | {c['p_holm']:.3f} | {p_pos(c):.2f} | {f(c['half_2019_22'])} | {f(c['half_2023_26'])} | "
                     f"{c['years_pos']}/{c['years']} | {f(c['z_side'])} | {f(c['z_drift'])} | {c['hit_honest_tb5']:.1%} | {c['long_share']:.0%} | {mtxt} | **{v}** |")
    lines += ["", "B:metal has 6 test years, not 8: gold alone has under 1,000 training rows before 2021, the code's minimum training size, so 2019-2020 were not fitted.", "",
              "## H2: as a book (vol-scaled, equal risk, 1 bp per unit turnover, daily London midnight to midnight)", "",
              "| book | Sharpe | drift book | difference 95% CI | Holm p | P(Sharpe > 0) | P(beats drift) | verdict |", "|---|---|---|---|---|---|---|---|"]
    for k, b in R["books"].items():
        v = "VALIDATED" if b.get("gate") else ("UNDERPOWERED" if b["P_beats_drift"] >= 0.6 or b["diff_ci"][1] > 0.5 else "NULL") if k.startswith("B:") else "descriptive"
        verdicts["book:" + k] = v
        lines.append(f"| {k} | {b['sharpe_model']:+.2f} | {b['sharpe_drift']:+.2f} | [{b['diff_ci'][0]:+.2f}, {b['diff_ci'][1]:+.2f}] | {b.get('p_holm', float('nan')):.3f} | {b['P_sharpe_model_gt0']:.2f} | {b['P_beats_drift']:.2f} | {v} |")
    lines += ["", "Book MDE is about 1.0 Sharpe (prereg §5): a difference of the size seen here can't pass on 8 years.", "",
              "## H3: each family alone against drift (BH q = 0.10)", "", "| family:class | paired | 95% CI | q | 2019-22 | 2023-26 | candidate |", "|---|---|---|---|---|---|---|"]
    for k, c in R["components"].items():
        lines.append(f"| {k} | {f(c['paired'])} | [{f(c['ci'][0])}, {f(c['ci'][1])}] | {c['q_bh']:.3f} | {f(c['half_2019_22'])} | {f(c['half_2023_26'])} | {'yes' if c['candidate'] else 'no'} |")
    lines += ["", "## Long-history leg (FRED FX + Treasuries, families T and R, scorecard, no fitting): book Sharpe (t)", "",
              "| period | A (T+R) | T trend | R reversal | always long |", "|---|---|---|---|---|"]
    for p in L["A"]:
        lines.append(f"| {p} | " + " | ".join(f"{L[k][p]['sharpe']:+.2f} ({L[k][p]['t']:+.1f})" for k in ("A", "T", "R", "long")) + " |")
    lines += ["", "## Descriptive: other horizons (paired vs that horizon's drift side)", "", "| cell | paired | 95% CI |", "|---|---|---|"]
    for k, c in R["descriptive"].items():
        lines.append(f"| {k} | {f(c['paired'])} | [{f(c['ci'][0])}, {f(c['ci'][1])}] |")
    (OUT / "verdicts.json").write_text(json.dumps(verdicts, indent=1))
    (OUT / "RESULTS_TABLES.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:20])); print(verdicts)


if __name__ == "__main__":
    main()
