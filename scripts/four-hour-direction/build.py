"""four-hour-direction: the feature and outcome panel. Prereg: forge/FOUR_HOUR_DIRECTION_PREREG.md
Run from the folder that holds data/ :  python <path>/build.py      -> analysis/output/four-hour-direction/panel.parquet, coverage.json
Every feature uses M1 bars that CLOSED by the slot time T (bar start < T) or a figure published before T. Entry = the opening quote of the first bar at T+1 min or later (max 10 late).
No model and no side is looked at here."""
import glob, json, os, re, sys
import numpy as np, pandas as pd
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception as e: print('priority not lowered:', e)
LOCK, OUT = '2026-08-21', 'analysis/output/four-hour-direction'
SLOTS = [480, 720]                                                       # 08:00 and 12:00 London; each held 4 hours, so the two never overlap
FX = {'EURUSD': 1, 'GBPUSD': 1, 'AUDUSD': 1, 'NZDUSD': 1, 'USDJPY': -1, 'USDCHF': -1, 'USDCAD': -1}   # sign that turns the pair into "the other currency against the dollar"
MK = {**{p: ('fx', p.lower(), s) for p, s in FX.items()}, 'GOLD': ('gold', 'gold', 1), 'SPX500': ('index', 'spx', 1), 'NQ': ('index', 'nq', 1), 'DE30': ('index', 'dax', 1), 'UK100': ('index', 'uk100', 1), 'WTI': ('oil', 'wti', 1)}
AUX = {'COPPER': 'copper', 'BRENT': 'oil'}
os.makedirs(OUT, exist_ok=True)


def load(f):
    m = pd.read_parquet(f'data/m1_bidask/{f}_m1.parquet', columns=['time', 'open', 'high', 'low', 'close', 'bid_o', 'ask_o', 'bid_h', 'bid_l', 'ask_h', 'ask_l']); m['time'] = pd.to_datetime(m.time)
    m = m[m.time < '2026-08-23'].sort_values('time').drop_duplicates('time')
    lt = m.time.dt.tz_localize('UTC').dt.tz_convert('Europe/London').dt.tz_localize(None).values.astype('datetime64[m]'); day = lt.astype('datetime64[D]')
    m['day'], m['mod'] = day, (lt - day).astype(int)
    return m[(pd.DatetimeIndex(day).dayofweek < 5) & (day <= np.datetime64(LOCK))]


def table(m):
    """One row per London day: prices at the times the features need, all from closed bars."""
    g = m.groupby('day'); r = pd.DataFrame(index=sorted(m.day.unique()))
    at = lambda t, back=30: m[(m['mod'] < t) & (m['mod'] >= t - back)].groupby('day').close.last()
    for h in (4, 7, 8, 11, 12): r[f'p{h}'] = at(h * 60)
    r['o0'] = m[m['mod'] <= 130].groupby('day').open.first()
    d = m[m['mod'] < 1320]; r['n'] = d.groupby('day').size(); r['hi'], r['lo'], r['cl'] = d.groupby('day').high.max(), d.groupby('day').low.min(), d.groupby('day').close.last()
    for T in SLOTS:
        b = m[m['mod'] < T].groupby('day'); r[f'hi{T}'], r[f'lo{T}'] = b.high.max(), b.low.min()
        for nm, t in ((f'E{T}', T + 1), (f'X{T}', T + 241)):
            f = m[(m['mod'] >= t) & (m['mod'] <= t + 10)].groupby('day')[['open', 'bid_o', 'ask_o', 'bid_h', 'bid_l', 'ask_h', 'ask_l']].first()
            for c in f: r[f'{nm}_{c}'] = f[c]
    return r[r.n >= 300]


tab = {k: table(load(f)) for k, f in {**{k: v[1] for k, v in MK.items()}, **AUX}.items()}
print({k: (str(t.index[0])[:10], len(t)) for k, t in tab.items()})
ln = np.log
def own(t):
    """Per market and day: sigmas known before the day, and its own moves in those units."""
    o = pd.DataFrame(index=t.index); dd = ln(t.cl).diff(); o['sd'] = dd.rolling(20).std().shift(1); o['sdl'] = dd.rolling(120, min_periods=60).std().shift(1)
    o['d1'], o['d5'], o['d20'] = ln(t.cl).diff().shift(1) / o.sd, ln(t.cl).diff(5).shift(1) / o.sd / 5 ** .5, ln(t.cl).diff(20).shift(1) / o.sd / 20 ** .5
    o['hl'] = (ln(t.hi) - ln(t.lo)).rolling(20).mean().shift(1)
    return o


