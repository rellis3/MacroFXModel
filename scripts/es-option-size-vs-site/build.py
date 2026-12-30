"""es-option-size-vs-site, step 1: what the site's own S&P range forecasts said at each checkpoint. Reads no outcome after a checkpoint.
cloud_ny   the Multiverse cloud's median rest-of-day range, its own code, re-aimed at the 16:00 New York close
cloud      the same, exactly as the site serves it (to 22:00 London)
chosen     the site's chosen daily line (persistence + implied vol), rebuilt with its own js for each morning
export     the site's older daily line, as archived that morning
Output: analysis/output/es-option-size-vs-site/forecasts.csv"""
import io, json, subprocess, sys, time, urllib.request
from pathlib import Path
import numpy as np, pandas as pd, psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/es-option-size-vs-site'; sys.path.insert(0, str(ROOT / 'scripts/multiverse-engine'))
import common as C
SITE = 'https://macrofxmodel-production.up.railway.app'; TMP = Path(sys.argv[1]); TMP.mkdir(exist_ok=True)      # downloads are kept here
def get(u):
    f = TMP / (''.join(c if c.isalnum() else '_' for c in u)[-150:] + '.txt')
    if not f.exists():
        for k in range(4):
            try: f.write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'research'}), timeout=120).read()); time.sleep(.2); break
            except Exception as e:
                if k == 3: raise
                time.sleep(5)
    return f.read_text()
days = sorted(pd.read_csv(ROOT / 'analysis/output/es-option-move-size/rows.csv').day.unique())      # day names only
m = pd.read_parquet(ROOT / 'VolRangeForecaster/data/m1/spx500_m1.parquet', columns=['open', 'high', 'low', 'close']); new = []
for d in pd.date_range('2026-12-12', '2026-12-29').strftime('%Y-%m-%d'):
    for v in json.loads(get(f'{SITE}/api/ohlc-range?symbol=SPX500_USD&from={d}&to={d}&granularity=M1')).get('values') or []: new.append((v['t'], *[float(v[k]) for k in ('open', 'high', 'low', 'close')]))
x = pd.DataFrame(new, columns=['t', 'open', 'high', 'low', 'close']); x.index = pd.to_datetime(x.t, unit='s', utc=True); m = pd.concat([m, x[x.index > m.index[-1]].drop(columns='t')]); m = m[~m.index.duplicated()].sort_index()
# ---- the cloud
lib = C.quantised(C.build_library('SPX500', C.sessions_from_bars(m.reset_index(names='time')), C.load_calendar(), 'vs-site')); L = list(lib['dates']); rows = []
def rest(idx, k, end):
    base = lib['Cs'][idx, k - 1]; u = np.maximum(lib['Hs'][idx, k:end].max(1) - base, 0); dn = np.minimum(lib['Ls'][idx, k:end].min(1) - base, 0); return u - dn
