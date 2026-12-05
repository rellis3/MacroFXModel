"""oi-line-close-entry step 3: score the close-through (A) and retest (B) entries on real OI lines vs shifted placebo
lines. Rules: scripts/oi-line-close-entry/README.md (fixed before this was run). Exploratory, not pre-registered.
Reads analysis/output/oi-line-close-entry/{levels.json,_cache/m1_*.parquet}; writes results.json + trades.parquet."""
import json, os, sys
import numpy as np, pandas as pd
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, ROOT)
from pylego.costs import default_spread  # noqa: E402
OUT = os.path.join(ROOT, 'analysis', 'output', 'oi-line-close-entry')
SEED, B = 20261205, 2000
STOP_M, MIN_RISK_M, TP_R = 0.15, 0.05, 1.5
SHIFTS = (0.25, -0.25, 0.5, -0.5)
PLACEBO_CLEAR_M, DEDUPE_M = 0.10, 0.05
SCORED = ('call_wall', 'put_wall', 'zero_gamma', 'gex_flip', 'max_pain')
FILE = {'EUR/USD': 'EUR_USD', 'GBP/USD': 'GBP_USD', 'USD/JPY': 'USD_JPY', 'AUD/USD': 'AUD_USD', 'USD/CAD': 'USD_CAD',
        'USD/CHF': 'USD_CHF', 'XAU/USD': 'XAU_USD', 'NAS100_USD': 'NAS100_USD', 'SPX500_USD': 'SPX500_USD',
        'US30_USD': 'US30_USD', 'US2000_USD': 'US2000_USD'}
COSTKEY = {'EUR/USD': 'eurusd', 'GBP/USD': 'gbpusd', 'USD/JPY': 'usdjpy', 'AUD/USD': 'audusd', 'USD/CAD': 'usdcad',
           'USD/CHF': 'usdchf', 'XAU/USD': 'gold', 'NAS100_USD': 'nq', 'SPX500_USD': 'spx', 'US30_USD': 'dow', 'US2000_USD': 'rut'}
CLS = lambda s: 'gold' if s == 'XAU/USD' else ('index' if s.endswith('_USD') else 'fx')

px = {s: pd.read_parquet(os.path.join(OUT, '_cache', f'm1_{f}.parquet')) for s, f in FILE.items()}
spread = {s: default_spread(k) for s, k in COSTKEY.items()}


def window(sym, cap):
    cap = pd.Timestamp(cap)
    day = cap.normalize()
    if cap.hour >= 12:                                    # evening capture serves the next weekday
        day = day + pd.Timedelta(days=1)
        while day.weekday() >= 5:
            day = day + pd.Timedelta(days=1)
    end = day + pd.Timedelta(hours=21)
    df = px[sym]
    w = df[(df.index > cap) & (df.index <= end)]
    return w, day.strftime('%Y-%m-%d')


def _exit(o, h, l, c, j0, stop, tgt):
    """Long-frame exit from bar j0 on. Returns (exit_honest, exit_optimistic, how)."""
    hs = np.nonzero(l[j0:] <= stop)[0]
    ht = np.nonzero(h[j0:] >= tgt)[0]
    i_s = hs[0] if len(hs) else None
    i_t = ht[0] if len(ht) else None
    if i_s is None and i_t is None:
        return c[-1], c[-1], 'time'
    sfill = lambda i: min(stop, o[j0 + i])                # a gap through the stop fills at the open
    if i_t is None or (i_s is not None and i_s < i_t):
        return sfill(i_s), sfill(i_s), 'stop'
    if i_s is None or i_t < i_s:
        return tgt, tgt, 'target'
    return sfill(i_s), tgt, 'both'                        # same bar: honest = stop, optimistic = target