ow = {k: own(t) for k, t in tab.items()}
def since(k, T, h): t = tab[k]; return (ln(t[f'p{T // 60}']) - ln(t.o0 if h == 0 else t[f'p{T // 60 - h}'])) / ow[k].sd


# macro: each figure usable only once it was out
days = pd.DatetimeIndex(sorted(set().union(*[set(t.index) for t in tab.values()])))
def asof(s, lag_bd, chg=None):
    """Value (or change over chg observations) of the newest point dated at least lag_bd business days before the day."""
    s = s.dropna(); s.index = pd.DatetimeIndex(s.index); s = s[~s.index.duplicated(keep='last')].sort_index(); v = s.diff(chg) if chg else s
    c = days - pd.offsets.BDay(lag_bd); i = s.index.searchsorted(c, side='right') - 1; ok = (i >= 0) & ((days - s.index[np.maximum(i, 0)]).days <= 10)
    return pd.Series(np.where(ok, v.values[np.maximum(i, 0)], np.nan), index=days)


y2 = {c: pd.Series({x['date']: x['value'] for x in v if x['value'] is not None}) for c, v in json.load(open('analysis/output/prop-all-systems/inputs/swing_data/y2.json')).items()}
LAG = {'USD': 1, 'JPY': 1, 'EUR': 2, 'GBP': 2, 'CAD': 2, 'AUD': 6}        # as corrected by the macro-lean-backtest audit
feat = lambda k: (lambda d: pd.Series(d.value.astype(float).values, index=d.date.astype(str)))(pd.read_parquet(f'features/{k}.parquet'))
mac = pd.DataFrame(index=days); us = y2['USD']
mac['us2_5'], mac['us2_20'] = asof(us, 1, 5) * 100, asof(us, 1, 20) * 100
for c in ('EUR', 'GBP', 'CAD', 'AUD', 'JPY'):
    g = (pd.concat([y2[c], us], axis=1, join='inner').dropna()); g = (g.iloc[:, 0] - g.iloc[:, 1]) * 100
    mac[f'gap5_{c}'], mac[f'gap20_{c}'] = asof(g, LAG[c], 5), asof(g, LAG[c], 20)
vx = feat('vix'); mac['vix'] = ln(asof(vx, 1)); mac['vix5'] = asof(ln(vx), 1, 5); hy = feat('credit_hy_oas')
for c in ('EUR', 'GBP', 'AUD', 'NZD', 'JPY', 'CHF', 'CAD'):
    q = pd.read_parquet(f'features/cot_lev_share_{c.lower()}.parquet'); q = pd.Series(q.value.astype(float).values, index=pd.DatetimeIndex(q.date.astype(str))).sort_index(); rk = q.rolling(156, min_periods=52).rank(pct=True)
    i = rk.index.searchsorted(days - pd.Timedelta(days=6), side='right') - 1                                     # Tuesday's count, out on Friday evening: usable from the Monday
    mac[f'cot_{c}'] = np.where(i >= 0, rk.values[np.maximum(i, 0)], np.nan) - .5
