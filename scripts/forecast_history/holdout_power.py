"""Can the sealed range test pass? Share of past windows that meet each condition of Amendment H1. Data to 2026-08-20 only; opens nothing sealed.
Chosen line = its walk-forward persistence form (lines_B, no implied vol). Results: analysis/output/holdout/POWER.md

    PYTHONPATH=. python scripts/forecast_history/holdout_power.py [sessions per window, default 93]
"""
import sys,glob; sys.path.insert(0,'scripts/forecast_history'); sys.path.insert(0,'.')
import numpy as np,pandas as pd,how_much as M
Q=['hl','oh','ol'];R={'p50':.5,'p75':.75,'p90':.9}
P=pd.concat([pd.read_csv(f,usecols=['inst','date','oos','live_sig_used','live_sig_daily']+[f'live_{q}_{r}' for q in Q for r in R]+['r_'+q for q in Q]) for f in glob.glob('analysis/output/forecast_history/*.csv')])
P=P[P.date<='2026-08-21'].sort_values(['inst','date'])
P['reg']=np.log(P.live_sig_daily/P.groupby('inst').live_sig_daily.transform(lambda s:s.shift(1).rolling(250,min_periods=120).median()))
X=M.load(); X=X[['inst','date','klass','up','dn']].merge(P,on=['inst','date']).merge(pd.read_csv('analysis/output/forecast_fix/live_variant/lines_B.csv').drop(columns='fold'),on=['inst','date'])
def pb(y,f,t): return np.maximum(t*(y-f),(t-1)*(y-f))
for n,p in(('C','B_'),('P','live_')): X['l'+n]=sum(pb(X['r_'+q],X[f'{p}{q}_{r}'],t) for q in Q for r,t in R.items())/9/X.live_sig_used
X=X.dropna(subset=['lC','lP','reg']); lim={'fx_crosses':(.55,.55),'fx_majors':(.6,.6),'gold':(.6,.55),'indices':(.55,.55)}
X['L']=(X.dn>X.klass.map(lambda k:lim[k][0]))*1.; X['S']=(X.up>X.klass.map(lambda k:lim[k][1]))*1.
X['g']=np.where(X.reg<-.13062,0,np.where(X.reg>.07411,2,1)); X['eC']=(X.r_hl>X.B_hl_p75)*1.; X['eP']=(X.r_hl>X.live_hl_p75)*1.
days=np.sort(X.date.unique()); X['i']=np.searchsorted(days,X.date); N=int(sys.argv[1]) if len(sys.argv)>1 else 93; rng=np.random.default_rng(1)
def boot(n,B=400,b=5):
    W=np.zeros((B,n)); 
    for k in range(B):
        i=rng.integers(n)
        for t in range(n):
            if t and rng.random()<1/b: i=rng.integers(n)
            W[k,i]+=1; i=(i+1)%n
    return W
W=boot(N); out=[]
print('all rows',len(X),'ratio',X.groupby('i').lC.mean().sum()/X.groupby('i').lP.mean().sum())
for a in range(0,len(days)-N,5):
    w=X[(X.i>=a)&(X.i<a+N)]; d=w.i.values-a
    c=w.groupby('i').lC.mean().values;p=w.groupby('i').lP.mean().values; r=(W@c)/(W@p); hi=np.quantile(r,.975)
    g=w.groupby('g')[['eC','eP']].mean().sub(.25).abs().max(); cl={k:(h.groupby('i').lC.mean().sum()/h.groupby('i').lP.mean().sum()) for k,h in w.groupby('klass')}
    sh=[];lo=[]
    for k,h in w.groupby('klass'):
        den=np.bincount(h.i-a,minlength=N)
        for s in'LS': num=np.bincount(h.i-a,weights=h[s],minlength=N); sh.append(num.sum()/den.sum()); lo.append(np.quantile((W@num)/np.maximum(W@den,1),.025))
    out.append(dict(point=c.sum()/p.sum()<1,c1=hi<1,c2=g.eC<g.eP,c3=max(cl.values())<=1.005,c4=max(sh)<=.05,c4lo=max(lo)<=.05,ratio=c.sum()/p.sum(),start=days[a]))
O=pd.DataFrame(out); print(len(O),'windows'); print(O[['point','c1','c2','c3','c4','c4lo']].mean().round(3).to_string())
print('PASS as written',(O.c1&O.c2&O.c3&O.c4).mean().round(3),'| without 4',(O.c1&O.c2&O.c3).mean().round(3),'| 4 as interval',(O.c1&O.c2&O.c3&O.c4lo).mean().round(3)); print(O.ratio.describe().round(4).to_string())
