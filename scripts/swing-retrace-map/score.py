"""Registered scoring for swing-retrace-map. Gates: forge/SWING_RETRACE_MAP_PREREG.md section 4."""
import sys,json,subprocess,datetime
from concurrent.futures import ProcessPoolExecutor
from math import erfc,sqrt
sys.path.insert(0,__file__.rsplit('/',1)[0]); from lib import *
B=2000; OUT=ROOT/'analysis/output/swing-retrace-map'
BARS={'turn':{1.:1.06,2.:1.16,4.:1.21},'bounce':{1.:.02,2.:.02,4.:.02},'skill':{1.:.01,2.:.01,4.:.01}}
STATE={'leg size (sigma)':'size','leg speed':'speed','pullback time / leg time':'tratio','momentum into level (1h)':'mom','pullback speed':'pbspeed',
       '20-day trend with the leg':'trend','short vol / long vol':'vr'}
def boot(num,den,mon,rng):
    """month-cluster bootstrap weights shared by every market. num/den: (rows,k) -> per-month sums, then resampled."""
    u,ix=np.unique(mon,return_inverse=True)
    f=lambda a:np.stack([np.bincount(ix,a[:,k],len(u)) for k in range(a.shape[1])],1)
    W=rng.multinomial(len(u),np.ones(len(u))/len(u),B); return W@f(num),W@f(den)
def one(th):
    i=THETAS.index(th); N=np.load(OUT/'null_draws.npy')[:,i]; rng=np.random.default_rng([SEED,int(th)])
    E,fr,D=allrun(th); E['m']=E.t.dt.year*12+E.t.dt.month; ok=(E.resumed>=0).to_numpy(); early=(E.t<SPLIT).to_numpy()
    res={'theta':th,'n':int(ok.sum()),'unresolved':int((~ok).sum()),'months':int(E.m.nunique())}; cells=[]
    # Q1
    e=E[ok]; m=e.maxd.to_numpy(); lo=[];ob=[]
    cols=[]
    for f in FIBS:
        g=lambda a:(m>=a).astype(float)
        cols+= [g(f-1.5),g(f-1.5)-g(f+1.5),g(f-5),g(f-5)-g(f-2),g(f+2),g(f+2)-g(f+5)]
    C=np.column_stack(cols)
    def ratio(S):
        S=S.reshape(-1,6,6); O=S[:,:,1]; X=S[:,:,0]*(S[:,:,3]/S[:,:,2]+S[:,:,5]/S[:,:,4])/2; return O.sum(1)/X.sum(1),O/X
    est,per=ratio(C.sum(0)[None]); bs,pb=ratio(boot(C,C[:,:1],e.m,rng)[0]); 
    h=[ratio(C[k].sum(0)[None])[0][0] for k in (early[ok],~early[ok])]
    def cell(name,est,bsv,nullv,bar,ref,halves,n):
        nm=nullv.mean(); se=max(bsv.std(),nullv.std()); z=(est-nm)/se
        return {'name':name,'n':n,'est':est,'lo':est-1.96*se,'hi':est+1.96*se,'null_mean':nm,'null_sd':nullv.std(),'boot_sd':bsv.std(),'null_pct':float((nullv<est).mean()*100),
                'mde':3.6*se,'bar':bar,'ref':ref,'z':z,'p':erfc(abs(z)/sqrt(2)),'halves':halves}
    cells.append(cell(f'turn-{th:g}',est[0],bs,N[:,1],BARS['turn'][th],1.,h,int(ok.sum())))
    res['turn_per_fib']=[{'fib':f,'ratio':per[0,k],'z':(per[0,k]-N[:,8+k].mean())/max(pb[:,k].std(),N[:,8+k].std())} for k,f in enumerate(FIBS)]
    # Q2
    v=np.where(fr<0,np.nan,fr); w=np.isfinite(v).astype(float); v0=np.nan_to_num(v); iz=[k*5+2 for k in range(6)]; fl=[[k*5+q for q in (0,1,3,4)] for k in range(6)]
    def gap(n,d):
        r=n/d; return np.stack([r[:,iz[k]]-r[:,fl[k]].mean(1) for k in range(6)],1)
    g=gap(v0.sum(0)[None],w.sum(0)[None])[0]; gb=gap(*boot(v0,w,E.m,rng)); h=[gap(v0[k].sum(0)[None],w[k].sum(0)[None]).mean() for k in (early,~early)]
    cells.append(cell(f'bounce-{th:g}',g.mean(),gb.mean(1),N[:,4],BARS['bounce'][th],0.,h,int(w[:,iz].sum())))
    lv=(v0.sum(0)/w.sum(0))[iz]
    res['bounce_per_fib']=[{'fib':f,'bounce':lv[k],'chance':N[:,20+k].mean(),'gap':g[k],'z':(g[k]-N[:,14+k].mean())/max(gb[:,k].std(),N[:,14+k].std())} for k,f in enumerate(FIBS)]
    # Q3
    T,B2=skill(D); T['m']=T.t.dt.year*12+T.t.dt.month
    sk=lambda a,b:1-a/b
    n_,d_=boot(T[['b2']].to_numpy(),T[['b0','b1']].to_numpy(),T.m,rng)
    mid=T.t<pd.Timestamp('2024-11-01'); h=[sk(T.b2[k].mean(),T.b1[k].mean()) for k in (mid,~mid)]
    cells.append(cell(f'skill-{th:g}',sk(T.b2.mean(),T.b1.mean()),sk(n_[:,0],d_[:,1]),N[:,6],BARS['skill'][th],0.,h,len(T)))
    res['skill_vs_geometry']={'est':sk(T.b2.mean(),T.b0.mean()),'sd':sk(n_[:,0],d_[:,0]).std(),'months':int(T.m.nunique())}
    qs=pd.qcut(T.p2-T.p0,10,labels=False); res['calib_gap_deciles']=[{'model_minus_geometry':float((T.p2-T.p0)[qs==q].mean()),'actual_minus_geometry':float((T.y-T.p0)[qs==q].mean()),'n':int((qs==q).sum())} for q in range(10)]
    # RAW gaps against zero: biased by M15 overshoot, superseded by state_null.py (Amendment A1). top minus bottom tercile (cut on pre-2023 rows) of resume minus (1-depth)
    D=D[np.isfinite(D[['trend','vr','mom','speed']]).all(axis=1)].copy(); D['m']=D.t.dt.year*12+D.t.dt.month; D['ex']=D.y-(1-D.dep/100)
    ea=(D.t<SPLIT).to_numpy(); st=[]
    def tb(mt,mb,nm):
        num=np.column_stack([D.ex*mt,D.ex*mb]); den=np.column_stack([mt,mb]).astype(float)
        f=lambda k:num[k].sum(0)/den[k].sum(0); a=f(slice(None)); n_,d_=boot(num,den,D.m,rng); bb=n_/d_; s=(bb[:,0]-bb[:,1]).std(); z=(a[0]-a[1])/s
        q=[np.subtract(*f(k)) for k in (ea,~ea)]
        st.append({'theta':th,'state':nm,'top':a[0],'bottom':a[1],'gap':a[0]-a[1],'se':s,'z':z,'p':erfc(abs(z)/sqrt(2)),'early':q[0],'late':q[1]})
    for nm,c in STATE.items():
        l,u=D[c][ea].quantile([1/3,2/3]); tb((D[c]>=u).to_numpy(),(D[c]<=l).to_numpy(),nm)
    hr=D.hour.to_numpy(); tb((hr>=7)&(hr<21),(hr<7)|(hr>=21),'London+NY vs Asia+late'); tb((D.up==1).to_numpy(),(D.up==-1).to_numpy(),'up legs vs down legs')
    res['states']=st
    # descriptive map
    s=np.sort(m); res['survival']={str(x):float((m>=x).mean()) for x in range(5,101,5)}
    tab=[]
    for x in DEC:
        k=D[D.x==x]; tab.append({'depth':x,'n':len(k),'mean_dep':k.dep.mean(),'resume':k.y.mean(),'chance':(1-k.dep/100).mean(),'further_med':(k.maxd-k.dep).clip(lower=0).median(),
          'hours_med':k.wait.median()/4,'hours_p90':k.wait.quantile(.9)/4,**{f'reach{r}':float((k.maxd>=r).mean()) for r in (50,61.8,78.6,100) if r>x}})
    res['map']=tab
    c=D[D.x==40]; res['by_market']=[{'inst':a,'n':len(b),'resume':b.y.mean(),'chance':(1-b.dep/100).mean()} for a,b in c.groupby('inst')]
    return res,cells
