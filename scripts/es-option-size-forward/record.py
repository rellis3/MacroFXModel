"""es-option-size-forward: does the price of same-day S&P options keep beating the site's range forecasts on days nobody has seen?
Rules: forge/ES_OPTION_SIZE_FORWARD_PREREG.md. Runs each weekday evening (task "MacroFX option size record") on the free one-minute capture (scripts/ibkr-fop-capture/minute.py).

    python record.py            record every finished session not yet in the ledger
    python record.py --status   how many days are in, which were missed and why. Never prints a score
    python record.py --parity   rebuild 14 to 23 Dec 2026 with this code and compare with the study's own files
    python record.py --score    the one registered look; refuses until enough days are in
Ledger: %LOCALAPPDATA%/MacroFXModel/es_option_forward/ledger.csv. Exit 0 = nothing missing; 4 = a session since the last run could not be recorded (missed.json says why)."""
import json, os, sys, time, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import numpy as np, pandas as pd, psutil
from scipy.stats import norm
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT / 'scripts/multiverse-engine'))
import common as C
SITE = 'https://macrofxmodel-production.up.railway.app'; NY = ZoneInfo('America/New_York'); SLOTS = [630, 690, 750, 810, 870]
OUT = ROOT / 'analysis/output/es-option-size-forward'
LA = Path(os.environ['LOCALAPPDATA']); CAP = LA / 'MacroFX/fop_minute/ES'; HOME = LA / 'MacroFXModel/es_option_forward'; HOME.mkdir(parents=True, exist_ok=True); LEDGER = HOME / 'ledger.csv'; MISSED = HOME / 'missed.json'; TAGS = HOME / 'tags.json'
FIRST, LOOKS, SEED, B, BAR = '2026-12-31', (130, 250), 20261230, 5000, 0.10
FED = {'2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09'} | set(['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-09', '2027-07-28', '2027-09-15', '2027-10-27', '2027-11-17'])      # decision days: js/fomcCalendar.js
SHUT = {'2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-11-26', '2027-12-24'}      # New York closed, or closing early
read = lambda f, d: json.loads(f.read_text()) if f.exists() else d
def get(u):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'research'}), timeout=120).read().decode()
        except Exception:
            if k == 3: raise
            time.sleep(15)
# ---- price
def bars_for(d):                            # one UTC day of S&P minutes (OANDA through the site); finished days are kept
    f = HOME / f'm1/{d}.json'; f.parent.mkdir(exist_ok=True)
    if f.exists(): return json.loads(f.read_text())
    v = [[x['t'], *[float(x[k]) for k in ('open', 'high', 'low', 'close')]] for x in json.loads(get(f'{SITE}/api/ohlc-range?symbol=SPX500_USD&from={d}&to={d}&granularity=M1')).get('values') or []]
    if d < datetime.now(timezone.utc).strftime('%Y-%m-%d'): f.write_text(json.dumps(v))
    return v
def minutes(upto):
    m = pd.read_parquet(ROOT / 'VolRangeForecaster/data/m1/spx500_m1.parquet', columns=['open', 'high', 'low', 'close']); m = m[m.index < '2026-12-12']
    x = pd.DataFrame([b for d in pd.date_range('2026-12-12', upto).strftime('%Y-%m-%d') for b in bars_for(d)], columns=['t', 'open', 'high', 'low', 'close']); x.index = pd.to_datetime(x.t, unit='s', utc=True)
    m = pd.concat([m, x.drop(columns='t')]); return m[~m.index.duplicated()].sort_index()
def closes(m, d):                           # New York minute closes 09:25 to 15:59, as the study
    s = m.loc[pd.Timestamp(d, tz=NY) + pd.Timedelta(hours=9, minutes=25):pd.Timestamp(d, tz=NY) + pd.Timedelta(hours=15, minutes=59), 'close']; t = s.index.tz_convert(NY); return pd.Series(s.values, index=t.hour * 60 + t.minute).reindex(range(565, 960)).ffill(), len(s)
