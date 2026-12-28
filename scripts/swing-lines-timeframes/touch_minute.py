import sys; sys.path.insert(0,'scripts/swing-lines-timeframes'); from lib import *
def one(a,sym,tf,lab):
    bk=buckets(a['t']); sig=daily_state(a)[0]; R,Sg,F=table(a,tf,'sr',bk,sig); tc,bn,fl,ag,mx=F; c=np.cumsum(np.bincount(candles(a['h'],a['l'],bk[tf])[0][1:],minlength=len(a['h'])))
    o=[]
    for z in range(5):
        w=(tc[:,z]==1)&(bn[:,z]>=0); q=np.where(w)[0]; j=R[q,0].astype(int)+ag[q,z]; s=R[q,1]; V=R[q,2]+s*OFF[z]*Sg[q]
        x=np.where(s>0,a['h'][j]-V,V-a['l'][j])/Sg[q]; dead=x>=B; cl=(a['c'][j]-V)*s/Sg[q]
        # honest: position taken at the touch minute's close, first to reach +-0.10 from THAT price
        r=np.full(len(q),np.nan)
        for i in range(len(q)):
            k=j[i]+1; p=a['c'][j[i]]; d=B*Sg[q[i]]; e=min(k+20000,len(a['h']))
            up=np.argmax(a['h'][k:e]>=p+d) if (a['h'][k:e]>=p+d).any() else 10**9; dn=np.argmax(a['l'][k:e]<=p-d) if (a['l'][k:e]<=p-d).any() else 10**9
            r[i]=.5 if up==dn else float((up<dn)==(s[i]>0))
        o.append((len(q),round(float(bn[q,z].mean()),3),round(float(dead.mean()),3),round(float(bn[q,z][~dead].mean()),3),round(float(r.mean()),3)))
    print(sym,tf,lab); [print('   line' if z==0 else f'   {OFF[z]:+.2f}',*v) for z,v in enumerate(o)]
print('n, bounce, share gone 0.10 through inside the touch minute, bounce when not, continue rate from the touch minute close')
for sym in ('GOLD','NQ','EURUSD'):
    a0=load(sym); one(a0,sym,240,'real'); one(a0,sym,60,'real'); one(snap(flipped(a0,0),tick(a0)),sym,240,'coin toss')
