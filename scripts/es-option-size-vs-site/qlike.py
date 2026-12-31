"""es-option-size-vs-site, amendment A1 (POST-HOC, description only): the Desk Terminal's size of day became the QLIKE line on 2026-12-30, so the option price is
also compared with that line. Levels: the site's own route, each session from closes before it. Adds the column qlike to forecasts.csv and writes qlike.json."""
import json, urllib.request
from pathlib import Path
import numpy as np, pandas as pd
OUT = Path(__file__).resolve().parents[2] / 'analysis/output/es-option-size-vs-site'; B, START, SEED = 5000, 30, 20261230
F = pd.read_csv(OUT / 'forecasts.csv'); days = sorted(F.day.unique()); lv = {}
for a, b in (('2026-06-29', '2026-08-31'), ('2026-09-01', '2026-10-31'), ('2026-11-01', '2026-12-30')):
    q = json.load(urllib.request.urlopen(urllib.request.Request(f'https://macrofxmodel-production.up.railway.app/api/vol-forecast/ladder-v2/levels?calc=qlike&track=cfd&pair=spx500&from={a}&to={b}', headers={'User-Agent': 'research'}), timeout=300)); assert q['ok'], q; lv.update(q['days'])
late = [d for d in days if d not in lv or lv[d]['asof'] >= d]; old = [d for d in days if d in lv and (pd.Timestamp(d) - pd.Timestamp(lv[d]['asof'])).days > 5]; print('missing or not point in time', late, 'stale', old, '30 Dec', lv.get('2026-12-30', {}).get('hl_p50'))
F['qlike'] = F.day.map(lambda d: lv[d]['hl_p50'] / 100); F.to_csv(OUT / 'forecasts.csv', index=False)
R = pd.read_csv(OUT.parent / 'es-option-move-size/rows.csv').merge(F, on=['day', 'slot'], validate='1:1').sort_values(['day', 'slot']); n = len(days); Y = R.y.values; FED = {'2026-09-16', '2026-10-28', '2026-12-09'}
for c in ('cloud_ny', 'chosen', 'qlike'): R[c] = np.log(R[c])
def err(cols):
    X = np.c_[np.tile(np.eye(5), (n, 1)), R[cols].values]; return np.array([np.abs(Y[5 * d:5 * d + 5] - X[5 * d:5 * d + 5] @ np.linalg.lstsq(X[:5 * d], Y[:5 * d], rcond=None)[0]).mean() for d in range(START, n)])
E = {'option': err(['implied']), 'cloud': err(['cloud_ny']), 'chosen': err(['chosen', 'range_so_far']), 'qlike': err(['qlike', 'range_so_far']), 'qlike + option': err(['qlike', 'range_so_far', 'implied'])}; T = n - START; test = np.array(days[START:])
def cut(a, b, keep=None):
    keep = np.ones(T, bool) if keep is None else keep; a, b = E[a][keep], E[b][keep]; J = np.random.default_rng(SEED).integers(0, len(a), (B, len(a))); t = 1 - a[J].mean(1) / b[J].mean(1); return dict(days=len(a), est=round(float(1 - a.mean() / b.mean()), 4), ci95=[round(float(v), 4) for v in np.quantile(t, [.025, .975])], days_better_pct=round(float((a < b).mean() * 100), 1))
nofed = ~np.isin(test, list(FED)); out = dict(status='POST-HOC, description only', mean_error={k: round(float(v.mean()), 4) for k, v in E.items()}, option_vs_qlike=cut('option', 'qlike'), option_vs_qlike_no_fed=cut('option', 'qlike', nofed), qlike_plus_option_vs_qlike=cut('qlike + option', 'qlike'), option_vs_cloud_no_fed=cut('option', 'cloud', nofed), option_vs_chosen_no_fed=cut('option', 'chosen', nofed), cloud_vs_qlike=cut('cloud', 'qlike'), chosen_vs_qlike=cut('chosen', 'qlike'))
(OUT / 'qlike.json').write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))
