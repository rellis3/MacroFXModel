exec(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'look.py')).read().split('# ---- C')[0].replace("print(","(lambda *a,**k:None)("))
def pr(*a): __builtins__.print(*a) if hasattr(__builtins__,'print') else print(*a)
W=E[(E.side=='P')&(E.pc>=1)].copy()
W['up']=[ext[(r.day,r.slot)][1]>=r.dist for r in W.itertuples()]
W['upbase']=[np.mean([x[1]>=r.dist for (d,e),x in ext.items() if e==r.slot and d!=r.day]) for r in W.itertuples()]
pr('events',len(W),'days',W.day.nunique(),'down reached',W.hit.mean(),'usual',W.base.mean(),'| same distance UP reached',W.up.mean(),'usual',W.upbase.mean())
f=W.sort_values('slot').groupby('day').head(1);pr('first per day',len(f),'reached',f.hit.mean(),'usual',f.base.mean(),boot(f,'ex'))
# prior fall in implied units
def fall(d,e): return (P[d][570]-P[d][e-1])/(Q.loc[(d,e)].implied*P[d][e-1])
W['fall']=[fall(r.day,r.slot) for r in W.itertuples()];pr('fall since open at flag, median',W.fall.median(),'share already down',(W.fall>0).mean())
pool={k:fall(*k) for k in ext};c=[]
for r in W.itertuples():
    a=sorted([(abs(v-r.fall),k) for k,v in pool.items() if k[1]==r.slot and k[0]!=r.day])[:15];c.append(np.mean([ext[k][0]>=r.dist for _,k in a]))
W['cb']=c;W['ex2']=W.hit.astype(float)-W.cb;pr('vs 15 times with the same earlier fall: usual',W.cb.mean(),'diff',W.ex2.mean(),boot(W,'ex2'))
# strike choice: exact strikes vs the same times at random eligible distance
r2=[np.mean([ext[(r.day,r.slot)][0]>=x for x in W.dist])-np.mean([np.mean([y[0]>=x for (d,e),y in ext.items() if e==r.slot and d!=r.day]) for x in W.dist]) for r in W.itertuples()]
pr('same times, a distance borrowed from other events: diff',np.mean(r2))
h=sorted(days)[62];pr('halves',W[W.day<h].ex.mean(),len(W[W.day<h]),W[W.day>=h].ex.mean(),len(W[W.day>=h]))
fl=[k for k in ext if Q.loc[k].putcall>=1];pr('all 2x flags',len(fl),'days',len({d for d,_ in fl}),'closed lower',np.mean([ext[k][2]>0 for k in fl]),'all others',np.mean([ext[k][2]>0 for k in ext if k not in fl]))