# ---- the option price, from the capture
def bs(F, K, t, v, c): q = v * np.sqrt(t); a = np.log(F / K) / q + q / 2; p = F * norm.cdf(a) - K * norm.cdf(a - q); return np.where(c, p, p - F + K)
def implied(d, P):
    f = CAP / f'{d}.jsonl'
    if not f.exists(): return None, 'no capture file'
    L = [json.loads(x) for x in f.read_text().splitlines() if x.strip()]; t = pd.to_datetime([x['t'] for x in L]).tz_convert(NY); at = np.array(t.hour * 60 + np.round(t.minute + t.second / 60)).astype(int); spot = np.array([x['spot'] for x in L])
    best = min(((float(np.std(g)), k, len(g)) for k in range(0, 21) for g in [np.array([s - P[a - k - 1] for a, s in zip(at, spot) if 565 <= a - k - 1 < 960])] if len(g) >= 60), default=None)      # how late the feed ran: the lag at which the future follows the index
    if not best: return None, f'only {len(L)} minutes captured'
    if best[0] > 1.5: return None, f'feed delay not clear (best fit {best[0]:.2f} points at {best[1]} minutes)'
    lag = best[1]; last, got = {}, {e: [] for e in SLOTS}; seen = {e: 0 for e in SLOTS}
    for x, a in zip(L, at):
        end = a - lag; e = next((e for e in SLOTS if e - 10 < end <= e), None)
        if e: seen[e] += 1
        for r in x['rows']:
            o, px, vol = r[0], r[3], r[4]; new = o in last and vol > last[o] and px > 0; last[o] = max(vol, last.get(o, 0)); K = int(o[-8:]) / 1000
            if new and e and abs(K / x['spot'] - 1) < .003: got[e].append((x['spot'], K, (960 - end) / 525600, px, o[-9] == 'C'))
    out = {}
    for e in SLOTS:
        if seen[e] < 7 or len(got[e]) < 10: return None, f'{e // 60}:{e % 60:02d} New York has {seen[e]} minutes and {len(got[e])} prices'
        F, K, T, p, c = map(np.array, zip(*got[e])); lo, hi = np.full(len(K), .02), np.full(len(K), 2.0)
        for _ in range(40): v = (lo + hi) / 2; u = bs(F, K, T, v, c) < p; lo, hi = np.where(u, v, lo), np.where(u, hi, v)
        out[e] = float(np.median((lo + hi) / 2) * np.sqrt((960 - e) / 525600))
    return dict(out=out, lag=lag, fit=best[0]), None
