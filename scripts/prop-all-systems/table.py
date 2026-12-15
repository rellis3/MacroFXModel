"""prop-all-systems: the ranked tables from results.json (printed as markdown, pasted into RESULTS.md)."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
r = json.load(open(ROOT / 'analysis/output/prop-all-systems' / (sys.argv[1] if len(sys.argv) > 1 else 'results.json')))
pc = lambda x: '—' if x is None else f'{100 * x:.0f}%'
ev = lambda x: f'{100 * x:+.2f}%'

for f, name in (('ftmo', 'FTMO 2-step (fee 0.54%)'), ('goat', 'Goat 2-Step GOAT (fee 0.458%)')):
    rows = sorted(r['systems'].items(), key=lambda kv: -kv[1]['verdicts'][f]['ev'])
    print(f'\n### {name}\n')
    print('| System | Trades | Mean per trade | Edge CI (daily, 1R units) | Holm p | Best risk | Funded (twin) | P(any payout) | Days to funded | EV per challenge (twin) | Gap | Call |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|')
    for sid, e in rows:
        v = e['verdicts'][f]
        c = e['firms'][f][str(v['best_size'])]['system']
        print(f"| {sid} | {e['trades']:,} | {e['mean_trade']:+.3f} | [{e['ci_daily'][0]:+.3f}, {e['ci_daily'][1]:+.3f}] | {e['p_holm']:.2f} | "
              f"{v['best_size']}% | {pc(v['funded'])} ({pc(v['funded_twin'])}) | {pc(c['p_any_withdrawal'])} | "
              f"{'—' if c['median_days_to_funded'] is None else int(c['median_days_to_funded'])} | {ev(v['ev'])} ({ev(v['ev_twin'])}) | "
              f"{ev(v['ev_gap'])} | {v['call']} |")
if 'mirror' in r:
    print('\nMirror:', json.dumps(r['mirror']))