def sim(o, h, l, c, L, m):
    """Both rules for one line. Prices given in the LONG frame for the break direction handled by the caller."""
    out = {}
    n = len(c)
    side0 = np.sign(o[0] - L)
    if side0 == 0:
        return out
    cross = np.nonzero(np.sign(c - L) == -side0)[0]
    if not len(cross):
        return out
    i = cross[0]
    d = -side0                                            # +1 closed above -> long; -1 closed below -> short
    # flip to a long frame for d = -1
    if d < 0:
        o, h, l, c, L = -o, -l, -h, -c, -L
    stop = L - STOP_M * m
    def trade(e_idx):
        if e_idx >= n:
            return None
        entry = o[e_idx]
        risk = entry - stop
        if risk < MIN_RISK_M * m:
            return {'skip': 'risk'}
        tgt = entry + TP_R * risk
        xh, xo, how = _exit(o, h, l, c, e_idx, stop, tgt)
        return {'entry_i': int(e_idx), 'risk': risk, 'r_h': (xh - entry) / risk, 'r_o': (xo - entry) / risk, 'how': how, 'dir': int(d)}
    out['A'] = trade(i + 1)
    # B: retest after the close-through
    tk = np.nonzero(l[i + 1:] <= L)[0]
    if len(tk):
        k = i + 1 + tk[0]
        rc = np.nonzero(c[k:] > L)[0]
        if len(rc):
            r = k + rc[0]
            if not np.any(c[i + 1:r + 1] < stop):
                out['B'] = trade(r + 1)
    return out


def dedupe(lines, m):
    keep = []
    for ln in sorted(lines, key=lambda x: x['price']):
        if keep and abs(ln['price'] - keep[-1]['price']) < DEDUPE_M * m:
            continue
        keep.append(ln)
    return keep


levels = json.load(open(os.path.join(OUT, 'levels.json')))
rows, skipped = [], {'stale_book': 0, 'no_move': 0, 'no_bars': 0}
for rec in levels:
    sym = rec['sym']
    if rec.get('sameAsPrev'):
        skipped['stale_book'] += 1; continue
    m = rec.get('dayMove') or rec.get('rm')
    if not m or m <= 0:
        skipped['no_move'] += 1; continue
    w, tday = window(sym, rec['captureUtc'])
    if len(w) < 30:
        skipped['no_bars'] += 1; continue
    o, h, l, c = (w[k].to_numpy(float) for k in ('open', 'high', 'low', 'close'))
    lo, hi = l.min() - 3 * m, h.max() + 3 * m             # lines far out of the day's reach can't trigger; skip the work
    lines = [{'type': x['type'], 'price': x['price'], 'set': 'real'} for x in rec['levels'] if x.get('price') is not None]
    scored_real = [x for x in lines if x['type'] in SCORED]
    plac = []
    for x in scored_real:
        for s in SHIFTS:
            p = x['price'] + s * m
            if all(abs(p - y['price']) >= PLACEBO_CLEAR_M * m for y in scored_real):
                plac.append({'type': x['type'], 'price': p, 'set': 'placebo', 'shift': s})
    for x in lines + plac:
        if not (lo <= x['price'] <= hi):
            continue
        res = sim(o, h, l, c, x['price'], m)
        for rule, t in res.items():
            if t is None:
                continue
            row = {'date': tday, 'sym': sym, 'cls': CLS(sym), 'regime': rec.get('regime'), 'type': x['type'], 'set': x['set'],
                   'shift': x.get('shift', 0.0), 'price': x['price'], 'm': m, 'rule': rule}
            if 'skip' in t:
                row['skip'] = t['skip']
            else:
                cost = spread[sym] / t['risk']
                row.update({'skip': None, 'dir': t['dir'], 'how': t['how'], 'risk_m': t['risk'] / m,
                            'R': t['r_h'] - cost, 'R_opt': t['r_o'] - cost, 'cost_R': cost,
                            'hour_utc': int(w.index[t['entry_i']].hour)})
            rows.append(row)

df = pd.DataFrame(rows)
df.to_parquet(os.path.join(OUT, 'trades.parquet'))
tr = df[df.skip.isna()].copy()
# pooled scored set: real scored lines de-duplicated per (date, sym) so one price counts once
def pooled(sub):
    sub = sub.sort_values('price')
    keep = []
    for (dt, sy, ru), g in sub.groupby(['date', 'sym', 'rule']):
        last = None
        for idx, r in g.iterrows():
            if last is not None and abs(r.price - last) < DEDUPE_M * r.m:
                continue
            keep.append(idx); last = r.price
    return sub.loc[keep]

