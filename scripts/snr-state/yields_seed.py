"""Six years of daily 2-year yields for the chart shading, from the study's own official sources, joined to the site's live store where the study file ends.
python scripts/snr-state/yields_seed.py <live /api/yield2y json> <SNB rendoeid points json> -> js/core/yield2yLong.json. Prints how far the two agree where both hold a day."""
import json, sys, pandas as pd; from pathlib import Path
R = Path(__file__).resolve().parents[2]; Y = pd.read_csv(R/'analysis/output/g10-2y-gap-momentum/yields/yields_daily.csv', index_col=0, parse_dates=True); L = json.load(open(sys.argv[1]))['byCcy']; o = {}
S = lambda p: pd.Series({pd.Timestamp(x['date']): x['value'] for x in p})
for c in ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF']:
    a = Y[c].dropna(); b = S(L[c]['proxy']['points'] if c == 'EUR' else L[c]['points'])           # EUR: the German 2-year (Bundesbank), as in the study
    if c == 'CHF': old, n = a, S(json.load(open(sys.argv[2]))); d = n.index[0]; a = pd.concat([old[old.index < d] + (n[d] - old[d]), n])      # the study's Swiss series stopped 2025-07-31: moved to meet the newer one on its first day, so the join adds no change
    j = pd.concat([a.rename('a'), b.rename('b')], axis=1).dropna(); s = pd.concat([a, b[b.index > a.index[-1]]]); s = s[s.index >= '2020-06-01']; o[c] = [[str(d.date()), round(float(v), 4)] for d, v in s.items()]
    print(c, len(s), o[c][0], o[c][-1], 'both', len(j), 'max difference', round((j.a - j.b).abs().max(), 4), 'largest gap in days', s.index.to_series().diff().dt.days.max())
    if c == 'CHF': k = pd.concat([old.rename('a'), n.rename('b')], axis=1).dropna(); k = k[k.index >= '2020-06-01']; print('  Swiss, old source against new: days', len(k), 'change correlation', round(k.a.diff().corr(k.b.diff()), 3))
json.dump(o, open(R/'js/core/yield2yLong.json', 'w'), separators=(',', ':'))
