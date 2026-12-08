"""day-bias-replay step 9: the desk terminal's news read as a 07:00 input (owner 2026-12-07: "test news input from the chain analysis").

python scripts/day-bias-replay/news_replay.py <dataDir> <newsDays.json>
newsDays.json = GET /api/desk-news/days?from=..&to=.. (the stored tier-1/2 headlines; the model's per-currency impact -2..+2).
EXPLORATORY, rules fixed before the first run. History is short (the day records start mid-November 2026), so this is a look, not a verdict.
Tone per currency for London date D = the sum of impacts on headlines from 21:00 London on D-1 to 06:59 on D (known at 07:00);
TONE24 the same from 07:00 on D-1. Pair score = tone(base) - tone(quote); call = sign; no call at 0.
Outcome: 07:00 -> 16:30 and -> 21:00 from session.parquet (M1 mid), in sigma; the hit rate is reported with its binomial 95% interval.
"""
import json, sys
import numpy as np, pandas as pd

DIR, NF = sys.argv[1], sys.argv[2]
s = pd.read_parquet(f'{DIR}/session.parquet'); s['date'] = s.date.astype('datetime64[ns]')
s = s[s.asset.str.len() == 6].copy()
s['yL'] = np.log(s.p1630 / s.p07); s['yD'] = np.log(s.p21 / s.p07)
rows = []
for d in json.load(open(NF, encoding='utf-8'))['days']:
    for h in d['items']:
        if not h.get('impact') or h.get('ms') is None: continue
        t = pd.Timestamp(h['ms'], unit='ms', tz='UTC').tz_convert('Europe/London')
        for c, v in h['impact'].items(): rows.append({'t': t, 'ccy': c, 'v': v})
n = pd.DataFrame(rows).drop_duplicates()
print('impacts', len(n), n.t.min(), '->', n.t.max())
dates = sorted(s.date[s.date >= n.t.min().tz_localize(None).normalize()].unique())
out = []
for D in dates:
    D = pd.Timestamp(D).tz_localize('Europe/London')
    for name, start in (('ON', D - pd.Timedelta(hours=3)), ('T24', D - pd.Timedelta(hours=17))):
        w = n[(n.t >= start) & (n.t < D + pd.Timedelta(hours=7))]
        tone = w.groupby('ccy').v.sum()
        x = s[s.date == D.tz_localize(None)].copy()
        x['score'] = x.asset.str[:3].map(tone).fillna(0) - x.asset.str[3:].map(tone).fillna(0); x['win'] = name
        out.append(x)
o = pd.concat(out); o = o[o.score != 0]
res = {}
for (win), g in o.groupby('win'):
    for y in ('yL', 'yD'):
        h = (np.sign(g.score) * g[y] > 0); k, N = int(h.sum()), len(h); p = k / N if N else None
        ci = [round(p - 1.96 * np.sqrt(p * (1 - p) / N), 3), round(p + 1.96 * np.sqrt(p * (1 - p) / N), 3)] if N else None
        res[f'{win}/{y}'] = {'calls': N, 'days': int(g.date.nunique()), 'hit': round(p, 3) if p is not None else None, 'ci95': ci}
print(json.dumps(res, indent=1))
json.dump(res, open('analysis/output/day-bias-replay/news_results.json', 'w'), indent=1)
# control: is the news tone just yesterday's price move? the same pairs and days, side = sign of the 24h move to 07:00
s['p07p'] = s.groupby('asset').p07.shift(1); s['m24'] = np.sign(np.log(s.p07 / s.p07p))
t = o[o.win == 'T24'].merge(s[['asset', 'date', 'm24']], on=['asset', 'date'])
agree = float((np.sign(t.score) == t.m24).mean())
ctrl = {y: round(float((t.m24 * t[y] > 0).mean()), 3) for y in ('yL', 'yD')}
sub = t[np.sign(t.score) != t.m24]
res['control'] = {'newsAgreesWithPrice24h': round(agree, 3), 'price24hSameCalls': ctrl,
                  'newsWhenItDisagreesWithPrice': {y: [int(len(sub)), round(float((np.sign(sub.score) * sub[y] > 0).mean()), 3)] for y in ('yL', 'yD')}}
res['perDay'] = t.assign(h=np.sign(t.score) * t.yD > 0).groupby(t.date.dt.strftime('%Y-%m-%d')).h.mean().round(2).to_dict()
print(json.dumps({k: res[k] for k in ('control', 'perDay')}, indent=1))
json.dump(res, open('analysis/output/day-bias-replay/news_results.json', 'w'), indent=1)
