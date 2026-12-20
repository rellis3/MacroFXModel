"""Score the paper straddle books (forge/STRADDLE_PAPER_PREREG.md). Reads %LOCALAPPDATA%/MacroFX/straddle_paper/trades.jsonl.
Books: every checkpoint (benchmark), signal (p >= 0.30), traded (signal + not dear). Per trade P&L % of entry (ask in, bid out).
Day bootstrap 2000 for each book's mean and for traded minus every-checkpoint. Writes score.json beside the logs.
    python score.py
"""
import json, os
from pathlib import Path
import numpy as np

DIR = Path(os.environ.get('LOCALAPPDATA', str(Path.home()))) / 'MacroFX' / 'straddle_paper'
rng = np.random.default_rng(20261214)
T = [json.loads(l) for l in open(DIR / 'trades.jsonl', encoding='utf-8')] if (DIR / 'trades.jsonl').exists() else []
T = [t for t in T if t.get('status') == 'closed' and not t.get('exit_late')]   # late exits (bot/gateway down) are not scored
days = sorted({t['session'] for t in T})
books = {'every checkpoint': lambda t: True, 'signal p>=0.30': lambda t: t['signal'], 'traded (signal + not dear)': lambda t: t['traded']}


def boot(sel_a, sel_b=None):
    if not days:
        return None
    D = {d: i for i, d in enumerate(days)}
    def means(idx):
        a = [t['pnl_pct'] for t in T if D[t['session']] in idx and sel_a(t)]
        if sel_b is None:
            return np.mean(a) if a else np.nan
        b = [t['pnl_pct'] for t in T if D[t['session']] in idx and sel_b(t)]
        return (np.mean(a) - np.mean(b)) if a and b else np.nan
    full = means(set(range(len(days))))
    bs = [means(set(rng.integers(0, len(days), len(days)))) for _ in range(2000)]
    bs = [x for x in bs if np.isfinite(x)]
    return {'mean': round(float(full), 2), 'ci': [round(float(np.percentile(bs, 2.5)), 2), round(float(np.percentile(bs, 97.5)), 2)] if bs else None}


out = {'trades': len(T), 'days': len(days), 'books': {}}
for name, f in books.items():
    sel = [t for t in T if f(t)]
    out['books'][name] = {'n': len(sel), 'usd': round(sum(t['pnl_usd'] for t in sel), 2), 'pct': boot(f),
                          'exits': {w: sum(t['exit_why'] == w for t in sel) for w in ('time', 'stop', 'target')}}
out['traded minus every checkpoint'] = boot(books['traded (signal + not dear)'], books['every checkpoint'])
n = out['books']['traded (signal + not dear)']['n']
out['status'] = 'UNDERPOWERED until 150 traded trades' if n < 150 else 'judge per the prereg'
(DIR / 'score.json').write_text(json.dumps(out, indent=1), encoding='utf-8')
print(json.dumps(out, indent=1))