# the US 2-year's own hourly price (OANDA bond), 07:00 to T and the last 4 hours; price up = yield down, so the sign is turned
u = pd.read_parquet('VolRangeForecaster/data/m1/all_macro_h1.parquet').xs('US02Y', level=0).close; lt = u.index.tz_convert('Europe/London') + pd.Timedelta(hours=1)
u = pd.DataFrame({'day': lt.tz_localize(None).normalize(), 'h': lt.hour, 'c': ln(u.values)}).drop_duplicates(['day', 'h']).pivot(index='day', columns='h', values='c').reindex(days)
usd = u.reindex(columns=range(24)).ffill(axis=1, limit=2); d2 = (usd[22].ffill(limit=3).diff()).rolling(20).std().shift(1)
for T in SLOTS: mac[f'u2am{T}'], mac[f'u2h4{T}'] = -(usd[T // 60] - usd[7 if T == 720 else 2]) / d2, -(usd[T // 60] - usd[T // 60 - 4]) / d2

# releases: surprise in units of that event's own earlier surprises (file in UTC from 2016: plans/DATA_SPEC.md #26)
INV = re.compile(r'unemploy|jobless|claims|claimant', re.I); rx = re.compile(r'^(\d{4}-\d\d-\d\d),(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d),([^,]*),([A-Z]{3}),(Major|Moderate|Standard),(.*),([^,]*),([^,]*),([^,]*)$')
ev = []
for l in set(open('calendar_events.csv', encoding='latin1').read().splitlines()[1:]):
    m = rx.match(l)
    if not m or m[5] == 'Standard': continue
    try: a, c = float(m[7]), float(m[9])
    except ValueError: continue
    ev.append((pd.Timestamp(m[2], tz='UTC').tz_convert('Europe/London').tz_localize(None), m[4], m[6].replace('"', '').strip(), (a - c) * (-1 if INV.search(m[6]) else 1)))
ev.sort(key=lambda x: (x[0], x[1], x[2])); hist, sur = {}, {}
for t, c, n, s in ev:
    h = hist.setdefault((c, n), [])
    if len(h) >= 6 and np.std(h, ddof=1) > 0: sur.setdefault(c, []).append((t, float(np.clip(s / np.std(h, ddof=1), -4, 4))))
    h.append(s)
def surp(c, T):
    """Sum of the last 7 days' surprises, each halved every two days: known strictly before T."""
    v = sur.get(c, []); tt = np.array([x[0] for x in v], dtype='datetime64[m]'); z = np.array([x[1] for x in v]); out = []
    for d in days:
        n = np.datetime64(d, 'm') + np.timedelta64(T, 'm'); a, b = np.searchsorted(tt, n - np.timedelta64(7 * 1440, 'm')), np.searchsorted(tt, n); out.append(float((z[a:b] * .5 ** ((n - tt[a:b]).astype(float) / 2880)).sum()))
    return pd.Series(out, index=days)


SU = {(c, T): surp(c, T) for c in ('USD', 'EUR', 'GBP') for T in SLOTS}
# ---- added by the PRE-RESULTS amendment (owner 2027-01-01: credit, plumbing, repo, the economies, buyers and sellers, correlation) ----
def pit(k, chg=None, scale=1.0, ln_=False, stale=14):
    """First print of each date, usable on the London day after its publication stamp; optional change over chg observations."""
    d = pd.read_parquet(f'features/{k}.parquet'); d = d.assign(date=pd.to_datetime(d.date.astype(str)), a=pd.to_datetime(d['asof'].astype(str), utc=True).dt.tz_localize(None)).sort_values(['date', 'a']).drop_duplicates('date')
    if k == 'fed_custody_ust': d = d[d.date >= '2013-01-10']                       # older rows were back-filled with a 2018 stamp
    if k.startswith('credit_'): d = d.assign(a=d.a + pd.offsets.BDay(1))           # posted the next business day
    v = d.value.astype(float)
    if k in ('fed_tga', 'fed_reserves'): v = v.where(v > 2e4, v * 1000)            # the file changes from billions to millions on 2025-11-12
    v = ln(v) if ln_ else v; v = (v.diff(chg) if chg else v) * scale; av = d.a.cummax().values; i = np.searchsorted(av, days.values, side='left') - 1; ok = (i >= 0) & ((days.values - d.date.values[np.maximum(i, 0)]) <= np.timedelta64(stale, 'D'))
    return pd.Series(np.where(ok, v.values[np.maximum(i, 0)], np.nan), index=days)


X2 = pd.DataFrame(index=days)
X2['baa'], X2['baa5'], X2['baa20'] = pit('credit_baa10y'), pit('credit_baa10y', 5), pit('credit_baa10y', 20); X2['aaa20'] = pit('credit_aaa10y', 20); X2['cp3m'] = pit('cp_fin_3m') - pit('effr')
na, tg, rr_ = pit('fed_assets', None, 1e-6), pit('fed_tga', None, 1e-6), pit('rrp_on', None, 1e-3)
X2['netliq20'] = (na - tg - rr_).diff(20); X2['rrp20'] = rr_.diff(20); X2['resv4w'] = pit('fed_reserves', 4, 1, True, 21); X2['sofrEffr'] = pit('sofr') - pit('effr'); X2['fima4w'] = pit('fed_foreign_repo', 4, 1e-6); X2['cust4w'] = pit('fed_custody_ust', 4, 1e-6); X2['swap4w'] = pit('fed_swaplines', 4, 1e-6)
XB = {c: pd.DataFrame({'l': pit(f'xccy_basis_{c.lower()}_live'), 'd': pit(f'xccy_basis_{c.lower()}_live', 5)}) for c in ('EUR', 'GBP', 'JPY', 'CHF')}
# surprises for all eight currencies: signed so that + is good for the currency, in units of that series' own EARLIER surprises
CC = {'US': 'USD', 'EU': 'EUR', 'GB': 'GBP', 'CA': 'CAD', 'AU': 'AUD', 'NZ': 'NZD', 'JP': 'JPY', 'CH': 'CHF'}; MUL = {'K': 1e3, 'M': 1e6, 'B': 1e9, 'T': 1e12}
def num(x):
    m = re.match(r'^\s*([<>]?)(-?[\d.,]+)\s*([%KMBT]?)', str(x)); return float(m[2].replace(',', '')) * MUL.get(m[3], 1) if m and re.search(r'\d', m[2]) else np.nan
q = pd.read_parquet('features/surprises.parquet'); q['t'] = pd.to_datetime(q['asof'].astype(str), utc=True, format='ISO8601').dt.tz_convert('Europe/London').dt.tz_localize(None); q['m'] = [abs(num(a) - num(b)) for a, b in zip(q.actual, q.estimate)]; 
# corrections after the audit (POST-HOC amendment). A release with no clock carries 19:30 or 20:30 UTC on the day BEFORE it: it takes the next day, at that series' usual time
u_ = pd.to_datetime(q['asof'].astype(str), utc=True, format='ISO8601'); ph = u_.dt.strftime('%H:%M').isin(['19:30', '20:30']).values; mod_ = q.t - q.t.dt.normalize(); med = mod_[~ph].groupby([q.ccy[~ph], q.series[~ph]]).median(); medc = mod_[~ph].groupby(q.ccy[~ph]).median(); nd = u_.dt.tz_localize(None).dt.normalize() + pd.Timedelta(days=1)
q.loc[ph, 't'] = [d_ + med.get((c, n_), medc[c]) for d_, c, n_ in zip(nd[ph], q.ccy[ph], q.series[ph])]; q.loc[q.series == 'claimant count change', 'value'] *= -1
q = q[q.m.notna()].sort_values(['t', 'ccy', 'series']); H, E8 = {}, {}
for t_, c, n_, v, m_ in zip(q.t, q.ccy, q.series, q.value, q.m):
    h = H.setdefault((c, n_), []); x = float(np.sign(v)) * m_
    if len(h) >= 6 and np.std(h) > 0: E8.setdefault(CC[c], []).append((t_, float(np.clip(x / np.std(h), -4, 4))))
    h.append(x)
def econ(c, T, win, half):
    v = E8.get(c, []); tt = np.array([x[0] for x in v], dtype='datetime64[m]'); z = np.array([x[1] for x in v]); out = []
    for d in days:
        n = np.datetime64(d, 'm') + np.timedelta64(T, 'm'); a, b = np.searchsorted(tt, n - np.timedelta64(win * 1440, 'm')), np.searchsorted(tt, n); w = .5 ** ((n - tt[a:b]).astype(float) / 1440 / half); out.append(float((z[a:b] * w).sum() / max(w.sum(), 1)) if b > a else 0.0)
    return pd.Series(out, index=days)


CCY = ['USD', 'EUR', 'GBP', 'AUD', 'NZD', 'CAD', 'JPY', 'CHF']; W1 = {(c, T): econ(c, T, 7, 2) for c in CCY for T in SLOTS}; W90 = {c: econ(c, 480, 90, 30) for c in CCY}
# the economies: yearly change in prices, output and shop sales, half-year change in unemployment, from the edition known that day (each step taken inside one edition, so a rebasing cannot jump)
def oecd(area, meas, rate=False):
    t_ = pd.read_csv(f'data/pit_macro/oecd/{area}.csv'); t_ = t_[t_.measure == meas].assign(k=lambda x: pd.to_datetime(x.known_by)).sort_values(['period', 'k']).drop_duplicates('period'); n = 12 if str(t_.freq.iloc[-1]) == 'M' else 4
    v = (t_.value - t_.prev_same_edition).rolling(n // 2).sum() if rate else ln(t_.value / t_.prev_same_edition).rolling(n).sum() * 100
    i = np.searchsorted(t_.k.cummax().values, days.values, side='left') - 1; return pd.Series(np.where(i >= 0, v.values[np.maximum(i, 0)], np.nan), index=days)


AR = {'USD': 'USA', 'EUR': 'EA20', 'GBP': 'GBR', 'JPY': 'JPN', 'AUD': 'AUS', 'NZD': 'NZL', 'CAD': 'CAN', 'CHF': 'CHE'}; EC = {}
for c, a in AR.items():
    for nm, ms, rt in (('cpi', 'CP', False), ('gdp', 'B1GQ_Q', False), ('sales', 'TOVM', False), ('jobless', 'UNEMP', True)):
        try: EC[c, nm] = oecd(a, ms, rt) if c != 'EUR' else oecd(a, ms, rt).where(days >= pd.Timestamp('2023-05-02'), oecd('EA19', ms, rt))   # EA20 was first published in May 2023
        except Exception as e: print('economy', c, nm, e); EC[c, nm] = pd.Series(np.nan, index=days)
# retail buyers against sellers (OANDA position book): euro, pound, yen and gold from May 2017
RB = {}
for k_, i_ in (('EURUSD', 'EUR_USD'), ('GBPUSD', 'GBP_USD'), ('USDJPY', 'USD_JPY'), ('GOLD', 'XAU_USD')):
    b_ = pd.concat([pd.read_parquet(f).groupby('time')[['long', 'short']].sum() for f in sorted(glob.glob(f'data/books/position/{i_}/*.parquet'))]).sort_index(); RB[k_] = ((b_.long - b_.short) / (b_.long + b_.short))
def retail(k_, T):
    s_ = RB[k_]; tt = pd.DatetimeIndex(pd.to_datetime(s_.index)).tz_localize('UTC').tz_convert('Europe/London').tz_localize(None); n = days + pd.Timedelta(minutes=T); i = tt.searchsorted(n, side='left') - 1; j = tt.searchsorted(n - pd.Timedelta(days=5), side='left') - 1
    ok = (i >= 0) & ((n - tt[np.maximum(i, 0)]) <= pd.Timedelta(days=4)); return pd.Series(np.where(ok, s_.values[np.maximum(i, 0)], np.nan), index=days), pd.Series(np.where(ok & (j >= 0), s_.values[np.maximum(i, 0)] - s_.values[np.maximum(j, 0)], np.nan), index=days)


# correlation: each market's daily move on the dollar, US 2-year, shares, oil and gold over the last 60 days; what they imply since midnight, and how far the market is from it
DR = pd.DataFrame({'usd': pd.concat([FX[p] * ow[p].d1 for p in FX], axis=1).mean(axis=1), 'spx': ow['SPX500'].d1, 'oil': ow['WTI'].d1, 'gold': ow['GOLD'].d1}).reindex(days); DR['us2'] = -(usd[22].ffill(limit=3).diff() / d2).shift(1)
def links(k, s, T):
    y_ = (s * ow[k].d1).reindex(days); cols = [c for c in DR if c != {'SPX500': 'spx', 'WTI': 'oil', 'GOLD': 'gold'}.get(k)]; D_ = DR[cols].copy()
    if k in FX: D_['usd'] = pd.concat([FX[p] * ow[p].d1 for p in FX if p != k], axis=1).mean(axis=1).reindex(days)
    now = pd.DataFrame({'usd': pd.concat([FX[p] * since(p, T, 0) for p in FX if p != k], axis=1).mean(axis=1), 'spx': since('SPX500', T, 0), 'oil': since('WTI', T, 0), 'gold': since('GOLD', T, 0)}).reindex(days); now['us2'] = mac[f'u2am{T}']; now = now[cols]
    A, Y, N = D_.clip(-5, 5).fillna(0).values, y_.clip(-5, 5).values, now.fillna(0).values; imp, r2 = np.full(len(days), np.nan), np.full(len(days), np.nan)
    for i in range(60, len(days)):
        a, v = A[i - 59:i + 1], Y[i - 59:i + 1]; g = np.isfinite(v)                # d1 on row i is YESTERDAY's move, so row i is known
        if g.sum() < 40: continue
        b = np.linalg.solve(a[g].T @ a[g] + np.eye(a.shape[1]), a[g].T @ v[g]); imp[i] = N[i] @ b; r2[i] = 1 - ((v[g] - a[g] @ b) ** 2).sum() / (v[g] ** 2).sum()
    return pd.Series(imp, index=days), pd.Series(r2, index=days)


# options: euro and gold only, for the side look (open interest two days old, as the site would have had it)
opt = {}
for k, f in (('EURUSD', 'data/oi_eur_history/profiles_T2_h0000.jsonl'), ('GOLD', 'data/oi_gold_history/profiles_T2_h0000.jsonl')):
    r = {}
    for l in open(f):
        j = json.loads(l); L = j['levels']; w = lambda t: next((x['price'] for x in sorted(L, key=lambda x: x.get('rank') or 1) if x['type'] == t), np.nan); r[pd.Timestamp(j['date'])] = {'cw': w('call_wall'), 'pw': w('put_wall'), 'mp': w('max_pain'), 'gs': float(np.sign(j.get('netGex') or 0)), 'spot0': j['spot']}
    opt[k] = pd.DataFrame(r).T.sort_index()

rows = []
for k, (cls, _, s) in MK.items():
    t, o = tab[k], ow[k]; ccy = k.replace('USD', '') if cls == 'fx' else None
    for T in SLOTS:
        h = T // 60; f = pd.DataFrame(index=t.index); f['mk'], f['cls'], f['T'] = k, cls, T
        f['own1'], f['own4'], f['own0'] = s * since(k, T, 1), s * since(k, T, 4), s * since(k, T, 0)
        f['own1d'], f['own5d'], f['own20d'] = s * o.d1, s * o.d5, s * o.d20
        rng = ln(t[f'hi{T}']) - ln(t[f'lo{T}']); f['rangeUsed'] = rng / o.hl; f['rangePos'] = s * ((ln(t[f'p{h}']) - ln(t[f'lo{T}'])) / rng.replace(0, np.nan) - .5); f['volRatio'] = ln(o.sd / o.sdl)
        oth = [p for p in FX if p != k]; f['usd0'] = pd.concat([FX[p] * since(p, T, 0) for p in oth], axis=1).mean(axis=1, skipna=False).reindex(f.index); f['usd4'] = pd.concat([FX[p] * since(p, T, 4) for p in oth], axis=1).mean(axis=1, skipna=False).reindex(f.index)   # the other currencies against the dollar
        f['lag0'] = f.usd0 - f.own0 if cls == 'fx' else np.nan
        M = mac.reindex(f.index); f['us2am'], f['us2h4'], f['us2_5'], f['us2_20'], f['vix'], f['vix5'] = M[f'u2am{T}'], M[f'u2h4{T}'], M.us2_5, M.us2_20, M.vix, M.vix5
        f['gap5'], f['gap20'] = (M.get(f'gap5_{ccy}', np.nan), M.get(f'gap20_{ccy}', np.nan)) if cls == 'fx' else (np.nan, np.nan); f['cot'] = M[f'cot_{ccy}'] if cls == 'fx' else np.nan
        f['spx0'] = since('SPX500', T, 0).reindex(f.index) if k != 'SPX500' else since('NQ', T, 0).reindex(f.index); f['oil0'] = since('WTI' if k != 'WTI' else 'BRENT', T, 0).reindex(f.index); f['cop0'] = since('COPPER', T, 0).reindex(f.index)
        f['surUS'] = SU['USD', T].reindex(f.index); f['surOwn'] = SU[ccy, T].reindex(f.index) if ccy in ('EUR', 'GBP') else 0.0
        Z = X2.reindex(f.index)
        for c_ in X2: f[c_] = Z[c_]
        f['xb'], f['xb5'] = (XB[ccy].l.reindex(f.index), XB[ccy].d.reindex(f.index)) if ccy in XB else (np.nan, np.nan)
        f['news7US'], f['news90US'] = W1['USD', T].reindex(f.index), W90['USD'].reindex(f.index); f['news7'], f['news90'] = (W1[ccy, T].reindex(f.index), W90[ccy].reindex(f.index)) if cls == 'fx' else (0.0, 0.0)
        for nm in ('cpi', 'gdp', 'sales', 'jobless'): f['ec_' + nm] = ((EC[ccy, nm] if cls == 'fx' else 0) - EC['USD', nm]).reindex(f.index)
        a_, b_ = retail(k, T) if k in RB else (pd.Series(np.nan, index=days),) * 2; f['retail'], f['retail5'] = s * a_.reindex(f.index), s * b_.reindex(f.index)
        a_, b_ = links(k, s, T); f['implied'], f['linkR2'] = a_.reindex(f.index), b_.reindex(f.index); f['linkGap'] = (f.implied - f.own0) * f.linkR2.clip(0, 1)
        f['str5'], f['str20'] = [(s * o[w] - pd.concat([FX[p] * ow[p][w] for p in oth], axis=1).mean(axis=1).reindex(f.index)) if cls == 'fx' else np.nan for w in ('d5', 'd20')]
        f['gold0'] = (since('GOLD', T, 0) if k != 'GOLD' else since('COPPER', T, 0)).reindex(f.index); f['dax0'] = (since('DE30', T, 0) if k != 'DE30' else since('UK100', T, 0)).reindex(f.index)
        if k in opt:
            q = opt[k].reindex(f.index); p = t[f'p{h}']
            f['oCall'], f['oPut'], f['oPain'], f['oGamma'] = ln(q.cw / p) / o.sd, ln(q.pw / p) / o.sd, ln(q.mp / p) / o.sd, q.gs * f.own0
        # outcome: entry and exit at opening quotes, in units of a usual move over the same four hours
        E, X = t[f'E{T}_open'], t[f'X{T}_open']; mv = ln(X / E); sg = mv.rolling(60, min_periods=40).std().shift(1); f['sig4'] = sg; f['y'] = s * mv / sg
        L, S = ln(t[f'X{T}_bid_o'] / t[f'E{T}_ask_o']) / sg, -ln(t[f'X{T}_ask_o'] / t[f'E{T}_bid_o']) / sg; Lw, Sw = ln(t[f'X{T}_bid_l'] / t[f'E{T}_ask_h']) / sg, -ln(t[f'X{T}_ask_h'] / t[f'E{T}_bid_l']) / sg
        f['up'], f['dn'], f['upW'], f['dnW'] = (L, S, Lw, Sw) if s > 0 else (S, L, Sw, Lw)
        rows.append(f)
P = pd.concat(rows); P.index.name = 'day'; P = P.reset_index(); n0 = len(P); P = P[P.sig4.notna() & P.own20d.notna()]; n1 = len(P); P = P[P.y.notna() & P.up.notna() & P.dn.notna()]
P = P[P.day >= '2017-01-02'].reset_index(drop=True); P.to_parquet(f'{OUT}/panel.parquet')
cov = {'rows': len(P), 'noWarmup': n0 - n1, 'noEntryOrExit': n1 - int((P.shape[0])), 'days': int(P.day.nunique()), 'from': str(P.day.min())[:10], 'to': str(P.day.max())[:10], 'byMarket': P.groupby('mk').size().to_dict(), 'missingShare': {c: round(float(P[P.cls == 'fx'][c].isna().mean()), 3) for c in P.columns if P[c].dtype == float}, 'options': {k: int(P[(P.mk == k)].oCall.notna().sum()) for k in opt}, 'surpriseCount': {k: len(v) for k, v in sur.items()}}
json.dump(cov, open(f'{OUT}/coverage.json', 'w'), indent=1); print(json.dumps(cov, indent=1))
# power from a control only: a coin-flip side on every market, one portfolio per slot
r = np.random.default_rng(1); sd = []
for _ in range(20):
    c = r.integers(0, 2, len(P)) * 2 - 1; sd.append(pd.Series(c * P.y.values).groupby([P.day, P['T']]).mean()[P.day.min():].std())
T_ = P[P.day >= '2019-01-01']; nS = T_.groupby(['day', 'T']).ngroups; cost = float((P.y - P.up).mean()); print('CONTROL portfolio sd', round(float(np.mean(sd)), 3), 'test slots', nS, 'mean cost', round(cost, 3), {m: round(float((g.y - g.up).mean()), 3) for m, g in P.groupby('mk')})
