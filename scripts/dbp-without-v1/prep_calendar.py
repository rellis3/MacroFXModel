"""dbp-without-v1: one tier-1 (high-impact) release history for the DBP event layer, 2009 -> latest, UTC ms.
  2009-01-01 .. 2025-04-07  ForexFactory repaired history (forge/ff_calendar.load_repaired), impact == 'high', real times only
  2025-04-08 .. 2026-07-02  calendar_events.csv, impact == 'Major' (this file holds US / Euro Area / UK only)
  2026-07-03 ..             calendar_events_nasdaq.csv, impact == 'Major'
Writes <DBP_DATA>/calendar.json: [{ccy, country: null, event, impact: 'high', ms, src}]. Same events for every arm.
    DBP_DATA=<dir> python -X utf8 scripts/dbp-without-v1/prep_calendar.py   (run from the main checkout's data via BEB_DATA_ROOT)
"""
import json, os, sys
from pathlib import Path
import pandas as pd
MAIN = Path(os.environ['BEB_DATA_ROOT'])
sys.path.insert(0, str(MAIN))
import forge.ff_calendar as ff  # noqa: E402
CC = {'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'}
out = []
d = ff.load_repaired(str(MAIN / 'data' / 'calendar' / 'ff_calendar_2007_2025.csv'))
d = d[(d.impact == 'high') & (~d.placeholder) & d.Currency.isin(CC) & (d.date >= '2009-01-01')]
for r in d.itertuples():
    out.append({'ccy': r.Currency, 'event': r.Event, 'ms': int(pd.Timestamp(r.t_utc).value // 10**6), 'src': 'ff'})
o = pd.read_csv(MAIN / 'calendar_events.csv', encoding='latin-1', low_memory=False).drop_duplicates()
o = o[(o.impact == 'Major') & o.ccy.isin(CC) & (o.date > '2025-04-07') & (o.date <= '2026-07-02')]
n = pd.read_csv(MAIN / 'calendar_events_nasdaq.csv', dtype=str)
n = n[(n.impact == 'Major') & n.ccy.isin(CC) & (n.date > '2026-07-02')]
for src, f in (('legacy', o), ('nasdaq', n)):
    for r in f.itertuples():
        t = pd.Timestamp(r.datetime_raw)
        out.append({'ccy': r.ccy, 'event': r.event, 'ms': int(t.tz_localize('UTC').value // 10**6), 'src': src})
out.sort(key=lambda x: x['ms'])
for x in out:
    x['impact'] = 'high'; x['country'] = None
Path(os.environ['DBP_DATA'], 'calendar.json').write_text(json.dumps(out))
s = pd.DataFrame(out); s['y'] = pd.to_datetime(s.ms, unit='ms').dt.year
print(len(out)); print(s.groupby(['y']).size().to_string())
