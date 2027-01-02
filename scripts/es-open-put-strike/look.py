import json,os,numpy as np,pandas as pd,psutil
from scipy.stats import norm
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
S=os.environ['LOCALAPPDATA'].replace('\\','/')+'/MacroFXModel/es_options/'
rng=np.random.default_rng(20270101)
T=pd.read_parquet(S+'strike_minutes.parquet');T['v']=T.buy.astype(float)+T.sell;T['K']=T.K.astype(float)
Q=pd.read_csv(S+'size_features.csv').set_index(['day','slot']);px=json.load(open(S+'spx_m1.json'))
def minute(d):
    t=pd.to_datetime([a for a,_ in px[d]],unit='s',utc=True).tz_convert('America/New_York');s=pd.Series([c for _,c in px[d]],index=t.hour*60+t.minute)
    return s[~s.index.duplicated(keep='last')].reindex(range(565,960)).ffill()
days=[d for d in sorted(T.day.unique()) if d in px];P={d:minute(d) for d in days};D=dict(tuple(T.groupby('day')))
print('slots',sorted(Q.index.get_level_values(1).unique()),'days',len(days))
X={}
for (d,e),q in Q.iterrows():
    if d not in P or not np.isfinite(q.implied): continue
    p0=P[d][e-1];u=q.implied*p0;f=P[d].loc[e:959]
    if np.isfinite(p0) and u>0: X[(d,e)]=dict(p0=p0,u=u,dn=(p0-f.min())/u,up=(f.max()-p0)/u,cl=(f.iloc[-1]-p0)/u,mv=(p0-P[d].loc[570:].dropna().iloc[0])/u,q=q)
ev=[]
for (d,e),x in X.items():
    q=x['q'];F=x['p0']+q.basis
    if not np.isfinite(F): continue
    z=D[d];z=z[z.m<e];vt=q.atm_iv*np.sqrt((960-e)/(365*1440))
    gam=lambda K:norm.pdf(np.log(F/K)/vt+vt/2)/(F*vt)
    for side in 'PC':
        c=z[z.cp==side].groupby('K').v.sum()
        if c.empty: continue
        for how,G in (('gamma',c*gam(c.index.values)),('contracts',c)):
            K=G.idxmax();sg=1 if side=='P' else -1;dist=sg*(F-K)/x['u']
            if not .15<dist<1.5: continue
            others=[y for (a,b),y in X.items() if b==e and a!=d]
            reach=lambda y:(y['dn'] if side=='P' else y['up'])>=dist
            end=lambda y:abs(-sg*y['cl']-dist)<.25
            hit=reach(x)
            ev.append(dict(day=d,slot=e,side=side,how=how,dist=dist,hit=hit,hb=np.mean([reach(y) for y in others]),pin=end(x),pb=np.mean([end(y) for y in others]),
              thru=(-sg*x['cl']>dist) if hit else np.nan,tb=np.mean([-sg*y['cl']>dist for y in others if reach(y)] or [np.nan])))
E=pd.DataFrame(ev)
def ci(z,f):
    g=[w for _,w in z.groupby('day')];b=[f(pd.concat([g[j] for j in rng.integers(0,len(g),len(g))])) for _ in range(1000)];return np.nanpercentile(b,[2.5,97.5])
for how in ('gamma','contracts'):
  for side in 'PC':
    z=E[(E.how==how)&(E.side==side)]
    if z.day.nunique()<10: print(how,side,'n',len(z));continue
    for a,b,n in (('hit','hb','reached'),('pin','pb','closed near it'),('thru','tb','closed beyond once reached')):
        w=z.dropna(subset=[a,b]).copy();w['e']=w[a].astype(float)-w[b];lo,hi=ci(w,lambda q:q.e.mean())
        print(f'{how:9} {side} {n:27} times {len(w):4} days {w.day.nunique():3} seen {w[a].astype(float).mean():.3f} same distance other days {w[b].mean():.3f} diff {w.e.mean():+.3f} [{lo:+.3f},{hi:+.3f}]')
A=pd.DataFrame([dict(day=d,slot=e,mv=x['mv'],cl=x['cl'],pc=x['q'].putcall) for (d,e),x in X.items()]).dropna()
for e,z in A.groupby('slot'):
    print('slot %d:%02d'%divmod(e,60),'n',len(z),'move so far v rest of day corr %.2f'%z.mv.corr(z.cl,method='spearman'),'| put/call v rest corr %.2f'%z.pc.corr(z.cl,method='spearman'))
for n,w in (('puts>=2x calls',A[A.pc>=1]),('puts>=1.5x',A[A.pc>=np.log2(1.5)]),('same and price already down',A[(A.pc>=np.log2(1.5))&(A.mv<0)]),('already down >0.5 implied',A[A.mv<-.5]),('already up >0.5 implied',A[A.mv>.5]),('all',A)):
    if w.day.nunique()<5: print(n,len(w));continue
    w=w.copy();lo,hi=ci(w,lambda q:(q.cl<0).mean());print(n,'times',len(w),'days',w.day.nunique(),'fell from there to close %.3f [%.3f,%.3f]'%((w.cl<0).mean(),lo,hi),'mean %.2f'%w.cl.mean())