if __name__=='__main__':
    with ProcessPoolExecutor(3) as ex: R=list(ex.map(one,THETAS))
    cells=[c for r in R for c in r[1]]
    o=sorted(cells,key=lambda c:c['p']); run=0
    for k,c in enumerate(o): run=max(run,min(1,c['p']*(len(o)-k))); c['holm']=run
    for c in cells:
        g=c['gates']={'holm':c['holm']<.05,'above_chance':c['est']>c['null_mean'],'bar':c['est']>=c['bar'],'halves':all(x>c['null_mean'] for x in c['halves'])}
        c['verdict']='validated' if all(g.values()) else 'null' if c['hi']<c['bar'] and c['mde']<=c['bar']-c['ref'] else 'underpowered'   # prereg 5: MDE above the bar can never be a null
    st=[s for r in R for s in r[0]['states']]; o=sorted(st,key=lambda s:s['p']); kmax=max([k+1 for k,s in enumerate(o) if s['p']<=.10*(k+1)/len(o)],default=0)
    for k,s in enumerate(o): s['bh']=k<kmax; s['survives']=bool(s['bh'] and s['early']*s['late']>0)
    v=[c['verdict'] for c in cells]
    J={'id':'swing-retrace-map','ranAt':datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),'seed':SEED,'B':B,'prereg':'forge/SWING_RETRACE_MAP_PREREG.md',
       'preregCommit':subprocess.check_output(['git','log','--diff-filter=A','--format=%h','--','forge/SWING_RETRACE_MAP_PREREG.md'],cwd=ROOT,text=True).strip(),
       'branch':'claude/wizardly-planck-k5hz53','dataEnd':str(CUT),'cells':cells,'scales':[r[0] for r in R]}
    (OUT/'results.json').write_text(json.dumps(J,indent=1,default=lambda x:x.item()))
    for c in cells: print(c['name'],*(f"{k}={c[k]:.4g}" for k in ('n','est','lo','hi','null_mean','null_sd','boot_sd','null_pct','mde','bar','holm')),'halves',np.round(c['halves'],4),c['gates'],c['verdict'])
