"""Dump g10-carry-book A0 (Case 1) monthly net returns with exit dates, for prop-all-systems pass 2 (amendment A3).
Its run.py build/book unchanged; the first 260 holds are the banked window; asserts the banked Sharpe within 0.02.
usage (repo root): python -I scripts/prop-all-systems/dumps/g10_carry.py"""
import sys, json
from pathlib import Path
R = Path(__file__).resolve().parents[3]
sys.argv = ['run.py', str(R), str(R / 'analysis/output/prop-all-systems/inputs/g10_extra')]
sys.path.insert(0, str(R / 'scripts/g10-carry-book'))
import importlib.util
spec = importlib.util.spec_from_file_location('g10run', R / 'scripts/g10-carry-book/run.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
import pandas as pd
px, rates, off = m.load(); D = m.build(px, rates)
net = m.book(D, False)[0]
ref = json.load(open(R / 'analysis/output/g10-carry-book/results.json'))
K = ref['months']
s = m.sharpe(net[:K])
print('months', len(net), 'sharpe first', K, round(s, 4), 'banked', round(ref['arms']['A0']['sharpe'], 4), 'exit0', D['exits'][0].date(), 'exitK', D['exits'][K - 1].date())
assert abs(s - ref['arms']['A0']['sharpe']) < 0.02
pd.DataFrame({'entry': [str(e.date()) for e in D['entries'][:K]], 'exit': [str(x.date()) for x in D['exits'][:K]], 'net': net[:K]}
             ).to_csv(R / 'analysis/output/prop-all-systems/inputs/g10_carry_A0.csv', index=False)