rng = np.random.default_rng(SEED)


def boot_diff(real, plac, col='R'):
    dates = np.array(sorted(set(real.date) | set(plac.date)))
    rg = real.groupby('date')[col].agg(['sum', 'count']).reindex(dates, fill_value=0)
    pg = plac.groupby('date')[col].agg(['sum', 'count']).reindex(dates, fill_value=0)
    rs, rc, ps, pc = (a.to_numpy(float) for a in (rg['sum'], rg['count'], pg['sum'], pg['count']))
    idx = rng.integers(0, len(dates), (B, len(dates)))
    with np.errstate(invalid='ignore', divide='ignore'):
        dr = rs[idx].sum(1) / rc[idx].sum(1)
        dp = ps[idx].sum(1) / pc[idx].sum(1)
        d = dr - dp
    lo_hi = lambda a: [round(float(np.nanpercentile(a, 2.5)), 3), round(float(np.nanpercentile(a, 97.5)), 3)]
    return {'real_ci': lo_hi(dr), 'placebo_ci': lo_hi(dp), 'diff_ci': lo_hi(d)}


def summ(real, plac):
    s = {'n_real': int(len(real)), 'n_placebo': int(len(plac)), 'days': int(real.date.nunique()),
         'real_R': round(float(real.R.mean()), 3) if len(real) else None,
         'placebo_R': round(float(plac.R.mean()), 3) if len(plac) else None,
         'real_R_opt': round(float(real.R_opt.mean()), 3) if len(real) else None,
         'placebo_R_opt': round(float(plac.R_opt.mean()), 3) if len(plac) else None,
         'real_win': round(float((real.R > 0).mean() * 100), 1) if len(real) else None,
         'placebo_win': round(float((plac.R > 0).mean() * 100), 1) if len(plac) else None,
         'real_total_R': round(float(real.R.sum()), 1) if len(real) else None}
    if len(real) >= 20 and len(plac) >= 20:
        s['diff'] = round(s['real_R'] - s['placebo_R'], 3)
        s.update(boot_diff(real, plac))
        s.update({'opt_' + k: v for k, v in boot_diff(real, plac, 'R_opt').items() if k == 'diff_ci'})
    return s


res = {'skipped_records': skipped, 'skipped_trades': df[df.skip.notna()].groupby(['set', 'rule']).size().to_dict().__repr__(),
       'records': len(levels), 'rules': 'scripts/oi-line-close-entry/README.md', 'main': {}, 'by_type': {}, 'by_class': {}, 'by_regime': {},
       'how': {}, 'other_types_real': {}}
for rule in ('A', 'B'):
    t = tr[tr.rule == rule]
    real = pooled(t[(t.set == 'real') & t.type.isin(SCORED)])
    plac = pooled(t[t.set == 'placebo'])
    res['main'][rule] = summ(real, plac)
    res['how'][rule] = {'real': real.how.value_counts().to_dict(), 'placebo': plac.how.value_counts().to_dict()}
    for ty in SCORED:
        res['by_type'][f'{rule}:{ty}'] = summ(t[(t.set == 'real') & (t.type == ty)], t[(t.set == 'placebo') & (t.type == ty)])
    for cl in ('fx', 'gold', 'index'):
        res['by_class'][f'{rule}:{cl}'] = summ(real[real.cls == cl], plac[plac.cls == cl])
    for rg in ('PIN', 'BREAKOUT'):
        res['by_regime'][f'{rule}:{rg}'] = summ(real[real.regime == rg], plac[plac.regime == rg])
    for ty in sorted(set(t.type) - set(SCORED)):
        x = t[(t.set == 'real') & (t.type == ty)]
        res['other_types_real'][f'{rule}:{ty}'] = {'n': int(len(x)), 'R': round(float(x.R.mean()), 3) if len(x) else None}
json.dump(res, open(os.path.join(OUT, 'results.json'), 'w'), indent=1, default=str)
print(json.dumps(res['main'], indent=1))
print(json.dumps(res['how'], indent=1))
