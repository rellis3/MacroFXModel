"""Build y2.json {CCY: [{date, value}]} (2y yields, issuer daily files, history) from fetch.sh's raw files.
python -I scripts/swing-monitor-test3/build_y2.py <dataDir>
USD FRED DGS2; EUR ECB YC SR_2Y; GBP BoE GLC nominal spot 2y (archive 2005-15, 2016-24 + latest zip); JPY MoF jgbcme_all + current;
CAD BoC Valet; AUD RBA F2 hist xls (to 2013) + current csv. Same issuers as js/yield2y.js SOURCES."""
import io, json, os, sys, zipfile, csv
import pandas as pd, xlrd
D = sys.argv[1]; R = os.path.join(D, 'raw'); out = {}
def put(c, s):
    s = s.dropna(); s = s[~s.index.duplicated(keep='last')].sort_index()
    out[c] = [{'date': k, 'value': float(v)} for k, v in s.items() if k >= '2003-01-01']
    print(c, len(out[c]), out[c][0]['date'], out[c][-1]['date'])
f = pd.read_csv(os.path.join(D, 'drv', 'DGS2.csv')); put('USD', pd.Series(pd.to_numeric(f.iloc[:, 1], errors='coerce').values, index=f.iloc[:, 0]))
f = pd.read_csv(os.path.join(R, 'ecb.csv')); put('EUR', pd.Series(f.OBS_VALUE.values, index=f.TIME_PERIOD))
def glc(buf):
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(buf), read_only=True, data_only=True)
    name = [n for n in wb.sheetnames if 'spot curve' in n.lower() and 'short' not in n.lower()][0]
    rows = list(wb[name].iter_rows(values_only=True)); hdr = None; res = {}
    for r in rows:
        if hdr is None and r and any(isinstance(x, (int, float)) and x == 2 for x in r[1:]) and r[0] in (None, 'years:', 'Years:') or (hdr is None and r and str(r[0]).strip().lower().startswith('years')):
            hdr = list(r); col = [i for i, x in enumerate(hdr) if isinstance(x, (int, float)) and abs(x - 2) < 1e-9][0]; continue
        if hdr is not None and r and hasattr(r[0], 'strftime') and isinstance(r[col], (int, float)):
            res[r[0].strftime('%Y-%m-%d')] = r[col]
    return res
g = {}
z = zipfile.ZipFile(os.path.join(R, 'boe_arch.zip'))
for n in z.namelist():
    if '2005' in n or '2016' in n or '2025' in n: g.update(glc(z.read(n)))
z = zipfile.ZipFile(os.path.join(R, 'boe_latest.zip'))
for n in z.namelist():
    if 'nominal' in n.lower() and 'daily' in n.lower(): g.update(glc(z.read(n)))
put('GBP', pd.Series(g))
def mof(path):
    res = {}
    for r in csv.reader(open(path, encoding='latin1')):
        if r and r[0][:2] in ('19', '20') and '/' in r[0]:
            y, m, d = r[0].split('/')
            try: res[f'{int(y):04d}-{int(m):02d}-{int(d):02d}'] = float(r[2])
            except ValueError: pass
    return res
j = mof(os.path.join(R, 'jgb_all.csv')); j.update(mof(os.path.join(R, 'jgb_cur.csv'))); put('JPY', pd.Series(j))
b = json.load(open(os.path.join(R, 'boc.json')))
put('CAD', pd.Series({o['d']: float(o['BD.CDN.2YR.DQ.YLD']['v']) for o in b['observations'] if o.get('BD.CDN.2YR.DQ.YLD', {}).get('v') not in (None, '')}))
a = {}; sh = xlrd.open_workbook(os.path.join(R, 'rba_f2hist.xls')).sheet_by_index(0)
col = sh.row_values(10).index('FCMYGBAG2D')
for r in range(11, sh.nrows):
    v = sh.row_values(r)
    if isinstance(v[0], float) and isinstance(v[col], float):
        a[xlrd.xldate.xldate_as_datetime(v[0], 0).strftime('%Y-%m-%d')] = v[col]
lines = open(os.path.join(R, 'rba_f2.csv'), encoding='latin1').read().splitlines()
hi = [i for i, l in enumerate(lines) if l.startswith('Series ID')][0]; col = lines[hi].split(',').index('FCMYGBAG2D')
for l in lines[hi + 1:]:
    p = l.split(',')
    if len(p) > col and p[col].strip():
        try: a[pd.to_datetime(p[0], format='%d-%b-%Y').strftime('%Y-%m-%d')] = float(p[col])
        except ValueError: pass
put('AUD', pd.Series(a))
json.dump(out, open(os.path.join(D, 'y2.json'), 'w'))