for d in days:
    if d not in L: print('no cloud session', d); continue
    i = L.index(d); idx = np.arange(i); s = lib['sigma'][i]
    for e in (630, 690, 750, 810, 870):
        lon = lambda mins: (lambda t: (t.hour * 60 + t.minute) // 15)((pd.Timestamp(d, tz='America/New_York') + pd.Timedelta(minutes=mins)).tz_convert('Europe/London')); k, end = lon(e), min(lon(960), C.SLOTS)
        a, v = C.so_far(lib['Cs'][i], lib['Hs'][i], lib['Ls'][i], k); w = C.weights(lib, idx, dict(volmom=lib['volmom'][i], tag=lib['tag'][i], wd=lib['wd'][i], date=d, range=a, rv=v), k)
        rows.append(dict(day=d, slot=e, k=k, end=end, cloud_ny=C.wquantile(rest(idx, k, end), w, .5) * s, cloud=C.wquantile(rest(idx, k, C.SLOTS), w, .5) * s, clock_ny=float(np.median(rest(idx, k, end))) * s))
# ---- the daily lines
ny = m.index.tz_convert('America/New_York'); sess = (ny.tz_localize(None) + pd.Timedelta(hours=7)).normalize(); z = m.groupby(sess).agg(open=('open', 'first'), high=('high', 'max'), low=('low', 'min'), close=('close', 'last'), n=('close', 'size')); z = z[(z.n > 300) & (z.index.weekday < 5)]
bars = [dict(date=i.strftime('%Y-%m-%d'), open=r.open, high=r.high, low=r.low, close=r.close) for i, r in z.iterrows()][-1200:]
vix = pd.read_csv(io.StringIO(get('https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv'))); vix = dict(zip(pd.to_datetime(vix.DATE).dt.strftime('%Y-%m-%d'), vix.CLOSE))
fc = {}
for d in days + ['2026-12-30']:
    try: q = json.loads(get(f'{SITE}/api/vol-forecast/archive/{d}'))
    except Exception as e: print('no archived forecast', d, e); continue
    if q.get('ok') is False or q.get('session_date', d) != d: continue
    ins = q['instruments']; n = next((n for n in ('SPX500', 'SPX') if n in ins), None)
    if n and (ins[n].get('ladder') or {}).get('sigma_used_pct'): p = max(k for k in vix if k < d); fc[d] = dict(name=n, sigma=ins[n]['ladder']['sigma_used_pct'], tag=ins[n]['ladder'].get('event_tag'), mult=ins[n]['ladder'].get('event_mult') or 1, export=(ins[n].get('ladder_flat') or {}).get('hl_p50') or ins[n]['ladder']['hl']['p50'], iv=vix[p], ivDate=p, at=q.get('computed_at'))
# every morning is rebuilt from bars and VIX closes before it; the event multiplier is the archived one, or the usual one for that calendar tag where nothing was archived
tag = {d: int(lib['tag'][L.index(d)]) for d in days if d in L}; usual = pd.Series({d: f['mult'] for d, f in fc.items() if d in tag}).groupby(tag).median().to_dict(); print('usual event multiplier by tag', usual)
q = {d: dict(mult=fc[d]['mult'] if d in fc else usual.get(tag.get(d), 1), iv=vix[max(k for k in vix if k < d)], arch=(fc.get(d) or {}).get('sigma')) for d in days + ['2026-12-30']}
(TMP / 'in.json').write_text(json.dumps(dict(bars=bars, q=q)))
js = """import fs from 'fs';import {buildPersistLadder,persistFeatures} from 'file:///%s/js/forecastLadderPersist.js';import {paramsFor} from 'file:///%s/js/forecastLadder.js';const q=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),o={};
for(const [d,f] of Object.entries(q.q)){const b=q.bars.filter(b=>b.date<d),x={instrument:'SPX500',assetClass:'index',sessionDate:d},s=persistFeatures(b,x).sigma_daily_pct*f.mult;const l=buildPersistLadder(b,{...x,sigmaUsedPct:s,eventMult:f.mult,ivAnnualPct:f.iv});o[d]={p50:l.hl.p50,form:l.form,adj:l.persist_adjust,sigma:s,arch:f.arch}}
console.log(JSON.stringify(o))""" % ((ROOT.as_posix().replace(' ', '%20'),) * 2)
(TMP / 'line.mjs').write_text(js); ch = json.loads(subprocess.check_output(['node', str(TMP / 'line.mjs'), str(TMP / 'in.json')], text=True))
g = pd.DataFrame(ch).T; g = g[g.arch.notna()]; r = (g.sigma.astype(float) / g.arch.astype(float) - 1).abs(); print('rebuilt against archived sigma:', len(r), 'days, median gap', round(r.median(), 4), 'within 2%', int((r < .02).sum())); print(r[r >= .02].round(3).to_dict())
W = pd.Series({d: f['export'] / f['sigma'] for d, f in fc.items()}); print('older line, width', W.round(2).value_counts().to_dict()); W = float(W.iloc[-1])
live = json.loads(get(f'{SITE}/api/vol-forecast/persist-ladder/json'))['instruments']; n = fc['2026-12-30']['name']; print('CHECK 30 Dec, rebuilt', ch['2026-12-30'], fc['2026-12-30']); print('CHECK 30 Dec, the site ', {k: live[n].get(k) for k in ('persist_adjust', 'form', 'iv_annual', 'hl', 'features')})
R = pd.DataFrame(rows); R['chosen'] = R.day.map(lambda d: (ch.get(d) or {}).get('p50')) / 100; R['export'] = R.day.map(lambda d: ch[d]['sigma'] * W) / 100
R['late'] = R.day.map(lambda d: (fc.get(d) or {}).get('at'))
R.to_csv(OUT / 'forecasts.csv', index=False); print(R.describe().T.to_string()); print(R.isna().sum().to_dict(), R.day.nunique()); print('forms', pd.Series([(v or {}).get('form') for v in ch.values()]).value_counts().to_dict()); print('forecast made after the New York open:', sorted({d for d, a in zip(R.day, R.late) if isinstance(a, str) and a > d + 'T13:30'}))
