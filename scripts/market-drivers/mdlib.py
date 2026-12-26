"""market-drivers: does a market's own driver (oil for the Canadian dollar, real yields for gold ...) explain more of its same-day moves than the
generic three, on sessions the fit has not seen? Prereg: forge/MARKET_DRIVERS_PREREG.md. Builds on scripts/snr-state/lib.py (same bars, same three drivers)."""
import sys, json; from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'snr-state'))
import numpy as np, pandas as pd, lib as S
ROOT = S.ROOT; OUT = ROOT/'analysis/output/market-drivers'; SEED, B, FIT, NEXT, BLOCK, DRAWS = 20261226, 2000, 63, 21, 6, 200
# market: (candidate, the driver it replaces or None = added, held-out markets for the same idea)
CELLS = {
  'USDCAD': ('oil', None, 'AUDCAD CADCHF CADJPY EURCAD GBPCAD NZDCAD'.split()),
  'AUDUSD': ('copper', None, 'AUDCAD AUDCHF AUDJPY EURAUD GBPAUD'.split()),
  'NZDUSD': ('copper', None, 'EURNZD GBPNZD NZDCAD NZDJPY'.split()),
  'GOLD': ('real10', None, ['SILVER']),
  'NQ': ('real10', None, 'SPX500 US30 US2000'.split()),
  'USDJPY': ('vix', None, 'AUDJPY CADJPY EURJPY GBPJPY NZDJPY'.split()),
  'USDCHF': ('vix', None, 'AUDCHF CADCHF EURCHF GBPCHF'.split()),
}
def level(name):
    if name in ('oil', 'copper'): return S.dl(dict(oil='WTI', copper='COPPER')[name]).cumsum()
    if name == 'vix': d = pd.read_parquet(ROOT/'features/vix.parquet'); return np.log(pd.Series(d.value.to_numpy(float), pd.to_datetime(d.date)))
    d = pd.read_csv(ROOT/'analysis/output/cot-crowding-programme/macro_DFII10.csv'); return pd.Series(pd.to_numeric(d.iloc[:, 1], errors='coerce').to_numpy(), pd.to_datetime(d.iloc[:, 0])).dropna()
def table(sym, cand):
    """y, the generic three, then the candidate, on days every input exists; a day with one missing is carried into the next, as in snr-state."""
    D = S.drivers(sym); L = pd.concat([D.cumsum(), level(cand).rename('cand')], axis=1, sort=True).loc[D.index[0]:D.index[-1]].dropna(); X = L.diff(); g = L.index.to_series().diff().dt.days; return X[g <= 7].dropna()
def fake(T, rng):
    """The candidate with its overlap with the generic three kept and everything of its own moved to other days."""
    A = np.c_[np.ones(len(T)), T.iloc[:, 1:-1]]; c = T.cand.to_numpy(); f = A @ np.linalg.lstsq(A, c, rcond=None)[0]; T = T.copy(); T['cand'] = f + rng.permutation(c - f); return T
def score(T, swap):
    """Fit both sets on 63 sessions, score the next 21 with the coefficients held. One row per 21-session window: errors in units of the fit window's variance."""
    old = [c for c in T.columns[1:-1]]; new = [c for c in old if c != swap] + ['cand']; y = T.iloc[:, 0].to_numpy(); O, N = (np.c_[np.ones(len(T)), T[k]] for k in (old, new)); r = []
    for i in range(FIT, len(T) - NEXT + 1, NEXT):
        a, b = slice(i - FIT, i), slice(i, i + NEXT); v = y[a].var(); e = [((y[b] - X[b] @ np.linalg.lstsq(X[a]/1, y[a], rcond=None)[0])**2).sum()/v for X in (O, N)]; r.append((T.index[i], *e, ((y[b] - y[a].mean())**2).sum()/v))
    return pd.DataFrame(r, columns=['t', 'old', 'new', 'tot']).set_index('t')
gain = lambda w: float((w.old - w.new).sum()/w.tot.sum())               # share of movement, 0.02 = 2 points more explained on unseen sessions
def boot(w, rng):
    G = np.c_[w.old - w.new, w.tot]; n = len(G); C = np.r_[np.zeros((1, 2)), np.r_[G, G[:BLOCK]].cumsum(0)]; i = rng.integers(0, n, (B, int(np.ceil(n/BLOCK)))); s = (C[i + BLOCK] - C[i]).sum(1); return s[:, 0]/s[:, 1]
