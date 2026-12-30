"""es-strike-concentration, step 1: same-day-expiry contracts per strike per minute (bought, sold), 28 Jun to 24 Dec 2026. Reads trades only, no price outcome.
Output: %LOCALAPPDATA%/MacroFXModel/es_options/strike_minutes.parquet"""
import json, os, subprocess
from pathlib import Path
import pandas as pd, databento as db, psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; STORE = Path(os.environ['LOCALAPPDATA']) / 'MacroFXModel' / 'es_options'
out = []
for f in sorted((STORE / 'raw').glob('*.trades.dbn.zst')):
    d = db.DBNStore.from_file(f).to_df()[['ts_event', 'side', 'price', 'size', 'symbol']]
    x = d.symbol.astype(str).str.extract(r'^(\S+) ([CP])(\d+)$'); d = d.assign(code=x[0], cp=x[1], K=pd.to_numeric(x[2])); d = d[d.cp.notna() & d.side.isin(['A', 'B'])]
    codes = sorted(d.code.unique()); ref = '2026-12-10' if '_2026-11-27_' in f.name else '2026-07-15'
    js = "import('file:///%s').then(m=>{const o={};for(const c of JSON.parse(process.argv[1]))o[c]=m.cmeCodeExpiry(c,'%s');console.log(JSON.stringify(o))})" % ((ROOT / 'js/optionExpiry.js').as_posix().replace(' ', '%20'), ref)
    exp = json.loads(subprocess.check_output(['node', '-e', js, json.dumps(codes)], text=True)); d['exp'] = d.code.map(exp)
    ny = pd.to_datetime(d.ts_event, utc=True).dt.tz_convert('America/New_York'); d['day'] = ny.dt.strftime('%Y-%m-%d'); d['m'] = ny.dt.hour * 60 + ny.dt.minute
    d = d[(d.exp == d.day) & (d.m >= 570) & (d.m < 960)]
    d['buy'] = d['size'].where(d.side == 'B', 0); d['sell'] = d['size'].where(d.side == 'A', 0)
    out.append(d.groupby(['day', 'm', 'K', 'cp'], as_index=False)[['buy', 'sell']].sum()); print(f.name, len(d), flush=True)
r = pd.concat(out).groupby(['day', 'm', 'K', 'cp'], as_index=False)[['buy', 'sell']].sum(); r.to_parquet(STORE / 'strike_minutes.parquet'); print(len(r), r.day.nunique(), int(r.buy.sum() + r.sell.sum()))
