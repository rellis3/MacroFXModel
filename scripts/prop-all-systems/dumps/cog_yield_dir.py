"""Dump the OOS kept trades of cog_yield_dir (its score.py main(), up to walk_forward, no placebo) for prop-all-systems pass 2.
Asserts the stored headline (n 1521, mean R -0.0333). Run from the repo root."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
sys.path.insert(0, 'scripts/cog_yield_dir')
import score as S

T = pd.read_csv(S.D / 'trades.csv'); T['year'] = T.date.str[:4].astype(int)
feat, pos = {}, {}
for ins in ('EURUSD', 'GOLD', 'NQ'):
    ser = S.series_for(ins); feat[ins] = {k: S.features(s) for k, s in ser.items()}
    g = T[T.ins == ins]; pos[ins] = (g.index.to_numpy(), S.build_index(ser, g.date.to_numpy()))
out = {}
for ins in feat:
    idx, p = pos[ins]; M, names = S.signal_matrix(feat[ins], p, {})
    full = np.zeros((len(T), M.shape[1])); full[idx] = M; out[ins] = full
kept, base, picks = S.walk_forward(T, out, names)
ref = json.load(open(S.D / 'results.json'))['oos']
assert len(kept) == ref['n'] and abs(kept.R.mean() - ref['est']) < 5e-4, (len(kept), kept.R.mean(), ref)
kept.to_csv('analysis/output/prop-all-systems/inputs/cog_yield_dir_oos.csv', index=False)
print('ok', len(kept), round(kept.R.mean(), 4), kept.columns.tolist())
