"""open-strike-forward: the one registered look. Rules: forge/OPEN_STRIKE_FORWARD_PREREG.md. Written 2027-01-01, before the first forward session.

    python score.py              the look: refuses until 195 sessions are in, then scores exactly the first 195
    python score.py --selftest   made-up days only: finds effects that were planted, finds none when there are none
    python score.py --plumbing   checks prices can be read for one old day. Prints the line on the index, never what price did
The lines come from lines.mjs --json, the same frozen rule (js/optionMorning.js) the page shows."""
import json, os, subprocess, sys, time, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
import numpy as np, psutil
from scipy.stats import rankdata
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
ROOT = Path(__file__).resolve().parents[2]; OUT = ROOT / 'analysis/output/open-strike-forward'; NY = ZoneInfo('America/New_York')
CACHE = Path(os.environ.get('LOCALAPPDATA', '.')) / 'MacroFXModel/open_strike_forward'
SITE = 'https://macrofxmodel-production.up.railway.app'
FIRST, NEED, SEED, B, NEAR = '2027-01-04', 195, 20270101, 5000, 0.25
MARK = dict(H1=0.10, H2=0.10, H3=-0.20)
SHUT = {'2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-11-26', '2027-12-24'}   # New York closed or closing early (as es-option-size-forward)

def lines(since=FIRST):
    r = subprocess.run(['node', str(Path(__file__).with_name('lines.mjs')), '--json'], capture_output=True, text=True, check=True, cwd=ROOT)
    return [x for x in json.loads(r.stdout) if x['root'] == 'ES' and x['m'] and x['date'] >= since and x['date'] not in SHUT]

def minutes(d):                              # one day of S&P 500 minutes: {New York minute: (high, low, close)}
    f = CACHE / f'{d}.json'; CACHE.mkdir(parents=True, exist_ok=True)
    if f.exists(): v = json.loads(f.read_text())
    else:
        for k in range(4):
            try: v = json.loads(urllib.request.urlopen(urllib.request.Request(f'{SITE}/api/ohlc-range?symbol=SPX500_USD&from={d}&to={d}&granularity=M1', headers={'User-Agent': 'research'}), timeout=120).read())['values']; break
            except Exception:
                if k == 3: raise
                time.sleep(15)
        v = [[x['t'], float(x['high']), float(x['low']), float(x['close'])] for x in v]
        if d < datetime.now(timezone.utc).strftime('%Y-%m-%d'): f.write_text(json.dumps(v))
    out = {}
    for t, h, l, c in v:
        n = datetime.fromtimestamp(t, NY)
        if n.strftime('%Y-%m-%d') == d: out[n.hour * 60 + n.minute] = (h, l, c)
    return out

def close_at(px, m):                         # the last close at or before minute m, no more than five minutes old
    return next((px[k][2] for k in range(m, m - 6, -1) if k in px), None)

def session(x, px):
    """A reading and its day's minutes -> the session, or (None, why)."""
    m = x['m']; t = datetime.fromtimestamp(m['t'] / 1000, NY) - timedelta(minutes=10); then, p0 = close_at(px, t.hour * 60 + t.minute), close_at(px, 569)   # the bar that closes at 09:30
    if not (then and p0 and m['iv']): return None, 'no price or volatility at the reading or the open'
    day = [px[k] for k in range(570, 960) if k in px]
    if len(day) < 370: return None, f'only {len(day)} minutes of price'
    u = m['iv'] * np.sqrt(390 / 525600) * p0; ls, out = [], []
    for side, sg in (('put', 1), ('call', -1)):
        s = m[side]
        if not s: out.append(f'{side}: none'); continue
        level = then - (m['px'] - s['K']); dist = sg * (p0 - level) / u
        (ls if .15 <= dist <= 1.5 else out).append((side, dist) if .15 <= dist <= 1.5 else f'{side}: {dist:.2f} away')
    return dict(day=x['date'], dn=(p0 - min(a[1] for a in day)) / u, up=(max(a[0] for a in day) - p0) / u, cl=(day[-1][2] - p0) / u, ratio=np.log2(m['ratio']) if m['ratio'] else np.nan, lines=ls, left=out), None

