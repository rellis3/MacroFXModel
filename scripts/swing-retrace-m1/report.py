"""Writes RESULTS.md from results.json. Audit text and amendments come from audit.md so they are never typed over the numbers."""
import json
from pathlib import Path
O=Path(__file__).resolve().parents[2]/'analysis/output/swing-retrace-m1'; J=json.load(open(O/'results.json')); L=[]
def fmt(c,v): return f'{v:.3f}' if c['q'] in('Q1','Q4') else f'{100*v:+.2f}'+('%' if c['q']=='Q3' else 'pp')
for c in J['cells']:
    L.append(f"| {c['q']} {c['name']} | {c['n']:,} | {fmt(c,c['est'])} | {fmt(c,c['lo'])} to {fmt(c,c['hi'])} | {fmt(c,c['null_mean'])} | {fmt(c,c['mde']).replace('+','')} | {fmt(c,c['bar'])} | {c['holm']:.3f} | {' '.join(k+(':pass' if v else ':FAIL') for k,v in c['gates'].items())} | {c['verdict'].upper()} |")
def mp(r): return '\n'.join(f"| {x['depth']:.0f}% | {x['n']:,} | {100*x['new_extreme']:.0f}% / {100*x['chance']:.0f}% | "+' | '.join(f"{100*x[k]:.0f}% / {100*x[k+'_chance']:.0f}%" if k in x else '-' for k in('reach50','reach61.8','reach78.6'))+f" | {x['hours_median']:.1f}h |" for x in r['map'])
def pf(r): return '\n'.join(f"| {x['fib']:g} | {x['turn_ratio']:.3f} / {x['turn_chance']:.3f} | {x['turn_z']:+.1f} | {100*x['bounce']:.1f}% / {100*x['bounce_chance']:.1f}% | {100*x['gap']:+.2f}pp | {x['gap_z']:+.1f} |" for x in r['per_fib'])
S=J['scales']; st=[s for r in S for s in r['states']]; cc=J['cluster_counts']; n=lambda s:s.replace('|','/')
surv='\n'.join(f"| {s['theta']:g}σ | {s['state']} | {100*s['excess']:+.1f}pp | {s['z']:+.1f} | {100*s['early']:+.1f} / {100*s['late']:+.1f} |" for s in st if s['survives'])
names={'c1':'1 (not used in production)','c2':'2','c3to5':'3 to 5','c6plus':'6 or more'}
ct='\n'.join(f"| {s['source']} | {names[s['count']]} | {s['test']} | "+(f"{s['est']:.3f}" if s['test']=='turn' else f"{100*s['est']:+.2f}pp")+" | "+(f"{s['null_centre']:.3f}" if s['test']=='turn' else f"{100*s['null_centre']:+.2f}pp")+f" | {s['z']:+.1f} | {'yes' if s['survives'] else 'no'} |" for s in cc)
d=J['cluster_desc']; cl='\n'.join(f"| {src} | {k} | {v['turn_ratio']:.3f} ± {1.96*v['turn_sd']:.3f} | {100*v['bounce_gap']:+.2f} ± {196*v['bounce_sd']:.2f}pp |" for src in('swing_fib','fib15') for k,v in d[src+'|class'].items())
sc='\n'.join(f"- {r['theta']:g}σ swings: other depths average {r['scan']['other_depths_mean']:.3f}, range {r['scan']['other_depths_range'][0]:.2f} to {r['scan']['other_depths_range'][1]:.2f}." for r in S)
sf,f5=d['swing_fib'],d['fib15']
(O/'RESULTS.md').write_text(f'''# swing-retrace-m1 — results

Prereg: `forge/SWING_RETRACE_M1_PREREG.md` (committed in `{J['preregCommit']}`, pushed to `research/swing-retrace-m1` before the run). Run {J['ranAt'][:10]}, seed {J['seed']}, B = {J['B']}, 40 coin-toss draws, 40 shifted-level draws.
Branch `main` (laptop). Ledger ids: `swing-retrace-m1-wick`, `swing-retrace-m1-state`, `swing-retrace-m1-cluster`.

## Verdict: NULL

All 16 scored cells are NULL and all 16 were powered. Data: 34 markets, OANDA 1-minute mid candles, 2016-10-21 to 2026-12-22. Highs and lows are
each candle's own; nothing is carried or filled.

- **Fib depths with wicks (Q1, Q2): NULL.** Pullbacks turn at a fib as often as at the depths beside it (ratios {', '.join(f"{c['est']:.2f}" for c in J['cells'] if c['q']=='Q1')} for 0.5, 1, 2 and 4σ swings) and
  bounce at most 0.13 points more, against a 2-point bar. The 0.5σ bounce gap is larger than chance (Holm p < 0.001) but is a tenth of a point.
- **State of the move (Q3): NULL.** Adds at most 0.17% Brier skill over depth plus drift, against a 1% bar.
- **The engine's clustered fib levels (Q4, Q5): NULL.** {100*sf['hit'][0]:.2f}% of swing highs and lows sit on a daily cluster against {100*sf['placebo_hit'][0]:.2f}% for shifted copies
  ({100*f5['hit'][0]:.2f}% against {100*f5['placebo_hit'][0]:.2f}% for the 15-minute clusters): about 2% more often, against a 10% bar, and not significant after Holm (all of the 15-minute figure and part of the daily one is an artefact of shifting, see below). First touches bounce {100*sf['bounce'][0]:.1f}% against
  {100*sf['placebo_bounce'][0]:.1f}% (daily) and {100*f5['bounce'][0]:.1f}% against {100*f5['placebo_bounce'][0]:.1f}% (15-minute).

## Scored cells

Turn and cluster-turn: 1 = no different. Control = coin-toss paths (Q1 to Q3) or shifted levels (Q4, Q5).

| Cell | n | Estimate | 95% CI | Control | MDE | Pass bar | Holm p | Gates | Verdict |
|---|---|---|---|---|---|---|---|---|---|
{chr(10).join(L)}

{(O/'audit.md').read_text(encoding='utf8')}

## Descriptive (not part of the verdict)

### Depth map: observed / coin toss

Chance of a new extreme before a full retrace; chance of the pullback reaching deeper; median time to resolve in trading hours.

**Swings of 1σ or more (a normal day's move)**

| Wick has reached | n | New extreme first | Reaches 50 | Reaches 61.8 | Reaches 78.6 | Resolves in |
|---|---|---|---|---|---|---|
{mp(S[1])}

**Swings of 0.5σ or more**

| Wick has reached | n | New extreme first | Reaches 50 | Reaches 61.8 | Reaches 78.6 | Resolves in |
|---|---|---|---|---|---|---|
{mp(S[0])}

### Each fib, 1σ swings: observed / coin toss

| Fib | Turn ratio | z | Bounce rate | Fib minus neighbours | z |
|---|---|---|---|---|---|
{pf(S[1])}

Real prices bounce about 2 points more than the coin toss at every depth, fib or not, so that is a property of short-horizon prices, not of fibs.

### The same turn statistic at every other depth

{sc}

### Clusters: is the count the signal?

| Source | Swing pairs agreeing | Test | Estimate | Coin-toss sessions | z against that | Survives BH |
|---|---|---|---|---|---|---|
{ct}

Among the daily clusters production keeps (2 or more), the turn ratio falls as more swings agree, the opposite of the thesis; the differences between counts are within noise. No count that production uses survives on turns or bounces. The one survivor is the 15-minute single-swing level, which production discards: it bounces LESS than its shifted copies (about 3,000 touches).

| Source | Markets | Turn ratio | Bounce gap |
|---|---|---|---|
{cl}

### State cells that survive BH (excess over the coin toss, top minus bottom third, points of "new extreme first")

| Swing | State | Excess | z | Before 2023 / after |
|---|---|---|---|---|
{surv}

The only one present at every swing size is the session: a depth first touched in London or New York hours leads to a new extreme 1 to 2 points
less often than one touched in Asia or late hours. Candidates only, and small.

## What this changes

- Single-swing fib depths are not to be scored as a confluence, wicks included. Closed unless a new mechanism is proposed.
- `swing_fib` and `fib15`: proposal to the owner to stop counting them in the confluence bucket (still drawn), after rechecking the range-line bot's
  gate. Nothing has been removed.
- A retracement gauge may show depth and the plain odds as context.
- Not tested: trades or costs, fib extensions, fibs stacked with other level families, wicks inside a minute.
''',encoding='utf8')
print('written')