# ---- the site's forecasts: the cloud rebuilt exactly as scripts/es-option-size-vs-site/build.py, the QLIKE line from the site
def cloud(m, d, tags):
    lib = C.build_library('SPX500', C.sessions_from_bars(m.reset_index(names="time")), C.load_calendar(), 'forward')
    for i, x in enumerate(lib['dates']):
        if x in tags: lib['tag'][i] = tags[x]
    lib = C.quantised(lib); L = list(lib['dates']); out = {}
    def f(day, e):
        i = L.index(day); idx = np.arange(i); lon = lambda q: (lambda t: (t.hour * 60 + t.minute) // 15)((pd.Timestamp(day, tz='America/New_York') + pd.Timedelta(minutes=q)).tz_convert('Europe/London')); k, end = lon(e), min(lon(960), C.SLOTS)
        a, v = C.so_far(lib['Cs'][i], lib['Hs'][i], lib['Ls'][i], k); w = C.weights(lib, idx, dict(volmom=lib['volmom'][i], tag=lib['tag'][i], wd=lib['wd'][i], date=day, range=a, rv=v), k)
        base = lib['Cs'][idx, k - 1]; r = np.maximum(lib['Hs'][idx, k:end].max(1) - base, 0) - np.minimum(lib['Ls'][idx, k:end].min(1) - base, 0); return C.wquantile(r, w, .5) * lib['sigma'][i]
    return {x: {e: f(x, e) for e in SLOTS} for x in d if x in L}, {x: int(lib['tag'][L.index(x)]) for x in d if x in L}
def qlike(a, b):                            # the Desk Terminal's size of day: the site's own route, each session from closes before it
    q = json.loads(get(f'{SITE}/api/vol-forecast/ladder-v2/levels?calc=qlike&track=cfd&pair=spx500&from={a}&to={b}'))
    if not q.get('ok'): raise RuntimeError(f'QLIKE route: {q}')      # a fault, not a missed day: the next run tries again
    return {d: v['hl_p50'] / 100 for d, v in (q.get('days') or {}).items() if v['asof'] < d and (pd.Timestamp(d) - pd.Timestamp(v['asof'])).days <= 5}
def price_rows(P, e):
    a = P.loc[e:959]; h = P.loc[569:e - 1]; return np.log((a.max() - a.min()) / P[e]), np.log((h.max() - h.min()) / P[e - 1])
def finished():                             # sessions that are over, on days New York traded a full day
    n = datetime.now(NY); last = n.date() if n.hour * 60 + n.minute >= 976 else n.date() - timedelta(days=1); return [d for d in pd.bdate_range(FIRST, last).strftime('%Y-%m-%d') if d not in SHUT]
def record():
    tags = read(TAGS, {}); live = {}
    try: live = json.loads(get(f'{SITE}/api/multiverse/cloud?inst=SPX500'))
    except Exception as e: print('cloud route:', e)
    if live.get('ok') and live.get('tag') in C_TAGS: tags[live['date']] = C_TAGS[live['tag']]; TAGS.write_text(json.dumps(tags))
    led = pd.read_csv(LEDGER) if LEDGER.exists() else pd.DataFrame(columns=['day']); missed = read(MISSED, {}); todo = [d for d in finished() if d not in set(led.day) and d not in missed]
    if not todo: print('nothing new to record'); return 0
    m = minutes(max(todo)); good, bad = {}, {}
    for d in todo:
        P, n = closes(m, d)
        if n < 385: bad[d] = f'only {n} minutes of S&P price'; continue
        o, why = implied(d, P)
        if why: bad[d] = why
        else: good[d] = (P, o)
    if good:
        cl, used = cloud(m, list(good), tags); ql = qlike(min(good), max(good)); rows = []
        for d, (P, o) in good.items():
            if d not in cl or d not in ql: bad[d] = 'no cloud session' if d not in cl else 'no QLIKE line'; continue
            for e in SLOTS: y, r = price_rows(P, e); rows.append(dict(day=d, slot=e, y=y, range_so_far=r, implied=np.log(o['out'][e]), cloud_ny=cl[d][e], qlike=ql[d], tag=used[d], tag_live=d in tags, lag=o['lag'], fit=round(o['fit'], 2), recorded=datetime.now(timezone.utc).isoformat(timespec='seconds')))
        if rows: led = pd.concat([led, pd.DataFrame(rows)], ignore_index=True) if len(led) else pd.DataFrame(rows); tmp = LEDGER.with_suffix('.tmp'); led.to_csv(tmp, index=False); tmp.replace(LEDGER)
    missed.update(bad); MISSED.write_text(json.dumps(missed, indent=1)); print('recorded', [d for d in good if d not in bad], 'missed', bad); status(); return 4 if bad else 0
C_TAGS = {'none': 0, 'high': 1, 'us_t1': 2}
def status():
    n = pd.read_csv(LEDGER).day.nunique() if LEDGER.exists() else 0; print(f'{n} days in, looks at {LOOKS}; missed {len(read(MISSED, {}))}: {read(MISSED, {})}')
def parity():
    A = pd.read_csv(ROOT / 'analysis/output/es-option-move-size/rows.csv').merge(pd.read_csv(ROOT / 'analysis/output/es-option-size-vs-site/forecasts.csv'), on=['day', 'slot']); A = A[A.day >= '2026-12-14']; ds = sorted(A.day.unique()); m = minutes('2026-12-23'); cl, _ = cloud(m, ds, {}); ql = qlike(ds[0], ds[-1]); g = {k: 0. for k in ('y', 'range_so_far', 'cloud_ny', 'qlike')}
    for r in A.itertuples():
        y, q = price_rows(closes(m, r.day)[0], r.slot)
        for k, v, w in (('y', y, r.y), ('range_so_far', q, r.range_so_far), ('cloud_ny', cl[r.day][r.slot], r.cloud_ny), ('qlike', ql[r.day], r.qlike)): g[k] = max(g[k], abs(v / w - 1))
    print(len(ds), 'days, largest relative gap', {k: round(v, 5) for k, v in g.items()})
def score():
    led = pd.read_csv(LEDGER) if LEDGER.exists() else pd.DataFrame(columns=['day']); have = sorted(led.day.unique()); p = OUT; look = next((n for n in LOOKS if not (p / f'look{n}.json').exists()), None)
    if look is None or len(have) < look: print('refused:', 'both looks are taken' if look is None else f'{len(have)} of {look} days are in'); return 5
    fwd = have[:look]; last = pd.Timestamp(fwd[-1])
    if last > pd.Timestamp(max(FED)) + pd.Timedelta(days=50): print('refused: add the new Fed decision days first'); return 5
    A = pd.read_csv(ROOT / 'analysis/output/es-option-move-size/rows.csv').merge(pd.read_csv(ROOT / 'analysis/output/es-option-size-vs-site/forecasts.csv'), on=['day', 'slot']); k = ['day', 'slot', 'y', 'range_so_far', 'implied', 'cloud_ny', 'qlike']; R = pd.concat([A[k], led[led.day.isin(fwd)][k]]).sort_values(['day', 'slot'])
    for c in ('cloud_ny', 'qlike'): R[c] = np.log(R[c])
    days = sorted(R.day.unique()); n = len(days); start = n - look; Y = R.y.values; assert len(R) == 5 * n and days[start:] == fwd
    def err(cols):
        X = np.c_[np.tile(np.eye(5), (n, 1)), R[cols].values]; return np.array([np.abs(Y[5 * d:5 * d + 5] - X[5 * d:5 * d + 5] @ np.linalg.lstsq(X[:5 * d], Y[:5 * d], rcond=None)[0]).mean() for d in range(start, n)])
    E = {'option': err(['implied']), 'cloud': err(['cloud_ny']), 'line': err(['qlike', 'range_so_far']), 'both': err(['qlike', 'range_so_far', 'implied'])}; J = np.random.default_rng(SEED).integers(0, look, (B, look)); plain = np.array([d not in FED for d in fwd]); out, open_ = {}, True
    for name, a, b in (('F1 option against QLIKE line', 'option', 'line'), ('F2 option against cloud', 'option', 'cloud'), ('F3 QLIKE line + option against QLIKE line', 'both', 'line')):
        a, b = E[a], E[b]; bt = 1 - a[J].mean(1) / b[J].mean(1); keep = np.ones(look, bool); keep[np.argsort(a - b)[:3]] = False; g = lambda k: float(1 - a[k].mean() / b[k].mean()); lo, hi = [float(q) for q in np.quantile(bt, [.025, .975])]; mde = float(2.802 * bt.std())
        gates = dict(interval=lo > 0, not_three_days=g(keep) > 0, ordinary_days=g(plain) > 0); ok = all(gates.values()); out[name] = dict(n=look, est=g(np.ones(look, bool)), lo=lo, hi=hi, mde=mde, bar=BAR, without_best3=g(keep), without_fed_days=g(plain), fed_days=int((~plain).sum()), gates=gates, judged=open_, verdict=('VALIDATED' if ok else 'NULL' if hi < BAR else 'UNDERPOWERED') if open_ else 'CONTEXT'); open_ = open_ and ok
    p.mkdir(parents=True, exist_ok=True); (p / f'look{look}.json').write_text(json.dumps(dict(id='es-option-size-forward', look=look, seed=SEED, B=B, prereg='forge/ES_OPTION_SIZE_FORWARD_PREREG.md', first=fwd[0], last=fwd[-1], main=out), indent=1)); print(json.dumps(out, indent=1)); return 0
if __name__ == '__main__':
    a = sys.argv[1:]; sys.exit(status() if '--status' in a else parity() if '--parity' in a else score() if '--score' in a else record())