def score(S):
    """S: sessions in date order -> the three registered cells."""
    dn, up, cl = (np.array([s[k] for s in S]) for k in ('dn', 'up', 'cl')); n = len(S); rng = np.random.default_rng(SEED); pick = rng.integers(0, n, (B, n)); half = np.arange(n) < n // 2
    e = {c: {sd: np.full(n, np.nan) for sd in ('put', 'call')} for c in ('H1', 'H2')}; seen = {c: [] for c in e}; base = {c: [] for c in e}
    for i, s in enumerate(S):
        oth = np.arange(n) != i
        for sd, dist in s['lines']:
            reach = (dn if sd == 'put' else up) >= dist; fin = np.abs((-cl if sd == 'put' else cl) - dist) < NEAR
            for c, h in (('H1', reach), ('H2', fin)): e[c][sd][i] = float(h[i]) - h[oth].mean(); seen[c].append(float(h[i])); base[c].append(h[oth].mean())
    R = {}
    def cell(stat, sides=None):
        est = stat(np.arange(n)); b = np.array([stat(k) for k in pick]); b = b[np.isfinite(b)]
        return dict(est=float(est), lo=float(np.percentile(b, 2.5)), hi=float(np.percentile(b, 97.5)), p=float(min(1, 2 * min((b <= 0).mean(), (b >= 0).mean()) + 2 / B)),
                    halves=[float(stat(np.flatnonzero(half))), float(stat(np.flatnonzero(~half)))], sides=sides)
    for c in e:
        M = np.stack([e[c]['put'], e[c]['call']]); R[c] = cell(lambda k, M=M: np.nanmean(M[:, k]), [float(np.nanmean(v)) for v in M]) | dict(seen=float(np.mean(seen[c])), usual=float(np.mean(base[c])), lines=len(seen[c]))
    ra = np.array([s['ratio'] for s in S]); ok = np.isfinite(ra)
    def rho(k): k = k[ok[k]]; return np.corrcoef(rankdata(ra[k]), rankdata(cl[k]))[0, 1]
    R['H3'] = cell(rho) | dict(sessions=int(ok.sum()))
    worst = 0
    for i, c in enumerate(sorted(R, key=lambda c: R[c]['p'])): worst = max(worst, R[c]['p'] * (3 - i)); R[c]['holm'] = min(1, worst)
    for c, r in R.items():
        sg = np.sign(MARK[c]); gates = dict(mark=bool(sg * r['est'] >= abs(MARK[c])), holm=r['holm'] < .05, halves=all(sg * h > 0 for h in r['halves']), **(dict(both_sides=all(s > 0 for s in r['sides'])) if r['sides'] else {}))
        out = r['hi'] < MARK[c] if sg > 0 else r['lo'] > MARK[c]
        r |= dict(pass_mark=MARK[c], gates=gates, verdict='VALIDATED' if all(gates.values()) else 'NULL' if out else 'UNDERPOWERED')
    return R

def fake(n, seed, pull=0., lean=0., touch=0.):   # random-walk days; pull: how often price finishes at one of the lines; touch: how often a line is touched whatever the day did; lean: puts heavy -> falls
    g = np.random.default_rng(seed); S = []
    for i in range(n):
        ratio = g.normal(); path = np.cumsum(g.normal(-lean * ratio / 390, 1 / np.sqrt(390), 390)); ls = [('put', g.uniform(.2, 1.2)), ('call', g.uniform(.2, 1.2))]
        if g.random() < pull: sd, x = ls[g.integers(2)]; path = path + np.linspace(0, (-x if sd == 'put' else x) - path[-1], 390)
        far = [max([e] + [x for sd, x in ls if sd == w and g.random() < touch]) for w, e in (('put', -path.min()), ('call', path.max()))]
        S.append(dict(day=str(i), dn=max(0, far[0]), up=max(0, far[1]), cl=path[-1], ratio=ratio, lines=ls, left=[]))
    return S

def selftest():
    bar = lambda c: (c + 1, c - 1, c); px = {k: bar(7000.) for k in range(540, 570)} | {k: bar(7000. - (k - 569) * .1) for k in range(570, 960)}
    m = dict(t=datetime(2027, 1, 4, 9, 20, tzinfo=NY).timestamp() * 1000, px=7055., iv=.15, ratio=2., put=dict(K=7035.), call=dict(K=7056.)); s, _ = session(dict(date='2027-01-04', m=m), px); u = .15 * np.sqrt(390 / 525600) * 7000
    assert s['lines'] == [('put', 20 / u)] and len(s['left']) == 1 and abs(s['dn'] - 40 / u) < 1e-9 and abs(s['cl'] + 39 / u) < 1e-9 and s['ratio'] == 1     # a put line 20 points down; a call line one point up is too near
    assert session(dict(date='x', m=m), {k: v for k, v in px.items() if k < 800})[0] is None
    a = score(fake(NEED, 1, touch=.5)); assert a['H1']['verdict'] == 'VALIDATED', a['H1']
    c = score(fake(NEED, 1, pull=.5)); assert c['H2']['verdict'] == 'VALIDATED', c['H2']
    b = score(fake(NEED, 2, lean=.8)); assert b['H3']['verdict'] == 'VALIDATED', b['H3']
    false = [c for k in range(40) for c, r in score(fake(NEED, 100 + k)).items() if r['verdict'] == 'VALIDATED']; assert len(false) <= 2, false
    print('selftest ok: planted effects found;', len(false), 'false passes in 120 cells with nothing planted')

def main():
    if '--selftest' in sys.argv: global B; B = 600; return selftest()
    if '--plumbing' in sys.argv:
        x = lines('2026-12-31')[0]; s, why = session(x, minutes(x['date'])); return print(x['date'], why or dict(distances_in_implied_moves=s['lines'], left_out=s['left']))
    S, missed = [], []
    L = [x for x in lines() if x['date'] < datetime.now(NY).strftime('%Y-%m-%d')]
    if len(L) < NEED: return print(f'{len(L)} of {NEED} sessions: no look yet, and nothing was scored')
    for x in L:
        s, why = session(x, minutes(x['date'])); S.append(s) if s else missed.append([x['date'], why])
        if len(S) == NEED: break
    if len(S) < NEED: return print(f'{len(S)} of {NEED} usable sessions ({len(missed)} without price): no look yet, and nothing was scored')
    f = OUT / 'results.json'
    if f.exists(): return print('the one look has been taken:', f)
    R = score(S); OUT.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(dict(id='open-strike-forward', seed=SEED, B=B, prereg='forge/OPEN_STRIKE_FORWARD_PREREG.md', first=S[0]['day'], last=S[-1]['day'], sessions=len(S), missed=missed, left_out=sum(len(s['left']) for s in S), cells=R), indent=1)); print(json.dumps(R, indent=1))

if __name__ == '__main__': main()
