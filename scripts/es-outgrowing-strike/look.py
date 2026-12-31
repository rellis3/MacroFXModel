import json,os,numpy as np,pandas as pd,psutil
from scipy.stats import norm
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
L=os.environ['LOCALAPPDATA'].replace('\\','/'); S=L+'/MacroFXModel/es_options/'
rng=np.random.default_rng(20261231)
# ---- A: 30 Dec from our own recording
rows=[json.loads(x) for x in open(L+'/MacroFX/fop_minute/ES/2026-12-30.jsonl')]
print('A 30 Dec, ES strikes, volume x gamma; market time = stamp - 10 min')
first=None
for l in rows:
    t=pd.Timestamp(l['t']).tz_convert('America/New_York')-pd.Timedelta(minutes=10)
    g={}
    for r in l['rows']: g[(r[0][-9],int(r[0][-8:])/1000)]=r[4]*r[7]*100*l['spot']**2*.01*.5
    c=sum(v for k,v in g.items() if k[0]=='C');p=sum(v for k,v in g.items() if k[0]=='P')
    if c>0 and p/c>=2 and first is None: first=t; print('FIRST 2x',t.strftime('%H:%M'),l['spot'])
    if t.minute%20==0:
        top=sorted(((v,k[1]) for k,v in g.items() if k[0]=='P'),reverse=True)[:3]
        print(t.strftime('%H:%M'),l['spot'],'put/call %.2f'%(p/c if c else 0),'top put strikes',[k for _,k in top])
# ---- B: 124 days
T=pd.read_parquet(S+'strike_minutes.parquet');T['v']=T.buy+T.sell;T['K']=T.K.astype(float)
Q=pd.read_csv(S+'size_features.csv').set_index(['day','slot']);px=json.load(open(S+'spx_m1.json'))
def minute(d):
    t=pd.to_datetime([a for a,_ in px[d]],unit='s',utc=True).tz_convert('America/New_York');s=pd.Series([c for _,c in px[d]],index=t.hour*60+t.minute)
    return s[~s.index.duplicated(keep='last')].reindex(range(565,960)).ffill()
days=[d for d in sorted(T.day.unique()) if d in px];P={d:minute(d) for d in days};D=dict(tuple(T.groupby('day')))
ext={}  # (slot)-> down/up excursions in implied-move units
for (d,e),q in Q.iterrows():
    if d not in P or not np.isfinite(q.implied): continue
    p0=P[d][e-1];u=q.implied*p0;f=P[d].loc[e:959];ext[(d,e)]=((p0-f.min())/u,(f.max()-p0)/u,(p0-f.iloc[-1])/u)
ev=[]
for (d,e),(dn,up,cl) in ext.items():
    q=Q.loc[(d,e)];F=P[d][e-1]+q.basis;u=q.implied*P[d][e-1]
    if not np.isfinite(F): continue
    z=D[d];z=z[z.m<e];vt=q.atm_iv*np.sqrt((960-e)/(365*1440))
    gam=lambda K:norm.pdf(np.log(F/K)/vt+vt/2)/(F*vt)
    for side in 'PC':
        s=z[z.cp==side];cum=s.groupby('K').v.sum();rec=s[s.m>=e-30].groupby('K').v.sum()
        G=cum*gam(cum.index.values);R=rec*gam(rec.index.values)
        if G.empty or R.empty: continue
        wall=G.idxmax();sg=1 if side=='P' else -1
        dist=pd.Series(sg*(F-R.index.values)/u,index=R.index);old=(G-R.reindex(G.index).fillna(0)).reindex(R.index)
        rate=R/old.replace(0,np.nan);wr=rate.get(wall,np.nan)
        ok=(dist>.15)&(dist<1.2)&(sg*(wall-R.index.values)>0)&(rate>wr)      # beyond the wall and growing faster than it
        n=int(ok.sum())
        if not n: continue
        K=R[ok].idxmax();ev.append(dict(day=d,slot=e,side=side,n=n,dist=dist[K],hit=(dn if side=='P' else up)>=dist[K],pc=q.putcall,close=cl if side=='P' else -cl))
E=pd.DataFrame(ev)
i=1
def base(r):
    a=[x[0 if r.side=='P' else 1] for (d,e),x in ext.items() if e==r.slot and d!=r.day];return np.mean(np.array(a)>=r.dist)
E['base']=E.apply(base,axis=1)
def boot(z,col):
    g=[x[col].values for _,x in z.groupby('day')];b=[np.concatenate([g[j] for j in rng.integers(0,len(g),len(g))]).mean() for _ in range(2000)];return np.percentile(b,[2.5,97.5])
E['ex']=E.hit.astype(float)-E.base
print('checkpoints',len(ext),'days',len({d for d,_ in ext}))
def show(n,z):
    a=boot(z,'ex');b=boot(z,'close');print(f'{n}: n {len(z)} days {z.day.nunique()} flagged strikes per time {z.n.mean():.1f} reached {z.hit.mean():.3f} usual {z.base.mean():.3f} diff {z.ex.mean():+.3f} [{a[0]:+.3f},{a[1]:+.3f}] close drift toward {z.close.mean():+.3f} [{b[0]:+.3f},{b[1]:+.3f}]')
show('all',E);show('puts below',E[E.side=='P']);show('calls above',E[E.side=='C'])
show('puts below & puts>=2x',E[(E.side=='P')&(E.pc>=1)]);show('calls above & calls>=2x',E[(E.side=='C')&(E.pc<=-1)])
show('puts & puts>=1.5x',E[(E.side=='P')&(E.pc>=np.log2(1.5))])
E.to_csv('events.csv',index=False)
# ---- C: "turned within 3 points of the level"
lo=np.array([P[d].loc[570:959].min() for d in days]);hi=np.array([P[d].loc[570:959].max() for d in days])
nr=lambda x:np.abs(x-np.round(x/25)*25)<3
print('C low near a 25 %.3f high %.3f either %.3f'%(nr(lo).mean(),nr(hi).mean(),(nr(lo)|nr(hi)).mean()),'days',len(days))
e=(nr(lo)|nr(hi));print('runs of 3 consecutive days',np.mean([e[i:i+3].all() for i in range(len(e)-2)]))
print('25s crossed on days with range>=90:',[(d,int(np.floor(h/25)-np.floor(l/25))) for d,h,l in zip(days,hi,lo) if h-l>=90][:20])
